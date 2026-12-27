/**
 * El Dashboard, ordenado con él.
 *
 * Medía como siete pantallas de celular y "tenía de todo un poco". Él eligió el
 * orden: arriba lo que toca hoy, luego el curso, luego el progreso. Se quitaron
 * los niveles (ya están en Levels), la tarjeta que repetía "continuar Unit 10" y
 * el quiz y Focus de los accesos. La lista del curso muestra las próximas 3
 * clases y un botón para ver todas.
 *
 * El 27 de diciembre pidió mejorar la app y quedó más corto: los accesos ya
 * estaban en el plan y en el menú, las cuatro cifras están en Progress, y
 * "continuar" pasó a un renglón (decía "720h studied": las horas desde que
 * abrió la unidad, no las que estudió).
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const ini = fuente.indexOf('<div class="page active" id="page-dashboard">');
const fin = fuente.indexOf('<!-- ===== LEVELS PAGE ===== -->', ini);
const dashboard = fuente.slice(ini, fin);
const pos = marca => {
  const i = dashboard.indexOf(marca);
  assert.ok(i >= 0, `falta ${marca} en el Dashboard`);
  return i;
};

test('el orden que él eligió: hoy, el curso, el progreso', () => {
  const orden = [
    '>Today<', 'id="plan-hoy"', 'id="text-review"', 'id="backup-reminder"', 'id="continue-card"',
    '>My course<', 'id="exam-countdown"', 'id="course-tracker"',
    '>Progress<', 'id="study-timer"', 'class="streak-board"',
  ].map(pos);
  assert.deepEqual(orden, orden.slice().sort((a, b) => a - b));
});

test('lo que se quitó no vuelve: niveles, la tarjeta repetida, quiz y Focus', () => {
  assert.doesNotMatch(dashboard, /id="dash-levels"/, 'los niveles están en Levels');
  assert.doesNotMatch(dashboard, /id="dash-hero"/, 'repetía la tarjeta de continuar');
  assert.doesNotMatch(dashboard, /quickQuiz\(\)/);
  assert.doesNotMatch(dashboard, /openFocusMode\(\)/, 'Focus ya está en la barra de arriba');
  assert.doesNotMatch(dashboard, /Shortcuts|quick-card|openDailyReview|navigate\('tutor'\)/, 'están en el plan y en el menú');
  assert.doesNotMatch(dashboard, /stat-tile|Words learned|Avg score/, 'están en Progress');
});

test('renderDashboard no busca nada que ya no está (se rompería al abrir)', () => {
  const codigo = h.extraerFuncion('renderDashboard');
  const ids = [...codigo.matchAll(/getElementById\('([\w-]+)'\)/g)].map(m => m[1]);
  assert.ok(ids.length > 5);
  for (const id of new Set(ids)) {
    assert.ok(fuente.includes(`id="${id}"`), `renderDashboard usa #${id}, que no existe`);
  }
  assert.doesNotMatch(codigo, /renderLevelsGrid\('dash-levels'\)/);
});

test('la lista del curso arranca con las próximas 3 y un botón para ver todas', () => {
  const curso = h.extraerFuncion('renderCourseTracker');
  assert.match(curso, /const expanded = window\.__courseOpen === true;/,
    'abierta solo mientras la mira: no se guarda abierta');
  assert.match(curso, /expanded \? remaining : remaining\.slice\(0, 3\)/);
  assert.match(curso, /See all \$\{remaining\.length\} classes/);
  assert.doesNotMatch(curso, /state\.courseTrackerOpen/);
});

test('lo que solo estaba en el Dashboard pasó a Progress: las unidades terminadas', () => {
  assert.match(h.extraerFuncion('renderProgressPage'), /const listas = allUnits\.filter\(u => u\.completed\)\.length;[\s\S]*?listas \? `\$\{listas\} unit\$\{listas !== 1 \? 's' : ''\} done` : ''/);
});

test('el calendario de la racha no es cuadrado: en el computador medía más que la pantalla', () => {
  const css = fuente.match(/\.cal-day \{[^}]*\}/)[0];
  assert.match(css, /height: 20px;/);
  assert.doesNotMatch(css, /aspect-ratio/);
});

// ── Continuar, en un renglón ────────────────────────────────────────────────

function continuar(state, vocab = []) {
  const els = {};
  const el = id => (els[id] = els[id] || { textContent: '', innerHTML: '' });
  h.ejecutar(`${h.extraerFuncion('renderDashboard')} renderDashboard();`, {
    state: { texts: [], streak: 0, studyDates: [], units: {}, stats: { wordsLearned: 0 }, ...state },
    document: { getElementById: el }, todayLocal: () => '2026-12-27', LEVELS: [{ id: 'b1', name: 'Intermediate' }],
    getUnitVocab: () => vocab, save() {}, seedTextReviews: () => false,
    ...Object.fromEntries(['fijarUnidadesDeTexto', 'renderPlanHoy', 'renderStudyTimer', 'renderExamCountdown', 'renderTextReview',
      'renderBackupReminder', 'renderCourseTracker', 'renderCalendar', 'updateNavBadges'].map(n => [n, () => { el('llamadas')[n] = true; }])),
  });
  return els;
}
const b11 = { lid: 'b1', uid: 1, title: 'Making New Friends', startedAt: 1 };

test('continuar dice la última unidad, y ya no inventa horas estudiadas', () => {
  const e = continuar({ lastUnit: 'b1_1', units: { b1_1: b11 }, studyDates: ['2026-12-27'], stats: { wordsLearned: 9 } }, [1, 2]);
  assert.equal(e['cc-label'].textContent, 'Currently studying');
  assert.equal(e['cc-title'].textContent, 'Intermediate · Unit 1');
  assert.equal(e['cc-sub'].textContent, 'Making New Friends');
  assert.match(e['cc-actions'].innerHTML, /continueLastUnit\(\)/);
  assert.doesNotMatch(h.extraerFuncion('renderDashboard'), /startedAt/);
  assert.ok(e.llamadas.renderBackupReminder && e.llamadas.renderCourseTracker && e.llamadas.renderCalendar);
});

test('continuar: una unidad sin páginas lo dice; sin unidad, a escogerla; aparato nuevo, los dos botones', () => {
  assert.equal(continuar({ lastUnit: 'b1_2', units: { b1_2: { lid: 'b1', uid: 2 } } })['cc-sub'].textContent, 'No pages yet');
  const sin = continuar({ units: { a: {}, b: {} }, stats: { wordsLearned: 30 } });
  assert.equal(sin['cc-sub'].textContent, '2 units · 30 words to study');
  const nuevo = continuar({});
  assert.match(nuevo['cc-actions'].innerHTML, /Get started/);
  assert.match(nuevo['cc-actions'].innerHTML, /cargarA2Compartido\(\)/);
});

// ── "You would finish on January 4", con 83 clases sin fecha ────────────────

function curso(classSchedule) {
  const el = { innerHTML: '' };
  h.ejecutar(`${h.extraerFuncion('renderCourseTracker')} renderCourseTracker();`, {
    document: { getElementById: id => (id === 'course-tracker' ? el : null) }, window: {},
    COURSE_SYLLABUS: [1, 2, 3, 4].map(id => ({ id, title: `c${id}` })), numClase: c => c.id,
    state: { classesDone: [1], classSchedule, units: {} }, todayLocal: () => '2026-12-27', escapeHtml: x => x, attachSwipeDelete() {},
  });
  return el.innerHTML;
}

test('la fecha de fin del curso sale solo con todas las clases programadas', () => {
  assert.doesNotMatch(curso({ 2: '2026-12-28', 3: '2027-01-04' }), /finish on/, 'a la 4 le falta la fecha');
  assert.match(curso({ 2: '2026-12-28', 3: '2027-01-11', 4: '2027-01-04' }), /You finish on Monday, January 11/, 'la más lejana, no la última de la lista');
});
