// Crea o promueve un administrador del sistema.
// Uso: npm run admin:create -- correo@ecci.edu.co "Nombre Completo"
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [rawEmail, ...nameParts] = process.argv.slice(2);
  const email = (rawEmail ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('Uso: npm run admin:create -- correo@ecci.edu.co "Nombre Completo"');
    process.exit(1);
  }
  const name = nameParts.join(" ").trim();

  const program =
    (await prisma.program.findFirst({ orderBy: { name: "asc" } })) ??
    (await prisma.program.create({ data: { name: "Ingeniería de Sistemas" } }));

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.$transaction([
      prisma.areaMembership.deleteMany({ where: { userId: existing.id } }),
      prisma.user.update({
        where: { id: existing.id },
        data: { role: "ADMIN", typology: null, active: true, ...(name ? { name } : {}) },
      }),
    ]);
    console.log(`Listo: ${email} ahora es administrador.`);
  } else {
    await prisma.user.create({
      data: { email, name: name || email.split("@")[0], role: "ADMIN", programId: program.id },
    });
    console.log(`Listo: administrador ${email} creado en ${program.name}.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
