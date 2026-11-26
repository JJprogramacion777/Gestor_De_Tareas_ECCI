// Datos de prueba (ficticios). Ejecutar: npm run db:seed
import { PrismaClient, type AreaKind, type Role, type Typology } from "@prisma/client";

const prisma = new PrismaClient();
const D = "ejemplo.edu.co"; // dominio ficticio para usuarios de prueba

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(23, 59, 0, 0);
  return d;
}

async function main() {
  await prisma.taskEvent.deleteMany();
  await prisma.taskAssignment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.areaMembership.deleteMany();
  await prisma.user.deleteMany();
  await prisma.area.deleteMany();
  await prisma.program.deleteMany();

  const program = await prisma.program.create({ data: { name: "Ingeniería de Sistemas" } });

  const areaDefs: [string, AreaKind][] = [
    ["Currículo", "FUNCION"],
    ["Investigación", "FUNCION"],
    ["Proyección Social", "FUNCION"],
    ["Bienestar", "DIMENSION"],
    ["Internacionalización del Currículo", "DIMENSION"],
  ];
  const areas: Record<string, string> = {};
  for (const [name, kind] of areaDefs) {
    areas[name] = (await prisma.area.create({ data: { name, kind, programId: program.id } })).id;
  }

  type U = { name: string; user: string; role: Role; typology?: Typology; areas?: [string, boolean][] };
  const defs: U[] = [
    { name: "Administrador (prueba)", user: "admin", role: "ADMIN" },
    { name: "Directora de Programa (prueba)", user: "director", role: "DIRECTOR" },
    { name: "Asistente de Dirección (prueba)", user: "asistente", role: "ASISTENTE" },
    { name: "Decanatura (prueba)", user: "escuela", role: "ESCUELA" },
    { name: "Ana Torres", user: "ana", role: "PROFESOR", typology: "TIEMPO_COMPLETO", areas: [["Currículo", true], ["Bienestar", false]] },
    { name: "Carlos Ruiz", user: "carlos", role: "PROFESOR", typology: "TIEMPO_COMPLETO", areas: [["Investigación", true]] },
    { name: "Diana Gómez", user: "diana", role: "PROFESOR", typology: "MEDIO_TIEMPO", areas: [["Currículo", false], ["Internacionalización del Currículo", true]] },
    { name: "Esteban Rojas", user: "esteban", role: "PROFESOR", typology: "MEDIO_TIEMPO", areas: [["Proyección Social", true], ["Investigación", false]] },
    { name: "Felipe Castro", user: "felipe", role: "PROFESOR", typology: "CATEDRA" },
    { name: "Gloria Méndez", user: "gloria", role: "PROFESOR", typology: "CATEDRA" },
  ];
  const u: Record<string, string> = {};
  for (const d of defs) {
    const created = await prisma.user.create({
      data: {
        name: d.name,
        email: `${d.user}@${D}`,
        role: d.role,
        typology: d.typology ?? null,
        programId: program.id,
        memberships: { create: (d.areas ?? []).map(([a, isLeader]) => ({ areaId: areas[a], isLeader })) },
      },
    });
    u[d.user] = created.id;
  }
  const profesores = ["ana", "carlos", "diana", "esteban", "felipe", "gloria"];

  // Tarea institucional para todos (incluye cátedra)
  await prisma.task.create({
    data: {
      title: "Subir notas del primer corte al sistema académico",
      description: "Registrar las notas del primer corte de todos los grupos a cargo.",
      priority: "ALTA",
      dueDate: inDays(3),
      scope: "INSTITUCIONAL",
      programId: program.id,
      createdById: u.director,
      assignments: {
        create: profesores.map((p, i) => ({
          userId: u[p],
          status: i === 0 ? "REALIZADA" : i === 1 ? "EN_PROGRESO" : "NO_REALIZADA",
          completedAt: i === 0 ? new Date() : null,
          evidenceUrl: i === 0 ? "https://drive.google.com/" : null,
        })),
      },
      events: { create: { actorId: u.director, type: "CREADA", detail: `Asignada a ${profesores.length} profesor(es).` } },
    },
  });

  // Tarea de función (Currículo) pública para profesores de planta
  await prisma.task.create({
    data: {
      title: "Actualizar syllabus según el nuevo formato",
      description: "Usar la plantilla compartida en Drive.",
      priority: "MEDIA",
      dueDate: inDays(10),
      scope: "AREA",
      areaId: areas["Currículo"],
      resourceUrl: "https://drive.google.com/",
      programId: program.id,
      createdById: u.ana,
      assignments: { create: ["ana", "carlos", "diana", "esteban"].map((p) => ({ userId: u[p] })) },
      events: { create: { actorId: u.ana, type: "CREADA", detail: "Asignada a 4 profesor(es)." } },
    },
  });

  // Tarea privada de Investigación
  await prisma.task.create({
    data: {
      title: "Revisar productos del semillero para convocatoria interna",
      priority: "URGENTE",
      dueDate: inDays(-1),
      scope: "AREA",
      areaId: areas["Investigación"],
      isPrivate: true,
      programId: program.id,
      createdById: u.carlos,
      assignments: { create: [{ userId: u.esteban, status: "DEVUELTA", reviewComment: "Falta el acta de la reunión." }] },
      events: { create: { actorId: u.carlos, type: "CREADA", detail: "Asignada a 1 profesor(es)." } },
    },
  });

  // Propuesta de un profesor
  await prisma.task.create({
    data: {
      title: "Diligenciar encuesta de bienestar docente",
      priority: "BAJA",
      dueDate: inDays(15),
      scope: "INSTITUCIONAL",
      publication: "PROPUESTA",
      programId: program.id,
      createdById: u.ana,
      assignments: { create: profesores.map((p) => ({ userId: u[p] })) },
      events: { create: { actorId: u.ana, type: "CREADA", detail: "Tarea propuesta; espera que la dirección la lance." } },
    },
  });

  // Tarea personal
  await prisma.task.create({
    data: {
      title: "Preparar clase de bases de datos",
      priority: "MEDIA",
      dueDate: inDays(2),
      scope: "PERSONAL",
      requiresApproval: false,
      programId: program.id,
      createdById: u.ana,
      assignments: { create: { userId: u.ana } },
      events: { create: { actorId: u.ana, type: "CREADA", detail: "" } },
    },
  });

  console.log(`Listo: ${defs.length} usuarios, ${areaDefs.length} funciones/dimensiones, 5 tareas.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
