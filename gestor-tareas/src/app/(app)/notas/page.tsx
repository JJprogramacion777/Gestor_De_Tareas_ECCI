import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { NotesBoard } from "./NotesBoard";
import type { NoteItem } from "./shared";

export default async function NotesPage({ searchParams }: PageProps<"/notas">) {
  const me = await getCurrentUser();
  const { nota } = await searchParams;
  const notes = await prisma.note.findMany({ where: { userId: me.id }, orderBy: { updatedAt: "desc" } });

  const items: NoteItem[] = notes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    color: n.color,
    pinned: n.pinned,
    isTask: n.isTask,
    done: n.done,
    dueAt: n.dueAt?.toISOString() ?? null,
    remindMinutes: n.remindMinutes,
    updatedAt: n.updatedAt.toISOString(),
  }));

  return <NotesBoard key={typeof nota === "string" ? nota : "board"} notes={items} now={new Date().getTime()} openId={typeof nota === "string" ? nota : undefined} />;
}
