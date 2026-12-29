/**
 * Call Mari: la llamada en vivo (28 de diciembre).
 *
 * "Quisiera como una llamada… quiero que se sienta real." El sonido y la red
 * son de mentira aquí; lo que se cuida es lo que le dolería: que la clave salga
 * de su aparato, que el micrófono quede abierto, que se pierda lo que dijo o
 * que le corrijan algo que no dijo.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const FUN = h.fuente().match(/^(?:async )?function (call[A-Z]\w*)\(/gm).map(x => x.match(/(call\w*)\(/)[1]);
const CONST = h.fuente().match(/^const CALL_\w+ = .*$/gm).join('\n');

function montar({ clave = 'AQ.secreta', informe, ok = true, calls } = {}) {
  const almacen = h.almacenFalso(clave ? { devlearn_geminikey: clave } : {});
  const reloj = { t: 1e12 }, enviados = [], pedidos = [], avisos = [], sueltos = [], anotados = [];
  const state = { calls, units: {} };
  class Fecha extends Date { static now() { return reloj.t; } }
  const campo = { value: '', style: {}, classList: { toggle() {} } };
  const env = {
    state, localStorage: almacen, Date: Fecha, todayLocal: () => '2026-12-28', recordStudyDate() {}, save() { state.guardado = (state.guardado || 0) + 1; },
    toast: x => avisos.push(x), renderCall() {}, confirmAction() {}, escapeHtml: x => String(x), navigator: {}, atob, btoa, TextDecoder,
    getUnitVocab: u => u.vocab || [], getUnitGrammar: u => u.grammar || [], getUnitSpeakingPrompts: u => u.prompts || [], unidadDelPlan: () => null,
    document: { getElementById: id => (id === 'call-content' || id === 'call-full' ? null : campo) },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    window: { scrollTo() {} },
    fetch: async (u, o) => { pedidos.push([u, o]); return { ok, status: ok ? 200 : 401, text: async () => '{"error":{"message": "API key not valid."}}' }; },
    anotarFallosMari: L => anotados.push(...L), falloId: (a, b) => a + '|' + b,
    AIService: { _parseClaudeJSON: JSON.parse, async _callClaude(o) { pedidos.push(['claude', o]); if (informe instanceof Error) throw informe; return JSON.stringify(informe || { errores: [] }); } },
  };
  const f = h.ejecutar(`${CONST}
    let _call = null, _callVista = null, _callUnidad = null, _callError = '', _callPide = '', _callMal = '';
    ${FUN.map(h.extraerFuncion).join('\n')}
    return { CALL_TOPE, ${FUN.join(', ')}, poner: x => { _call = x; }, ver: () => _call, mal: () => [_callMal, _callError] };`, env);
  const viva = (extra = {}) => {
    const c = { id: 'c1', unidad: 'b1_1', lineas: [], fuentes: new Set(), sigue: 0, tope: f.CALL_TOPE, turnoMari: false, mudo: false, ini: reloj.t,
      ctx: { currentTime: 0, close() { sueltos.push('ctx'); } }, mic: { getTracks: () => [{ stop() { sueltos.push('mic'); } }] },
      ws: { readyState: 1, send: t => enviados.push(JSON.parse(t)), close() { sueltos.push('ws'); } }, ...extra };
    f.poner(c); return c;
  };
  return { ...f, anotados, state, almacen, reloj, enviados, pedidos, avisos, sueltos, viva, campo, pasar: s => { reloj.t += s * 1000; } };
}
const oye = (m, c, text) => m.callMensaje(c, { serverContent: { inputTranscription: { text } } });
const dice = (m, c, text) => m.callMensaje(c, { serverContent: { outputTranscription: { text } } });
const fin = (m, c) => m.callMensaje(c, { serverContent: { turnComplete: true } });
const LARGO = 'I have 25 years and I work with my brother every day of the week';

test('la clave de Gemini vive solo en el aparato: ni en el estado ni en el código', async () => {
  const m = montar({ clave: '' });
  m.campo.value = ' AQ.secreta ';
  await m.callGuardarClave();
  assert.equal(m.almacen.getItem('devlearn_geminikey'), 'AQ.secreta');
  assert.ok(!JSON.stringify(m.state).includes('AQ.secreta'));
  assert.ok(!m.pedidos[0][0].includes('AQ.secreta'), 'al probarla va en la cabecera, no en la dirección');
  assert.doesNotMatch(h.fuente(), /AQ\.[\w-]{20,}/);
  assert.match(h.fuente(), /const KEEP = new Set\(\[[^\]]*CALL_KEY/, 'liberar espacio no puede borrarla');
});

test('una clave mala no se guarda y dice por qué', async () => {
  const m = montar({ clave: '', ok: false });
  m.campo.value = 'mala';
  await m.callGuardarClave();
  assert.equal(m.almacen.getItem('devlearn_geminikey'), null);
  assert.match(m.mal()[1], /did not accept your key/);
});

test('cada fallo se explica: cuota, clave, modelo, micrófono', () => {
  const m = montar();
  assert.match(m.callMotivo(1011, 'You exceeded your current quota'), /free minutes/);
  assert.match(m.callMotivo(1008, 'API key not valid. Please pass a valid API key.'), /did not accept your key/);
  assert.match(m.callMotivo(1008, 'models/x is not found for API version v1beta'), /not available for your key/);
  assert.match(m.callMotivo('mic', ''), /microphone/);
  assert.match(m.callMotivo(1006, ''), /1006/);
});

test('el sonido: 48 y 44,1 kHz pasan a 16 kHz en 40 ms exactos, y va y vuelve igual', () => {
  const m = montar();
  for (const rate of [48000, 44100, 16000]) assert.equal(m.callA16k(new Float32Array(rate / 25), rate).length, 640);
  assert.deepEqual([...m.callA16k(new Float32Array([1, 1, 1, -1, -1, -1, 2, 2, 2]), 48000)], [32767, -32768, 32767]);
  const v = m.callDeB64(m.callB64(new Int16Array([0, 16384, -16384, -32768])));
  assert.deepEqual([...v], [0, 0.5, -0.5, -1]);
});

test('lo dicho queda en orden, aunque lo de él llegue cuando ella ya contesta', () => {
  const m = montar(), c = m.viva();
  dice(m, c, 'Hi! '); dice(m, c, 'How are you?'); fin(m, c);
  oye(m, c, 'I am'); dice(m, c, 'Great!'); oye(m, c, ' fine <noise>'); fin(m, c);
  dice(m, c, 'And work?'); fin(m, c);
  assert.deepEqual(c.lineas.map(l => [l.q, l.t.trim()]), [['mari', 'Hi! How are you?'], ['yo', 'I am fine'], ['mari', 'Great!'], ['mari', 'And work?']]);
});

test('si él la interrumpe, ella se calla', () => {
  const m = montar(), c = m.viva();
  let paradas = 0;
  c.fuentes.add({ stop() { paradas++; } }).add({ stop() { paradas++; } });
  c.sigue = 9;
  m.callMensaje(c, { serverContent: { interrupted: true } });
  assert.equal(paradas, 2);
  assert.equal(m.callMariHabla(c), false);
});

test('avisa una sola vez a los 8 minutos y cuelga antes de los 10', () => {
  const m = montar(), c = m.viva();
  oye(m, c, LARGO);
  const avisos = () => m.enviados.filter(x => /about one minute/.test(x.realtimeInput.text)).length;
  m.pasar(470); m.callTic(c); assert.equal(avisos(), 0);
  m.pasar(12); m.callTic(c); m.callTic(c); assert.equal(avisos(), 1);
  m.pasar(90); m.callTic(c);
  assert.equal(m.ver(), null);
  assert.ok(m.state.calls.c1.seg < 600);
});

test('si Google avisa que va a cortar, se despide y termina antes', () => {
  const m = montar(), c = m.viva();
  oye(m, c, LARGO); m.pasar(100);
  m.callMensaje(c, { goAway: { timeLeft: '50s' } });
  m.callTic(c);
  assert.equal(m.enviados.length, 1);
  m.pasar(48); m.callTic(c);
  assert.equal(m.ver(), null);
});

test('colgar suelta el micrófono, la conexión y el sonido, y guarda lo dicho', () => {
  const m = montar(), c = m.viva();
  dice(m, c, 'Hi!'); fin(m, c); oye(m, c, LARGO);
  m.pasar(65);
  m.callColgar();
  assert.deepEqual(m.sueltos.sort(), ['ctx', 'mic', 'ws']);
  assert.equal(m.state.calls.c1.seg, 65);
  assert.deepEqual(m.state.calls.c1.lineas[1], { q: 'yo', t: LARGO });
  assert.ok(m.state.guardado);
});

test('si no dijo nada no queda una llamada vacía, y si dijo poco no se revisa', () => {
  const m = montar();
  dice(m, m.viva(), 'Hello?'); m.callColgar();
  assert.equal(m.state.calls, undefined);
  assert.ok(m.sueltos.includes('mic'));
  oye(m, m.viva(), 'Hello Mari'); m.callColgar();
  assert.ok(m.state.calls.c1);
  assert.equal(m.pedidos.length, 0);
});

test('solo se muestran errores que él dijo, y como mucho 3', () => {
  const m = montar();
  const L = [{ q: 'mari', t: 'I goed home' }, { q: 'yo', t: 'I have 25 years, and she don\'t like. I am agree. It depends of my brother.' }];
  const e = (dijo, mejor) => ({ dijo, mejor, por: 'x' });
  const r = m.callLimpiarInforme({ errores: [e('I goed home', 'I went home'), e('I have 25 years', 'I have 25 years.'), e('i have 25 years', 'I am 25'), e("she don't like", "she doesn't like it"), e('I am agree', 'I agree'), e('depends of', 'depends on')] }, L);
  assert.deepEqual(r.errores.map(x => x.mejor), ['I am 25', "she doesn't like it", 'I agree']);
  assert.deepEqual(m.callLimpiarInforme(null, L).errores, []);
});

test('si la revisión falla, la llamada queda y se puede volver a pedir', async () => {
  const lineas = [{ q: 'yo', t: LARGO }];
  const m = montar({ informe: new Error('OVERLOADED'), calls: { c1: { at: 1, lineas, informe: null } } });
  await m.callInforme('c1');
  assert.equal(m.state.calls.c1.informe, null);
  assert.match(m.mal()[0], /The call is saved/);
  await m.callInforme('c1');
  assert.equal(m.pedidos.length, 2);
});

test('Mari sabe la unidad y los errores de la última vez, y no corrige durante la llamada', () => {
  const m = montar();
  const u = { uid: 1, lid: 'b1', title: 'Making New Friends', batches: [{ topics: ['personality'] }], vocab: [{ word: 'get along' }, { word: 'What is…?', type: 'question' }], grammar: [{ title: 'Gerunds' }], prompts: ['Describe a friend.'] };
  const g = m.callGuion(u, 'Ana', [{ dijo: 'I am agree', mejor: 'I agree' }]);
  for (const x of ['Making New Friends', 'personality', 'get along', 'Gerunds', 'Describe a friend.', 'Ana', 'said "I am agree" instead of "I agree"', 'Never correct mistakes during the call']) assert.ok(g.includes(x), x);
  assert.ok(!g.includes('What is…?'));
  assert.doesNotMatch(m.callGuion(null, '', []), /undefined|LAST CALL/);
});

test('guarda 40 llamadas, y lo dicho solo de las 8 últimas', () => {
  const calls = {};
  for (let i = 0; i < 45; i++) calls['v' + i] = { at: i, lineas: [{ q: 'yo', t: 'x' }], informe: { errores: [] } };
  const m = montar({ calls });
  oye(m, m.viva(), 'Hello Mari'); m.callColgar();
  const L = m.callLista();
  assert.equal(L.length, 40);
  assert.equal(L[0].id, 'c1');
  assert.equal(L.filter(x => x.lineas.length).length, 8);
});

test('salir de la pantalla o cerrar la app cuelga', () => {
  assert.match(h.extraerFuncion('navigate'), /if \(page !== 'call'\) callColgar\(\);/);
  assert.match(h.fuente(), /window\.addEventListener\('pagehide', \(\) => callColgar\(\)\);/);
});

test('se nota que la unidad se puede escoger: con título y flecha', () => {
  const r = h.extraerFuncion('renderCall');
  assert.match(r, /<label[^>]*for="call-unidad">What do you want to talk about\?/);
  assert.match(r, /call-elige"><select id="call-unidad"/);
  assert.match(h.fuente(), /\.call-elige::after \{ content: '▾'/);
});

test('habla fácil de entrada, con límites y ejemplos; Normal solo si él lo escoge', () => {
  const m = montar();
  assert.equal(m.callNivel(), 'easy');
  const facil = m.callGuion(null, '', [], m.callNivel());
  assert.match(facil, /VERY slowly/);
  assert.match(facil, /8 words or fewer/);
  assert.match(facil, /Too hard: "How have you been doing lately\?"/);
  m.callPonerNivel('normal');
  assert.equal(m.callNivel(), 'normal');
  assert.doesNotMatch(m.callGuion(null, '', [], m.callNivel()), /8 words or fewer/);
  assert.match(h.extraerFuncion('callLlamar'), /callGuion\([^\n]*callNivel\(\)\)/, 'la llamada usa el nivel que escogió');
});

test('si se pierde, un botón le pide repetir más fácil y corta lo que venía diciendo', () => {
  const m = montar(), c = m.viva();
  let paradas = 0;
  c.fuentes.add({ stop() { paradas++; } });
  m.callMasFacil();
  assert.equal(paradas, 1);
  assert.match(m.enviados[0].realtimeInput.text, /slower and with easier words/);
  assert.match(h.extraerFuncion('callPantalla'), /'callMasFacil\(\)'/);
});

test('la pantalla completa se quita al colgar y la boca deja de moverse', () => {
  const f = h.extraerFuncion('callSoltar');
  assert.match(f, /cancelAnimationFrame\(c\.cuadro\)/);
  assert.match(f, /callQuitarPantalla\(\);/);
  assert.match(h.extraerFuncion('callBoca'), /if \(_call !== c \|\| !g\) return;/);
});

test('lo que estaba bien pero suena raro va aparte, y no se le pregunta después', async () => {
  const mal = { dijo: 'I have 25 years', mejor: 'I am 25 years old', por: 'x' }, raro = { dijo: "I'm in my bed", mejor: "I'm in bed", por: 'y' };
  const lineas = [{ q: 'yo', t: "I have 25 years and I'm in my bed right now with my dog" }];
  const m = montar({ informe: { errores: [mal], natural: [mal, raro, { dijo: 'no lo dije', mejor: 'z' }] }, calls: { c1: { at: 1, lineas, informe: null } } });
  await m.callInforme('c1');
  const i = m.state.calls.c1.informe;
  assert.deepEqual(i.errores.map(e => e.dijo), ['I have 25 years']);
  assert.deepEqual(i.natural.map(e => e.dijo), ["I'm in my bed"]);
  assert.deepEqual(m.anotados.map(e => e.dijo), ['I have 25 years']);
});

test('a la IA se le pide marcar solo errores de verdad, y un conector que él no usó', async () => {
  const m = montar({ calls: { c1: { at: 1, lineas: [{ q: 'yo', t: LARGO }], informe: null } } });
  await m.callInforme('c1');
  const p = m.pedidos[0][1].messages[0].content;
  assert.match(p, /would an English teacher mark it wrong in an exam\?/);
  assert.match(p, /which connectors the STUDENT already used[\s\S]*DIFFERENT one/);
});

test('quitar uno que no era error lo saca del informe y de los que vuelven', () => {
  const e = (dijo, mejor) => ({ dijo, mejor, por: '' });
  const m = montar({ calls: { c1: { at: 1, lineas: [], informe: { errores: [e('a', 'b'), e('c', 'd')] } } } });
  m.state.fallos = { 'a|b': {}, 'c|d': {} };
  m.callQuitarError('c1', 1);
  assert.deepEqual(m.state.calls.c1.informe.errores.map(x => x.dijo), ['a']);
  assert.deepEqual(Object.keys(m.state.fallos), ['a|b']);
  m.callQuitarError('c1', 7);
  assert.ok(m.state.guardado);
});

test('en Easy espera más antes de contestar, y no le termina la frase', () => {
  const m = montar(), pausa = n => m.callSetup('x', n).setup.realtimeInputConfig.automaticActivityDetection.silenceDurationMs;
  assert.ok(pausa('easy') >= 2000, 'con 1,4 segundos lo cortó pensando');
  assert.ok(pausa('normal') < pausa('easy'));
  assert.match(m.callGuion(null, '', []), /not finished[\s\S]*Take your time[\s\S]*do not finish the sentence/);
  assert.match(h.extraerFuncion('callConectar'), /callSetup\(guion, callNivel\(\)\)/);
});

test('con una unidad vuelve siempre a sus temas; hablando de todo, no', () => {
  const m = montar(), u = { lid: 'a2', uid: 6, title: 'Living with Technology', batches: [] };
  assert.match(m.callGuion(u, '', []), /most of your questions must be about it[\s\S]*come back to a topic of the unit/);
  assert.doesNotMatch(m.callGuion(null, '', []), /come back to a topic/);
});

test('la llamada escrita no trae los guiones bajos de la transcripción', () => {
  const m = montar(), c = m.viva();
  dice(m, c, 'Take your time.'); dice(m, c, '__');
  assert.equal(c.lineas[0].t, 'Take your time.');
});

test('el informe no felicita una frase que tiene un error, ni le cambia la idea', async () => {
  const m = montar({ calls: { c1: { at: 1, seg: 60, lineas: [{ q: 'yo', t: LARGO }] } } });
  await m.callInforme('c1');
  const pide = m.pedidos.find(x => x[0] === 'claude')[1].messages[0].content;
  assert.match(pide, /never praise a sentence that has one of the errores/);
  assert.match(pide, /Keep their meaning and their words/);
});

test('"Copy for Claude" lleva los errores, el consejo y la llamada entera', () => {
  const m = montar(), txt = m.callParaCopiar({ seg: 175, date: '2026-12-28', unidad: '',
    lineas: [{ q: 'mari', t: 'Do you read? ' }, { q: 'yo', t: ' I love read books.' }],
    informe: { errores: [{ dijo: 'I love read', mejor: 'I love reading', por: 'Va con -ing.' }], natural: [{ dijo: 'a', mejor: 'b', por: '' }], bien: 'muy bien', consejo: 'usa so' } });
  assert.match(txt, /^Mi llamada con Mari\n2:55 · .*2026-12-28\n\nERRORES\n- I love read → I love reading\n  \(Va con -ing\.\)/);
  assert.match(txt, /SUENA MÁS NATURAL\n- a → b\n\nBIEN: muy bien\nCONSEJO: usa so\n\nLA LLAMADA\nMari: Do you read\?\nYo: I love read books\.$/);
  const sin = m.callParaCopiar({ seg: 5, date: 'x', unidad: '', lineas: [{ q: 'yo', t: 'Hi' }] });
  assert.match(sin, /SIN REVISAR/);
  assert.doesNotMatch(sin, /ninguno|undefined/, 'sin revisar no es lo mismo que sin errores');
});
