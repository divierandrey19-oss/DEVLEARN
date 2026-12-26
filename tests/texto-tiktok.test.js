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
const t5 = semilla.find(x => x.id === 'txt_tiktok5');
const t6 = semilla.find(x => x.id === 'txt_tiktok6');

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
  assert.match(t4.body, /So don't take it for granted\. Your voice is valuable\.\n\nYou can't change a law\. But you can make sure people don't forget\.\n\nSpeak up for those who can't\.$/);
});

test('el video 4: cada frase con su traducción (Flip cuadra) y 10 bloques, uno por renglón', () => {
  assert.equal(splitSentences(t4.body).length, 16);
  assert.equal(splitSentences(t4.trans).length, 16);
  assert.equal(t4.body.split(/\n\n/).length, 10);
  assert.equal(t4.trans.split(/\n\n/).length, 10);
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
  assert.match(t4.body, /people don't say women's names in public\./);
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

// ── Video 4: las versiones que ya están en sus aparatos ────────────────────

// Corre un bloque de corrección de migrateState tal cual, sobre un estado de prueba.
const correr = bandera => {
  const ini = fuente.indexOf(`  if (!merged.${bandera}) {`);
  const fin = fuente.indexOf('\n  }\n', ini);
  assert.ok(ini > 0 && fin > ini, `falta la corrección ${bandera} en migrateState`);
  const bloque = fuente.slice(ini, fin + 4);
  return merged => h.ejecutar(`${h.extraerFuncion('aplicarCambiosTexto')} ${bloque} return merged;`, { merged });
};
const correrV3 = correr('_tiktok4V3'), correrV4 = correr('_tiktok4V4');

// La del 2 de diciembre con women's names (publicada en el #127), tal cual: 15 frases.
const ANTES_EN = "You don't need to be a woman to stand up for women.\n\nYou don't need to be a doctor, an engineer, or anything special. You just need to be human.\n\nIn Afghanistan, girls can't go to school after sixth grade. It's the only country in the world like this.\n\nWomen can't even take a bus alone. They must cover their whole body, even their face.\n\nIn many places, people don't say women's names in public. And now, even their voices are not allowed outside.\n\nToday you went out, you said your name, you laughed with your friends. For them, that's not normal.\n\nSo don't take it for granted. Your voice is valuable. Use it.\n\nSpeak up for those who can't.";
const ANTES_ES = "No necesitas ser mujer para defender a las mujeres.\n\nNo necesitas ser médico, ingeniero ni nada especial. Solo necesitas ser humano.\n\nEn Afganistán, las niñas no pueden ir al colegio después de sexto grado. Es el único país del mundo así.\n\nLas mujeres ni siquiera pueden tomar un bus solas. Tienen que cubrirse todo el cuerpo, hasta la cara.\n\nEn muchos lugares, la gente no dice los nombres de las mujeres en público. Y ahora, ni siquiera se permite que se escuchen sus voces afuera.\n\nHoy saliste, dijiste tu nombre, te reíste con tus amigos. Para ellas, eso no es normal.\n\nAsí que no lo des por sentado. Tu voz vale. Úsala.\n\nAlza la voz por quienes no pueden.";
// La del 3 de diciembre (publicada en el #128), tal cual: 13 frases.
const DIC3_EN = "You don't need to be a woman to stand up for women.\n\nYou just need to be human.\n\nIn Afghanistan, girls can't go to school after sixth grade. It's the only country in the world like this.\n\nWomen can't even take a bus alone. They must cover their whole body, even their face.\n\nIn many families there, people don't say women's names in public. And now, even their voices are not allowed outside.\n\nToday you went out, you said your name, you laughed with your friends. For them, that's not normal.\n\nSo don't take it for granted. Your voice is valuable.\n\nSpeak up for those who can't.";
const DIC3_ES = "No necesitas ser mujer para defender a las mujeres.\n\nSolo necesitas ser humano.\n\nEn Afganistán, las niñas no pueden ir al colegio después de sexto grado. Es el único país del mundo así.\n\nLas mujeres ni siquiera pueden tomar un bus solas. Tienen que cubrirse todo el cuerpo, hasta la cara.\n\nEn muchas familias de allá, la gente no dice los nombres de las mujeres en público. Y ahora, ni siquiera se permite que se escuchen sus voces afuera.\n\nHoy saliste, dijiste tu nombre, te reíste con tus amigos. Para ellas, eso no es normal.\n\nAsí que no lo des por sentado. Tu voz vale.\n\nAlza la voz por quienes no pueden.";

// ── V3 (3 de diciembre): bloque 2 solo "You just need to be human.", "In many
// families there" y sin "Use it.": de 15 frases a 13.

test('la corrección V3: el texto del 2 de diciembre queda como el del 3, en los dos idiomas', () => {
  assert.equal(splitSentences(ANTES_EN).length, 15, 'el texto de antes tenía 15 frases');
  const m = correrV3({ texts: [{ id: 'txt_tiktok4', body: ANTES_EN, trans: ANTES_ES, lookups: { girls: 'niñas' } }] });
  const t = m.texts[0];
  assert.equal(t.body, DIC3_EN);
  assert.equal(t.trans, DIC3_ES);
  assert.equal(splitSentences(t.body).length, 13);
  assert.deepEqual(t.lookups, { girls: 'niñas' }, 'sus palabras buscadas no se tocan');
  assert.equal(m._tiktok4V3, true);
});

test('la corrección V3: la frase que él editó (en inglés o en español) no se toca; las otras sí, y el Flip cuadra', () => {
  // Editó el inglés del bloque 2: ese bloque se queda en los dos idiomas.
  const editadoEN = ANTES_EN.replace('anything special', 'a superhero');
  let t = correrV3({ texts: [{ id: 'txt_tiktok4', body: editadoEN, trans: ANTES_ES }] }).texts[0];
  assert.match(t.body, /a doctor, an engineer, or a superhero\. You just need to be human\./);
  assert.match(t.trans, /No necesitas ser médico, ingeniero ni nada especial\. Solo necesitas ser humano\./,
    'la traducción del bloque 2 tampoco: si no, quedaría descuadrado');
  assert.match(t.body, /In many families there/, 'los otros cambios sí entran');
  assert.doesNotMatch(t.body, /Use it/);
  assert.equal(splitSentences(t.trans).length, splitSentences(t.body).length, 'el Flip cuadra');
  // Editó el español del bloque 7: ese bloque se queda en los dos idiomas.
  const editadoES = ANTES_ES.replace('Tu voz vale. Úsala.', 'Tu voz vale mucho. Úsala.');
  t = correrV3({ texts: [{ id: 'txt_tiktok4', body: ANTES_EN, trans: editadoES }] }).texts[0];
  assert.match(t.body, /Your voice is valuable\. Use it\./, 'el inglés tampoco, si él editó la traducción');
  assert.match(t.trans, /Tu voz vale mucho\. Úsala\./);
  assert.equal(t.body.split(/\n\n/)[1], 'You just need to be human.', 'los otros cambios sí entran');
  assert.equal(splitSentences(t.trans).length, splitSentences(t.body).length, 'el Flip cuadra');
});

test('la corrección V3: sin el texto en el aparato, la bandera no se marca', () => {
  const m = correrV3({ texts: [{ id: 'txt_tiktok3', body: 'x', trans: 'x' }] });
  assert.equal(m._tiktok4V3, undefined, 'si el texto llega después (de la nube), la corrección tiene que poder correr');
  // Y al guion de hoy no le cambia nada.
  const n = correrV3({ texts: [{ id: 'txt_tiktok4', body: t4.body, trans: t4.trans }] });
  assert.equal(n.texts[0].body, t4.body);
  assert.equal(n.texts[0].trans, t4.trans);
});

// ── V4 (6 de diciembre): el guion nuevo, de 8 bloques a 10 y de 13 frases a 16 ─

// Los 10 bloques, tal cual los mandó (BLOQUE 1 … BLOQUE 10).
const SUYO_6DIC = ["You don't need to be a woman to stand up for women.", "You just need to be human.", "Imagine you're twelve, and your school days are over.", "In Afghanistan, girls can't go to school after sixth grade. It's the only country in the world like this.", "Women can't even take a bus alone. They must cover their whole body, even their face.", "In many families there, people don't say women's names in public. And now, their voices are not allowed outside.", "Today you went out, you said your name, you laughed with your friends. For them, that's not normal.", "So don't take it for granted. Your voice is valuable.", "You can't change a law. But you can make sure people don't forget.", "Speak up for those who can't."];

test('el video 4: la semilla es el guion del 6 de diciembre, bloque por bloque', () => {
  assert.deepEqual(t4.body.split(/\n\n/), SUYO_6DIC);
  const traduccion = t4.trans.split(/\n\n/);
  assert.equal(traduccion[2], 'Imagina que tienes doce años y ya se acabaron tus días de colegio.');
  assert.equal(traduccion[5], 'En muchas familias de allá, la gente no dice los nombres de las mujeres en público. Y ahora, no se permite que se escuchen sus voces afuera.');
  assert.equal(traduccion[8], 'No puedes cambiar una ley. Pero sí puedes hacer que la gente no lo olvide.');
  assert.doesNotMatch(t4.body, /even their voices/);
  assert.doesNotMatch(t4.trans, /ni siquiera se permite/);
});

test('la corrección V4: el texto del 3 de diciembre queda igual al guion nuevo, en los dos idiomas', () => {
  const m = correrV4({ texts: [{ id: 'txt_tiktok4', body: DIC3_EN, trans: DIC3_ES, lookups: { girls: 'niñas' } }] });
  const t = m.texts[0];
  assert.equal(t.body, t4.body);
  assert.equal(t.trans, t4.trans);
  assert.deepEqual(t.lookups, { girls: 'niñas' }, 'sus palabras buscadas no se tocan');
  assert.equal(m._tiktok4V4, true);
});

test('la corrección V4: un aparato que aún tenga el del 2 de diciembre llega igual (V3 y luego V4)', () => {
  const m = correrV4(correrV3({ texts: [{ id: 'txt_tiktok4', body: ANTES_EN, trans: ANTES_ES }] }));
  assert.equal(m.texts[0].body, t4.body);
  assert.equal(m.texts[0].trans, t4.trans);
});

test('la corrección V4: la frase que él editó no se toca; lo demás sí entra, y el Flip cuadra bloque por bloque', () => {
  const porBloque = x => x.split(/\n\n/).map(b => splitSentences(b).length);
  // Editó el inglés del bloque 6: se queda con su "even" en los dos idiomas.
  const editadoEN = DIC3_EN.replace('even their voices are not allowed', "even their voices aren't allowed");
  let t = correrV4({ texts: [{ id: 'txt_tiktok4', body: editadoEN, trans: DIC3_ES }] }).texts[0];
  assert.match(t.body, /even their voices aren't allowed outside/);
  assert.match(t.trans, /Y ahora, ni siquiera se permite que se escuchen sus voces afuera\./, 'su traducción tampoco');
  assert.match(t.body, /Imagine you're twelve/, 'el bloque 3 sí entra');
  assert.match(t.body, /You can't change a law/, 'el bloque 9 sí entra');
  assert.deepEqual(porBloque(t.trans), porBloque(t.body), 'el Flip cuadra');
  // Editó el español del bloque que va antes del 9: el 9 no entra en ninguno de los dos idiomas.
  const editadoES = DIC3_ES.replace('Tu voz vale.\n\n', 'Tu voz vale mucho.\n\n');
  t = correrV4({ texts: [{ id: 'txt_tiktok4', body: DIC3_EN, trans: editadoES }] }).texts[0];
  assert.doesNotMatch(t.body, /You can't change a law/, 'el inglés tampoco, si no puede entrar en español');
  assert.doesNotMatch(t.trans, /No puedes cambiar una ley/);
  assert.match(t.body, /Imagine you're twelve/, 'el bloque 3 sí entra');
  assert.deepEqual(porBloque(t.trans), porBloque(t.body), 'el Flip cuadra');
});

test('la corrección V4: sin el texto en el aparato, la bandera no se marca; con el guion nuevo, no cambia nada', () => {
  const m = correrV4({ texts: [{ id: 'txt_tiktok3', body: 'x', trans: 'x' }] });
  assert.equal(m._tiktok4V4, undefined, 'si el texto llega después (de la nube), la corrección tiene que poder correr');
  const n = correrV4({ texts: [{ id: 'txt_tiktok4', body: t4.body, trans: t4.trans }] });
  assert.equal(n.texts[0].body, t4.body, 'no mete los bloques nuevos dos veces');
  assert.equal(n.texts[0].trans, t4.trans);
});

// ── Video 5: su rutina de la mañana (10 de diciembre) ──────────────────────

// Su texto y su traducción, tal cual los mandó.
const SUYO_V5_EN = "Good morning, guys! Welcome to my morning routine… in English!\n\nThe first thing I do every morning? Make my bed.\n\nThen I brush my teeth and do my skincare: a little moisturizer… and sunscreen.\n\nFor breakfast, I make scrambled eggs with plantain. Nothing fancy… but I love it.\n\nBefore I leave, I pack my food for the day.\n\nOkay, I'm ready! I'm going to the gym right now. Oh, and this is my brother's cat… he's not a morning person either.\n\nSometimes I go to the gym on my scooter. It's fast… and it wakes me up.\n\nToday is leg day… and it's killing me.\n\nAfter the gym, I open my shop… and take Kylie out. She's the boss here.\n\nFor the rest of the morning, I clean, organize the shop, and help my customers… and that's my morning!";
const SUYO_V5_ES = "¡Buenos días, chicos! Bienvenidos a mi rutina de la mañana… ¡en inglés!\n\n¿Lo primero que hago todas las mañanas? Tender la cama.\n\nLuego me cepillo los dientes y me hago el skincare: un poco de crema hidratante… y protector solar.\n\nDe desayuno hago huevos revueltos con plátano. Nada del otro mundo… pero me encanta.\n\nAntes de salir, empaco mi comida del día.\n\n¡Listo, ya estoy! Me voy para el gimnasio ahora mismo. Ah, y este es el gato de mi hermano… él tampoco es de madrugar.\n\nA veces voy al gimnasio en mi scooter. Es rápido… y me despierta.\n\nHoy toca pierna… y me está matando.\n\nDespués del gimnasio abro mi local… y saco a Kylie. Ella es la que manda aquí.\n\nEl resto de la mañana limpio, organizo el local y atiendo a mis clientes… ¡y esa es mi mañana!";

test('el video 5 está en la semilla, tal cual lo mandó, con su traducción', () => {
  assert.ok(t5, 'falta txt_tiktok5');
  assert.equal(t5.title, 'TikTok · Video 5');
  assert.deepEqual(t5.wh, [], 'sin preguntas WH: es un guion para leer en voz alta');
  assert.equal(t5.body, SUYO_V5_EN, 'su texto, sin cambiarle una palabra');
  assert.equal(t5.trans, SUYO_V5_ES, 'su traducción, sin cambiarle una palabra');
});

test('el video 5: 10 bloques y 17 frases en cada idioma (el Flip cuadra bloque por bloque)', () => {
  assert.equal(t5.body.split(/\n\n/).length, 10);
  assert.equal(t5.trans.split(/\n\n/).length, 10);
  assert.equal(splitSentences(t5.body).length, 17, 'los "…" no parten frase');
  assert.equal(splitSentences(t5.trans).length, 17, 'ni los "…¡" del español');
  const porBloque = x => x.split(/\n\n/).map(b => splitSentences(b).length);
  assert.deepEqual(porBloque(t5.trans), porBloque(t5.body));
});

test('el video 5 no entra al repaso por unidad', () => {
  const { textInReview } = h.ejecutar(
    `let _unidadesTextoEnRepaso = [1,2,3,4,5,6,7,8,9,10];
     ${h.extraerFuncion('textInReview')} return { textInReview };`, {});
  assert.equal(textInReview(t5), false);
});

test('el video 5 se entrega subiendo SEED_VERSION a 20', () => {
  const m = fuente.match(/const SEED_VERSION = (\d+);/);
  assert.ok(m && Number(m[1]) >= 20, 'con 19, quien ya tiene el video 4 nunca recibe el 5');
});

// ── Video 6: no esperar al 1 de enero (guion del 26 de diciembre) ──────────

// Su texto, tal cual lo mandó (sin las etiquetas "A cámara" / "Voz en off").
const SUYO_V6_EN = "This year was hard, I know. But January 1st won't change your life.\n\nNothing changes at midnight. A new year is just a new date. You change when you decide to.\n\nMaybe this year you felt lost. Maybe you stopped. Maybe you thought you weren't good enough.\n\nThat doesn't mean you failed. You're not behind. You're still here, and that counts.\n\nSo don't make a list of twenty goals. Choose one thing, and do it a little every day.\n\nDon't wait for January 1st. Start today.";

test('el video 6 está en la semilla, tal cual lo mandó, con traducción', () => {
  assert.ok(t6, 'falta txt_tiktok6');
  assert.equal(t6.title, 'TikTok · Video 6');
  assert.deepEqual(t6.wh, [], 'sin preguntas WH: es un guion para leer en voz alta');
  assert.equal(t6.body, SUYO_V6_EN, 'su texto, sin cambiarle una palabra');
  assert.doesNotMatch(t6.body, /cámara|Voz en off/, 'las etiquetas de las tomas no se dicen');
  assert.ok(t6.trans && t6.trans.length > 300, 'con la traducción al español');
});

test('el video 6: 6 bloques y 15 frases en cada idioma (el Flip cuadra bloque por bloque)', () => {
  assert.equal(t6.body.split(/\n\n/).length, 6);
  assert.equal(t6.trans.split(/\n\n/).length, 6);
  assert.equal(splitSentences(t6.body).length, 15);
  assert.equal(splitSentences(t6.trans).length, 15);
  const porBloque = x => x.split(/\n\n/).map(b => splitSentences(b).length);
  assert.deepEqual(porBloque(t6.trans), porBloque(t6.body));
});

test('el video 6 no entra al repaso por unidad', () => {
  const { textInReview } = h.ejecutar(
    `let _unidadesTextoEnRepaso = [1,2,3,4,5,6,7,8,9,10];
     ${h.extraerFuncion('textInReview')} return { textInReview };`, {});
  assert.equal(textInReview(t6), false);
});

test('el video 6 se entrega subiendo SEED_VERSION a 21', () => {
  const m = fuente.match(/const SEED_VERSION = (\d+);/);
  assert.ok(m && Number(m[1]) >= 21, 'con 20, quien ya tiene el video 5 nunca recibe el 6');
});

// El del 20 de diciembre, tal cual se publicó en el #131.
const V6_ANTES_EN = "You're not lazy. You're just waiting for the wrong thing: to feel obsessed. But nobody starts obsessed.\n\nFirst comes motivation. It's the moment you think, \"I want that.\" For me, it was English. But motivation doesn't last. Use it to start, not to keep going.\n\nThat's what discipline is for. Don't wait to feel like it. Put it in your schedule: same days, same time, no excuses.\n\nAnd if you stop, that's okay. Just don't stay there. Come back.\n\nThen the results come, small at first. You see it's working, and you want more. That's obsession. It comes at the end, not at the beginning.\n\nSo motivation gets you in, discipline keeps you there, and obsession comes with results. Stop waiting. Just start.";
const V6_ANTES_ES = "No eres perezoso. Solo estás esperando lo que no es: sentirte obsesionado. Pero nadie empieza obsesionado.\n\nPrimero llega la motivación. Es el momento en que piensas: \"Quiero eso.\" Para mí, fue el inglés. Pero la motivación no dura. Úsala para empezar, no para seguir.\n\nPara eso está la disciplina. No esperes a tener ganas. Ponlo en tu horario: los mismos días, a la misma hora, sin excusas.\n\nY si paras, está bien. Eso sí, no te quedes ahí. Vuelve.\n\nLuego llegan los resultados, pequeños al principio. Ves que está funcionando y quieres más. Eso es la obsesión. Llega al final, no al principio.\n\nAsí que la motivación te hace arrancar, la disciplina te mantiene ahí y la obsesión llega con los resultados. Deja de esperar. Solo empieza.";
const correrV6 = correr('_tiktok6V2');

test('el video 6 anterior se reemplaza por el nuevo en su aparato, en los dos idiomas', () => {
  const m = correrV6({ texts: [{ id: 'txt_tiktok6', body: V6_ANTES_EN, trans: V6_ANTES_ES, lookups: { lazy: 'perezoso' } }] });
  assert.equal(m.texts[0].body, t6.body);
  assert.equal(m.texts[0].trans, t6.trans);
  assert.deepEqual(m.texts[0].lookups, { lazy: 'perezoso' });
  assert.equal(m._tiktok6V2, true);
});

test('el video 6: si él lo editó no se toca, y sin el texto la bandera no se marca', () => {
  const body = V6_ANTES_EN + ' Go!';
  assert.equal(correrV6({ texts: [{ id: 'txt_tiktok6', body, trans: V6_ANTES_ES }] }).texts[0].body, body);
  assert.equal(correrV6({ texts: [{ id: 'txt_tiktok6', body: V6_ANTES_EN, trans: 'mía' }] }).texts[0].body, V6_ANTES_EN);
  assert.equal(correrV6({ texts: [] })._tiktok6V2, undefined);
});
