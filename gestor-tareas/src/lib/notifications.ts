import "server-only";
import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { reminderState, TASK_WINDOW_MINUTES } from "@/lib/reminders";
import { formatDate, formatDateTime } from "@/lib/tasks";

type NewNotification = {
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
  /** Clave única por usuario: si ya existe, no se vuelve a crear. */
  key: string;
};

/** Crea el mismo aviso para varios usuarios (ignora duplicados). */
export async function notify(userIds: string[], n: NewNotification) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, type: n.type, title: n.title, body: n.body ?? "", href: n.href, key: n.key })),
    skipDuplicates: true,
  });
}

/**
 * Genera los recordatorios por fecha que correspondan en este momento:
 * notas propias con recordatorio y tareas asignadas que vencen en menos de 48 h o ya vencieron.
 * Se ejecuta al cargar páginas y cada minuto desde la campana; la clave única evita duplicados.
 */
export async function syncReminders(userId: string) {
  const now = new Date();
  const horizon = new Date(now.getTime() + 8 * 24 * 3_600_000); // el recordatorio más largo es 1 semana

  const [notes, assignments] = await Promise.all([
    prisma.note.findMany({
      where: { userId, done: false, dueAt: { not: null, lte: horizon }, remindMinutes: { not: null } },
    }),
    prisma.taskAssignment.findMany({
      where: {
        userId,
        status: { in: ["NO_REALIZADA", "EN_PROGRESO", "DEVUELTA"] },
        task: { publication: "PUBLICADA", scope: { not: "PERSONAL" }, dueDate: { not: null, lte: horizon } },
      },
      include: { task: true },
    }),
  ]);

  const rows: (NewNotification & { userId: string })[] = [];
  for (const n of notes) {
    const state = reminderState(n.dueAt, n.done, n.remindMinutes, now);
    if (!state) continue;
    const stamp = n.dueAt!.getTime();
    rows.push({
      userId,
      type: state === "soon" ? "RECORDATORIO_NOTA" : "NOTA_VENCIDA",
      title: state === "soon" ? `Recordatorio: ${n.title}` : `Venció: ${n.title}`,
      body: `${n.isTask ? "Tarea personal" : "Nota"} · ${formatDateTime(n.dueAt!)}`,
      href: `/notas?nota=${n.id}`,
      key: `note:${n.id}:${state}:${stamp}`,
    });
  }
  for (const a of assignments) {
    const state = reminderState(a.task.dueDate, false, TASK_WINDOW_MINUTES, now);
    if (!state) continue;
    const stamp = a.task.dueDate!.getTime();
    rows.push({
      userId,
      type: state === "soon" ? "TAREA_PROXIMA" : "TAREA_VENCIDA",
      title: state === "soon" ? `Vence pronto: ${a.task.title}` : `Tarea vencida: ${a.task.title}`,
      body: `Fecha límite: ${formatDate(a.task.dueDate)}`,
      href: `/tareas/${a.taskId}`,
      key: `task:${a.id}:${state}:${stamp}`,
    });
  }
  if (rows.length) {
    await prisma.notification.createMany({
      data: rows.map((r) => ({ userId: r.userId, type: r.type, title: r.title, body: r.body ?? "", href: r.href, key: r.key })),
      skipDuplicates: true,
    });
  }
}

export async function listNotifications(userId: string) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unread };
}
