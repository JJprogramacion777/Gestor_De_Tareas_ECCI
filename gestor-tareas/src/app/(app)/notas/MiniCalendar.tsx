"use client";

import { useMemo, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { COLOR_STYLE, dayKey, type NoteItem } from "./shared";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

export function MiniCalendar({
  notes,
  selected,
  onSelect,
  today,
}: {
  notes: NoteItem[];
  selected: string | null;
  onSelect: (day: string | null) => void;
  today: string; // YYYY-MM-DD
}) {
  const [ty, tm] = today.split("-").map(Number);
  const [view, setView] = useState({ y: ty, m: tm - 1 });

  const byDay = useMemo(() => {
    const map = new Map<string, NoteItem[]>();
    for (const n of notes) {
      if (!n.dueAt) continue;
      const k = dayKey(new Date(n.dueAt));
      map.set(k, [...(map.get(k) ?? []), n]);
    }
    return map;
  }, [notes]);

  const first = new Date(Date.UTC(view.y, view.m, 1));
  const daysInMonth = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // lunes primero
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const title = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const move = (delta: number) =>
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.m + delta, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => move(-1)} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-brand-light hover:text-brand" aria-label="Mes anterior">
          <IconChevronLeft size={18} />
        </button>
        <div className="text-sm font-semibold text-brand first-letter:uppercase">{title}</div>
        <button onClick={() => move(1)} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-brand-light hover:text-brand" aria-label="Mes siguiente">
          <IconChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
        {WEEKDAYS.map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const key = `${view.y}-${String(view.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const items = byDay.get(key) ?? [];
          const isToday = key === today;
          const isSel = key === selected;
          return (
            <button
              key={i}
              onClick={() => onSelect(isSel ? null : key)}
              title={items.map((n) => n.title).join("\n") || undefined}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-xs transition ${
                isSel
                  ? "bg-brand font-bold text-white shadow-md shadow-brand/30"
                  : isToday
                    ? "bg-gold-light font-bold text-brand ring-1 ring-gold"
                    : items.length
                      ? "font-semibold text-slate-800 hover:bg-brand-light"
                      : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {day}
              {items.length > 0 && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {items.slice(0, 3).map((n) => (
                    <span key={n.id} className={`size-1 rounded-full ${isSel ? "bg-white" : COLOR_STYLE[n.color].dot} ${n.done ? "opacity-40" : ""}`} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <button
          onClick={() => {
            setView({ y: ty, m: tm - 1 });
            onSelect(today);
          }}
          className="font-medium text-brand hover:underline"
        >
          Hoy
        </button>
        {selected && (
          <button onClick={() => onSelect(null)} className="text-slate-500 hover:text-accent">
            Quitar filtro de día
          </button>
        )}
      </div>
    </div>
  );
}
