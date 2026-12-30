/**
 * ¿Sirven de algo estas pruebas?
 *
 * Una suite en verde no prueba nada por sí sola: puede estar pasando porque no
 * examina nada. Este script rompe `index.html` a propósito, una cosa cada vez,
 * y comprueba que la suite se pone roja. Si una mutación pasa en verde, la
 * prueba que debía atraparla no sirve y hay que arreglarla.
 *
 *     node tests/verificar-mutaciones.js
 *
 * No forma parte de `node --test`: se corre cuando se toca la suite o cuando se
 * quiere confiar en ella antes de publicar algo delicado.
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const ORIGINAL = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');

/**
 * Cada mutación imita un error real: quitar un guardia, desordenar el arranque,
 * olvidar el sello. `buscar` debe aparecer exactamente una vez, para que una
 * mutación nunca se aplique a medias sin avisar.
 */
const MUTACIONES = [
  {
    nombre: 'quitar el guardia 1 de writeState()',
    buscar: `  if (window.__loadCorrupt) {
    console.warn('writeState: blocked — unresolved load failure, see the recovery banner');
    return false;
  }`,
    reemplazo: '',
  },
  {
    nombre: 'quitar el guardia 1 de healBloatedStore()',
    buscar: `    if (window.__loadCorrupt) { console.warn('Storage heal skipped: unresolved load failure'); return; }`,
    reemplazo: '',
  },
  {
    nombre: 'quitar el guardia 2 (bloqueo de guardado vacío)',
    buscar: `    if (!window.__allowEmptyOverwrite && !Object.keys(state.units || {}).length) {`,
    reemplazo: '    if (false) {',
  },
  {
    nombre: 'quitar el guardia 3 (respaldo diario)',
    buscar: `      if (localStorage.getItem(BACKUP_KEY + '_date') !== today) {`,
    reemplazo: '      if (false) {',
  },
  {
    nombre: 'hacer que el respaldo se repise en cada guardado',
    buscar: `      if (localStorage.getItem(BACKUP_KEY + '_date') !== today) {`,
    reemplazo: '      if (true) {',
  },
  {
    nombre: 'escribir las fotos en localStorage',
    buscar: `    const payload = JSON.stringify(stateWithoutImages());`,
    reemplazo: '    const payload = JSON.stringify(state);',
  },
  {
    nombre: 'no devolver el valor viejo cuando el reintento falla',
    buscar: `        if (prev) { try { localStorage.setItem(KEY, prev); } catch (e3) {} }`,
    reemplazo: '',
  },
  {
    nombre: 'no marcar __loadCorrupt cuando la carga falla',
    buscar: `    if (raw && raw.length > 20) {
      window.__loadCorrupt = true;
      window.__loadCorruptRaw = raw;
    }`,
    reemplazo: '',
  },
  {
    nombre: 'quitar el recurso al respaldo diario en loadState()',
    buscar: `    raw = localStorage.getItem(BACKUP_KEY);
    if (raw) {`,
    reemplazo: `    raw = null;
    if (raw) {`,
  },
  {
    nombre: 'dejar de avisar cuando se recupera del respaldo diario',
    buscar: `if (window.__loadedFromAutoBackup) showAutoBackupBanner();`,
    reemplazo: '',
  },
  {
    nombre: 'leer la fecha del respaldo tarde, cuando ya dice "today"',
    buscar: `      window.__autoBackupDate = localStorage.getItem(BACKUP_KEY + '_date');`,
    reemplazo: '',
  },
  {
    // La fecha viene de localStorage. Pintarla cruda en innerHTML, en vez de la
    // versión ya formateada, sí sería un defecto de verdad.
    nombre: 'meter la fecha cruda del respaldo en el HTML',
    buscar: `      cuando = dias <= 0 ? \` from today's backup (\${escapeHtml(bonita)})\`
             : dias === 1 ? \` from yesterday's backup (\${escapeHtml(bonita)})\`
             : \` from the backup of \${dias} days ago (\${escapeHtml(bonita)})\`;`,
    reemplazo: '      cuando = ` from the backup (${fecha})`;',
  },
  {
    nombre: 'dejar que una fecha ilegible imprima "NaN días / Invalid Date"',
    buscar: `    if (!isNaN(d)) {`,
    reemplazo: '    if (true) {',
  },
  {
    nombre: 'volver a descartar los ejercicios de gramática que manda la IA',
    buscar: `      drillSentences: Array.isArray(g.drillSentences)`,
    reemplazo: '      drills: Array.isArray(g.drills)',
  },
  {
    nombre: 'que el análisis de páginas deje de usar el filtro de gramática',
    buscar: `    parsed.grammar = sanitizeGrammar(parsed.grammar);`,
    reemplazo: '    parsed.grammar = Array.isArray(parsed.grammar) ? parsed.grammar : [];',
  },
  {
    nombre: 'volver a ofrecer primero la sesión vieja aunque no traiga las pendientes',
    buscar: `  const pendientesFuera = !!activeStudy && srsCounts.due > 0 && dueEnSesion < srsCounts.due;`,
    reemplazo: '  const pendientesFuera = false;',
  },
  {
    nombre: 'contar pendientes en lo ya visto de la sesión',
    buscar: `  return session.queue.slice(session.position || 0)`,
    reemplazo: '  return session.queue',
  },
  {
    nombre: 'que el botón "Review" retome la sesión vieja',
    buscar: `onclick="startFcSession(false)">
      Review `,
    reemplazo: `onclick="startFcSession(true)">
      Review `,
  },
  {
    nombre: 'volver a mostrar solo la hora de la sesión guardada',
    buscar: `  if (dia === hoy) return \`today at \${hora}\`;`,
    reemplazo: '',
  },
  {
    nombre: 'volver a sumar las difíciles al globito de Memory review',
    buscar: `      badge: dueCount || null,`,
    reemplazo: '      badge: dueCount + leechCount,',
  },
  {
    nombre: 'volver a dibujar las pendientes como un tramo aparte en la barra',
    buscar: "          ${bar.due        > 0 ? `<div style=\"flex:${bar.due};background:var(--accent);\"></div>` : ''}",
    reemplazo: "          ${totalDue > 0 ? `<div style=\"flex:${totalDue};background:var(--accent);\"></div>` : ''}",
  },
  {
    nombre: 'dejar las pendientes también en el tramo de su estado',
    buscar: `  if (card.dueDate && card.dueDate <= today) return 'due';`,
    reemplazo: '',
  },
  {
    nombre: 'volver a mostrar la bienvenida en cada apertura',
    buscar: `    if (localStorage.getItem('devlearn_splash_date') === hoy) return false;`,
    reemplazo: '',
  },
  {
    nombre: 'dejar de consultar si la bienvenida ya se vio hoy',
    buscar: `    if (!shouldPlaySplash()) {
      splashEl.remove();
      return;
    }`,
    reemplazo: '',
  },
  {
    nombre: 'volver a la animación lenta de los elementos de la página',
    buscar: `  animation: pageChildIn 0.18s var(--ease-ios) backwards;`,
    reemplazo: '  animation: pageChildIn 0.55s var(--ease-ios) backwards;',
  },
  {
    nombre: 'volver a la entrada lenta de la página',
    buscar: `--t-page: 0.2s;`,
    reemplazo: '--t-page: 0.45s;',
  },
  {
    nombre: 'volver a sembrar una fecha de examen ya pasada',
    buscar: `    merged.examDate = '2026-10-16';`,
    reemplazo: "    merged.examDate = '2026-07-31';",
  },
  {
    nombre: 'pisar la fecha de examen que el usuario ya tiene',
    buscar: `  if (merged.examDate === undefined) {`,
    reemplazo: '  if (true) {',
  },
  {
    nombre: 'reto de 20 días: que hoy sin grabar corte la racha de ayer',
    buscar: `  if (!set.has(today)) d.setDate(d.getDate() - 1);`,
    reemplazo: '',
  },
  {
    nombre: 'reto de 20 días: contar el mismo día dos veces',
    buscar: `  if (state.recDays.includes(hoy)) return false;`,
    reemplazo: '',
  },
  {
    nombre: 'reto de 20 días: que grabar un texto (con guion) vuelva a contar',
    buscar: `       * celular y lo chulea en el plan de hoy. */
      renderTextReader();`,
    reemplazo: `       * celular y lo chulea en el plan de hoy. */
      if (secs >= 30) markRecDay();
      renderTextReader();`,
  },
  {
    nombre: 'reto de 20 días: volver a poner la tarjeta aparte en el Dashboard',
    buscar: `      <div id="text-review"></div>
`,
    reemplazo: `      <div id="text-review"></div>
      <div id="rec-challenge"></div>
`,
  },
  {
    nombre: 'Plan sí o sí: que los ejercicios vuelvan a ser obligatorios',
    buscar: `  const SIEMPRE = new Set(['flash', 'talk', 'grammar', 'fallos', 'texts']);`,
    reemplazo: `  const SIEMPRE = new Set(['flash', 'talk', 'grammar', 'fallos', 'texts', 'exercises']);`,
  },
  {
    nombre: 'Plan sí o sí: que la barra cuente también lo opcional',
    buscar: `  const deber = items.filter(i => i.grupo === 'must');`,
    reemplazo: `  const deber = items;`,
  },
  {
    nombre: 'Plan sí o sí: el Speaking Test obligatorio todas las semanas',
    buscar: `obligatorio: !!semana,`,
    reemplazo: `obligatorio: true,`,
  },
  {
    nombre: 'Plan sí o sí: que una presentación oral cuente como semana de speaking',
    buscar: `  if (!examen || !/SPEAKING/i.test(examen.title) || !sched[examen.id]) return null;`,
    reemplazo: `  if (!examen || !sched[examen.id]) return null;`,
  },
  {
    nombre: 'Plan sí o sí: la semana del speaking de un mes entero',
    buscar: `  return dias <= 7 ? { dias, fecha: sched[examen.id] } : null;`,
    reemplazo: `  return dias <= 30 ? { dias, fecha: sched[examen.id] } : null;`,
  },
  {
    nombre: 'Plan sí o sí: que hablar 2 minutos no se pueda desmarcar',
    buscar: `    else { state.recDays = (state.recDays || []).filter(d => d !== hoy); save(); }`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan sí o sí: que tocar el texto de hablar lo desmarque',
    buscar: `    if (!(state.recDays || []).includes(todayLocal())) marcarPlan('talk');`,
    reemplazo: `    marcarPlan('talk');`,
  },
  {
    nombre: 'Plan sí o sí: que hablar 2 minutos se guarde en planHoy y no en el reto',
    buscar: `  if (marca === 'talk') {
    if (markRecDay())`,
    reemplazo: `  if (false) {
    if (markRecDay())`,
  },
  {
    nombre: 'Plan sí o sí: que lo opcional vuelva a verse azul como lo obligatorio',
    buscar: "${i.hecho || chica ? 'btn-ghost' : 'btn-primary'} btn-sm\" style=\"flex-shrink:0;font-size:0.72rem;padding:5px 10px;\" onclick=\"abrirDelPlan(",
    reemplazo: "${i.hecho ? 'btn-ghost' : 'btn-primary'} btn-sm\" style=\"flex-shrink:0;font-size:0.72rem;padding:5px 10px;\" onclick=\"abrirDelPlan(",
  },
  {
    nombre: 'Textos: que vuelvan a ser opcionales en el plan',
    buscar: `  const SIEMPRE = new Set(['flash', 'talk', 'grammar', 'fallos', 'texts']);`,
    reemplazo: `  const SIEMPRE = new Set(['flash', 'talk', 'grammar', 'fallos']);`,
  },
  {
    nombre: 'Textos: que la dosis vuelva a ser todos los atrasados (21)',
    buscar: `      hecho: hechosT >= dosisTextos || c.textos === 0 });`,
    reemplazo: `      hecho: c.textos === 0 });`,
  },
  {
    nombre: 'Textos: que la dosis sea 5 y no los 3 que escogió',
    buscar: `    const dosisTextos = 3;`,
    reemplazo: `    const dosisTextos = 5;`,
  },
  {
    nombre: 'Textos: que el plan no cuente los practicados hoy',
    buscar: `    textosHoy: textosRecordadosHoy(state.texts, hoy).length,`,
    reemplazo: `    textosHoy: 0,`,
  },
  {
    nombre: 'Textos: que «✓ Practiced» del Dashboard vuelva a mandarlo para mañana',
    buscar: `margin-top:10px;">
        <button class="btn btn-primary btn-sm" style="flex:1;" onclick="markTextReview('\${t.id}', true)">✓ Practiced</button>`,
    reemplazo: `margin-top:10px;">
        <button class="btn btn-primary btn-sm" style="flex:1;" onclick="markTextReview('\${t.id}', false)">✓ Practiced</button>`,
  },
  {
    nombre: 'Textos: no guardar cómo estaba antes de «✓ Practiced»',
    buscar: `  if (recordado) t.review.prev = antes;`,
    reemplazo: ``,
  },
  {
    nombre: 'Textos: que Undo no devuelva el texto',
    buscar: `  t.review = t.review.prev;`,
    reemplazo: ``,
  },
  {
    nombre: 'Textos: que Undo funcione cualquier otro día',
    buscar: `!t.review.prev || t.review.last !== todayLocal()) return;`,
    reemplazo: `!t.review.prev) return;`,
  },
  {
    nombre: 'Textos: que el "antes" guardado arrastre otro "antes"',
    buscar: `  delete antes.prev;`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan: que la nube vuelva a pisar las marcas a mano (Listening se borra)',
    buscar: `    state.planHoy = unirPlanHoy(localPlanHoy, imported.planHoy);`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan: que en cada marca gane siempre la nube',
    buscar: `    const deNube = (na[k] || 0) > (la[k] || 0);`,
    reemplazo: `    const deNube = true;`,
  },
  {
    nombre: 'Plan: que marcar no guarde la hora',
    buscar: `  state.planHoy.at = { ...(state.planHoy.at || {}), [marca]: Date.now() };`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan: que el día viejo gane sobre el de hoy',
    buscar: `  if (local.fecha !== nube.fecha) return local.fecha > nube.fecha ? local : nube;`,
    reemplazo: `  if (local.fecha !== nube.fecha) return local.fecha > nube.fecha ? nube : local;`,
  },
  {
    nombre: 'Plan: perder las marcas que solo tiene este aparato',
    buscar: `  new Set([...Object.keys(local.hechos || {}), ...Object.keys(nube.hechos || {})]).forEach(k => {`,
    reemplazo: `  new Set(Object.keys(nube.hechos || {})).forEach(k => {`,
  },
  {
    nombre: 'Plan: guardar el plan de aquí después de que la nube lo pisó',
    buscar: `    const localPlanHoy   = state.planHoy ? JSON.parse(JSON.stringify(state.planHoy)) : null;`,
    reemplazo: `    const localPlanHoy   = null;`,
  },
  {
    nombre: 'Tres vías: que gane siempre la nube otra vez',
    buscar: `      state[k] = baseSync ? unirTresVias(baseSync[k], state[k], imported[k]) : imported[k];`,
    reemplazo: `      state[k] = imported[k];`,
  },
  {
    nombre: 'Tres vías: que lo cambiado solo aquí no se quede',
    buscar: `  if (n === b) return local;                    // solo cambió aquí`,
    reemplazo: ``,
  },
  {
    nombre: 'Tres vías: no juntar clave por clave (se pierde My life de un aparato)',
    buscar: `  if (nivel < 1 && esObjetoPlano(local) && esObjetoPlano(nube)) {`,
    reemplazo: `  if (false) {`,
  },
  {
    nombre: 'Tres vías: mezclar campos de dos repasos de la misma tarjeta',
    buscar: `nivel < 1 && esObjetoPlano(local)`,
    reemplazo: `nivel < 2 && esObjetoPlano(local)`,
  },
  {
    nombre: 'Tres vías: guardar como base lo juntado y no lo de la nube',
    buscar: `    const nuevaBase = JSON.parse(JSON.stringify({ ...imported, units: undefined, texts: undefined }));`,
    reemplazo: `    const nuevaBase = state;`,
  },
  {
    nombre: 'Tres vías: no guardar la base al juntar',
    buscar: `    guardarBaseSync(nuevaBase, uidSync);`,
    reemplazo: ``,
  },
  {
    nombre: 'Tres vías: no guardar la base al subir',
    buscar: `    if (typeof guardarBaseSync === 'function') guardarBaseSync(s, window._fb._user.uid);`,
    reemplazo: ``,
  },
  {
    nombre: 'Tres vías: guardar las unidades en la base (llenaría el navegador)',
    buscar: `function camposSinBase() { return ['units', 'texts']; }`,
    reemplazo: `function camposSinBase() { return []; }`,
  },
  {
    nombre: 'Tres vías: usar la base de otra cuenta',
    buscar: `    if (uid && b.uid && b.uid !== uid) return null;`,
    reemplazo: ``,
  },
  {
    nombre: 'Gramática: que la página terminada ayer vuelva a quedarse arriba',
    buscar: `              if (drillState[key]) done++;`,
    reemplazo: `              if (drillState[key]?.date === today) done++;`,
  },
  {
    nombre: 'Gramática: no bajar las reglas resueltas dentro de la página',
    buscar: `  return [...orden.filter(gi => !hecha(gi)), ...orden.filter(gi => hecha(gi))].map(gi => tarjetas[gi]).join('');`,
    reemplazo: `  return tarjetas.join('');`,
  },
  {
    nombre: 'Gramática: dar por hecha una regla a medias',
    buscar: `ds.every((d, di) => !!drillState[`,
    reemplazo: `ds.some((d, di) => !!drillState[`,
  },
  {
    nombre: 'Gramática: dar por hecha una regla sin práctica',
    buscar: `    return ds.length > 0 && ds.every(`,
    reemplazo: `    return ds.every(`,
  },
  {
    nombre: 'Speaking Test: que terminarlo no quede anotado',
    buscar: `  if (total > 0) marcarSpeakingHoy();`,
    reemplazo: ``,
  },
  {
    nombre: 'Speaking Test: anotar el mismo día dos veces',
    buscar: `  if (state.speakingDays.includes(hoy)) return false;`,
    reemplazo: ``,
  },
  {
    nombre: 'Speaking Test: que la nube pise los días de este celular',
    buscar: `    state.speakingDays = [...new Set([...localSpkDays, ...(imported.speakingDays || [])])].sort();`,
    reemplazo: `    state.speakingDays = imported.speakingDays || [];`,
  },
  {
    nombre: 'reto de 20 días: que la nube pise los días de este celular',
    buscar: `    state.recDays = [...new Set([...localRecDays, ...(imported.recDays || [])])].sort();`,
    reemplazo: '    state.recDays = imported.recDays || [];',
  },
  {
    nombre: 'My life: que a una tarjeta le falte su frase en presente',
    buscar: `"tool:drain": {"en": "The water goes to the <b>drain</b>.", "es": "El agua va al desagüe.", "past": {"en": "The water <b>went</b> to the drain.", "es": "El agua se fue al desagüe."}}, `,
    reemplazo: '',
  },
  {
    nombre: 'My life: que las herramientas vuelvan a quedarse sin pasado',
    buscar: `  const antes = esNombre ? now.past : { en: eg, es: egEs };`,
    reemplazo: '  const antes = esNombre ? null : { en: eg, es: egEs };',
  },
  {
    nombre: 'My life: que la casa comparta tarjeta con el local (sin prefijo)',
    buscar: `"id": "home_chores", "kind": "home", "section": "home", "sound": "🧺", "name": "Housework", "diff": "medium", "keyPrefix": "home",`,
    reemplazo: '"id": "home_chores", "kind": "home", "section": "home", "sound": "🧺", "name": "Housework", "diff": "medium",',
  },
  {
    nombre: 'My life: que Going out desaparezca de la pestaña',
    buscar: `    { titulo: '🚲 Going out',  fams: HOME_FAMILIES.filter(f => f.section === 'out') },`,
    reemplazo: '',
  },
  {
    nombre: 'My life: dos tarjetas con el mismo frente en español',
    buscar: `"es": "Limpio el local todas las mañanas."`,
    reemplazo: '"es": "Limpio el mostrador con un trapo."',
  },
  {
    nombre: 'My life: que el globito de Verbs vuelva a contar el local',
    buscar: `  VERB_FAMILIES.forEach(f => f.verbs.forEach(v => {
    if (SRS.isDue(vbCard(f, v))) n++;
  }));`,
    reemplazo: `  VERB_FAMILIES.concat(SHOP_FAMILIES).forEach(f => f.verbs.forEach(v => {
    if (SRS.isDue(vbCard(f, v))) n++;
  }));`,
  },
  {
    nombre: 'My life: que el menú marque otro botón',
    buscar: `'levels': 1, 'life': 2, 'progress': 3,`,
    reemplazo: "'levels': 1, 'life': 9, 'progress': 3,",
  },
  {
    nombre: 'Análisis: quitar la regla de phrasal verbs y expresiones',
    buscar: `━━ PHRASAL VERBS AND FIXED EXPRESSIONS: KEEP THEM WHOLE ━━`,
    reemplazo: '',
  },
  {
    nombre: 'Análisis: permitir que los ejemplos del libro se reescriban',
    buscar: `never drop or add "not", "can't", "don't", "never", "no"`,
    reemplazo: 'try to keep the meaning',
  },
  {
    nombre: 'Análisis: quitar la revisión de que cada palabra esté impresa',
    buscar: `cannot point to where it is printed on these photos, remove it.`,
    reemplazo: 'use your judgement.',
  },
  {
    nombre: 'p. 110: dejar el ejemplo de "keep doing" al revés del libro',
    buscar: `{ word: 'keep doing', example: 'You just have to keep doing things the same way and expect different results.', set: GRACE },`,
    reemplazo: '',
  },
  {
    nombre: 'p. 110: marcar la bandera aunque la página no esté en el aparato',
    buscar: `if (!merged._u10P110FixV1 && fixU10P110(merged.units)) merged._u10P110FixV1 = true;`,
    reemplazo: `if (!merged._u10P110FixV1) { fixU10P110(merged.units); merged._u10P110FixV1 = true; }`,
  },
  {
    nombre: 'p. 111: dejar "meet tomorrow… Ring Street" en grab a bite',
    buscar: `    { word: 'grab a bite', example: VIEJO_KING, set: KING },`,
    reemplazo: '',
  },
  {
    nombre: 'Fotos: volver a 800 px y calidad 0.6',
    buscar: `function compressImage(dataUrl, maxSide = 2048, quality = 0.85) {`,
    reemplazo: `function compressImage(dataUrl, maxSide = 800, quality = 0.6) {`,
  },
  {
    nombre: 'API: volver a leer solo el primer bloque de la respuesta',
    buscar: `return (data.content || []).filter(b => b && b.type === 'text').map(b => b.text).join('');`,
    reemplazo: `return data.content?.[0]?.text || '';`,
  },
  {
    nombre: 'API: ignorar el stop_reason "refusal"',
    buscar: `if (data.stop_reason === 'refusal') throw new Error('REFUSAL');`,
    reemplazo: '',
  },
  {
    nombre: 'Textos: que vuelva a repasar solo la 9 y la 10, sin las del speaking',
    buscar: `  return [...new Set([9, 10, ...nums])].sort((a, b) => a - b);`,
    reemplazo: `  return [9, 10];`,
  },
  {
    nombre: 'Textos: que el Dashboard no fije las unidades del foco antes del plan',
    buscar: `  fijarUnidadesDeTexto();
  if (seedTextReviews(state.texts, todayLocal())) save();
  renderPlanHoy();`,
    reemplazo: `  renderPlanHoy();`,
  },
  {
    nombre: 'Speaking check: que no enfoque la gramática del A2 (Units 6-9)',
    buscar: `  { id: 1006, n: 6, title: 'SPEAKING TEST CHECK 0 / Unit 1',             exam: true, unitKeys: ['a2_6', 'a2_9', 'a2_8', 'a2_7'] },`,
    reemplazo: `  { id: 1006, n: 6, title: 'SPEAKING TEST CHECK 0 / Unit 1',             exam: true },`,
  },
  {
    nombre: 'Speaking check: que el plan no siga las unidades del examen',
    buscar: `    const orden = examen.unitKeys.filter(k => tieneTareas(units[k]));`,
    reemplazo: `    const orden = [];`,
  },
  {
    nombre: 'Sonido: que un toque vuelva a sonar tres veces',
    buscar: `    if (ahora - this._ultimoTap < 150) return;`,
    reemplazo: ``,
  },
  {
    nombre: 'Sonido: que dos toques de verdad suenen como uno solo',
    buscar: `    if (ahora - this._ultimoTap < 150) return;`,
    reemplazo: `    if (ahora - this._ultimoTap < 5000) return;`,
  },
  {
    nombre: 'Plan de hoy: que Open vuelva a dibujar Today antes de la pestaña',
    buscar: `    openUnit(lid, Number(uid), id);`,
    reemplazo: `    openUnit(lid, Number(uid));
    showUnitTab(id);`,
  },
  {
    nombre: 'Artículo: quitar el aviso de qué página del libro abrir',
    buscar: `  if (!pideElLibro.test(\`\${(ex && ex.question) || ''} \${(ex && ex.context) || ''}\`)) return '';`,
    reemplazo: `  return '';`,
  },
  {
    nombre: 'Artículo: avisar también donde "article" es el artículo gramatical',
    buscar: `\\b(?:according to|in|from) the (?:article|reading|text|passage|story)\\b|`,
    reemplazo: `\\barticle\\b|`,
  },
  {
    nombre: 'Artículo: que el aviso no sepa de qué página es',
    buscar: `      const items = renderExerciseItems(b.exercises, globalIdx, b);`,
    reemplazo: `      const items = renderExerciseItems(b.exercises, globalIdx);`,
  },
  {
    nombre: 'Traducción: volver a decirle a la IA que ignore el vocabulario',
    buscar: `2. Every word is a real, correctly spelled English word.`,
    reemplazo: `2. The grammar is right; ignore word choice differences.`,
  },
  {
    nombre: 'Traducción: que el texto suelto vuelva a mandar sobre el JSON',
    buscar: `      const noErrorInText = !data && (rawText.includes('no grammar mistake') ||`,
    reemplazo: `      const noErrorInText = (rawText.includes('no grammar mistake') ||`,
  },
  {
    nombre: 'Traducción: marcar dos veces una respuesta mala',
    buscar: `         * que falló y el sonido). */
        return;`,
    reemplazo: `         * que falló y el sonido). */`,
  },
  {
    nombre: 'Gramática: que la nube vuelva a comerse los ejercicios recién generados',
    buscar: `        u.batches[f.bi].generatedAt = Date.now();`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan de hoy: pasar de unidad el mismo día en que la termina',
    buscar: `  // La terminó otro día: hoy toca la siguiente (después de la 10, la 1).
  else if (p.terminada && p.terminada < hoy) i = (i + 1) % orden.length;`,
    reemplazo: `  else if (p.terminada && p.terminada <= hoy) i = (i + 1) % orden.length;`,
  },
  {
    nombre: 'Plan de hoy: seguir en el A2 aunque ya tenga páginas del B1 vistas',
    buscar: `  if (b1) return { key: b1.unit, b1: true };`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan de hoy: volver a la dosis de 5, que no era la unidad',
    buscar: `  const dosis = { gramatica: 20, ejercicios: 40 };   // la escogió él, al día`,
    reemplazo: `  const dosis = { gramatica: 5, ejercicios: 5 };`,
  },
  {
    nombre: 'Plan de hoy: que la marca de una unidad marque también la siguiente',
    buscar: "        const marca = `${id}:${c.unidad.key}`;",
    reemplazo: "        const marca = id;",
  },
  {
    nombre: 'Plan de hoy: contar lo que respondió en el A2, antes de empezar con la unidad',
    buscar: `    hechas: claves.filter(k => estado[k] && estado[k].date >= desde).length,`,
    reemplazo: `    hechas: claves.filter(k => estado[k]).length,`,
  },
  {
    nombre: 'Plan de hoy: no encontrar la gramática de las unidades de varias páginas',
    buscar: "  if (lotes.length > 1) lotes.forEach((b, i) => reglas(b.grammar, `b${i}_`));",
    reemplazo: "  if (false) lotes.forEach((b, i) => reglas(b.grammar, `b${i}_`));",
  },
  {
    nombre: 'Plan de hoy: pedirle la dosis completa aunque ya terminó la unidad',
    buscar: `      return { id, icono, titulo: \`\${nombre} · \${cual}\`, hecho: x.hoy >= dosis || falta <= 0,`,
    reemplazo: `      return { id, icono, titulo: \`\${nombre} · \${cual}\`, hecho: x.hoy >= dosis,`,
  },
  {
    nombre: 'Plan de hoy: borrar lo que respondió antes sin preguntarle',
    buscar: "    if (viejas.length && confirm(`You answered ${viejas.length} of these before. Clear them so you can do the whole unit again?`)) {",
    reemplazo: "    if (viejas.length) {",
  },
  {
    nombre: 'Plan de hoy: no anotar la unidad terminada, y nunca pasar a la siguiente',
    buscar: `    if (lista && p.terminada !== hoy) { p.terminada = hoy; save(); }`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan de hoy: quitar el botón "Open" de cada renglón',
    buscar: `onclick="abrirDelPlan('\${i.id}')">Open →</button>`,
    reemplazo: `onclick="abrirDelPlan('\${i.id}')"></button>`,
  },
  {
    nombre: 'Plan de hoy: la tarjeta de textos otra vez repetida debajo del plan',
    buscar: `  if (!window.__textosAbiertos) { el.innerHTML = ''; return; }`,
    reemplazo: ``,
  },
  {
    nombre: 'Plan de hoy: que Open en los textos no muestre la tarjeta',
    buscar: `    window.__textosAbiertos = true;
    renderTextReview();`,
    reemplazo: `    renderTextReview();`,
  },
  {
    nombre: 'Plan de hoy: que no salga en el Dashboard',
    buscar: `  if (seedTextReviews(state.texts, todayLocal())) save();
  renderPlanHoy();`,
    reemplazo: `  if (seedTextReviews(state.texts, todayLocal())) save();`,
  },
  {
    nombre: 'Curso B1: reusar los números del A2, que ya están marcados como vistos',
    buscar: `  { id: 1014, n: 14, title: 'SPEAKING TEST 1 / Unit 1',`,
    reemplazo: `  { id: 14, n: 14, title: 'SPEAKING TEST 1 / Unit 1',`,
  },
  {
    nombre: 'Curso B1: que el repaso no se enfoque en las unidades del examen',
    buscar: `  const r = examen && examen.units;`,
    reemplazo: `  const r = null;`,
  },
  {
    nombre: 'Curso B1: decir "Units 1-1" para un speaking de una unidad',
    buscar: "unidades: r[0] === r[1] ? `Unit ${r[0]}` : `Units ${r[0]}-${r[1]}` };",
    reemplazo: "unidades: `Units ${r[0]}-${r[1]}` };",
  },
  {
    nombre: 'Curso B1: mostrarle el id (1014) en vez del número de BLOCKS (14)',
    buscar: `function numClase(c) { return c.n || c.id; }`,
    reemplazo: `function numClase(c) { return c.id; }`,
  },
  {
    nombre: 'Curso B1: borrar fechas por id, no por el número que él escribe',
    buscar: `sched[c.id] && numClase(c) >= lo && numClase(c) <= hi).map(c => c.id);`,
    reemplazo: `sched[c.id] && c.id >= lo && c.id <= hi).map(c => c.id);`,
  },
  {
    nombre: 'Sonnet 5.5: que vuelva a pensar y se coma el tope de las correcciones cortas',
    buscar: `    if (model === 'claude-sonnet-5-5') body.thinking = { type: 'between_tools' };`,
    reemplazo: '',
  },
  {
    nombre: 'Sonnet 5.5: mandar between_tools también a Opus, que lo rechaza',
    buscar: `    if (model === 'claude-sonnet-5-5') body.thinking = { type: 'between_tools' };`,
    reemplazo: `    body.thinking = { type: 'between_tools' };`,
  },
  {
    nombre: 'Sonnet 5.5: que el tutor y las correcciones sigan en Sonnet 4.5, que se retira',
    buscar: `timeoutMs = 120000, model = 'claude-sonnet-5-5', effort = null`,
    reemplazo: `timeoutMs = 120000, model = 'claude-sonnet-4-5', effort = null`,
  },
  {
    nombre: 'Análisis: volver a Sonnet 4.5',
    buscar: `      model: 'claude-opus-5-5',\n      effort: 'medium',`,
    reemplazo: `      model: 'claude-sonnet-4-5',\n      effort: 'medium',`,
  },
  {
    nombre: 'p. 109: dejar la tarea de speaking que era título de lección',
    buscar: `    ['Discuss what makes a job attractive.', null],`,
    reemplazo: '',
  },
  {
    nombre: 'Contenido de página: que el reemplazo no llegue dentro de las listas',
    buscar: `    if (Array.isArray(x)) return x.map(arreglar).filter(y => y !== null);`,
    reemplazo: `    if (Array.isArray(x)) return x;`,
  },
  {
    nombre: 'Sync: volver a tomar "ya no está en la nube" como borrado (se perdió la p. 111)',
    buscar: `      cloudUnit.batches = [...cloudBatches, ...localById.values()];`,
    reemplazo: `      cloudUnit.batches = [...cloudBatches, ...[...localById.values()].filter(b => !(state.syncedBatchIds || []).includes(b.id))];`,
  },
  {
    nombre: 'Sync: subir sin traer antes la nube',
    buscar: `    const actual = await window._fb.getDoc(ref);`,
    reemplazo: `    const actual = { exists: () => false };`,
  },
  {
    nombre: 'Sync: borrar una foto sin dejar el registro del borrado',
    buscar: `        recordDeletedBatches([batch.id]);\n`,
    reemplazo: '',
  },
  {
    nombre: 'Sync: ignorar los borrados que llegan de la nube',
    buscar: `const tumbas = new Set([...(state.deletedBatchIds || []), ...(imported.deletedBatchIds || [])]);`,
    reemplazo: `const tumbas = new Set([...(state.deletedBatchIds || [])]);`,
  },
  {
    nombre: 'Análisis: volver a exigir siempre una diferencia con el español',
    buscar: `If there is no real trap, return an empty string: that is a correct answer.`,
    reemplazo: `Always name a trap.`,
  },
  {
    nombre: 'Análisis: quitar la regla de no contradecir el libro',
    buscar: `6. NEVER CONTRADICT THE PAGE.`,
    reemplazo: `6. BE CREATIVE.`,
  },
  {
    nombre: 'Análisis: dejar la explicación de gramática sin idioma',
    buscar: `"explanation": "Clear explanation IN SPANISH (Colombian), written for this A2 student`,
    reemplazo: `"explanation": "Clear explanation, written for this A2 student`,
  },
  {
    nombre: 'p. 109: quitar los repetidos aunque la p. 112 no esté',
    buscar: `  if (!u || !(u.batches || []).some(b => b && (b.pages || []).includes(112))) return false;`,
    reemplazo: '',
  },
  {
    nombre: 'Repetidas: volver a comparar el texto exacto ("to have kids" ≠ "have kids")',
    buscar: `    .replace(/^to\\s+/, '')`,
    reemplazo: '',
  },
  {
    nombre: 'Progreso: al quitar una repetida, quedarse con el peor progreso',
    buscar: `  if (!q || (p.interval || 0) > (q.interval || 0)) u.fcProgress[nueva] = p;`,
    reemplazo: `  if (!q) u.fcProgress[nueva] = p;`,
  },
  {
    nombre: 'Progreso: renombrar una tarjeta sin mover su progreso',
    buscar: `    if (c.set.word && c.set.word !== v.word) moverProgreso(u, v.word, c.set.word);`,
    reemplazo: '',
  },
  {
    nombre: 'Unit 9: correr las correcciones sin poner antes los números de página',
    buscar: `  if (!merged._u9PagesV1 && fixU9Pages(merged.units)) merged._u9PagesV1 = true;\n`,
    reemplazo: '',
  },
  {
    nombre: 'Análisis: quitar la regla de que las opciones no son hechos',
    buscar: `━━ ANSWER OPTIONS ARE NOT FACTS ━━`,
    reemplazo: `━━ OPTIONS ━━`,
  },
  {
    nombre: 'Textos: no subir SEED_VERSION al agregar contenido (nunca le llegarían)',
    buscar: `  const SEED_VERSION = 21;   // v21: su guion de TikTok (video 6, motivación, disciplina y obsesión), txt_tiktok6`,
    reemplazo: `  const SEED_VERSION = 20;   // v21: su guion de TikTok (video 6, motivación, disciplina y obsesión), txt_tiktok6`,
  },
  {
    nombre: "Video 4 V2: que la corrección pise la frase que él editó",
    buscar: `if (t.body && t.body.includes(f5EN)) t.body = t.body.replace(f5EN, f5EN2);`,
    reemplazo: `if (t.body) t.body = f5EN2;`,
  },
  {
    nombre: "Video 4 V2: que el aparato nuevo reciba their names",
    buscar: `In many families there, people don't say women's names in public. And now`,
    reemplazo: `In many families there, people don't say their names in public. And now`,
  },
  {
    nombre: 'Video 4 V3: que el aparato nuevo reciba lo del médico y el ingeniero',
    buscar: `body: "You don't need to be a woman to stand up for women.\\n\\nYou just need to be human.`,
    reemplazo: `body: "You don't need to be a woman to stand up for women.\\n\\nYou don't need to be a doctor, an engineer, or anything special. You just need to be human.`,
  },
  {
    nombre: 'Video 4 V3: que el aparato nuevo reciba "In many places"',
    buscar: `\\n\\nIn many families there, people don't say women's names in public.`,
    reemplazo: `\\n\\nIn many places, people don't say women's names in public.`,
  },
  {
    nombre: 'Video 4 V3: que el aparato nuevo reciba "Use it."',
    buscar: `So don't take it for granted. Your voice is valuable.\\n\\nYou can't change a law.`,
    reemplazo: `So don't take it for granted. Your voice is valuable. Use it.\\n\\nYou can't change a law.`,
  },
  {
    nombre: 'Cambios de texto: que cambie el inglés aunque él haya editado la traducción',
    buscar: `if (t.body && t.trans && t.body.includes(en) && t.trans.includes(es)) {`,
    reemplazo: `if (t.body && t.trans && t.body.includes(en)) {`,
  },
  {
    nombre: 'Cambios de texto: que cambie solo el inglés y el Flip quede descuadrado',
    buscar: `      t.trans = t.trans.replace(es, es2);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Video 4 V3: que se salte el último cambio (el "Use it." se queda)',
    buscar: `      aplicarCambiosTexto(t, cambiosV4);`,
    reemplazo: `      aplicarCambiosTexto(t, cambiosV4.slice(0, 2));`,
  },
  {
    nombre: 'Video 4 V3: que la bandera se marque sin el texto en el aparato',
    buscar: `  if (!merged._tiktok4V3) {`,
    reemplazo: `  if (!merged._tiktok4V3) { merged._tiktok4V3 = true;`,
  },
  {
    nombre: 'Video 4 V4: que el aparato nuevo no reciba el bloque 3 ("Imagine you\'re twelve")',
    buscar: `stand up for women.\\n\\nYou just need to be human.\\n\\nImagine you're twelve, and your school days are over.`,
    reemplazo: `stand up for women.\\n\\nYou just need to be human.`,
  },
  {
    nombre: 'Video 4 V4: que el aparato nuevo reciba el "even" del bloque 6',
    buscar: `in public. And now, their voices`,
    reemplazo: `in public. And now, even their voices`,
  },
  {
    nombre: 'Video 4 V4: que el aparato nuevo no reciba el bloque 9 ("You can\'t change a law")',
    buscar: `So don't take it for granted. Your voice is valuable.\\n\\nYou can't change a law. But you can make sure people don't forget.\\n\\nSpeak up`,
    reemplazo: `So don't take it for granted. Your voice is valuable.\\n\\nSpeak up`,
  },
  {
    nombre: 'Video 4 V4: que la corrección meta otra traducción del bloque 3 que la semilla',
    buscar: `"Solo necesitas ser humano.\\n\\nImagina que tienes doce años`,
    reemplazo: `"Solo necesitas ser humano.\\n\\nImagina que tienes 12 años`,
  },
  {
    nombre: 'Video 4 V4: que se salte el último cambio (el bloque 9 no entra)',
    buscar: `      aplicarCambiosTexto(t, diezBloques);`,
    reemplazo: `      aplicarCambiosTexto(t, diezBloques.slice(0, 2));`,
  },
  {
    nombre: 'Video 4 V4: que la bandera se marque sin el texto en el aparato',
    buscar: `  if (!merged._tiktok4V4) {`,
    reemplazo: `  if (!merged._tiktok4V4) { merged._tiktok4V4 = true;`,
  },
  {
    nombre: 'Video 4: cambiarle una palabra a su guion',
    buscar: `Women can't even take a bus alone. They must`,
    reemplazo: `Women can't even take the bus alone. They must`,
  },
  {
    nombre: 'Video 4: que la traducción pierda una frase (el Flip no cuadra)',
    buscar: `Así que no lo des por sentado. Tu voz vale.\\n\\nNo puedes cambiar una ley. Pero`,
    reemplazo: `Así que no lo des por sentado. Tu voz vale.\\n\\nNo puedes cambiar una ley, pero`,
  },
  {
    nombre: 'Video 5: cambiarle una palabra a su guion',
    buscar: `For breakfast, I make scrambled eggs with plantain.`,
    reemplazo: `For breakfast, I make scrambled eggs with banana.`,
  },
  {
    nombre: 'Video 5: cambiarle una palabra a su traducción',
    buscar: `Hoy toca pierna… y me está matando.`,
    reemplazo: `Hoy es día de pierna… y me está matando.`,
  },
  {
    nombre: 'Video 5: que la traducción pierda una frase (el Flip no cuadra)',
    buscar: `Después del gimnasio abro mi local… y saco a Kylie. Ella es la que manda aquí.`,
    reemplazo: `Después del gimnasio abro mi local… y saco a Kylie, que es la que manda aquí.`,
  },
  {
    nombre: 'Video 5: que no llegue (sin su id en la semilla)',
    buscar: `{ id: 'txt_tiktok5', title: 'TikTok · Video 5',`,
    reemplazo: `{ id: 'txt_tiktok_5', title: 'TikTok · Video 5',`,
  },
  {
    nombre: 'Video 5: que entre al repaso por unidad (título con U<n>)',
    buscar: `title: 'TikTok · Video 5',`,
    reemplazo: `title: 'U10 · Video 5',`,
  },
  {
    nombre: 'Video 6: cambiarle una palabra a su guion',
    buscar: `        body: "This year was hard, I know.`,
    reemplazo: `        body: "This year was bad, I know.`,
  },
  {
    nombre: 'Video 6: que la traducción junte dos frases (el Flip no cuadra)',
    buscar: `        trans: "Este año fue duro, lo sé. Pero`,
    reemplazo: `        trans: "Este año fue duro, lo sé, pero`,
  },
  {
    nombre: 'Video 6 V2: que la corrección pise el texto que él editó',
    buscar: `if (t.body === v6EN && t.trans === v6ES) {`,
    reemplazo: `if (true) {`,
  },
  {
    nombre: 'Video 6 V2: que se quede el guion anterior',
    buscar: `{ t.body = v6EN2; t.trans = v6ES2; }`,
    reemplazo: `{ }`,
  },
  {
    nombre: 'Video 6 V2: que la bandera se marque sin el texto',
    buscar: `  if (!merged._tiktok6V2) {`,
    reemplazo: `  if (!merged._tiktok6V2) { merged._tiktok6V2 = true;`,
  },
  {
    nombre: 'Video 6: que no llegue (sin su id en la semilla)',
    buscar: `{ id: 'txt_tiktok6', title: 'TikTok · Video 6',`,
    reemplazo: `{ id: 'txt_tiktok_6', title: 'TikTok · Video 6',`,
  },
  {
    nombre: 'Video 6: que entre al repaso por unidad (título con U<n>)',
    buscar: `title: 'TikTok · Video 6',`,
    reemplazo: `title: 'U1 · Video 6',`,
  },
  {
    nombre: 'Doble toque: que el segundo toque vuelva a calificar',
    buscar: `  if (fcOcupada() || Date.now() - (fc.volteada || 0) < 300) return;`,
    reemplazo: `  if (Date.now() - (fc.volteada || 0) < 300) return;`,
  },
  {
    nombre: 'Doble toque: que voltear dos veces califique',
    buscar: `  if (fcOcupada() || Date.now() - (fc.volteada || 0) < 300) return;`,
    reemplazo: `  if (fcOcupada()) return;`,
  },
  {
    nombre: 'Doble toque: que caiga en el Skip de la tarjeta nueva',
    buscar: `  if (fcOcupada() || Date.now() - (fc.desde || 0) < 400) return;`,
    reemplazo: `  if (fcOcupada()) return;`,
  },
  {
    nombre: 'Doble toque: que el seguro no se suelte al avanzar',
    buscar: `  fc.pasando = 0;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Doble toque: que el seguro no venza',
    buscar: `!!fc.pasando && Date.now() - fc.pasando < 4000`,
    reemplazo: `!!fc.pasando`,
  },
  {
    nombre: 'Unidad: que Speaking vuelva a quedar escondida',
    buscar: `<button class="unit-tab" data-tab="speaking"`,
    reemplazo: `<button class="unit-tab ut-sec" data-tab="speaking"`,
  },
  {
    nombre: 'Unidad: que Reset vuelva arriba de las pestañas',
    buscar: `          <div class="unit-hero-title" id="uh-title"></div>`,
    reemplazo: `          <button onclick="openResetModal()">Reset</button><div class="unit-hero-title" id="uh-title"></div>`,
  },
  {
    nombre: 'Unidad: que una pestaña marque otra',
    buscar: `t.classList.toggle('active', t.dataset.tab === tab)`,
    reemplazo: `t.classList.toggle('active', t.dataset.tab !== tab)`,
  },
  {
    nombre: 'Unidad: que More no se quede abierto con una de las suyas',
    buscar: `  masPestanas(!!document.querySelector(\`.unit-tab.ut-sec[data-tab="\${tab}"]\`));\n`,
    reemplazo: `  masPestanas(false);\n`,
  },
  {
    nombre: 'Unidad: que More no cierre',
    buscar: `const abierto = abrir === undefined ? !barra.classList.contains('abierto') : !!abrir;`,
    reemplazo: `const abierto = abrir === undefined ? true : !!abrir;`,
  },
  {
    nombre: 'Unidad: que Pages no dibuje las fotos',
    buscar: `  if (tab === 'pages')    renderPagesTab();\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Unidad: que las fotos se dibujen al abrir cualquier pestaña',
    buscar: `  if (current.tab === 'pages') renderPagesTab();\n`,
    reemplazo: `  renderPagesTab();\n`,
  },
  {
    nombre: 'Unidad: que diga vacía con fotos esperando a Claude',
    buscar: `b && b.paraClaude).length;\n    const [icono`,
    reemplazo: `false).length;\n    const [icono`,
  },
  {
    nombre: 'Unidad: que al subir se quede en Pages sin ver el avance',
    buscar: `    showUnitTab('vocab');   // el avance`,
    reemplazo: `    // el avance`,
  },
  {
    nombre: 'Unidad: que cuente los phrasal verbs como páginas',
    buscar: `const n = ((u && u.batches) || []).filter(b => b && !String(b.id || '').startsWith('pv_')).length;`,
    reemplazo: `const n = ((u && u.batches) || []).length;`,
  },
  {
    nombre: 'Backup: que el aviso no salga nunca',
    buscar: `    && (d === null || d >= BACKUP_REMINDER_DAYS);`,
    reemplazo: `    && false;`,
  },
  {
    nombre: 'Backup: que no salga a quien nunca descargó',
    buscar: `    && (d === null || d >= BACKUP_REMINDER_DAYS);`,
    reemplazo: `    && (d !== null && d >= BACKUP_REMINDER_DAYS);`,
  },
  {
    nombre: 'Backup: que Later lo esconda para siempre',
    buscar: `    && state.backupReminderSnoozed !== todayLocal()  `,
    reemplazo: `    && !state.backupReminderSnoozed  `,
  },
  {
    nombre: 'Backup: que el Dashboard no lo dibuje',
    buscar: `  renderBackupReminder();\n  renderCourseTracker();\n`,
    reemplazo: `  renderCourseTracker();\n`,
  },
  {
    nombre: 'Dashboard: la fecha de fin del curso con clases sin programar',
    buscar: `        if (remaining.some(c => !sched[c.id])) return '';\n`,
    reemplazo: `        if (remaining.every(c => !sched[c.id])) return '';\n`,
  },
  {
    nombre: 'Dashboard: que el calendario vuelva a ser gigante',
    buscar: `  height: 20px; border-radius: 6px;`,
    reemplazo: `  aspect-ratio: 1; border-radius: 6px;`,
  },
  {
    nombre: 'Dashboard: que un aparato nuevo no pueda cargar el A2',
    buscar: `      <button class="btn btn-ghost" onclick="cargarA2Compartido()">📚 Load the A2 book (Units 1-10)</button>\`);`,
    reemplazo: `\`);`,
  },
  {
    nombre: 'Decirla: que el micrófono mire solo lo primero que oyó',
    buscar: `[dicho, ...todas].find(x => vozDice(x, w))`,
    reemplazo: `[dicho].find(x => vozDice(x, w))`,
  },
  {
    nombre: 'Decirla: que no acepte palabras que suenan igual',
    buscar: `grupos.find(g => g.includes(w)) || [w]`,
    reemplazo: `[w]`,
  },
  {
    nombre: 'Decirla: que cualquier palabra parecida pase',
    buscar: `estan && (/_{2,}|\\.{3}|…/.test(f) || largo(oido) <= largo(partes[0]) + 2)`,
    reemplazo: `estan`,
  },
  {
    nombre: 'Decirla: que lo que no entendió la voltee',
    buscar: `if (cual && esAlReves()) { flipCard(); return; }`,
    reemplazo: `{ flipCard(); return; }`,
  },
  {
    nombre: 'Decirla: que el micrófono siga prendido al voltearla',
    buscar: `!esAlReves())) fcCallar();`,
    reemplazo: `!esAlReves())) fc.oido = null;`,
  },
  {
    nombre: 'Decirla: que no deje decir la otra palabra que también sirve',
    buscar: `[v.word, ...tambienSeDice(v)]`,
    reemplazo: `[v.word]`,
  },
  {
    nombre: 'Decirla: que las que salen en inglés se queden sin micrófono',
    buscar: `const mic = fc.mode === 'classic' && falloVoz() ?`,
    reemplazo: `const mic = esAlReves() && falloVoz() ?`,
  },
  {
    nombre: 'Decirla: que una en inglés se voltee antes de acordarse',
    buscar: `if (cual && esAlReves()) { flipCard(); return; }`,
    reemplazo: `if (cual) { flipCard(); return; }`,
  },
  {
    nombre: 'Decirla: que una frase larga valga sin el not',
    buscar: ` && !faltan.includes('not')`,
    reemplazo: ``,
  },
  {
    nombre: 'Decirla: que se prenda mientras la voz habla',
    buscar: ` || (voz && (voz.speaking || voz.pending))`,
    reemplazo: ``,
  },
  {
    nombre: 'Decirla: que repita y oiga sin parar',
    buscar: ` && fcSola() && !fc.repetida`,
    reemplazo: ` && fcSola()`,
  },
  {
    nombre: 'Decirla: que al repetir diga la respuesta',
    buscar: `const suena = !esAlReves() && Sound`,
    reemplazo: `const suena = Sound`,
  },
  {
    nombre: 'Decirla: que se prenda sin que él la haya usado',
    buscar: `localStorage.getItem('devlearn_fcmic') === '1'`,
    reemplazo: `localStorage.getItem('devlearn_fcmic') !== '0'`,
  },
  {
    nombre: 'Decirla: que Again la vuelva olvidada',
    buscar: `Math.max(1, rating)) : SRS.initCard`,
    reemplazo: `rating) : SRS.initCard`,
  },
  {
    nombre: 'Decirla: que repetirla la programe dos veces',
    buscar: `const card = veces === 1 ? SRS.rate(`,
    reemplazo: `const card = veces ? SRS.rate(`,
  },
  {
    nombre: 'Decirla: que la que falló no vuelva pronto',
    buscar: `    if (card.dueDate > pronto) card.dueDate = pronto;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Decirla: que salgan palabras nuevas',
    buscar: `if (!v || !c || c.state === 'new' || c.state === 'learning') return false;`,
    reemplazo: `if (!v || !c) return false;\n  if (c.state === 'new') return true;`,
  },
  {
    nombre: 'Decirla: que toda la ronda salga al revés',
    buscar: `.slice(0, Math.floor((queue || []).length / 4))`,
    reemplazo: `.slice(0, (queue || []).length)`,
  },
  {
    nombre: 'Decirla: que el audio diga la respuesta al salir',
    buscar: `!isQuizEsToEn && !esAlReves()) {`,
    reemplazo: `!isQuizEsToEn) {`,
  },
  {
    nombre: 'Decirla: que salga al revés en Write',
    buscar: `return fc.mode === 'classic' && (fc.alReves`,
    reemplazo: `return (fc.alReves`,
  },
  {
    nombre: 'Decirla: que nunca descanse si no le sale',
    buscar: `if (fc.queue && veces < 3) fc.queue.splice(rating`,
    reemplazo: `if (fc.queue) fc.queue.splice(rating`,
  },
  {
    nombre: 'Repaso diario: que se quede en 5 tras Learn new words',
    buscar: `  fc.newOnly = false;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que los de Mari queden detrás de los viejos',
    buscar: `    || ((b.de === 'mari') - (a.de === 'mari')) ||`,
    reemplazo: `    ||`,
  },
  {
    nombre: 'Mis errores: que un acierto lo dé por arreglado de una',
    buscar: `const FALLOS_PASOS = [3, 7];`,
    reemplazo: `const FALLOS_PASOS = [];`,
  },
  {
    nombre: 'Mis errores: que un fallo no lo devuelva al principio',
    buscar: `if (!bien) return { ...f, paso: 0, toca:`,
    reemplazo: `if (!bien) return { ...f, toca:`,
  },
  {
    nombre: 'Mis errores: que vuelva el mismo día',
    buscar: `paso: 0, toca: enDias(hoy, 1), veces:`,
    reemplazo: `paso: 0, toca: hoy, veces:`,
  },
  {
    nombre: 'Mis errores: que salgan más de 5 al día',
    buscar: `cola: cola.slice(0, n), i: 0`,
    reemplazo: `cola, i: 0`,
  },
  {
    nombre: 'Mis errores: que una contracción quede mal',
    buscar: ` || explicaBien(falloAbre(escrito), falloAbre(f.buena), falloAbre(q))`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que el mismo error quede dos veces',
    buscar: `  return 'f' + a.toString(36) + b.toString(36);`,
    reemplazo: `  return 'f' + a.toString(36) + b.toString(36) + Math.random();`,
  },
  {
    nombre: 'Mis errores: que no se recojan los de los ejercicios',
    buscar: `  anotarFalloDe(fb, suya, buena, nota);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que no se recojan los de Mari',
    buscar: ` anotarFallosMari(ahora.informe.errores, ahora.unidad);`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que no se recojan los del mini examen',
    buscar: `      anotarFallosExamen(e, miniEx.resp);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que el examen anote también las que acertó',
    buscar: `    if (r === p.correcta) return;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que una de opciones no se pueda acertar',
    buscar: `    if (igual) buena = igual; else opciones = null;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que los viejos entren otra vez cada día',
    buscar: `  state.fallosTraidos = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que salga en el plan sin nada pendiente',
    buscar: `  if (!hechos && !faltan) return null;\n  const meta`,
    reemplazo: `  const meta`,
  },
  {
    nombre: 'Mis errores: que un error nuevo borre lo que ya practicó hoy',
    buscar: `  if (antes && antes.visto) f.visto = antes.visto;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que lo que escribió entre como HTML',
    buscar: `”\` : escapeHtml(f.q);`,
    reemplazo: `”\` : f.q;`,
  },
  {
    nombre: 'Mis errores: que lo mal oído cuente como error sin preguntar',
    buscar: `    if (dicho && falloBien(dicho, f)) return falloResponder(dicho);`,
    reemplazo: `    if (dicho) return falloResponder(dicho);`,
  },
  {
    nombre: 'Mis errores: que solo valga la primera forma en que lo oyó',
    buscar: `(ult.isFinal && todas.find(t => falloBien(t, f))) || `,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que el micrófono siga prendido al escribir',
    buscar: `function falloEscribir(si) { falloCallar(); if`,
    reemplazo: `function falloEscribir(si) { if`,
  },
  {
    nombre: 'Mis errores: que el micrófono siga prendido al salir',
    buscar: `  falloCallar();\n  if (page === 'fallos')`,
    reemplazo: `  if (page === 'fallos')`,
  },
  {
    nombre: 'Mis errores: que "25" y "twenty-five" sean distintos',
    buscar: `return falloNumeros(String(t || '').toLowerCase()`,
    reemplazo: `return (x => x)(String(t || '').toLowerCase()`,
  },
  {
    nombre: 'Llamar a Mari: que la pantalla completa se quede al colgar',
    buscar: `  if (c.cuadro) cancelAnimationFrame(c.cuadro);\n  callQuitarPantalla();\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Llamar a Mari: que lo que solo suena raro cuente como error',
    buscar: `  const errores = validos(r && r.errores).slice(0, 3);`,
    reemplazo: `  const errores = validos([...((r && r.errores) || []), ...((r && r.natural) || [])]).slice(0, 3);`,
  },
  {
    nombre: 'Llamar a Mari: que lo quitado vuelva en Fix my mistakes',
    buscar: `  if (state.fallos) delete state.fallos[falloId(e.dijo, e.mejor)];\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Mis errores: que quitar uno no lo borre',
    buscar: `  delete state.fallos[s.cola[s.i]];\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Explícame: que aparezca el botón sin clave',
    buscar: `  if (!card || AIService.mode !== 'claude' || !AIService.getKey()) return;\n  quitarExplica(fb);`,
    reemplazo: `  if (!card) return;\n  quitarExplica(fb);`,
  },
  {
    nombre: 'Explícame: que los botones se acumulen al fallar otra vez',
    buscar: `!AIService.getKey()) return;\n  quitarExplica(fb);`,
    reemplazo: `!AIService.getKey()) return;`,
  },
  {
    nombre: 'Explícame: que valga una frase que solo contiene la respuesta',
    buscar: `(n(escrito) === n(a) && smartCheck(escrito, a))`,
    reemplazo: `smartCheck(escrito, a)`,
  },
  {
    nombre: 'Explícame: que diga la respuesta al primer fallo',
    buscar: `fin = p && (e.bien || e.fallos >= 2);`,
    reemplazo: `fin = p && (e.bien || e.fallos >= 1);`,
  },
  {
    nombre: 'Explícame: que otra forma repita la misma explicación',
    buscar: `\${otraVez && e.r ? \``,
    reemplazo: `\${false ? \``,
  },
  {
    nombre: 'Explícame: que se muestre una práctica con dos espacios',
    buscar: `(frase.match(/_{2,}/g) || []).length !== 1) return null;`,
    reemplazo: `!frase) return null;`,
  },
  {
    nombre: 'Explícame: que la explicación entre como HTML',
    buscar: `  return escapeHtml(t).replace(/~~`,
    reemplazo: `  return t.replace(/~~`,
  },
  {
    nombre: 'Explícame: que falte en opción múltiple',
    buscar: `    ponerExplica(fb, sel, ans);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Explícame: que se quede cargando si la IA falla',
    buscar: `  } catch (err) { e.mal = 'It could not be explained right now. Check your connection and try again.'; }\n  e.pide = false;`,
    reemplazo: `  } catch (err) { return; }\n  e.pide = false;`,
  },
  {
    nombre: 'Explícame: que los mensajes salgan todos de una',
    buscar: `e.vistos = todo || quieto ? total : e.vistos + 1;`,
    reemplazo: `e.vistos = total;`,
  },
  {
    nombre: 'Explícame: que la práctica salga antes de leer',
    buscar: `const practica = !p || !listo ? '' :`,
    reemplazo: `const practica = !p ? '' :`,
  },
  {
    nombre: 'Explícame: que se tache la frase entera',
    buscar: `junto = mejor.c.A.size > 0;`,
    reemplazo: `junto = false;`,
  },
  {
    nombre: 'Explícame: que su respuesta entre como HTML en la comparación',
    buscar: `(igual.has(i) ? escapeHtml(x) : \`<\${tag}>\${escapeHtml(x)}</\${tag}>\`)`,
    reemplazo: `(igual.has(i) ? escapeHtml(x) : \`<\${tag}>\${x}</\${tag}>\`)`,
  },
  {
    nombre: 'Explícame: que compare con la primera respuesta y no con la más parecida',
    buscar: `.sort((x, y) => y.c.A.size - x.c.A.size);`,
    reemplazo: `;`,
  },
  {
    nombre: 'Llamar a Mari: que una clave mala se guarde',
    buscar: `if (mal) { _callError = mal;`,
    reemplazo: `if (false) { _callError = mal;`,
  },
  {
    nombre: 'Llamar a Mari: que el micrófono quede abierto al colgar',
    buscar: `c.mic && c.mic.getTracks().forEach(t => t.stop())`,
    reemplazo: `c.mic && c.mic.getTracks()`,
  },
  {
    nombre: 'Llamar a Mari: que Mari siga hablando si él la interrumpe',
    buscar: `if (s.interrupted) { callCallar(c);`,
    reemplazo: `if (s.interrupted) {`,
  },
  {
    nombre: 'Llamar a Mari: que se muestre un error que él no dijo',
    buscar: ` && suyo.includes(n(e.dijo)))`,
    reemplazo: `)`,
  },
  {
    nombre: 'Llamar a Mari: que Google corte antes de colgar',
    buscar: `const CALL_TOPE = 9 * 60 + 30;`,
    reemplazo: `const CALL_TOPE = 11 * 60;`,
  },
  {
    nombre: 'Llamar a Mari: que avise el final cada medio segundo',
    buscar: `    c.aviso = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'Llamar a Mari: que la transcripción tardía quede después de lo de ella',
    buscar: `if (quien === 'yo' && c.turnoMari && ult`,
    reemplazo: `if (false && ult`,
  },
  {
    nombre: 'Llamar a Mari: que no se guarde lo dicho',
    buscar: `  state.calls[c.id] = { at: Date.now(),`,
    reemplazo: `  state.callsX = { at: Date.now(),`,
  },
  {
    nombre: 'Llamar a Mari: que una llamada vacía quede en la lista',
    buscar: `if (!lineas.some(l => l.q === 'yo')) {`,
    reemplazo: `if (!lineas.length) {`,
  },
  {
    nombre: 'Llamar a Mari: que irse de la pantalla deje la llamada abierta',
    buscar: `  if (page !== 'call') callColgar();\n  else {`,
    reemplazo: `  if (page === 'call') {`,
  },
  {
    nombre: 'Llamar a Mari: que liberar espacio ofrezca borrar la clave',
    buscar: `ME_KEY, CALL_KEY]`,
    reemplazo: `ME_KEY]`,
  },
  {
    nombre: 'Llamar a Mari: que no se pueda pedir otra vez la revisión',
    buscar: `  _callPide = '';\n  if (_callVista`,
    reemplazo: `  if (_callVista`,
  },
  {
    nombre: 'Llamar a Mari: que lo corte cuando se queda pensando',
    buscar: `nivelVoz === 'normal' ? 1500 : 2400`,
    reemplazo: `1400`,
  },
  {
    nombre: 'Llamar a Mari: que se vaya de los temas de la unidad',
    buscar: `and then come back to a topic of the unit you have not talked about yet.`,
    reemplazo: `and then carry on.`,
  },
  {
    nombre: 'Llamar a Mari: que queden guiones bajos en la llamada escrita',
    buscar: `replace(/<[^>]*>|_+/g, '')`,
    reemplazo: `replace(/<[^>]*>/g, '')`,
  },
  {
    nombre: 'Llamar a Mari: que felicite una frase con errores',
    buscar: ` never praise a sentence that has one of the errores or any other mistake in it.`,
    reemplazo: ` any sentence is fine.`,
  },
  {
    nombre: 'Llamar a Mari: que lo copiado diga sin errores cuando no se revisó',
    buscar: '!r ? \'SIN REVISAR: la app no revisó los errores de esta llamada.\'',
    reemplazo: '!r ? \'ERRORES: ninguno\'',
  },
  {
    nombre: 'Llamar a Mari: que lo copiado no traiga lo que él dijo',
    buscar: '`LA LLAMADA\\n${c.lineas.map(',
    reemplazo: '`LA LLAMADA\\n${c.lineas.filter(l => l.q !== \'yo\').map(',
  },
  {
    nombre: 'Llamar a Mari: que Mari hable difícil de entrada',
    buscar: `=== 'normal' ? 'normal' : 'easy'; }`,
    reemplazo: `=== 'easy' ? 'easy' : 'normal'; }`,
  },
  {
    nombre: 'Llamar a Mari: que la llamada no use el nivel que escogió',
    buscar: `ultima.informe.errores : [], callNivel()));`,
    reemplazo: `ultima.informe.errores : []));`,
  },
  {
    nombre: 'Llamar a Mari: que el botón de más fácil no diga nada',
    buscar: `  callEnviar(c, { realtimeInput: { text: '[Your friend did not understand.`,
    reemplazo: `  (() => {})(c, { realtimeInput: { text: '[Your friend did not understand.`,
  },
  {
    nombre: 'Mini examen: una respuesta correcta mal puesta por fuera de las opciones',
    buscar: `q: 'What time are they going to have dinner?', correcta: 2,`,
    reemplazo: `q: 'What time are they going to have dinner?', correcta: 3,`,
  },
  {
    nombre: 'Mini examen: una prueba que no está en el texto',
    buscar: `prueba: "Marcos isn't one of them.",`,
    reemplazo: `prueba: "Marcos is not one of them.",`,
  },
  {
    nombre: 'Mini examen: poder escuchar tres veces',
    buscar: `miniEx.sonando || miniEx.escuchas >= ME_ESCUCHAS) return;`,
    reemplazo: `miniEx.sonando || miniEx.escuchas > ME_ESCUCHAS) return;`,
  },
  {
    nombre: 'Mini examen: que un audio que falla gaste una vez',
    buscar: `if (devolver) { miniEx.escuchas--;`,
    reemplazo: `if (devolver) {`,
  },
  {
    nombre: 'Mini examen: que el audio siga al salir',
    buscar: `function meAudioParar() {\n  _meAudio++;`,
    reemplazo: `function meAudioParar() {`,
  },
  {
    nombre: 'Mini examen: que el botón quede en Playing al volver',
    buscar: `JSON.stringify({ ...miniEx, sonando: false })`,
    reemplazo: `JSON.stringify(miniEx)`,
  },
  {
    nombre: 'Mini examen: calificar mal',
    buscar: `if (resp[s][i] === p.correcta) aciertos++;`,
    reemplazo: `if (resp[s][i] <= p.correcta) aciertos++;`,
  },
  {
    nombre: 'Mini examen: que no se guarde el resultado',
    buscar: `      recordStudyDate(); save();\n      miniEx = null; meGuardar();`,
    reemplazo: `      miniEx = null; meGuardar();`,
  },
  {
    nombre: 'Mini examen: que siga en el plan después de hecho',
    buscar: `  const falta = MINI_EXAMENES.find(e => !meIntentos(e.id).length);`,
    reemplazo: `  const falta = MINI_EXAMENES[0];`,
  },
  {
    nombre: 'TikTok V4: que la migración pise el texto que él editó',
    buscar: `if (t.body === v2EN && t.trans === v2ES) { t.body = v4EN; t.trans = v4ES; }`,
    reemplazo: `if (true) { t.body = v4EN; t.trans = v4ES; }`,
  },
  {
    nombre: 'Video 3: cambiarle una palabra a su guion de Cartagena',
    buscar: `In Barú, I went snorkeling.`,
    reemplazo: `In Barú, I went swimming.`,
  },
  {
    nombre: 'Video 3 B3: que la migración pise el bloque que él editó',
    buscar: `if (t.body && t.body.includes(b3EN)) t.body = t.body.replace(b3EN, b3EN2);`,
    reemplazo: `if (t.body) t.body = t.body.replace(b3EN, b3EN2);`,
  },
  {
    nombre: 'TikTok B6: que la migración pise el bloque que él editó',
    buscar: `if (t.body && t.body.includes(viejoEN)) t.body = t.body.replace(viejoEN, nuevoEN);`,
    reemplazo: `if (t.body && true) t.body = t.body.replace(viejoEN, nuevoEN);`,
  },
  {
    nombre: 'Ensayo con voz IA: que se copie sin la traducción',
    buscar: `en: t.body || '', es: t.trans || '' });`,
    reemplazo: `en: t.body || '' });`,
  },
  {
    nombre: 'Ensayo con voz IA: que el enlace no abra el cuadro de pegar',
    buscar: `href="\${ensayoUrl()}#pegar"`,
    reemplazo: `href="\${ensayoUrl()}"`,
  },
  {
    nombre: 'Respirar: que la marca ya no dependa del toggle',
    buscar: `if (st.breathing && /[,;:]$/.test(tok)) out +=`,
    reemplazo: `if (true && /[,;:]$/.test(tok)) out +=`,
  },
  {
    nombre: 'Bloques: que los renglones en blanco se vuelvan a ignorar',
    buscar: `    if (i > 0 && /\\n[ \\t]*\\n/.test(String(body).slice(pos, idx))) starts.add(i);`,
    reemplazo: `    if (i > 0 && /\\n[ \\t]*\\nZZZ/.test(String(body).slice(pos, idx))) starts.add(i);`,
  },
  {
    nombre: 'Página del libro: que el número leído no se guarde',
    buscar: `    if (paginas.length) batch.pages = paginas;`,
    reemplazo: '',
  },
  {
    nombre: 'Página del libro: dejar entrar números imposibles',
    buscar: `                  .filter(n => Number.isInteger(n) && n >= 1 && n <= 999);`,
    reemplazo: '                  .filter(n => !Number.isNaN(n));',
  },
  {
    nombre: 'Flashcards: que Start vuelva a traer toda la unidad cuando la pantalla dijo "N new words"',
    buscar: `  if (!dueOnly && unseen.length > 0) return shuffle(unseen);`,
    reemplazo: '',
  },
  {
    nombre: 'Voz: volver a borrar el apóstrofo de las contracciones',
    buscar: `    .replace(/(^|[^A-Za-z])['‘’]+|['‘’]+(?=[^A-Za-z]|$)/g, '$1')`,
    reemplazo: "    .replace(/['‘’]/g, '')",
  },
  {
    nombre: 'Frases: que la sección de frases desaparezca de My life',
    buscar: `    { titulo: '💬 Phrases I heard', fams: PHRASE_FAMILIES },`,
    reemplazo: '',
  },
  {
    nombre: 'Ponerse al día: que con 1423 pendientes cada ronda vuelva a traer nuevas',
    buscar: `    const alDia = due.overdue.length + due.learning.length + due.due.length < this.ATRASO;`,
    reemplazo: `    const alDia = true;`,
  },
  {
    nombre: 'Ponerse al día: que el foco de las unidades atrasadas siga adelantando con la pila alta',
    buscar: `    if (!foco || !foco.size || (adelantar && !alDia)) {`,
    reemplazo: `    if (!foco || !foco.size) {`,
  },
  {
    nombre: 'Ponerse al día: que el foco de un examen meta nuevas con la pila alta',
    buscar: `      push(nuevasL.slice(0, alDia ? nuevas : 0), limite);`,
    reemplazo: `      push(nuevasL.slice(0, nuevas), limite);`,
  },
  {
    nombre: 'Meta del día: contar calificaciones en vez de tarjetas',
    buscar: `    if (c && (c.history || []).some(x => x && x.date === hoy)) n++;`,
    reemplazo: `    n += ((c && c.history) || []).filter(x => x && x.date === hoy).length;`,
  },
  {
    nombre: 'Meta del día: que al terminar una ronda no ofrezca la siguiente',
    buscar: `  const otraRonda = isDailyRev && dueCount > 0 && hechasHoy < SRS.META_DIARIA;`,
    reemplazo: `  const otraRonda = false;`,
  },
  {
    nombre: 'Viaje: que el grupo de Cartagena desaparezca de My life',
    buscar: `    { titulo: '✈️ My trip to Cartagena', fams: TRIP_FAMILIES },`,
    reemplazo: '',
  },
  {
    nombre: 'Viaje: que las tarjetas del viaje no encuentren su frase del frente',
    buscar: `function lifeFamilies() { return SHOP_FAMILIES.concat(HOME_FAMILIES, PHRASE_FAMILIES, TRIP_FAMILIES); }`,
    reemplazo: `function lifeFamilies() { return SHOP_FAMILIES.concat(HOME_FAMILIES, PHRASE_FAMILIES); }`,
  },
  {
    nombre: 'Viaje: que tocar un grupo del viaje no abra nada',
    buscar: `  return VERB_FAMILIES.concat([vbBookFam(), vbShopAllFam(), vbHomeAllFam()], SHOP_FAMILIES, HOME_FAMILIES, PHRASE_FAMILIES, TRIP_FAMILIES);`,
    reemplazo: `  return VERB_FAMILIES.concat([vbBookFam(), vbShopAllFam(), vbHomeAllFam()], SHOP_FAMILIES, HOME_FAMILIES, PHRASE_FAMILIES);`,
  },
  {
    nombre: 'Etiqueta: dejar de reconocer phrasal verbs que la IA marcó como verb',
    buscar: `  if ((type === 'verb' || type === 'phrase') && partes.length > 1 && partes.slice(1).some(p => PHRASAL_PARTICLES.has(p))) {`,
    reemplazo: '  if (false) {',
  },
  {
    nombre: 'Página: que abrir una página borre el progreso del resto de la unidad',
    buscar: `  if (!fc.batchId) {
    Object.keys(u.fcProgress).forEach(word => {`,
    reemplazo: `  if (true) {
    Object.keys(u.fcProgress).forEach(word => {`,
  },
  {
    nombre: 'Página: retomar la sesión de una página en la unidad entera',
    buscar: `    if ((s.batchId || null) !== (batchId || null)) return null;   // cada página tiene su fila`,
    reemplazo: '',
  },
  {
    nombre: 'Verbs: volver a partir un sonido en dos familias',
    buscar: `{ id:"ied", kind:'reg'`,
    reemplazo: `{ id:"d3", kind:'reg'`,
  },
  {
    nombre: 'Verbs: el mismo verbo en dos familias',
    buscar: `["hug", "hugged",`,
    reemplazo: '["cry", "hugged",',
  },
  {
    nombre: 'Verbs: un regular con el sonido de otra familia',
    buscar: `["fix", "fixed", "/fɪkst/"`,
    reemplazo: '["fix", "fixed", "/fɪksd/"',
  },
  {
    nombre: 'mover BACKUP_KEY después de la línea de arranque',
    buscar: `let _unidadesTextoEnRepaso = [9, 10];
let state = loadState();`,
    reemplazo: `let state = loadState();
let _unidadesTextoEnRepaso = [9, 10];`,
  },
  {
    nombre: 'desincronizar el sello de build',
    buscar: `const APP_BUILD = '`,
    reemplazo: `const APP_BUILD = ' 0000-00-00z'.trim() && '`,
  },
  {
    nombre: 'romper la sintaxis del script principal',
    buscar: `function writeState() {`,
    reemplazo: `function writeState() { if (`,
  },
  {
    nombre: 'que un texto recordado vuelva siempre al día siguiente',
    buscar: `  const step = recordado ? Math.min(antes + 1, pasos.length - 1) : 0;`,
    reemplazo: `  const step = recordado ? Math.min(antes, pasos.length - 1) : 0;`,
  },
  {
    nombre: 'repartir todos los textos aprendidos para hoy',
    buscar: `    t.review = { step: 0, due: addDaysLocal(hoy, i), last: null };`,
    reemplazo: `    t.review = { step: 0, due: addDaysLocal(hoy, 0), last: null };`,
  },
  {
    nombre: 'olvidar programar el repaso al marcar un texto ✅',
    buscar: `  if (repasa) startTextReview(t, todayLocal());`,
    reemplazo: ``,
  },
  {
    nombre: 'repasar los textos de todas las unidades',
    buscar: `  return !!u && _unidadesTextoEnRepaso.includes(Number(u[1]));`,
    reemplazo: `  return !!u;`,
  },
  {
    nombre: 'repasar desde la primera página y no desde la última',
    buscar: `  return (ub - ua) || (pb - pa) || (tb - ta);`,
    reemplazo: `  return (ub - ua) || (pa - pb) || (ta - tb);`,
  },
  {
    nombre: 'que Listen de una frase lea el texto entero',
    buscar: `  speak(st.sentences[si], st.rate);\n}`,
    reemplazo: `  speak(st.sentences.join(' '), st.rate);\n}`,
  },
  {
    nombre: 'no abrir el menú de la frase',
    buscar: `        }</span><button class="tx-flip" onclick="sentenceMenu(\${si}, this)"`,
    reemplazo: `        }</span><button class="tx-flip" onclick="flipSentence(\${si})"`,
  },
  {
    nombre: 'volver a guardar abierta la lista del curso',
    buscar: `  const expanded = window.__courseOpen === true;`,
    reemplazo: `  const expanded = state.courseTrackerOpen === true;`,
  },
  {
    nombre: 'volver a pintar los niveles en el Dashboard',
    buscar: `  renderCalendar();\n  updateNavBadges();`,
    reemplazo: `  renderCalendar();\n  document.getElementById('dash-levels').innerHTML = '';\n  updateNavBadges();`,
  },
  {
    nombre: 'que una frase de podcast regale la respuesta en la pista',
    buscar: `["Here you go.", "", "", "al pasarle algo",`,
    reemplazo: `["Here you go.", "", "", "here you go: al pasarle algo",`,
  },
  {
    nombre: 'que la nube vuelva a ganar siempre el ✅ de un texto',
    buscar: `  if (aqui <= alla) return cloud;`,
    reemplazo: `  return cloud;`,
  },
  {
    nombre: 'olvidar la hora al marcar un texto ✅',
    buscar: `  t.markedAt = Date.now();   // ver mergeTextCopy: sin esto la nube lo desmarcaba`,
    reemplazo: ``,
  },
  {
    nombre: 'que la tarjeta de la unidad vuelva a ignorar las palabras vistas',
    buscar: `[[learned, 'mature'], [byState.review, 'seen'], [byState.learning, 'learning'], [byState.new, 'new']]`,
    reemplazo: `[[learned, 'mature'], [byState.learning, 'learning'], [byState.new, 'new']]`,
  },
  {
    nombre: 'que en la Unit 8 "Children\'s" vuelva al primer piso',
    buscar: `{ word: "Children's", set: { example: "Children's is on the second floor.",`,
    reemplazo: `{ word: "Children's", set: { example: "Children's is on the ground floor.",`,
  },
  {
    nombre: 'un ejemplo de la Unit 8 que no está impreso en la página',
    buscar: `{ word: 'take the stairs', set: { example: 'Should I take the STAIRS?',`,
    reemplazo: `{ word: 'take the stairs', set: { example: 'Take the stairs to the second floor.',`,
  },
  {
    nombre: 'unir una repetida aunque la que queda no esté en el aparato',
    buscar: `  return fixPageContent(units, { ...fix, unir: pares.filter(([, queda]) => hay(queda)) });`,
    reemplazo: `  return fixPageContent(units, { ...fix, unir: pares });`,
  },
  {
    nombre: 'olvidar una página de la Unit 8 en el arranque',
    buscar: `   ['_u8P93V1', fixU8P93], `,
    reemplazo: `   `,
  },
  {
    nombre: 'dejar las preguntas en el mazo aparte en vez de las flashcards',
    buscar: `  moveQuestionsToCards(merged.units);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que las preguntas de la p. 14 (Unit 2) no lleguen al arrancar',
    buscar: `  if (!merged._u2P14QuestionsV1 && addU2P14Questions(merged.units)) merged._u2P14QuestionsV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'olvidar las preguntas de una página de la Unit 9 en el arranque',
    buscar: `   ['_u9P103QuestionsV1', addU9P103Questions], `,
    reemplazo: `   `,
  },
  {
    nombre: 'que vocabKey vuelva a separar "a concert" de "concert"',
    buscar: `    .replace(/^(a|an|the)\\s+/, '')\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la corrección de la p. 16 (Unit 2) no corra al arrancar',
    buscar: `  if (!merged._u2P16V1 && fixU2P16(merged.units)) merged._u2P16V1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'volver a poner la inauguración de la p. 16 a las 6:00',
    buscar: `      set: { example: 'The opening reception is on Tuesday at 8:00 PM.',`,
    reemplazo: `      set: { example: 'The opening reception is on Tuesday at 6:00 PM.',`,
  },
  {
    nombre: 'no mandarle al análisis lo que la unidad ya tiene',
    buscar: `      known: unitKnownContent(unit, batch),\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el prompt no lleve la lista de lo que ya está en la unidad',
    buscar: `\${yaEnLaUnidad}━━ THE PAGE MARKS ITS OWN TARGET LANGUAGE ━━`,
    reemplazo: `━━ THE PAGE MARKS ITS OWN TARGET LANGUAGE ━━`,
  },
  {
    nombre: 'quitar la regla de las afirmaciones falsas',
    buscar: `- A task that asks the student to correct FALSE statements`,
    reemplazo: `- A task`,
  },
  {
    nombre: 'volver a avisar "incomplete" en una página sin speaking',
    buscar: `if (!(batch.speakingPrompts || []).length && !parsed.complete) faltan.push`,
    reemplazo: `if (!(batch.speakingPrompts || []).length) faltan.push`,
  },
  {
    nombre: 'olvidar la p. 22 de la Unit 2 en el arranque',
    buscar: `['_u2P22V1', fixU2P22], `,
    reemplazo: ``,
  },
  {
    nombre: 'que una foto agregada no guarde el número de página',
    buscar: `    if (pagina.length) b.pages = pagina;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que una foto que no se pudo guardar quede a medias',
    buscar: `      b.images = antes.images; b.pages = antes.pages; b.pagesByHand = antes.pagesByHand; b.pagesAt = antes.pagesAt;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la ✕ vuelva a ofrecer solo borrar la página con sus tarjetas',
    buscar: `    altText: soloFoto ? '📷 Remove only the photo' : '',\n    onAlt: soloFoto,\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que quitar solo la foto deje el número de página de la foto equivocada',
    buscar: `  if (b.pagesByHand) { delete b.pages; delete b.pagesByHand; b.pagesAt = Date.now(); }\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que soltar una foto sobre otra vuelva a agregarla en vez de intercambiarlas',
    buscar: `  if ((a.images || []).length && de.images.length === 1) {`,
    reemplazo: `  if (false) {`,
  },
  {
    nombre: 'que el número escrito a mano pise el de una página analizada',
    buscar: `    if (n) { if (!(b.pages || []).length || b.pagesByHand) { b.pages = n; b.pagesByHand = true; } }`,
    reemplazo: `    if (n) { b.pages = n; b.pagesByHand = true; }`,
  },
  {
    nombre: 'que la foto arrastrada no salga de la página de origen',
    buscar: `  de.images = de.images.filter((_, k) => k !== i);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'mover la foto en las páginas del momento de soltar (la nube ya las cambió)',
    buscar: `      const uAhora = getUnit(current.lid, current.uid);\n      const de = (uAhora?.batches || []).find(b => b.id === fromId);\n      const a = (uAhora?.batches || []).find(b => b.id === toId);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'guardar la foto agregada en la página vieja si llegó la nube',
    buscar: `    b = (uAhora?.batches || []).find(x => x.id === batchId) || b;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la copia vieja de la nube pise el número escrito después (Unit 1)',
    buscar: `          if (lt > ct || (!lt && !ct`,
    reemplazo: `          if ((!lt && !ct`,
  },
  {
    nombre: 'que la nube no traiga el número que él cambió después en el otro aparato',
    buscar: `          if (lt > ct || (!lt && !ct`,
    reemplazo: `          if (lt || (!lt && !ct`,
  },

  {
    nombre: 'que una foto con número no lleve la hora',
    buscar: `    if (pagina.length) { b.pagesByHand = true; b.pagesAt = Date.now(); }`,
    reemplazo: `    if (pagina.length) { b.pagesByHand = true; }`,
  },
  {
    nombre: 'que arrastrar una foto cambie los números sin la hora',
    buscar: `if (firma(b) !== antes[k]) b.pagesAt = t;`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 1 no se renumere al abrir la app',
    buscar: `  if (!merged._u1PagesV1 && fixU1Pages(merged.units)) merged._u1PagesV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que recuperar páginas de un respaldo pise lo que él renumeró después en la Unit 1',
    buscar: `    if (b.pagesAt) return;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 1 quede en otro orden',
    buscar: `    b.pages = [k + 1];\n`,
    reemplazo: `    b.pages = [k];\n`,
  },
  {
    nombre: 'que la nube cambie una página mientras se analiza (la respuesta se pierde)',
    buscar: `        if (lb && lb.analyzing && Date.now() - (lb.analyzingAt || 0) < 15 * 60 * 1000) { localById.delete(cb.id); return lb; }\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que una página marcada "analizando" hace horas nunca reciba la nube',
    buscar: `Date.now() - (lb.analyzingAt || 0) < 15 * 60 * 1000`,
    reemplazo: `true`,
  },
  {
    nombre: 'que una copia vieja de la nube pise la gramática regenerada aquí',
    buscar: `          if ((lb.generatedAt || 0) > (cb.generatedAt || 0)) {`,
    reemplazo: `          if (false) {`,
  },
  {
    nombre: 'que la gramática regenerada en la nube no llegue',
    buscar: `          if ((lb.generatedAt || 0) > (cb.generatedAt || 0)) {`,
    reemplazo: `          if (true) {`,
  },
  {
    nombre: 'que una página analizada aquí se quede sin tarjetas si en la nube estaba vacía',
    buscar: `            if (!(cb.vocab || []).length && (lb.vocab || []).length) cb.vocab = lb.vocab;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que recuperar de un respaldo no devuelva la gramática regenerada',
    buscar: `      if (mia && !b.analyzing && (b.grammar || []).length && (b.generatedAt || 0) > (mia.generatedAt || 0)) {`,
    reemplazo: `      if (false) {`,
  },
  {
    nombre: 'que un respaldo más viejo devuelva su gramática vieja',
    buscar: `(b.generatedAt || 0) > (mia.generatedAt || 0)) {`,
    reemplazo: `(b.generatedAt || 0) !== (mia.generatedAt || 0)) {`,
  },
  {
    nombre: 'que al recuperar la gramática se toquen las tarjetas',
    buscar: `  return ['grammar', 'exercises', 'speakingPrompts', 'grammarVersion', 'generatedAt', 'topics', 'title',`,
    reemplazo: `  return ['vocab', 'grammar', 'exercises', 'speakingPrompts', 'grammarVersion', 'generatedAt', 'topics', 'title',`,
  },
  {
    nombre: 'que la cita de Bruce siga siendo "en una semana"',
    buscar: `    ['Bruce has one week before the date. He can go to dance school and take a crash __.',\n`,
    reemplazo: `    ['(no está)',\n`,
  },
  {
    nombre: 'que el tema que sale de una frase falsa del audio se quede (p. 34)',
    buscar: `    quitarGramatica: ['Too + adjective + to + base verb'],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que las correcciones de la gramática nueva marquen su bandera con la gramática de mayo',
    buscar: `  return !!b && (b.grammarVersion || 0) >= 3;`,
    reemplazo: `  return !!b;`,
  },
  {
    nombre: 'que la Unit 8 no reciba sus preguntas al abrir la app',
    buscar: `  if (!merged._u8P89QV1 && addU8P89Questions(merged.units)) merged._u8P89QV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que una respuesta impresa de la Unit 8 no sea la del libro',
    buscar: `a: "Much better. I'll take them." },`,
    reemplazo: `a: "Much better. I'll buy them." },`,
  },
  {
    nombre: 'que la Unit 3 no se ordene al abrir la app',
    buscar: `  fixU3Order(merged.units);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el orden de la Unit 3 lleve bandera (una copia vieja de la nube lo desordenaría)',
    buscar: `  fixU3Order(merged.units);\n`,
    reemplazo: `  if (!merged._u3OrderV1 && fixU3Order(merged.units)) merged._u3OrderV1 = true;\n`,
  },
  {
    nombre: 'que al ordenar, las páginas sin número no queden al final',
    buscar: `return p.length ? p[0] : Infinity; };`,
    reemplazo: `return p.length ? p[0] : 0; };`,
  },
  {
    nombre: 'que el orden no sea estable',
    buscar: `    .sort((x, y) => (pagina(x.b) - pagina(y.b)) || (x.i - y.i))`,
    reemplazo: `    .sort((x, y) => (pagina(x.b) - pagina(y.b)) || (y.i - x.i))`,
  },
  {
    nombre: 'que las páginas viejas de la Unit 3 no reciban sus preguntas',
    buscar: `  if (!merged._u3P31ExtrasV1 && addU3P31Extras(merged.units)) merged._u3P31ExtrasV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 1 no reciba sus preguntas al abrir la app',
    buscar: `  if (!merged._u1P6ExtrasV1 && addU1P6Extras(merged.units)) merged._u1P6ExtrasV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que una palabra nueva de la Unit 1 entre aunque la unidad ya la tenga',
    buscar: `    if (ya.has(vocabKey(p.word))) return;\n    ya.add(vocabKey(p.word));\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el ejemplo de una palabra nueva no sea el del libro',
    buscar: `        example: "I'm not sure. Let's talk later."`,
    reemplazo: `        example: "I'm not sure. Let's talk tomorrow."`,
  },
  {
    nombre: 'que las preguntas de la Unit 1 corran antes de unir las repetidas',
    buscar: `   addU1P1Extras, addU1P2Extras,`,
    reemplazo: `   addU1P2Extras,`,
  },
  {
    nombre: 'que la p. 11 de la Unit 1 no se corrija al abrir la app',
    buscar: `  if (!merged._u1P11V1 && fixU1P11(merged.units)) merged._u1P11V1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que accent y rhythm sigan con la definición cruzada',
    buscar: `      ['accent → the characteristic stress pattern of sentences', 'accent → the particular way you pronounce sounds and words'],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el ejemplo falso de "non-native speakers" se quede',
    buscar: `    { word: 'non-native speakers', example: 'Only a small number`,
    reemplazo: `    { word: 'non-native speakers', example: 'Only a big number`,
  },
  {
    nombre: 'que hometown siga siendo "ciudad natal"',
    buscar: `    { word: 'hometown', set: { translation: 'tu ciudad (donde vives ahora)'`,
    reemplazo: `    { word: 'hometown', set: { translation: 'ciudad natal'`,
  },
  {
    nombre: 'que "Gloria is an engineer" (una opción del audio) siga de ejemplo',
    buscar: `    { word: 'engineer', example: 'Gloria is an engineer.', set: { example: 'Is Gloria an engineer?', exampleTranslation: '¿Gloria es ingeniera?' } },\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que Jin-soo siga saludando a "Mr. and Mrs. Jin-soo Park"',
    buscar: `      ['Nice to meet you, Mr. and Mrs. Jin-soo Park.', TELLER.example],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que no se quiten las tarjetas de nombres propios',
    buscar: `    quitarPalabras: ['Dallas', 'Paris City Tours', 'Seoul, South Korea'],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que "How interesting!" siga saliendo como error',
    buscar: `    g.commonErrors = (g.commonErrors || []).map(e => (e && e.wrong === 'How interesting!'`,
    reemplazo: `    g.commonErrors = (g.commonErrors || []).map(e => (e && e.wrong === 'How interesting?'`,
  },
  {
    nombre: 'que un tema repetido se quite aunque falte la página que lo enseña',
    buscar: `  if (hayLote(units, 'a2_1', u1Lote(4))) quitar.push('Contractions of the verb be', 'Information questions with be for a partner');`,
    reemplazo: `  quitar.push('Contractions of the verb be', 'Information questions with be for a partner');`,
  },
  {
    nombre: 'que "helps" quede repetida con "help" de la p. 8',
    buscar: `  unirEnLaUnidad(units, { unit: 'a2_1', id: u1Lote(10) }, [['stressing', 'stress'], ['helps', 'help']]);`,
    reemplazo: `  unirEnLaUnidad(units, { unit: 'a2_1', id: u1Lote(10) }, [['stressing', 'stress']]);`,
  },
  {
    nombre: 'que el análisis tome como pareja la línea de al lado en un ejercicio de emparejar',
    buscar: `  prints its two columns in MIXED order on purpose: a word and the line printed next to it\n  are NOT a pair.`,
    reemplazo: `  prints its two columns.`,
  },
  {
    nombre: 'que la copia de la nube borre el número escrito a mano',
    buscar: `          if (lt > ct || (!lt && !ct && lb.pagesByHand && (lb.pages || []).length && !cb.pagesByHand)) {`,
    reemplazo: `          if (false) {`,
  },

  {
    nombre: 'que la pantalla no baje sola al arrastrar hacia el borde',
    buscar: `      st.scroller = contenedor();\n      st.raf = requestAnimationFrame(bordes);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'volver a poner las páginas sin foto al final de la cuadrícula',
    buscar: `      else if (vacias.has(b)) puestos.push({ vacia: b });\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la cuadrícula no deje arrastrar fotos',
    buscar: `  }).join('');\n  enablePhotoDrag(grid);\n`,
    reemplazo: `  }).join('');\n`,
  },
  {
    nombre: 'esconder las páginas sin foto en una unidad sin fotos',
    buscar: `  // Sin fotos, la cuadrícula muestra las páginas a las que les falta la foto.\n  renderImagePreviews(imgs);\n`,
    reemplazo: `  if (imgs.length) renderImagePreviews(imgs);\n`,
  },
  {
    nombre: 'contar el lote de phrasal verbs como página sin foto',
    buscar: `!String(b.id || '').startsWith('pv_') && !b.analyzing);`,
    reemplazo: `!b.analyzing);`,
  },
  {
    nombre: 'repetir una pregunta que la unidad ya tiene como tarjeta',
    buscar: `    if (!k || !c.translation || ya.has(k)) return;`,
    reemplazo: `    if (!k || !c.translation) return;`,
  },
  {
    nombre: 'que las preguntas del análisis no entren a las tarjetas',
    buscar: `      yaEnLaPagina.add(k);\n      parsed.vocabulary.push(c);\n`,
    reemplazo: `      yaEnLaPagina.add(k);\n`,
  },
  {
    nombre: 'aceptar del análisis una "pregunta" sin signo de pregunta',
    buscar: `!/\\?$/.test(c.word) || `,
    reemplazo: ``,
  },
  {
    nombre: 'volver a "servir" el concentrado en My life',
    buscar: `"tool:scoop": {"en": "I fill the bag with kibble using a <b>scoop</b>."`,
    reemplazo: `"tool:scoop": {"en": "I serve the kibble with a <b>scoop</b>."`,
  },
  {
    nombre: 'no repartir los textos aprendidos al arrancar',
    buscar: `  seedTextReviews(merged.texts, todayLocal());\n`,
    reemplazo: ``,
  },
  {
    nombre: 'volver a forzar en el prompt la forma impresa ("I like a basketball game")',
    buscar: `Otherwise write a short, natural \${levelName} sentence built from words printed on these pages (their form may change: plural, verb ending),`,
    reemplazo: `Otherwise write a short \${levelName} sentence using ONLY words printed on these pages,`,
  },
  {
    nombre: 'que la corrección de la p. 14 (Unit 2) no corra al arrancar',
    buscar: `  if (!merged._u2P14V1 && fixU2P14(merged.units)) merged._u2P14V1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'un ejemplo de la Unit 2 con una palabra que la página no imprime',
    buscar: `set: { example: 'I like basketball games.', exampleTranslation: 'Me gustan los partidos de baloncesto.' }`,
    reemplazo: `set: { example: 'I like basketball games a lot.', exampleTranslation: 'Me gustan los partidos de baloncesto.' }`,
  },
  {
    nombre: 'que en la Unit 7 "out of the question" vuelva a ser "acceptable"',
    buscar: `    { word: 'acceptable', set: CUESTION },\n`,
    reemplazo: ``,
  },
  {
    nombre: 'un ejemplo de la Unit 7 que no está impreso en la página',
    buscar: `{ word: 'took', set: CUATRO_HORAS },`,
    reemplazo: `{ word: 'took', set: { example: 'I took a photo of the mountains.' } },`,
  },
  {
    nombre: 'que la Unit 7 vuelva a dar por error "It will be hard to decline"',
    buscar: `      ['If an offer is tempting, it will be hard to decline.', 'If an offer will be tempting, it is hard to decline.'],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'quitar un tema repetido de la Unit 7 sin la página que lo enseña',
    buscar: `  if (!hayLote(units, 'a2_7', u7Lote(paginaQueLoEnsena))) return;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que en la Unit 7 "give you a hand" pierda su progreso al renombrarla',
    buscar: `    if (c.set.word && c.set.word !== v.word) moverProgreso(u, v.word, c.set.word);\n`,
    reemplazo: ``,
  },
  {
    nombre: 'correr el lote de phrasal verbs de la Unit 7 antes que las páginas',
    buscar: `   ['_u7P81V1', fixU7P81], ['_u7P82V1', fixU7P82], ['_u7P83V1', fixU7P83], ['_u7PhrasalV1', fixU7Phrasal],`,
    reemplazo: `   ['_u7PhrasalV1', fixU7Phrasal], ['_u7P81V1', fixU7P81], ['_u7P82V1', fixU7P82], ['_u7P83V1', fixU7P83],`,
  },
  {
    nombre: 'que la Unit 7 no reciba sus preguntas al abrir la app',
    buscar: `   ['_u7P82QV1', addU7P82Questions], ['_u7P83QV1', addU7P83Questions]]`,
    reemplazo: `   ['_u7P82QV1', addU7P82Questions]]`,
  },
  {
    nombre: 'volver a guardar todo el estado en cada apertura (setTheme)',
    buscar: `  if (cambio) save();\n}`,
    reemplazo: `  save();\n}`,
  },
  {
    nombre: 'que la sincronización vuelva a escribir el estado de inmediato',
    buscar: `  state.lastCloudSeen = ms;\n  save();`,
    reemplazo: `  state.lastCloudSeen = ms;\n  saveNow();`,
  },
  {
    nombre: 'que Vocabulary vuelva a dibujar las ~2900 tarjetas de una vez',
    buscar: `  grid.insertAdjacentHTML('beforeend', list.slice(desde, hasta).map(vocabCardHtml).join(''));`,
    reemplazo: `  grid.insertAdjacentHTML('beforeend', list.slice(desde).map(vocabCardHtml).join(''));`,
  },
  {
    nombre: 'que loadState lea el respaldo comprimido como si fuera texto',
    buscar: `      const st = migrateState(JSON.parse(leerRespaldo(raw)));`,
    reemplazo: `      const st = migrateState(JSON.parse(raw));`,
  },
  {
    nombre: 'un error en el descompresor (bloques guardados)',
    buscar: `      n += len; pos += len;`,
    reemplazo: `      n += len;`,
  },
  {
    nombre: 'un error en el descompresor (distancias)',
    buscar: `      for (let i = 0; i < len; i++, n++) out[n] = out[n - dist];`,
    reemplazo: `      for (let i = 0; i < len; i++, n++) out[n] = out[n - dist + 1];`,
  },
  {
    nombre: 'fechar el respaldo aunque no se haya podido escribir',
    buscar: `    .catch(e => console.warn('Daily backup failed:', e))`,
    reemplazo: `    .catch(e => { localStorage.setItem(BACKUP_KEY + '_date', today); })`,
  },
  {
    nombre: 'compactar el respaldo aunque la carga haya fallado',
    buscar: `  if (window.__loadCorrupt || _respaldoEnCurso) return;`,
    reemplazo: `  if (_respaldoEnCurso) return;`,
  },
  {
    nombre: 'que el respaldo diario vuelva a ir sin comprimir',
    buscar: `  return 'gz1:' + b64;`,
    reemplazo: `  return texto;`,
  },
  {
    nombre: 'quitar las copias de la Unit 4 sin anotarlas como borradas (la nube las devolvería)',
    buscar: `    if (st) st.deletedBatchIds = [...new Set([...(st.deletedBatchIds || []), copia.id])];\n`,
    reemplazo: ``,
  },
  {
    nombre: 'juntar la copia de la Unit 4 perdiendo las tarjetas que solo ella tenía',
    buscar: `      ya.set(k, v.word);\n      b.vocab.push(v);`,
    reemplazo: `      ya.set(k, v.word);`,
  },
  {
    nombre: 'que la Unit 4 vuelva a decir que él tiene tres hermanos',
    buscar: `    { word: 'sibling', set: { example: "Even though I'm the older sibling, he's a little taller than I am."`,
    reemplazo: `    { word: 'sibling', set: { example: 'I have three siblings: two brothers and one sister.'`,
  },
  {
    nombre: 'que la p. 46 vuelva a dar como hecho una opción del audio',
    buscar: `    { word: 'multi-generational', set: { example: 'About (20% / 70% / 90%) of all households are multi-generational.'`,
    reemplazo: `    { word: 'multi-generational', set: { example: 'About 70% of all households are multi-generational.'`,
  },
  {
    nombre: 'correr las páginas de la Unit 4 antes de juntar las copias',
    buscar: `  if (!merged._u4MergeV1 && fixU4Merge(merged.units, merged)) merged._u4MergeV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 4 se siga llamando como la nombró el análisis',
    buscar: `  if (u.title === 'Family Relationships and Extended Family') u.title = 'Talking about People';\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 4 no reciba su nombre nuevo al arrancar',
    buscar: `  if (!merged._u4TitleV1 && fixU4Title(merged.units)) merged._u4TitleV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 6 deje "for quarters" en vez de "for starters"',
    buscar: `    { word: 'quarters', set: { word: 'for starters',`,
    reemplazo: `    { word: 'quarters-no', set: { word: 'for starters',`,
  },
  {
    nombre: 'que la Unit 6 una "once" antes de que nazca "once or twice a week"',
    buscar: `  unirEnLaUnidad(units, { unit: 'a2_6', id }, [\n    ['once', 'once or twice a week'],`,
    reemplazo: `  unirEnLaUnidad(units, { unit: 'a2_6', id }, [\n    ['once', 'once or twice a weak'],`,
  },
  {
    nombre: 'que el ejercicio de unir de la p. 63 siga con las respuestas desordenadas',
    buscar: `'up to date → uses new or recent technology', 'defective → has a problem'] } }`,
    reemplazo: `"up to date → isn't working", 'defective → has a problem'] } }`,
  },
  {
    nombre: 'que la respuesta inventada sobre su hermano se quede',
    buscar: `    { word: 'Are you (or is someone you know) dependent on or addicted to a smart phone?', set: { example: 'Yes. / No.' } },\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el prompt vuelva a dejar inventar datos de él en los ejemplos',
    buscar: `Never state a fact about the student, his family or his things`,
    reemplazo: `Feel free to state a fact about the student, his family or his things`,
  },
  {
    nombre: 'que la Unit 6 no se ordene por página al arrancar',
    buscar: `  fixU6Order(merged.units);   // sin bandera`,
    reemplazo: `  // sin bandera`,
  },
  {
    nombre: 'que la Unit 6 no corra al arrancar',
    buscar: `  if (!merged._u6PagesV1 && fixU6Pages(merged.units)) merged._u6PagesV1 = true;\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 3 vuelva a decir "My son has a runny nose"',
    buscar: `    ['runny nose', 'My son has a runny nose because of allergies.', "I don't feel well. I have a runny nose.", 'No me siento bien. Tengo mocos.'],\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que "to her" se quede repetida en la p. 88',
    buscar: `[['to her', 'her'], ['to the salesperson', 'salesperson']]`,
    reemplazo: `[['to the salesperson', 'salesperson']]`,
  },
  {
    nombre: 'que la Unit 9 no se ordene al arrancar',
    buscar: `  fixU9Order(merged.units);   // sin bandera`,
    reemplazo: `  // sin bandera`,
  },
  {
    nombre: 'que la trampa de "should" de la p. 110 siga en inglés',
    buscar: `"Después de 'should' va el verbo solo, sin 'to': 'You should change', no 'You should to change'. Como 'deberías cambiar' en español, que tampoco lleva nada en medio."],`,
    reemplazo: `"Never add 'to' after 'should'."],`,
  },
  {
    nombre: 'que la p. 117 vuelva a dar como hecho "Positive thinking isn\'t going to help"',
    buscar: `      example: "Positive thinking isn't going to help your dreams come true. (Not the writer's opinion: \\"Stay positive!\\")",`,
    reemplazo: `      example: "Positive thinking isn't going to help your dreams come true.",`,
  },
  {
    nombre: 'que se quede la pregunta que inventa en qué es bueno',
    buscar: `  fixPageContent(units, { unit: 'a2_10', page: 116, quitarPalabras: ['What are you really good at?'] });\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que "Change partners" se quede en la p. 115',
    buscar: `    cambios: [['CHANGE PARTNERS: Role-play the conversation again.', null]] });`,
    reemplazo: `    cambios: [] });`,
  },
  {
    nombre: 'que una unidad nueva restaurada (el B1) llegue sin su descripción',
    buscar: `          if (!u.description && bu.description) u.description = bu.description;\n        });`,
    reemplazo: `        });`,
  },
  {
    nombre: 'que llenar una foto "para Claude" pise una página que ya tiene tarjetas',
    buscar: `      const vacia = mia && !(mia.vocab || []).length && !(mia.grammar || []).length && !(mia.exercises || []).length;`,
    reemplazo: `      const vacia = !!mia;`,
  },
  {
    nombre: 'que la página llenada pierda su número al sincronizar (sin pagesAt)',
    buscar: `  if ((llena.pages || []).length) { aqui.pages = llena.pages.slice(); aqui.pagesAt = Date.now(); }`,
    reemplazo: `  if ((llena.pages || []).length) { aqui.pages = llena.pages.slice(); }`,
  },
  {
    nombre: 'que las fotos "para Claude" queden en el orden en que las subió',
    buscar: `        ordenar.forEach(k => ordenarPorPagina(state.units, k));`,
    reemplazo: ``,
  },
  {
    nombre: 'que el repaso diario vuelva a sacar las atrasadas de una sola unidad',
    buscar: `  for (let n = 0; out.length < (items || []).length; n++) filas.forEach(f => { if (n < f.length) out.push(f[n]); });`,
    reemplazo: `  filas.forEach(f => out.push(...f));`,
  },
  {
    nombre: 'que el repaso siga enfocado después del speaking test',
    buscar: `  const examen = COURSE_SYLLABUS.find(c => c.exam && !hechas.has(c.id) && !(sched[c.id] && sched[c.id] < hoy));`,
    reemplazo: `  const examen = COURSE_SYLLABUS.find(c => c.exam && !hechas.has(c.id));`,
  },
  {
    nombre: 'que el repaso no se enfoque en las unidades del speaking test',
    buscar: `  const session = SRS.buildDailySession(state.units, 20, foco && foco.keys, !!(foco && foco.atrasadas));`,
    reemplazo: `  const session = SRS.buildDailySession(state.units, 20);`,
  },
  {
    nombre: 'que sin examen de unidades por delante el repaso vuelva a quedar sin foco',
    buscar: `  if (!r) return unidadesAtrasadas(st, nivel);`,
    reemplazo: `  if (!r) return null;`,
  },
  {
    nombre: 'que adelantar las unidades atrasadas no traiga palabras nuevas',
    buscar: `    if (adelantar) {`,
    reemplazo: `    if (false) {`,
  },
  {
    nombre: 'que cuenten como atrasadas las unidades de otro nivel',
    buscar: `    .filter(u => u && u.lid === nivel)`,
    reemplazo: `    .filter(u => u)`,
  },
  {
    nombre: 'que cuente como atrasada una unidad con pocas palabras sin ver',
    buscar: `    .filter(f => f.sinVer >= 30)`,
    reemplazo: `    .filter(f => f.sinVer >= 0)`,
  },
  {
    nombre: 'que al adelantar salgan primero las preguntas del speaking',
    buscar: `push(intercalarUnidades([...nuevas.filter(x => x.word.type !== 'question'), ...nuevas.filter(x => x.word.type === 'question')]), Math.round(maxCards * 0.5));`,
    reemplazo: `push(intercalarUnidades(nuevas), Math.round(maxCards * 0.5));`,
  },
  {
    nombre: 'que la bienvenida salga aunque la carga haya fallado',
    buscar: `  if (!window.__loadCorrupt && necesitaBienvenida(state)) abrirBienvenida();`,
    reemplazo: `  if (necesitaBienvenida(state)) abrirBienvenida();`,
  },
  {
    nombre: 'que la bienvenida salga en un aparato que solo tiene textos',
    buscar: `  return !conPaginas && !(st.texts || []).length && !st.profile;`,
    reemplazo: `  return !conPaginas && !st.profile;`,
  },
  {
    nombre: 'que se puedan escoger niveles sin libro',
    buscar: `  return id === 'a2';`,
    reemplazo: `  return true;`,
  },
  {
    nombre: 'que el botón Restore de siempre deje de preguntar',
    buscar: `    const preguntar = alTerminar ? o => o.onConfirm() : confirmAction;`,
    reemplazo: `    const preguntar = o => o.onConfirm();`,
  },
  {
    nombre: 'que una cuenta con datos en la nube igual pase por el nombre y el nivel',
    buscar: `  if (!necesitaBienvenida(state)) {
    cerrarBienvenida();`,
    reemplazo: `  if (false) {
    cerrarBienvenida();`,
  },
  {
    nombre: 'que la bienvenida se quede esperando si la nube no responde',
    buscar: `    avisarNubeRevisada(false);`,
    reemplazo: ``,
  },
  {
    nombre: 'que la nube vuelva a borrar el día de la copia descargada',
    buscar: `    state.lastExport = fechaMasReciente(localLastExport, imported.lastExport);`,
    reemplazo: ``,
  },
  {
    nombre: 'que la nube vuelva a borrar el "Later" del aviso de respaldo',
    buscar: `    state.backupReminderSnoozed = fechaMasReciente(localSnoozed, imported.backupReminderSnoozed);`,
    reemplazo: ``,
  },
  {
    nombre: 'que gane la fecha más vieja del respaldo',
    buscar: `  return [a, b].filter(Boolean).sort().pop();`,
    reemplazo: `  return [a, b].filter(Boolean).sort().shift();`,
  },
  {
    nombre: 'que la lista de estudiantes salga aunque Firebase no deje leerla',
    buscar: `  if (!gente) { sec.style.display = 'none'; return; }`,
    reemplazo: `  if (!gente) gente = [];`,
  },
  {
    nombre: 'que cada visita se anote sin límite de tiempo',
    buscar: `    if (Date.now() - antes < 30 * 60 * 1000) return;`,
    reemplazo: ``,
  },
  {
    nombre: 'que "Yesterday" diga otra cosa',
    buscar: `  if (dias === 1) return \`Yesterday \${hora}\`;`,
    reemplazo: `  if (dias === 2) return \`Yesterday \${hora}\`;`,
  },
  {
    nombre: 'que la Unit 5 vuelva a dejar los platos raros con su país',
    buscar: `    ['Peruvian grilled fish', 'grilled fish'],`,
    reemplazo: ``,
  },
  {
    nombre: 'que la Unit 5 vuelva a decir "I\'m a real treat"',
    buscar: `    { word: 'real treat', set: { word: 'a meat and potatoes man',`,
    reemplazo: `    { word: 'real treat', set: { word: 'real treat',`,
  },
  {
    nombre: 'que la Unit 5 vuelva a dar por error "We have apples"',
    buscar: `    t.commonErrors = (t.commonErrors || []).filter(e => !(e && ['We have apples.', 'Do you have some eggs?'].includes(e.wrong)));`,
    reemplazo: `    t.commonErrors = (t.commonErrors || []).filter(e => !(e && ['Do you have some eggs?'].includes(e.wrong)));`,
  },
  {
    nombre: 'que la Unit 5 no reciba sus preguntas al abrir la app',
    buscar: `['_u5P58QV1', addU5P58Questions], ['_u5P59QV1', addU5P59Questions]]`,
    reemplazo: `['_u5P58QV1', addU5P58Questions]]`,
  },
  {
    nombre: 'que la lista de las que más falla no salga en Flashcards',
    buscar: `  html += renderPalabrasDificiles(palabrasDificiles(state.units));\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la lista de las que más falla salga desordenada',
    buscar: `    .sort((a, b) => b.lapses - a.lapses || String(a.unit.lid).localeCompare(String(b.unit.lid)) || a.unit.uid - b.unit.uid)\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que la lista de las que más falla pierda el sonido',
    buscar: `      <button class="audio-btn" onclick="speak(this.dataset.say)" data-say="\${escapeHtml(v.word)}" title="Hear it">🔊</button>\n`,
    reemplazo: ``,
  },
  {
    nombre: 'que el menú de la frase vuelva a usar la traducción guardada al abrir (Flip desaparece tras sincronizar)',
    buscar: `  const tieneES = !!frasesTraducidas(t)[si];`,
    reemplazo: `  const tieneES = !!(t && (t.translation || [])[si]);`,
  },
  {
    nombre: 'que la traducción por frases no salga de trans',
    buscar: `  return t.trans ? splitSentences(t.trans) : (t.translation || []);`,
    reemplazo: `  return t.translation || [];`,
  },
  {
    nombre: 'que una cita que cierra la frase ya no la corte ("I\'d be happy to." Finally… en una sola)',
    buscar: `    .split(/(?<=[.!?])\\s+|(?<=[.!?]["”])\\s+(?=["“¿¡]?[A-ZÁÉÍÓÚÑ])/)`,
    reemplazo: `    .split(/(?<=[.!?])\\s+/)`,
  },
  {
    nombre: 'que "23rd" vuelva a buscar la palabra "rd"',
    buscar: `            if (ordinal) {`,
    reemplazo: `            if (false) {`,
  },
  {
    nombre: 'que "23rd" se diga "twenty-three" y no "twenty-third"',
    buscar: `  const words = /\\d(?:st|nd|rd|th)$/i.test(String(raw)) ? ordinalEnglish(numberToEnglish(n)) : numberToEnglish(n);`,
    reemplazo: `  const words = numberToEnglish(n);`,
  },
  {
    nombre: 'que "live" sola vuelva a sonar "láiv"',
    buscar: `    .replace(/^live([.!?]?)$/i, 'liv$1');`,
    reemplazo: `;`,
  },
  {
    nombre: 'que "live music" se diga "liv"',
    buscar: `    if (enVivo.includes(next)) return \`live \${next}\`;`,
    reemplazo: ``,
  },
  {
    nombre: 'que el lector vuelva a decir la palabra sola',
    buscar: `  const decir = palabraParaDecir(el, word);`,
    reemplazo: `  const decir = word;`,
  },
  {
    nombre: 'que el texto marcado hoy por error deje de verse',
    buscar: `  return (texts || []).filter(t => textReviewDue(t) && t.review.last === hoy && t.review.step > 0);`,
    reemplazo: `  return [];`,
  },
  {
    nombre: 'que "I forgot parts" también salga como recordado hoy',
    buscar: `t.review.last === hoy && t.review.step > 0);`,
    reemplazo: `t.review.last === hoy);`,
  },
  {
    nombre: 'que el plan del speaking no adelante ningún texto',
    buscar: `  return pendiente && pendiente < due ? pendiente : due;`,
    reemplazo: `  return due;`,
  },
  {
    nombre: 'que el plan vuelva a pedir lo que ya repasó ese día',
    buscar: `plan[d].includes(unidad) && (t.review.last || '') < d);`,
    reemplazo: `plan[d].includes(unidad));`,
  },
  {
    nombre: 'que el plan siga mandando después del viernes',
    buscar: `  if (!dias.length || hoy > dias[dias.length - 1]) return due;`,
    reemplazo: `  if (!dias.length) return due;`,
  },
  {
    nombre: 'que el día del examen ya no salga lo que faltó el jueves',
    buscar: `'2026-10-15': [9, 10], '2026-10-16': [] };`,
    reemplazo: `'2026-10-15': [9, 10] };`,
  },
  {
    nombre: 'que My texts no muestre los botones en los textos del plan',
    buscar: `            \${toca && toca <= hoy ? \``,
    reemplazo: `            \${textReviewDue(t) && t.review.due <= hoy ? \``,
  },
  {
    nombre: 'que el aviso de restaurar vuelva a listar las 112 páginas una por una',
    buscar: `  if (items.length <= maximo) return items.map(nombre);`,
    reemplazo: `  return items.map(nombre);`,
  },
  {
    nombre: 'que el aviso no se pueda desplazar (el botón Restore queda fuera)',
    buscar: `margin-bottom:24px;max-height:55vh;overflow-y:auto;">`,
    reemplazo: `margin-bottom:24px;">`,
  },
  {
    nombre: 'que los phrasal verbs vuelvan a entrar dos veces',
    buscar: `(b.title === PV[key].title || b.id === 'pv_' + key)`,
    reemplazo: `(b.title === PV[key].title)`,
  },
  {
    nombre: 'que sus textos vuelvan a aparecer en el aparato de otra persona',
    buscar: `  if (aparatoSuyo && (merged._u7SeedVersion || 0) < SEED_VERSION) {`,
    reemplazo: `  if ((merged._u7SeedVersion || 0) < SEED_VERSION) {`,
  },
  {
    nombre: 'que la nube vuelva a ganar siempre las fechas de las clases',
    buscar: `    const fuente = a > b ? local : b > a ? nube : (nube[id] !== undefined ? nube : local);`,
    reemplazo: `    const fuente = nube[id] !== undefined ? nube : local;`,
  },
  {
    nombre: 'que cambiar la fecha de una clase no guarde la hora del cambio',
    buscar: `  sched[id + '_t'] = time || '06:00';\n  marcarFechasDeClase([id]);`,
    reemplazo: `  sched[id + '_t'] = time || '06:00';`,
  },
  {
    nombre: 'que el final no quede el lunes 19',
    buscar: `    merged.classSchedule[89] = '2026-10-19';`,
    reemplazo: ``,
  },
  {
    nombre: 'que el botón del A2 busque un archivo que no existe',
    buscar: `    const r = await fetch('a2.json', { cache: 'no-store' });`,
    reemplazo: `    const r = await fetch('a2-compartido.json', { cache: 'no-store' });`,
  },
  {
    nombre: 'que tras restaurar la pantalla siga en "No flashcards yet"',
    buscar: `        refrescarPaginaActual();\n        updateNavBadges();`,
    reemplazo: `        updateNavBadges();`,
  },
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'devlearn-mut-'));
let fallos = 0;

/** Corre la suite contra una copia. Devuelve true si pasó (verde). */
function suitePasa(rutaIndex) {
  try {
    execFileSync(process.execPath,
      ['--test', ...listaDePruebas()],
      { cwd: RAIZ, env: { ...process.env, DEVLEARN_INDEX: rutaIndex }, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function listaDePruebas() {
  return fs.readdirSync(__dirname)
    .filter(f => f.endsWith('.test.js'))
    .map(f => path.join('tests', f));
}

// La referencia: sin mutar, la suite tiene que estar en verde. Si no, no se
// puede concluir nada de las mutaciones.
const rutaBase = path.join(tmp, 'base.html');
fs.writeFileSync(rutaBase, ORIGINAL);
if (!suitePasa(rutaBase)) {
  console.error('✗ La suite ya está en rojo sin mutar nada. Arregla eso primero.');
  process.exit(1);
}
console.log('✓ referencia: la suite pasa con el index.html actual\n');

for (const m of MUTACIONES) {
  const apariciones = ORIGINAL.split(m.buscar).length - 1;
  if (apariciones !== 1) {
    console.error(`✗ "${m.nombre}": el texto a mutar aparece ${apariciones} veces, se esperaba 1.`);
    console.error('  El código cambió; actualiza esta mutación.');
    fallos++;
    continue;
  }

  const ruta = path.join(tmp, `mut-${fallos}-${Date.now()}.html`);
  fs.writeFileSync(ruta, ORIGINAL.replace(m.buscar, m.reemplazo));

  if (suitePasa(ruta)) {
    console.error(`✗ ${m.nombre}\n    la suite siguió en VERDE — ninguna prueba lo atrapa`);
    fallos++;
  } else {
    console.log(`✓ ${m.nombre}\n    la suite se pone en rojo, como debe`);
  }
  fs.unlinkSync(ruta);
}

fs.rmSync(tmp, { recursive: true, force: true });

console.log();
if (fallos) {
  console.error(`${fallos} de ${MUTACIONES.length} mutaciones no se detectan.`);
  process.exit(1);
}
console.log(`Las ${MUTACIONES.length} mutaciones se detectan. La suite sirve.`);
