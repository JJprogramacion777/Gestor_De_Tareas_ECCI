// Pruebas de las reglas de permisos. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canManageTask,
  canReviewTask,
  canViewTask,
  checkCreate,
  nextStatusesForAssignee,
  type Actor,
  type TaskLike,
} from "./permissions.ts";

const director: Actor = { id: "dir", role: "DIRECTOR", typology: null, areaIds: [] };
const ana: Actor = { id: "ana", role: "PROFESOR", typology: "TIEMPO_COMPLETO", areaIds: ["curriculo"] };
const carlos: Actor = { id: "carlos", role: "PROFESOR", typology: "TIEMPO_COMPLETO", areaIds: ["investigacion"] };
const felipe: Actor = { id: "felipe", role: "PROFESOR", typology: "CATEDRA", areaIds: [] };

const task = (t: Partial<TaskLike>): TaskLike => ({
  scope: "INSTITUCIONAL",
  createdById: "dir",
  areaId: null,
  isPrivate: false,
  publication: "PUBLICADA",
  assigneeIds: [],
  ...t,
});

test("las tareas personales solo las ve y gestiona su autor (ni la dirección)", () => {
  const t = task({ scope: "PERSONAL", createdById: "ana", assigneeIds: ["ana"] });
  assert.equal(canViewTask(ana, t), true);
  assert.equal(canManageTask(ana, t), true);
  assert.equal(canViewTask(director, t), false);
  assert.equal(canManageTask(director, t), false);
  assert.equal(canReviewTask(director, t), false);
});

test("la tarea privada de una función solo la ven sus miembros y la dirección", () => {
  const t = task({ scope: "AREA", areaId: "investigacion", isPrivate: true, createdById: "carlos" });
  assert.equal(canViewTask(carlos, t), true);
  assert.equal(canViewTask(director, t), true);
  assert.equal(canViewTask(ana, t), false);
});

test("la dirección gestiona todas las tareas no personales", () => {
  const t = task({ scope: "AREA", areaId: "curriculo", createdById: "ana" });
  assert.equal(canManageTask(director, t), true);
  assert.equal(canReviewTask(director, t), true);
});

test("un profesor no gestiona tareas institucionales ni de otras personas", () => {
  assert.equal(canManageTask(ana, task({ assigneeIds: ["ana"] })), false);
  assert.equal(canManageTask(ana, task({ scope: "AREA", areaId: "curriculo", createdById: "otro" })), false);
});

test("las propuestas solo las ven su autor y la dirección", () => {
  const t = task({ publication: "PROPUESTA", createdById: "ana", assigneeIds: ["carlos"] });
  assert.equal(canViewTask(ana, t), true);
  assert.equal(canViewTask(director, t), true);
  assert.equal(canViewTask(carlos, t), false);
});

test("un profesor solo crea tareas de sus funciones", () => {
  const r = checkCreate(carlos, { scope: "AREA", areaId: "curriculo", isPrivate: false }, []);
  assert.equal(r.ok, false);
});

test("las tareas de función no se asignan a profesores de cátedra", () => {
  const r = checkCreate(ana, { scope: "AREA", areaId: "curriculo", isPrivate: false }, [
    { id: "felipe", typology: "CATEDRA", areaIds: [] },
  ]);
  assert.equal(r.ok, false);
});

test("la dirección sí asigna tareas institucionales a cátedra", () => {
  const r = checkCreate(director, { scope: "INSTITUCIONAL", areaId: null, isPrivate: false }, [
    { id: "felipe", typology: "CATEDRA", areaIds: [] },
  ]);
  assert.deepEqual(r, { ok: true, publication: "PUBLICADA" });
});

test("un profesor que crea una tarea institucional la deja como propuesta", () => {
  const r = checkCreate(ana, { scope: "INSTITUCIONAL", areaId: null, isPrivate: false }, []);
  assert.deepEqual(r, { ok: true, publication: "PROPUESTA" });
});

test("una tarea privada solo se asigna a miembros de la función", () => {
  const r = checkCreate(ana, { scope: "AREA", areaId: "curriculo", isPrivate: true }, [
    { id: "carlos", typology: "TIEMPO_COMPLETO", areaIds: ["investigacion"] },
  ]);
  assert.equal(r.ok, false);
});

test("un profesor de cátedra no puede crear tareas de función", () => {
  const f = { ...felipe, areaIds: ["curriculo"] };
  assert.equal(checkCreate(f, { scope: "AREA", areaId: "curriculo", isPrivate: false }, []).ok, false);
});

test("las tareas personales no se asignan a otros", () => {
  const r = checkCreate(ana, { scope: "PERSONAL", areaId: null, isPrivate: false }, [
    { id: "carlos", typology: "TIEMPO_COMPLETO", areaIds: [] },
  ]);
  assert.equal(r.ok, false);
});

test("una tarea aprobada no se puede cambiar; una devuelta vuelve a progreso", () => {
  assert.deepEqual(nextStatusesForAssignee("APROBADA"), []);
  assert.ok(nextStatusesForAssignee("DEVUELTA").includes("EN_PROGRESO"));
});
