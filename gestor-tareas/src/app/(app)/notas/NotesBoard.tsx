"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { deleteNote, toggleNoteDone, toggleNotePinned } from "@/app/notes-actions";
import { REMIND_OPTIONS } from "@/lib/reminders";
import {
  IconAlert,
  IconBell,
  IconCalendar,
  IconEdit,
  IconNote,
  IconPin,
  IconPlus,
  IconSearch,
  IconSquare,
  IconSquareCheck,
  IconTrash,
  IconX,
} from "@/components/icons";
import { CountUp } from "@/components/CountUp";
import { MiniCalendar } from "./MiniCalendar";
import { NoteForm } from "./NoteForm";
import { COLOR_STYLE, dayKey, dueTone, formatDue, type NoteItem } from "./shared";

type Filter = "todas" | "pendientes" | "fecha" | "hechas";
type Action = { type: "done" | "pin" | "delete"; id: string };

export function NotesBoard({ notes, now: serverNow, openId }: { notes: NoteItem[]; now: number; openId?: string }) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [list, apply] = useOptimistic(notes, (state, a: Action) => {
    if (a.type === "delete") return state.filter((n) => n.id !== a.id);
    return state.map((n) => (n.id !== a.id ? n : a.type === "done" ? { ...n, done: !n.done } : { ...n, pinned: !n.pinned }));
  });
  const [, startTransition] = useTransition();
  const [filter, setFilter] = useState<Filter>("todas");
  const [q, setQ] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const [composer, setComposer] = useState(false);
  const [editing, setEditing] = useState<NoteItem | null>(() => notes.find((n) => n.id === openId) ?? null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setEditing(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing]);

  const run = (a: Action, fn: () => Promise<void>) =>
    startTransition(async () => {
      apply(a);
      await fn();
    });

  const today = dayKey(new Date(now));
  const counts = {
    pendientes: list.filter((n) => n.isTask && !n.done).length,
    proximas: list.filter((n) => dueTone(n, now) === "soon").length,
    vencidas: list.filter((n) => dueTone(n, now) === "overdue").length,
    hechas: list.filter((n) => n.done).length,
  };

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return list
      .filter((n) => {
        if (filter === "pendientes" && (n.done || !n.isTask)) return false;
        if (filter === "fecha" && !n.dueAt) return false;
        if (filter === "hechas" && !n.done) return false;
        if (filter !== "hechas" && filter !== "todas" && n.done) return false;
        if (day && (!n.dueAt || dayKey(new Date(n.dueAt)) !== day)) return false;
        if (s && !n.title.toLowerCase().includes(s) && !n.content.toLowerCase().includes(s)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        const da = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const db = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return da - db || b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [list, filter, q, day]);

  const upcoming = useMemo(
    () =>
      list
        .filter((n) => n.dueAt && !n.done && new Date(n.dueAt).getTime() >= now && new Date(n.dueAt).getTime() <= now + 7 * 86_400_000)
        .sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))
        .slice(0, 6),
    [list, now],
  );

  const pinned = visible.filter((n) => n.pinned && !n.done);
  const others = visible.filter((n) => !(n.pinned && !n.done));

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-brand to-brand-dark p-6 text-white shadow-xl shadow-brand/20 animate-fade-up md:p-8">
        <div className="pointer-events-none absolute -top-12 right-10 size-44 rotate-12 rounded-3xl bg-gold/25" />
        <div className="pointer-events-none absolute right-40 -bottom-10 size-32 -rotate-6 rounded-3xl bg-accent/30" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="flex items-center gap-1.5 text-sm text-gold">
              <IconNote size={16} /> Solo usted puede ver estas notas
            </p>
            <h1 className="mt-1 text-3xl font-bold">Mi bloc de notas</h1>
            <p className="mt-2 max-w-md text-white/80">Apuntes, ideas y tareas personales con fecha y recordatorio en su campana.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {[
              { label: "Tareas pendientes", value: counts.pendientes, cls: "bg-white/10" },
              { label: "Próximas", value: counts.proximas, cls: "bg-gold/25 text-gold" },
              { label: "Vencidas", value: counts.vencidas, cls: counts.vencidas ? "bg-accent" : "bg-white/10" },
              { label: "Completadas", value: counts.hechas, cls: "bg-white/10" },
            ].map((s) => (
              <div key={s.label} className={`rounded-2xl px-4 py-3 text-center backdrop-blur ${s.cls}`}>
                <div className="text-2xl font-bold">
                  <CountUp value={s.value} />
                </div>
                <div className="text-[11px] opacity-85">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          {/* Crear */}
          <div
            className={`rounded-2xl border-2 p-4 shadow-sm transition-all ${
              composer ? "border-gold bg-[#fff8e6] shadow-lg shadow-gold/20" : "border-dashed border-slate-300 bg-white hover:border-gold"
            }`}
          >
            {composer ? (
              <NoteForm autoFocus defaultDate={day ?? undefined} onCancel={() => setComposer(false)} onSaved={() => router.refresh()} />
            ) : (
              <button onClick={() => setComposer(true)} className="flex w-full items-center gap-3 text-left text-slate-500">
                <span className="grid size-9 place-items-center rounded-xl bg-gold text-brand-dark">
                  <IconPlus size={18} />
                </span>
                Escriba una nota o una tarea personal…
              </button>
            )}
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-sm">
              {(
                [
                  ["todas", "Todas"],
                  ["pendientes", "Tareas pendientes"],
                  ["fecha", "Con fecha"],
                  ["hechas", "Completadas"],
                ] as [Filter, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`rounded-lg px-3 py-1.5 transition ${filter === k ? "bg-brand text-white shadow-sm" : "text-slate-600 hover:bg-brand-light"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative min-w-48 flex-1">
              <IconSearch size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en mis notas…" className="input pl-9" />
            </div>
            {day && (
              <span className="badge bg-brand py-1 text-white">
                <IconCalendar size={12} /> {formatDue(`${day}T12:00:00-05:00`).split(" · ")[0]}
                <button onClick={() => setDay(null)} aria-label="Quitar filtro">
                  <IconX size={12} />
                </button>
              </span>
            )}
          </div>

          {pinned.length > 0 && (
            <div>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                <IconPin size={13} /> Fijadas
              </h2>
              <Grid>
                {pinned.map((n, i) => (
                  <Card key={n.id} n={n} i={i} now={now} confirm={confirmDelete === n.id} {...handlers(n)} />
                ))}
              </Grid>
            </div>
          )}

          <div>
            {pinned.length > 0 && others.length > 0 && (
              <h2 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">Otras</h2>
            )}
            <Grid>
              {others.map((n, i) => (
                <Card key={n.id} n={n} i={i + pinned.length} now={now} confirm={confirmDelete === n.id} {...handlers(n)} />
              ))}
            </Grid>
            {!visible.length && (
              <div className="card grid place-items-center py-14 text-center">
                <div>
                  <IconNote size={40} className="mx-auto text-slate-300" />
                  <p className="mt-3 font-medium text-slate-600">{list.length ? "Ninguna nota coincide con el filtro." : "Aún no tiene notas."}</p>
                  {!list.length && (
                    <button onClick={() => setComposer(true)} className="btn btn-gold mt-4">
                      <IconPlus size={16} /> Crear mi primera nota
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-5">
          <MiniCalendar notes={list} selected={day} onSelect={setDay} today={today} />
          <div className="card p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-brand">
              <IconBell size={15} /> Próximos 7 días
            </h3>
            <ul className="space-y-2">
              {upcoming.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => setEditing(n)}
                    className="flex w-full items-center gap-2 rounded-lg p-2 text-left transition hover:bg-brand-light"
                  >
                    <span className={`h-8 w-1 rounded-full ${COLOR_STYLE[n.color].dot}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{n.title}</span>
                      <span className="text-xs text-slate-500">{formatDue(n.dueAt!)}</span>
                    </span>
                  </button>
                </li>
              ))}
              {!upcoming.length && <li className="text-xs text-slate-400">Nada programado esta semana.</li>}
            </ul>
          </div>
        </aside>
      </div>

      {/* Edición */}
      {editing && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-brand-dark/50 p-4 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}
        >
          <div className={`w-full max-w-xl rounded-3xl border-2 p-6 shadow-2xl animate-pop ${COLOR_STYLE[editing.color].card}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">Editar nota</span>
              <button onClick={() => setEditing(null)} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-white" aria-label="Cerrar">
                <IconX size={18} />
              </button>
            </div>
            <NoteForm
              key={editing.id}
              note={editing}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                router.refresh();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );

  function handlers(n: NoteItem) {
    return {
      onDone: () => run({ type: "done", id: n.id }, () => toggleNoteDone(n.id)),
      onPin: () => run({ type: "pin", id: n.id }, () => toggleNotePinned(n.id)),
      onEdit: () => setEditing(n),
      onDelete: () => {
        if (confirmDelete !== n.id) {
          setConfirmDelete(n.id);
          setTimeout(() => setConfirmDelete((c) => (c === n.id ? null : c)), 5000);
          return;
        }
        setConfirmDelete(null);
        run({ type: "delete", id: n.id }, () => deleteNote(n.id));
      },
    };
  }
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="columns-1 gap-4 sm:columns-2 xl:columns-3 [&>*]:mb-4">{children}</div>;
}

function Card({
  n,
  i,
  now,
  confirm,
  onDone,
  onPin,
  onEdit,
  onDelete,
}: {
  n: NoteItem;
  i: number;
  now: number;
  confirm: boolean;
  onDone: () => void;
  onPin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const tone = dueTone(n, now);
  const remindLabel = REMIND_OPTIONS.find((o) => o.value === n.remindMinutes)?.label;
  return (
    <article
      style={{ ["--i" as string]: Math.min(i, 12) }}
      className={`group relative break-inside-avoid rounded-2xl border-2 p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:-rotate-[0.6deg] hover:shadow-xl animate-fade-up stagger ${
        COLOR_STYLE[n.color].card
      } ${n.done ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-2">
        {n.isTask && (
          <button onClick={onDone} aria-label={n.done ? "Marcar pendiente" : "Marcar completada"} className="mt-0.5 text-brand transition hover:scale-110">
            {n.done ? <IconSquareCheck size={20} className="text-emerald-600" /> : <IconSquare size={20} />}
          </button>
        )}
        <h3 className={`flex-1 font-semibold break-words text-slate-900 ${n.done ? "line-through decoration-2" : ""}`}>{n.title}</h3>
        <button
          onClick={onPin}
          aria-label={n.pinned ? "Desfijar" : "Fijar"}
          className={`transition ${n.pinned ? "text-accent" : "text-slate-400 opacity-0 group-hover:opacity-100 hover:text-brand"}`}
        >
          <IconPin size={16} className={n.pinned ? "fill-accent/20" : ""} />
        </button>
      </div>

      {n.content && (
        <p className={`mt-2 line-clamp-[10] text-sm whitespace-pre-wrap text-slate-700 ${n.done ? "line-through" : ""}`}>{n.content}</p>
      )}

      {n.dueAt && (
        <div
          className={`mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
            tone === "overdue" ? "bg-accent text-white" : tone === "soon" ? "bg-gold text-brand-dark" : "bg-white/80 text-slate-600"
          }`}
          suppressHydrationWarning
        >
          {tone === "overdue" ? <IconAlert size={12} /> : <IconCalendar size={12} />}
          {tone === "overdue" && !n.done ? "Venció · " : ""}
          {formatDue(n.dueAt)}
          {n.remindMinutes !== null && !n.done && <IconBell size={11} className="ml-0.5" aria-label={`Recordatorio: ${remindLabel}`} />}
        </div>
      )}

      <div className="mt-3 flex items-center justify-end gap-1 opacity-60 transition group-hover:opacity-100">
        <button onClick={onEdit} className="grid size-8 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-brand" aria-label="Editar">
          <IconEdit size={15} />
        </button>
        <button
          onClick={onDelete}
          className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs transition ${
            confirm ? "bg-accent text-white" : "text-slate-600 hover:bg-white hover:text-accent"
          }`}
          aria-label="Eliminar"
        >
          <IconTrash size={15} />
          {confirm && "¿Eliminar?"}
        </button>
      </div>
    </article>
  );
}
