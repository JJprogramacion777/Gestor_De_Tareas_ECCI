"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AssignmentStatus, Priority, Role, TaskScope, Typology } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, requireAdmin } from "@/lib/session";
import {
  canManageTask,
  canReviewTask,
  checkCreate,
  isManager,
  nextStatusesForAssignee,
  STATUS_LABEL,
} from "@/lib/permissions";
import { formatDate, parseDueDate, toTaskLike } from "@/lib/tasks";
import { notify } from "@/lib/notifications";

/** Avisa a los profesores que recibieron una tarea (excepto a quien la asignó). */
async function notifyAssigned(task: { id: string; title: string; dueDate: Date | null }, userIds: string[], actorId: string) {
  await notify(
    userIds.filter((id) => id !== actorId),
    {
      type: "TAREA_ASIGNADA",
      title: `Nueva tarea: ${task.title}`,
      body: task.dueDate ? `Fecha límite: ${formatDate(task.dueDate)}` : "Sin fecha límite",
      href: `/tareas/${task.id}`,
      key: `assign:${task.id}`,
    },
  );
}

/** Avisa a quien creó la tarea que un profesor la entregó y espera revisión. */
async function notifySubmitted(
  task: { id: string; title: string; createdById: string; requiresApproval: boolean },
  assignmentId: string,
  me: { id: string; name: string },
) {
  if (!task.requiresApproval || task.createdById === me.id) return;
  await notify([task.createdById], {
    type: "ENTREGA_RECIBIDA",
    title: `${me.name} entregó una tarea`,
    body: `${task.title} · espera su revisión`,
    href: `/tareas/${task.id}`,
    key: `submit:${assignmentId}:${Date.now()}`,
  });
}

export type FormState = { error?: string; ok?: string } | undefined;

const PRIORITIES: Priority[] = ["BAJA", "MEDIA", "ALTA", "URGENTE"];
const SCOPES: TaskScope[] = ["INSTITUCIONAL", "AREA", "PERSONAL"];

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

function optionalUrl(value: string): string | null | false {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : false;
  } catch {
    return false;
  }
}

async function loadTask(taskId: string) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { assignments: true } });
  if (!task) throw new Error("La tarea no existe.");
  return task;
}

// ---------------------------------------------------------------- crear

export async function createTask(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (me.isAdmin) return { error: "El administrador del sistema no gestiona tareas." };
  const title = str(fd, "title");
  const scope = str(fd, "scope") as TaskScope;
  const priority = (str(fd, "priority") || "MEDIA") as Priority;
  const areaId = scope === "AREA" ? str(fd, "areaId") || null : null;
  const isPrivate = scope === "AREA" && fd.get("isPrivate") === "on";
  const resourceUrl = optionalUrl(str(fd, "resourceUrl"));

  if (!title) return { error: "Escriba un título." };
  if (!SCOPES.includes(scope)) return { error: "Origen de la tarea no válido." };
  if (!PRIORITIES.includes(priority)) return { error: "Prioridad no válida." };
  if (resourceUrl === false) return { error: "El enlace de recursos no es una URL válida." };

  let assigneeIds = fd.getAll("assignees").map(String);
  if (scope === "PERSONAL") assigneeIds = [me.id];
  assigneeIds = [...new Set(assigneeIds)];
  if (!assigneeIds.length) return { error: "Seleccione al menos un profesor." };

  const assignees = await prisma.user.findMany({
    where: { id: { in: assigneeIds }, programId: me.programId, active: true },
    include: { memberships: true },
  });
  if (assignees.length !== assigneeIds.length) return { error: "Algún profesor seleccionado no es válido." };

  const check = checkCreate(
    me,
    { scope, areaId, isPrivate },
    assignees.map((u) => ({ id: u.id, typology: u.typology, areaIds: u.memberships.map((m) => m.areaId) })),
  );
  if (!check.ok) return { error: check.error };

  const task = await prisma.task.create({
    data: {
      title,
      description: str(fd, "description"),
      priority,
      dueDate: parseDueDate(fd.get("dueDate")),
      scope,
      areaId,
      isPrivate,
      publication: check.publication,
      requiresApproval: scope !== "PERSONAL",
      resourceUrl: resourceUrl || null,
      programId: me.programId,
      createdById: me.id,
      assignments: { create: assignees.map((u) => ({ userId: u.id })) },
      events: {
        create: {
          actorId: me.id,
          type: "CREADA",
          detail:
            check.publication === "PROPUESTA"
              ? "Tarea propuesta; espera que la dirección la lance."
              : `Asignada a ${assignees.length} profesor(es).`,
        },
      },
    },
  });
  if (check.publication === "PUBLICADA" && scope !== "PERSONAL") {
    await notifyAssigned(task, assignees.map((u) => u.id), me.id);
  }

  revalidatePath("/", "layout");
  redirect(`/tareas/${task.id}`);
}

