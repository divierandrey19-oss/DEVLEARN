/**
 * El repaso espaciado de los textos aprendidos.
 *
 * Él se aprendía los textos de una unidad para la clase y, al pasar a la
 * siguiente, se le olvidaban los de la anterior ("tengo que buscar un plan para
 * que no se me olviden los textos de la Unit 9"). Ahora cada texto marcado ✅
 * vuelve cada vez más espaciado: si se lo sabe, tarda más en volver; si se le
 * olvidaron partes, vuelve mañana. Solo las Units 9 y 10, las que más le sirven
 * para el speaking (lo pidió él). Los que ya tenía aprendidos se reparten uno
 * por día, de la última página hacia atrás, para no caerle todos de golpe.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const HOY = '2026-09-30';

function montar({ texts = [], hoy = HOY } = {}) {
  const state = { texts };
  const f = h.ejecutar(`
    ${h.extraerFuncion('dateLocal')}
    ${h.extraerFuncion('textReviewIntervals')}
    ${h.extraerFuncion('addDaysLocal')}
    ${h.extraerFuncion('startTextReview')}
    ${h.extraerFuncion('textInReview')}
    ${h.extraerFuncion('textReviewDue')}
    ${h.extraerFuncion('planDeRepaso')}
    ${h.extraerFuncion('textoTocaEl')}
    ${h.extraerFuncion('scheduleTextReview')}
    ${h.extraerFuncion('textReviewOrder')}
    ${h.extraerFuncion('seedTextReviews')}
    ${h.extraerFuncion('textReviewsDue')}
    ${h.extraerFuncion('textReviewWhen')}
    ${h.extraerFuncion('toggleTextMastered')}
    ${h.extraerFuncion('markTextReview')}
    ${h.extraerFuncion('textosRecordadosHoy')}
    return { addDaysLocal, scheduleTextReview, seedTextReviews, textReviewsDue, textoTocaEl,
             textReviewWhen, toggleTextMastered, markTextReview, textosRecordadosHoy };
  `, { state, _unidadesTextoEnRepaso: [9, 10], todayLocal: () => hoy, save() {}, renderTexts() {}, renderTextReview() {}, renderPlanHoy() {}, toast() {} });
  return { ...f, state };
}

const texto = (id, title, extra = {}) => ({ id, title, body: 'x', ts: 1, mastered: true, ...extra });

// ---------------------------------------------------------------------------
// Marcar y repasar.
// ---------------------------------------------------------------------------

test('marcar un texto como aprendido lo programa para mañana', () => {
  const { state, toggleTextMastered } = montar({ texts: [texto('a', 'U9 · pág 97', { mastered: false })] });
  toggleTextMastered('a');
  assert.deepEqual(state.texts[0].review, { step: 0, due: '2026-10-01', last: HOY });
});

test('desmarcarlo lo saca del repaso', () => {
  const { state, toggleTextMastered } = montar({ texts: [texto('a', 'U9 · pág 97')] });
  toggleTextMastered('a');   // vuelve a pendiente
  assert.equal(state.texts[0].mastered, false);
  assert.equal(state.texts[0].review, undefined);
});

test('si se lo sabe, cada repaso tarda más en volver: 3, 7, 14, 30, 60 días', () => {
  const { state, markTextReview } = montar({ texts: [texto('a', 'U9 · pág 97', { review: { step: 0, due: HOY, last: null } })] });
  const esperados = [3, 7, 14, 30, 60, 60];
  for (const dias of esperados) {
    markTextReview('a', true);
    const r = state.texts[0].review;
    assert.equal(r.due, montar().addDaysLocal(HOY, dias), `se esperaba volver en ${dias} días`);
    assert.equal(r.last, HOY);
  }
  assert.equal(state.texts[0].review.step, 5, 'no pasa del último intervalo');
});

test('si se le olvidaron partes, vuelve mañana y empieza de nuevo', () => {
  const { state, markTextReview } = montar({ texts: [texto('a', 'U9 · pág 97', { review: { step: 4, due: HOY, last: null } })] });
  markTextReview('a', false);
  assert.deepEqual(state.texts[0].review, { step: 0, due: '2026-10-01', last: HOY });
});

test('un texto de otra unidad se marca ✅ pero no entra al repaso', () => {
  const { state, toggleTextMastered } = montar({ texts: [texto('a', 'U7 · pág 73', { mastered: false })] });
  toggleTextMastered('a');
  assert.equal(state.texts[0].mastered, true);
  assert.equal(state.texts[0].review, undefined);
});

test('un texto pendiente no se puede marcar como repasado', () => {
  const { state, markTextReview } = montar({ texts: [texto('a', 'U9 · pág 97', { mastered: false })] });
  markTextReview('a', true);
  assert.equal(state.texts[0].review, undefined);
});

test('las fechas cruzan de mes y de año bien', () => {
  const { addDaysLocal } = montar();
  assert.equal(addDaysLocal('2026-09-30', 1), '2026-10-01');
  assert.equal(addDaysLocal('2026-12-20', 14), '2027-01-03');
});

// ---------------------------------------------------------------------------
// Los que ya tenía aprendidos.
// ---------------------------------------------------------------------------

function suBiblioteca() {
  return [
    texto('daily', 'Daily speaking training'),
    texto('u5', 'U5 · pág 49'),
    texto('u8', 'U8 · pág 85'),
    texto('u9c', 'U9 · pág 100 - 101'),
    texto('u9a', 'U9 · pág 97'),
    texto('u9b', 'U9 · pág 98 - 99'),
    texto('u9x', 'U9 · pág 106 - 107', { mastered: false }),
    texto('u10a', 'U10 · pág 109'),
  ];
}

test('se reparten uno por día, de la última página hacia atrás', () => {
  const { state, seedTextReviews } = montar({ texts: suBiblioteca() });
  assert.equal(seedTextReviews(state.texts, HOY), 4);
  const fecha = id => state.texts.find(t => t.id === id).review.due;
  assert.equal(fecha('u10a'), '2026-09-30', 'la Unit 10 hoy');
  assert.equal(fecha('u9c'), '2026-10-01', 'luego la Unit 9 desde su última página');
  assert.equal(fecha('u9b'), '2026-10-02');
  assert.equal(fecha('u9a'), '2026-10-03', 'la p. 97 al final');
});

test('solo entran las Units 9 y 10: las demás no se repasan', () => {
  const { state, seedTextReviews } = montar({ texts: suBiblioteca() });
  seedTextReviews(state.texts, HOY);
  for (const id of ['daily', 'u5', 'u8']) {
    assert.equal(state.texts.find(t => t.id === id).review, undefined, `${id} no debía entrar`);
  }
});

test('los pendientes no entran al repaso', () => {
  const { state, seedTextReviews } = montar({ texts: suBiblioteca() });
  seedTextReviews(state.texts, HOY);
  assert.equal(state.texts.find(t => t.id === 'u9x').review, undefined);
});

test('correrlo en cada arranque no mueve nada ya programado', () => {
  const { state, seedTextReviews } = montar({ texts: suBiblioteca() });
  seedTextReviews(state.texts, HOY);
  const antes = JSON.stringify(state.texts);
  assert.equal(seedTextReviews(state.texts, '2026-10-05'), 0);
  assert.equal(JSON.stringify(state.texts), antes);
});

test('un texto con su repaso ya avanzado no se toca', () => {
  const avanzado = { step: 3, due: '2026-10-20', last: '2026-10-06' };
  const { state, seedTextReviews } = montar({ texts: [texto('a', 'U9 · pág 97', { review: { ...avanzado } })] });
  seedTextReviews(state.texts, HOY);
  assert.deepEqual(state.texts[0].review, avanzado);
});

test('lo que toca hoy: lo atrasado primero, sin lo futuro ni lo pendiente', () => {
  const { textReviewsDue } = montar();
  const lista = [
    texto('hoy', 'U9 · pág 98 - 99', { review: { step: 0, due: HOY } }),
    texto('atrasado', 'U10 · pág 109', { review: { step: 1, due: '2026-09-28' } }),
    texto('otraUnidad', 'U8 · pág 85', { review: { step: 0, due: HOY } }),
    texto('manana', 'U9 · pág 97', { review: { step: 0, due: '2026-10-01' } }),
    texto('pendiente', 'U9 · pág 100 - 101', { mastered: false, review: { step: 0, due: HOY } }),
  ];
  assert.deepEqual(textReviewsDue(lista, HOY).map(t => t.id), ['atrasado', 'hoy']);
});

test('cuándo le toca, dicho en palabras', () => {
  const { textReviewWhen } = montar();
  assert.equal(textReviewWhen(HOY, HOY), 'today');
  assert.equal(textReviewWhen('2026-09-29', HOY), 'today');
  assert.equal(textReviewWhen('2026-10-01', HOY), 'tomorrow');
  assert.equal(textReviewWhen('2026-10-07', HOY), 'in 7 days');
});

// ---------------------------------------------------------------------------
// Conectado a la app.
// ---------------------------------------------------------------------------

test('el arranque reparte los que no tienen fecha', () => {
  const migrar = h.extraerFuncion('migrateState');
  assert.match(migrar, /\n  seedTextReviews\(merged\.texts, todayLocal\(\)\);\n/);
});

test('el Dashboard muestra el texto que toca hoy', () => {
  const fuente = h.fuente();
  assert.match(fuente, /<div id="text-review"><\/div>/);
  assert.match(h.extraerFuncion('renderDashboard'), /\n  renderTextReview\(\);\n/);
  const tarjeta = h.extraerFuncion('renderTextReview');
  assert.match(tarjeta, /onclick="markTextReview\('\$\{t\.id\}', true\)">✓ Practiced</, 'un solo botón: lo practicó');
});

// ── Tocó "I remembered it" por error (6 de octubre) ────────────────────────

test('el que marcó "I remembered it" hoy queda a la vista, y se puede cambiar a "I forgot parts"', () => {
  const t = { id: 'a', title: 'U10 · pág 112 - 113', mastered: true, review: { step: 1, due: HOY, last: '2026-09-27' } };
  const otro = { id: 'b', title: 'U9 · pág 100 - 101', mastered: true, review: { step: 0, due: HOY, last: null } };
  const m = montar({ texts: [t, otro] });
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY), []);
  m.markTextReview('a', true);
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY).map(x => x.title), ['U10 · pág 112 - 113'], 'ya sabe cuál fue');
  m.markTextReview('a', false);
  assert.equal(t.review.due, '2026-10-01', 'vuelve mañana');
  assert.equal(t.review.step, 0);
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY), [], 'corregido, ya no sale');
  m.markTextReview('b', false);
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY), [], '"I forgot parts" no sale: no hay nada que corregir');
});

test('la tarjeta del Dashboard muestra los de hoy con Open y Undo, haya o no algo pendiente', () => {
  const tarjeta = h.extraerFuncion('renderTextReview');
  assert.match(tarjeta, /const marcados = textosRecordadosHoy\(state\.texts, hoy\)/);
  assert.match(tarjeta, /onclick="deshacerPractica\('\$\{m\.id\}'\)">↩ Undo</);
  assert.match(tarjeta, /onclick="openText\('\$\{m\.id\}'\)">▶ Open</);
  assert.equal(tarjeta.split('${marcados}').length - 1, 2, 'con algo pendiente y sin nada pendiente');
});

// ── «✓ Practiced» (29 de noviembre) ────────────────────────────────────
// "No es aprendérmelo, sino repasarlo": lo practica con shadowing en Ensayo.
// Un solo botón, que lo espacia como "I remembered it"; Undo por si fue sin querer.

test('«✓ Practiced» es el único botón, en el Dashboard y en My texts', () => {
  const fuente = h.fuente();
  assert.equal(fuente.split(`onclick="markTextReview('\${t.id}', true)">✓ Practiced</button>`).length - 1, 2);
  assert.doesNotMatch(fuente, /confirmarRecordado|>✅ I remembered it<|>🔁 I forgot parts<|>↩ I forgot parts</, 'ningún botón de antes');
});

test('Undo lo deja como estaba, solo el mismo día', () => {
  const t = { id: 'a', title: 'U9 · pág 100 - 101', mastered: true, review: { step: 2, due: HOY, last: '2026-09-23' } };
  const m = montar({ texts: [t] });
  const { deshacerPractica } = h.ejecutar(`${h.extraerFuncion('deshacerPractica')} return { deshacerPractica };`, {
    state: m.state, todayLocal: () => HOY, save() {}, renderTexts() {}, renderTextReview() {}, renderPlanHoy() {}, toast() {} });
  m.markTextReview('a', true);
  assert.equal(t.review.step, 3);
  assert.equal(t.review.due, '2026-10-14', 'practicado: vuelve en 14 días');
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY).map(x => x.id), ['a']);
  deshacerPractica('a');
  assert.deepEqual(t.review, { step: 2, due: HOY, last: '2026-09-23' }, 'exactamente como estaba');
  assert.deepEqual(m.textosRecordadosHoy(m.state.texts, HOY), []);
  // Otro día ya no se deshace.
  m.markTextReview('a', true);
  const otroDia = h.ejecutar(`${h.extraerFuncion('deshacerPractica')} return { deshacerPractica };`, {
    state: m.state, todayLocal: () => '2026-10-02', save() {}, renderTexts() {}, renderTextReview() {}, renderPlanHoy() {}, toast() {} });
  otroDia.deshacerPractica('a');
  assert.equal(t.review.step, 3, 'el día siguiente ya no se deshace');
  // Cuando vuelve a tocarle (en 14 días) y lo practica otra vez, lo guardado
  // para deshacer es solo el de ese día: no arrastra el "antes" del anterior.
  const vuelve = montar({ texts: m.state.texts, hoy: t.review.due });
  assert.ok(t.review.prev, 'el de hoy sí guarda su antes');
  vuelve.markTextReview('a', true);
  assert.equal(t.review.prev.step, 3);
  assert.equal(t.review.prev.prev, undefined, 'no se encadena');
});

// ── El plan para el speaking del 16 de octubre (pedido el 13) ─────────────
// "¿Y si me ayudas de aquí al jueves a repasar todos los textos de nuevo?
// No contemos con el viernes." Martes la Unit 9, miércoles la Unit 10 y el
// jueves todos, aunque su fecha de repaso sea más adelante.

const MAR = '2026-10-13', MIE = '2026-10-14', JUE = '2026-10-15', VIE = '2026-10-16';

function susOnce() {
  const r = (due, last) => ({ step: 2, due, last });
  return [
    texto('97', 'U9 · pág 97', { review: r('2026-10-20', '2026-10-10') }),
    texto('98', 'U9 · pág 98 - 99', { review: r('2026-10-18', '2026-10-11') }),
    texto('100', 'U9 · pág 100 - 101', { review: r('2026-10-19', '2026-10-12') }),
    texto('102', 'U9 · pág 102 - 103', { review: r('2026-10-22', '2026-10-08') }),
    texto('104', 'U9 · pág 104 - 105', { review: r('2026-10-21', '2026-10-07') }),
    texto('106', 'U9 · pág 106 - 107', { review: r('2026-10-17', '2026-10-10') }),
    texto('109', 'U10 · pág 109', { review: r('2026-10-19', '2026-10-12') }),
    texto('110', 'U10 · pág 110 - 111', { review: r('2026-10-18', '2026-10-11') }),
    texto('112', 'U10 · pág 112 - 113', { review: r('2026-10-20', '2026-10-13') }),
    texto('114', 'U10 · pág 114 - 115', { review: { step: 0, due: MAR, last: '2026-10-12' } }),
    texto('116', 'U10 · pág 116 - 117', { review: { step: 1, due: JUE, last: '2026-10-12' } }),
    texto('85', 'U8 · pág 85', { review: r('2026-10-20', '2026-10-01') }),
  ];
}
const ids = lista => lista.map(t => t.id).sort();

test('el martes salen los 6 de la Unit 9, más el que ya le tocaba por su fecha', () => {
  const { textReviewsDue } = montar({ hoy: MAR });
  assert.deepEqual(ids(textReviewsDue(susOnce(), MAR)), ['100', '102', '104', '106', '114', '97', '98']);
});

test('el miércoles los de la Unit 10, y los de la 9 ya repasados el martes no vuelven', () => {
  const m = montar({ texts: susOnce(), hoy: MAR });
  ['97', '98', '100', '102', '104', '106'].forEach(id => m.markTextReview(id, true));
  m.markTextReview('114', true);
  const { textReviewsDue } = montar({ hoy: MIE });
  assert.deepEqual(ids(textReviewsDue(m.state.texts, MIE)), ['109', '110', '112', '114', '116'],
    'el 112 se repasó el 13 por su fecha, pero el plan lo pide el 14');
});

test('el que no repasó el martes sigue saliendo el miércoles, como los atrasados', () => {
  const m = montar({ texts: susOnce(), hoy: MAR });
  ['97', '98', '100', '102', '104'].forEach(id => m.markTextReview(id, true));
  const { textReviewsDue } = montar({ hoy: MIE });
  assert.ok(ids(textReviewsDue(m.state.texts, MIE)).includes('106'));
  assert.ok(!ids(textReviewsDue(m.state.texts, MIE)).includes('97'));
});

test('el jueves salen los 11 otra vez, y el que ya repasó el jueves se va', () => {
  const m = montar({ texts: susOnce(), hoy: MAR });
  ['97', '98', '100', '102', '104', '106', '114'].forEach(id => m.markTextReview(id, true));
  const jue = montar({ texts: m.state.texts, hoy: JUE });
  assert.deepEqual(ids(jue.textReviewsDue(jue.state.texts, JUE)),
    ['100', '102', '104', '106', '109', '110', '112', '114', '116', '97', '98'], 'nunca la Unit 8');
  jue.markTextReview('97', true);
  assert.ok(!ids(jue.textReviewsDue(jue.state.texts, JUE)).includes('97'));
  assert.equal(jue.textReviewsDue(jue.state.texts, JUE).length, 10);
});

// El 16 en la mañana: "quería repasar unos textos que me faltaron ayer, pero
// ya hoy parecen todos completos".
test('el viernes, día del examen, sigue saliendo lo que no repasó el jueves', () => {
  const m = montar({ texts: susOnce(), hoy: JUE });
  ['97', '98', '100', '102', '104', '109', '110', '114', '116'].forEach(id => m.markTextReview(id, true));
  const { textReviewsDue } = montar({ hoy: VIE });
  assert.deepEqual(ids(textReviewsDue(m.state.texts, VIE)), ['106', '112'], 'solo los dos que le faltaron');
});

test('después del viernes vuelve a mandar solo su fecha', () => {
  const SAB = '2026-10-17';
  const { textReviewsDue } = montar({ hoy: SAB });
  assert.deepEqual(ids(textReviewsDue(susOnce(), SAB)), ['106', '114', '116'], 'los ya vencidos por su fecha');
});

test('"Next review" dice el día del plan si llega antes que su fecha', () => {
  const { textoTocaEl } = montar({ hoy: MAR });
  const [, , , , , , t109, , , , t116, t85] = susOnce();
  assert.equal(textoTocaEl(t109, MAR), MIE, 'Unit 10: mañana');
  assert.equal(textoTocaEl(t116, MAR), MIE);
  assert.equal(textoTocaEl(t85, MAR), null, 'la Unit 8 no está en el repaso');
  assert.equal(textoTocaEl({ ...t109, mastered: false }, MAR), null, 'sin ✅ no está en el repaso');
});

test('My texts y el Dashboard usan el día del plan, no solo la fecha del repaso', () => {
  const textos = h.extraerFuncion('renderTexts');
  assert.match(textos, /const toca = textoTocaEl\(t, hoy\);/);
  assert.match(textos, /\$\{toca && toca <= hoy \? `/, 'los botones salen en los del plan');
  assert.match(textos, /Next review \$\{textReviewWhen\(toca, hoy\)\}/);
  assert.doesNotMatch(textos, /t\.review\.due <= hoy/);
  const tarjeta = h.extraerFuncion('renderTextReview');
  assert.match(tarjeta, /const due = textReviewsDue\(state\.texts, hoy\);/);
  assert.match(tarjeta, /textReviewWhen\(toca\(next\), hoy\)/);
});

// ── Los textos del speaking que tiene por delante (8 de noviembre) ─────────
// "No quiero uno nuevo, quiero los mismos que están ahí, todos los textos de
// las unidades que voy a ver": además de la 9 y la 10, las del Speaking Test
// Check (6-9).
const { unidadesDeTextoSegunFoco } = h.ejecutar(
  `${h.extraerFuncion('unidadesDeTextoSegunFoco')} return { unidadesDeTextoSegunFoco };`, {});

test('las unidades de texto siguen el foco, y siempre dejan la 9 y la 10', () => {
  assert.deepEqual(unidadesDeTextoSegunFoco({ keys: new Set(['a2_6', 'a2_9', 'a2_8', 'a2_7']) }), [6, 7, 8, 9, 10]);
  assert.deepEqual(unidadesDeTextoSegunFoco(null), [9, 10], 'sin foco, solo las que él se aprendió');
  assert.deepEqual(unidadesDeTextoSegunFoco({ keys: new Set(['b1_1']) }), [1, 9, 10]);
});

test('con el foco puesto, un texto de la Unit 6 sí entra al repaso', () => {
  const { textInReview } = h.ejecutar(`${h.extraerFuncion('textInReview')} return { textInReview };`,
    { _unidadesTextoEnRepaso: [6, 7, 8, 9, 10] });
  assert.ok(textInReview({ title: 'U6 · pág 61', mastered: true }));
  assert.ok(textInReview({ title: 'U9 · pág 97', mastered: true }));
  assert.ok(!textInReview({ title: 'U5 · pág 55', mastered: true }), 'la 5 no está en el foco');
});

test('arranca con la 9 y la 10 fijas, sin tocar el foco durante la carga', () => {
  // seedTextReviews corre en migrateState, antes de que exista COURSE_SYLLABUS.
  const fuente = h.fuente();
  const iVar = fuente.indexOf('let _unidadesTextoEnRepaso = [9, 10];');
  assert.ok(iVar > 0 && iVar < fuente.indexOf('let state = loadState();'), 'declarada antes del arranque');
  assert.doesNotMatch(h.extraerFuncion('textInReview'), /focoDelRepaso/, 'textInReview no lee el foco (corre en la carga)');
  assert.match(h.extraerFuncion('renderDashboard'), /fijarUnidadesDeTexto\(\);\n\s*if \(seedTextReviews\(state\.texts, todayLocal\(\)\)\) save\(\);\n\s*renderPlanHoy\(\);/);
});
