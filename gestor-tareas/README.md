# Gestor de Tareas Docentes · Universidad ECCI

Sistema web para asignar, priorizar y hacer seguimiento a las tareas docentes según las funciones
sustantivas (Currículo, Investigación, Proyección Social) y dimensiones (Bienestar, Internacionalización
del Currículo). Caso piloto: programa de Ingeniería de Sistemas.

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · PostgreSQL · Prisma · Auth.js (Google) · Tailwind CSS.

## Puesta en marcha

1. Edite `.env` y cambie `TU_CONTRASEÑA` por la contraseña del usuario `postgres` (PostgreSQL corre en el puerto **5433**).
2. Cree la base de datos y las tablas, y cargue datos de prueba:
   ```bash
   npm install
   npm run db:migrate      # aplica el esquema
   npm run db:seed         # usuarios, funciones y tareas ficticias
   ```
3. Inicie: `npm run dev` y abra http://localhost:3000. Con `DEV_LOGIN="true"` puede entrar como cualquier usuario de prueba.

## Administrador del sistema

Solo el rol **Admin** registra correos y da acceso (`/admin/usuarios`). Para crear o recuperar un Admin:

```bash
npm run admin:create -- correo@ecci.edu.co "Nombre Completo"
```

## Inicio de sesión con Google (cuenta institucional)

1. En Google Cloud Console cree un "ID de cliente OAuth" de tipo *Aplicación web*.
2. URI de redirección: `http://localhost:3000/api/auth/callback/google`.
3. Copie el ID y el secreto en `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.
4. Solo entran los correos registrados por el Admin en **Usuarios y accesos** y del dominio `ALLOWED_EMAIL_DOMAIN`.

Guía paso a paso: [docs/google-oauth.md](docs/google-oauth.md).

## Funcionalidades

- Tablero "Mis tareas" por estado: no realizada, en progreso, realizada, aprobada (y devueltas).
- Tareas de la dirección, de cada función/dimensión (públicas o privadas) y personales.
- Propuestas: un profesor propone una tarea institucional y la dirección la lanza.
- Aprobación o devolución con observaciones; evidencias como enlaces de Drive.
- Cambio de fechas con motivo e historial completo de cada tarea.
- Seguimiento para la dirección: entregas por revisar, propuestas y avance por profesor y función.
- **Mis notas** (`/notas`): bloc de notas personal para todos los roles, con CRUD, colores, notas fijadas,
  tareas con casilla, fecha/hora, recordatorio y calendario mensual.
- **Campana de notificaciones**: recordatorios de notas y de tareas que vencen en menos de 48 h, tareas
  asignadas, aprobadas o devueltas, entregas recibidas y primeros ingresos (para el Admin). Se revisa cada
  minuto y puede mostrar avisos de escritorio del navegador.
- Panel de administración: usuarios, primeros ingresos, uso general; registro masivo de correos.

Reglas de permisos: [docs/permisos.md](docs/permisos.md). Pruebas: `npm test`.

## Pendiente (siguientes sprints)

- Subida de evidencias directamente a Google Drive (API de Drive).
- Notificaciones y recordatorios por correo (Gmail API) y sincronización con Google Calendar.
- Enlace con el portal web de la Universidad.
- Soporte de varios programas (el modelo ya incluye `Program`).
