import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { isAdmin, isManager, type Actor } from "@/lib/permissions";

export type CurrentUser = Actor & {
  name: string;
  email: string;
  image: string | null;
  programId: string;
  leaderAreaIds: string[];
  isManager: boolean;
  isAdmin: boolean;
};

/** Usuario autenticado con sus funciones/dimensiones. Redirige a /login si no hay sesión. */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/login");
  const u = await prisma.user.findUnique({ where: { id }, include: { memberships: true } });
  if (!u || !u.active) redirect("/login");
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    role: u.role,
    typology: u.typology,
    programId: u.programId,
    areaIds: u.memberships.map((m) => m.areaId),
    leaderAreaIds: u.memberships.filter((m) => m.isLeader).map((m) => m.areaId),
    isManager: isManager(u),
    isAdmin: isAdmin(u),
  };
});

export async function requireManager() {
  const me = await getCurrentUser();
  if (!me.isManager) redirect("/");
  return me;
}

/** Solo el administrador del sistema (gestión de usuarios y accesos). */
export async function requireAdmin() {
  const me = await getCurrentUser();
  if (!me.isAdmin) redirect("/");
  return me;
}
