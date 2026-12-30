'use strict';
const TEMAS = {
  ley: 'Ley 431',
  senales: 'Señales de tránsito',
  defensivo: 'Manejo defensivo',
  cat3: 'Categoría 3 (vehículo liviano)'
};
const POR_ID = new Map(PREGUNTAS.map(p => [p.id, p]));
const CLAVE = 'examen-manejo-v1';
const LETRAS = 'abcde';
const $ = id => document.getElementById(id);
const app = $('app');

// ---------- Guardado en el navegador ----------
let datos = { examen: null, falladas: [], opciones: { mezclar: false, alMomento: false } };
try {
  const g = JSON.parse(localStorage.getItem(CLAVE));
  if (g) {
    datos = { ...datos, ...g, opciones: { ...datos.opciones, ...g.opciones } };
    datos.falladas = datos.falladas.filter(id => POR_ID.has(id));
    if (datos.examen && !datos.examen.ids.every(id => POR_ID.has(id))) datos.examen = null;
  }
} catch { /* sin almacenamiento: el examen funciona igual, solo no se guarda */ }
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* ídem */ }
}

// ---------- Utilidades ----------
function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && typeof v === 'boolean') n[k] = v;
    else n.setAttribute(k === 'cls' ? 'class' : k, v);
  }
  n.append(...hijos.flat().filter(h => h !== null && h !== undefined && h !== false));
  return n;
}
function mezclar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pantalla(...nodos) {
  app.replaceChildren(...nodos.filter(Boolean));
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}
function barra(texto = '', fraccion = 0) {
  $('estado').textContent = texto;
  $('progreso').style.width = fraccion * 100 + '%';
}
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Nota de 0 a 100. Las preguntas sin responder no suman.
function calificar(ex, ids = ex.ids) {
  let bien = 0, mal = 0, vacias = 0;
  for (const id of ids) {
    const r = ex.resp[id];
    if (r === undefined) vacias++;
    else if (r === POR_ID.get(id).c) bien++;
    else mal++;
  }
  const total = ids.length;
  return { bien, mal, vacias, total, nota: Math.round(bien / total * 1000) / 10 };
}

// ---------- Inicio ----------
function inicio() {
  barra();
  const ex = datos.examen;
  const enCurso = ex && !ex.fin;
  const modo = (titulo, detalle, n, ids, pri) =>
    el('button', { type: 'button', cls: 'modo' + (pri ? ' pri' : ''), onclick: () => empezar(titulo, ids()) },
      el('span', {}, el('b', {}, titulo), el('span', {}, detalle)), el('em', {}, String(n)));
  const opcion = (clave, titulo, detalle) =>
    el('label', { cls: 'check' },
      el('input', { type: 'checkbox', checked: datos.opciones[clave], onchange: e => { datos.opciones[clave] = e.target.checked; guardar(); } }),
      el('span', {}, el('b', {}, titulo), el('br'), el('span', { cls: 'suave' }, detalle)));
  const todas = () => PREGUNTAS.map(p => p.id);

  pantalla(
    el('h1', {}, 'Practica para tu examen teórico'),
    el('p', { cls: 'suave' }, 'Responde, termina y mira tu nota de 0 a 100. Tu avance se guarda en este dispositivo.'),
    enCurso && el('div', { cls: 'aviso' },
      el('p', {}, el('b', {}, 'Tienes un examen sin terminar: '), `${ex.titulo}, ${Object.keys(ex.resp).length} de ${ex.ids.length} respondidas.`),
      el('button', { type: 'button', cls: 'btn pri', onclick: pregunta }, 'Continuar examen')),
    el('div', { cls: 'modos' },
      modo('Examen completo', 'Todas las preguntas de los 4 documentos', PREGUNTAS.length, todas, true),
      modo('Simulacro', '25 preguntas al azar, como el examen real', 25, () => mezclar(todas()).slice(0, 25)),
      datos.falladas.length > 0 && modo('Repasar mis falladas', 'Salen de la lista cuando las aciertas', datos.falladas.length, () => [...datos.falladas])),
    el('h2', {}, 'Por documento'),
    el('div', { cls: 'modos temas' }, Object.entries(TEMAS).map(([t, nombre]) => {
      const ids = PREGUNTAS.filter(p => p.tema === t).map(p => p.id);
      return modo(nombre, 'Todas sus preguntas', ids.length, () => ids);
    })),
    el('h2', {}, 'Opciones para el próximo examen'),
    opcion('mezclar', 'Mezclar el orden de las preguntas', 'Si no, salen en el orden de los documentos.'),
    opcion('alMomento', 'Decirme al momento si acerté', 'Si no, ves las respuestas correctas al terminar.'),
    el('footer', {}, 'Página de práctica personal, no oficial. Preguntas y respuestas tomadas de los documentos de estudio.')
  );
}

