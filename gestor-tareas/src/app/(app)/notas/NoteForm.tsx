"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveNote } from "@/app/notes-actions";
import { REMIND_OPTIONS } from "@/lib/reminders";
import { IconBell, IconCalendar, IconCheck, IconSquareCheck } from "@/components/icons";
import { COLOR_STYLE, toInputs, type NoteColor, type NoteItem } from "./shared";

export function NoteForm({
  note,
  defaultDate,
  onSaved,
  onCancel,
  autoFocus,
}: {
  note?: NoteItem;
  defaultDate?: string;
  onSaved?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const [state, action, pending] = useActionState(saveNote, undefined);
  const initial = toInputs(note?.dueAt ?? null);
  const [color, setColor] = useState<NoteColor>(note?.color ?? "AMARILLO");
  const [isTask, setIsTask] = useState(note?.isTask ?? false);
  const [date, setDate] = useState(initial.date || defaultDate || "");
  const [remind, setRemind] = useState(note ? (note.remindMinutes === null ? "" : String(note.remindMinutes)) : "1440");
  const formRef = useRef<HTMLFormElement>(null);
  const lastSaved = useRef<number | undefined>(undefined);

  // Tras guardar: limpiar el formulario de creación o cerrar el de edición.
  useEffect(() => {
    if (!state?.savedAt || state.savedAt === lastSaved.current) return;
    lastSaved.current = state.savedAt;
    if (!note) {
      formRef.current?.reset();
      setTimeout(() => {
        setDate(defaultDate ?? "");
        setIsTask(false);
        setColor("AMARILLO");
      }, 0);
    }
    onSaved?.();
  }, [state, note, onSaved, defaultDate]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      {note && <input type="hidden" name="id" value={note.id} />}
      <input type="hidden" name="color" value={color} />
      <input
        name="title"
        required
        maxLength={200}
        autoFocus={autoFocus}
        defaultValue={note?.title}
        placeholder="Título de la nota"
        className="w-full border-0 bg-transparent text-lg font-semibold text-slate-900 outline-none placeholder:text-slate-400"
      />
      <textarea
        name="content"
        rows={note ? 6 : 3}
        maxLength={5000}
        defaultValue={note?.content}
        placeholder="Escriba aquí sus ideas, pendientes o apuntes…"
        className="w-full resize-y border-0 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
      />

      <div className="grid gap-3 rounded-xl bg-white/70 p-3 sm:grid-cols-3">
        <label className="text-xs text-slate-600">
          <span className="mb-1 flex items-center gap-1 font-medium">
            <IconCalendar size={13} /> Fecha
          </span>
          <input type="date" name="dueDate" value={date} onChange={(e) => setDate(e.target.value)} className="input py-1.5" />
        </label>
        <label className="text-xs text-slate-600">
          <span className="mb-1 block font-medium">Hora (opcional)</span>
          <input type="time" name="dueTime" defaultValue={initial.time} disabled={!date} className="input py-1.5" />
        </label>
        <label className="text-xs text-slate-600">
          <span className="mb-1 flex items-center gap-1 font-medium">
            <IconBell size={13} /> Recordatorio
          </span>
          <select name="remind" value={date ? remind : ""} onChange={(e) => setRemind(e.target.value)} disabled={!date} className="input py-1.5">
            <option value="">Sin recordatorio</option>
            {REMIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" role="radiogroup" aria-label="Color">
            {(Object.keys(COLOR_STYLE) as NoteColor[]).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                title={COLOR_STYLE[c].label}
                onClick={() => setColor(c)}
                className={`grid size-7 place-items-center rounded-full border-2 transition hover:scale-110 ${COLOR_STYLE[c].swatch} ${
                  color === c ? "border-slate-800 ring-2 ring-white" : "border-white"
                }`}
              >
                {color === c && <IconCheck size={13} className={c === "GRIS" || c === "AMARILLO" ? "text-slate-800" : "text-white"} />}
              </button>
            ))}
          </div>
          <label
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              isTask ? "bg-brand text-white" : "bg-white text-slate-600 hover:bg-brand-light"
            }`}
          >
            <input type="checkbox" name="isTask" checked={isTask} onChange={(e) => setIsTask(e.target.checked)} className="sr-only" />
            <IconSquareCheck size={14} /> Es una tarea
          </label>
        </div>
        <div className="flex items-center gap-2">
          {state?.error && <span className="text-xs text-accent">{state.error}</span>}
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn btn-secondary">
              Cancelar
            </button>
          )}
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Guardando…" : note ? "Guardar cambios" : "Agregar nota"}
          </button>
        </div>
      </div>
    </form>
  );
}
