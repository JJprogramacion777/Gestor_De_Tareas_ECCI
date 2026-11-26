"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { IconLogout, IconMenu, IconX } from "./icons";

export type NavLink = { href: string; label: string; count?: number };

function isActive(pathname: string, href: string) {
  if (href === "/" || href === "/admin") return pathname === href;
  if (href === "/tareas") return pathname === "/tareas";
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavBar({
  links,
  home,
  user,
  signOutAction,
  bell,
}: {
  links: NavLink[];
  home: string;
  bell?: React.ReactNode;
  user: { name: string; image: string | null; subtitle: string };
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5">
        <Link href={home} className="flex shrink-0 items-center gap-3">
          <Image src="/logo-ecci.png" alt="Universidad ECCI" width={110} height={42} priority className="h-9 w-auto" />
          <span className="hidden border-l border-slate-200 pl-3 text-sm leading-tight font-semibold text-brand xl:block">
            Gestor de
            <br />
            Tareas Docentes
          </span>
        </Link>

        <nav className="ml-2 hidden flex-1 items-center gap-1 lg:flex">
          {links.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`relative rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  active ? "bg-brand text-white shadow-sm shadow-brand/30" : "text-slate-600 hover:bg-brand-light hover:text-brand"
                }`}
              >
                {l.label}
                {l.count ? (
                  <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-white ring-2 ring-white animate-pop">
                    {l.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {bell}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          <div className="hidden text-right leading-tight xl:block">
            <div className="text-sm font-semibold text-slate-800">{user.name}</div>
            <div className="text-xs text-slate-500">{user.subtitle}</div>
          </div>
          <Avatar name={user.name} image={user.image} size={38} className="ring-2 ring-gold/70" />
          <form action={signOutAction}>
            <button title="Salir" className="grid size-9 place-items-center rounded-xl text-slate-500 transition hover:bg-accent-light hover:text-accent">
              <IconLogout size={18} />
              <span className="sr-only">Salir</span>
            </button>
          </form>
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <button className="rounded-xl p-2 text-brand" onClick={() => setOpen((o) => !o)} aria-label="Menú">
            {open ? <IconX /> : <IconMenu />}
          </button>
        </div>
      </div>

      {/* Franja con los colores del logo */}
      <div className="flex h-1">
        <div className="flex-[3] bg-brand" />
        <div className="flex-1 bg-accent" />
        <div className="flex-1 bg-gold" />
        <div className="flex-[3] bg-brand" />
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden animate-fade-in">
          <div className="mb-3 flex items-center gap-3">
            <Avatar name={user.name} image={user.image} size={36} />
            <div className="leading-tight">
              <div className="text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-slate-500">{user.subtitle}</div>
            </div>
          </div>
          <nav className="grid gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`flex justify-between rounded-xl px-3 py-2 text-sm ${
                  isActive(pathname, l.href) ? "bg-brand text-white" : "text-slate-700 hover:bg-brand-light"
                }`}
              >
                {l.label}
                {l.count ? <span className="rounded-full bg-accent px-2 text-xs text-white">{l.count}</span> : null}
              </Link>
            ))}
          </nav>
          <form action={signOutAction} className="mt-2">
            <button className="btn btn-secondary w-full">Salir</button>
          </form>
        </div>
      )}
    </header>
  );
}
