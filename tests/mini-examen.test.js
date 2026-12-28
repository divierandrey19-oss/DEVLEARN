/**
 * El mini examen de reading y listening (28 de diciembre).
 *
 * El final internacional es el 30% de su nota y la app no practicaba lecturas ni
 * audios con preguntas. "Los textos que me aparecen no son cortos… tampoco
 * quiero algo fácil." Un examen mal hecho enseña mal: aquí se revisa que cada
 * respuesta tenga su frase en el texto, que todas las opciones estén
 * explicadas y que la correcta no se delate por ser la más larga.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const datos = fuente.match(/const MINI_EXAMENES = \[[\s\S]*?\n\];/)[0];
const EXAMENES = h.ejecutar(`${datos} return MINI_EXAMENES;`, {});
const palabras = t => t.split(/\s+/).length;
const texto = (e, s) => (s === 'reading' ? e.reading.parrafos.join(' ') : e.listening.turnos.map(t => t[1]).join(' '));

for (const e of EXAMENES) for (const s of ['reading', 'listening']) {
  test(`${e.id} ${s}: largo, con cada respuesta probada y cada opción explicada`, () => {
    assert.ok(palabras(texto(e, s)) >= 400, `${palabras(texto(e, s))} palabras: él pidió que no fuera corto`);
    assert.ok(e[s].preguntas.length >= 8);
    e[s].preguntas.forEach((p, i) => {
      assert.ok(texto(e, s).includes(p.prueba), `${i + 1}: la prueba no está en el texto`);
      assert.equal(p.por.length, p.opciones.length, `${i + 1}: falta explicar una opción`);
      assert.ok(p.por.every(x => x.length > 15));
      assert.equal(new Set(p.opciones).size, p.opciones.length);
      assert.ok(p.correcta >= 0 && p.correcta < p.opciones.length);
    });
  });
  test(`${e.id} ${s}: la correcta no se adivina ni por larga ni por la letra`, () => {
    const ps = e[s].preguntas;
    const larga = ps.filter(p => p.opciones[p.correcta].length === Math.max(...p.opciones.map(o => o.length))).length;
    assert.ok(larga <= ps.length / 2, `la correcta es la más larga en ${larga} de ${ps.length}`);
    const letras = ps[0].opciones.map((_, k) => ps.filter(p => p.correcta === k).length);
    assert.ok(Math.min(...letras) >= 2 && Math.max(...letras) <= Math.ceil(ps.length / 2), String(letras));
  });
  test(`${e.id} ${s}: la mitad o más exige entender, no encontrar un dato`, () => {
    const ps = e[s].preguntas;
    assert.ok(ps.filter(p => p.tipo !== 'Detail').length >= ps.length / 2);
  });
}

// ── Funcionando ─────────────────────────────────────────────────────────────

const e0 = EXAMENES[0];
const FUN = ['meDatos', 'meIntentos', 'meGuardar', 'meEnCurso', 'miniExamenDelPlan', 'meFaltan', 'meTerminar', 'meCalificar', 'meVoces', 'mePintarPlay', 'meAudioParar', 'meEscuchar', 'mePausar', 'meRelojParar'];

function montar({ falla = false, guardado } = {}) {
  const almacen = h.almacenFalso(guardado ? { devlearn_miniexam: JSON.stringify(guardado) } : {});
  const cola = [], dicho = [], avisos = [], state = {};
  const correr = (max = 5000) => { while (cola.length && max--) cola.shift()(); };
  const env = {
    state, localStorage: almacen, todayLocal: () => '2026-12-28', save() { state.guardado = true; }, recordStudyDate() {}, anotarFallosExamen() {},
    renderMiniExamen() {}, confirmAction: x => avisos.push(x), toast: x => avisos.push(x), pickVoice: () => ({ name: 'A', lang: 'en-US' }),
    speakableText: x => x, document: { getElementById: () => null }, clearTimeout() {}, clearInterval() {},
    setTimeout: (f, ms) => { if (ms < 4000) cola.push(f); return 1; },
    window: { scrollTo() {}, speechSynthesis: { getVoices: () => [{ name: 'A', lang: 'en-US' }], cancel() {}, speak(u) { dicho.push(u); cola.push(() => (falla ? u.onerror({}) : u.onend())); } } },
    SpeechSynthesisUtterance: function (t) { this.text = t; },
  };
  const f = h.ejecutar(`${datos} const ME_KEY = 'devlearn_miniexam', ME_ESCUCHAS = 2; let miniEx = null, _meAudio = 0, _meReloj = null;
    ${h.extraerFuncion('splitSentences')} ${FUN.map(h.extraerFuncion).join('\n')}
    return { ${FUN.join(', ')}, poner: x => { miniEx = x; }, ver: () => miniEx };`, env);
  return { ...f, state, almacen, dicho, avisos, correr };
}
const nuevo = (fase, resp = {}) => ({ id: e0.id, fase, resp: { reading: [], listening: [], ...resp }, seg: { reading: 60, listening: 0 }, escuchas: 0 });
const buenas = s => e0[s].preguntas.map(p => p.correcta);

test('se oye completo dos veces, con dos voces distintas, y no hay tercera', () => {
  const m = montar();
  m.poner(nuevo('listening'));
  m.meEscuchar(); m.meEscuchar(); m.correr();
  const una = m.dicho.length;
  assert.equal(m.dicho.map(u => u.text).join(' '), texto(e0, 'listening'));
  assert.equal(new Set(m.dicho.map(u => u.pitch)).size, 2, 'con una sola voz en el celular, se distinguen por el tono');
  m.meEscuchar(); m.correr(); m.meEscuchar(); m.correr();
  assert.equal(m.dicho.length, una * 2);
  assert.equal(m.ver().escuchas, 2);
});

test('si el audio no arranca, no le gasta una de las dos', () => {
  const m = montar({ falla: true });
  m.poner(nuevo('listening'));
  m.meEscuchar(); m.correr();
  assert.equal(m.ver().escuchas, 0);
  assert.ok(!m.ver().sonando);
});

test('salir en mitad del audio lo calla, y las respuestas quedan', () => {
  const m = montar();
  m.poner(nuevo('listening', { listening: [1, 2] }));
  m.meEscuchar();
  m.mePausar(); m.correr();
  assert.equal(m.dicho.length, 0);
  const g = m.meEnCurso();
  assert.deepEqual(g.resp.listening, [1, 2]);
  assert.equal(g.escuchas, 1);
  assert.ok(!g.sonando, 'al volver, el botón no puede quedar en Playing…');
});

test('si sale y vuelve a entrar, lo que venía sonando no sigue por su cuenta', () => {
  const m = montar();
  m.poner(nuevo('listening'));
  m.meEscuchar(); m.correr(4);
  const oidas = m.dicho.length;
  assert.ok(oidas > 0);
  m.mePausar();
  m.poner(m.meEnCurso()); m.correr();
  assert.equal(m.dicho.length, oidas);
});

test('si la app se cierra en mitad del audio, al volver puede usar la que le queda', () => {
  const m = montar();
  m.poner(nuevo('listening'));
  m.meEscuchar();
  m.poner(null);   // se cerró sin pasar por mePausar
  const g = m.meEnCurso();
  assert.ok(!g.sonando);
  assert.equal(g.escuchas, 1);
});

test('contestar todo con la misma letra da solo las que eran', () => {
  const m = montar();
  for (const k of [0, 1, 2]) {
    const resp = { reading: buenas('reading').map(() => k), listening: buenas('listening').map(() => k) };
    const bien = [...buenas('reading'), ...buenas('listening')].filter(c => c === k).length;
    assert.deepEqual(m.meCalificar(e0, resp), { aciertos: bien, total: 18 });
  }
});

test('con preguntas en blanco avisa cuáles; si sigue, cuentan como malas', () => {
  const m = montar();
  const r = buenas('reading'); delete r[3];
  m.poner(nuevo('reading', { reading: r }));
  m.meTerminar();
  assert.equal(m.ver().fase, 'reading');
  assert.match(m.avisos[0].message, /Number 4\./);
  m.avisos[0].onConfirm();
  assert.equal(m.ver().fase, 'listening');
  m.ver().resp.listening = buenas('listening');
  m.meTerminar();
  const [i] = m.state.miniExams[e0.id];
  assert.deepEqual([i.aciertos, i.total, i.date], [17, 18, '2026-12-28']);
  assert.ok(m.state.guardado);
  assert.equal(m.almacen.getItem('devlearn_miniexam'), null, 'ya no hay nada a medias');
});

test('en el plan: mientras no lo haga, a medias, hecho hoy, y después ya no sale', () => {
  const m = montar();
  assert.equal(m.miniExamenDelPlan('2026-12-28').hecho, false);
  assert.match(montar({ guardado: nuevo('reading') }).miniExamenDelPlan('2026-12-28').detalle, /Continue/);
  m.state.miniExams = Object.fromEntries(EXAMENES.map(e => [e.id, [{ date: '2026-12-28', aciertos: 14, total: 18 }]]));
  assert.deepEqual(m.miniExamenDelPlan('2026-12-28'), { hecho: true, detalle: '14 / 18 today' });
  assert.equal(m.miniExamenDelPlan('2026-12-29'), null);
});

test('mientras escucha no puede ver la conversación', () => {
  const seccion = h.extraerFuncion('meSeccion');
  assert.doesNotMatch(seccion, /turnos|prueba|\.por\b|correcta/);
  assert.match(h.extraerFuncion('navigate'), /\n  mePausar\(\);\n  if \(page === 'miniexam'\) renderMiniExamen\(\);/);
});
