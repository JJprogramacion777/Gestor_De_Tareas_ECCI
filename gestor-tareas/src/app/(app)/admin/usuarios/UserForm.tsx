"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveUser } from "@/app/actions";

type Area = { id: string; name: string };
type EditUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  typology: string | null;
  memberships: { areaId: string; isLeader: boolean }[];
};

const ROLE_HELP: Record<string, string> = {
  ADMIN: "Gestiona usuarios y accesos. No asigna ni ve tareas.",
  DIRECTOR: "Crea, aprueba y monitorea todas las tareas del programa.",
  ASISTENTE: "Mismos permisos de tareas que la dirección.",
  ESCUELA: "Mismos permisos de tareas que la dirección.",
  PROFESOR: "Gestiona sus tareas y las de sus funciones o dimensiones.",
};

export function UserForm({ areas, user, domain }: { areas: Area[]; user?: EditUser; domain: string }) {
  const [state, action, pending] = useActionState(saveUser, undefined);
  const [role, setRole] = useState(user?.role ?? "PROFESOR");
  const [typology, setTypology] = useState(user?.typology ?? "TIEMPO_COMPLETO");
  const member = new Map(user?.memberships.map((m) => [m.areaId, m.isLeader]));
  const isTeacher = role === "PROFESOR";
  const showAreas = isTeacher && typology !== "CATEDRA";

  return (
    <form action={action} className="space-y-3" key={user?.id ?? "new"}>
      {!user && <h2 className="font-semibold">Registrar usuario</h2>}
      {user && <input type="hidden" name="id" value={user.id} />}
      <div>
        <label className="label" htmlFor="u-name">Nombre completo</label>
        <input id="u-name" name="name" defaultValue={user?.name} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="u-email">Correo institucional</label>
        <input
          id="u-email"
          name="email"
          type="email"
          defaultValue={user?.email}
          required
          className="input"
          placeholder={domain ? `nombre@${domain}` : "nombre@correo.com"}
        />
      </div>
      <div>
        <label className="label" htmlFor="u-role">Rol</label>
        <select id="u-role" name="role" value={role} onChange={(e) => setRole(e.target.value)} className="input">
          <option value="PROFESOR">Profesor(a)</option>
          <option value="DIRECTOR">Director(a) de programa</option>
          <option value="ASISTENTE">Asistente</option>
          <option value="ESCUELA">Escuela / Decanatura</option>
          <option value="ADMIN">Administrador(a) del sistema</option>
        </select>
        <p className="mt-1 text-xs text-slate-500">{ROLE_HELP[role]}</p>
      </div>
      {isTeacher && (
        <div>
          <label className="label" htmlFor="u-typ">Tipología</label>
          <select id="u-typ" name="typology" value={typology} onChange={(e) => setTypology(e.target.value)} className="input">
            <option value="TIEMPO_COMPLETO">Tiempo completo</option>
            <option value="MEDIO_TIEMPO">Medio tiempo</option>
            <option value="CATEDRA">Cátedra</option>
          </select>
        </div>
      )}
      {showAreas && (
        <fieldset>
          <legend className="label">Funciones y dimensiones</legend>
          <div className="space-y-1 rounded-lg border border-slate-200 p-2">
            {areas.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="areas" value={a.id} defaultChecked={member.has(a.id)} />
                  {a.name}
                </label>
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  <input type="checkbox" name="leaders" value={a.id} defaultChecked={member.get(a.id) === true} />
                  líder
                </label>
              </div>
            ))}
          </div>
        </fieldset>
      )}
      {isTeacher && typology === "CATEDRA" && (
        <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-500">
          Los profesores de cátedra solo reciben tareas de la dirección.
        </p>
      )}
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Guardando…" : user ? "Guardar" : "Registrar"}
        </button>
        {user && (
          <Link href="/admin/usuarios" className="btn btn-secondary">
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
