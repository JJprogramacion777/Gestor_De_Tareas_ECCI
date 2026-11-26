"use client";

import { useActionState, useState } from "react";
import { bulkCreateUsers } from "@/app/actions";

export function BulkForm({ domain }: { domain: string }) {
  const [state, action, pending] = useActionState(bulkCreateUsers, undefined);
  const [role, setRole] = useState("PROFESOR");
  const sample = domain || "ecci.edu.co";

  return (
    <form action={action} className="space-y-3">
      <h2 className="font-semibold">Registrar varios correos</h2>
      <p className="text-xs text-slate-500">
        Uno por línea. Puede pegar solo el correo o <code>Nombre; correo</code> (también desde Excel). Las funciones y
        dimensiones se asignan después, editando a cada profesor.
      </p>
      <textarea
        name="lines"
        rows={8}
        required
        className="input font-mono text-xs"
        placeholder={`maria.perez@${sample}\nCarlos Gómez; carlos.gomez@${sample}`}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="b-role">Rol</label>
          <select id="b-role" name="role" value={role} onChange={(e) => setRole(e.target.value)} className="input">
            <option value="PROFESOR">Profesor(a)</option>
            <option value="DIRECTOR">Director(a)</option>
            <option value="ASISTENTE">Asistente</option>
            <option value="ESCUELA">Escuela</option>
          </select>
        </div>
        {role === "PROFESOR" && (
          <div>
            <label className="label" htmlFor="b-typ">Tipología</label>
            <select id="b-typ" name="typology" defaultValue="TIEMPO_COMPLETO" className="input">
              <option value="TIEMPO_COMPLETO">Tiempo completo</option>
              <option value="MEDIO_TIEMPO">Medio tiempo</option>
              <option value="CATEDRA">Cátedra</option>
            </select>
          </div>
        )}
      </div>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Registrando…" : "Registrar correos"}
      </button>
    </form>
  );
}
