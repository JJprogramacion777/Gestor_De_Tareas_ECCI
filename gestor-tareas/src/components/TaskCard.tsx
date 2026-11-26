import Link from "next/link";
import type { AssignmentStatus } from "@/lib/permissions";
import { formatDate, isOverdue, originLabel } from "@/lib/tasks";
import { OriginBadge, PriorityBadge, StatusBadge } from "./badges";

export type CardTask = {
  id: string;
  title: string;
  priority: "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
  dueDate: Date | null;
  scope: string;
  isPrivate: boolean;
  requiresApproval: boolean;
  area: { name: string } | null;
};

export function TaskCard({
  task,
  status,
  reviewComment,
}: {
  task: CardTask;
  status?: AssignmentStatus;
  reviewComment?: string | null;
}) {
  const overdue = isOverdue(task.dueDate, status);
  return (
    <Link
      href={`/tareas/${task.id}`}
      className="block rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand/40 hover:shadow"
    >
      <div className="mb-2 flex flex-wrap gap-1">
        <OriginBadge label={originLabel(task)} isPrivate={task.isPrivate} />
        <PriorityBadge priority={task.priority} />
        {status === "DEVUELTA" && <StatusBadge status="DEVUELTA" />}
      </div>
      <div className="text-sm font-medium text-slate-900">{task.title}</div>
      {status === "DEVUELTA" && reviewComment && (
        <p className="mt-1 line-clamp-2 text-xs text-red-700">“{reviewComment}”</p>
      )}
      <div className={`mt-2 text-xs ${overdue ? "font-semibold text-red-600" : "text-slate-500"}`}>
        {overdue ? "Vencida · " : "Vence: "}
        {formatDate(task.dueDate)}
      </div>
    </Link>
  );
}
