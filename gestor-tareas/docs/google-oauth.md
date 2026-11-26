# Configurar el inicio de sesión con Google

La app usa OAuth 2.0 de Google (Auth.js). Solo pueden entrar los correos **registrados en la página Docentes**
y, si `ALLOWED_EMAIL_DOMAIN` tiene valor, solo los de ese dominio.

## 1. Crear el proyecto en Google Cloud

1. Entre a https://console.cloud.google.com con su cuenta de Google.
2. Arriba, en el selector de proyectos → **Proyecto nuevo** → nombre `Gestor Tareas ECCI` → Crear.

## 2. Pantalla de consentimiento (Google Auth Platform)

1. Menú → **APIs y servicios → Pantalla de consentimiento de OAuth** (o "Google Auth Platform → Branding").
2. Nombre de la app: `Gestor de Tareas Docentes`; correo de asistencia: el suyo.
3. Público (Audience):
   - **Interno** si su cuenta pertenece al Google Workspace de la universidad (solo cuentas de la ECCI). Esta opción solo aparece si su cuenta es institucional y la organización lo permite.
   - **Externo** en caso contrario. Mientras esté en modo *Prueba*, agregue en **Usuarios de prueba** los correos que vayan a entrar (máximo 100).
4. Permisos (scopes): basta con `openid`, `email` y `profile` (los básicos).

## 3. Crear el ID de cliente

1. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**.
2. Tipo de aplicación: **Aplicación web**.
3. **Orígenes de JavaScript autorizados**: `http://localhost:3000`
4. **URI de redireccionamiento autorizados**: `http://localhost:3000/api/auth/callback/google`
5. Crear. Copie el **ID de cliente** y el **Secreto del cliente**.

## 4. Configurar la app

En `gestor-tareas/.env`:

```env
AUTH_GOOGLE_ID="<ID de cliente>.apps.googleusercontent.com"
AUTH_GOOGLE_SECRET="<secreto del cliente>"
ALLOWED_EMAIL_DOMAIN="ecci.edu.co"   # déjelo vacío ("") para probar con un Gmail personal
```

Reinicie el servidor (`npm run dev`). El secreto nunca debe subirse a git (`.env` ya está en `.gitignore`).

## 5. Registrar su correo en la app

1. Entre en modo desarrollo como **Administrador (prueba)**.
2. Use `npm run admin:create -- su-correo "Su nombre"` o, como Admin, **Usuarios y accesos → Registrar usuario**.
3. Salga y use **Entrar con la cuenta institucional (Google)**.

Cuando todo funcione, cambie `DEV_LOGIN="false"` para ocultar el acceso de prueba.

## Producción

Al publicar la app en un dominio (p. ej. `https://tareas.midominio.co`), agregue ese origen y
`https://tareas.midominio.co/api/auth/callback/google` en el mismo ID de cliente, y defina `AUTH_URL` con la URL pública.
