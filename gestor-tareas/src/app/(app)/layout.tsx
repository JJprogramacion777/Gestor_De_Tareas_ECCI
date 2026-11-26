import { signOut } from "@/auth";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { ROLE_LABEL, TYPOLOGY_LABEL } from "@/lib/tasks";
import { NavBar, type NavLink } from "@/components/NavBar";
import { NotificationBell } from "@/components/NotificationBell";
import { listNotifications, syncReminders } from "@/lib/notifications";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await getCurrentUser();
  const [pendingReviews, proposals] = me.isManager
    ? await Promise.all([
        prisma.taskAssignment.count({
          where: { status: "REALIZADA", task: { programId: me.programId, requiresApproval: true } },
        }),
        prisma.task.count({ where: { programId: me.programId, publication: "PROPUESTA" } }),
      ])
    : [0, 0];

  // Revisa recordatorios por fecha y carga la campana.
  await syncReminders(me.id);
  const bell = await listNotifications(me.id);

  const links: NavLink[] = me.isAdmin
    ? [
        { href: "/admin", label: "Panel" },
        { href: "/admin/usuarios", label: "Usuarios y accesos" },
        { href: "/docentes", label: "Docentes" },
        { href: "/notas", label: "Mis notas" },
      ]
    : [
        { href: "/", label: "Mis tareas" },
        { href: "/tareas", label: "Todas las tareas" },
        { href: "/tareas/nueva", label: "Nueva tarea" },
        ...(me.isManager
          ? [
              { href: "/seguimiento", label: "Seguimiento", count: pendingReviews + proposals },
              { href: "/docentes", label: "Docentes" },
            ]
          : []),
        { href: "/notas", label: "Mis notas" },
      ];

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <>
      <NavBar
        links={links}
        home={me.isAdmin ? "/admin" : "/"}
        user={{
          name: me.name,
          image: me.image,
          subtitle: `${ROLE_LABEL[me.role]}${me.typology ? ` · ${TYPOLOGY_LABEL[me.typology]}` : ""}`,
        }}
        signOutAction={signOutAction}
        bell={
          <NotificationBell
            initial={{
              unread: bell.unread,
              items: bell.items.map((n) => ({
                id: n.id,
                type: n.type,
                title: n.title,
                body: n.body,
                href: n.href,
                read: !!n.readAt,
                createdAt: n.createdAt.toISOString(),
              })),
            }}
          />
        }
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 animate-fade-in">{children}</main>
      <footer className="mt-8 border-t border-slate-200 bg-white/60 py-4 text-center text-xs text-slate-500">
        Universidad ECCI · Programa de Ingeniería de Sistemas · Gestor de Tareas Docentes
      </footer>
    </>
  );
}
