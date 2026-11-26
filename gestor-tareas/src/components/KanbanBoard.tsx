"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveMyTask } from "@/app/actions";
import { nextStatusesForAssignee, type AssignmentStatus } from "@/lib/permissions";
import { OriginBadge, PriorityBadge } from "./badges";
import { IconAlert, IconCalendar, IconCheck, IconClock, IconGrip, IconInbox, IconProgress } from "./icons";

export type BoardItem = {
  id: string; // id de la tarea
  title: string;
  status: AssignmentStatus;
  priority: "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
  dueLabel: string;
  overdue: boolean;
  origin: string;
  isPrivate: boolean;
  reviewComment: string | null;
  requiresApproval: boolean;
};

const COLUMNS: {
  key: AssignmentStatus;
  title: string;
  hint: string;
  accepts: AssignmentStatus[];
  bar: string;
  icon: typeof IconClock;
  iconCls: string;
}[] = [
  { key: "NO_REALIZADA", title: "No realizada", hint: "Incluye las devueltas", accepts: ["NO_REALIZADA", "DEVUELTA"], bar: "bg-gold", icon: IconClock, iconCls: "bg-gold-light text-amber-700" },
  { key: "EN_PROGRESO", title: "En progreso", hint: "Trabajando en ello", accepts: ["EN_PROGRESO"], bar: "bg-sky-500", icon: IconProgress, iconCls: "bg-sky-50 text-sky-700" },
  { key: "REALIZADA", title: "Realizada", hint: "Esperando revisión si aplica", accepts: ["REALIZADA"], bar: "bg-accent", icon: IconInbox, iconCls: "bg-accent-light text-accent" },
  { key: "APROBADA", title: "Aprobada", hint: "La dirección la aprobó", accepts: ["APROBADA"], bar: "bg-brand", icon: IconCheck, iconCls: "bg-brand-light text-brand" },
];

export function KanbanBoard({ items }: { items: BoardItem[] }) {
  const [optimistic, applyMove] = useOptimistic(items, (state, m: { id: string; status: AssignmentStatus }) =>
    state.map((it) => (it.id === m.id ? { ...it, status: m.status, reviewComment: null } : it)),
  );
  const [dragging, setDragging] = useState<BoardItem | null>(null);
  const [over, setOver] = useState<AssignmentStatus | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  function canDrop(target: AssignmentStatus, item: BoardItem | null) {
    if (!item) return false;
    if (item.status === target) return false;
    return nextStatusesForAssignee(item.status).includes(target);
  }

  function showToast(kind: "ok" | "error", text: string) {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 3200);
  }

  function drop(target: AssignmentStatus) {
    const item = dragging;
    setOver(null);
    setDragging(null);
    if (!item || item.status === target) return;
    if (!canDrop(target, item)) {
      showToast("error", target === "APROBADA" ? "Solo la dirección puede aprobar una tarea." : "Ese cambio de estado no está permitido.");
      return;
    }
    startTransition(async () => {
      applyMove({ id: item.id, status: target });
      const res = await moveMyTask(item.id, target);
      if (res.error) showToast("error", res.error);
      else showToast("ok", `“${item.title}” movida a ${COLUMNS.find((c) => c.key === target)!.title.toLowerCase()}.`);
    });
  }

  return (
    <div className="relative">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col, ci) => {
          const list = optimistic.filter((it) => col.accepts.includes(it.status));
          const shown = col.key === "APROBADA" ? list.slice(0, 20) : list;
          const allowed = canDrop(col.key, dragging);
          const isOver = over === col.key;
          return (
            <section
              key={col.key}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = allowed ? "move" : "none";
                setOver(col.key);
              }}
              onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                drop(col.key);
              }}
              style={{ ["--i" as string]: ci }}
              className={`relative flex min-h-64 flex-col overflow-hidden rounded-2xl border bg-white/70 transition-all duration-200 animate-fade-up stagger ${
                dragging && allowed ? "border-dashed border-brand/50 bg-brand-light/60" : "border-slate-200/80"
              } ${isOver && allowed ? "scale-[1.02] border-brand bg-brand-light shadow-lg shadow-brand/10" : ""} ${
                dragging && !allowed && dragging.status !== col.key ? "opacity-60" : ""
              }`}
            >
              <div className={`h-1 ${col.bar}`} />
              <header className="flex items-center gap-2 px-3 pt-3">
                <span className={`grid size-8 place-items-center rounded-xl ${col.iconCls}`}>
                  <col.icon size={17} />
                </span>
                <div className="flex-1 leading-tight">
                  <h2 className="text-sm font-semibold text-slate-800">{col.title}</h2>
                  <p className="text-[11px] text-slate-500">{col.hint}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{list.length}</span>
              </header>
              <div className="flex-1 space-y-2 p-3">
                {shown.map((it) => (
                  <Card
                    key={it.id}
                    item={it}
                    draggable={col.key !== "APROBADA"}
                    onDragStart={() => setDragging(it)}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    isDragging={dragging?.id === it.id}
                  />
                ))}
                {!shown.length && (
                  <div className="grid h-24 place-items-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                    {dragging && allowed ? "Suelte aquí" : "Sin tareas"}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <IconGrip size={14} /> Arrastre una tarjeta a otra columna para cambiar su estado. Para adjuntar evidencia, abra la tarea.
      </p>

      {toast && (
        <div
          role="status"
          className={`fixed right-6 bottom-6 z-50 flex max-w-sm items-center gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-xl animate-slide-in ${
            toast.kind === "ok" ? "bg-brand" : "bg-accent"
          }`}
        >
          {toast.kind === "ok" ? <IconCheck size={18} /> : <IconAlert size={18} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

function Card({
  item,
  draggable,
  onDragStart,
  onDragEnd,
  isDragging,
}: {
  item: BoardItem;
  draggable: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  isDragging: boolean;
}) {
  return (
    <Link
      href={`/tareas/${item.id}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={`group block rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md ${
        draggable ? "cursor-grab active:cursor-grabbing" : ""
      } ${isDragging ? "rotate-2 opacity-40" : ""} ${item.status === "DEVUELTA" ? "border-l-4 border-l-accent" : ""}`}
    >
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <OriginBadge label={item.origin} isPrivate={item.isPrivate} />
        <PriorityBadge priority={item.priority} />
        {item.status === "DEVUELTA" && <span className="badge bg-accent text-white">Devuelta</span>}
        {item.status === "REALIZADA" && item.requiresApproval && <span className="badge bg-gold-light text-amber-800">En revisión</span>}
      </div>
      <div className="text-sm font-medium text-slate-900 group-hover:text-brand">{item.title}</div>
      {item.status === "DEVUELTA" && item.reviewComment && (
        <p className="mt-1 line-clamp-2 text-xs text-accent">“{item.reviewComment}”</p>
      )}
      <div className={`mt-2 flex items-center gap-1 text-xs ${item.overdue ? "font-semibold text-accent" : "text-slate-500"}`}>
        <IconCalendar size={13} />
        {item.overdue ? "Vencida · " : ""}
        {item.dueLabel}
      </div>
    </Link>
  );
}
