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

// ── El micrófono (29 de diciembre) ──────────────────────────────────────────

const IGUALES = fuente.match(/^const VOZ_IGUALES = .*$/m)[0];
const VOZ = ['falloNumeros', 'falloAbre', 'vozPlana', 'vozDice'].map(h.extraerFuncion).join('\n');
const { vozDice } = h.ejecutar(`${IGUALES} ${VOZ} return { vozDice };`, {});

test('entiende la palabra sin ser estricto, pero otra palabra no pasa', () => {
  for (const [dicho, palabra] of [['Lamp', 'lamp'], ['a lamp', 'lamp'], ['the lamp', 'a lamp'], ['lamp lamp', 'lamp'], ['meat', 'meet'], ['micro wave', 'microwave'],
    ['Wi-Fi', 'wifi'], ['stand up for', 'to stand up for'], ['fiance', 'fiancé'], ['do not worry', "Don't worry."], ['25', 'twenty-five'],
    ['take a photo', 'take a picture / photo'], ['take a picture', 'take a picture / photo'], ['given name', 'First / Given Name'], ['take off', 'take off (depart)'],
    ['how about pizza tonight my friend', 'How about ___?'], ["there's an elevator at the hotel", "There's a(n) ___ at ___."]]) {
    assert.equal(vozDice(dicho, palabra), true, `${dicho} → ${palabra}`);
  }
  for (const [dicho, palabra] of [['lamb', 'lamp'], ['', 'lamp'], ['lamps', 'lamp'], ['clamp', 'lamp'], ['do worry', "Don't worry."], ['pizza', 'How about ___?'],
    ['i saw an old lamp there', 'lamp'], ['take', 'take a picture / photo']]) {
    assert.equal(vozDice(dicho, palabra), false, `${dicho} ≠ ${palabra}`);
  }
});

test('todas las palabras del libro se pueden acertar', () => {
  const unidades = Object.values(JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'a2.json'), 'utf8')).units);
  const palabras = [...new Set(unidades.flatMap(u => u.batches.flatMap(b => b.vocab)).filter(x => x.type !== 'question').map(x => x.word))];
  assert.ok(palabras.length > 1500);
  assert.deepEqual(palabras.filter(p => !vozDice(p.replace(/[()]/g, '').split('/')[0], p)), []);
});

function microfono({ otras = [], hay = true, alReves = [0], sola = '0', mudo = false } = {}) {
  const reloj = { t: 1e6, cola: [] }, voz = { speaking: false, pending: false, cancel() {} }, almacen = h.almacenFalso(sola === null ? {} : { devlearn_fcmic: sola }), avisos = [];
  const V = [], fc = { mode: 'classic', idx: 0, alReves, vocab: [{ word: 'lamp', translation: 'lámpara' }], flipped: false }, dichas = [], calificadas = [];
  const el = { 'fc-oido': {}, 'fc-controls': {} };
  class R { constructor() { V.push(this); } start() {} stop() { this.parado = true; } abort() { this.abortado = true; } }
  const f = h.ejecutar(`let _oye = null; ${IGUALES} ${VOZ}
    ${['esAlReves', 'fcOcupada', 'falloVoz', 'falloCallar', 'fcSola', 'fcPonerSola', 'fcCallar', 'fcEsperar', 'fcOirla', 'fcDecir', 'fcPintarOido', 'fcControlesFrente', 'fcPintarFrente', 'flipCard'].map(h.extraerFuncion).join('\n')}
    return { fcDecir, flipCard, fcEsperar, fcOirla, fcPonerSola, oye: () => _oye };`, {
    fc, window: hay ? { SpeechRecognition: R, speechSynthesis: voz } : {}, document: { getElementById: id => el[id] || null },
    localStorage: almacen, navigator: {}, toast: x => avisos.push(x), Date: { now: () => reloj.t }, setTimeout: (fn, ms) => reloj.cola.push({ en: reloj.t + ms, fn }), tambienSeDice: () => otras,
    escapeHtml: x => String(x).replace(/</g, '&lt;'), Sound: { flip() {}, enabled: !mudo }, speak: w => dichas.push(w), rateFc: x => calificadas.push(x),
  });
  const oyo = (...formas) => { const v = V[V.length - 1]; if (formas.length) v.onresult({ results: [Object.assign(formas.map(transcript => ({ transcript })), { isFinal: true })] }); v.onend && v.onend(); };
  const pasar = ms => {
    const fin = reloj.t + ms;
    for (;;) {
      const x = reloj.cola.filter(y => y.en <= fin).sort((a, b) => a.en - b.en)[0];
      if (!x) break;
      reloj.cola.splice(reloj.cola.indexOf(x), 1); reloj.t = x.en; x.fn();
    }
    reloj.t = fin;
  };
  return { ...f, fc, V, el, oyo, dichas, calificadas, voz, almacen, avisos, pasar };
}

