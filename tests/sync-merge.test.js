/**
 * Sincronizar el celular y el computador sin perder páginas.
 *
 * Lo que pasó el 29 de septiembre: él subió la p. 111 en el celular mientras
 * el computador tenía la app abierta desde antes. El computador subió su copia
 * vieja entera (sin la p. 111) encima de la nube. Al abrir el celular, la
 * unión vio que la p. 111 "estaba en la nube antes y ya no" y la tomó por
 * borrada en otro aparato: la quitó también del celular.
 *
 * Ahora: una página solo se borra al sincronizar si él la borró a propósito
 * (deletedBatchIds); cada aparato trae la nube antes de subir; y hay una forma
 * de recuperar páginas perdidas desde un respaldo sin reemplazar lo demás.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();

/** Recorta `window.NOMBRE = function(...) {...};` del código. */
function funcionDeVentana(nombre) {
  const ini = fuente.indexOf(`window.${nombre} = function(`);
  assert.ok(ini > 0, `no se encontró window.${nombre}`);
  const fin = fuente.indexOf('\n};\n', ini);
  return fuente.slice(ini, fin + 3);
}

function unir(local, nube) {
  const state = JSON.parse(JSON.stringify(local));
  const window = {};
  h.ejecutar(`
    ${h.extraerFuncion('allBatchIds')}
    ${h.extraerFuncion('generatedFields')}
    ${h.extraerFuncion('mergeFcProgress')}
    ${h.extraerFuncion('mergeTextCopy')}
    ${h.extraerFuncion('mergeTexts')}
    ${h.extraerFuncion('unirFechasDeClase')}
    ${h.extraerFuncion('fechaMasReciente')}
    ${h.extraerFuncion('unirPlanHoy')}
    ${funcionDeVentana('_mergeCloudState')}
    window._mergeCloudState(nube);
  `, {
    state, window, nube: JSON.parse(JSON.stringify(nube)),
    migrateState: s => ({ deletedBatchIds: [], ...s }),
    computeStreak: () => 0, healUnitTitles: () => {}, saveNow: () => {},
    document: { querySelector: () => null }, current: {}, console,
  });
  return state;
}

const lote = (id, extra = {}) => ({ id, images: [], vocab: [{ word: id }], ...extra });
const ids = st => st.units.a2_10.batches.map(b => b.id);

test('una copia vieja subida por el otro aparato ya no borra la página nueva', () => {
  // El celular subió la p. 111 y la nube la tuvo (syncedBatchIds); después el
  // computador subió su copia vieja sin ella.
  const celular = { units: { a2_10: { lid: 'a2', uid: 10, batches: [lote('p109'), lote('p110'), lote('p111', { images: ['foto'] })] } },
                    syncedBatchIds: ['p109', 'p110', 'p111'] };
  const nube = { units: { a2_10: { lid: 'a2', uid: 10, batches: [lote('p109'), lote('p110')] } } };
  const r = unir(celular, nube);
  assert.deepEqual(ids(r), ['p109', 'p110', 'p111']);
  assert.deepEqual(r.units.a2_10.batches[2].images, ['foto'], 'con su foto');
});

test('una página borrada a propósito en el otro aparato sí se va', () => {
  const celular = { units: { a2_10: { batches: [lote('p109'), lote('p110')] } } };
  const nube = { units: { a2_10: { batches: [lote('p109')] } }, deletedBatchIds: ['p110'] };
  const r = unir(celular, nube);
  assert.deepEqual(ids(r), ['p109']);
  assert.deepEqual(r.deletedBatchIds, ['p110'], 'y el registro del borrado se conserva');
});

test('lo borrado aquí no vuelve desde la nube, y los registros se juntan', () => {
  const celular = { units: { a2_10: { batches: [lote('p109')] } }, deletedBatchIds: ['p108'] };
  const nube = { units: { a2_10: { batches: [lote('p108'), lote('p109')] } }, deletedBatchIds: ['p100'] };
  const r = unir(celular, nube);
  assert.deepEqual(ids(r), ['p109']);
  assert.deepEqual([...r.deletedBatchIds].sort(), ['p100', 'p108']);
});

