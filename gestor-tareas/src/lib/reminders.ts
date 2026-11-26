// Reglas de cuándo avisar en la campana. Funciones puras para poder probarlas.

export type ReminderState = "soon" | "overdue" | null;

/** Opciones de recordatorio para las notas (minutos antes de la fecha). */
export const REMIND_OPTIONS = [
  { value: 0, label: "A la hora exacta" },
  { value: 60, label: "1 hora antes" },
  { value: 180, label: "3 horas antes" },
  { value: 1440, label: "1 día antes" },
  { value: 2880, label: "2 días antes" },
  { value: 10080, label: "1 semana antes" },
] as const;

/** Las tareas asignadas avisan cuando faltan menos de 48 horas. */
export const TASK_WINDOW_MINUTES = 48 * 60;

/**
 * Estado de recordatorio de un elemento con fecha.
 * - "overdue": ya pasó la fecha y no está terminado.
 * - "soon": falta menos que `remindMinutes`.
 * - null: no hay que avisar (sin fecha, terminado o sin recordatorio).
 */
export function reminderState(
  dueAt: Date | null,
  done: boolean,
  remindMinutes: number | null,
  now: Date = new Date(),
): ReminderState {
  if (!dueAt || done || remindMinutes === null) return null;
  const diff = dueAt.getTime() - now.getTime();
  if (diff < 0) return "overdue";
  if (diff <= remindMinutes * 60_000) return "soon";
  return null;
}

/** "en 3 horas", "mañana", "hace 2 días"… */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const diff = date.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60_000);
  const h = Math.round(abs / 3_600_000);
  const d = Math.round(abs / 86_400_000);
  const txt = min < 1 ? "ahora" : min < 60 ? `${min} min` : h < 24 ? `${h} h` : d === 1 ? "1 día" : `${d} días`;
  if (txt === "ahora") return "ahora";
  return diff >= 0 ? `en ${txt}` : `hace ${txt}`;
}
