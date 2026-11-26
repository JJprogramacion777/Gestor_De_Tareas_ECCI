import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { formatDate, isOverdue, originLabel } from "@/lib/tasks";
import { KanbanBoard, type BoardItem } from "@/components/KanbanBoard";
import { ProgressRing } from "@/components/ProgressRing";
import { CountUp } from "@/components/CountUp";
import { IconAlert, IconCalendar, IconPlus, IconSparkles } from "@/components/icons";

const PRIORITY_ORDER = { URGENTE: 0, ALTA: 1, MEDIA: 2, BAJA: 3 } as const;

function greeting() {
  const h = Number(new Intl.DateTimeFormat("es-CO", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default async function MyTasksPage({ searchParams }: PageProps<"/">) {
  const me = await getCurrentUser();
  if (me.isAdmin) redirect("/admin");
  const { origen } = await searchParams;

  const assignments = await prisma.taskAssignment.findMany({
    where: {
      userId: me.id,
      task: {
        publication: "PUBLICADA",
        ...(origen === "personal" ? { scope: "PERSONAL" } : origen === "asignadas" ? { scope: { not: "PERSONAL" } } : {}),
      },
    },
    include: { task: { include: { area: true } } },
  });

  assignments.sort((a, b) => {
    const da = a.task.dueDate?.getTime() ?? Infinity;
    const db = b.task.dueDate?.getTime() ?? Infinity;
    return da - db || PRIORITY_ORDER[a.task.priority] - PRIORITY_ORDER[b.task.priority];
  });

  const items: BoardItem[] = assignments.map((a) => ({
    id: a.task.id,
    title: a.task.title,
    status: a.status,
    priority: a.task.priority,
    dueLabel: formatDate(a.task.dueDate),
    overdue: isOverdue(a.task.dueDate, a.status),
    origin: originLabel(a.task),
    isPrivate: a.task.isPrivate,
    reviewComment: a.reviewComment,
    requiresApproval: a.task.requiresApproval,
  }));

  const open = assignments.filter((a) => ["NO_REALIZADA", "EN_PROGRESO", "DEVUELTA"].includes(a.status));
  const done = assignments.filter((a) => a.status === "APROBADA" || (a.status === "REALIZADA" && !a.task.requiresApproval)).length;
  const overdue = open.filter((a) => isOverdue(a.task.dueDate, a.status)).length;
  const nowMs = new Date().getTime();
  const weekEnd = nowMs + 7 * 86400000;
  const thisWeek = open.filter((a) => a.task.dueDate && a.task.dueDate.getTime() >= nowMs && a.task.dueDate.getTime() <= weekEnd).length;
  const returned = assignments.filter((a) => a.status === "DEVUELTA").length;
  const percent = assignments.length ? (done / assignments.length) * 100 : 0;
  const firstName = me.name.split(" ")[0];

  const filters = [
    { key: undefined, label: "Todas" },
    { key: "asignadas", label: "Asignadas a mí" },
    { key: "personal", label: "Personales" },
  ];

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-brand to-brand-dark p-6 text-white shadow-xl shadow-brand/20 animate-fade-up md:p-8">
        <div className="pointer-events-none absolute -top-10 -right-10 size-48 rounded-full bg-gold/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 size-56 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-64 flex-1">
            <p className="flex items-center gap-1.5 text-sm text-gold">
              <IconSparkles size={16} /> {greeting()}
            </p>
            <h1 className="mt-1 text-3xl font-bold">¡Hola, {firstName}!</h1>
            <p className="mt-2 max-w-lg text-white/80">
              {open.length === 0
                ? "No tienes tareas pendientes. ¡Excelente trabajo!"
                : `Tienes ${open.length} ${open.length === 1 ? "tarea pendiente" : "tareas pendientes"}${
                    thisWeek ? `, ${thisWeek} vence${thisWeek === 1 ? "" : "n"} en los próximos 7 días` : ""
                  }.`}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Stat value={open.length} label="Pendientes" cls="bg-white/10" />
              <Stat value={thisWeek} label="Esta semana" cls="bg-gold/20 text-gold" icon={<IconCalendar size={14} />} />
              <Stat value={overdue} label="Vencidas" cls={overdue ? "bg-accent text-white" : "bg-white/10"} icon={<IconAlert size={14} />} />
              {returned > 0 && <Stat value={returned} label="Devueltas" cls="bg-accent/80" />}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ProgressRing percent={percent} size={132} label="completado" />
            <span className="text-xs text-white/70">
              {done} de {assignments.length} tareas
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-sm">
          {filters.map((f) => (
            <Link
              key={f.label}
              href={f.key ? `/?origen=${f.key}` : "/"}
              className={`rounded-lg px-3 py-1.5 transition ${origen === f.key ? "bg-brand text-white shadow-sm" : "text-slate-600 hover:bg-brand-light"}`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <Link href="/tareas/nueva" className="btn btn-gold">
          <IconPlus size={16} /> Nueva tarea
        </Link>
      </div>

      <KanbanBoard items={items} />
    </div>
  );
}

function Stat({ value, label, cls, icon }: { value: number; label: string; cls: string; icon?: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 backdrop-blur ${cls}`}>
      {icon}
      <span className="text-lg font-bold">
        <CountUp value={value} />
      </span>
      <span className="text-xs opacity-85">{label}</span>
    </div>
  );
}
