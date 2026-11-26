# Reglas de permisos

Implementadas en `src/lib/permissions.ts` (probadas en `permissions.test.ts`) y reflejadas en el filtro de BD `visibleTasksWhere` de `src/lib/tasks.ts`.

## Roles

| Rol | Quién | Puede |
|---|---|---|
| `ADMIN` | Administrador(a) del sistema | **Único** que registra usuarios (uno a uno o masivo), cambia roles, tipologías y funciones, y da o quita acceso. Ve el panel `/admin`. No crea ni ve tareas. Siempre debe quedar al menos un Admin activo. |
| `DIRECTOR` | Director(a) de programa (gestor) | Crear, editar, eliminar, reasignar y aprobar/devolver **todas** las tareas excepto las personales. Lanzar propuestas. |
| `ASISTENTE` | Asistente de dirección | Igual que el director. |
| `ESCUELA` | Escuela / decanatura y sus asistentes | Igual que el director. |
| `PROFESOR` | Docente (con tipología) | Ver y actualizar sus tareas; crear tareas de sus funciones/dimensiones; proponer tareas institucionales; tareas personales. |

## Origen de las tareas

| Origen | Quién la crea | A quién se asigna | Quién la ve |
|---|---|---|---|
| **Dirección** (`INSTITUCIONAL`) | Dirección/escuela/asistentes. Si la crea un profesor queda como **propuesta** hasta que la dirección la lance. | Cualquier profesor, incluida cátedra. | Asignados, autor y dirección. |
| **Función/dimensión** (`AREA`) | Dirección o miembros de esa función/dimensión (no cátedra). | Profesores de planta (TC y MT). Si es **privada**, solo miembros de la función. | Asignados, miembros de la función y dirección. |
| **Personal** (`PERSONAL`) | Cualquier usuario. | Solo a sí mismo. | Solo el autor (ni siquiera la dirección). |

## Estados de cada profesor asignado

```
No realizada ⇄ En progreso → Realizada ──(dirección)──> Aprobada
                                   └──────(dirección)──> Devuelta → En progreso / Realizada
```

- Las tareas personales no requieren aprobación: "Realizada" es el estado final.
- Devolver exige una observación, que el profesor ve en su tablero.
- Cada cambio de estado, fecha, edición, aprobación o devolución queda en el **historial** de la tarea.
