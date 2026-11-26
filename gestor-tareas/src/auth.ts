import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";

const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN; // p. ej. "ecci.edu.co"
export const devLoginEnabled = process.env.NODE_ENV !== "production" && process.env.DEV_LOGIN === "true";
export const googleEnabled = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers: Provider[] = [];

if (googleEnabled) {
  providers.push(
    Google({
      // hd restringe la pantalla de Google a cuentas del dominio institucional.
      authorization: allowedDomain ? { params: { hd: allowedDomain, prompt: "select_account" } } : undefined,
    }),
  );
}

if (devLoginEnabled) {
  // Solo para desarrollo local: entrar como cualquier usuario sembrado, sin contraseña.
  providers.push(
    Credentials({
      id: "dev",
      name: "Desarrollo",
      credentials: { email: { label: "Correo", type: "email" } },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").toLowerCase();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.active) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  providers,
  logger: {
    // Muestra la causa real (p. ej. ETIMEDOUT al conectar con Google) en lugar de solo "fetch failed".
    error(error) {
      const cause = (error as Error & { cause?: unknown }).cause;
      console.error("[auth]", error.name, error.message, cause ?? "");
    },
  },
  callbacks: {
    async signIn({ user, account }) {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      if (account?.provider === "google" && allowedDomain && !email.endsWith("@" + allowedDomain)) return false;
      // Solo entran usuarios registrados por la dirección.
      const dbUser = await prisma.user.findUnique({ where: { email } });
      if (!dbUser || !dbUser.active) return "/login?error=NoRegistrado";
      if (!dbUser.lastLoginAt) {
        const admins = await prisma.user.findMany({ where: { role: "ADMIN", active: true }, select: { id: true } });
        await notify(
          admins.map((a) => a.id).filter((id) => id !== dbUser.id),
          {
            type: "PRIMER_INGRESO",
            title: `${dbUser.name} ingresó por primera vez`,
            body: dbUser.email,
            href: `/admin/usuarios?q=${encodeURIComponent(dbUser.email)}`,
            key: `firstlogin:${dbUser.id}`,
          },
        );
      }
      await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          lastLoginAt: new Date(),
          ...(account?.provider === "google" && user.image ? { image: user.image } : {}),
        },
      });
      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) {
        const dbUser = await prisma.user.findUnique({ where: { email: user.email.toLowerCase() } });
        if (dbUser) token.uid = dbUser.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
});
