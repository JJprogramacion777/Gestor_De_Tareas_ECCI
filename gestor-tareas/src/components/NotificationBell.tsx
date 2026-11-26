"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  clearReadNotifications,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type BellItem,
} from "@/app/notes-actions";
import { relativeTime } from "@/lib/reminders";
import { IconAlert, IconBell, IconCheck, IconClock, IconInbox, IconNote, IconPlus, IconUser, IconX } from "./icons";

const POLL_MS = 60_000;

const TYPE_STYLE: Record<string, { icon: typeof IconBell; cls: string }> = {
  RECORDATORIO_NOTA: { icon: IconNote, cls: "bg-gold-light text-amber-700" },
  NOTA_VENCIDA: { icon: IconAlert, cls: "bg-accent-light text-accent" },
  TAREA_PROXIMA: { icon: IconClock, cls: "bg-gold-light text-amber-700" },
  TAREA_VENCIDA: { icon: IconAlert, cls: "bg-accent-light text-accent" },
  TAREA_ASIGNADA: { icon: IconPlus, cls: "bg-brand-light text-brand" },
  TAREA_APROBADA: { icon: IconCheck, cls: "bg-emerald-50 text-emerald-700" },
  TAREA_DEVUELTA: { icon: IconAlert, cls: "bg-accent-light text-accent" },
  ENTREGA_RECIBIDA: { icon: IconInbox, cls: "bg-sky-50 text-sky-700" },
  PRIMER_INGRESO: { icon: IconUser, cls: "bg-brand-light text-brand" },
};

export function NotificationBell({ initial }: { initial: { items: BellItem[]; unread: number } }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [open, setOpen] = useState(false);
  const [ring, setRing] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [, startTransition] = useTransition();
  const seen = useRef(new Set(initial.items.map((i) => i.id)));
  const box = useRef<HTMLDivElement>(null);

  // Cuando el servidor vuelve a renderizar el menú (al navegar o guardar), usar sus datos frescos.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setData(initial);
    if (initial.unread > data.unread) setRing(true);
  }
  useEffect(() => {
    if (!ring) return;
    const t = setTimeout(() => setRing(false), 1200);
    return () => clearTimeout(t);
  }, [ring]);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchNotifications();
      const fresh = next.items.filter((i) => !i.read && !seen.current.has(i.id));
      next.items.forEach((i) => seen.current.add(i.id));
      setData(next);
      if (fresh.length) {
        setRing(true);
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          for (const n of fresh.slice(0, 3)) {
            new Notification(n.title, { body: n.body, icon: "/logo-ecci-icono.png", tag: n.id });
          }
        }
      }
    } catch {
      // sin conexión o sesión expirada: se reintenta en el siguiente ciclo
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission), 0);
    const id = setInterval(refresh, POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(t);
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openItem(item: BellItem) {
    setOpen(false);
    if (!item.read) {
      setData((d) => ({
        unread: Math.max(0, d.unread - 1),
        items: d.items.map((i) => (i.id === item.id ? { ...i, read: true } : i)),
      }));
      startTransition(() => markNotificationRead(item.id));
    }
    if (item.href) router.push(item.href);
  }

  function markAll() {
    setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
    startTransition(() => markAllNotificationsRead());
  }

  function clearRead() {
    setData((d) => ({ ...d, items: d.items.filter((i) => !i.read) }));
    startTransition(() => clearReadNotifications());
  }

  async function enableDesktop() {
    if (typeof Notification === "undefined") return;
    setPermission(await Notification.requestPermission());
  }

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) refresh();
        }}
        aria-label={`Notificaciones${data.unread ? `: ${data.unread} sin leer` : ""}`}
        className={`relative grid size-10 place-items-center rounded-xl transition ${
          open ? "bg-brand text-white" : "text-slate-600 hover:bg-brand-light hover:text-brand"
        }`}
      >
        <IconBell size={20} className={ring ? "animate-swing" : ""} />
        {data.unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-white ring-2 ring-white animate-pop">
            {data.unread > 99 ? "99+" : data.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-brand/15 animate-pop">
          <div className="flex items-center justify-between bg-gradient-to-r from-brand to-brand-dark px-4 py-3 text-white">
            <div>
              <div className="font-semibold">Notificaciones</div>
              <div className="text-xs text-white/70">{data.unread ? `${data.unread} sin leer` : "Todo al día"}</div>
            </div>
            {data.unread > 0 && (
              <button onClick={markAll} className="rounded-lg bg-white/10 px-2 py-1 text-xs hover:bg-white/20">
                Marcar todas como leídas
              </button>
            )}
          </div>

          <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
            {data.items.map((n) => {
              const st = TYPE_STYLE[n.type] ?? { icon: IconBell, cls: "bg-slate-100 text-slate-600" };
              return (
                <li key={n.id}>
                  <button
                    onClick={() => openItem(n)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-brand-light/60 ${n.read ? "" : "bg-gold-light/40"}`}
                  >
                    <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${st.cls}`}>
                      <st.icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read ? "text-slate-600" : "font-semibold text-slate-900"}`}>{n.title}</span>
                      {n.body && <span className="block truncate text-xs text-slate-500">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-slate-400" suppressHydrationWarning>
                        {relativeTime(new Date(n.createdAt))}
                      </span>
                    </span>
                    {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" />}
                  </button>
                </li>
              );
            })}
            {!data.items.length && (
              <li className="px-4 py-10 text-center text-sm text-slate-400">
                <IconBell size={28} className="mx-auto mb-2 text-slate-300" />
                No tiene notificaciones.
              </li>
            )}
          </ul>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs">
            {permission === "default" ? (
              <button onClick={enableDesktop} className="font-medium text-brand hover:underline">
                Activar avisos de escritorio
              </button>
            ) : permission === "granted" ? (
              <span className="flex items-center gap-1 text-emerald-700">
                <IconCheck size={13} /> Avisos de escritorio activos
              </span>
            ) : (
              <span className="flex items-center gap-1 text-slate-400">
                <IconX size={13} /> Avisos de escritorio bloqueados
              </span>
            )}
            {data.items.some((i) => i.read) && (
              <button onClick={clearRead} className="text-slate-500 hover:text-accent">
                Limpiar leídas
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
