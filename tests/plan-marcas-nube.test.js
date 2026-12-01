/**
 * Las marcas a mano del plan de hoy no se pierden al juntar con la nube
 * (1 de diciembre).
 *
 * Chuleó 🎧 Listening en el celular (1 / 3) y un minuto después ya no estaba
 * (0 / 3). La nube traía una copia sin esa marca (la del computador, abierto
 * desde antes) y _mergeCloudState copiaba planHoy encima entero. Ahora cada
 * marca guarda la hora en que se tocó (planHoy.at) y, del mismo día, gana la
 * más reciente de cada lado; de otro día, gana el día más nuevo.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const { unirPlanHoy } = h.ejecutar(`${h.extraerFuncion('unirPlanHoy')} return { unirPlanHoy };`, {});
const HOY = '2026-12-01';

test('su caso: la copia vieja de la nube no le quita el ✓ de Listening', () => {
  const celular = { fecha: HOY, hechos: { listening: true }, at: { listening: 2000 } };
  const nube = { fecha: HOY, hechos: {} };
  assert.deepEqual(unirPlanHoy(celular, nube), { fecha: HOY, hechos: { listening: true }, at: { listening: 2000 } });
});

test('si la desmarcó después en el otro aparato, gana la desmarca', () => {
  const aqui = { fecha: HOY, hechos: { listening: true }, at: { listening: 1000 } };
  const nube = { fecha: HOY, hechos: { listening: false }, at: { listening: 3000 } };
  assert.equal(unirPlanHoy(aqui, nube).hechos.listening, false);
  assert.equal(unirPlanHoy(aqui, nube).at.listening, 3000);
});

test('una marca en cada aparato: quedan las dos', () => {
  const aqui = { fecha: HOY, hechos: { listening: true }, at: { listening: 1000 } };
  const nube = { fecha: HOY, hechos: { life: true }, at: { life: 2000 } };
  assert.deepEqual(unirPlanHoy(aqui, nube).hechos, { listening: true, life: true });
});

test('de otro día gana el día más nuevo, venga de donde venga', () => {
  const ayer = { fecha: '2026-11-30', hechos: { listening: true }, at: { listening: 9999 } };
  const hoy = { fecha: HOY, hechos: { life: true }, at: { life: 1 } };
  assert.equal(unirPlanHoy(hoy, ayer), hoy, 'la nube trae el de ayer');
  assert.equal(unirPlanHoy(ayer, hoy), hoy, 'este aparato tenía el de ayer');
});

test('copias de antes, sin hora: se queda la de aquí', () => {
  const aqui = { fecha: HOY, hechos: { listening: true } };
  const nube = { fecha: HOY, hechos: { listening: false, life: true } };
  assert.deepEqual(unirPlanHoy(aqui, nube).hechos, { listening: true, life: false },
    'lo que no tiene hora no puede deshacer lo de aquí; lo que solo está allá tampoco se impone');
});

test('sin plan en un lado, el otro', () => {
  const p = { fecha: HOY, hechos: { life: true } };
  assert.equal(unirPlanHoy(null, p), p);
  assert.equal(unirPlanHoy(p, undefined), p);
  assert.equal(unirPlanHoy(null, null), null);
});

test('marcar guarda la hora, y la nube se une en vez de copiarse encima', () => {
  const state = {};
  const { marcarPlan } = h.ejecutar(`${h.extraerFuncion('marcarPlan')} return { marcarPlan };`, {
    state, todayLocal: () => HOY, save() {}, renderPlanHoy() {}, Date: { now: () => 4242 },
  });
  marcarPlan('listening');
  assert.deepEqual(state.planHoy, { fecha: HOY, hechos: { listening: true }, at: { listening: 4242 } });
  const fuente = h.fuente();
  assert.match(fuente, /const localPlanHoy {3}= state\.planHoy \? JSON\.parse\(JSON\.stringify\(state\.planHoy\)\) : null;/,
    'se guarda antes de que el bucle copie los campos de la nube');
  const ini = fuente.indexOf('window._mergeCloudState = function');
  const bucle = fuente.indexOf('    Object.keys(imported).forEach(function(k) {\n      state[k] = baseSync ? unirTresVias(', ini);
  const union = fuente.indexOf('    state.planHoy = unirPlanHoy(localPlanHoy, imported.planHoy);', ini);
  assert.ok(bucle > 0 && union > bucle, 'la unión va después del bucle que copia la nube');
});
