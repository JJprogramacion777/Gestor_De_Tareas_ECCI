"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { IconSearch } from "@/components/icons";

export type TeacherRow = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  typology: "TIEMPO_COMPLETO" | "MEDIO_TIEMPO" | "CATEDRA" | null;
  areas: string[];
  open: number;
  overdue: number;
  percent: number;
};

const TYPO = {
  TIEMPO_COMPLETO: { label: "Tiempo completo", short: "TC", cls: "bg-brand text-white" },
  MEDIO_TIEMPO: { label: "Medio tiempo", short: "MT", cls: "bg-gold text-brand-dark" },
  CATEDRA: { label: "Cátedra", short: "CAT", cls: "bg-accent text-white" },
} as const;

export function TeacherList({ teachers, selectedId }: { teachers: TeacherRow[]; selectedId?: string }) {
  const [q, setQ] = useState("");
  const [typ, setTyp] = useState<keyof typeof TYPO | "">("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return teachers.filter(
      (t) =>
        (!typ || t.typology === typ) &&
        (!s || t.name.toLowerCase().includes(s) || t.email.toLowerCase().includes(s) || t.areas.some((a) => a.toLowerCase().includes(s))),
    );
  }, [teachers, q, typ]);

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="relative">
        <IconSearch size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar docente o función…"
          className="input pl-9"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(["", "TIEMPO_COMPLETO", "MEDIO_TIEMPO", "CATEDRA"] as const).map((k) => (
          <button
            key={k || "all"}
            onClick={() => setTyp(k)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              typ === k ? "bg-brand text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-brand-light hover:text-brand"
            }`}
          >
            {k ? TYPO[k].label : "Todos"}
          </button>
        ))}
      </div>

      <ul className="-mx-1 max-h-[65vh] space-y-1 overflow-y-auto px-1">
        {filtered.map((t, i) => {
          const active = t.id === selectedId;
          return (
            <li key={t.id} className="animate-fade-up stagger" style={{ ["--i" as string]: Math.min(i, 10) }}>
              <Link
                href={`/docentes?id=${t.id}`}
                scroll={false}
                className={`flex items-center gap-3 rounded-xl border p-2.5 transition-all duration-200 ${
                  active
                    ? "border-brand bg-brand text-white shadow-lg shadow-brand/25"
                    : "border-transparent hover:border-brand/20 hover:bg-brand-light"
                }`}
              >
                <Avatar name={t.name} image={t.image} size={42} className={active ? "ring-2 ring-gold" : ""} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.name}</div>
                  <div className={`truncate text-xs ${active ? "text-white/75" : "text-slate-500"}`}>
                    {t.areas.length ? t.areas.join(" · ") : "Sin función asignada"}
                  </div>
                  <div className={`mt-1.5 h-1 overflow-hidden rounded-full ${active ? "bg-white/20" : "bg-slate-100"}`}>
                    <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${t.percent}%` }} />
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {t.typology && (
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${TYPO[t.typology].cls}`}>{TYPO[t.typology].short}</span>
                  )}
                  {t.overdue > 0 && (
                    <span className={`text-[10px] font-semibold ${active ? "text-gold" : "text-accent"}`}>{t.overdue} vencida(s)</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
        {!filtered.length && <li className="py-8 text-center text-sm text-slate-400">No hay docentes con ese filtro.</li>}
      </ul>
      <p className="text-center text-xs text-slate-400">
        {filtered.length} de {teachers.length} docentes
      </p>
    </div>
  );
}
