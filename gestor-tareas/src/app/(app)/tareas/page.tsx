import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { formatDate, isOverdue, originLabel, visibleTasksWhere } from "@/lib/tasks";
import { OriginBadge, PriorityBadge } from "@/components/badges";

export default async function AllTasksPage({ searchParams }: PageProps<"/tareas">) {
  const me = await getCurrentUser();
  const sp = await searchParams;
  const origen = typeof sp.origen === "string" ? sp.origen : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const areas = await prisma.area.findMany({ where: { programId: me.programId }, orderBy: { name: "asc" } });
  const filter: Prisma.TaskWhereInput = {};
  if (origen === "INSTITUCIONAL" || origen === "PERSONAL") filter.scope = origen;
  else if (origen === "PROPUESTA") filter.publication = "PROPUESTA";
  else if (origen) {
    filter.scope = "AREA";
    filter.areaId = origen;
  }
  if (q) filter.title = { contains: q, mode: "insensitive" };

  const tasks = await prisma.task.findMany({
    where: { AND: [visibleTasksWhere(me, me.programId), filter] },
    include: { area: true, createdBy: true, assignments: { select: { status: true } } },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 200,
  });

  return (
    <div>
      <h1 className="mb-1 text-3xl font-bold text-brand">Todas las tareas</h1>
      <p className="mb-5 text-sm text-slate-600">
        {me.isManager
          ? "Tareas de la dirección y de todas las funciones y dimensiones del programa."
          : "Tareas que creó, que tiene asignadas o de sus funciones y dimensiones."}
      </p>

      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por título" className="input max-w-xs" />
        <select name="origen" defaultValue={origen} className="input max-w-xs">
          <option value="">Todos los orígenes</option>
          <option value="INSTITUCIONAL">Dirección</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
          <option value="PERSONAL">Personales</option>
          {me.isManager && <option value="PROPUESTA">Propuestas por profesores</option>}
        </select>
        <button className="btn btn-secondary">Filtrar</button>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Tarea</th>
              <th className="px-4 py-3">Origen</th>
              <th className="px-4 py-3">Prioridad</th>
              <th className="px-4 py-3">Fecha límite</th>
              <th className="px-4 py-3">Avance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tasks.map((t) => {
              const done = t.assignments.filter((a) => a.status === "APROBADA" || (!t.requiresApproval && a.status === "REALIZADA")).length;
              const total = t.assignments.length;
              return (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/tareas/${t.id}`} className="font-medium text-slate-900 hover:text-brand hover:underline">
                      {t.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {t.createdBy.name}
                      {t.publication === "PROPUESTA" && <span className="ml-1 text-purple-700">· propuesta</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <OriginBadge label={originLabel(t)} isPrivate={t.isPrivate} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={t.priority} />
                  </td>
                  <td className={`px-4 py-3 ${isOverdue(t.dueDate) && done < total ? "font-semibold text-red-600" : ""}`}>
                    {formatDate(t.dueDate)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-emerald-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                      </div>
                      <span className="text-xs text-slate-500">
                        {done}/{total}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!tasks.length && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                  No hay tareas con esos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
