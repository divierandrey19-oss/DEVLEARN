/**
 * Decirla en inglés: tarjetas al revés en el repaso (27 de diciembre).
 *
 * El repaso mostraba siempre el inglés y él reconocía la palabra; en el
 * speaking le toca sacarla de la cabeza. Una de cada cuatro sale al revés: ve
 * el español, la dice y voltea. Que no le salga no quiere decir que la olvidó:
 * Again no puede devolver a cero una palabra que reconoce bien.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const buena = (extra = {}) => ({ state: 'mature', interval: 30, receptiveScore: 2, productiveScore: 0, productiveAttempts: 0, lapses: 0, ...extra });
const { sirveAlReves, escogerAlReves } = h.ejecutar(`${h.extraerFuncion('sirveAlReves')} ${h.extraerFuncion('escogerAlReves')} return { sirveAlReves, escogerAlReves };`, {});
const v = { word: 'stand up for', translation: 'defender a' };

test('solo palabras que ya reconoce bien', () => {
  assert.equal(sirveAlReves(v, buena()), true);
  assert.equal(sirveAlReves(v, buena({ interval: 7 })), true);
  for (const x of [{ state: 'new' }, { state: 'learning' }, { interval: 6 }, { receptiveScore: 1 }, { lapses: 3 }]) {
    assert.equal(sirveAlReves(v, buena(x)), false, JSON.stringify(x));
  }
  assert.equal(sirveAlReves(v, null), false);
});

test('ni preguntas del speaking, ni frases largas, ni las que se escriben igual', () => {
  assert.equal(sirveAlReves({ ...v, type: 'question' }, buena()), false);
  assert.equal(sirveAlReves({ ...v, word: 'one two three four five six seven' }, buena()), false);
  assert.equal(sirveAlReves({ word: 'Hotel', translation: 'hotel' }, buena()), false);
  assert.equal(sirveAlReves({ word: 'x', translation: '' }, buena()), false);
});

test('5 de 20, y primero las que nunca ha dicho', () => {
  const cola = Array.from({ length: 20 }, (_, i) => i), vocab = cola.map(i => ({ word: 'w' + i, translation: 'p' + i }));
  const r = escogerAlReves(cola, vocab, i => buena({ productiveScore: i < 14 ? 2 : i < 17 ? 0 : 1 }));
  assert.equal(r.length, 5);
  assert.deepEqual(r.slice(0, 3).sort(), [14, 15, 16]);
  assert.deepEqual(escogerAlReves(cola, vocab, () => buena({ state: 'new' })), []);
  assert.deepEqual(escogerAlReves([0, 1, 2], vocab, () => buena()), [], 'en una ronda de 3 no cabe ninguna');
});

// ── Calificar, con el motor de repaso de verdad ─────────────────────────────

function ronda(card) {
  const iniSRS = fuente.indexOf('const SRS = {'), finSRS = fuente.indexOf('\n};\n', iniSRS) + 4;
  const u = { fcProgress: { [v.word]: { ...buena(), attempts: 4, easeFactor: 2.5, history: [], dueDate: '2026-12-20', receptiveAttempts: 4, ...card } } };
  const fc = { mode: 'classic', idx: 0, alReves: [0], vocab: [v], queue: [0, 1, 2, 3, 4], sessionCorrect: 0 };
  const f = h.ejecutar(`let correctStreak = 0; ${fuente.slice(iniSRS, finSRS)}
    ${['dateLocal', 'calificarAlReves'].map(h.extraerFuncion).join('\n')} return { calificarAlReves };`, {
    fc, state: { stats: { fcMastered: 0 } }, todayLocal: () => '2026-12-27', Sound: { correct() {}, wrong() {} },
    showFeedback() {}, save() {}, pasarFc() {},
  });
  return { fc, c: u.fcProgress[v.word], calificar: (r, veces = 1) => f.calificarAlReves(u, v, r, veces) };
}

test('Again no la vuelve olvidada: vuelve en la ronda y en 3 días, con lo que ya sabía', () => {
  const m = ronda();
  m.calificar(0);
  assert.equal(m.c.lapses, 0);
  assert.notEqual(m.c.state, 'learning');
  assert.ok(m.c.interval >= 30);
  assert.equal(m.c.dueDate, '2026-12-30');
  assert.equal(m.c.history.length, 1, 'cuenta para las 100 de hoy');
  assert.deepEqual(m.fc.queue, [0, 1, 2, 0, 3, 4]);
});

test('repetirla en la misma ronda no la programa otra vez, y a la tercera descansa', () => {
  const m = ronda();
  m.calificar(0);
  const antes = [m.c.interval, m.c.dueDate, m.c.history.length];
  m.calificar(2, 2);
  assert.deepEqual([m.c.interval, m.c.dueDate, m.c.history.length], antes);
  assert.equal(m.c.productiveScore, 1);
  const largo = m.fc.queue.length;
  m.calificar(0, 3);
  assert.equal(m.fc.queue.length, largo);
});

test('Hard va al final y vuelve pronto; Good se aleja como siempre y suma al decirla', () => {
  const d = ronda(); d.calificar(1);
  assert.equal(d.fc.queue[d.fc.queue.length - 1], 0);
  assert.equal(d.c.dueDate, '2026-12-30');
  const b = ronda(); b.calificar(2);
  assert.equal(b.c.interval, 75);
  assert.equal(b.c.productiveScore, 1);
  assert.equal(b.c.receptiveScore, 2);
  assert.equal(b.fc.sessionCorrect, 1);
});

// ── En pantalla ─────────────────────────────────────────────────────────────

test('si dijo la otra palabra con la misma traducción, la tarjeta se lo dice', () => {
  const lista = [{ word: 'speak', translation: 'hablar' }, { word: 'talk', translation: 'Hablar.' }, { word: 'to speak', translation: 'hablar' }, { word: 'eat', translation: 'comer' }];
  const f = h.ejecutar(`${h.extraerFuncion('vocabKey')} ${h.extraerFuncion('tambienSeDice')} return tambienSeDice;`, { state: { units: { a: {} } }, getUnitVocab: () => lista });
  assert.deepEqual(f(lista[0]), ['talk']);
  assert.deepEqual(f(lista[3]), []);
});

test('el frente va en español y sin audio: la palabra suena al voltear', () => {
  const dibujo = h.extraerFuncion('renderFcStage');
  const frente = dibujo.slice(dibujo.indexOf('Say it in English') - 400, dibujo.indexOf('<div class="fc-face back">'));
  assert.doesNotMatch(frente, /v\.word|speak\(|v\.phonetic/);
  assert.match(dibujo, /!isQuizEsToEn && !esAlReves\(\)\) \{/);
  assert.match(h.extraerFuncion('flipCard'), /if \(fc\.flipped && esAlReves\(\) && Sound\.enabled !== false\) speak\(/);
});

test('solo en Classic, y "Continue" trae las mismas', () => {
  const con = fc => h.ejecutar(`${h.extraerFuncion('esAlReves')} return esAlReves();`, { fc });
  assert.equal(con({ mode: 'classic', idx: 3, alReves: [3] }), true);
  assert.equal(con({ mode: 'writing', idx: 3, alReves: [3] }), false);
  assert.equal(con({ mode: 'classic', idx: 2 }), false);
  const inicio = h.extraerFuncion('startFcSession');
  assert.match(inicio, /fc\.alReves {6}= saved\.alReves \|\| \[\];/);
  assert.match(inicio, /fc\.studySession\.alReves = fc\.alReves;\n\s*StudySession\.save\(fc\.studySession\);/);
  assert.match(h.extraerFuncion('rateFc'), /if \(esAlReves\(\)\) \{ calificarAlReves\(u, v, rating, appearances\); return; \}/);
});

test('en el repaso diario, cada tarjeta mira el progreso de su unidad', () => {
  const f = fc => h.ejecutar(`${h.extraerFuncion('unidadDeTarjeta')} return unidadDeTarjeta(1);`, { fc, current: { lid: 'a2', uid: 9 }, getUnit: (l, u) => `${l}_${u}` });
  assert.equal(f({ isDailyReview: true, sessionUnits: [{ lid: 'a2', uid: 1 }, { lid: 'b1', uid: 1 }] }), 'b1_1');
  assert.equal(f({ isDailyReview: false, unitLid: 'a2', unitUid: 3, sessionUnits: [{}, { lid: 'b1', uid: 1 }] }), 'a2_3');
});

test('después de "Learn new words", el repaso diario no se queda en 5 tarjetas', () => {
  assert.match(h.extraerFuncion('openDailyReview'), /\n  fc\.newOnly = false;\n  fc\.hasDue  = false;\n/);
});
