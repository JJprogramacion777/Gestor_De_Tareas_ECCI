import type { Prisma } from "@prisma/client";
import type { Actor, TaskLike } from "@/lib/permissions";
import { isManager } from "@/lib/permissions";

/** Filtro de BD equivalente a canViewTask (mantener ambos sincronizados). */
export function visibleTasksWhere(a: Actor, programId: string): Prisma.TaskWhereInput {
  const personal: Prisma.TaskWhereInput = { scope: "PERSONAL", createdById: a.id };
  if (isManager(a)) {
    return { programId, OR: [personal, { scope: { not: "PERSONAL" } }] };
  }
  return {
    programId,
    OR: [
      personal,
      { scope: { not: "PERSONAL" }, createdById: a.id },
      { scope: { not: "PERSONAL" }, publication: "PUBLICADA", assignments: { some: { userId: a.id } } },
      { scope: "AREA", publication: "PUBLICADA", areaId: { in: a.areaIds } },
    ],
  };
}

export function toTaskLike(t: {
  scope: TaskLike["scope"];
  createdById: string;
  areaId: string | null;
  isPrivate: boolean;
  publication: TaskLike["publication"];
  assignments: { userId: string }[];
}): TaskLike {
  return {
    scope: t.scope,
    createdById: t.createdById,
    areaId: t.areaId,
    isPrivate: t.isPrivate,
    publication: t.publication,
    assigneeIds: t.assignments.map((x) => x.userId),
  };
}

const TZ = "America/Bogota";

/** Convierte "YYYY-MM-DD" del formulario en fin del día en Colombia. */
export function parseDueDate(value: FormDataEntryValue | null): Date | null {
  const s = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return new Date(`${s}T23:59:00-05:00`);
}

export function toDateInput(d: Date | null): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
}

export function formatDate(d: Date | null): string {
  if (!d) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(d);
}

export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(d);
}

export function isOverdue(due: Date | null, status?: string): boolean {
  if (!due) return false;
  if (status === "REALIZADA" || status === "APROBADA") return false;
  return due.getTime() < Date.now();
}

export const PRIORITY_LABEL = { BAJA: "Baja", MEDIA: "Media", ALTA: "Alta", URGENTE: "Urgente" } as const;
export const TYPOLOGY_LABEL = {
  TIEMPO_COMPLETO: "Tiempo completo",
  MEDIO_TIEMPO: "Medio tiempo",
  CATEDRA: "Cátedra",
} as const;
export const ROLE_LABEL = {
  ADMIN: "Administrador(a) del sistema",
  DIRECTOR: "Director(a) de programa",
  ASISTENTE: "Asistente",
  ESCUELA: "Escuela / Decanatura",
  PROFESOR: "Profesor(a)",
} as const;

export function originLabel(t: { scope: string; area?: { name: string } | null }): string {
  if (t.scope === "PERSONAL") return "Personal";
  if (t.scope === "AREA") return t.area?.name ?? "Función";
  return "Dirección";
}
