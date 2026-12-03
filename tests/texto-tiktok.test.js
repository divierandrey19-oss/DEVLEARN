/**
 * El guion de TikTok (video 2), que Dev quiere practicar en el lector para la
 * pronunciación. Es su texto, tal cual lo escribió: no se le cambia una palabra.
 *
 * Se entrega como los demás textos suyos: subiendo SEED_VERSION, y solo llega a
 * un aparato suyo (aparatoSuyo). El título es "TikTok · Video 2" a propósito —
 * no empieza por "U<n>", así que no entra al repaso por unidad (textInReview).
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const ini = fuente.indexOf('    const seed = [');
const fin = fuente.indexOf('\n    ];\n', ini);
const semilla = h.ejecutar(`return ${fuente.slice(ini + '    const seed = '.length, fin + 6)};`, {});
const t = semilla.find(x => x.id === 'txt_tiktok2');
const t3 = semilla.find(x => x.id === 'txt_tiktok3');
const t4 = semilla.find(x => x.id === 'txt_tiktok4');

const { splitSentences } = h.ejecutar(`${h.extraerFuncion('splitSentences')} return { splitSentences };`, {});

test('el guion de TikTok está en la semilla, con su traducción', () => {
  assert.ok(t, 'falta txt_tiktok2');
  assert.equal(t.title, 'TikTok · Video 2');
  assert.deepEqual(t.wh, [], 'sin preguntas WH: es un texto para leer, no para preguntar');
  assert.ok(t.trans && t.trans.length > 200, 'con la traducción al español');
});

test('es su texto tal cual, sin cambiarle una palabra', () => {
  // Frases exactas de lo que él mandó (video 2, versión corta de 6 bloques).
  // Si una se edita, la prueba lo atrapa.
  assert.match(t.body, /^I'm 21, and I still haven't gone to university\. And it's not because I don't want to\./);
  assert.match(t.body, /My English isn't perfect, but I'm practicing, and this video is part of that\./);
  assert.match(t.body, /I did two programs in accounting and finance/);
  assert.match(t.body, /you don't need to have it all figured out to start building/);
  assert.match(t.body, /preparing for the admission exam for the National University/);
  assert.match(t.body, /Follow me and let's learn together: English, business, and getting into university/);
  assert.match(t.body, /My journey is just starting\.$/);
});

test('cada frase tiene su traducción: el Flip to Spanish cuadra', () => {
  // Si no coinciden, el lector marca mismatch y el menú de la frase pierde
  // "Flip to Spanish".
  assert.equal(splitSentences(t.trans).length, splitSentences(t.body).length);
  assert.equal(splitSentences(t.body).length, 14, 'los dos puntos no parten frase (van con "understood:" y "together:")');
});

test('se entrega subiendo SEED_VERSION', () => {
  const m = fuente.match(/const SEED_VERSION = (\d+);/);
  assert.ok(m && Number(m[1]) >= 19, 'con 18, quien ya abrió la app nunca recibe el video 4');
});

test('el título no entra al repaso por unidad', () => {
  // textInReview solo mete al repaso los títulos "U<n> · …". "TikTok · Video 2"
  // no empieza así, así que se queda fuera del repaso de textos de la unidad.
  const { textInReview } = h.ejecutar(
    `let _unidadesTextoEnRepaso = [1,2,3,4,5,6,7,8,9,10];
     ${h.extraerFuncion('textInReview')} return { textInReview };`, {});
  assert.equal(textInReview(t), false);
  // Y un texto de unidad sí entra, para no romper esa parte sin querer.
  assert.equal(textInReview({ title: 'U9 · pág 97' }), true);
});

test('el guion nuevo son 6 bloques, sin lo que él quitó', () => {
  assert.match(t.body, /Follow me and let's learn together: English, business, and getting into university\./);
  assert.doesNotMatch(t.body, /Hi, I'm Dev/, 'la versión corta quitó la presentación larga');
  assert.doesNotMatch(t.body, /how to improve your English/, 'ya no está el bloque 6 anterior');
  assert.equal(t.body.split(/\n\n/).length, 6, 'seis bloques');
  assert.equal(t.trans.split(/\n\n/).length, 6, 'la traducción, también seis');
});

test('la migración del bloque 6 (v1→v2) sigue, sin pisar lo que él edite', () => {
  // Sigue viva para un aparato que aún esté en v1: lo lleva a v2 antes de que
  // corra la V4. Solo reemplaza si sigue siendo la versión vieja exacta.
  assert.match(fuente, /if \(!merged\._tiktok2B6V2\) \{/);
  assert.match(fuente, /if \(t\.body && t\.body\.includes\(viejoEN\)\) t\.body = t\.body\.replace\(viejoEN, nuevoEN\);/);
  assert.match(fuente, /merged\._tiktok2B6V2 = true;/);
});

test('la migración V4 reemplaza todo el texto, solo si sigue siendo la v2 exacta', () => {
  // Reemplaza body y trans juntos, y solo si AMBOS son la v2 exacta: si él
  // editó cualquier parte, no se toca. La bandera se marca solo si el texto está.
  assert.match(fuente, /if \(!merged\._tiktok2V4\) \{/);
  assert.match(fuente, /if \(t\.body === v2EN && t\.trans === v2ES\) \{ t\.body = v4EN; t\.trans = v4ES; \}/);
  assert.match(fuente, /merged\._tiktok2V4 = true;/);
});

// ── Video 3: el viaje a Cartagena (para el primer speaking del B1) ──────────

test('el video 3 está en la semilla, tal cual, con su traducción', () => {
  assert.ok(t3, 'falta txt_tiktok3');
  assert.equal(t3.title, 'TikTok · Video 3');
  assert.deepEqual(t3.wh, []);
  // Frases exactas de lo que él mandó.
  assert.match(t3.body, /^Last month, I was in Cartagena… swimming with fish! Oh my God, it was amazing\./);
  assert.match(t3.body, /We went to San Felipe Castle to do a photo shoot for her birthday/);
  assert.match(t3.body, /In Barú, I went snorkeling\./);
  assert.match(t3.body, /But the best part\? Spending time with my family\./);
  assert.match(t3.body, /Have you ever been to Cartagena\? If you haven't, you have to go!$/);
});

test('el video 3: cada frase con su traducción (Flip cuadra) y 9 bloques', () => {
  assert.equal(splitSentences(t3.trans).length, splitSentences(t3.body).length);
  assert.equal(splitSentences(t3.body).length, 24, 'los "…" y los ¿¡ no descuadran el conteo');
  assert.equal(t3.body.split(/\n\n/).length, 9);
  assert.equal(t3.trans.split(/\n\n/).length, 9);
});

test('el video 3 no entra al repaso por unidad', () => {
  const { textInReview } = h.ejecutar(
    `let _unidadesTextoEnRepaso = [1,2,3,4,5,6,7,8,9,10];
     ${h.extraerFuncion('textInReview')} return { textInReview };`, {});
  assert.equal(textInReview(t3), false);
});

test('el video 3: el bloque 3 quedó con la Torre del Reloj como entrada', () => {
  assert.match(t3.body, /And this is the Clock Tower, the main entrance to the Walled City\. I love this picture\./);
  assert.doesNotMatch(t3.body, /my mom, my brother, my sister, my niece/, 'ya no está la lista de la familia');
});

test('la migración V2 del video 3 cambia solo el bloque 3, sin pisar lo que él edite', () => {
  // Reemplazo por includes de la versión anterior exacta; bandera solo si el
  // texto está en el aparato.
  assert.match(fuente, /if \(!merged\._tiktok3V2\) \{/);
  assert.match(fuente, /if \(t\.body && t\.body\.includes\(b3EN\)\) t\.body = t\.body\.replace\(b3EN, b3EN2\);/);
  assert.match(fuente, /if \(t\.trans && t\.trans\.includes\(b3ES\)\) t\.trans = t\.trans\.replace\(b3ES, b3ES2\);/);
  assert.match(fuente, /merged\._tiktok3V2 = true;/);
});

// ── Video 4: defender a las mujeres de Afganistán (2 de diciembre) ─────────

test('el video 4 está en la semilla, tal cual, con su traducción', () => {
  assert.ok(t4, 'falta txt_tiktok4');
  assert.equal(t4.title, 'TikTok · Video 4');
  assert.deepEqual(t4.wh, []);
  // Frases exactas de lo que él mandó.
  assert.match(t4.body, /^You don't need to be a woman to stand up for women\./);
  assert.match(t4.body, /In Afghanistan, girls can't go to school after sixth grade\. It's the only country in the world like this\./);
  assert.match(t4.body, /Women can't even take a bus alone\. They must cover their whole body, even their face\./);
  assert.match(t4.body, /Today you went out, you said your name, you laughed with your friends\. For them, that's not normal\./);
  assert.match(t4.body, /So don't take it for granted\. Your voice is valuable\. Use it\./);
  assert.match(t4.body, /Speak up for those who can't\.$/);
});

test('el video 4: cada frase con su traducción (Flip cuadra) y 8 bloques, uno por renglón', () => {
  assert.equal(splitSentences(t4.body).length, 14);
  assert.equal(splitSentences(t4.trans).length, 14);
  assert.equal(t4.body.split(/\n\n/).length, 8);
  assert.equal(t4.trans.split(/\n\n/).length, 8);
  // Cada bloque con el mismo número de frases en los dos idiomas.
  const porBloque = x => x.split(/\n\n/).map(b => splitSentences(b).length);
  assert.deepEqual(porBloque(t4.trans), porBloque(t4.body));
});

test('el video 4 no entra al repaso por unidad', () => {
  const { textInReview } = h.ejecutar(
    `let _unidadesTextoEnRepaso = [1,2,3,4,5,6,7,8,9,10];
     ${h.extraerFuncion('textInReview')} return { textInReview };`, {});
  assert.equal(textInReview(t4), false);
});

test("el video 4: la frase 5 dice women's names (la que él escogió en el chat de TikTok)", () => {
  assert.match(t4.body, /In many places, people don't say women's names in public\./);
  assert.doesNotMatch(t4.body, /say their names/);
  assert.match(t4.trans, /la gente no dice los nombres de las mujeres en público\./);
  assert.equal(splitSentences(t4.trans).length, splitSentences(t4.body).length, 'sigue cuadrando el Flip');
});

test('la corrección V2 del video 4 cambia solo esa frase en su texto ya sembrado, sin pisar lo que él edite', () => {
  assert.match(fuente, /if \(!merged\._tiktok4V2\) \{/);
  assert.match(fuente, /const t = merged\.texts\.find\(x => x && x\.id === 'txt_tiktok4'\);\n\s*if \(t\) \{/);
  assert.match(fuente, /if \(t\.body && t\.body\.includes\(f5EN\)\) t\.body = t\.body\.replace\(f5EN, f5EN2\);/);
  assert.match(fuente, /if \(t\.trans && t\.trans\.includes\(f5ES\)\) t\.trans = t\.trans\.replace\(f5ES, f5ES2\);/);
  // La de antes, exacta: así se encuentra en el texto que ya tiene.
  assert.match(fuente, /const f5EN = "In many places, people don't say their names in public\.";/);
  assert.match(fuente, /const f5ES = "En muchos lugares, la gente no dice sus nombres en público\.";/);
});

// ── Video 4, bloque 2 (3 de diciembre): "You just need to be human." ────────

test('el video 4: el bloque 2 es solo "You just need to be human.", sin el médico ni el ingeniero', () => {
  const bloques = t4.body.split(/\n\n/), traduccion = t4.trans.split(/\n\n/);
  assert.equal(bloques[1], 'You just need to be human.');
  assert.equal(traduccion[1], 'Solo necesitas ser humano.');
  assert.doesNotMatch(t4.body, /doctor|engineer|anything special/);
  assert.doesNotMatch(t4.trans, /médico|ingeniero|nada especial/);
});

// Corre el bloque _tiktok4V3 de migrateState tal cual, sobre un estado de prueba.
const correrV3 = (() => {
  const ini3 = fuente.indexOf('  if (!merged._tiktok4V3) {');
  const fin3 = fuente.indexOf('\n  }\n', ini3);
  assert.ok(ini3 > 0 && fin3 > ini3, 'falta la corrección _tiktok4V3 en migrateState');
  const bloque = fuente.slice(ini3, fin3 + 4);
  return merged => h.ejecutar(`${bloque} return merged;`, { merged });
})();
// Su texto como quedó sembrado (v19 + women's names), con 15 frases.
const ANTES_EN = t4.body.replace('\n\nYou just need to be human.\n\n',
  "\n\nYou don't need to be a doctor, an engineer, or anything special. You just need to be human.\n\n");
const ANTES_ES = t4.trans.replace('\n\nSolo necesitas ser humano.\n\n',
  '\n\nNo necesitas ser médico, ingeniero ni nada especial. Solo necesitas ser humano.\n\n');

test('la corrección V3: su texto ya sembrado queda igual al nuevo, en los dos idiomas', () => {
  assert.equal(splitSentences(ANTES_EN).length, 15, 'el texto de antes tenía 15 frases');
  const m = correrV3({ texts: [{ id: 'txt_tiktok4', body: ANTES_EN, trans: ANTES_ES, lookups: { girls: 'niñas' } }] });
  const t = m.texts[0];
  assert.equal(t.body, t4.body);
  assert.equal(t.trans, t4.trans);
  assert.deepEqual(t.lookups, { girls: 'niñas' }, 'sus palabras buscadas no se tocan');
  assert.equal(m._tiktok4V3, true);
});

test('la corrección V3: si él editó el inglés o el español, no se toca ninguno (el Flip no se descuadra)', () => {
  const editadoEN = ANTES_EN.replace('anything special', 'a superhero');
  let m = correrV3({ texts: [{ id: 'txt_tiktok4', body: editadoEN, trans: ANTES_ES }] });
  assert.equal(m.texts[0].body, editadoEN);
  assert.equal(m.texts[0].trans, ANTES_ES, 'la traducción tampoco: si no, quedaría 15 contra 14');
  const editadoES = ANTES_ES.replace('nada especial', 'un superhéroe');
  m = correrV3({ texts: [{ id: 'txt_tiktok4', body: ANTES_EN, trans: editadoES }] });
  assert.equal(m.texts[0].body, ANTES_EN, 'el inglés tampoco, si él editó la traducción');
  assert.equal(m.texts[0].trans, editadoES);
  assert.equal(m._tiktok4V3, true);
});

test('la corrección V3: sin el texto en el aparato, la bandera no se marca', () => {
  const m = correrV3({ texts: [{ id: 'txt_tiktok3', body: 'x', trans: 'x' }] });
  assert.equal(m._tiktok4V3, undefined, 'si el texto llega después (de la nube), la corrección tiene que poder correr');
  // Y con el texto ya nuevo, no cambia nada.
  const n = correrV3({ texts: [{ id: 'txt_tiktok4', body: t4.body, trans: t4.trans }] });
  assert.equal(n.texts[0].body, t4.body);
  assert.equal(n.texts[0].trans, t4.trans);
});
