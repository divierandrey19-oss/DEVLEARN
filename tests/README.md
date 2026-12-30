# Pruebas

```sh
node --test tests/*.test.js        # la suite (rápida, sin dependencias)
node tests/verificar-mutaciones.js # comprueba que la suite sirve de algo
```

Node 18 o superior. No hay `npm install`: la suite usa solo `node:test` y
`node:assert`, igual que la app no tiene build ni dependencias.

## Cómo funcionan

La app es un solo `index.html` de 20.000 líneas, así que no hay nada que
importar. Cada prueba **recorta del HTML real** la función que va a probar y la
ejecuta con un `localStorage` de mentira (`tests/harness.js`). Se prueba el
código que de verdad se publica, no una copia que se desactualiza sola.

El recorte se apoya en el formato del archivo: las funciones de primer nivel
empiezan en la columna 0 y cierran con un `}` en la columna 0. Si eso cambia,
el arnés **lanza** en vez de devolver vacío — una prueba que no encuentra su
función tiene que fallar, no pasar por no haber mirado nada.

## Qué cubren

`guards.test.js` — Los tres guardias de `writeState()` que el CLAUDE.md marca
como intocables, más el camino del límite de almacenamiento: que borrar y
reintentar funcione, y que un guardado fallido devuelva el valor viejo a su
sitio.

`heal-store.test.js` — `healBloatedStore()`, que escribe en `localStorage`
sin pasar por `writeState()`. Cubre el caso normal (un guardado válido con
fotos incrustadas sí se compacta) y el que borraba datos (con `__loadCorrupt`
no toca el disco).

`load-state.test.js` — De dónde salen los datos al abrir: la clave actual, las
claves viejas, el respaldo diario, una importación pendiente, y cuándo se
levanta `__loadCorrupt`.

`startup-order.test.js` — Que toda constante usada durante la carga esté
declarada **antes** de `let state = loadState()`. Es el fallo de
`U7_WH_BACKFILL`, que ya pasó dos veces: las funciones se elevan, las
constantes no, y una declarada tarde hace que la carga devuelva el estado
vacío.

`publish-checks.test.js` — Que los dos bloques `<script>` compilen, y que
`DEVLEARN_BUILD` y `APP_BUILD` digan lo mismo y sigan donde la app los busca.

`rec-challenge.test.js` — El reto de 20 días grabándose: que un día perdido
corte la racha, que hoy sin grabar todavía no la corte, que un día no cuente
dos veces y que los días de otro dispositivo se sumen en vez de pisarse.

`page-questions.test.js` — Preguntas para el roleplay por página (él es flojo
para preguntar): del tema del libro, casi todas abiertas. Primero iban en un mazo
aparte; él las quería dentro de las flashcards, con su repaso, y que salieran
solas al subir la foto. Ahora son tarjetas de la página (etiqueta "Question"): el
análisis las pide, las de las pp. 109 a 113 pasan del mazo aparte sin repetirse,
y una pregunta que la unidad ya tiene como tarjeta no entra dos veces. Las de las pp. 13 y 14 de la
Unit 2, que se subieron antes, son solo las principales (él lo pidió así).
Las de la Unit 9 (pp. 97 a 107), para el speaking test: las que el libro imprime
tal cual, más las que cada página practica, después de que las páginas tienen
número.

`page-photo.test.js` — Agregarle la foto a una página que se subió sin ella
(Units 1 y 3 a 6): la unidad muestra esas páginas con 📷, la foto se guarda con su
número de página sin analizarla otra vez (no cuesta nada) y sin tocar tarjetas ni
progreso; si no se puede guardar, todo queda como estaba. Así esas páginas se pueden
revisar contra el libro desde su respaldo, como las demás. Si se equivoca de página: la ✕ ofrece
"Remove only the photo" (sin borrar la página), y una foto se puede arrastrar
(mantener presionada) a la página correcta; solo se mueve la foto, no las tarjetas.
Soltarla sobre una página con foto las intercambia. Cada puesto de la cuadrícula es
una página fija, en el orden del libro (también las que no tienen foto), así que la
foto queda donde la suelta; al llevarla al borde, la pantalla se desplaza sola.
El 2 de octubre numeró la Unit 1 del 1 al 11, salió, volvió a entrar y los números
eran los de antes: `fixU1Pages` los pone otra vez, sin mover fotos, y cada número
escrito lleva su hora (`pagesAt`).

`page-review.test.js` — Repasar una sola página: que la baraja traiga solo sus
palabras, que abrirla no borre el progreso del resto de la unidad, y que la
sesión guardada de una página no se retome en la unidad entera ni al revés.

`word-kind.test.js` — La etiqueta de la flashcard (Verb, Noun, Phrasal verb…):
que cada tipo de la IA tenga la suya, que un phrasal verb marcado como "verb"
se reconozca igual, y que sin tipo conocido no salga una etiqueta equivocada.

