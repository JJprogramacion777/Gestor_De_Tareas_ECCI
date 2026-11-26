"use server";

import { revalidatePath } from "next/cache";
import type { NoteColor } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { listNotifications, syncReminders } from "@/lib/notifications";
import { REMIND_OPTIONS } from "@/lib/reminders";

export type NoteFormState = { error?: string; ok?: string; savedAt?: number } | undefined;

const COLORS: NoteColor[] = ["AMARILLO", "AZUL", "ROJO", "VERDE", "GRIS"];
const REMINDS = REMIND_OPTIONS.map((o) => o.value) as number[];

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

/** Fecha (YYYY-MM-DD) + hora opcional (HH:MM) en hora de Colombia. Sin hora = fin del día. */
function parseDueAt(date: string, time: string): Date | null | false {
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const t = /^\d{2}:\d{2}$/.test(time) ? time : "23:59";
  const d = new Date(`${date}T${t}:00-05:00`);
  return Number.isNaN(d.getTime()) ? false : d;
}

async function ownNote(id: string) {
  const me = await getCurrentUser();
  const note = await prisma.note.findFirst({ where: { id, userId: me.id } });
  if (!note) throw new Error("La nota no existe.");
  return { me, note };
}

/** Quita los avisos de la campana asociados a una nota (al borrarla o completarla). */
async function clearNoteNotifications(userId: string, noteId: string, mode: "delete" | "read") {
  const where = { userId, key: { startsWith: `note:${noteId}:` } };
  if (mode === "delete") await prisma.notification.deleteMany({ where });
  else await prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
}

// ---------------------------------------------------------------- notas

export async function saveNote(_: NoteFormState, fd: FormData): Promise<NoteFormState> {
  const me = await getCurrentUser();
  const id = str(fd, "id");
  const title = str(fd, "title");
  const content = str(fd, "content");
  const color = (str(fd, "color") || "AMARILLO") as NoteColor;
  const isTask = fd.get("isTask") === "on";
  const dueAt = parseDueAt(str(fd, "dueDate"), str(fd, "dueTime"));
  const remindRaw = str(fd, "remind");
  const remindMinutes = remindRaw === "" ? null : Number(remindRaw);

  if (!title) return { error: "Escriba un título." };
  if (title.length > 200) return { error: "El título es muy largo (máx. 200 caracteres)." };
  if (content.length > 5000) return { error: "El contenido es muy largo (máx. 5000 caracteres)." };
  if (!COLORS.includes(color)) return { error: "Color no válido." };
  if (dueAt === false) return { error: "Fecha no válida." };
  if (remindMinutes !== null && !REMINDS.includes(remindMinutes)) return { error: "Recordatorio no válido." };
  if (remindMinutes !== null && !dueAt) return { error: "Para recibir un recordatorio, indique una fecha." };

  const data = { title, content, color, isTask, dueAt, remindMinutes: dueAt ? remindMinutes : null };
  if (id) {
    await ownNote(id);
    await prisma.note.update({ where: { id }, data });
  } else {
    await prisma.note.create({ data: { ...data, userId: me.id } });
  }
  await syncReminders(me.id);
  revalidatePath("/notas");
  return { ok: id ? "Nota actualizada." : "Nota creada.", savedAt: Date.now() };
}

export async function toggleNoteDone(id: string) {
  const { me, note } = await ownNote(id);
  await prisma.note.update({ where: { id }, data: { done: !note.done } });
  if (!note.done) await clearNoteNotifications(me.id, id, "read");
  revalidatePath("/notas");
}

export async function toggleNotePinned(id: string) {
  const { note } = await ownNote(id);
  await prisma.note.update({ where: { id }, data: { pinned: !note.pinned } });
  revalidatePath("/notas");
}

export async function deleteNote(id: string) {
  const { me } = await ownNote(id);
  await prisma.note.delete({ where: { id } });
  await clearNoteNotifications(me.id, id, "delete");
  revalidatePath("/notas");
}

// ---------------------------------------------------------------- campana

export type BellItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdAt: string;
};

/** Revisa recordatorios pendientes y devuelve los últimos avisos del usuario. */
export async function fetchNotifications(): Promise<{ items: BellItem[]; unread: number }> {
  const me = await getCurrentUser();
  await syncReminders(me.id);
  const { items, unread } = await listNotifications(me.id);
  return {
    unread,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      href: n.href,
      read: !!n.readAt,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationRead(id: string) {
  const me = await getCurrentUser();
  await prisma.notification.updateMany({ where: { id, userId: me.id, readAt: null }, data: { readAt: new Date() } });
}

export async function markAllNotificationsRead() {
  const me = await getCurrentUser();
  await prisma.notification.updateMany({ where: { userId: me.id, readAt: null }, data: { readAt: new Date() } });
}

export async function clearReadNotifications() {
  const me = await getCurrentUser();
  await prisma.notification.deleteMany({ where: { userId: me.id, readAt: { not: null } } });
}
