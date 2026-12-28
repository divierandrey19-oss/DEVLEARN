/**
 * "Explain it to me": el botón debajo de un error (28 de diciembre).
 *
 * Al fallar, la app decía la respuesta y una frase corta. Ahora puede pedir la
 * explicación de SU error y una frase parecida para probar si entendió. Lo que
 * se cuida: que la explicación hable de lo que él escribió, que la práctica se
 * pueda calificar y no dé por buena una respuesta mala, y que no gaste su clave
 * sin que él lo pida.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const FUN = ['ponerExplica', 'quitarExplica', 'explicaTarjeta', 'explicaPrompt', 'explicaPractica', 'explicaLimpia', 'explicaBien', 'explicarError', 'explicaNueva', 'explicarOtra', 'explicaRevisar', 'pintarExplica', 'smartCheck', 'escapeHtml'];
const practicaTxt = h.fuente().match(/const EXPLICA_PRACTICA = `[\s\S]*?`;/)[0];
const BUENA = { tambien_sirve: false, porque: 'Escribiste "she work".', regla: 'she + verbo con -s', ejemplos: [{ en: 'He plays.', es: 'Él juega.' }], practica: { frase: 'My brother ___ (work) here.', respuesta: 'works', pista: 'Es él.' } };

function montar({ respuestas = [BUENA], clave = 'k', modo = 'claude' } = {}) {
  const pedidos = [], sonidos = [], doc = {};
  const nodo = () => ({ className: '', innerHTML: '', classList: { add() {} }, remove() { this.fuera = true; } });
  const card = {
    cajas: [], querySelector: s => (s === '.exercise-q' ? { textContent: ' She ___ (work). ' } : null),
    querySelectorAll() { return this.cajas.filter(c => !c.fuera); }, closest: () => null,
  };
  const fb = { closest: () => card, insertAdjacentElement(_, c) { card.cajas.push(c); doc[c.id] = c; } };
  const f = h.ejecutar(`const _explica = {}; let _explicaN = 0; ${practicaTxt} ${FUN.map(h.extraerFuncion).join('\n')}
    return { ${FUN.join(', ')}, _explica };`, {
    document: { getElementById: id => doc[id] || null, createElement: nodo },
    Sound: { correct() { sonidos.push('bien'); }, wrong() { sonidos.push('mal'); } },
    AIService: { mode: modo, getKey: () => clave, _parseClaudeJSON: x => { try { return JSON.parse(x); } catch (e) { return null; } },
      async _callClaude(o) { pedidos.push(o.messages[0].content); const r = respuestas.shift(); if (!r) throw new Error('NETWORK'); return typeof r === 'string' ? r : JSON.stringify(r); } },
  });
  const escribir = (id, value) => { doc[id + '-in'] = { value, focus() {}, select() {} }; f.explicaRevisar(id); };
  return { ...f, fb, card, doc, pedidos, sonidos, escribir };
}

test('sale un botón, no gasta nada hasta que él lo toca, y no se repite', () => {
  const m = montar();
  m.ponerExplica(m.fb, 'work', 'works');
  m.ponerExplica(m.fb, 'working', 'works');
  assert.equal(m.card.querySelectorAll().length, 1);
  assert.equal(m.pedidos.length, 0);
  assert.equal(Object.values(m._explica).length, 1);
  assert.equal(Object.values(m._explica)[0].suya, 'working');
});

test('sin clave de Claude no aparece un botón que no puede funcionar', () => {
  for (const o of [{ clave: null }, { modo: 'local' }]) {
    const m = montar(o);
    m.ponerExplica(m.fb, 'work', 'works');
    assert.equal(m.card.cajas.length, 0);
  }
});

test('la explicación es de lo que él escribió, y en español', async () => {
  const m = montar();
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  for (const x of ['The student answered: "work"', 'Correct answer: "works"', 'She ___ (work).', 'simple Spanish']) assert.ok(m.pedidos[0].includes(x), x);
  const t = m.doc['explica-1'].innerHTML;
  assert.match(t, /Escribiste &quot;she work&quot;/);
  assert.match(t, /My brother ___ \(work\) here/);
});

test('"otra forma" manda la explicación anterior para no repetirla', async () => {
  const m = montar({ respuestas: [BUENA, BUENA] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  await m.explicarError('explica-1', true);
  assert.ok(!m.pedidos[0].includes('still does not understand'));
  assert.ok(m.pedidos[1].includes('still does not understand: "Escribiste "she work"."'));
});

test('la práctica solo da por buena la respuesta, no una frase que la contenga', () => {
  const m = montar();
  const bien = (t, r = 'go', f = 'They ___ (go) home.') => m.explicaBien(t, r, f);
  assert.ok(bien('go'));
  assert.ok(bien(' Go. '));
  assert.ok(bien('They go home'));
  assert.ok(!bien("don't go"), 'dice lo contrario');
  assert.ok(!bien('goes'));
  assert.ok(!bien('We go home'));
  assert.ok(bien('does not like', "doesn't like / does not like", 'She ___ (not / like) fish.'));
});

test('primer fallo: una pista; segundo: la respuesta; y si acierta, lo dice', async () => {
  const m = montar();
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  m.escribir('explica-1', 'work');
  assert.match(m.doc['explica-1'].innerHTML, /Not yet\. 💡 Es él/);
  assert.doesNotMatch(m.doc['explica-1'].innerHTML, /The answer is/);
  m.escribir('explica-1', 'working');
  assert.match(m.doc['explica-1'].innerHTML, /The answer is <strong>works/);
  assert.deepEqual(m.sonidos, ['mal', 'mal']);
});

test('"Another one" pide otra frase distinta y empieza de cero', async () => {
  const m = montar({ respuestas: [BUENA, { practica: { frase: 'Ana ___ (cook) well.', respuesta: 'cooks', pista: '' } }] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  m.escribir('explica-1', 'works');
  assert.match(m.doc['explica-1'].innerHTML, /that's it!/);
  await m.explicarOtra('explica-1');
  assert.ok(m.pedidos[1].includes('"My brother ___ (work) here."'));
  assert.match(m.doc['explica-1'].innerHTML, /Ana ___/);
  assert.doesNotMatch(m.doc['explica-1'].innerHTML, /that's it!/);
});

test('una práctica que no se puede calificar no se muestra, y la explicación sí', () => {
  const m = montar();
  for (const p of [{ frase: 'No gap.', respuesta: 'x' }, { frase: '___ and ___', respuesta: 'x' }, { frase: 'A ___ .', respuesta: '' }, null]) assert.equal(m.explicaPractica(p), null);
  assert.equal(m.explicaLimpia({ ...BUENA, practica: null }).porque, BUENA.porque);
  assert.equal(m.explicaLimpia({ porque: ' ' }), null);
});

test('si la IA falla, lo dice y se puede volver a pedir', async () => {
  const m = montar({ respuestas: [null, BUENA] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  assert.match(m.doc['explica-1'].innerHTML, /could not be explained right now[\s\S]*Try again/);
  await m.explicarError('explica-1');
  assert.match(m.doc['explica-1'].innerHTML, /Now you try/);
});

test('lo que llega de la IA no se vuelve HTML', async () => {
  const m = montar({ respuestas: [{ ...BUENA, porque: '<img src=x onerror=1>', regla: '<b>x</b>' }] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  assert.doesNotMatch(m.doc['explica-1'].innerHTML, /<img|<b>/);
});

test('está en todos los ejercicios que se escriben o se escogen, y en la gramática', () => {
  for (const f of ['checkOpen', '_checkOpenLocal', 'exerciseWrong', 'checkSentenceBuilder', 'checkMC']) assert.match(h.extraerFuncion(f), /ponerExplica\(fb,/, f);
  assert.equal(h.extraerFuncion('checkGrammarDrill').match(/ponerExplica\(fb, userText, answer\)/g).length, 3);
});
