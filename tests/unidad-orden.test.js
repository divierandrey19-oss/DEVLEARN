/**
 * La página de la unidad: primero lo de estudiar (27 de diciembre).
 *
 * "Quiero que mejoremos la app." Lo primero que salía al abrir una unidad era
 * Reset, luego subir fotos y luego las fotos de las páginas: con las 11 de la
 * Unit 1 del B1, la gramática empezaba pantalla y media más abajo. Y en el
 * celular Exercises y Speaking quedaban escondidas a la derecha, y casi no las
 * usaba.
 *
 * Ahora las cinco de practicar están siempre a la vista, las demás detrás de
 * "⋯ More", y las fotos, subir y Reset en la pestaña Pages.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const ini = fuente.indexOf('<div class="page" id="page-unit">');
const pagina = fuente.slice(ini, fuente.indexOf('<!-- ===== PROGRESS PAGE ===== -->', ini));
const pos = t => { const i = pagina.indexOf(t); assert.ok(i >= 0, `falta ${t}`); return i; };
const botones = [...pagina.matchAll(/<button class="unit-tab([^"]*)" (?:data-tab="(\w+)")?/g)].map(m => ({ clase: m[1].trim(), tab: m[2] }));

test('siempre a la vista: Today, Flashcards, Grammar, Exercises y Speaking; lo demás tras More', () => {
  const mas = botones.findIndex(b => b.clase === 'ut-mas');
  assert.deepEqual(botones.slice(0, mas).map(b => b.tab), ['start', 'flashcards', 'grammar', 'exercises', 'speaking']);
  assert.ok(botones.slice(0, mas).every(b => !/ut-sec/.test(b.clase)), 'ninguna de esas se esconde');
  assert.deepEqual(botones.slice(mas + 1).map(b => b.tab), ['vocab', 'roleplay', 'exam', 'tutor', 'pages', 'notes']);
  assert.ok(botones.slice(mas + 1).every(b => b.clase === 'ut-sec'));
  assert.match(fuente, /\n  \.unit-tabs:not\(\.abierto\) \.ut-sec \{ display: none; \}/);
  assert.match(fuente, /\n\.unit-tab\.ut-mas \{ display: none; \}/, 'en el computador se ven todas, sin More');
});

test('cada pestaña tiene su panel, y cada panel su pestaña', () => {
  const paneles = [...pagina.matchAll(/<div class="tab-panel[^"]*" id="tab-(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(paneles.slice().sort(), botones.filter(b => b.tab).map(b => b.tab).sort());
});

test('antes de las pestañas no hay fotos, ni subir, ni Reset: todo eso está en Pages', () => {
  const pages = pos('id="tab-pages"');
  const siguiente = pagina.indexOf('<div class="tab-panel"', pages + 10);
  ['id="unit-upload"', 'id="unit-upload-claude"', 'id="upload-zone"', 'id="img-grid"', 'openResetModal()'].forEach(t => {
    assert.ok(pos(t) > pages && pos(t) < siguiente, `${t} va en Pages`);
    assert.equal(pagina.split(t).length, 2, `${t} una sola vez`);
  });
  assert.ok(pos('openResetModal()') > pos('id="img-grid"'), 'Reset, al final');
  assert.ok(pos('id="uh-title"') < pos('class="unit-tabs"'));
});

test('"Free space" no vuelve: decía que liberaba, y las fotos volvían al abrir la app', () => {
  assert.doesNotMatch(fuente, /deleteUnitImages/);
  assert.match(h.extraerFuncion('doReset'), /if \(sel\.images\) \{ b\.images = \[\]; ImageStore\.delete\(b\.id\); \}/, 'Reset sí las borra');
});

// ── Las pestañas, funcionando ───────────────────────────────────────────────

function barra() {
  const con = (extra = {}) => {
    const c = new Set();
    return { ...extra, c, classList: { toggle(x, si) { if (si) c.add(x); else c.delete(x); }, contains: x => c.has(x) } };
  };
  const tabs = botones.map(b => con({ dataset: { tab: b.tab }, sec: b.clase === 'ut-sec' }));
  const paneles = botones.filter(b => b.tab).map(b => con({ id: 'tab-' + b.tab }));
  const attrs = {};
  const fila = con({ querySelector: () => ({ setAttribute: (k, v) => { attrs[k] = v; } }) });
  const llamadas = [];
  const env = { current: { lid: 'b1', uid: 1, tab: 'start' }, Sound: { tap() {} }, localStorage: { setItem() {} },
    document: {
      querySelectorAll: q => (q === '.unit-tab' ? tabs : paneles),
      querySelector: q => (q === '.unit-tabs' ? fila : tabs.find(t => t.sec && q === `.unit-tab.ut-sec[data-tab="${t.dataset.tab}"]`) || null),
    } };
  ['renderTodayTab', 'renderPagesTab', 'initUnitChat', 'loadNotes', 'prepareExam', 'stopSpeakingTimer', 'initSpeakingTest', 'initRolePlay']
    .forEach(n => { env[n] = () => llamadas.push(n); });
  const f = h.ejecutar(`${h.extraerFuncion('masPestanas')} ${h.extraerFuncion('showUnitTab')} return { showUnitTab, masPestanas };`, env);
  return { ...f, attrs, llamadas, abierto: () => fila.c.has('abierto'),
    activas: () => [tabs, paneles].map(l => l.filter(x => x.c.has('active')).map(x => (x.dataset ? x.dataset.tab : x.id))) };
}

test('cada botón marca su pestaña y su panel, y More se queda abierto solo con una de las suyas', () => {
  const b = barra();
  botones.filter(x => x.tab).forEach(({ tab, clase }) => {
    b.showUnitTab(tab);
    assert.deepEqual(b.activas(), [[tab], ['tab-' + tab]]);
    assert.equal(b.abierto(), clase === 'ut-sec', tab);
  });
});

test('More abre y cierra, y se lo dice al lector de pantalla', () => {
  const b = barra();
  b.masPestanas(); assert.equal(b.abierto(), true); assert.equal(b.attrs['aria-expanded'], 'true');
  b.masPestanas(); assert.equal(b.abierto(), false); assert.equal(b.attrs['aria-expanded'], 'false');
});

test('entrar a Pages dibuja las fotos (también cuando terminan de cargar al abrir la app)', () => {
  const b = barra();
  b.showUnitTab('pages');
  assert.ok(b.llamadas.includes('renderPagesTab'));
  assert.match(h.extraerFuncion('initImageStorage'), /if \(current\.lid && current\.uid && current\.tab\) showUnitTab\(current\.tab\);/);
});

test('abrir la unidad en otra pestaña no dibuja las fotos: pesan', () => {
  const cargar = tab => {
    const hecho = { fotos: 0, contador: 0 };
    h.ejecutar(`${h.extraerFuncion('loadUnitContent')} loadUnitContent();`, {
      current: { lid: 'b1', uid: 1, tab }, getUnit: () => ({ fcProgress: {}, batches: [] }), document: { getElementById: () => null },
      pintarContadorDePaginas: () => { hecho.contador++; }, renderPagesTab: () => { hecho.fotos++; },
      getUnitVocab: () => [], getUnitGrammar: () => [], getUnitExercises: () => [], renderVocabulary() {}, renderFlashcards() {},
      renderGrammar() {}, renderExercises() {}, renderTodayTab() {}, renderExamHistory() {},
    });
    return hecho;
  };
  assert.deepEqual(cargar('grammar'), { fotos: 0, contador: 1 });
  assert.deepEqual(cargar('pages'), { fotos: 1, contador: 1 });
});

test('Pages: con fotos se esconde la invitación a subir; sin fotos, sale', () => {
  const ver = imgs => {
    const zona = { style: { display: 'x' } }; let dibujadas = null;
    h.ejecutar(`${h.extraerFuncion('renderPagesTab')} renderPagesTab();`, {
      current: { lid: 'b1', uid: 1 }, getUnit: () => ({}), getUnitImages: () => imgs,
      document: { getElementById: () => zona }, renderImagePreviews: x => { dibujadas = x; },
    });
    return [zona.style.display, dibujadas];
  };
  assert.deepEqual(ver(['f']), ['none', ['f']]);
  assert.deepEqual(ver([]), ['', []]);
});

test('arriba dice cuántas páginas hay, sin contar los phrasal verbs hechos a mano', () => {
  const contar = batches => {
    const el = {};
    h.ejecutar(`${h.extraerFuncion('pintarContadorDePaginas')} pintarContadorDePaginas({ batches });`, { batches, document: { getElementById: () => el } });
    return el.textContent;
  };
  assert.equal(contar([{ id: 'b1' }, { id: 'b2' }, { id: 'pv_u9' }]), '📷 2 pages');
  assert.equal(contar([{ id: 'b1' }]), '📷 1 page');
  assert.equal(contar([]), '📷 Add pages');
});

// ── Unidad sin contenido ────────────────────────────────────────────────────

const hoyVacia = batches => {
  const c = {};
  h.ejecutar(`${h.extraerFuncion('renderTodayTab')} renderTodayTab();`, {
    current: { lid: 'b1', uid: 2 }, document: { getElementById: () => c }, getUnit: () => ({ batches }), todayLocal: () => '2026-12-27',
    getUnitVocab: () => [], getUnitExercises: () => [],
  });
  return c.innerHTML;
};

test('con fotos esperando a Claude no dice que la unidad está vacía (parecería que se perdieron)', () => {
  const t = hoyVacia([{ paraClaude: true }, { paraClaude: true }]);
  assert.match(t, /2 photos waiting for Claude/);
  assert.doesNotMatch(t, /This unit is empty/);
  assert.match(t, /showUnitTab\('pages'\)/);
});

test('sin nada, lo dice y el botón lleva a Pages', () => {
  const t = hoyVacia([]);
  assert.match(t, /This unit is empty/);
  assert.match(t, /onclick="showUnitTab\('pages'\)"/);
});

test('al subir con análisis pasa a Vocabulary: el avance y los errores salen ahí, no en Pages', () => {
  assert.match(h.extraerFuncion('handleUnitUpload'), /showAnalysisLoading\(\);\n\s*showUnitTab\('vocab'\);[^\n]*\n\s*analyzeWithAI\(/);
});