test('una página que solo tiene la nube llega a este aparato', () => {
  const computador = { units: { a2_10: { batches: [lote('p109'), lote('p110')] } } };
  const nube = { units: { a2_10: { batches: [lote('p109'), lote('p110'), lote('p111')] } } };
  assert.deepEqual(ids(unir(computador, nube)), ['p109', 'p110', 'p111']);
});

test('antes de subir, cada aparato trae la nube y la junta si alguien subió después', () => {
  const push = fuente.slice(fuente.indexOf('window._syncToFirestoreNow = async function()'),
                            fuente.indexOf('let _unsubscribeListener = null;'));
  const leer = push.indexOf('const actual = await window._fb.getDoc(ref);');
  const escribir = push.indexOf('await window._fb.setDoc(ref, payload);');
  assert.ok(leer > 0 && escribir > leer, 'lee antes de escribir');
  assert.match(push, /if \(actual\.exists\(\) && cloudMillis\(actual\.data\(\)\) > \(state\.lastCloudSeen \|\| 0\)\) \{\s*const cloud = await _readCloudState\(actual\.data\(\)\);\s*window\._mergeCloudState && window\._mergeCloudState\(cloud\);/);
  assert.ok(push.indexOf('const s = getStateForSync();') > leer, 'sube el estado ya unido');
});

test('al volver a una pestaña abierta, trae lo nuevo del otro aparato', () => {
  assert.match(fuente, /document\.addEventListener\('visibilitychange', \(\) => \{\s*if \(document\.visibilityState === 'visible'\) window\._pullIfNewer\(\);/);
});

test('borrar una foto o reiniciar la unidad deja el registro del borrado', () => {
  assert.match(fuente, /if \(batchIdx >= 0\) u\.batches\.splice\(batchIdx, 1\);\s*recordDeletedBatches\(\[batch\.id\]\);/);
  const reset = h.extraerFuncion('doReset');
  assert.match(reset, /recordDeletedBatches\(u\.batches\.map\(b => b\.id\)\);\s*u\.batches = \[\];/);
  assert.match(reset, /recordDeletedBatches\(u\.batches\.filter\(vacio\)\.map\(b => b\.id\)\);/);
});

test('recuperar desde un respaldo: solo lo que falta y no fue borrado a propósito', () => {
  const { missingBatchesFromBackup } = h.ejecutar(`
    ${h.extraerFuncion('allBatchIds')}
    ${h.extraerFuncion('missingBatchesFromBackup')}
    return { missingBatchesFromBackup };
  `, {});
  const aqui = { units: { a2_10: { batches: [lote('p109'), lote('p110')] } }, deletedBatchIds: ['p105'] };
  const respaldo = { units: { a2_10: { lid: 'a2', uid: 10, batches: [lote('p105'), lote('p109'), lote('p110'), lote('p111')] } } };
  assert.deepEqual(missingBatchesFromBackup(aqui, respaldo).map(f => f.batch.id), ['p111']);
  assert.deepEqual(missingBatchesFromBackup(aqui, { units: {} }), []);
});

test('la página recuperada recibe también sus correcciones a mano', () => {
  const restaurar = h.extraerFuncion('restorePagesFromBackup');
  assert.match(restaurar, /applyPageFixes\(state\.units\);/);
  assert.match(h.extraerFuncion('applyPageFixes'),
    /\[fixU10P110, fixU10P111, fixU10P109Content, fixU10P110Content, fixU10P111Content, fixU10P112Content, fixU10P109Dupes, fixU10P113Content, fixU10P109Kids,[\w\s,]*?fixU9Pages, fixU9P97, fixU9P98, fixU9P99, fixU9P100, fixU9P101, fixU9P102, fixU9P103, fixU9P104,\s*fixU9P105, fixU9P106, fixU9P107, fixU9Phrasal[,\]]/);
  assert.match(fuente, /onchange="restorePagesFromBackup\(event\)"/);
});

// ---------------------------------------------------------------------------
// El ✅ de los textos. El 1 de octubre él marcó la p. 109 en un aparato; el
// otro ya había subido su copia sin marcar y, al traer la nube antes de subir,
// la copia de la nube ganó entera: la 109 se desmarcó sola.
// ---------------------------------------------------------------------------

const texto = (extra = {}) => ({ id: 'txt_u10_p109', title: 'U10 · pág 109', body: 'Let me think...', ...extra });

test('el ✅ que se acaba de marcar aquí no lo deshace una copia vieja de la nube', () => {
  const aqui = { units: {}, texts: [texto({ mastered: true, markedAt: 2000, review: { step: 0, due: '2026-10-02', last: '2026-10-01' } })] };
  const nube = { units: {}, texts: [texto({ mastered: false })] };
  const t = unir(aqui, nube).texts[0];
  assert.equal(t.mastered, true);
  assert.deepEqual(t.review, { step: 0, due: '2026-10-02', last: '2026-10-01' });
});

test('si lo marcó después en el otro aparato, gana el otro', () => {
  const aqui = { units: {}, texts: [texto({ mastered: true, markedAt: 1000, review: { step: 0, due: '2026-10-02' } })] };
  const nube = { units: {}, texts: [texto({ mastered: false, markedAt: 3000 })] };
  const t = unir(aqui, nube).texts[0];
  assert.equal(t.mastered, false);
  assert.equal(t.review, undefined, 'desmarcado allá: sin repaso');
});

test('lo demás del texto sigue viniendo de la nube', () => {
  const aqui = { units: {}, texts: [texto({ mastered: true, markedAt: 2000, lookups: {} })] };
  const nube = { units: {}, texts: [texto({ body: 'Texto editado en el otro aparato.', lookups: { think: 'pensar' } })] };
  const t = unir(aqui, nube).texts[0];
  assert.equal(t.body, 'Texto editado en el otro aparato.');
  assert.deepEqual(t.lookups, { think: 'pensar' });
  assert.equal(t.mastered, true);
});

test('marcar y repasar dejan la hora, que es lo que mira la unión', () => {
  assert.match(h.extraerFuncion('toggleTextMastered'), /t\.markedAt = Date\.now\(\);/);
  assert.match(h.extraerFuncion('markTextReview'), /t\.markedAt = Date\.now\(\);/);
  assert.match(funcionDeVentana('_mergeCloudState'), /state\.texts = mergeTexts\(localTexts, imported\.texts\);/);
});

// ---------------------------------------------------------------------------
// Fotos agregadas a mano (2 de octubre). Con el computador abierto, la nube
// trae su copia de las páginas: el número que él escribió en el celular al
// ponerle la foto no puede perderse porque el otro aparato subió antes.
// ---------------------------------------------------------------------------

test('el número de página escrito a mano en este aparato no lo borra la copia de la nube', () => {
  const celular = { units: { a2_1: { batches: [lote('b1', { images: ['foto'], pages: [5], pagesByHand: true }), lote('b2', { pages: [97] })] } } };
  const nube = { units: { a2_1: { batches: [lote('b1'), lote('b2', { pages: [98] })] } } };
  const r = unir(celular, nube);
  const [b1, b2] = r.units.a2_1.batches;
  assert.deepEqual([b1.images, b1.pages, b1.pagesByHand], [['foto'], [5], true]);
  assert.deepEqual(b2.pages, [98], 'un número que no escribió él sigue viniendo de la nube');
});

// Unit 1 (respaldo del 2 de octubre): numeró las 11 fotos del 1 al 11, salió,
// volvió a entrar y los números eran los de antes. La nube traía su copia
// vieja del lote entero. Ahora cada número escrito lleva su hora y gana el más
// reciente, venga de donde venga.
test('el número escrito más reciente gana, venga de la nube o de este aparato', () => {
  const celular = { units: { a2_1: { batches: [
    lote('b1', { images: ['foto'], pages: [2], pagesByHand: true, pagesAt: 200 }),
    lote('b2', { pagesAt: 200 }),
    lote('b3', { pages: [7], pagesByHand: true, pagesAt: 100 }),
  ] } } };
  const nube = { units: { a2_1: { batches: [
    lote('b1', { pages: [10], pagesByHand: true, pagesAt: 50 }),
    lote('b2', { pages: [4], pagesByHand: true, pagesAt: 50 }),
    lote('b3', { pages: [8], pagesByHand: true, pagesAt: 300 }),
  ] } } };
  const [b1, b2, b3] = unir(celular, nube).units.a2_1.batches;
  assert.deepEqual([b1.images, b1.pages, b1.pagesAt], [['foto'], [2], 200], 'la copia vieja de la nube no lo pisa');
  assert.deepEqual([b2.pages, b2.pagesByHand, b2.pagesAt], [undefined, undefined, 200], 'quitar el número también es más reciente');
  assert.deepEqual([b3.pages, b3.pagesAt], [[8], 300], 'si lo cambió después en el otro aparato, gana ese');
});

test('la nube sin hora no pisa un número con hora', () => {
  const celular = { units: { a2_1: { batches: [lote('b1', { pages: [3], pagesByHand: true, pagesAt: 10 })] } } };
  const nube = { units: { a2_1: { batches: [lote('b1', { pages: [1] })] } } };
  assert.deepEqual(unir(celular, nube).units.a2_1.batches[0].pages, [3]);
});

// Unit 3, 2 de octubre: regeneró la gramática de la p. 26 (v2 → v3), fue a
// mirar la consola, volvió y la gramática nueva no estaba: tuvo que pagar otra
// regeneración. La unión tomaba siempre la copia de la nube de la página entera.
const ahora = Date.now();
const regenerada = extra => lote('p26', { images: ['foto'], grammar: [{ title: 'Nueva' }], exercises: [{ question: 'nuevo' }],
  speakingPrompts: ['Take the self-test.'], grammarVersion: 3, generatedAt: 2000, title: 'Self-Test', ...extra });
const vieja = extra => lote('p26', { grammar: [{ title: 'Vieja' }], exercises: [{ question: 'viejo' }],
  speakingPrompts: ['inventada'], grammarVersion: 2, generatedAt: 1000, title: 'Old', ...extra });

test('la gramática regenerada aquí no la pisa una copia más vieja de la nube', () => {
  const r = unir({ units: { a2_3: { batches: [regenerada()] } } }, { units: { a2_3: { batches: [vieja({ vocab: [{ word: 'sing' }] })] } } });
  const b = r.units.a2_3.batches[0];
  assert.deepEqual([b.grammar[0].title, b.exercises[0].question, b.speakingPrompts, b.grammarVersion, b.title],
    ['Nueva', 'nuevo', ['Take the self-test.'], 3, 'Self-Test']);
  assert.deepEqual(b.images, ['foto']);
  assert.deepEqual(b.vocab, [{ word: 'sing' }], 'las tarjetas siguen viniendo de la nube');
});

test('si la regeneración más reciente es la de la nube, gana la nube', () => {
  const r = unir({ units: { a2_3: { batches: [vieja({ images: ['foto'] })] } } }, { units: { a2_3: { batches: [regenerada({ images: [] })] } } });
  const b = r.units.a2_3.batches[0];
  assert.deepEqual([b.grammar[0].title, b.grammarVersion, b.images], ['Nueva', 3, ['foto']]);
});

/* 7 de noviembre: "en la gramática yo mismo generé los ejercicios de A1 y A2
 * pero no se quedan guardados, y eso gasta tokens". El botón escribía los
 * drillSentences dentro de la gramática pero dejaba generatedAt como estaba,
 * así que la copia de la nube (sin ejercicios) ganaba: cada aparato trae la
 * nube antes de subir, y la primera sincronización después de generarlos se
 * los llevaba. */
test('los ejercicios de gramática que acaba de generar no los borra la nube', () => {
  const conDrills = lote('p26', { grammar: [{ title: 'Past simple', drillSentences: [{ type: 'translation', prompt: 'Trabajé', answer: 'I worked' }] }], generatedAt: 2000 });
  const sinDrills = lote('p26', { grammar: [{ title: 'Past simple' }], generatedAt: 1000 });
  const r = unir({ units: { a2_7: { batches: [conDrills] } } }, { units: { a2_7: { batches: [sinDrills] } } });
  assert.equal(r.units.a2_7.batches[0].grammar[0].drillSentences.length, 1);
  // Y el botón es el que sube esa hora: sin eso, las dos copias empatan y gana la nube.
  const generador = h.extraerFuncion('generateDrillsForUnit');
  assert.match(generador, /u\.batches\[f\.bi\]\.grammar\[f\.gi\]\.drillSentences = limpios;[\s\S]*?u\.batches\[f\.bi\]\.generatedAt = Date\.now\(\);/);
  const empate = unir({ units: { a2_7: { batches: [lote('p26', { grammar: conDrills.grammar, generatedAt: 1000 })] } } },
                      { units: { a2_7: { batches: [sinDrills] } } });
  assert.equal((empate.units.a2_7.batches[0].grammar[0].drillSentences || []).length, 0, 'con la misma hora gana la nube: por eso hay que subirla');
});

test('una página que se está analizando aquí no la cambia la nube', () => {
  const analizando = lote('p26', { images: ['foto'], grammar: [], vocab: [{ word: 'sing' }], analyzing: true, analyzingAt: ahora, grammarVersion: 2, generatedAt: 1000 });
  const r = unir({ units: { a2_3: { batches: [analizando] } } }, { units: { a2_3: { batches: [vieja()] } } });
  const b = r.units.a2_3.batches[0];
  assert.deepEqual([b.analyzing, b.grammar, b.images], [true, [], ['foto']]);
  // Una que quedó marcada hace horas (la app se cerró a mitad) sí se une.
  const colgada = { ...analizando, analyzingAt: ahora - 3 * 60 * 60 * 1000 };
  const r2 = unir({ units: { a2_3: { batches: [colgada] } } }, { units: { a2_3: { batches: [vieja()] } } });
  assert.equal(r2.units.a2_3.batches[0].grammar[0].title, 'Vieja');
});

test('una página analizada aquí que en la nube quedó vacía trae sus tarjetas', () => {
  const r = unir({ units: { a2_3: { batches: [regenerada({ vocab: [{ word: 'feel' }] })] } } },
    { units: { a2_3: { batches: [lote('p26', { vocab: [], grammar: [], analyzing: true })] } } });
  const b = r.units.a2_3.batches[0];
  assert.deepEqual([b.vocab, b.analyzing, b.grammar[0].title], [[{ word: 'feel' }], undefined, 'Nueva']);
});

test('el respaldo devuelve la gramática regenerada, sin tocar tarjetas ni progreso', () => {
  const { newerContentFromBackup } = h.ejecutar(`
    ${h.extraerFuncion('newerContentFromBackup')}
    return { newerContentFromBackup };
  `, {});
  const aqui = { units: { a2_3: { batches: [vieja({ vocab: [{ word: 'sing' }] }), lote('p27', { generatedAt: 3000, grammar: [{ title: 'x' }] })] } } };
  const respaldo = { units: { a2_3: { lid: 'a2', uid: 3, batches: [regenerada(), lote('p27', { generatedAt: 3000, grammar: [{ title: 'x' }] }),
    lote('p99', { generatedAt: 9000, grammar: [{ title: 'y' }] }), lote('p30', { generatedAt: 9000, grammar: [], analyzing: true })] } } };
  const r = newerContentFromBackup(aqui, respaldo);
  assert.deepEqual(r.map(x => [x.unitKey, x.batch.id]), [['a2_3', 'p26']], 'solo la que aquí está y allá es más nueva');
  assert.deepEqual(newerContentFromBackup(respaldo, aqui), [], 'un respaldo más viejo no devuelve nada');
  const restaurar = h.extraerFuncion('restorePagesFromBackup');
  // Sin las fotos "para Claude" que se van a llenar: esas entran enteras.
  assert.match(restaurar, /const nuevas = newerContentFromBackup\(state, backup\)(\.filter\(f => !porLlenar\.has\(f\.batch\.id\)\))?;/);
  assert.match(restaurar, /generatedFields\(\)\.forEach\(k => \{ if \(copia\[k\] !== undefined\) aqui\[k\] = copia\[k\]; else delete aqui\[k\]; \}\);/);
  assert.match(restaurar, /const aqui = \(\(\(state\.units \|\| \{\}\)\[unitKey\] \|\| \{\}\)\.batches \|\| \[\]\)\.find\(b => b && b\.id === batch\.id\);/,
    'se busca la página al confirmar, no al leer el archivo');
  assert.doesNotMatch(h.extraerFuncion('generatedFields'), /vocab|images|pages/);
});

// ---------------------------------------------------------------------------
// El aviso de respaldo (17 de octubre): "me está apareciendo todo el tiempo así
// lo descargue". Descargar anota el día (lastExport) y "Later" también
// (backupReminderSnoozed), pero la unión copiaba los campos de arriba de la
// nube, y la nube traía el 2026-10-09: el día que él acababa de descargar se
// perdía. Sus respaldos del 9 y del 16 tienen el "Later" pegado en el 9.
// ---------------------------------------------------------------------------

const unidad = { units: { a2_10: { batches: [lote('p109')] } } };

test('la copia que acaba de descargar aquí no la borra la fecha vieja de la nube', () => {
  const r = unir({ ...unidad, lastExport: '2026-10-17', backupReminderSnoozed: '2026-10-17' },
                 { ...unidad, lastExport: '2026-10-09', backupReminderSnoozed: '2026-10-09' });
  assert.equal(r.lastExport, '2026-10-17');
  assert.equal(r.backupReminderSnoozed, '2026-10-17');
});

test('si la descargó en el otro aparato, esa fecha llega aquí', () => {
  const r = unir({ ...unidad, lastExport: '2026-10-09' }, { ...unidad, lastExport: '2026-10-16' });
  assert.equal(r.lastExport, '2026-10-16');
  const nunca = unir({ ...unidad }, { ...unidad });
  assert.equal(nunca.lastExport, undefined, 'si nunca descargó, sigue sin fecha');
});

// ---------------------------------------------------------------------------
// 1 de diciembre: chuleó 🎧 Listening en el celular y un minuto después ya no
// estaba. La copia de la nube (la del computador) no traía la marca, y el
// bucle que copia los campos de la nube le pisaba planHoy entero.
// ---------------------------------------------------------------------------

test('el ✓ de Listening sobrevive a la copia vieja de la nube (con el merge de verdad)', () => {
  const celular = { ...unidad, planHoy: { fecha: '2026-12-01', hechos: { listening: true }, at: { listening: 2000 } } };
  const computador = { ...unidad, planHoy: { fecha: '2026-12-01', hechos: { life: true }, at: { life: 1500 } } };
  const r = unir(celular, computador);
  assert.deepEqual(r.planHoy.hechos, { listening: true, life: true }, 'las dos marcas, la de cada aparato');
  // Y el resto del merge sigue corriendo después de unir el plan.
  const conFecha = unir({ ...celular, lastExport: '2026-12-01' }, { ...computador, lastExport: '2026-11-20' });
  assert.equal(conFecha.lastExport, '2026-12-01');
  assert.ok(conFecha.planHoy.hechos.listening);
});