// ---------------------------------------------------------------- estado (profesor)

export async function updateMyStatus(fd: FormData) {
  const me = await getCurrentUser();
  const taskId = str(fd, "taskId");
  const status = str(fd, "status") as AssignmentStatus;
  const task = await loadTask(taskId);
  const a = task.assignments.find((x) => x.userId === me.id);
  if (!a || task.publication !== "PUBLICADA") throw new Error("No tiene esta tarea asignada.");
  if (!nextStatusesForAssignee(a.status).includes(status)) throw new Error("Cambio de estado no permitido.");

  const evidence = optionalUrl(str(fd, "evidenceUrl"));
  if (evidence === false) throw new Error("La evidencia debe ser un enlace válido (p. ej. de Google Drive).");
  // Si la tarea no requiere aprobación (personal), "Realizada" es el estado final.
  await prisma.$transaction([
    prisma.taskAssignment.update({
      where: { id: a.id },
      data: {
        status,
        note: str(fd, "note") || a.note,
        evidenceUrl: evidence ?? a.evidenceUrl,
        completedAt: status === "REALIZADA" ? new Date() : null,
      },
    }),
    prisma.taskEvent.create({
      data: {
        taskId,
        actorId: me.id,
        type: "ESTADO_CAMBIADO",
        detail: `${STATUS_LABEL[a.status]} → ${STATUS_LABEL[status]}`,
      },
    }),
  ]);
  if (status === "REALIZADA") await notifySubmitted(task, a.id, me);
  revalidatePath("/", "layout");
}

/** Cambio de estado desde el tablero (arrastrar y soltar). Devuelve un error legible en vez de lanzar. */
export async function moveMyTask(taskId: string, status: AssignmentStatus): Promise<{ error?: string }> {
  const me = await getCurrentUser();
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { assignments: true } });
  const a = task?.assignments.find((x) => x.userId === me.id);
  if (!task || !a || task.publication !== "PUBLICADA") return { error: "No tiene esta tarea asignada." };
  if (a.status === status) return {};
  if (!nextStatusesForAssignee(a.status).includes(status)) {
    return { error: `No se puede pasar de "${STATUS_LABEL[a.status]}" a "${STATUS_LABEL[status]}".` };
  }
  await prisma.$transaction([
    prisma.taskAssignment.update({
      where: { id: a.id },
      data: { status, completedAt: status === "REALIZADA" ? new Date() : null },
    }),
    prisma.taskEvent.create({
      data: { taskId, actorId: me.id, type: "ESTADO_CAMBIADO", detail: `${STATUS_LABEL[a.status]} → ${STATUS_LABEL[status]}` },
    }),
  ]);
  if (status === "REALIZADA") await notifySubmitted(task, a.id, me);
  revalidatePath("/", "layout");
  return {};
}

// ---------------------------------------------------------------- revisión (dirección)

