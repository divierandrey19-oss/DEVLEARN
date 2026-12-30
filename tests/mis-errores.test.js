/**
 * "Fix my mistakes": los errores vuelven hasta que ya no los hace (28 de diciembre).
 *
 * Un error se veía y se perdía. Aquí se cuida que se recojan todos y una sola
 * vez, que vuelvan cuando toca, que la app no le ponga mal algo que está bien y
 * que no se le junten decenas en un día.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const FUN = ['enDias', 'falloId', 'anotarFallo', 'anotarFalloDe', 'anotarFallosMari', 'anotarFallosExamen', 'traerFallosViejos', 'fallosPendientes', 'fallosDeHoy',
  'fallosArreglados', 'fallosDelPlan', 'calificarFallo', 'falloAbre', 'falloBien', 'falloEmpezar', 'falloResponder', 'falloGuardar', 'falloTambienVale', 'falloSeguir', 'falloOrigen',
  'falloCuando', 'renderFallos', 'falloFin', 'falloNumeros', 'falloVoz', 'falloCallar', 'falloHablar', 'falloEscribir', 'falloQuitar', 'mariSVG', 'callReloj', 'explicaTarjeta', 'explicaBien', 'comparaRespuesta', 'smartCheck', 'escapeHtml', 'dateLocal'];
const CONST = h.fuente().match(/^const FALLOS?_\w+ = .*$/gm).join('\n');

function montar(state = {}, voz = null) {
  const reloj = { hoy: '2026-12-28' }, c = { innerHTML: '' };
  Object.assign(state, { stats: {}, units: state.units || {} });
  const f = h.ejecutar(`${CONST} let _fallos = null, _oye = null; ${FUN.map(h.extraerFuncion).join('\n')} return { ${FUN.join(', ')}, ronda: () => _fallos, oye: () => _oye };`, {
    state, current: { lid: 'b1', uid: 1 }, todayLocal: () => reloj.hoy, save() { state.guardado = true; }, toast() {}, recordStudyDate() {}, Sound: { correct() {}, wrong() {} },
    ponerExplica() {}, window: { scrollTo() {}, SpeechRecognition: voz }, document: { getElementById: id => (id === 'fallos-content' ? c : null) },
  });
  const uno = (q, buena, mas = {}) => { f.anotarFallo({ de: 'ejercicio', tipo: 'gap', q, buena, suya: 'x', ...mas }); return f.falloId(q, buena); };
  return { ...f, state, reloj, c, uno };
}

test('vuelve mañana; si acierta, a los 3 días y a los 7; a la tercera queda arreglado', () => {
  const m = montar(), id = m.uno('She ___ here.', 'works'), v = () => m.state.fallos[id];
  assert.equal(v().toca, '2026-12-29', 'hoy ya vio la respuesta');
  assert.deepEqual([...m.fallosPendientes(m.state.fallos, '2026-12-28')], []);
  let f = m.calificarFallo(v(), true, '2026-12-29');
  assert.equal(f.toca, '2027-01-01', 'pasa bien de año');
  f = m.calificarFallo(f, true, '2027-01-01');
  assert.equal(f.toca, '2027-01-08');
  f = m.calificarFallo(f, true, '2027-01-08');
  assert.equal(f.hecho, '2027-01-08');
  assert.equal(f.q, undefined, 'el arreglado no pesa');
  assert.equal(m.fallosArreglados({ a: f }), 1);
});

test('si falla, vuelve mañana y empieza de cero', () => {
  const m = montar(), id = m.uno('She ___ here.', 'works');
  const f = m.calificarFallo(m.calificarFallo(m.state.fallos[id], true, '2026-12-29'), false, '2027-01-01');
  assert.deepEqual([f.paso, f.toca], [0, '2027-01-02']);
});

test('el mismo error es uno solo; repetirlo otro día lo pone de primero, y uno arreglado revive', () => {
  const m = montar();
  m.uno('Otro ___', 'a');
  const id = m.uno('She ___ here.', 'works');
  m.uno('she ___ here', 'Works');
  assert.equal(Object.keys(m.state.fallos).length, 2);
  assert.equal(m.state.fallos[id].veces, 1, 'el mismo día no cuenta doble');
  m.reloj.hoy = '2026-12-29';
  m.uno('She ___ here.', 'works');
  assert.equal(m.fallosPendientes(m.state.fallos, '2026-12-30')[0], id);
  m.state.fallos[id] = { hecho: '2026-12-29', at: 1 };
  m.uno('She ___ here.', 'works');
  assert.ok(!m.state.fallos[id].hecho);
  assert.equal(m.state.fallos[id].paso, 0);
});

test('5 al día; al volver a entrar, solo los que faltan', () => {
  const m = montar();
  for (let i = 0; i < 12; i++) m.uno(`frase ${i} ___`, 'ok');
  m.reloj.hoy = '2026-12-29';
  m.falloEmpezar();
  assert.equal(m.ronda().cola.length, 5);
  for (let i = 0; i < 2; i++) { m.falloResponder('ok'); m.falloSeguir(); }
  assert.equal(m.fallosDelPlan(m.state.fallos, '2026-12-29').detalle, '2 / 5 today · about 3 min');
  m.falloEmpezar();
  assert.equal(m.ronda().cola.length, 3);
  for (let i = 0; i < 3; i++) { m.falloResponder('mal'); m.falloSeguir(); }
  assert.deepEqual({ ...m.fallosDelPlan(m.state.fallos, '2026-12-29') }, { hecho: true, detalle: '5 / 5 today' });
  assert.match(m.c.innerHTML, /0 \/ 3[\s\S]*Tomorrow again/);
});

test('el orden: los que ya arregla, los que repite, los de Mari y los más recientes', () => {
  const m = montar(), f = (de, dia, mas = {}) => ({ de, dia, toca: dia, veces: 1, paso: 0, at: 1, ...mas });
  const F = { viejo: f('ejercicio', '2026-11-20'), ayer: f('ejercicio', '2026-12-27'), mari: f('mari', '2026-12-01'), repite: f('ejercicio', '2026-11-01', { veces: 3 }), sigue: f('ejercicio', '2026-11-02', { paso: 1 }), listo: { hecho: '2026-12-01' }, luego: f('mari', '2026-12-30') };
  assert.deepEqual([...m.fallosPendientes(F, '2026-12-28')], ['sigue', 'repite', 'mari', 'ayer', 'viejo']);
});

test('en el plan solo sale si hay algo pendiente, y con pocos la meta es menor', () => {
  const m = montar();
  assert.equal(m.fallosDelPlan(undefined, '2026-12-28'), null);
  m.uno('a ___', 'b');
  assert.equal(m.fallosDelPlan(m.state.fallos, '2026-12-28'), null, 'es de mañana');
  assert.equal(m.fallosDelPlan(m.state.fallos, '2026-12-29').detalle, '0 / 1 today · about 3 min');
});

test('fallar otra vez en el ejercicio, el mismo día que lo practicó, no le quita lo hecho', () => {
  const m = montar(), id = m.uno('a ___', 'b');
  m.state.fallos[id].visto = '2026-12-28';
  m.uno('a ___', 'b');
  assert.equal(m.fallosDeHoy(m.state.fallos, '2026-12-28'), 1);
});

test('una contracción no queda mal, y lo contrario no pasa', () => {
  const m = montar(), ok = (t, buena, tipo = 'fix', q = 'x') => m.falloBien(t, { buena, tipo, q });
  assert.ok(ok("I'm 25 years old", 'I am 25 years old'));
  assert.ok(ok('She does not like it.', "She doesn't like it"));
  assert.ok(ok("It’s mine", 'It is mine'));
  assert.ok(ok('works', 'works', 'gap', 'She ___ (work) here.'));
  assert.ok(ok('She works here', 'works', 'gap', 'She ___ (work) here.'));
  assert.ok(!ok("She doesn't works here", 'works', 'gap', 'She ___ (work) here.'));
  assert.ok(!ok("I'm not 25 years old", 'I am 25 years old'));
  assert.ok(ok("I'm 25 years old", 'I am twenty-five years old'));
  assert.ok(ok('We have 2 dogs and 30 cats', 'We have two dogs and thirty cats'));
  assert.ok(!ok('I am 52 years old', 'I am twenty-five years old'));
  assert.ok(!ok("my brother is car", "my brother's car"));
});

test('si su frase también vale, él lo dice y cuenta como buena, no como dos', () => {
  const m = montar(), id = m.uno('Vivo aquí', 'I live here', { tipo: 'tr' });
  m.reloj.hoy = '2026-12-29';
  m.falloEmpezar(); m.falloResponder('This is where I live');
  assert.match(m.c.innerHTML, /My answer is also correct/);
  assert.equal(m.state.fallos[id].toca, '2026-12-30');
  m.falloTambienVale();
  assert.deepEqual([m.state.fallos[id].paso, m.state.fallos[id].toca], [1, '2027-01-01']);
  m.falloSeguir();
  assert.match(m.c.innerHTML, /Perfect![\s\S]*1 \/ 1[\s\S]*Got it/);
});

test('las de Mari: lo que dijo y cómo se dice', () => {
  const m = montar();
  m.anotarFallosMari([{ dijo: 'I have 25 years', mejor: 'I am 25 years old', por: 'La edad va con be.' }], 'a2_6');
  m.reloj.hoy = '2026-12-29';
  m.falloEmpezar();
  assert.match(m.c.innerHTML, /📞 Your call with Mari · Dec 28/);
  assert.match(m.c.innerHTML, /You said: “I have 25 years”/);
  assert.ok(!m.c.innerHTML.includes('I am 25'), 'no puede salir la respuesta');
});

test('las del mini examen: solo las malas o en blanco, con la frase del texto', () => {
  const m = montar(), p = (q, correcta) => ({ q, correcta, prueba: 'frase de ' + q, opciones: ['uno', 'dos', 'tres'], por: ['a', 'b', 'c'] });
  m.anotarFallosExamen({ reading: { preguntas: [p('R1', 0), p('R2', 1)] }, listening: { preguntas: [p('L1', 2)] } }, { reading: [0, 2], listening: [] });
  const F = Object.values(m.state.fallos);
  assert.deepEqual(F.map(f => [f.q, f.buena, f.suya, f.cita]), [['R2', 'dos', 'tres', 'frase de R2'], ['L1', 'tres', '', 'frase de L1']]);
});

test('en las de opciones siempre hay una que acierta', () => {
  const m = montar();
  const id = m.uno('Choose', 'in confidence', { tipo: 'mc', opciones: ['In confidence.', 'in friendship'] });
  const f = Object.values(m.state.fallos)[0];
  assert.ok(f.opciones.includes(f.buena), f.buena);
  m.uno('Choose 2', 'zzz', { tipo: 'mc', opciones: ['a', 'b'] });
  const g = Object.values(m.state.fallos)[1];
  assert.deepEqual([g.opciones, g.tipo], [undefined, 'gap']);
});

test('los que ya guardaba cada unidad entran una vez, para hoy', () => {
  const viejo = { type: 'fill_blank', question: "He's a lot ___ than me.", answer: 'heavier', failedAt: '2026-11-20T10:00:00Z' };
  const m = montar({ units: { a2_4: { failedExercises: [viejo, { question: 'sin respuesta' }] } } });
  assert.equal(m.traerFallosViejos(), true);
  assert.equal(m.fallosPendientes(m.state.fallos, '2026-12-28').length, 1);
  m.state.fallos = {};
  assert.equal(m.traerFallosViejos(), false);
  assert.equal(Object.keys(m.state.fallos).length, 0);
  const vacio = montar();
  vacio.traerFallosViejos();
  assert.ok(!vacio.state.fallosTraidos, 'en un aparato vacío espera a que lleguen las unidades');
});

test('no se juntan sin fin: 150 pendientes, y salen los más viejos', () => {
  const m = montar();
  for (let i = 0; i < 160; i++) { const id = m.uno(`f${i} ___`, 'ok'); m.state.fallos[id].at = i; }
  assert.equal(Object.keys(m.state.fallos).length, 150);
  assert.ok(!m.state.fallos[m.falloId('f0 ___', 'ok')]);
});

test('lo que él escribe no se vuelve HTML', () => {
  const m = montar();
  m.uno('a <i>b</i> ___', 'ok');
  m.reloj.hoy = '2026-12-29';
  m.falloEmpezar(); m.falloResponder('"><img src=x>');
  assert.doesNotMatch(m.c.innerHTML, /<img|<i>b/);
});

test('se recogen en cada sitio donde se falla', () => {
  assert.match(h.extraerFuncion('mostrarError'), /anotarFalloDe\(fb, suya, buena, nota\);/);
  assert.equal(h.extraerFuncion('checkGrammarDrill').match(/anotarFalloDe\(fb, userText, answer\)/g).length, 3);
  assert.match(h.extraerFuncion('callInforme'), /anotarFallosMari\(ahora\.informe\.errores, ahora\.unidad\)/);
  assert.match(h.extraerFuncion('meTerminar'), /anotarFallosExamen\(e, miniEx\.resp\)/);
});

/* Un reconocimiento de voz de mentira: `dice` entrega lo que "oyó". */
function conVoz() {
  const V = [];
  class R { constructor() { V.push(this); } start() { this.activo = true; } stop() { this.onend && this.onend(); } abort() { this.abortado = true; } }
  const m = montar({}, R), id = m.uno('I have 25 years', 'I am 25 years old', { de: 'mari', tipo: 'fix' });
  m.reloj.hoy = '2026-12-29';
  m.falloEmpezar();
  const dice = (...formas) => { const v = V[V.length - 1]; if (formas.length) v.onresult({ results: [Object.assign(formas.map(transcript => ({ transcript })), { isFinal: true })] }); v.onend && v.onend(); };
  return { ...m, id, V, dice, f: () => m.state.fallos[id] };
}

