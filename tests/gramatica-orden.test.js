/**
 * Gramática: arriba queda donde va (1 de diciembre).
 *
 * "Se supone que las hojas que ya están hechas bajan, pero cuando practico
 * grammar me aparecen todas las que están resueltas al inicio." La página
 * terminada se contaba solo con lo respondido HOY, de cuando las respuestas se
 * borraban cada noche; ya no se borran, así que lo terminado ayer se quedaba
 * arriba. Ahora cuenta lo respondido cualquier día, como los ejercicios, y
 * dentro de cada página las reglas resueltas van después de las pendientes.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const regla = (title, n = 2) => ({ title, drillSentences: Array.from({ length: n }, (_, i) => ({ type: 'fill_blank', prompt: `p${i}`, answer: 'x' })) });

function montar(unit) {
  const el = { innerHTML: '' };
  const f = h.ejecutar(`
    ${h.extraerFuncion('renderGrammarItems')}
    ${h.extraerFuncion('renderGrammar')}
    return { renderGrammar, renderGrammarItems };`, {
    document: { getElementById: id => (id === 'grammar-content' ? el : null) },
    current: { lid: 'a2', uid: 6 }, getUnit: () => unit, state: { lang: 'en' },
    todayLocal: () => '2026-12-01', escapeHtml: x => String(x), escapeStr: x => String(x),
    grammarToolbar: () => '', emptyState: () => 'vacío',
    batchSectionHeader: b => `<h2 class="pagina">${b.id}</h2>`,
  });
  return { ...f, el };
}
const orden = (html, re) => [...html.matchAll(re)].map(m => m[1]);

test('una página terminada ayer baja; la que tiene pendientes queda arriba', () => {
  const unit = {
    batches: [{ id: 'p70', grammar: [regla('need to')] }, { id: 'p71', grammar: [regla("Let's")] }],
    // La p. 71 (realIdx 1) la terminó AYER: sus dos ejercicios respondidos.
    drillState: { 'b1_0-0': { date: '2026-11-30' }, 'b1_0-1': { date: '2026-11-30' } },
  };
  const m = montar(unit);
  m.renderGrammar(null, unit);
  assert.deepEqual(orden(m.el.innerHTML, /<h2 class="pagina">(\w+)<\/h2>/g), ['p70', 'p71'],
    'la terminada (p71, la más nueva) va al final aunque sea de ayer');
});

test('dentro de la página, la regla resuelta va después de la pendiente, con sus claves', () => {
  const unit = {
    batches: [{ id: 'p71', grammar: [regla("Let's + base verb"), regla("That's + adjective")] }, { id: 'p70', grammar: [regla('need to')] }],
    drillState: { 'b0_0-0': { date: '2026-11-30' }, 'b0_0-1': { date: '2026-12-01' } },
  };
  const m = montar(unit);
  const html = m.renderGrammarItems(unit.batches[0].grammar, 'b0_');
  assert.deepEqual(orden(html, /<div class="grammar-title">([^<]+)<\/div>/g), ["That's + adjective", "Let's + base verb"]);
  // Cada tarjeta sigue con su índice original: las respuestas guardadas no se cruzan.
  assert.ok(html.indexOf('id="gd-b0_1-0"') < html.indexOf('id="gd-b0_0-0"'), 'la pendiente (gi 1) primero, con su clave');
  assert.match(html, /id="gd-b0_0-0"[\s\S]*?disabled/, 'la resuelta sigue marcada como resuelta');
});

test('a medias o sin práctica, la regla se queda en su lugar', () => {
  // C no tiene práctica (solo la regla) y va primero; A va a medias.
  const unit = { batches: [{ grammar: [{ title: 'C' }, regla('A'), regla('B')] }], drillState: { '1-0': { date: '2026-12-01' } } };
  const m = montar(unit);
  const html = m.renderGrammarItems(unit.batches[0].grammar, '');
  assert.deepEqual(orden(html, /<div class="grammar-title">([^<]+)<\/div>/g), ['C', 'A', 'B'], 'ninguna baja');
});
