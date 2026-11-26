// Tipos y utilidades compartidas del bloc de notas (cliente).

export type NoteColor = "AMARILLO" | "AZUL" | "ROJO" | "VERDE" | "GRIS";

export type NoteItem = {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  isTask: boolean;
  done: boolean;
  dueAt: string | null; // ISO
  remindMinutes: number | null;
  updatedAt: string;
};

export const COLOR_STYLE: Record<NoteColor, { card: string; dot: string; swatch: string; label: string }> = {
  AMARILLO: { card: "bg-[#fff8e6] border-gold/60", dot: "bg-gold", swatch: "bg-gold", label: "Amarillo" },
  AZUL: { card: "bg-brand-light border-brand/40", dot: "bg-brand", swatch: "bg-brand", label: "Azul" },
  ROJO: { card: "bg-accent-light border-accent/40", dot: "bg-accent", swatch: "bg-accent", label: "Rojo" },
  VERDE: { card: "bg-emerald-50 border-emerald-300", dot: "bg-emerald-500", swatch: "bg-emerald-500", label: "Verde" },
  GRIS: { card: "bg-white border-slate-200", dot: "bg-slate-400", swatch: "bg-slate-300", label: "Blanco" },
};

const TZ = "America/Bogota";

/** "YYYY-MM-DD" en hora de Colombia. */
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

/** Separa una fecha ISO en los valores de los campos fecha y hora del formulario. */
export function toInputs(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return { date: dayKey(d), time: time === "23:59" ? "" : time };
}

export function formatDue(iso: string): string {
  const d = new Date(iso);
  const { time } = toInputs(iso);
  const date = new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
  return time ? `${date} · ${time}` : date;
}

/** Estado visual de la fecha: vencida, próxima (dentro del recordatorio o 24 h) o normal. */
export function dueTone(n: NoteItem, now: number): "overdue" | "soon" | "normal" | null {
  if (!n.dueAt) return null;
  if (n.done) return "normal";
  const diff = new Date(n.dueAt).getTime() - now;
  if (diff < 0) return "overdue";
  const window = Math.max(n.remindMinutes ?? 0, 24 * 60) * 60_000;
  return diff <= window ? "soon" : "normal";
}
