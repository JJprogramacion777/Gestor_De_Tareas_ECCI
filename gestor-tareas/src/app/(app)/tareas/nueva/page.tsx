import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { IconSparkles } from "@/components/icons";
import { TaskForm } from "./TaskForm";

export default async function NewTaskPage({ searchParams }: PageProps<"/tareas/nueva">) {
  const me = await getCurrentUser();
  if (me.isAdmin) redirect("/admin");
  const { para } = await searchParams;
  const [teachers, areas] = await Promise.all([
    prisma.user.findMany({
      where: { programId: me.programId, active: true, role: "PROFESOR" },
      include: { memberships: true },
      orderBy: { name: "asc" },
    }),
    prisma.area.findMany({ where: { programId: me.programId }, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
  ]);
  const preselected = typeof para === "string" && teachers.some((t) => t.id === para) ? [para] : [];

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-5 animate-fade-up">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.2em] text-accent uppercase">
          <IconSparkles size={14} /> Nueva solicitud
        </p>
        <h1 className="text-3xl font-bold text-brand">Crear tarea</h1>
        <p className="text-sm text-slate-600">Registre aquí las solicitudes en lugar de enviarlas por correo o WhatsApp.</p>
      </header>
      <div className="card animate-fade-up stagger" style={{ ["--i" as string]: 1 }}>
        <TaskForm
          teachers={teachers.map((t) => ({
            id: t.id,
            name: t.name,
            typology: t.typology,
            areaIds: t.memberships.map((m) => m.areaId),
          }))}
          areas={areas.map((a) => ({ id: a.id, name: a.name, kind: a.kind }))}
          myAreaIds={me.areaIds}
          isManager={me.isManager}
          isCatedra={me.typology === "CATEDRA"}
          preselected={preselected}
        />
      </div>
    </div>
  );
}