`speakable.test.js` — Lo que lee la voz: que las contracciones (I've, we're,
I'll) conserven su apóstrofo y que las comillas alrededor de una palabra se
sigan quitando. Y "live": sola, la voz decía "láiv" (en vivo); ahora sola es el
verbo ("liv"), y en el lector deciden las palabras de al lado (`comoSuenaEnLaFrase`):
"animals that live on" → "liv", "live music" → "live music", "she lives" → "livs".

`fc-unit-card.test.js` — La tarjeta de cada unidad en Flashcards: que cuente
las palabras ya vistas (azules) en vez de decir "291 words to start" con varias
estudiadas, y que la leyenda explique todos los colores de los puntos.

`fc-queue.test.js` — Qué trae la sesión al tocar Start: las pendientes si hay,
si no las nuevas (lo que dice la pantalla), y la unidad entera solo cuando ya
no hay nada nuevo.

`book-pages.test.js` — Las páginas se llaman como en su libro ("p. 109"): que
solo entren números razonables, que el nombre salga bien y que el análisis los
pida y los guarde.

`analysis-prompt.test.js` — Lo que se le pide a la IA al leer una página: que
busque phrasal verbs y expresiones y los guarde enteros, sin saltarse la regla
de solo lo impreso, y que "phrasal verb" sea un tipo válido. También que copie
los ejemplos del libro palabra por palabra (en la p. 110 uno decía lo contrario),
que las expresiones vayan completas ("No offense, but…", "keep your ideas to
yourself"), que "work hard" no cuente como phrasal verb y que los verbos vayan en
forma base, y que las frases citadas como ejemplo en la regla no se cuelen como
vocabulario si la página no las imprime. Y, por lo que salió en la gramática de las
pp. 109-111: la trampa del español solo si es real, la frase de contexto de un
completar sigue la misma situación, como mucho dos temas "derived" en una página
que no enseña gramática, y nada de lo que escribe puede contradecir el libro.
La explicación y la trampa de la gramática van en español (con Opus, la p. 112
salió con ambas en inglés porque el prompt no decía el idioma). Y, por la Unit 2: el
análisis recibe las tarjetas y los temas que la unidad ya tiene en otras páginas, para
no repetirlos; las frases de un "corrige las afirmaciones falsas" no son hechos; y el
aviso "no role play scenes" solo sale si la respuesta se cortó (una página sin speaking
es correcta). Y si la página no
trae una frase con la palabra, el ejemplo tiene que ser inglés natural aunque cambie
la forma impresa (en la p. 14 de la Unit 2 salió "I like a basketball game").

`u10-p110-fix.test.js` — La corrección única de la p. 110 (Unit 10), hecha
comparando su respaldo con la foto: ningún ejemplo al revés del libro,
expresiones completas, "That's just the way it is" agregada una sola vez, todo
ejemplo nuevo impreso en la página, y la bandera marcada solo si la página estaba
en el aparato. Usa `fixBookPage()`, el mismo mecanismo que las páginas siguientes.

`analysis-model.test.js` — Leer las páginas usa Opus 5.5 (lo eligió él). El resto
de la app pasó de Sonnet 4.5, que se retira el 30 de noviembre de 2026, a
Sonnet 5.5 con `thinking: { type: 'between_tools' }`: sin pensar, como trabajaba
Sonnet 4.5, para que lo que piensa no se coma los topes cortos de las
correcciones (`disabled` es un 400 en ese modelo, y Opus no acepta
`between_tools`). La respuesta se lee por tipo de bloque, porque Opus empieza
pensando y leer solo el primer bloque daba vacío; un rechazo del filtro de
seguridad es el error `REFUSAL`, y `effort` / `fallbacks` solo van en la llamada
que los pide.

`sync-merge.test.js` — Celular y computador sin perder páginas. El 29 de
septiembre el computador, abierto desde antes, subió su copia vieja y la unión
tomó la p. 111 del celular por borrada. Ahora solo borra una página el registro
explícito de que él la borró (`deletedBatchIds`, unido entre aparatos); cada
aparato trae la nube antes de subir y al volver a la pestaña; y "Restore missing
pages" agrega desde un respaldo solo las páginas que faltan, con sus correcciones. Y el ✅
de un texto: el 1 de octubre la p. 109 se desmarcó sola porque al juntar con la
nube ganaba siempre la copia de la nube; ahora gana el ✅ marcado más reciente. Lo mismo con el
número de página escrito a mano: gana el más reciente, y una copia sin hora no
pisa uno con hora (la nube le devolvió a la Unit 1 sus números viejos). Y la gramática regenerada: el 2 de octubre regeneró la p. 26 de la Unit 3, la
nube trajo su copia vieja y tuvo que pagar otra regeneración. Ahora gana lo que se
generó más recientemente (`generatedAt`), y una página que se está analizando
(`analyzingAt`, hasta 15 minutos) no la cambia la nube. Y "Restore missing pages" también devuelve, desde un
respaldo, la gramática que allá es más nueva, sin tocar tarjetas ni progreso: así
recuperó las 8 páginas que la nube le había devuelto a la gramática de mayo.
El mismo agujero se tragaba los ejercicios de gramática del botón "Create
exercises" (7 de noviembre, con los de A1 y A2): los escribía dentro de la
gramática pero dejaba `generatedAt` igual, así que las dos copias empataban,
ganaba la nube y cada sincronización los borraba. Ahora el botón sube esa hora.

`u10-content-fix.test.js` — La gramática, los ejercicios y el speaking de las
pp. 109-111, corregidos a mano con `fixPageContent()`: las tareas de speaking que
eran títulos de lecciones, la "trampa" falsa del if, el error común que decía lo
contrario de Sophie, traducciones literales. Solo reemplaza textos que siguen
exactamente como los dejó el análisis. También la p. 112 (explicación y trampa
al español) y los repetidos de la p. 109 que la p. 112 ya enseña, solo si la
p. 112 está en el aparato. Y la p. 113: una sola tarea de speaking para la
conversación, y "to have kids" de la p. 109 fuera porque la p. 113 tiene "have
kids" — con `vocabKey()`, que ahora reconoce esas repetidas al analizar.

`texts-u10.test.js` — Los textos de la Unit 10 que él memoriza: en la semilla,
con traducción, máximo 170 palabras (lo pidió), con lo que él contó de su vida
(no lo que se supuso: "nunca nos quedamos hasta tarde") y entregados subiendo
`SEED_VERSION`. El de las pp. 114-115 cuenta los 15 de su sobrina (23 de
octubre, Cartagena) y tiene tantas frases como su traducción, para que Flip
cuadre. El de las pp. 116-117: sus sueños, y las fortalezas y debilidades que él dijo
(trabajador, disciplinado, constante; fluidez y ahorrar).

`dashboard-layout.test.js` — El Dashboard en el orden que él eligió (hoy, el
curso, el progreso), sin lo que se quitó por repetido, sin que
`renderDashboard` busque un elemento que ya no existe (rompería la pantalla), y
con la lista del curso arrancando en las próximas 3 clases. Desde el 27 de
diciembre es más corto: sin accesos (están en el plan y en el menú) ni cifras
(están en Progress), "continuar" en un renglón, el calendario de la racha bajito,
y la fecha de fin del curso solo con todas las clases programadas (con 3 de 86
decía "You would finish on January 4").

`unidad-orden.test.js` — La página de la unidad, primero lo de estudiar (27 de
diciembre). Arriba iban Reset, subir fotos y las fotos de las páginas: con 11,
la gramática empezaba 1345 px más abajo (ahora, a 338). Today, Flashcards,
Grammar, Exercises y Speaking están siempre a la vista en el celular; las demás,
detrás de "⋯ More". Las fotos, subir y Reset viven en la pestaña Pages, y solo se
dibujan ahí. Cada botón dice qué abre con `data-tab`, no por su posición. Una
unidad con fotos subidas para Claude lo dice, en vez de "This unit is empty".
"Free space" se quitó: las fotos volvían de IndexedDB al abrir la app.

`mini-examen.test.js` — El examen de reading y listening (28 de diciembre).
Revisa el contenido (400 palabras o más, cada respuesta con su frase exacta en
el texto, todas las opciones explicadas, la correcta no se delata por larga ni por
la letra) y que funcione: dos escuchas y no tres, un audio que falla no gasta una,
salir guarda las respuestas, las blancas avisan, y sale en el plan hasta hacerlo.
Para agregar otro, una entrada más en `MINI_EXAMENES`: estas pruebas lo revisan.

`decirla-en-ingles.test.js` — Tarjetas al revés en el repaso (27 de diciembre):
5 de cada 20 muestran el español, él dice la palabra y voltea. Solo las que ya
reconoce bien, primero las que nunca ha dicho. Again no la vuelve olvidada
(`calificarAlReves`): se repite en la ronda y vuelve en 3 días. Si otra palabra
tiene la misma traducción, dice "Also correct". Y el repaso diario ya no se queda
en 5 tarjetas después de "Learn new words".
Con el micrófono (29 de diciembre) la dice y el navegador escribe qué entendió:
si es la palabra (o una que suena igual, o con la misma traducción) se voltea
sola; si no, le dice qué oyó, en naranja, sin dar la respuesta ni calificar.
Está en todas las de Classic: las que salen en inglés las lee, y no se voltean.
Desde que lo usa una vez se prende solo ("Automatic"), cuando la voz de la app se
calla: encima, se oiría a sí misma y la daría por buena.

`aviso-backup.test.js` — El recordatorio de descargar una copia es un renglón del
Dashboard, no una barra que tapaba el pie de todas las pantallas. Que siga
saliendo (a los 7 días, en ámbar a los 30 o si nunca descargó), que Later dure
solo ese día, y que se vaya al descargar.

`sentence-menu.test.js` — Escuchar una sola frase del texto: el botón 🔄 de
cada frase abre un menú con 🔊 Listen (solo esa frase, y el cursor queda ahí
para ◀ y 🔁) o 🔄 Flip. Antes solo volteaba, y para oír una frase había que
escuchar el texto entero. La traducción por frases sale siempre de `trans`
(`frasesTraducidas`): en el computador, la nube sincronizaba con el texto
abierto, el texto pasaba a ser la copia de la nube sin la lista armada al
abrirlo, y el menú quedaba solo con Listen. Una cita que cierra la frase
también la corta ('"I'd be happy to." Finally…' eran una sola), si lo que
sigue va en mayúscula; y "23rd" se dice "twenty-third" en vez de buscar "rd".

`text-review.test.js` — El repaso espaciado de los textos aprendidos, para que
no se le olviden los de la unidad anterior: al marcar ✅ vuelve mañana; si se lo
sabe, cada vez más espaciado (3, 7, 14, 30, 60 días); si se le olvidaron partes,
mañana otra vez. Solo las Units 9 y 10, las que más le sirven para el speaking
(lo pidió él). Los que ya tenía aprendidos se reparten uno por día, de la última
página hacia atrás, sin mover nada ya programado. Lo que marcó "I remembered
it" hoy queda a la vista en la tarjeta, con ▶ Open y ↩ I forgot parts: el 6 de
octubre lo tocó por error y no sabía cuál texto había sido. Y "I remembered it"
pregunta antes de marcar (`confirmarRecordado`), en el Dashboard y en My texts:
se equivoca seguido de botón. Para el speaking del 16 de octubre siguen el plan
que pidió (`planDeRepaso`): el martes 13 los de la Unit 9, el miércoles los de
la 10 y el jueves todos, aunque su fecha sea más adelante; el que no repasó ese
día sigue saliendo, también el viernes del examen (el 16 en la mañana quería
repasar los que le faltaron y ya no aparecían), y pasado el viernes vuelve a
mandar solo su fecha. Desde el 8 de noviembre repasa, además de la 9 y la 10, los textos de las unidades del speaking que tenga por delante (`unidadesDeTextoSegunFoco` lee `focoDelRepaso`): con el Speaking Test Check del B1, las Units 6-9. El Dashboard las fija (`fijarUnidadesDeTexto`) antes de usar `textInReview`; la unidad base (9, 10) va en `_unidadesTextoEnRepaso`, declarada antes del arranque porque `seedTextReviews` corre en la carga.

`u9-fix.test.js` — La Unit 9 revisada contra las fotos: números de página por
id, letra mal leída (Teri, cast), ejemplos que mezclaban opciones, opciones de
"Scan for facts" tomadas como hechos, el ejercicio que adivinaba el audio, y
tarjetas repetidas ("go kayaking" / "kayaking", "burned" / "burn"). Él ya había
estudiado toda la unidad: `moverProgreso` pasa el progreso de una tarjeta
renombrada o repetida a la que queda, y si las dos tenían, queda el mejor.

`u8-fix.test.js` — La Unit 8 revisada contra las fotos, igual que la 9: ejemplos
sacados de ejercicios con el pronombre borrado ("I need in size 40"), opciones de
un ejercicio o de un audio tomadas como hechos, un dato del plano al revés
(Children's), sweatshirt = buzo y ground floor = primer piso. Todo ejemplo nuevo
está en la transcripción de su página; las repetidas se unen pasando el progreso,
y solo si la que queda está en el aparato.

`u1-fix.test.js` — La Unit 1, revisada contra sus fotos (respaldo del 2 de
octubre). Se analizó en julio, antes de las reglas nuevas, y enseñaba cosas
falsas: las afirmaciones F de CONFIRM CONTENT como ejemplos, accent y rhythm con
la definición cruzada (el ejercicio de emparejar imprime las columnas en
desorden), opciones del audio como hechos, "hometown" como "ciudad natal" y
"Mr. and Mrs. Jin-soo Park". También: gramática que daba por error frases
correctas, temas repetidos (solo se quitan si está la página que los enseña),
verbos en forma base y tarjetas repetidas unidas sin perder progreso. Los
lotes van por id (`u1Lote`, una función: una constante no existiría aún en el
arranque).

`u1-extras.test.js` — Lo que le faltaba a la Unit 1, que él pidió después de la
revisión: preguntas en las flashcards de cada página (se subió antes de que el
análisis las hiciera; tenía 0) y 17 palabras y expresiones impresas que el
análisis de julio no sacó. Los ejemplos se copian de la página palabra por
palabra, y lo que la unidad ya tiene no se repite.

`u3.test.js` — La Unit 3 en el orden del libro. En mayo subió 8 de sus 11
páginas y el 2 de octubre agregó las que faltaban (25, 27, 28), que quedaron
al final. `fixU3Order` las ordena por número en cada arranque, sin bandera:
la nube junta los lotes en el orden que trae, y una copia vieja las volvería a
desordenar. Y las 8 páginas viejas reciben sus preguntas (`addPageExtras`). Después las regeneró
(gramática v3) y `fixU3P27`…`fixU3P35` corrigen lo que salió mal: la cita de Bruce
"en una semana" (es mañana), un tema hecho con una frase falsa del audio, la
conversación repetida en el speaking y tres traducciones. Las que tocan la
gramática nueva solo marcan su bandera si la página ya está en v3 en ese aparato.

`u8-questions.test.js` — Las 40 preguntas de la Unit 8 en las flashcards (se
subió antes de que el análisis las hiciera). Las impresas llevan la respuesta del
libro; las de su vida, la de sus textos de My life.

`respaldo-comprimido.test.js` — La guardia 3, comprimida. El respaldo diario
era una segunda copia entera del estado y, con diez unidades, entre las dos
llenaban el 97% de lo que Chrome deja guardar. Ahora va comprimido ("gz1:" +
gzip en base64, ~23%), con la compresión del navegador, y se comprueba que sale
idéntico antes de reemplazar el anterior. loadState() lo lee con un
descompresor propio y síncrono (el arranque no puede esperar), probado contra
zlib en todos sus niveles y contra CompressionStream. Uno roto levanta
`__loadCorrupt`, como cualquier carga fallida. El respaldo viejo se comprime una
vez después del arranque, salvo si la carga falló.

`rendimiento.test.js` — La app se sentía lenta con sus datos reales (diez
unidades, ~2900 palabras, 2,5 MB). Cada apertura guardaba el estado entero
(setTheme y setLang guardaban sin cambios), cada sincronización lo escribía dos
veces más de inmediato, y Vocabulary dibujaba todas las tarjetas de una vez
(4,4 s en un celular). Ahora se guarda solo si cambió, la contabilidad de la
nube espera al guardado normal, y Vocabulary va por tandas.

`u5.test.js` — La Unit 5, revisada contra sus fotos (pp. 49-59). Él pidió quitar
los platos con nombres raros del menú y de la comida callejera: cada tarjeta se
queda con la comida, sin el país ("Peruvian grilled fish" → "grilled fish"), y el
progreso la sigue. Además: "I'm a real meat and potatoes man" (había salido "a
real treat"), some / any dando por error frases correctas ("We have apples"),
opciones del audio como hechos y "Hot peppers contain a lot of salt". Lleva los
números de página y las preguntas de cada página.

`u4.test.js` — La Unit 4, revisada contra sus fotos (pp. 38-47). Cada página
estaba dos veces: las de junio y una copia de las diez subida el 1 de julio.
`fixU4Merge` junta cada copia con su página (sus tarjetas pasan con el
progreso) y la anota en `deletedBatchIds`, porque si solo se quitara, la nube la
devolvería. Además: ejemplos que contaban cosas de su vida que nadie le
preguntó ("I have three siblings…"), opciones del audio de la p. 46 como
hechos, trampas en inglés y temas repetidos. Las correcciones se generaron
desde su respaldo, para copiar exactos los textos viejos. Lleva las preguntas
de cada página; la de la portada (p. 37, que no se subió) va en la p. 42.
`fixU4Title` le pone el nombre del libro, "Talking about People", en vez del
que puso el primer análisis; solo si el nombre es exactamente el viejo.

`u6.test.js` — La Unit 6, revisada contra sus fotos (pp. 61-71). Las pp. 61-64
se subieron en julio sin foto ni número: errores de lectura ("for quarters" por
"for starters", "Absolutely no" por "Actually, no"), "smart phone habits" como
"hábitos inteligentes", el ejercicio de unir broken / obsolete / up to date /
defective con las respuestas desordenadas y ejemplos que no tenían que ver con
su palabra. Las siete de octubre salieron bien, salvo frases sobre él y su
familia ("Yes, my brother. He looks at his phone all the time") y opciones del
audio como hechos. Las repetidas se unen con su progreso; la p. 67 une su "For
starters" con el que corrige la p. 63, así que corre después. También prueba la
regla nueva del prompt: no inventar datos de él en ejemplos ni respuestas.

`revision.test.js` — La revisión de todas las unidades (3 de octubre), después de
la Unit 6. Unit 3: ejemplos inventados sobre su familia ("My sister can play the
piano beautifully", "My son has a runny nose…") pasan a lo que la página imprime,
sin tocar la tarjeta ni su progreso; el de la p. 28 ("My brother? No way.") sí es
del libro y se queda. Unit 2, p. 20: el ejemplo de hip-hop. Unit 8, p. 88: "to
her" y "to the salesperson" se unen con su progreso. Unit 9: orden del libro (la
p. 104 salía después de la 106). Unit 10, p. 110: tres trampas al español.

`u10-p114-118.test.js` — Unit 10, pp. 114-119, subidas el 3 de octubre con el
prompt nuevo: salieron bien, con detalles. p. 117: "Positive thinking isn't going
to help your dreams come true" es una frase que NO es la opinión del escritor, y
"I don't always stay positive" contaba algo de él. pp. 116 y 118: respuestas que
inventaban en qué es bueno o qué le importa. p. 115: un ejercicio con dos
respuestas incorrectas y "Change partners". p. 114: una explicación rara.

`paginas-del-chat.test.js` — La segunda forma de subir páginas: él manda las
fotos al chat, Claude arma las páginas en un archivo con forma de respaldo y
"Restore missing pages from a backup" las agrega sin gastar la API. Para el B1
la unidad no existe todavía: la restauración la crea con su título y su
descripción, y el aviso dice el nivel. Y la variante que él prefiere: sube las
fotos con "Photos only (for Claude)" (cada foto, su página, vacía, sin API ni
número), manda el respaldo, y el archivo de Claude las llena por su id
(`emptyBatchesToFill`): número de página con hora, tarjetas, gramática; luego
quedan en el orden del libro. Una página que ya tiene tarjetas no se toca.

`plan-hoy.test.js` — El plan de hoy, lo primero del Dashboard (5 de noviembre: "que
me recuerde qué me toca, ordenadamente, así hago cosas que mayormente no hago"):
100 flashcards, gramática y ejercicios de una unidad, textos del día (solo si
tiene textos en repaso), 15 minutos de listening y una ronda de My life. La
unidad se queda hasta terminarla (`planDiario`) y al otro día sigue la próxima;
con páginas del B1, es la de la última clase de páginas que marcó. Se marca solo
lo que se puede medir (repasadasHoy, textos sin repasar, 15 minutos de podcast,
5 tarjetas de My life); lo demás, él con el círculo (`planHoy`, de hoy y de esa
unidad). Gramática y ejercicios cuentan **toda** la unidad ("¿por qué 5?"): una
dosis de 40 ejercicios y 20 de gramática al día, y la unidad cambia cuando
están todos respondidos desde que empezó con ella (`avanceDeUnidad`, con las
mismas claves con que la app guarda cada respuesta, y `planDiario.desde`). Lo
que respondió antes (en el A2) se borra solo si él dice que sí al abrirla. La
tarjeta de los textos ya no se repite debajo del plan: sale al tocar Open en
ese renglón (`__textosAbiertos`) y se esconde al salir del Dashboard. Y un
toque suyo suena una sola vez: "Open" encadenaba `navigate()` y dos
`showUnitTab()`, y se oían tres pitidos; ahora `Sound.tap()` no repite dentro
de 150 ms, y `openUnit(lid, uid, tab)` entra directo a su pestaña en vez de
dibujar Today para cambiarla enseguida.

`corregir-traduccion.test.js` — Corregir una traducción escrita (7 de
noviembre). Él escribió "Repeating what you hear helps ypo" y la app le dijo
"✅ Correct!": el prompt solo pedía errores de gramática y decía que ignorara el
vocabulario, así que una frase cortada con una palabra que no existe pasaba.
Ahora pide las dos cosas —que diga lo mismo que la respuesta modelo y que esté
escrita en inglés de verdad—, y siguen valiendo los sinónimos y otro orden
correcto. El texto suelto de la IA solo decide si el JSON no se pudo leer (una
explicación como "no grammar mistake, but the sentence is incomplete" daba por
buena una respuesta mala), una respuesta mala se marca una sola vez (faltaba un
`return`: la explicación quedaba pisada y el fallo se contaba dos veces), una
demasiado corta se rechaza sin gastar tokens, y si la IA falla no se da por
buena. En el mismo archivo, el aviso del libro (`avisoDelLibro`): "¿de qué
artículo me están hablando?" — los 10 ejercicios de 1231 que preguntan por un
texto impreso en la página avisan qué página abrir, porque las fotos se quedan
en el aparato donde las subió. No avisa donde "article" es el artículo
gramatical ni en "the email of your teacher".

`curso-b1.test.js` — El calendario del B1 (5 de noviembre), de la clase 2 a la
123 de BLOCKS. Cada clase tiene id = 1000 + su número: las 37-89 del A2 siguen
marcadas y con fecha en sus datos (y se unen entre aparatos), y reusar esos
números habría dado por vistas las del B1. Él ve el número de BLOCKS
(`numClase`) en la lista, los avisos, el texto para copiar y al borrar fechas por
rango. Cada clase de páginas trae sus páginas y su unidad, y cada examen las
unidades que entran ("SPEAKING TEST 4, 5" son las 4 y 5). Solo las clases que
él ve, 94: sin las virtuales (video, vocabulary and writing, communicative
skills), el autonomous work ni los review tests, que con "📆 All" se comían días
de clase.

`repaso-mezclado.test.js` — El repaso diario de Flashcards toma 20 tarjetas por
prioridad (las que más falla, las más atrasadas…). Las palabras estudiadas el
mismo día vencen el mismo día, y las 20 salían de una sola unidad; ahora van por
turnos entre unidades (`intercalarUnidades`), sin perder la prioridad.
Antes de un speaking test se enfoca en sus unidades (`focoDelRepaso` lee el
próximo examen del calendario del curso y sus `units`, hasta su fecha: "SPEAKING
TEST 1 / Unit 1" es la Unit 1, "SPEAKING TEST 4, 5" las 4 y 5; un examen con
`unitKeys` enfoca esas unidades tal cual, de cualquier nivel — el Speaking Test
Check 0 del B1 pregunta la gramática del A2 del tablero del profe, Units 6-9, y
el plan de hoy va por ellas): 14 de 20 de esas
unidades, con las preguntas primero entre las nuevas, y 6 del resto. Sin un
examen de unidades por delante (una presentación oral, el final; en el A2, pasado
el speaking del 16 de octubre, él lo pidió), el foco son las 3 unidades del
nivel con más palabras sin ver (`unidadesAtrasadas`, 30 o más): la mitad de la sesión son nuevas de ellas, por
turnos desde la primera página, y la otra mitad el repaso de siempre. Pruebas
con la sesión real del SRS de la app.
Ponerse al día (30 de octubre): volvió del viaje con 1423 pendientes y cada
ronda traía 10 nuevas, así que la pila no bajaba. Con 100 pendientes o más
(`SRS.ATRASO`) no entra ninguna nueva, ni por el foco de las atrasadas ni por
el de un examen. La meta del día son 100 (`SRS.META_DIARIA`, 5 rondas de 20):
`repasadasHoy` cuenta las tarjetas calificadas hoy, una vez cada una, y Memory
Review, la preparación y el final de cada ronda muestran cuánto lleva, con
"Next round →" mientras falte.

`palabras-dificiles.test.js` — Al final de Flashcards, "Words you miss most":
las palabras falladas 2 veces o más (`palabrasDificiles`), la que más falla
primero, con 🔊, pronunciación, traducción y unidad; las de 3 fallos o más, en
ámbar. Él la pidió para inventarles una asociación a las que más le cuestan.

`u7.test.js` — La Unit 7, revisada contra sus fotos (respaldo del 2 de
octubre). Las opciones de LISTEN FOR DETAILS (p. 80) y de UNDERSTAND FROM
CONTEXT (p. 83) habían quedado de ejemplo como hechos, varias falsas ("out of
the question… it means it's acceptable"): ahora el ejemplo es la frase impresa
con sus opciones, que no afirma nada. También: el email de Claire en pasado,
"You can say that again" = "¡y que lo digas!", gramática que daba por error
frases correctas, trampas en español, nombres propios fuera, forma base y
repetidas unidas pasando el progreso (las del lote de phrasal verbs, después de
las páginas). Lleva los números de página 73-83 y las preguntas de cada página.

`u2-fix.test.js` — La Unit 2, revisada contra las fotos a medida que él la sube
(era la única unidad que faltaba para el examen final). En la p. 14, "like" tenía
el ejemplo "I like a basketball game": la página solo imprime "= like", y el
prompt obligaba a usar las palabras tal como estaban impresas. Ahora dice "I like
basketball games", armado con palabras de la página, sin quitarle el progreso. En la
p. 16, la inauguración de la Burke Gallery es el martes a las 8:00 (salió 6:00);
"concert", "exhibit" y "talk" repetían "a concert", "an exhibit" y "a talk" de la
p. 14 (ahora `vocabKey` ignora el artículo), "around the corner" repetía la de la
p. 15, y "Would you like to…?" ya lo enseña la p. 15. En las pp. 17 a 23: gramática y tarjetas que
ya estaban en otra página (once del recuadro RECYCLE de la p. 23, con espacios en
blanco), la misma conversación como varias tareas de speaking, trampas que daban por
error frases correctas ("You turn left", "helps you to relax") y, en la p. 22, las
afirmaciones falsas de un ejercicio tomadas como hechos ("The Art Institute is a
famous hotel"). Las repetidas se unen pasando el progreso.

`u10-p111-fix.test.js` — La corrección de la p. 111: el diálogo de Jake y Nicole
leído mal ("Ring Street", "how much time", "the deadline…"), "deadline" que la
página no imprime, formas base y las expresiones del diálogo que faltaban. Y que
la foto se guarde y se mande a 2048 px por el lado largo, calidad 0.85 (a 800 px
de ancho la IA leyó mal la letra pequeña).

`verbs.test.js` — El contenido de Verbs: que ningún verbo esté en dos familias,
que el ejemplo resalte el pasado que pide la tarjeta, que los regulares
terminen en -ed y estén en la familia de su sonido, y que cada familia tenga
su regla.

`my-life.test.js` — La pestaña My life: que cada tarjeta del local tenga su
frase en presente (el local, la casa y Going out), que no haya dos frentes
iguales en español, que la casa no comparta tarjeta con el local, que Verbs ya
no lleve el local y que cada globito cuente lo suyo. Las frases que él manda de
podcasts van ahí, en "Phrases I heard", una familia por lote (las del 1 de
octubre son "From a podcast · 2"), y la pista del frente no regala la respuesta.
El viaje a Cartagena (19 de octubre) va primero, con su propio prefijo "trip",
un grupo por cada cosa que él contó (avión, hotel, playa, centro histórico,
islas, comida, los 15 y las frases), y el frente de cada verbo en presente
continuo: lo que está pasando en ese momento.

## verificar-mutaciones.js

Una suite en verde no prueba nada por sí sola: puede estar pasando porque no
examina nada. Este script rompe `index.html` a propósito —quita cada guardia,
desordena el arranque, desincroniza el sello— y comprueba que la suite **se
pone roja** en cada caso. Si una mutación pasa en verde, la prueba que debía
atraparla no sirve.

Córrelo al tocar la suite. Si una mutación deja de aplicarse porque el código
cambió, el script lo dice en vez de fingir que pasó.

## Al agregar pruebas

Las que valen la pena son las que habrían atrapado algo que ya dolió. El
CLAUDE.md lleva la lista de lo que costó caro; lo que siga sin cubrir de ahí es
el mejor sitio para empezar. Y toda prueba nueva merece su mutación en
`verificar-mutaciones.js`: si no puedes escribir una que la ponga roja, la
prueba probablemente no examina nada.

`compartir-a2.test.js` — Compartir el A2 con una compañera: un archivo con las
112 páginas (sin progreso ni fotos) que ella carga con "Restore missing pages
from a backup". El aviso agrupa por unidad cuando son muchas (`listaDePaginas`) y
se puede desplazar: antes el botón Restore quedaba fuera de la pantalla. Y los
phrasal verbs de las Units 7-9 ya no entran dos veces al recargar. Sus textos
de memorizar solo se siembran en un aparato suyo (el que ya los tenía): ella no
los ve, y un aparato nuevo de él los trae de su nube con la bandera. Y el A2 viene dentro de la app: `a2.json`
(las 10 unidades, sin progreso, fotos ni textos suyos) y el botón "📚 Load the A2
book" (`cargarA2Compartido`), porque por WhatsApp el archivo no se descargaba.

`bienvenida.test.js` — La bienvenida para otros estudiantes (17 de octubre): en
un aparato vacío pide entrar con Google, el nombre y el nivel, y con el A2 carga
el libro sin preguntar. Que nunca salga donde hay páginas, textos o perfil (ni
con su respaldo real, si está), ni si la carga falló; que una cuenta con datos
en la nube no pase por las preguntas; que solo el A2 se pueda escoger; y que el
botón "Restore" de siempre siga preguntando.

`estudiantes.test.js` — La lista de quién estudia con la app (18 de octubre):
cada aparato anota solo el nombre y la hora (`anotarVisita`, sin progreso ni
correo, como mucho cada 30 minutos); en Settings la lista sale solo si Firebase
deja leerla, la más reciente primero, y un nombre con < o > no se vuelve HTML.

`fechas-clases.test.js` — Las fechas de las clases entre aparatos: cada cambio
guarda su hora (`classScheduleAt`) y al juntar con la nube gana el más nuevo
(`unirFechasDeClase`); antes ganaba siempre la nube, y el computador viejo devolvió
el speaking test al 13 y el final al 16. Una corrección, solo donde están esas
dos fechas exactas, los deja en el viernes 16 y el lunes 19.

`llamar-mari.test.js` — Call Mari, la llamada en vivo (28 de diciembre): que la
clave de Gemini no salga del aparato (ni al estado ni al respaldo), que una clave
mala no se guarde, el orden de lo que se dijo aunque la transcripción llegue
tarde, que colgar guarde y suelte el micrófono, que termine antes de que Google
corte, y que solo se muestren errores que él sí dijo.

`explicame-error.test.js` — "Explain it to me", el botón debajo de un error (28 de
diciembre): que no gaste la clave sin que él lo toque, que la explicación hable de
lo que él escribió, que la práctica no dé por buena una frase que solo contiene la
respuesta, pista al primer fallo y respuesta al segundo, y que si la IA falla se
pueda volver a pedir. También la comparación: su error tachado junto a la
respuesta (en una frase, solo lo que cambia) y los mensajes de Mari uno por uno.

`mis-errores.test.js` — "Fix my mistakes" (28 de diciembre): que los errores de
los ejercicios, la gramática, Mari y el mini examen se recojan una sola vez; 5 al
día; 3 días, 7 días y arreglado, y de vuelta al principio si falla; que "I'm" por
"I am" no quede mal; y que en el plan solo salga cuando hay algo pendiente. Al
contestar hablando, que lo mal oído no cuente como error hasta que él lo confirme,
y que el micrófono se apague al escribir, seguir o salir.
