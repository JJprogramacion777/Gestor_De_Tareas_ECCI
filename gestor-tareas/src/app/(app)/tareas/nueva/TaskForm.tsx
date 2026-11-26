"use client";

import { useActionState, useMemo, useState } from "react";
import { createTask } from "@/app/actions";

type Teacher = { id: string; name: string; typology: string | null; areaIds: string[] };
type Area = { id: string; name: string; kind: "FUNCION" | "DIMENSION" };

export function TaskForm({
  teachers,
  areas,
  myAreaIds,
  isManager,
  isCatedra,
  preselected = [],
}: {
  teachers: Teacher[];
  areas: Area[];
  myAreaIds: string[];
  isManager: boolean;
  isCatedra: boolean;
  preselected?: string[];
}) {
  const [state, action, pending] = useActionState(createTask, undefined);
  const allowedAreas = isManager ? areas : areas.filter((a) => myAreaIds.includes(a.id));
  const canArea = allowedAreas.length > 0 && (isManager || !isCatedra);

  const [scope, setScope] = useState<"INSTITUCIONAL" | "AREA" | "PERSONAL">(
    isManager ? "INSTITUCIONAL" : canArea ? "AREA" : "PERSONAL",
  );
  const [areaId, setAreaId] = useState(allowedAreas[0]?.id ?? "");
  const [isPrivate, setIsPrivate] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set(preselected));

  // Profesores elegibles según el origen de la tarea.
  const eligible = useMemo(() => {
    if (scope === "AREA") {
      return teachers.filter(
        (t) => t.typology !== "CATEDRA" && (!isPrivate || t.areaIds.includes(areaId)),
      );
    }
    return teachers;
  }, [scope, teachers, isPrivate, areaId]);

  const eligibleIds = new Set(eligible.map((t) => t.id));
  const visibleSelected = [...selected].filter((id) => eligibleIds.has(id));

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const scopes = [
    {
      value: "INSTITUCIONAL",
      label: isManager ? "Dirección / Escuela" : "Proponer a la dirección",
      help: isManager
        ? "Tarea institucional para cualquier profesor, incluidos los de cátedra."
        : "La tarea queda como propuesta y la dirección decide si la lanza.",
      show: true,
    },
    {
      value: "AREA",
      label: "Función o dimensión",
      help: "Tarea de una función sustantiva o dimensión. Puede ser privada para sus miembros.",
      show: canArea,
    },
    { value: "PERSONAL", label: "Personal", help: "Solo usted la verá.", show: true },
  ] as const;

  return (
    <form action={action} className="space-y-5">
      <div>
        <span className="label">Origen de la tarea</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {scopes
            .filter((s) => s.show)
            .map((s) => (
              <label
                key={s.value}
                className={`cursor-pointer rounded-lg border p-3 text-sm ${
                  scope === s.value ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-slate-300 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="scope"
                  value={s.value}
                  checked={scope === s.value}
                  onChange={() => setScope(s.value)}
                  className="sr-only"
                />
                <div className="font-medium">{s.label}</div>
                <div className="mt-0.5 text-xs text-slate-500">{s.help}</div>
              </label>
            ))}
        </div>
      </div>

      {scope === "AREA" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="areaId">
              Función / dimensión
            </label>
            <select id="areaId" name="areaId" className="input" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
              {allowedAreas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.kind === "FUNCION" ? "función" : "dimensión"})
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-start gap-2 self-end rounded-lg border border-slate-200 bg-white p-3 text-sm">
            <input type="checkbox" name="isPrivate" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="mt-0.5" />
            <span>
              <span className="font-medium">Privada de la función</span>
              <span className="block text-xs text-slate-500">Solo la ven los miembros de la función y la dirección.</span>
            </span>
          </label>
        </div>
      )}

      <div>
        <label className="label" htmlFor="title">
          Título
        </label>
        <input id="title" name="title" required maxLength={200} className="input" placeholder="Ej.: Entregar syllabus actualizado" />
      </div>
      <div>
        <label className="label" htmlFor="description">
          Descripción
        </label>
        <textarea id="description" name="description" rows={4} className="input" placeholder="Qué se debe hacer y cómo se entrega" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="priority">
            Prioridad
          </label>
          <select id="priority" name="priority" defaultValue="MEDIA" className="input">
            <option value="BAJA">Baja</option>
            <option value="MEDIA">Media</option>
            <option value="ALTA">Alta</option>
            <option value="URGENTE">Urgente</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dueDate">
            Fecha límite
          </label>
          <input id="dueDate" name="dueDate" type="date" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="resourceUrl">
            Enlace de recursos (Drive)
          </label>
          <input id="resourceUrl" name="resourceUrl" type="url" className="input" placeholder="https://drive.google.com/..." />
        </div>
      </div>

      {scope !== "PERSONAL" && (
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">
              Asignar a ({visibleSelected.length} de {eligible.length})
            </span>
            <div className="flex gap-3 text-xs">
              <button type="button" className="text-brand hover:underline" onClick={() => setSelected(new Set(eligible.map((t) => t.id)))}>
                Seleccionar todos
              </button>
              <button type="button" className="text-slate-500 hover:underline" onClick={() => setSelected(new Set())}>
                Ninguno
              </button>
            </div>
          </div>
          {scope === "AREA" && (
            <p className="mb-2 text-xs text-slate-500">Los profesores de cátedra no reciben tareas de función.</p>
          )}
          <div className="grid max-h-72 gap-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-2">
            {eligible.map((t) => (
              <label key={t.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" name="assignees" value={t.id} checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                {t.name}
              </label>
            ))}
            {!eligible.length && <p className="p-2 text-sm text-slate-500">No hay profesores elegibles.</p>}
          </div>
        </div>
      )}

      {state?.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}

      <div className="flex justify-end">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Guardando…" : scope === "INSTITUCIONAL" && !isManager ? "Enviar propuesta" : "Crear tarea"}
        </button>
      </div>
    </form>
  );
}
