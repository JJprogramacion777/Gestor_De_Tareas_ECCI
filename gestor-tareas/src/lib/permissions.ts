// Reglas de negocio de permisos. Funciones puras (sin acceso a BD) para poder probarlas.
// Resumen en docs/permisos.md.

export type Role = "ADMIN" | "DIRECTOR" | "ASISTENTE" | "ESCUELA" | "PROFESOR";
export type Typology = "TIEMPO_COMPLETO" | "MEDIO_TIEMPO" | "CATEDRA";
export type TaskScope = "INSTITUCIONAL" | "AREA" | "PERSONAL";
export type AssignmentStatus = "NO_REALIZADA" | "EN_PROGRESO" | "REALIZADA" | "APROBADA" | "DEVUELTA";

export interface Actor {
  id: string;
  role: Role;
  typology: Typology | null;
  /** ids de las funciones/dimensiones a las que pertenece */
  areaIds: string[];
}

export interface TaskLike {
  scope: TaskScope;
  createdById: string;
  areaId: string | null;
  isPrivate: boolean;
  publication: "PROPUESTA" | "PUBLICADA";
  assigneeIds: string[];
}

export interface AssigneeLike {
  id: string;
  typology: Typology | null;
  areaIds: string[];
}

/** Administrador del sistema: único que registra usuarios y da acceso. No gestiona tareas. */
export function isAdmin(a: Pick<Actor, "role">): boolean {
  return a.role === "ADMIN";
}

/** Dirección, escuela y asistentes: gestionan todas las tareas excepto las personales. */
export function isManager(a: Pick<Actor, "role">): boolean {
  return a.role === "DIRECTOR" || a.role === "ASISTENTE" || a.role === "ESCUELA";
}

export function canViewTask(a: Actor, t: TaskLike): boolean {
  if (t.scope === "PERSONAL") return t.createdById === a.id;
  if (isManager(a)) return true;
  if (t.createdById === a.id) return true;
  if (t.publication === "PROPUESTA") return false;
  if (t.assigneeIds.includes(a.id)) return true;
  // Tareas privadas de una función: solo sus miembros.
  if (t.scope === "AREA" && t.areaId && a.areaIds.includes(t.areaId)) return true;
  return false;
}

/** Puede editar, cambiar fechas, asignar o eliminar la tarea. */
export function canManageTask(a: Actor, t: TaskLike): boolean {
  if (t.scope === "PERSONAL") return t.createdById === a.id;
  if (isManager(a)) return true;
  // Un profesor gestiona las tareas de función que él mismo creó, mientras siga en la función.
  return t.scope === "AREA" && t.createdById === a.id && !!t.areaId && a.areaIds.includes(t.areaId);
}

/** Puede aprobar o devolver la realización de una tarea. */
export function canReviewTask(a: Actor, t: TaskLike): boolean {
  if (t.scope === "PERSONAL") return false;
  return canManageTask(a, t);
}

export type CreateCheck =
  | { ok: true; publication: "PROPUESTA" | "PUBLICADA" }
  | { ok: false; error: string };

/**
 * Valida la creación de una tarea.
 * - PERSONAL: cualquiera, solo asignada a sí mismo.
 * - INSTITUCIONAL: la dirección la publica; un profesor solo puede proponerla (la lanza el director).
 * - AREA: dirección o miembros de esa función/dimensión. No se asigna a profesores de cátedra.
 *   Si es privada, solo a miembros de la función.
 */
export function checkCreate(
  a: Actor,
  input: { scope: TaskScope; areaId: string | null; isPrivate: boolean },
  assignees: AssigneeLike[],
): CreateCheck {
  if (input.scope === "PERSONAL") {
    if (assignees.some((u) => u.id !== a.id)) {
      return { ok: false, error: "Las tareas personales solo pueden asignarse a uno mismo." };
    }
    return { ok: true, publication: "PUBLICADA" };
  }

  if (input.scope === "INSTITUCIONAL") {
    return { ok: true, publication: isManager(a) ? "PUBLICADA" : "PROPUESTA" };
  }

  // AREA
  if (!input.areaId) return { ok: false, error: "Seleccione la función o dimensión." };
  if (!isManager(a) && !a.areaIds.includes(input.areaId)) {
    return { ok: false, error: "Solo puede asignar tareas de las funciones o dimensiones a las que pertenece." };
  }
  if (a.typology === "CATEDRA" && !isManager(a)) {
    return { ok: false, error: "Los profesores de cátedra no tienen tareas de función." };
  }
  const catedra = assignees.filter((u) => u.typology === "CATEDRA");
  if (catedra.length) {
    return { ok: false, error: "Las tareas de función no se asignan a profesores de cátedra." };
  }
  if (input.isPrivate && assignees.some((u) => !u.areaIds.includes(input.areaId!))) {
    return { ok: false, error: "Una tarea privada solo puede asignarse a miembros de la función." };
  }
  return { ok: true, publication: "PUBLICADA" };
}

/** Estados que el profesor asignado puede marcar por sí mismo. */
export function nextStatusesForAssignee(current: AssignmentStatus): AssignmentStatus[] {
  switch (current) {
    case "NO_REALIZADA":
      return ["EN_PROGRESO", "REALIZADA"];
    case "EN_PROGRESO":
      return ["NO_REALIZADA", "REALIZADA"];
    case "DEVUELTA":
      return ["EN_PROGRESO", "REALIZADA"];
    case "REALIZADA":
      return ["EN_PROGRESO"]; // puede retirar la entrega mientras no esté revisada
    case "APROBADA":
      return [];
  }
}

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  NO_REALIZADA: "No realizada",
  EN_PROGRESO: "En progreso",
  REALIZADA: "Realizada",
  APROBADA: "Aprobada",
  DEVUELTA: "Devuelta",
};