test('contesta hablando: si lo dijo bien, pasa solo, aunque el celular lo oiga de varias formas', () => {
  const m = conVoz();
  assert.match(m.c.innerHTML, /Tap and speak[\s\S]*I can't speak now/);
  m.falloHablar();
  assert.equal(m.V[0].lang, 'en-US');
  m.dice('I and 25 years old', "I'm 25 years old");
  assert.equal(m.f().paso, 1);
  assert.match(m.c.innerHTML, /That's it!/);
});

test('si oyó otra cosa, no cuenta como error hasta que él diga que sí', () => {
  const m = conVoz();
  m.falloHablar(); m.dice('I am 25 ears old');
  assert.equal(m.f().visto, undefined, 'pudo ser el micrófono');
  assert.match(m.c.innerHTML, /“I am 25 ears old”[\s\S]*Try again[\s\S]*Yes, I said that/);
  m.falloHablar(); m.dice('I am 25 years old');
  assert.equal(m.f().paso, 1);
});

test('si no se oyó nada, no hay micrófono o no hay internet, lo dice y puede escribir', () => {
  const m = conVoz();
  m.falloHablar(); m.dice();
  assert.match(m.c.innerHTML, /didn&#39;t hear anything/);
  m.falloHablar(); m.V[1].onerror({ error: 'not-allowed' }); m.V[1].onend();
  assert.match(m.c.innerHTML, /microphone is blocked[\s\S]*id="fallo-in"/);
  m.falloEscribir(false); m.falloHablar(); m.V[2].onerror({ error: 'network' }); m.V[2].onend();
  assert.match(m.c.innerHTML, /needs internet[\s\S]*id="fallo-in"/);
  assert.equal(m.f().visto, undefined);
});

test('escribir, seguir o salir apaga el micrófono', () => {
  const m = conVoz();
  m.falloHablar(); m.falloEscribir(true);
  assert.ok(m.V[0].abortado);
  assert.equal(m.oye(), null);
  assert.match(m.c.innerHTML, /id="fallo-in"/);
  assert.match(h.extraerFuncion('navigate'), /falloCallar\(\);\n  if \(page === 'fallos'\)/);
});

test('sin reconocimiento de voz en el navegador, se escribe', () => {
  const m = montar();
  m.uno('a ___', 'b'); m.reloj.hoy = '2026-12-29'; m.falloEmpezar();
  assert.match(m.c.innerHTML, /id="fallo-in"/);
  assert.doesNotMatch(m.c.innerHTML, /speak|Say it instead/);
});

test('tres seguidas se celebran', () => {
  const m = montar();
  for (let i = 0; i < 4; i++) m.uno(`f${i} ___`, 'ok');
  m.reloj.hoy = '2026-12-29'; m.falloEmpezar();
  for (let i = 0; i < 2; i++) { m.falloResponder('ok'); m.falloSeguir(); }
  m.falloResponder('ok');
  assert.match(m.c.innerHTML, /3 in a row!/);
});

test('uno de Mari que no era error se quita y sigue con el próximo', () => {
  const m = conVoz(), otro = m.uno('She ___ here', 'works');
  m.reloj.hoy = '2026-12-30';
  m.falloEmpezar();
  m.falloResponder('zzz');
  assert.match(m.c.innerHTML, /Not a mistake, or I didn't say it/);
  m.falloQuitar();
  assert.deepEqual(Object.keys(m.state.fallos), [otro]);
  assert.match(m.c.innerHTML, /She ___ here[\s\S]*Tap and speak/);
  assert.doesNotMatch(m.c.innerHTML, /Not a mistake/, 'los del libro no se quitan');
});
