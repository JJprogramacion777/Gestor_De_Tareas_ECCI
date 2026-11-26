import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, devLoginEnabled, googleEnabled, signIn } from "@/auth";
import { prisma } from "@/lib/db";
import { ROLE_LABEL, TYPOLOGY_LABEL } from "@/lib/tasks";
import { IconCheck, IconShield, IconUsers } from "@/components/icons";

const ERRORS: Record<string, string> = {
  NoRegistrado: "Su correo no está registrado. Pida al administrador del sistema que lo agregue.",
  AccessDenied: "Debe usar su cuenta de correo institucional.",
  CredentialsSignin: "Usuario de prueba no válido.",
  Configuration: "No se pudo conectar con Google. Revise su conexión a internet e intente de nuevo.",
};

const TILES = [
  { l: "E", cls: "bg-white text-brand", pos: "left-[5%] top-[6%]", r: "-8deg", d: "0s" },
  { l: "C", cls: "bg-accent text-white", pos: "right-[6%] top-[10%]", r: "10deg", d: "1.2s" },
  { l: "C", cls: "bg-gold text-brand-dark", pos: "left-[8%] bottom-[5%]", r: "6deg", d: "0.6s" },
  { l: "I", cls: "bg-brand-dark text-white ring-1 ring-white/20", pos: "right-[5%] bottom-[8%]", r: "-12deg", d: "1.8s" },
];

const FEATURES = [
  { icon: IconCheck, text: "Todas las solicitudes en un solo lugar, sin perderse en el correo o WhatsApp." },
  { icon: IconUsers, text: "Tareas por función sustantiva y dimensión, con privacidad para cada equipo." },
  { icon: IconShield, text: "Aprobación, devoluciones e historial de cada tarea." },
];

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await auth();
  if (session?.user?.id) redirect("/");
  const { error } = await searchParams;
  const message = typeof error === "string" ? (ERRORS[error] ?? "No fue posible iniciar sesión.") : null;

  const devUsers = devLoginEnabled
    ? await prisma.user.findMany({ where: { active: true }, orderBy: [{ role: "asc" }, { name: "asc" }] })
    : [];

  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-2">
      {/* Panel de marca */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand via-brand to-brand-dark p-12 text-white lg:flex lg:flex-col lg:justify-center">
        {TILES.map((t, i) => (
          <span
            key={i}
            className={`absolute grid size-14 place-items-center rounded-2xl text-2xl xl:size-20 xl:text-4xl font-extrabold shadow-2xl animate-float ${t.cls} ${t.pos}`}
            style={{ ["--r" as string]: t.r, animationDelay: t.d, opacity: 0.55 }}
          >
            {t.l}
          </span>
        ))}
        <div className="relative z-10 mx-auto max-w-md animate-fade-up">
          <span className="badge mb-4 bg-gold/20 text-gold">Ingeniería de Sistemas</span>
          <h1 className="text-4xl leading-tight font-bold">
            Las tareas docentes,
            <br />
            <span className="text-gold">organizadas</span> y a tiempo.
          </h1>
          <p className="mt-4 text-white/75">
            Asigna, prioriza y haz seguimiento a las tareas de la dirección, de las funciones sustantivas y de las
            dimensiones institucionales.
          </p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map((f, i) => (
              <li key={i} className="flex items-start gap-3 animate-fade-up stagger" style={{ ["--i" as string]: i + 3 }}>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-gold">
                  <f.icon size={18} />
                </span>
                <span className="text-sm text-white/85">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-1.5">
          <div className="flex-[3] bg-white/20" />
          <div className="flex-1 bg-accent" />
          <div className="flex-1 bg-gold" />
          <div className="flex-[3] bg-white/20" />
        </div>
      </section>

      {/* Acceso */}
      <section className="grid place-items-center bg-background px-4 py-10">
        <div className="w-full max-w-md animate-pop">
          <div className="card p-8 shadow-xl shadow-brand/10">
            <div className="mb-6 text-center">
              <Image src="/logo-ecci.png" alt="Universidad ECCI" width={200} height={76} priority className="mx-auto h-16 w-auto" />
              <h2 className="mt-5 text-xl font-semibold text-brand">Gestor de Tareas Docentes</h2>
              <p className="text-sm text-slate-500">Ingrese con su cuenta institucional</p>
            </div>

            {message && (
              <p className="mb-4 rounded-xl border border-accent/20 bg-accent-light p-3 text-sm text-accent animate-fade-in">{message}</p>
            )}

            {googleEnabled ? (
              <form
                action={async () => {
                  "use server";
                  await signIn("google", { redirectTo: "/" });
                }}
              >
                <button className="btn group w-full border border-slate-300 bg-white py-3 text-slate-700 shadow-sm hover:border-brand hover:shadow-md">
                  <GoogleG />
                  Entrar con Google <span className="text-slate-400">@ecci.edu.co</span>
                </button>
              </form>
            ) : (
              <p className="rounded-xl bg-gold-light p-3 text-xs text-amber-800">
                El acceso con Google no está configurado. Defina AUTH_GOOGLE_ID y AUTH_GOOGLE_SECRET en el archivo .env.
              </p>
            )}

            {devLoginEnabled && (
              <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-4">
                <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Modo desarrollo · entrar como</p>
                <form
                  action={async (fd: FormData) => {
                    "use server";
                    await signIn("dev", { email: String(fd.get("email")), redirectTo: "/" });
                  }}
                  className="flex gap-2"
                >
                  <select name="email" className="input">
                    {devUsers.map((u) => (
                      <option key={u.id} value={u.email}>
                        {u.name} — {ROLE_LABEL[u.role]}
                        {u.typology ? ` (${TYPOLOGY_LABEL[u.typology]})` : ""}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn-secondary">Entrar</button>
                </form>
              </div>
            )}
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">Universidad ECCI · Humanismo, ciencia y tecnología</p>
        </div>
      </section>
    </main>
  );
}
