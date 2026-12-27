/**
 * El recordatorio de descargar una copia (27 de diciembre).
 *
 * Era una barra fija al pie de TODAS las pantallas: en el Tutor tapaba la caja
 * donde escribe. Ahora es un renglón del Dashboard. No puede desaparecer: el 3
 * de septiembre perdió todos sus datos, y el archivo descargado es lo único
 * que ningún error del navegador puede borrar.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const HOY = '2026-12-27';
const hace = n => { const d = new Date(HOY + 'T00:00:00'); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function montar(extra) {
  const el = { innerHTML: 'viejo' };
  const state = { units: { a2_1: {} }, ...extra };
  const f = h.ejecutar(`
    ${fuente.match(/const BACKUP_REMINDER_DAYS = \d+;/)[0]}
    ${['daysSinceExport', 'renderBackupReminder', 'snoozeBackupReminder'].map(h.extraerFuncion).join('\n')}
    return { renderBackupReminder, snoozeBackupReminder };`, {
    state, todayLocal: () => HOY, save() { state.guardado = true; }, document: { getElementById: id => (id === 'backup-reminder' ? el : null) },
  });
  f.renderBackupReminder();
  return { ...f, el, state };
}

test('sale desde los 7 días sin copia, y dice cuántos lleva', () => {
  assert.equal(montar({ lastExport: hace(6) }).el.innerHTML, '');
  assert.match(montar({ lastExport: hace(7) }).el.innerHTML, /7 days ago/);
  assert.match(montar({ lastExport: hace(7) }).el.innerHTML, /onclick="exportData\(\)"/);
});

test('un mes o más, o nunca: en ámbar', () => {
  assert.doesNotMatch(montar({ lastExport: hace(29) }).el.innerHTML, /--amber/);
  assert.match(montar({ lastExport: hace(30) }).el.innerHTML, /--amber/);
  const nunca = montar({}).el.innerHTML;
  assert.match(nunca, /You never downloaded a copy/);
  assert.match(nunca, /--amber/);
});

test('Later lo esconde hoy, y mañana vuelve', () => {
  const m = montar({ lastExport: hace(10) });
  m.snoozeBackupReminder();
  assert.equal(m.el.innerHTML, '');
  assert.equal(m.state.backupReminderSnoozed, HOY);
  assert.ok(m.state.guardado);
  assert.match(montar({ lastExport: hace(10), backupReminderSnoozed: hace(1) }).el.innerHTML, /10 days ago/);
});

test('sin unidades no hay nada que respaldar (ni si la carga falló)', () => {
  assert.equal(montar({ units: {} }).el.innerHTML, '');
});

test('vive en el Dashboard, no encima de las demás pantallas', () => {
  const ini = fuente.indexOf('id="page-dashboard"');
  const i = fuente.indexOf('<div id="backup-reminder"></div>');
  assert.ok(i > ini && i < fuente.indexOf('<!-- ===== LEVELS PAGE ===== -->'));
  assert.doesNotMatch(h.extraerFuncion('renderBackupReminder'), /position:fixed|appendChild/);
  assert.match(h.extraerFuncion('renderDashboard'), /\n  renderBackupReminder\(\);\n/);
});

test('al descargar la copia, el aviso se actualiza', () => {
  assert.match(h.extraerFuncion('exportData'), /state\.lastExport = todayLocal\(\);\n\s*save\(\);\n\s*renderBackupReminder\(\);/);
});
