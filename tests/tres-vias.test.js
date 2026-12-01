/**
 * unirTresVias, sola (1 de diciembre): con la base (cómo estaba la nube),
 * lo de aquí y lo de la nube. Ver también sync-merge.test.js, que la prueba
 * dentro de _mergeCloudState.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const { unirTresVias } = h.ejecutar(`${h.extraerFuncion('esObjetoPlano')} ${h.extraerFuncion('unirTresVias')} return { unirTresVias };`, {});

test('sin cambios, o solo allá: la nube', () => {
  assert.deepEqual(unirTresVias({ a: 1 }, { a: 1 }, { a: 1 }), { a: 1 });
  assert.deepEqual(unirTresVias({ a: 1 }, { a: 1 }, { a: 2 }), { a: 2 });
  assert.equal(unirTresVias('dark', 'dark', 'light'), 'light');
});

test('solo aquí: lo de aquí', () => {
  assert.deepEqual(unirTresVias({ a: 1 }, { a: 5 }, { a: 1 }), { a: 5 });
  assert.equal(unirTresVias(false, true, false), true, 'una bandera de migración que solo marcó este aparato');
  assert.deepEqual(unirTresVias(undefined, { nuevo: 1 }, null), { nuevo: 1 }, 'algo que la nube no tenía');
});

test('los dos cambiaron: objetos clave por clave, un solo nivel', () => {
  const base = { x: { due: 1 }, y: { due: 1 } };
  const aqui = { x: { due: 5 }, y: { due: 1 }, z: { due: 9 } };
  const nube = { x: { due: 1 }, y: { due: 7 } };
  assert.deepEqual(unirTresVias(base, aqui, nube), { x: { due: 5 }, y: { due: 7 }, z: { due: 9 } });
  // La misma clave en los dos: la de la nube entera (no mezcla campos de dos repasos).
  assert.deepEqual(unirTresVias({ x: { due: 1, reps: 1 } }, { x: { due: 5, reps: 1 } }, { x: { due: 1, reps: 4 } }),
    { x: { due: 1, reps: 4 } });
});

test('lo que la nube quitó y aquí nadie tocó, se va; lo que aquí se quitó y allá no cambió, también', () => {
  assert.deepEqual(unirTresVias({ a: 1, b: 2 }, { a: 1, b: 2, c: 3 }, { a: 1 }), { a: 1, c: 3 });
  assert.deepEqual(unirTresVias({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2, d: 4 }), { a: 1, d: 4 });
});

test('listas y valores sueltos que cambiaron en los dos: la nube', () => {
  assert.deepEqual(unirTresVias([1], [1, 2], [1, 3]), [1, 3]);
  assert.equal(unirTresVias(1, 2, 3), 3);
});
