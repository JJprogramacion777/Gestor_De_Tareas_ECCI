import { STATUS_LABEL, type AssignmentStatus } from "@/lib/permissions";
import { PRIORITY_LABEL } from "@/lib/tasks";

const STATUS_STYLE: Record<AssignmentStatus, string> = {
  NO_REALIZADA: "bg-gold-light text-amber-800",
  EN_PROGRESO: "bg-sky-100 text-sky-800",
  REALIZADA: "bg-accent-light text-accent",
  APROBADA: "bg-brand-light text-brand",
  DEVUELTA: "bg-accent text-white",
};

export function StatusBadge({ status, needsReview }: { status: AssignmentStatus; needsReview?: boolean }) {
  const label = status === "REALIZADA" && needsReview ? "Realizada · en revisión" : STATUS_LABEL[status];
  return <span className={`badge ${STATUS_STYLE[status]}`}>{label}</span>;
}

const PRIORITY_STYLE = {
  BAJA: "bg-slate-100 text-slate-600",
  MEDIA: "bg-sky-50 text-sky-700",
  ALTA: "bg-gold-light text-amber-800",
  URGENTE: "bg-accent text-white",
} as const;

const PRIORITY_DOT = { BAJA: "bg-slate-400", MEDIA: "bg-sky-500", ALTA: "bg-gold", URGENTE: "bg-white" } as const;

export function PriorityBadge({ priority }: { priority: keyof typeof PRIORITY_LABEL }) {
  return (
    <span className={`badge ${PRIORITY_STYLE[priority]}`}>
      <span className={`size-1.5 rounded-full ${PRIORITY_DOT[priority]} ${priority === "URGENTE" ? "animate-pulse" : ""}`} />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

export function OriginBadge({ label, isPrivate }: { label: string; isPrivate?: boolean }) {
  return (
    <span className="badge bg-brand-light text-brand">
      {label}
      {isPrivate ? " · privada" : ""}
    </span>
  );
}
