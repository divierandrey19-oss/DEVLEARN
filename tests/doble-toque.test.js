/**
 * El doble toque en las flashcards (23 de diciembre).
 *
 * "A veces por error le hundo 2 veces así rápido, y por eso quedan 119 en vez de
 * 120." El segundo toque calificaba otra vez la misma tarjeta y avanzaba dos: la
 * siguiente se perdía sin verla.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

function montar(mode = 'classic') {
  const reloj = { t: 100000, cola: [] };
  const pasa = ms => {
    const fin = reloj.t + ms;
    for (;;) {
      const i = reloj.cola.reduce((m, x, k) => (x.en <= fin && (m < 0 || x.en < reloj.cola[m].en) ? k : m), -1);
      if (i < 0) break;
      const [x] = reloj.cola.splice(i, 1);
      reloj.t = x.en; x.fn();
    }
    reloj.t = fin;
  };
  const vocab = ['a', 'b', 'c', 'd'].map(word => ({ word }));
  const fc = { idx: 0, mode, vocab, queue: [0, 1, 2, 3], unitLid: 'a2', unitUid: 1, sessionSeen: 0, isDailyReview: false };
  const notas = [], vistas = ['a'];
  const input = { value: 'a', dataset: {}, style: {}, focus() {}, select() {} };
  const f = h.ejecutar(`
    let correctStreak = 0, _oye = null;
    ${['esAlReves', 'falloVoz', 'falloCallar', 'fcSola', 'fcCallar', 'fcControlesFrente', 'fcPintarOido', 'fcOcupada', 'pasarFc', 'saltarFc', 'nextFc', 'flipCard', 'rateFc', 'checkWriting', 'checkListening', 'checkQuizAnswer'].map(h.extraerFuncion).join('\n')}
    return { saltarFc, flipCard, rateFc, checkWriting, checkListening, checkQuizAnswer };`, {
    fc, Date: { now: () => reloj.t }, setTimeout: (fn, ms) => reloj.cola.push({ en: reloj.t + ms, fn }),
    current: {}, state: { stats: { fcMastered: 0 } }, getUnit: () => ({ fcProgress: {} }),
    SRS: { initCard: () => ({ state: 'review' }), rate: (_, w, r) => { notas.push([w, r]); return { state: 'review' }; }, rateModality() {}, readCard: () => ({}), modeType: () => 'receptive' },
    Sound: { correct() {}, wrong() {}, flip() {} }, showFeedback() {}, save() {}, addWeakArea() {}, toast() {},
    fcDeckVocab: () => vocab, smartCheck: () => true, pickRandom: () => '', EncouragementMessages: {},
    document: { getElementById: id => (/^fc-(write|listen)/.test(id) ? input : null) },
    showFcResult() { vistas.push('FIN'); }, renderFcStage() { vistas.push(vocab[fc.idx].word); }, updateFcProgress() {},
    StudySession: { advance() {} }, QuizSession: { recordResult() {} },
  });
  return { ...f, fc, notas, vistas, pasa };
}

test('dos toques rápidos en ✓: una sola calificación y sale la siguiente, no la de después', () => {
  const m = montar();
  m.flipCard(); m.pasa(1000);
  m.rateFc(2); m.pasa(150); m.rateFc(2); m.pasa(2000);
  assert.deepEqual(m.notas, [['a', 2]]);
  assert.deepEqual(m.vistas, ['a', 'b'], 'la b no se pierde');
});

test('con doble toque en todas, se ven y se califican las 4', () => {
  const m = montar();
  for (let i = 0; i < 4; i++) { m.flipCard(); m.pasa(500); m.rateFc(2); m.pasa(100); m.rateFc(2); m.pasa(1500); }
  assert.deepEqual(m.notas.map(x => x[0]), ['a', 'b', 'c', 'd']);
  assert.deepEqual(m.vistas, ['a', 'b', 'c', 'd', 'FIN']);
});

test('doble toque en Again: la tarjeta se repite una vez, no dos', () => {
  const m = montar();
  m.pasa(1000); m.rateFc(0); m.pasa(100); m.rateFc(0); m.pasa(1000);
  assert.deepEqual(m.fc.queue, [1, 2, 0, 3]);
});

test('el segundo toque que cae en el Skip de la tarjeta nueva no la salta; uno a propósito, sí', () => {
  const m = montar();
  m.pasa(1000); m.rateFc(2); m.pasa(100); m.saltarFc();
  m.pasa(750); m.saltarFc();
  assert.deepEqual(m.vistas, ['a', 'b']);
  m.pasa(600); m.saltarFc();
  assert.deepEqual(m.vistas, ['a', 'b', 'c']);
});

test('doble toque al voltear no califica; ni voltea la tarjeta que ya se va', () => {
  const m = montar();
  m.flipCard(); m.pasa(120); m.rateFc(1);
  assert.deepEqual(m.notas, []);
  m.pasa(400); m.rateFc(2); m.flipCard();
  assert.equal(m.fc.flipped, true);
  assert.equal(m.notas.length, 1);
});

test('Write, Listen y Quiz: responder dos veces avanza una sola', () => {
  const opcion = { parentElement: { querySelectorAll: () => [] }, classList: { add() {} } };
  [['writing', m => m.checkWriting()], ['listening', m => m.checkListening()], ['quiz', m => m.checkQuizAnswer(opcion, 'x', 'x')]].forEach(([modo, responder]) => {
    const m = montar(modo);
    responder(m); m.pasa(200); responder(m); m.pasa(300); m.saltarFc(); m.pasa(3000);
    assert.deepEqual(m.vistas, ['a', 'b'], modo);
    assert.equal(m.fc.sessionCorrect || 0, modo === 'quiz' ? 1 : 0);
  });
});

test('el seguro vence solo: un error no deja los botones muertos', () => {
  const m = montar();
  m.fc.pasando = 100000; m.pasa(5000);
  m.rateFc(2);
  assert.equal(m.notas.length, 1);
});

test('ningún botón ni espera llama a nextFc por fuera del seguro', () => {
  const f = h.fuente();
  assert.doesNotMatch(f, /onclick="nextFc\(\)"/);
  assert.equal(f.split('setTimeout(() => nextFc()').length - 1, 1, 'solo pasarFc');
});