export async function reviewAssignment(fd: FormData) {
  const me = await getCurrentUser();
  const assignmentId = str(fd, "assignmentId");
  const decision = str(fd, "decision");
  const comment = str(fd, "comment");
  const a = await prisma.taskAssignment.findUnique({
    where: { id: assignmentId },
    include: { task: { include: { assignments: true } }, user: true },
  });
  if (!a) throw new Error("Asignación no encontrada.");
  if (!canReviewTask(me, toTaskLike(a.task))) throw new Error("No puede revisar esta tarea.");
  if (a.status !== "REALIZADA") throw new Error("Solo se revisan tareas marcadas como realizadas.");
  if (decision === "DEVUELTA" && !comment) throw new Error("Indique el motivo de la devolución.");
  const status: AssignmentStatus = decision === "APROBADA" ? "APROBADA" : "DEVUELTA";

  await prisma.$transaction([
    prisma.taskAssignment.update({
      where: { id: a.id },
      data: { status, reviewComment: comment || null, reviewedById: me.id, reviewedAt: new Date() },
    }),
    prisma.taskEvent.create({
      data: {
        taskId: a.taskId,
        actorId: me.id,
        type: status,
        detail: `${a.user.name}${comment ? `: ${comment}` : ""}`,
      },
    }),
  ]);
  await notify([a.userId], {
    type: status === "APROBADA" ? "TAREA_APROBADA" : "TAREA_DEVUELTA",
    title: status === "APROBADA" ? `Tarea aprobada: ${a.task.title}` : `Tarea devuelta: ${a.task.title}`,
    body: comment ? `${me.name}: ${comment}` : `Revisada por ${me.name}`,
    href: `/tareas/${a.taskId}`,
    key: `review:${a.id}:${Date.now()}`,
  });
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- gestión

export async function changeDueDate(fd: FormData) {
  const me = await getCurrentUser();
  const taskId = str(fd, "taskId");
  const task = await loadTask(taskId);
  if (!canManageTask(me, toTaskLike(task))) throw new Error("No puede modificar esta tarea.");
  const due = parseDueDate(fd.get("dueDate"));
  const reason = str(fd, "reason");
  await prisma.$transaction([
    prisma.task.update({ where: { id: taskId }, data: { dueDate: due } }),
    prisma.taskEvent.create({
      data: {
        taskId,
        actorId: me.id,
        type: "FECHA_CAMBIADA",
        detail: `${formatDate(task.dueDate)} → ${formatDate(due)}${reason ? ` (${reason})` : ""}`,
      },
    }),
  ]);
  revalidatePath("/", "layout");
}

export async function updateTask(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  const taskId = str(fd, "taskId");
  const task = await loadTask(taskId);
  if (!canManageTask(me, toTaskLike(task))) return { error: "No puede modificar esta tarea." };
  const title = str(fd, "title");
  const priority = str(fd, "priority") as Priority;
  const resourceUrl = optionalUrl(str(fd, "resourceUrl"));
  if (!title) return { error: "Escriba un título." };
  if (!PRIORITIES.includes(priority)) return { error: "Prioridad no válida." };
  if (resourceUrl === false) return { error: "El enlace de recursos no es una URL válida." };
  await prisma.$transaction([
    prisma.task.update({
      where: { id: taskId },
      data: { title, description: str(fd, "description"), priority, resourceUrl: resourceUrl || null },
    }),
    prisma.taskEvent.create({ data: { taskId, actorId: me.id, type: "EDITADA", detail: "Datos de la tarea actualizados." } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: "Cambios guardados." };
}

export async function deleteTask(fd: FormData) {
  const me = await getCurrentUser();
  const taskId = str(fd, "taskId");
  const task = await loadTask(taskId);
  if (!canManageTask(me, toTaskLike(task))) throw new Error("No puede eliminar esta tarea.");
  await prisma.task.delete({ where: { id: taskId } });
  revalidatePath("/", "layout");
  redirect("/");
}

/** La dirección lanza una tarea propuesta por un profesor. */
export async function publishProposal(fd: FormData) {
  const me = await getCurrentUser();
  if (!isManager(me)) throw new Error("Solo la dirección puede lanzar tareas propuestas.");
  const taskId = str(fd, "taskId");
  const task = await loadTask(taskId);
  if (task.publication !== "PROPUESTA") return;
  await prisma.$transaction([
    prisma.task.update({ where: { id: taskId }, data: { publication: "PUBLICADA" } }),
    prisma.taskEvent.create({ data: { taskId, actorId: me.id, type: "PUBLICADA", detail: "Lanzada por la dirección." } }),
  ]);
  await notifyAssigned(task, task.assignments.map((x) => x.userId), me.id);
  revalidatePath("/", "layout");
}

export async function addAssignees(fd: FormData) {
  const me = await getCurrentUser();
  const taskId = str(fd, "taskId");
  const task = await loadTask(taskId);
  if (task.scope === "PERSONAL" || !canManageTask(me, toTaskLike(task))) throw new Error("No puede asignar esta tarea.");
  const existing = new Set(task.assignments.map((a) => a.userId));
  const ids = [...new Set(fd.getAll("assignees").map(String))].filter((id) => !existing.has(id));
  if (!ids.length) return;
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, programId: me.programId, active: true },
    include: { memberships: true },
  });
  const check = checkCreate(
    me,
    { scope: task.scope, areaId: task.areaId, isPrivate: task.isPrivate },
    users.map((u) => ({ id: u.id, typology: u.typology, areaIds: u.memberships.map((m) => m.areaId) })),
  );
  if (!check.ok) throw new Error(check.error);
  await prisma.$transaction([
    prisma.taskAssignment.createMany({ data: users.map((u) => ({ taskId, userId: u.id })) }),
    prisma.taskEvent.create({
      data: { taskId, actorId: me.id, type: "ASIGNADA", detail: users.map((u) => u.name).join(", ") },
    }),
  ]);
  if (task.publication === "PUBLICADA") await notifyAssigned(task, users.map((u) => u.id), me.id);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- usuarios y accesos (solo Admin)

const ROLES: Role[] = ["ADMIN", "DIRECTOR", "ASISTENTE", "ESCUELA", "PROFESOR"];
const TYPOLOGIES: Typology[] = ["TIEMPO_COMPLETO", "MEDIO_TIEMPO", "CATEDRA"];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function emailDomainError(email: string): string | null {
  const domain = process.env.ALLOWED_EMAIL_DOMAIN;
  return domain && !email.endsWith("@" + domain) ? `El correo debe ser del dominio @${domain}.` : null;
}

/** Evita dejar el sistema sin ningún administrador activo. */
async function wouldRemoveLastAdmin(userId: string, nextRole: Role | null, nextActive: boolean) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || u.role !== "ADMIN" || !u.active) return false;
  if (nextRole === "ADMIN" && nextActive) return false;
  const admins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
  return admins <= 1;
}

