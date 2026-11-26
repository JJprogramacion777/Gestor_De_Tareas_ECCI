import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { formatDateTime, ROLE_LABEL } from "@/lib/tasks";
import { Avatar } from "@/components/Avatar";
import { CountUp } from "@/components/CountUp";
import { ProgressRing } from "@/components/ProgressRing";
import {
  AreaIcon,
  IconAlert,
  IconArrowRight,
  IconChart,
  IconClock,
  IconShield,
  IconUser,
  IconUsers,
} from "@/components/icons";

type Tone = "brand" | "accent" | "gold" | "sky";
const TONES: Record<Tone, { icon: string; bar: string }> = {
  brand: { icon: "bg-brand-light text-brand", bar: "bg-brand" },
  accent: { icon: "bg-accent-light text-accent", bar: "bg-accent" },
  gold: { icon: "bg-gold-light text-amber-700", bar: "bg-gold" },
  sky: { icon: "bg-sky-50 text-sky-700", bar: "bg-sky-500" },
};

function Stat({
  label,
  value,
  hint,
  tone,
  icon: Icon,
  i,
}: {
  label: string;
  value: number;
  hint?: string;
  tone: Tone;
  icon: typeof IconUsers;
  i: number;
}) {
  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 animate-fade-up stagger"
      style={{ ["--i" as string]: i }}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">{label}</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            <CountUp value={value} />
          </div>
        </div>
        <span className={`grid size-11 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 ${TONES[tone].icon}`}>
          <Icon size={22} />
        </span>
      </div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
      <div className={`absolute inset-x-0 bottom-0 h-1.5 ${TONES[tone].bar}`} />
    </div>
  );
}

