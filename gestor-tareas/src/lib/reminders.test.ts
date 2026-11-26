// Pruebas de los recordatorios. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { reminderState, relativeTime } from "./reminders.ts";

const now = new Date("2026-11-26T12:00:00-05:00");
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000);

test("sin fecha, terminada o sin recordatorio no avisa", () => {
  assert.equal(reminderState(null, false, 60, now), null);
  assert.equal(reminderState(inHours(1), true, 60, now), null);
  assert.equal(reminderState(inHours(1), false, null, now), null);
});

test("avisa 'pronto' dentro de la ventana del recordatorio", () => {
  assert.equal(reminderState(inHours(20), false, 1440, now), "soon");
  assert.equal(reminderState(inHours(30), false, 1440, now), null);
  assert.equal(reminderState(inHours(0.5), false, 60, now), "soon");
});

test("avisa 'vencida' cuando ya pasó la fecha", () => {
  assert.equal(reminderState(inHours(-2), false, 60, now), "overdue");
  assert.equal(reminderState(inHours(-2), true, 60, now), null);
});

test("recordatorio a la hora exacta solo avisa al vencer", () => {
  assert.equal(reminderState(inHours(1), false, 0, now), null);
  assert.equal(reminderState(inHours(-0.1), false, 0, now), "overdue");
});

test("tiempo relativo en español", () => {
  assert.equal(relativeTime(inHours(3), now), "en 3 h");
  assert.equal(relativeTime(inHours(-48), now), "hace 2 días");
  assert.equal(relativeTime(inHours(24), now), "en 1 día");
});