export async function saveUser(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const role = str(fd, "role") as Role;
  const typology = role === "PROFESOR" ? ((str(fd, "typology") || null) as Typology | null) : null;
  const areaIds = fd.getAll("areas").map(String);
  const leaderIds = new Set(fd.getAll("leaders").map(String));
  if (!name || !EMAIL_RE.test(email)) return { error: "Nombre y correo válidos son obligatorios." };
  const domainError = emailDomainError(email);
  if (domainError) return { error: domainError };
  if (!ROLES.includes(role)) return { error: "Rol no válido." };
  if (role === "PROFESOR" && (!typology || !TYPOLOGIES.includes(typology))) {
    return { error: "Seleccione la tipología del profesor." };
  }
  // Las funciones/dimensiones solo aplican a profesores de planta.
  const canHaveAreas = role === "PROFESOR" && typology !== "CATEDRA";
  if (!canHaveAreas && areaIds.length && role === "PROFESOR") {
    return { error: "Los profesores de cátedra no se vinculan a funciones sustantivas ni dimensiones." };
  }
  if (id && (await wouldRemoveLastAdmin(id, role, true))) {
    return { error: "Debe quedar al menos un administrador activo." };
  }
  const validAreas = canHaveAreas
    ? await prisma.area.findMany({ where: { id: { in: areaIds }, programId: me.programId } })
    : [];
  const memberships = validAreas.map((a) => ({ areaId: a.id, isLeader: leaderIds.has(a.id) }));

  try {
    if (id) {
      await prisma.user.update({
        where: { id, programId: me.programId },
        data: { name, email, role, typology, memberships: { deleteMany: {}, create: memberships } },
      });
    } else {
      await prisma.user.create({
        data: { name, email, role, typology, programId: me.programId, memberships: { create: memberships } },
      });
    }
  } catch {
    return { error: "Ya existe un usuario con ese correo." };
  }
  revalidatePath("/admin", "layout");
  return { ok: id ? "Usuario actualizado." : "Usuario registrado. Ya puede entrar con su cuenta de Google." };
}