export default async function AdminDashboard() {
  const me = await requireAdmin();
  const program = { programId: me.programId };
  const now = new Date();

  const [users, areas, taskCount, assignmentsByStatus, overdue] = await Promise.all([
    prisma.user.findMany({ where: program, orderBy: { name: "asc" } }),
    prisma.area.findMany({ where: program, include: { _count: { select: { memberships: true } } }, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    prisma.task.count({ where: { ...program, scope: { not: "PERSONAL" } } }),
    prisma.taskAssignment.groupBy({
      by: ["status"],
      where: { task: { ...program, scope: { not: "PERSONAL" }, publication: "PUBLICADA" } },
      _count: true,
    }),
    prisma.taskAssignment.count({
      where: {
        status: { in: ["NO_REALIZADA", "EN_PROGRESO", "DEVUELTA"] },
        task: { ...program, scope: { not: "PERSONAL" }, publication: "PUBLICADA", dueDate: { lt: now } },
      },
    }),
  ]);

  const active = users.filter((u) => u.active);
  const teachers = active.filter((u) => u.role === "PROFESOR");
  const staff = active.filter((u) => u.role !== "PROFESOR" && u.role !== "ADMIN");
  const neverLoggedIn = active.filter((u) => !u.lastLoginAt);
  const recent = active
    .filter((u) => u.lastLoginAt)
    .sort((a, b) => b.lastLoginAt!.getTime() - a.lastLoginAt!.getTime())
    .slice(0, 6);
  const byTypology = (t: "TIEMPO_COMPLETO" | "MEDIO_TIEMPO" | "CATEDRA") => teachers.filter((u) => u.typology === t).length;
  const status = Object.fromEntries(assignmentsByStatus.map((s) => [s.status, s._count])) as Record<string, number>;
  const totalAssignments = Object.values(status).reduce((a, b) => a + b, 0);
  const approved = status.APROBADA ?? 0;
  const loginRate = active.length ? ((active.length - neverLoggedIn.length) / active.length) * 100 : 0;
  const maxMembers = Math.max(1, ...areas.map((a) => a._count.memberships));

  const statusBars = [
    { k: "NO_REALIZADA", label: "No realizadas", cls: "bg-gold" },
    { k: "EN_PROGRESO", label: "En progreso", cls: "bg-sky-500" },
    { k: "REALIZADA", label: "Por revisar", cls: "bg-accent" },
    { k: "DEVUELTA", label: "Devueltas", cls: "bg-accent/60" },
    { k: "APROBADA", label: "Aprobadas", cls: "bg-brand" },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-brand to-brand-dark p-6 text-white shadow-xl shadow-brand/20 animate-fade-up md:p-8">
        <div className="pointer-events-none absolute -top-10 right-1/4 size-48 rounded-full bg-gold/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-64 flex-1">
            <p className="flex items-center gap-1.5 text-sm text-gold">
              <IconShield size={16} /> Administración del sistema
            </p>
            <h1 className="mt-1 text-3xl font-bold">Panel de administración</h1>
            <p className="mt-2 max-w-lg text-white/80">
              Gestione quién tiene acceso, revise el uso del sistema y la participación de los docentes.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/admin/usuarios" className="btn btn-gold">
                <IconUsers size={16} /> Gestionar usuarios
              </Link>
              <Link href="/admin/usuarios?modo=masivo" className="btn border border-white/30 text-white hover:bg-white/10">
                Registrar varios correos
              </Link>
            </div>
          </div>
          <div className="flex gap-6">
            <div className="flex flex-col items-center gap-1">
              <ProgressRing percent={loginRate} size={116} label="han ingresado" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <ProgressRing
                percent={totalAssignments ? (approved / totalAssignments) * 100 : 0}
                size={116}
                color="#ffffff"
                label="aprobadas"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat i={1} label="Usuarios activos" value={active.length} hint={`${users.length - active.length} sin acceso`} tone="brand" icon={IconUsers} />
        <Stat
          i={2}
          label="Profesores"
          value={teachers.length}
          hint={`TC ${byTypology("TIEMPO_COMPLETO")} · MT ${byTypology("MEDIO_TIEMPO")} · Cátedra ${byTypology("CATEDRA")}`}
          tone="gold"
          icon={IconUser}
        />
        <Stat i={3} label="Dirección y escuela" value={staff.length} hint="Directores, asistentes y decanatura" tone="sky" icon={IconShield} />
        <Stat i={4} label="Sin primer ingreso" value={neverLoggedIn.length} hint="Registrados que aún no entran" tone="accent" icon={IconClock} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2 animate-fade-up stagger" style={{ ["--i" as string]: 5 }}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-brand">
              <IconChart size={18} /> Estado de las asignaciones
            </h2>
            <span className="text-xs text-slate-500">
              {taskCount} tareas · {totalAssignments} asignaciones
              {overdue > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 font-semibold text-accent">
                  <IconAlert size={13} /> {overdue} vencidas
                </span>
              )}
            </span>
          </div>
          <div className="mb-4 flex h-4 overflow-hidden rounded-full bg-slate-100">
            {statusBars.map((s) =>
              status[s.k] ? (
                <div
                  key={s.k}
                  title={`${s.label}: ${status[s.k]}`}
                  className={`${s.cls} transition-all duration-700 hover:brightness-110`}
                  style={{ width: `${(status[s.k] / totalAssignments) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {statusBars.map((s) => (
              <div key={s.k} className="rounded-xl bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className={`size-2.5 rounded-full ${s.cls}`} />
                  {s.label}
                </div>
                <div className="mt-1 text-xl font-bold">
                  <CountUp value={status[s.k] ?? 0} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card animate-fade-up stagger" style={{ ["--i" as string]: 6 }}>
          <h2 className="mb-3 font-semibold text-brand">Funciones y dimensiones</h2>
          <ul className="space-y-3">
            {areas.map((a) => (
              <li key={a.id}>
                <div className="mb-1 flex items-center gap-2 text-sm">
                  <span className={`grid size-7 place-items-center rounded-lg ${a.kind === "FUNCION" ? "bg-brand text-white" : "bg-gold text-brand-dark"}`}>
                    <AreaIcon name={a.name} size={14} />
                  </span>
                  <span className="flex-1 truncate">{a.name}</span>
                  <span className="text-xs font-semibold text-slate-600">{a._count.memberships}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${a.kind === "FUNCION" ? "bg-brand" : "bg-gold"}`}
                    style={{ width: `${(a._count.memberships / maxMembers) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card animate-fade-up stagger" style={{ ["--i" as string]: 7 }}>
          <h2 className="mb-3 font-semibold text-brand">Pendientes de primer ingreso</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {neverLoggedIn.slice(0, 8).map((u) => (
              <li key={u.id}>
                <Link href={`/admin/usuarios?editar=${u.id}`} className="group flex items-center gap-3 rounded-lg px-1 py-2 transition hover:bg-brand-light">
                  <Avatar name={u.name} image={u.image} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{u.name}</div>
                    <div className="truncate text-xs text-slate-500">{u.email}</div>
                  </div>
                  <IconArrowRight size={15} className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand" />
                </Link>
              </li>
            ))}
            {!neverLoggedIn.length && <li className="py-2 text-slate-400">Todos han ingresado al menos una vez.</li>}
            {neverLoggedIn.length > 8 && <li className="pt-2 text-xs text-slate-500">y {neverLoggedIn.length - 8} más…</li>}
          </ul>
        </section>

        <section className="card animate-fade-up stagger" style={{ ["--i" as string]: 8 }}>
          <h2 className="mb-3 font-semibold text-brand">Últimos ingresos</h2>
          <ol className="relative space-y-4 border-l-2 border-brand-light pl-5">
            {recent.map((u) => (
              <li key={u.id} className="relative">
                <span className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-white bg-gold ring-2 ring-gold/30" />
                <div className="flex items-center gap-2">
                  <Avatar name={u.name} image={u.image} size={28} />
                  <div className="leading-tight">
                    <div className="text-sm font-medium">{u.name}</div>
                    <div className="text-xs text-slate-500">
                      {ROLE_LABEL[u.role]} · {formatDateTime(u.lastLoginAt!)}
                    </div>
                  </div>
                </div>
              </li>
            ))}
            {!recent.length && <li className="text-sm text-slate-400">Aún no hay ingresos.</li>}
          </ol>
        </section>
      </div>
    </div>
  );
}
