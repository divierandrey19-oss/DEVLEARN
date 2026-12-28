/**
 * El plan de hoy en dos grupos (29 de noviembre).
 *
 * "En las cosas que tengo que hacer hoy hay cosas que no son tan importantes
 * como otras. Quiero un Today que realmente sea sí o sí, y uno de lo que hago
 * si quiero o de vez en cuando." Quedó así:
 *   Sí o sí: 100 flashcards, hablar 2 minutos sin guion (lo graba en su celular
 *   y lo chulea: es el reto de 20 días), la gramática de la unidad, 3 textos
 *   (repasados con shadowing, «✓ Practiced») y, la semana antes de un
 *   speaking, el Speaking Test.
 *   Si le queda tiempo: ejercicios, listening y My life (y el Speaking Test
 *   las demás semanas).
 * La barra y el "🎉 Done for today!" cuentan solo lo de sí o sí. El Speaking
 * Test ahora queda anotado al terminarlo (speakingDays), para marcarse solo.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const sintaxis = fuente.match(/const COURSE_SYLLABUS = \[[\s\S]*?\n\];/)[0];
const HOY = '2026-11-29';
const base = {
  getUnitGrammar: u => ((u && u.batches) || []).flatMap(b => b.grammar || []),
  getUnitExercises: u => ((u && u.batches) || []).flatMap(b => b.exercises || []),
  SRS: { META_DIARIA: 100 },
};
const FUNCIONES = ['tieneTareas', 'unidadDelPlan', 'planDeHoy', 'hechasHoyEn', 'avanceDeUnidad', 'unidadCompleta',
  'minutosDeListening', 'semanaDeSpeaking', 'dateLocal', 'recChallengeRun'];
const f = h.ejecutar(`${sintaxis}
  ${FUNCIONES.map(x => h.extraerFuncion(x)).join('\n')}
  return { ${FUNCIONES.join(', ')} };`, base);

const avance = (total, hechas, hoy) => ({ total, hechas, hoy });
const cuentas = (extra = {}) => ({ unidad: { key: 'a2_6', b1: false }, flashcards: 0,
  gramatica: avance(45, 0, 0), ejercicios: avance(109, 0, 0),
  textos: 3, textosEnRepaso: true, listening: 0, vida: 0,
  reto: { hecho: false, dia: 1 }, speakingHoy: false, semanaSpeaking: null, ...extra });
const grupo = (p, g) => p.filter(i => i.grupo === g).map(i => i.id);

test('sí o sí: flashcards, hablar 2 minutos, la gramática y 3 textos; lo demás, si le queda tiempo', () => {
  const p = f.planDeHoy({}, HOY, cuentas());
  assert.deepEqual(grupo(p, 'must'), ['flash', 'talk', 'grammar', 'texts']);
  assert.deepEqual(grupo(p, 'extra'), ['exercises', 'speaking', 'listening', 'life']);
  assert.deepEqual(p.map(i => i.id), [...grupo(p, 'must'), ...grupo(p, 'extra')], 'primero los de sí o sí');
  assert.ok(p.every(i => !('obligatorio' in i)), 'no queda la marca interna');
});

test('la semana antes de un speaking, el Speaking Test pasa a sí o sí', () => {
  const p = f.planDeHoy({}, HOY, cuentas({ semanaSpeaking: { dias: 3, fecha: '2026-12-02' } }));
  assert.deepEqual(grupo(p, 'must'), ['flash', 'talk', 'grammar', 'speaking', 'texts']);
  assert.deepEqual(grupo(p, 'extra'), ['exercises', 'listening', 'life']);
  const s = dias => f.planDeHoy({}, HOY, cuentas({ semanaSpeaking: { dias } })).find(i => i.id === 'speaking');
  assert.equal(s(3).detalle, 'Your speaking test is in 3 days');
  assert.equal(s(1).detalle, 'Your speaking test is tomorrow');
  assert.equal(s(0).detalle, 'Your speaking test is today');
  assert.equal(s(3).titulo, 'Speaking Test · Unit 6 (A2)');
  const hecho = f.planDeHoy({}, HOY, cuentas({ semanaSpeaking: { dias: 3 }, speakingHoy: true })).find(i => i.id === 'speaking');
  assert.ok(hecho.hecho, 'se marca solo al terminar un Speaking Test hoy');
  assert.equal(hecho.detalle, 'Done today');
  assert.equal(hecho.marca, undefined, 'no se chulea a mano: lo sabe la app');
});

test('hablar 2 minutos: lo chulea él, y dice en qué día del reto va', () => {
  const t = reto => f.planDeHoy({}, HOY, cuentas({ reto })).find(i => i.id === 'talk');
  assert.equal(t({ hecho: false, dia: 0 }).detalle, 'Day 1 of 20 · record it on your phone, then tick it');
  assert.equal(t({ hecho: false, dia: 4 }).detalle, 'Day 5 of 20 · record it on your phone, then tick it', 'hoy es el día siguiente a la racha');
  assert.equal(t({ hecho: true, dia: 5 }).detalle, 'Day 5 of 20 · done today');
  assert.match(t({ hecho: true, dia: 20 }).detalle, /20 days in a row — challenge complete/);
  assert.equal(t({ hecho: false, dia: 0 }).marca, 'talk');
  assert.ok(t({ hecho: true, dia: 1 }).hecho);
});

test('la semana del speaking sale de My course: el próximo examen, si es speaking y faltan 7 días o menos', () => {
  const st = (sched, classesDone = [1002, 1003, 1004, 1005]) => ({ classesDone, classSchedule: sched });
  // Su caso: el Speaking Test Check 0 pasó al miércoles 2 de diciembre.
  assert.deepEqual(f.semanaDeSpeaking(st({ 1006: '2026-12-02' }), HOY), { dias: 3, fecha: '2026-12-02' });
  assert.equal(f.semanaDeSpeaking(st({ 1006: '2026-11-29' }), HOY).dias, 0, 'el mismo día');
  assert.equal(f.semanaDeSpeaking(st({ 1006: '2026-12-07' }), HOY), null, 'a 8 días todavía no');
  assert.equal(f.semanaDeSpeaking(st({}), HOY), null, 'sin fecha puesta no hay semana que contar');
  // Con la fecha vieja (23 de noviembre) el check 0 se salta: el próximo es el Speaking Test 1.
  assert.equal(f.semanaDeSpeaking(st({ 1006: '2026-11-23', 1014: '2026-12-04' }), HOY).dias, 5);
  // Ya marcado como visto, cuenta el siguiente.
  assert.equal(f.semanaDeSpeaking(st({ 1006: '2026-12-02', 1014: '2026-12-30' }, [1006]), HOY), null);
  // Una presentación oral o el examen internacional no son un speaking test.
  const done = Array.from({ length: 46 }, (_, i) => 1002 + i).filter(id => id !== 1047);
  assert.equal(f.semanaDeSpeaking({ classesDone: done, classSchedule: { 1047: '2026-12-01' } }, HOY), null);
});

test('la barra y el "listo" cuentan solo lo de sí o sí', () => {
  const el = { innerHTML: '' };
  const units = { a2_6: { key: 'a2_6', lid: 'a2', uid: 6, batches: [{ grammar: [{ drillSentences: [{}, {}] }], exercises: [{ type: 'fill_blank', answer: 'x' }] }] } };
  const state = { units, texts: [], podcastLog: [], recDays: [], speakingDays: [], classesDone: [], classSchedule: { 1006: '2026-12-02' } };
  let repasadas = 100;
  const { renderPlanHoy } = h.ejecutar(`${sintaxis}
    ${[...FUNCIONES, 'renderPlanHoy'].map(x => h.extraerFuncion(x)).join('\n')}
    return { renderPlanHoy };`, {
    ...base, state, document: { getElementById: id => (id === 'plan-hoy' ? el : null) },
    todayLocal: () => HOY, save: () => {}, repasadasHoy: () => repasadas, textReviewsDue: () => [],
    textInReview: () => false, vidaHoy: () => 0, miniExamenDelPlan: () => null, traerFallosViejos: () => false, fallosDelPlan: () => null, escapeHtml: x => String(x), textosRecordadosHoy: () => [],
  });
  renderPlanHoy();
  assert.match(el.innerHTML, /✅ Must do today/);
  assert.match(el.innerHTML, /🕐 If you have time · 0 \/ 3/, 'ejercicios, listening y My life (sin textos en repaso)');
  assert.match(el.innerHTML, />1 \/ 4</, 'flashcards hechas de 4: flashcards, hablar, gramática y el Speaking Test de esta semana');
  assert.match(el.innerHTML, /Your speaking test is in 3 days/);
  // Lo de sí o sí completo, sin tocar nada de lo opcional: listo por hoy.
  state.recDays = [HOY];
  state.speakingDays = [HOY];
  units.a2_6.drillState = { '0-0': { date: HOY }, '0-1': { date: HOY } };
  renderPlanHoy();
  assert.match(el.innerHTML, /🎉 Done for today!/);
  assert.match(el.innerHTML, />4 \/ 4</);
  assert.match(el.innerHTML, /✓ Done<\/button>/, 'el botón de hablar queda en "hecho"');
  // El renglón de hablar no tiene "Open": se chulea.
  assert.match(el.innerHTML, /onclick="marcarPlan\('talk'\)">✓ Done<\/button>/);
  assert.doesNotMatch(el.innerHTML, /abrirDelPlan\('talk'\)">Open →/);
});

test('textos: 3 al día, aunque haya 21 esperando', () => {
  const t = x => f.planDeHoy({}, HOY, cuentas(x)).find(i => i.id === 'texts');
  assert.equal(t({ textos: 21, textosHoy: 0 }).detalle, '0 / 3 today · 21 waiting');
  assert.ok(!t({ textos: 19, textosHoy: 2 }).hecho, 'a uno de la dosis, todavía no');
  assert.ok(t({ textos: 18, textosHoy: 3 }).hecho, 'con 3 practicados, listo');
  assert.equal(t({ textos: 18, textosHoy: 3 }).detalle, '3 / 3 today · 18 waiting');
  assert.equal(t({ textos: 1, textosHoy: 1 }).detalle, '1 / 2 today · 1 waiting', 'si quedan menos de 3, la dosis es lo que hay');
  assert.ok(t({ textos: 0, textosHoy: 1 }).hecho, 'no queda ninguno: listo');
  assert.equal(t({ textos: 0, textosHoy: 0 }).detalle, 'Nothing left for today');
  assert.equal(t({ textos: 5 }).grupo, 'must');
});

test('el renglón de textos cuenta los que practicó hoy', () => {
  const el = { innerHTML: '' };
  const units = { a2_6: { key: 'a2_6', lid: 'a2', uid: 6, batches: [{ grammar: [{ drillSentences: [{}] }] }] } };
  const state = { units, texts: [{ id: 't', mastered: true }], podcastLog: [], recDays: [], speakingDays: [], classesDone: [], classSchedule: {} };
  let practicados = [];
  const { renderPlanHoy } = h.ejecutar(`${sintaxis}
    ${[...FUNCIONES, 'renderPlanHoy'].map(x => h.extraerFuncion(x)).join('\n')}
    return { renderPlanHoy };`, {
    ...base, state, document: { getElementById: id => (id === 'plan-hoy' ? el : null) },
    todayLocal: () => HOY, save: () => {}, repasadasHoy: () => 0, textReviewsDue: () => Array(18).fill({}),
    textInReview: () => true, vidaHoy: () => 0, miniExamenDelPlan: () => null, traerFallosViejos: () => false, fallosDelPlan: () => null, escapeHtml: x => String(x), textosRecordadosHoy: () => practicados,
  });
  renderPlanHoy();
  assert.match(el.innerHTML, /0 \/ 3 today · 18 waiting/);
  practicados = [{}, {}, {}];
  renderPlanHoy();
  assert.match(el.innerHTML, /3 \/ 3 today · 18 waiting/);
  assert.match(el.innerHTML, /text-decoration:line-through;">📝 Texts of the day/, 'con 3 practicados queda tachado');
});

test('chulear hablar suma un día al reto; tocarlo otra vez lo quita', () => {
  const state = { recDays: ['2026-11-28'] };
  const avisos = [];
  let dibujado = 0;
  const { marcarPlan } = h.ejecutar(`
    ${h.extraerFuncion('dateLocal')}
    ${h.extraerFuncion('recChallengeRun')}
    ${h.extraerFuncion('markRecDay')}
    ${h.extraerFuncion('marcarPlan')}
    return { marcarPlan };`, {
    state, todayLocal: () => HOY, save: () => {}, toast: m => avisos.push(m), renderPlanHoy: () => { dibujado++; },
  });
  marcarPlan('talk');
  assert.deepEqual(state.recDays, ['2026-11-28', HOY]);
  assert.equal(avisos[0], '🎙️ Day 2 of 20 — counted!');
  assert.equal(state.planHoy, undefined, 'vive en recDays, que se une entre aparatos, no en planHoy');
  marcarPlan('talk');
  assert.deepEqual(state.recDays, ['2026-11-28'], 'lo marcó sin querer: lo quita');
  assert.equal(dibujado, 2);
});

test('tocar el texto de hablar solo lo marca; el Speaking Test abre su pestaña', () => {
  const abrir = h.extraerFuncion('abrirDelPlan');
  assert.match(abrir, /if \(id === 'talk'\) \{\n\s*if \(!\(state\.recDays \|\| \[\]\)\.includes\(todayLocal\(\)\)\) marcarPlan\('talk'\);\n\s*return;/);
  assert.match(abrir, /if \(id === 'speaking'\) \{[\s\S]*?return openUnit\(lid, Number\(uid\), 'speaking'\);/);
});

test('terminar un Speaking Test queda anotado una vez por día, y se une entre aparatos', () => {
  const state = {};
  let guardados = 0;
  const { marcarSpeakingHoy } = h.ejecutar(`${h.extraerFuncion('marcarSpeakingHoy')} return { marcarSpeakingHoy };`,
    { state, todayLocal: () => HOY, save: () => { guardados++; } });
  assert.equal(marcarSpeakingHoy(), true);
  assert.equal(marcarSpeakingHoy(), false);
  assert.deepEqual(state.speakingDays, [HOY]);
  assert.equal(guardados, 1);
  assert.match(h.extraerFuncion('showSpeakingResults'), /if \(total > 0\) marcarSpeakingHoy\(\);/);
  assert.match(fuente, /const localSpkDays {3}= \[\.\.\.\(state\.speakingDays \|\| \[\]\)\];/);
  assert.match(fuente, /state\.speakingDays = \[\.\.\.new Set\(\[\.\.\.localSpkDays, \.\.\.\(imported\.speakingDays \|\| \[\]\)\]\)\]\.sort\(\);/);
  assert.match(h.extraerFuncion('migrateState'), /merged\.speakingDays = Array\.isArray\(merged\.speakingDays\) \? \[\.\.\.new Set\(merged\.speakingDays\)\] : \[\];/);
});
