import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import {
  canManageTask,
  canReviewTask,
  canViewTask,
  nextStatusesForAssignee,
  STATUS_LABEL,
} from "@/lib/permissions";
import {
  formatDate,
  formatDateTime,
  isOverdue,
  originLabel,
  toDateInput,
  toTaskLike,
} from "@/lib/tasks";
import {
  addAssignees,
  changeDueDate,
  deleteTask,
  publishProposal,
  reviewAssignment,
  updateMyStatus,
} from "@/app/actions";
import { OriginBadge, PriorityBadge, StatusBadge } from "@/components/badges";
import { EditTaskForm } from "./EditTaskForm";

const EVENT_LABEL: Record<string, string> = {
  CREADA: "Creó la tarea",
  PUBLICADA: "Lanzó la tarea",
  EDITADA: "Editó la tarea",
  FECHA_CAMBIADA: "Cambió la fecha límite",
  ESTADO_CAMBIADO: "Cambió su estado",
  APROBADA: "Aprobó la realización",
  DEVUELTA: "Devolvió la tarea",
  ASIGNADA: "Asignó a",
};

export default async function TaskDetailPage({ params }: PageProps<"/tareas/[id]">) {
  const { id } = await params;
  const me = await getCurrentUser();
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      area: true,
      createdBy: true,
      assignments: { include: { user: true }, orderBy: { user: { name: "asc" } } },
      events: { include: { actor: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!task || task.programId !== me.programId) notFound();
  const like = toTaskLike(task);
  if (!canViewTask(me, like)) notFound();

  const canManage = canManageTask(me, like);
  const canReview = canReviewTask(me, like) && task.requiresApproval;
  const mine = task.assignments.find((a) => a.userId === me.id);
  const showAll = canManage || me.isManager || task.createdById === me.id;
  const assignments = showAll ? task.assignments : task.assignments.filter((a) => a.userId === me.id);
  const published = task.publication === "PUBLICADA";

  let candidates: { id: string; name: string }[] = [];
  if (canManage && task.scope !== "PERSONAL") {
    const assigned = new Set(task.assignments.map((a) => a.userId));
    const users = await prisma.user.findMany({
      where: {
        programId: me.programId,
        active: true,
        role: "PROFESOR",
        ...(task.scope === "AREA" ? { NOT: { typology: "CATEDRA" } } : {}),
        ...(task.scope === "AREA" && task.isPrivate ? { memberships: { some: { areaId: task.areaId! } } } : {}),
      },
      orderBy: { name: "asc" },
    });
    candidates = users.filter((u) => !assigned.has(u.id));
  }

  const counts = task.assignments.reduce<Record<string, number>>((acc, a) => {
    acc[a.status] = (acc[a.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="card">
          <Link href="/" className="text-xs text-slate-500 hover:underline">
            ← Volver
          </Link>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <OriginBadge label={originLabel(task)} isPrivate={task.isPrivate} />
            <PriorityBadge priority={task.priority} />
            {!published && <span className="badge bg-purple-100 text-purple-800">Propuesta</span>}
          </div>
          <h1 className="mt-2 text-xl font-semibold">{task.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Creada por {task.createdBy.name} · {formatDateTime(task.createdAt)}
          </p>
          <div
            className={`mt-3 text-sm ${isOverdue(task.dueDate, mine?.status) ? "font-semibold text-red-600" : "text-slate-700"}`}
          >
            Fecha límite: {formatDate(task.dueDate)}
          </div>
          {task.description && <p className="mt-4 whitespace-pre-wrap text-sm text-slate-800">{task.description}</p>}
          {task.resourceUrl && (
            <a href={task.resourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-brand underline">
              Abrir recursos
            </a>
          )}

          {!published && me.isManager && (
            <form action={publishProposal} className="mt-4 rounded-lg bg-purple-50 p-3">
              <input type="hidden" name="taskId" value={task.id} />
              <p className="mb-2 text-sm text-purple-900">
                Esta tarea fue propuesta por un profesor. Al lanzarla, los profesores asignados la verán en sus tareas.
              </p>
              <button className="btn btn-primary">Lanzar tarea</button>
            </form>
          )}
        </div>

        {mine && published && (
          <div className="card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Mi avance</h2>
              <StatusBadge status={mine.status} needsReview={task.requiresApproval} />
            </div>
            {mine.status === "DEVUELTA" && mine.reviewComment && (
              <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                <strong>Devuelta:</strong> {mine.reviewComment}
              </p>
            )}
            {mine.status === "APROBADA" ? (
              <p className="mt-3 text-sm text-emerald-700">La dirección aprobó la realización de esta tarea.</p>
            ) : (
              <form action={updateMyStatus} className="mt-4 space-y-3">
                <input type="hidden" name="taskId" value={task.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="evidenceUrl">Evidencia (enlace de Drive)</label>
                    <input
                      id="evidenceUrl"
                      name="evidenceUrl"
                      type="url"
                      defaultValue={mine.evidenceUrl ?? ""}
                      className="input"
                      placeholder="https://drive.google.com/..."
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="note">Nota</label>
                    <input id="note" name="note" defaultValue={mine.note ?? ""} className="input" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {nextStatusesForAssignee(mine.status).map((s) => (
                    <button
                      key={s}
                      name="status"
                      value={s}
                      className={`btn ${s === "REALIZADA" ? "btn-success" : "btn-secondary"}`}
                    >
                      Marcar como {STATUS_LABEL[s].toLowerCase()}
                    </button>
                  ))}
                </div>
              </form>
            )}
          </div>
        )}

        {task.scope !== "PERSONAL" && (
          <div className="card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{showAll ? "Profesores asignados" : "Mi asignación"}</h2>
              {showAll && (
                <div className="flex flex-wrap gap-1 text-xs">
                  {Object.entries(counts).map(([s, n]) => (
                    <span key={s} className="badge bg-slate-100 text-slate-700">
                      {STATUS_LABEL[s as keyof typeof STATUS_LABEL]}: {n}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {assignments.map((a) => (
                <div key={a.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">{a.user.name}</div>
                      <div className="text-xs text-slate-500">
                        {a.completedAt ? `Entregada ${formatDateTime(a.completedAt)}` : "Sin entregar"}
                        {a.evidenceUrl && (
                          <>
                            {" · "}
                            <a href={a.evidenceUrl} target="_blank" rel="noreferrer" className="text-brand underline">
                              ver evidencia
                            </a>
                          </>
                        )}
                        {a.note && ` · “${a.note}”`}
                      </div>
                    </div>
                    <StatusBadge status={a.status} needsReview={task.requiresApproval} />
                  </div>
                  {canReview && a.status === "REALIZADA" && (
                    <form action={reviewAssignment} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="assignmentId" value={a.id} />
                      <input name="comment" className="input max-w-sm flex-1" placeholder="Observación (obligatoria para devolver)" />
                      <button name="decision" value="APROBADA" className="btn btn-success">
                        Aprobar
                      </button>
                      <button name="decision" value="DEVUELTA" className="btn btn-danger">
                        Devolver
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <aside className="space-y-6">
        {canManage && (
          <>
            <div className="card">
              <h2 className="mb-3 font-semibold">Cambiar fecha límite</h2>
              <form action={changeDueDate} className="space-y-2">
                <input type="hidden" name="taskId" value={task.id} />
                <input name="dueDate" type="date" defaultValue={toDateInput(task.dueDate)} className="input" />
                <input name="reason" className="input" placeholder="Motivo (queda en el historial)" />
                <button className="btn btn-secondary w-full">Actualizar fecha</button>
              </form>
            </div>

            {candidates.length > 0 && (
              <div className="card">
                <h2 className="mb-3 font-semibold">Agregar profesores</h2>
                <form action={addAssignees} className="space-y-2">
                  <input type="hidden" name="taskId" value={task.id} />
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {candidates.map((u) => (
                      <label key={u.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="assignees" value={u.id} />
                        {u.name}
                      </label>
                    ))}
                  </div>
                  <button className="btn btn-secondary w-full">Asignar</button>
                </form>
              </div>
            )}

            <div className="card">
              <h2 className="mb-3 font-semibold">Editar tarea</h2>
              <EditTaskForm task={task} />
              <form action={deleteTask} className="mt-4 border-t border-slate-100 pt-4">
                <input type="hidden" name="taskId" value={task.id} />
                <button className="btn btn-danger w-full">Eliminar tarea</button>
              </form>
            </div>
          </>
        )}

        <div className="card">
          <h2 className="mb-3 font-semibold">Historial</h2>
          <ol className="space-y-3">
            {task.events.map((e) => (
              <li key={e.id} className="text-sm">
                <div>
                  <span className="font-medium">{e.actor.name}</span> {EVENT_LABEL[e.type]?.toLowerCase()}
                  {e.detail && <span className="text-slate-600">: {e.detail}</span>}
                </div>
                <div className="text-xs text-slate-400">{formatDateTime(e.createdAt)}</div>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
