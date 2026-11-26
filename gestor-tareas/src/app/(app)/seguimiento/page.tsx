import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/session";
import { formatDate, formatDateTime, originLabel, TYPOLOGY_LABEL } from "@/lib/tasks";
import { OriginBadge } from "@/components/badges";

export default async function TrackingPage({ searchParams }: PageProps<"/seguimiento">) {
  const me = await requireManager();
  const sp = await searchParams;
  const areaFilter = typeof sp.area === "string" ? sp.area : "";
  const now = new Date();

  const [areas, toReview, proposals, assignments] = await Promise.all([
    prisma.area.findMany({ where: { programId: me.programId }, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    prisma.taskAssignment.findMany({
      where: { status: "REALIZADA", task: { programId: me.programId, requiresApproval: true } },
      include: { user: true, task: { include: { area: true } } },
      orderBy: { completedAt: "asc" },
    }),
    prisma.task.findMany({
      where: { programId: me.programId, publication: "PROPUESTA" },
      include: { createdBy: true, area: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.taskAssignment.findMany({
      where: {
        task: {
          programId: me.programId,
          publication: "PUBLICADA",
          scope: areaFilter === "INSTITUCIONAL" ? "INSTITUCIONAL" : areaFilter ? "AREA" : { not: "PERSONAL" },
          ...(areaFilter && areaFilter !== "INSTITUCIONAL" ? { areaId: areaFilter } : {}),
        },
      },
      include: { user: true, task: { select: { dueDate: true } } },
    }),
  ]);

  // Resumen por profesor.
  type Row = { id: string; name: string; typology: string | null; total: number; pending: number; progress: number; review: number; approved: number; returned: number; overdue: number };
  const rows = new Map<string, Row>();
  for (const a of assignments) {
    const r =
      rows.get(a.userId) ??
      { id: a.userId, name: a.user.name, typology: a.user.typology, total: 0, pending: 0, progress: 0, review: 0, approved: 0, returned: 0, overdue: 0 };
    r.total++;
    if (a.status === "NO_REALIZADA") r.pending++;
    if (a.status === "EN_PROGRESO") r.progress++;
    if (a.status === "REALIZADA") r.review++;
    if (a.status === "APROBADA") r.approved++;
    if (a.status === "DEVUELTA") r.returned++;
    if (["NO_REALIZADA", "EN_PROGRESO", "DEVUELTA"].includes(a.status) && a.task.dueDate && a.task.dueDate < now) r.overdue++;
    rows.set(a.userId, r);
  }
  const table = [...rows.values()].sort((a, b) => b.overdue - a.overdue || a.name.localeCompare(b.name));

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-3xl font-bold text-brand">Seguimiento</h1>
        <p className="text-sm text-slate-600">Revise entregas, lance propuestas y monitoree el avance por función o dimensión.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">
            Por revisar <span className="text-sm font-normal text-slate-500">({toReview.length})</span>
          </h2>
          <div className="divide-y divide-slate-100">
            {toReview.map((a) => (
              <Link key={a.id} href={`/tareas/${a.taskId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50">
                <div>
                  <div className="text-sm font-medium">{a.task.title}</div>
                  <div className="text-xs text-slate-500">
                    {a.user.name} · entregada {a.completedAt ? formatDateTime(a.completedAt) : ""}
                  </div>
                </div>
                <OriginBadge label={originLabel(a.task)} />
              </Link>
            ))}
            {!toReview.length && <p className="py-4 text-sm text-slate-400">No hay entregas pendientes de revisión.</p>}
          </div>
        </section>

        <section className="card">
          <h2 className="mb-3 font-semibold">
            Propuestas de profesores <span className="text-sm font-normal text-slate-500">({proposals.length})</span>
          </h2>
          <div className="divide-y divide-slate-100">
            {proposals.map((t) => (
              <Link key={t.id} href={`/tareas/${t.id}`} className="block py-2.5 hover:bg-slate-50">
                <div className="text-sm font-medium">{t.title}</div>
                <div className="text-xs text-slate-500">
                  Propuesta por {t.createdBy.name} · vence {formatDate(t.dueDate)}
                </div>
              </Link>
            ))}
            {!proposals.length && <p className="py-4 text-sm text-slate-400">No hay propuestas pendientes.</p>}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Avance por profesor</h2>
          <form className="flex gap-2">
            <select name="area" defaultValue={areaFilter} className="input">
              <option value="">Todas (dirección y funciones)</option>
              <option value="INSTITUCIONAL">Solo dirección</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button className="btn btn-secondary">Ver</button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Profesor</th>
                <th className="px-2 py-2 text-center">Total</th>
                <th className="px-2 py-2 text-center">No realizadas</th>
                <th className="px-2 py-2 text-center">En progreso</th>
                <th className="px-2 py-2 text-center">Por revisar</th>
                <th className="px-2 py-2 text-center">Devueltas</th>
                <th className="px-2 py-2 text-center">Aprobadas</th>
                <th className="px-2 py-2 text-center">Vencidas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {table.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-4">
                    <Link href={`/docentes?id=${r.id}`} className="font-medium text-brand hover:underline">
                      {r.name}
                    </Link>
                    <div className="text-xs text-slate-500">{r.typology ? TYPOLOGY_LABEL[r.typology as keyof typeof TYPOLOGY_LABEL] : ""}</div>
                  </td>
                  <td className="px-2 text-center">{r.total}</td>
                  <td className="px-2 text-center">{r.pending}</td>
                  <td className="px-2 text-center">{r.progress}</td>
                  <td className="px-2 text-center">{r.review}</td>
                  <td className="px-2 text-center">{r.returned}</td>
                  <td className="px-2 text-center text-emerald-700">{r.approved}</td>
                  <td className={`px-2 text-center ${r.overdue ? "font-semibold text-red-600" : ""}`}>{r.overdue}</td>
                </tr>
              ))}
              {!table.length && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Sin tareas asignadas en este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