test('si la entiende, voltea sola y suena; la nota la pone él', () => {
  const m = microfono();
  m.fcDecir();
  assert.match(m.el['fc-oido'].innerHTML, /Listening/);
  m.oyo('lamb', 'lamp');
  assert.equal(m.fc.flipped, true, 'basta con que una de las formas sea la palabra');
  assert.match(m.el['fc-oido'].innerHTML, /I understood you[\s\S]*“lamp”/);
  assert.deepEqual(m.dichas, ['lamp']);
  assert.match(m.el['fc-controls'].innerHTML, /rateFc\(2\)/);
  assert.deepEqual(m.calificadas, []);
});

test('si no la entiende, dice qué oyó, no la voltea y no dice la respuesta', () => {
  const m = microfono();
  m.fcDecir(); m.oyo('<b>lamb');
  assert.equal(m.fc.flipped, false);
  assert.equal(m.el['fc-oido'].className, 'fc-oido mal');
  assert.match(m.el['fc-oido'].innerHTML, /I heard “&lt;b>lamb”/);
  assert.doesNotMatch(m.el['fc-oido'].innerHTML, /lamp/);
  assert.match(m.el['fc-controls'].innerHTML, /fcDecir\(\)[\s\S]*Try again/);
  assert.deepEqual(m.calificadas, []);
  m.fcDecir(); m.oyo();
  assert.match(m.el['fc-oido'].innerHTML, /didn't hear anything/);
});

test('otra palabra con la misma traducción también vale', () => {
  const m = microfono({ otras: ['light'] });
  m.fcDecir(); m.oyo('light');
  assert.equal(m.fc.flipped, true);
  assert.match(m.el['fc-oido'].innerHTML, /“light” — also correct/);
});

test('voltearla a mano apaga el micrófono, y lo que llegue tarde no la voltea otra vez', () => {
  const m = microfono();
  m.fcDecir();
  const v = m.V[0], tarde = v.onend;
  m.flipCard();
  assert.equal(v.abortado, true);
  assert.equal(m.oye(), null);
  tarde();
  assert.equal(m.fc.flipped, true);
  for (const f of ['closeFcStudy', 'renderFcStage', 'nextFc']) assert.match(h.extraerFuncion(f), /fcCallar\(\);/, f);
});

test('en las que salen en inglés también: le dice si la entendió, sin voltearla', () => {
  const m = microfono({ alReves: [], otras: ['light'] });
  m.fcDecir(); m.oyo('light');
  assert.match(m.el['fc-oido'].innerHTML, /I heard “light”[\s\S]*Tap 🔊 to hear it/, 'aquí la está leyendo: otra palabra no vale');
  m.fcDecir(); m.oyo('lamp');
  assert.equal(m.fc.flipped, false, 'le falta acordarse de qué significa');
  assert.match(m.el['fc-oido'].innerHTML, /I understood you/);
  assert.match(m.el['fc-controls'].innerHTML, /fcDecir\(\)[\s\S]*Say it again/);
  m.flipCard();
  assert.equal(m.el['fc-oido'].hidden, true);
  assert.equal(h.extraerFuncion('renderFcStage').match(/id="fc-oido"/g).length, 2, 'las dos caras de Classic');
});

test('una frase larga vale aunque oiga mal una palabra, pero no si se pierde el "not"', () => {
  assert.equal(vozDice('what are you going to do this weekends', 'What are you going to do this weekend?'), true);
  assert.equal(vozDice('what are they doing', 'What are you going to do this weekend?'), false);
  assert.equal(vozDice("i'm a huge fan of it", "I'm not a huge fan of it."), false);
});

test('sin reconocimiento de voz, o en Write, no hay micrófono', () => {
  const escribe = microfono(); escribe.fc.mode = 'writing';
  for (const m of [microfono({ hay: false }), escribe]) {
    m.fcDecir(); m.flipCard(); m.flipCard();
    assert.equal(m.V.length, 0);
    assert.doesNotMatch(m.el['fc-controls'].innerHTML, /fcDecir/);
  }
});

test('sola: se prende cuando la voz se calla, nunca encima', () => {
  const m = microfono({ alReves: [], sola: '1' });
  m.voz.speaking = true;
  m.fcEsperar(900); m.pasar(3000);
  assert.equal(m.V.length, 0, 'se oiría a sí misma y la daría por buena');
  m.voz.speaking = false; m.pasar(600);
  assert.equal(m.V.length, 1);
  assert.match(h.extraerFuncion('renderFcStage'), /speak\(v\.word, 0\.85\), 350\);\n  \}\n  fcEsperar\(/);
});

