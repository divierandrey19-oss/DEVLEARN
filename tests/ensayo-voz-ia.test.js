/**
 * Botón «🎧 Ensayar con voz IA» del lector (29 de noviembre).
 *
 * Él quería sus textos como "Ensayo Cartagena": bloque por bloque, «Repetir
 * conmigo», palabras para practicar y voz de IA en vez de la del celular. Esa
 * voz solo existe en las páginas de Claude, así que el ensayo vive en su página
 * "Ensayo de textos" en claude.ai. Un enlace no le puede pasar el texto (solo un
 * nombre corto), así que el botón lo copia y abre la página con #pegar.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness.js');

const fuente = h.fuente();
const { ensayoUrl, ensayoPayload } = h.ejecutar(`
  ${h.extraerFuncion('ensayoUrl')}
  ${h.extraerFuncion('ensayoPayload')}
  return { ensayoUrl, ensayoPayload };`, {});

const TEXTO = {
  id: 'txt_tiktok3', title: 'TikTok · Video 3',
  body: 'Last month, I was in Cartagena… swimming with fish!\n\nWe traveled to celebrate.',
  trans: 'El mes pasado estuve en Cartagena… ¡nadando con peces!\n\nViajamos para celebrar.',
};

test('lo copiado lleva el texto, su traducción y sus renglones', () => {
  const p = JSON.parse(ensayoPayload(TEXTO));
  assert.deepEqual(p, { devlearn: 1, id: 'txt_tiktok3', title: 'TikTok · Video 3', en: TEXTO.body, es: TEXTO.trans });
  // Empieza por "{": el ensayo lo carga solo al pegar.
  assert.equal(ensayoPayload(TEXTO).charAt(0), '{');
});

test('un texto sin traducción se copia igual (el ensayo se la pide a Claude)', () => {
  const p = JSON.parse(ensayoPayload({ id: 'x', title: 'Mi texto', body: 'One. Two.' }));
  assert.equal(p.es, '');
  assert.equal(p.en, 'One. Two.');
});

test('el botón copia en el mismo toque, y avisa si no pudo', async () => {
  let copiado = null; const avisos = [];
  const { ensayarConVozIA } = h.ejecutar(`
    ${h.extraerFuncion('ensayoPayload')}
    ${h.extraerFuncion('ensayarConVozIA')}
    return { ensayarConVozIA };`, {
    readerItem: () => TEXTO,
    toast: m => avisos.push(m),
    navigator: { clipboard: { writeText: txt => { copiado = txt; return Promise.resolve(); } } },
  });
  ensayarConVozIA();
  assert.equal(copiado, ensayoPayload(TEXTO), 'se copia sin esperar nada antes');
  await new Promise(r => setTimeout(r, 0));
  assert.match(avisos[0], /Copiado.*Pegar/);

  // Si el navegador no deja copiar, igual se abre el ensayo y se le dice qué hacer.
  const avisos2 = [];
  const { ensayarConVozIA: sinPermiso } = h.ejecutar(`
    ${h.extraerFuncion('ensayoPayload')}
    ${h.extraerFuncion('ensayarConVozIA')}
    return { ensayarConVozIA };`, {
    readerItem: () => TEXTO,
    toast: m => avisos2.push(m),
    navigator: { clipboard: { writeText: () => Promise.reject(new Error('denied')) } },
  });
  sinPermiso();
  await new Promise(r => setTimeout(r, 0));
  assert.match(avisos2[0], /pega el texto a mano/);
});

test('el lector muestra el botón en los textos, como enlace a la página con #pegar', () => {
  const lector = h.extraerFuncion('renderTextReader');
  assert.match(lector, /\$\{st\.kind === 'text' \? `\s*<a id="tx-ensayo" href="\$\{ensayoUrl\(\)\}#pegar" target="_blank" rel="noopener" onclick="ensayarConVozIA\(\)"/);
  assert.match(lector, /🎧 Ensayar con voz IA/);
  // Es la página "Ensayo de textos" en claude.ai.
  assert.match(ensayoUrl(), /^https:\/\/claude\.ai\/artifact\/[A-Za-z0-9]+$/);
  // Una función, no una constante: ningún orden de arranque la deja sin definir.
  assert.doesNotMatch(fuente, /const ENSAYO_URL/);
});