function empezar(titulo, ids) {
  const ant = datos.examen;
  if (ant && !ant.fin && Object.keys(ant.resp).length &&
      !confirm(`Se borrará tu avance en «${ant.titulo}». ¿Empezar uno nuevo?`)) return;
  datos.examen = {
    titulo, ids: datos.opciones.mezclar ? mezclar(ids) : ids,
    resp: {}, i: 0, alMomento: datos.opciones.alMomento, fin: false
  };
  guardar();
  pregunta();
}

// ---------- Opciones de una pregunta (examen y revisión) ----------
function opciones(p, elegida, { revelar, alElegir }) {
  const caja = el('div', { cls: 'ops' + (p.oi ? ' figs' : '') });
  p.o.forEach((texto, k) => {
    const esOk = revelar && k === p.c, esMal = revelar && k === elegida && k !== p.c;
    const marca = esOk ? (k === elegida ? 'Tu respuesta, correcta' : 'Respuesta correcta') : esMal ? 'Tu respuesta' : null;
    caja.append(el(revelar ? 'div' : 'label', { cls: 'op' + (revelar ? ' fija' : '') + (esOk ? ' ok' : esMal ? ' no' : '') },
      !revelar && el('input', { type: 'radio', name: 'r', value: k, checked: k === elegida, onchange: () => alElegir(k) }),
      p.oi && el('img', { src: p.oi[k], alt: `Imagen de la figura ${k + 1}` }),
      !p.oi && el('span', { cls: 'l', 'aria-hidden': 'true' }, LETRAS[k]),
      el('span', {}, texto, marca && el('small', {}, marca))));
  });
  return el('div', { cls: 'cuerpo' + (p.img ? ' con-img' : '') },
    p.img && el('div', { cls: 'senal' }, el('img', { src: p.img, alt: 'Imagen de la pregunta' })), caja);
}

// ---------- Pregunta ----------
function pregunta() {
  const ex = datos.examen, total = ex.ids.length;
  const p = POR_ID.get(ex.ids[ex.i]);
  const elegida = ex.resp[p.id];
  const revelar = ex.alMomento && elegida !== undefined;
  const avance = () => barra(`${Object.keys(ex.resp).length} de ${total}`, Object.keys(ex.resp).length / total);
  const ir = i => { ex.i = i; guardar(); pregunta(); };
  avance();

  const botones = ex.ids.map((id, i) => {
    const r = ex.resp[id];
    const estado = r === undefined ? '' : !ex.alMomento ? 'r' : r === POR_ID.get(id).c ? 'bien' : 'mal';
    const dicho = { '': 'sin responder', r: 'respondida', bien: 'correcta', mal: 'incorrecta' }[estado];
    return el('button', { type: 'button', cls: estado, 'aria-label': `Pregunta ${i + 1}, ${dicho}`, 'aria-current': i === ex.i ? 'true' : null, onclick: () => ir(i) }, String(i + 1));
  });
  const alElegir = k => {
    ex.resp[p.id] = k;
    guardar();
    if (ex.alMomento) { const y = scrollY; pregunta(); scrollTo(0, y); return; }
    avance();
    botones[ex.i].className = 'r';
    botones[ex.i].setAttribute('aria-label', `Pregunta ${ex.i + 1}, respondida`);
  };
  const ultima = ex.i === total - 1;

  pantalla(
    el('p', { cls: 'tema' }, `Pregunta ${ex.i + 1} de ${total}. ${TEMAS[p.tema]}, n.º\u00a0${p.n}`),
    el('fieldset', {}, el('legend', {}, p.q), opciones(p, elegida, { revelar, alElegir })),
    revelar && el('p', { cls: 'veredicto ' + (elegida === p.c ? 'b' : 'm'), role: 'status' }, elegida === p.c ? 'Correcto' : 'Incorrecto'),
    revelar && p.nota && el('p', { cls: 'nota' }, p.nota),
    el('div', { cls: 'nav' },
      el('button', { type: 'button', cls: 'btn', disabled: ex.i === 0, onclick: () => ir(ex.i - 1) }, 'Anterior'),
      el('button', { type: 'button', cls: 'btn pri', onclick: () => ultima ? terminar() : ir(ex.i + 1) }, ultima ? 'Terminar' : 'Siguiente')),
    el('details', {}, el('summary', {}, 'Ver todas las preguntas o terminar'),
      el('div', { cls: 'mapa' }, botones),
      el('button', { type: 'button', cls: 'btn', onclick: terminar }, 'Terminar y ver mi nota'))
  );
}

