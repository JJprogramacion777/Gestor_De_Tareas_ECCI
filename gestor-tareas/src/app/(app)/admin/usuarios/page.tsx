import Link from "next/link";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { formatDateTime, ROLE_LABEL, TYPOLOGY_LABEL } from "@/lib/tasks";
import { toggleUserActive } from "@/app/actions";
import { UserForm } from "./UserForm";
import { BulkForm } from "./BulkForm";

const ROLE_FILTERS: (Role | "")[] = ["", "ADMIN", "DIRECTOR", "ASISTENTE", "ESCUELA", "PROFESOR"];

export default async function UsersPage({ searchParams }: PageProps<"/admin/usuarios">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const editar = typeof sp.editar === "string" ? sp.editar : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rol = typeof sp.rol === "string" && ROLE_FILTERS.includes(sp.rol as Role) ? (sp.rol as Role) : "";
  const modo = sp.modo === "masivo" ? "masivo" : "uno";

  const where: Prisma.UserWhereInput = { programId: me.programId };
  if (rol) where.role = rol;
  if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }];

  const [users, areas, editing] = await Promise.all([
    prisma.user.findMany({
      where,
      include: { memberships: { include: { area: true } } },
      orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
    }),
    prisma.area.findMany({ where: { programId: me.programId }, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    editar
      ? prisma.user.findFirst({ where: { id: editar, programId: me.programId }, include: { memberships: true } })
      : null,
  ]);
  const domain = process.env.ALLOWED_EMAIL_DOMAIN || "";

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Link href="/admin" className="text-xs text-slate-500 hover:underline">
          ← Panel de administración
        </Link>
        <h1 className="mb-1 mt-1 text-3xl font-bold text-brand">Usuarios y accesos</h1>
        <p className="mb-4 text-sm text-slate-600">
          Solo las personas registradas aquí pueden entrar con su cuenta de Google
          {domain ? ` @${domain}` : ""}. Desactivar a alguien le quita el acceso sin borrar su historial.
        </p>

        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={q} placeholder="Buscar por nombre o correo" className="input max-w-xs" />
          <select name="rol" defaultValue={rol} className="input max-w-[14rem]">
            {ROLE_FILTERS.map((r) => (
              <option key={r} value={r}>
                {r ? ROLE_LABEL[r] : "Todos los roles"}
              </option>
            ))}
          </select>
          <button className="btn btn-secondary">Filtrar</button>
        </form>

        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Rol / tipología</th>
                <th className="px-4 py-3">Funciones y dimensiones</th>
                <th className="px-4 py-3">Último ingreso</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className={u.active ? "" : "bg-slate-50 text-slate-400"}>
                  <td className="px-4 py-3">
                    <div className="font-medium">
                      {u.name}
                      {!u.active && <span className="badge ml-2 bg-slate-200 text-slate-600">Sin acceso</span>}
                    </div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className={u.role === "ADMIN" ? "font-semibold text-accent" : ""}>{ROLE_LABEL[u.role]}</span>
                    {u.typology && <div className="text-slate-500">{TYPOLOGY_LABEL[u.typology]}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.memberships.map((m) => (
                        <span key={m.areaId} className="badge bg-indigo-50 text-indigo-800">
                          {m.area.name}
                          {m.isLeader && " ★"}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="text-amber-600">Nunca</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Link href={`/admin/usuarios?editar=${u.id}`} className="mr-3 text-xs text-brand hover:underline">
                      Editar
                    </Link>
                    {u.id !== me.id && (
                      <form action={toggleUserActive} className="inline">
                        <input type="hidden" name="id" value={u.id} />
                        <button className="text-xs text-slate-500 hover:underline">
                          {u.active ? "Quitar acceso" : "Dar acceso"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {!users.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No hay usuarios con esos filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <aside className="card h-fit">
        {editing ? (
          <>
            <h2 className="mb-3 font-semibold">Editar: {editing.name}</h2>
            <UserForm areas={areas.map((a) => ({ id: a.id, name: a.name }))} user={editing} domain={domain} />
          </>
        ) : (
          <>
            <div className="mb-4 flex rounded-lg border border-slate-300 p-0.5 text-sm">
              <Link
                href="/admin/usuarios"
                className={`flex-1 rounded-md px-3 py-1.5 text-center ${modo === "uno" ? "bg-brand text-white" : "text-slate-700"}`}
              >
                Uno a uno
              </Link>
              <Link
                href="/admin/usuarios?modo=masivo"
                className={`flex-1 rounded-md px-3 py-1.5 text-center ${modo === "masivo" ? "bg-brand text-white" : "text-slate-700"}`}
              >
                Varios correos
              </Link>
            </div>
            {modo === "masivo" ? (
              <BulkForm domain={domain} />
            ) : (
              <UserForm areas={areas.map((a) => ({ id: a.id, name: a.name }))} domain={domain} />
            )}
          </>
        )}
      </aside>
    </div>
  );
}
