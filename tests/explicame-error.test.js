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

const FUN = ['ponerExplica', 'quitarExplica', 'explicaTarjeta', 'explicaPrompt', 'comparaRespuesta', 'mostrarError', 'explicaMarca', 'explicaGlobos', 'explicaSiguiente', 'explicaCerrar', 'mariSVG', 'explicaPractica', 'explicaLimpia', 'explicaBien', 'explicarError', 'explicaNueva', 'explicarOtra', 'explicaRevisar', 'pintarExplica', 'smartCheck', 'escapeHtml'];
const practicaTxt = h.fuente().match(/const EXPLICA_PRACTICA = `[\s\S]*?`;/)[0];
const BUENA = { tambien_sirve: false, mensajes: ['Escribiste ~~work~~.', 'Con she: verbo + **s**.'], regla: 'she + verbo con -s', ejemplo: { en: 'He play**s**.', es: 'Él juega.' }, practica: { frase: 'My brother ___ (work) here.', respuesta: 'works', pista: 'Es él.' } };

function montar({ respuestas = [BUENA], clave = 'k', modo = 'claude', deUna = true } = {}) {
  const pedidos = [], sonidos = [], doc = {}, cola = [];
  const nodo = () => ({ className: '', innerHTML: '', classList: { add() {} }, remove() { this.fuera = true; } });
  const card = {
    cajas: [], querySelector: s => (s === '.exercise-q' ? { textContent: ' She ___ (work). ' } : null),
    querySelectorAll() { return this.cajas.filter(c => !c.fuera); }, closest: () => null,
  };
  const fb = { closest: () => card, insertAdjacentElement(_, c) { card.cajas.push(c); doc[c.id] = c; } };
  const f = h.ejecutar(`const _explica = {}; let _explicaN = 0; ${practicaTxt} ${FUN.map(h.extraerFuncion).join('\n')}
    return { ${FUN.join(', ')}, _explica };`, {
    document: { getElementById: id => doc[id] || null, createElement: nodo },
    window: { matchMedia: () => ({ matches: deUna }) }, setTimeout: f => { cola.push(f); return 1; }, clearTimeout() {},
    Sound: { correct() { sonidos.push('bien'); }, wrong() { sonidos.push('mal'); } },
    AIService: { mode: modo, getKey: () => clave, _parseClaudeJSON: x => { try { return JSON.parse(x); } catch (e) { return null; } },
      async _callClaude(o) { pedidos.push(o.messages[0].content); const r = respuestas.shift(); if (!r) throw new Error('NETWORK'); return typeof r === 'string' ? r : JSON.stringify(r); } },
  });
  const escribir = (id, value) => { doc[id + '-in'] = { value, focus() {}, select() {} }; f.explicaRevisar(id); };
  return { ...f, fb, card, doc, pedidos, sonidos, escribir, cola };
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
  assert.match(t, /Escribiste <b class="m">work<\/b>/);
  assert.match(t, /data-t="He plays\."/, 'lo que se oye va sin las marcas');
  assert.match(t, /My brother ___ \(work\) here/);
});

test('"otra forma" manda la explicación anterior para no repetirla', async () => {
  const m = montar({ respuestas: [BUENA, BUENA] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  await m.explicarError('explica-1', true);
  assert.ok(!m.pedidos[0].includes('still does not understand'));
  assert.ok(m.pedidos[1].includes('still does not understand: "Escribiste ~~work~~. Con she: verbo + **s**."'));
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
  assert.deepEqual([...m.explicaLimpia({ ...BUENA, practica: null }).mensajes], BUENA.mensajes);
  for (const d of [{ mensajes: [' '] }, { mensajes: 'x' }, {}, null]) assert.equal(m.explicaLimpia(d), null);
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
  const m = montar({ respuestas: [{ ...BUENA, mensajes: ['<img src=x onerror=1> **<i>a</i>**'], ejemplo: { en: '"><script>', es: '<u>' } }] });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  assert.doesNotMatch(m.doc['explica-1'].innerHTML, /<img|<i>a|<script|<u>/);
});

test('los mensajes llegan uno por uno, y la práctica cuando ya los leyó; tocar los muestra todos', async () => {
  const m = montar({ deUna: false });
  m.ponerExplica(m.fb, 'work', 'works');
  await m.explicarError('explica-1');
  const t = () => m.doc['explica-1'].innerHTML;
  assert.match(t(), /Escribiste/);
  assert.doesNotMatch(t(), /Con she|Now you try|I get it/);
  m.cola.shift()();
  assert.match(t(), /Con she/);
  assert.doesNotMatch(t(), /Now you try/);
  m.explicaSiguiente('explica-1', true);
  assert.match(t(), /Él juega[\s\S]*Now you try[\s\S]*I get it/);
});

test('su error sale tachado junto a la respuesta; en una frase, solo lo que cambia', () => {
  const m = montar(), c = m.comparaRespuesta;
  assert.equal(c('work', 'works'), '<div class="cmp"><div><s>work</s></div><div><b>works</b></div></div>');
  assert.equal(c('she work in a bank', 'She works in a bank.'),
    '<div class="cmp larga"><div>she <s>work</s> in a bank</div><div>She <b>works</b> in a bank.</div></div>');
  assert.match(c('It takes year to trust', 'It takes a year to trust'), /<div>It takes year to trust<\/div><div>It takes <b>a<\/b> year/);
  assert.match(c('dont like', "don't like"), /<s>dont<\/s> like[\s\S]*<b>don&#39;t<\/b> like/);
});

test('si hay varias respuestas, compara con la más parecida; vacía o con HTML no rompe nada', () => {
  const c = montar().comparaRespuesta;
  assert.match(c('to trust one', 'It takes time / to trust someone'), /to trust <b>someone<\/b>[\s\S]*Also: It takes time/);
  assert.equal(c('', 'works'), '<div class="cmp"><div><b>works</b></div></div>');
  assert.doesNotMatch(c('<img src=x>', 'a < b'), /<img/);
});

test('"-ing" marcado no se parte en dos renglones', () => {
  assert.equal(montar().explicaMarca('Va con **-ing**, no ~~cook~~'), 'Va con <b class="v">\u2011ing</b>, no <b class="m">cook</b>');
});

test('está en todos los ejercicios que se escriben o se escogen, y en la gramática', () => {
  for (const f of ['checkOpen', '_checkOpenLocal', 'exerciseWrong', 'checkSentenceBuilder', 'checkMC']) {
    assert.match(h.extraerFuncion(f), /ponerExplica\(fb,/, f);
    assert.match(h.extraerFuncion(f), /mostrarError\(fb,/, f);
  }
  assert.equal(h.extraerFuncion('checkGrammarDrill').match(/ponerExplica\(fb, userText, answer\)/g).length, 3);
});