function terminar() {
  const ex = datos.examen, { vacias } = calificar(ex);
  if (vacias && !confirm(`Te ${vacias === 1 ? 'falta' : 'faltan'} ${plural(vacias, 'pregunta', 'preguntas')} por responder y no sumarán puntos. ¿Terminar de todos modos?`)) {
    ex.i = ex.ids.findIndex(id => ex.resp[id] === undefined);
    guardar();
    return pregunta();
  }
  ex.fin = true;
  const falladas = new Set(datos.falladas);
  for (const id of ex.ids) {
    if (ex.resp[id] === undefined) continue;
    if (ex.resp[id] === POR_ID.get(id).c) falladas.delete(id); else falladas.add(id);
  }
  datos.falladas = PREGUNTAS.map(p => p.id).filter(id => falladas.has(id));
  guardar();
  resultado();
}

// ---------- Resultado ----------
function resultado() {
  const ex = datos.examen, c = calificar(ex);
  barra('Terminado', 1);
  const dato = (nombre, n, cls) => el('div', { cls }, el('dt', {}, nombre), el('dd', {}, String(n)));
  const temas = Object.keys(TEMAS).map(t => [t, ex.ids.filter(id => POR_ID.get(id).tema === t)]).filter(x => x[1].length);
  const noAcertadas = ex.ids.filter(id => ex.resp[id] !== POR_ID.get(id).c);
  const lista = el('div');
  const mostrar = ids => lista.replaceChildren(...(ids.length ? ids.map(id => {
    const p = POR_ID.get(id), r = ex.resp[id];
    return el('article', { cls: 'rev' },
      el('p', { cls: 'tema' }, `${TEMAS[p.tema]}, n.º\u00a0${p.n}${r === undefined ? ' (sin responder)' : ''}`),
      el('h3', {}, p.q), opciones(p, r, { revelar: true }), p.nota && el('p', { cls: 'nota' }, p.nota));
  }) : [el('p', {}, 'No fallaste ninguna. ¡Felicidades!')]));
  const filtros = [[`Por repasar (${noAcertadas.length})`, noAcertadas], [`Todas (${c.total})`, ex.ids]].map(([texto, ids], k) =>
    el('button', { type: 'button', cls: 'btn', 'aria-pressed': String(k === 0), onclick: e => {
      filtros.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      mostrar(ids);
    } }, texto));
  mostrar(noAcertadas);

  pantalla(
    el('h1', {}, 'Tu resultado'),
    el('p', { cls: 'suave' }, ex.titulo),
    el('div', { cls: 'nota-final' }, el('strong', {}, String(c.nota)), el('span', {}, 'de 100 puntos')),
    el('dl', { cls: 'cuentas' },
      dato('Buenas', c.bien, 'b'), dato('Malas', c.mal, 'm'),
      c.vacias > 0 && dato('Sin responder', c.vacias), dato('Total', c.total)),
    el('div', { cls: 'fila' },
      noAcertadas.length > 0 && el('button', { type: 'button', cls: 'btn pri', onclick: () => empezar('Repaso de este examen', noAcertadas) }, `Repetir solo esas ${noAcertadas.length}`),
      el('button', { type: 'button', cls: 'btn', onclick: inicio }, 'Volver al inicio')),
    temas.length > 1 && el('h2', {}, 'Por documento'),
    temas.length > 1 && el('table', {},
      el('thead', {}, el('tr', {}, ['Documento', 'Buenas', 'Total', 'Nota'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, temas.map(([t, ids]) => { const x = calificar(ex, ids); return el('tr', {}, el('th', { scope: 'row' }, TEMAS[t]), [x.bien, x.total, x.nota].map(v => el('td', {}, String(v)))); }))),
    el('h2', {}, 'Revisa tus respuestas'),
    el('div', { cls: 'fila filtro' }, filtros),
    lista
  );
}

$('btn-inicio').addEventListener('click', inicio);
inicio();
