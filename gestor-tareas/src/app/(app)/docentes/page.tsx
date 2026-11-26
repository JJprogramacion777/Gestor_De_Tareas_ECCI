import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { formatDate, formatDateTime, isOverdue, originLabel, ROLE_LABEL, TYPOLOGY_LABEL } from "@/lib/tasks";
import { Avatar } from "@/components/Avatar";
import { CountUp } from "@/components/CountUp";
import { ProgressRing } from "@/components/ProgressRing";
import { PriorityBadge, StatusBadge } from "@/components/badges";
import {
  AreaIcon,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconInbox,
  IconMail,
  IconPlus,
  IconProgress,
  IconUser,
} from "@/components/icons";
import { TeacherList, type TeacherRow } from "./TeacherList";

const OPEN = ["NO_REALIZADA", "EN_PROGRESO", "DEVUELTA"] as const;

export default async function TeachersPage({ searchParams }: PageProps<"/docentes">) {
  const me = await getCurrentUser();
  if (!me.isManager && !me.isAdmin) redirect("/");
  const sp = await searchParams;
  const selectedId = typeof sp.id === "string" ? sp.id : undefined;
  const now = new Date();

  const teachers = await prisma.user.findMany({
    where: { programId: me.programId, role: "PROFESOR", active: true },
    include: {
      memberships: { include: { area: true } },
      assignments: {
        where: { task: { scope: { not: "PERSONAL" }, publication: "PUBLICADA" } },
        select: { status: true, task: { select: { dueDate: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  const rows: TeacherRow[] = teachers.map((t) => {
    const total = t.assignments.length;
    const done = t.assignments.filter((a) => a.status === "APROBADA").length;
    return {
      id: t.id,
      name: t.name,
      email: t.email,
      image: t.image,
      typology: t.typology,
      areas: t.memberships.map((m) => m.area.name),
      open: t.assignments.filter((a) => (OPEN as readonly string[]).includes(a.status)).length,
      overdue: t.assignments.filter((a) => (OPEN as readonly string[]).includes(a.status) && a.task.dueDate && a.task.dueDate < now).length,
      percent: total ? Math.round((done / total) * 100) : 0,
    };
  });

  const selected = selectedId ? teachers.find((t) => t.id === selectedId) : undefined;

  return (
    <div className="space-y-5">
      <header className="animate-fade-up">
        <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">Equipo docente</p>
        <h1 className="text-3xl font-bold text-brand">Docentes del programa</h1>
        <p className="text-sm text-slate-600">Seleccione un docente para ver su perfil, su carga de tareas y sus funciones.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <TeacherList teachers={rows} selectedId={selectedId} />
        {selected ? (
          <TeacherProfile key={selected.id} userId={selected.id} canSeeTasks={me.isManager} isAdmin={me.isAdmin} />
        ) : (
          <EmptyState count={rows.length} />
        )}
      </div>
    </div>
  );
}

function EmptyState({ count }: { count: number }) {
  return (
    <div className="card grid min-h-[420px] place-items-center text-center animate-fade-in">
      <div>
        <div className="mx-auto grid grid-cols-2 gap-1.5" style={{ width: 88 }}>
          {[
            ["E", "bg-brand text-white"],
            ["C", "bg-accent text-white"],
            ["C", "bg-gold text-brand-dark"],
            ["I", "bg-brand text-white"],
          ].map(([l, c], i) => (
            <span key={i} className={`grid size-10 place-items-center rounded-lg text-lg font-bold animate-pop stagger ${c}`} style={{ ["--i" as string]: i }}>
              {l}
            </span>
          ))}
        </div>
        <h2 className="mt-5 text-lg font-semibold text-brand">Seleccione un docente</h2>
        <p className="mt-1 text-sm text-slate-500">Hay {count} docentes activos. Su perfil aparecerá aquí.</p>
      </div>
    </div>
  );
}

async function TeacherProfile({ userId, canSeeTasks, isAdmin }: { userId: string; canSeeTasks: boolean; isAdmin: boolean }) {
  const t = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      memberships: { include: { area: true }, orderBy: { area: { name: "asc" } } },
      assignments: {
        where: { task: { scope: { not: "PERSONAL" }, publication: "PUBLICADA" } },
        include: { task: { include: { area: true } } },
        orderBy: { updatedAt: "desc" },
      },
    },
  });
  const by = (s: string[]) => t.assignments.filter((a) => s.includes(a.status));
  const pending = by(["NO_REALIZADA", "DEVUELTA"]);
  const progress = by(["EN_PROGRESO"]);
  const review = by(["REALIZADA"]);
  const approved = by(["APROBADA"]);
  const total = t.assignments.length;
  const overdue = t.assignments.filter((a) => isOverdue(a.task.dueDate, a.status) && a.status !== "APROBADA").length;
  const percent = total ? (approved.length / total) * 100 : 0;
  const firstName = t.name.split(" ")[0];

  const stats = [
    { label: "Pendientes", value: pending.length, icon: IconClock, iconCls: "text-amber-500", bar: "bg-gold", hint: overdue ? `${overdue} vencida(s)` : "Al día" },
    { label: "En progreso", value: progress.length, icon: IconProgress, iconCls: "text-sky-600", bar: "bg-sky-500", hint: "Trabajando" },
    { label: "Por revisar", value: review.length, icon: IconInbox, iconCls: "text-accent", bar: "bg-accent", hint: "Esperan aprobación" },
    { label: "Aprobadas", value: approved.length, icon: IconCheck, iconCls: "text-brand", bar: "bg-brand", hint: `de ${total} asignadas` },
  ];

  return (
    <section className="space-y-6 animate-slide-in">
      {/* Encabezado tipo "¿Quién soy yo?" */}
      <div className="text-center">
        <p className="text-xs font-semibold tracking-[0.25em] text-slate-500 uppercase">Perfil del docente</p>
        <h2 className="mt-1 text-3xl font-bold text-brand">¿Quién es {firstName}?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
          {ROLE_LABEL[t.role]}
          {t.typology ? ` de ${TYPOLOGY_LABEL[t.typology].toLowerCase()}` : ""}
          {t.memberships.length
            ? `, vinculado(a) a ${t.memberships.map((m) => m.area.name).join(", ")}.`
            : t.typology === "CATEDRA"
              ? ". Recibe tareas asignadas por la dirección."
              : ". Aún no está vinculado(a) a una función o dimensión."}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(240px,0.9fr)_1.1fr]">
        {/* Tarjeta azul principal */}
        <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-brand to-brand-dark p-8 text-center text-white shadow-xl shadow-brand/25">
          <div className="pointer-events-none absolute -top-12 -left-12 size-40 rounded-full bg-gold/25 blur-2xl" />
          <div className="relative">
            <div className="rounded-full bg-gradient-to-br from-gold via-white to-accent p-1 shadow-2xl animate-pop">
              <Avatar name={t.name} image={t.image} size={120} className="ring-4 ring-brand" />
            </div>
          </div>
          <h3 className="relative mt-5 text-xl font-bold">{t.name}</h3>
          <p className="relative flex items-center gap-1 text-xs text-white/70">
            <IconMail size={13} /> {t.email}
          </p>
          <p className="relative mt-5 text-2xl leading-snug font-bold">
            {approved.length > 0 ? (
              <>
                ¡Ha completado <span className="text-gold">{approved.length}</span>{" "}
                {approved.length === 1 ? "tarea" : "tareas"} con éxito!
              </>
            ) : total > 0 ? (
              <>
                Tiene <span className="text-gold">{total}</span> {total === 1 ? "tarea asignada" : "tareas asignadas"}
              </>
            ) : (
              "Aún no tiene tareas asignadas"
            )}
          </p>
          <div className="relative mt-6">
            {canSeeTasks ? (
              <Link href={`/tareas/nueva?para=${t.id}`} className="btn btn-gold px-5 py-2.5 text-xs font-bold tracking-wide uppercase">
                <IconPlus size={15} /> Asignar tarea
              </Link>
            ) : isAdmin ? (
              <Link href={`/admin/usuarios?editar=${t.id}`} className="btn btn-gold px-5 py-2.5 text-xs font-bold tracking-wide uppercase">
                <IconUser size={15} /> Editar acceso
              </Link>
            ) : null}
          </div>
          <p className="relative mt-4 text-[11px] text-white/60">
            Último ingreso: {t.lastLoginAt ? formatDateTime(t.lastLoginAt) : "nunca"}
          </p>
        </div>

        {/* Tarjetas de estadísticas */}
        <div className="grid grid-cols-2 gap-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 animate-fade-up stagger"
              style={{ ["--i" as string]: i + 1 }}
            >
              <s.icon size={34} className={`${s.iconCls} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`} strokeWidth={1.5} />
              <div className="mt-6">
                <div className="text-xs font-bold tracking-wider text-slate-800 uppercase">{s.label}</div>
                <div className="mt-1 text-3xl font-bold text-slate-900">
                  <CountUp value={s.value} />
                </div>
                <div className="text-xs text-slate-500">{s.hint}</div>
              </div>
              <div className={`absolute inset-x-0 bottom-0 h-1.5 ${s.bar} origin-left transition-transform duration-300 group-hover:scale-y-150`} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        {/* Funciones y dimensiones */}
        <div className="card">
          <h3 className="mb-3 font-semibold text-brand">Funciones y dimensiones</h3>
          {t.memberships.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {t.memberships.map((m) => (
                <div key={m.areaId} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-brand/30 hover:bg-brand-light">
                  <span className={`grid size-10 place-items-center rounded-xl ${m.area.kind === "FUNCION" ? "bg-brand text-white" : "bg-gold text-brand-dark"}`}>
                    <AreaIcon name={m.area.name} size={19} />
                  </span>
                  <div className="leading-tight">
                    <div className="text-sm font-medium">{m.area.name}</div>
                    <div className="text-xs text-slate-500">
                      {m.area.kind === "FUNCION" ? "Función sustantiva" : "Dimensión"}
                      {m.isLeader && <span className="ml-1 font-semibold text-accent">· Líder</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              {t.typology === "CATEDRA" ? "Los profesores de cátedra no tienen funciones asociadas." : "Sin funciones asignadas."}
            </p>
          )}
        </div>
        <div className="card flex flex-col items-center justify-center bg-gradient-to-br from-white to-brand-light">
          <ProgressRing percent={percent} size={120} color="var(--color-brand)" track="#e2e8f0" textClass="text-brand" label="cumplimiento" />
        </div>
      </div>

      {/* Tareas (solo dirección) */}
      {canSeeTasks && (
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-brand">Tareas asignadas</h3>
            <span className="text-xs text-slate-500">{total} en total</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {t.assignments.slice(0, 12).map((a) => {
              const late = isOverdue(a.task.dueDate, a.status) && a.status !== "APROBADA";
              return (
                <li key={a.id}>
                  <Link href={`/tareas/${a.taskId}`} className="group flex flex-wrap items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-brand-light">
                    <div className="min-w-48 flex-1">
                      <div className="text-sm font-medium group-hover:text-brand">{a.task.title}</div>
                      <div className={`text-xs ${late ? "font-semibold text-accent" : "text-slate-500"}`}>
                        {originLabel(a.task)} · {late ? "Vencida · " : "Vence "}
                        {formatDate(a.task.dueDate)}
                      </div>
                    </div>
                    <PriorityBadge priority={a.task.priority} />
                    <StatusBadge status={a.status} needsReview={a.task.requiresApproval} />
                    <IconArrowRight size={16} className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand" />
                  </Link>
                </li>
              );
            })}
            {!total && <li className="py-6 text-center text-sm text-slate-400">Sin tareas asignadas.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
