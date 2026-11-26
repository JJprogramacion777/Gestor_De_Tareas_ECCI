"use client";

import { useActionState } from "react";
import { updateTask } from "@/app/actions";

export function EditTaskForm({
  task,
}: {
  task: { id: string; title: string; description: string; priority: string; resourceUrl: string | null };
}) {
  const [state, action, pending] = useActionState(updateTask, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="taskId" value={task.id} />
      <div>
        <label className="label" htmlFor="e-title">Título</label>
        <input id="e-title" name="title" defaultValue={task.title} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="e-desc">Descripción</label>
        <textarea id="e-desc" name="description" defaultValue={task.description} rows={3} className="input" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="e-prio">Prioridad</label>
          <select id="e-prio" name="priority" defaultValue={task.priority} className="input">
            <option value="BAJA">Baja</option>
            <option value="MEDIA">Media</option>
            <option value="ALTA">Alta</option>
            <option value="URGENTE">Urgente</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="e-res">Enlace de recursos</label>
          <input id="e-res" name="resourceUrl" type="url" defaultValue={task.resourceUrl ?? ""} className="input" />
        </div>
      </div>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <button className="btn btn-secondary" disabled={pending}>
        {pending ? "Guardando…" : "Guardar cambios"}
      </button>
    </form>
  );
}