/**
 * Registro masivo: una línea por persona, con el formato
 *   correo            o   Nombre completo; correo
 * Todos quedan con el rol y la tipología elegidos en el formulario.
 */
export async function bulkCreateUsers(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const role = str(fd, "role") as Role;
  const typology = role === "PROFESOR" ? ((str(fd, "typology") || null) as Typology | null) : null;
  if (!ROLES.includes(role) || role === "ADMIN") return { error: "Rol no válido para registro masivo." };
  if (role === "PROFESOR" && (!typology || !TYPOLOGIES.includes(typology))) {
    return { error: "Seleccione la tipología." };
  }

  const rows = str(fd, "lines")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!rows.length) return { error: "Pegue al menos un correo." };
  if (rows.length > 500) return { error: "Máximo 500 correos por vez." };

  const parsed: { name: string; email: string }[] = [];
  const invalid: string[] = [];
  for (const row of rows) {
    const parts = row.split(/[;,\t]/).map((p) => p.trim()).filter(Boolean);
    const email = (parts.find((p) => EMAIL_RE.test(p)) ?? "").toLowerCase();
    if (!email || emailDomainError(email)) {
      invalid.push(row);
      continue;
    }
    const name = parts.find((p) => p.toLowerCase() !== email) ?? email.split("@")[0];
    parsed.push({ name, email });
  }

  const existing = new Set(
    (await prisma.user.findMany({ where: { email: { in: parsed.map((p) => p.email) } }, select: { email: true } })).map(
      (u) => u.email,
    ),
  );
  const toCreate = [...new Map(parsed.filter((p) => !existing.has(p.email)).map((p) => [p.email, p])).values()];
  if (toCreate.length) {
    await prisma.user.createMany({
      data: toCreate.map((p) => ({ ...p, role, typology, programId: me.programId })),
      skipDuplicates: true,
    });
  }
  revalidatePath("/admin", "layout");
  const msg = [`${toCreate.length} usuario(s) registrado(s).`];
  if (existing.size) msg.push(`${existing.size} ya existían.`);
  if (invalid.length) msg.push(`${invalid.length} línea(s) no válidas: ${invalid.slice(0, 5).join(" | ")}`);
  return toCreate.length ? { ok: msg.join(" ") } : { error: msg.join(" ") };
}

export async function toggleUserActive(fd: FormData) {
  const me = await requireAdmin();
  const id = str(fd, "id");
  if (id === me.id) return;
  const u = await prisma.user.findFirst({ where: { id, programId: me.programId } });
  if (!u) return;
  if (u.active && (await wouldRemoveLastAdmin(id, u.role, false))) return;
  await prisma.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/admin", "layout");
}