test('sola: no se prende si la apagó, si ya volteó, si pasó a otra o si nunca la usó', () => {
  for (const sola of ['0', null]) { const m = microfono({ sola }); m.fcEsperar(0); m.pasar(5000); assert.equal(m.V.length, 0); }
  const v = microfono({ sola: '1' }); v.fcEsperar(500); v.flipCard(); v.pasar(5000); assert.equal(v.V.length, 0);
  const o = microfono({ sola: '1' }); o.fcEsperar(500); o.fcPonerSola(false); o.pasar(5000); assert.equal(o.V.length, 0);
  assert.equal(o.almacen.getItem('devlearn_fcmic'), '0');
});

test('la primera vez que lo toca queda solo, y se le dice', () => {
  const m = microfono({ sola: null });
  m.fcDecir();
  assert.equal(m.almacen.getItem('devlearn_fcmic'), '1');
  assert.equal(m.avisos.length, 1);
  const no = microfono({ sola: '0' }); no.fcDecir();
  assert.equal(no.almacen.getItem('devlearn_fcmic'), '0', 'si lo apagó, tocarlo no lo prende para siempre');
});

test('sola: si no la entendió, la repite y oye otra vez, una sola vez', () => {
  const m = microfono({ alReves: [], sola: '1' });
  m.fcDecir(true); m.oyo('lamb'); m.pasar(3000);
  assert.deepEqual(m.dichas, ['lamp']);
  assert.equal(m.V.length, 2);
  assert.match(m.el['fc-oido'].innerHTML, /I heard “lamb”\. Listening again/);
  m.oyo('land'); m.pasar(5000);
  assert.equal(m.V.length, 2, 'después espera a que él toque');
  const r = microfono({ sola: '1' });
  r.fcDecir(true); r.oyo('lamb'); r.pasar(3000);
  assert.deepEqual(r.dichas, [], 'en las de español la palabra es la respuesta');
  assert.equal(r.V.length, 2);
});

test('sola: si él no habla no le reclama, y si el micrófono está bloqueado se apaga', () => {
  const m = microfono({ sola: '1' });
  m.fcDecir(true); m.oyo();
  assert.equal(m.el['fc-oido'].hidden, true);
  m.pasar(5000); assert.equal(m.V.length, 1);
  m.fcDecir(true); m.V[1].onerror({ error: 'not-allowed' }); m.oyo();
  assert.match(m.el['fc-oido'].innerHTML, /blocked/);
  assert.equal(m.almacen.getItem('devlearn_fcmic'), '0');
});

test('tocar 🔊 mientras oye apaga el micrófono y lo prende después de la palabra', () => {
  const m = microfono({ alReves: [], sola: '1' });
  m.fcDecir(true);
  m.fcOirla();
  assert.equal(m.V[0].abortado, true);
  assert.deepEqual(m.dichas, ['lamp']);
  m.pasar(2000); assert.equal(m.V.length, 2);
});
