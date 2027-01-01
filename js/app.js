// ==========================================================
// app.js: pantallas y lógica del juego.
// Flujo: inicio (materias) -> materia (temas) -> juego / tarjetas -> resultado
// Los datos se leen de data/index.json (lo genera tools/actualizar_indice.py).
// ==========================================================

import { estado, guardar, hash } from './store.js?v=20261112-1';
import { Sonido } from './sonido.js?v=dev';
import { lanzarConfeti } from './confeti.js?v=dev';
import { rankingActivo, limpiarApodo, guardarPartida, guardarProgreso, registrarSesion, registrarVisita, rankingMateria, historialDe, progresoDe, registrarIntentos, enviarReporte, dificultadDe, preguntasDificiles, comentariosPublicos, guardarComentarioPublico, enviarReporteGeneral, jugadoresPublicos } from './ranking.js?v=20261112-dispositivos3';
import { idDispositivo, infoDispositivo, perfilDispositivo } from './dispositivo.js?v=20261112-dispositivos3';
import { iniciarTelemetria } from './telemetria.js?v=20261112-dispositivos4';
import { iniciarActividad, registrarEventoActividad, idSesionActividad } from './actividad.js?v=20261113-1';
import { iniciarSaludoAnioNuevo } from './saludo-anio-nuevo.js?v=20270101-saludo1';
import { abrirReplicacion, TITULO as TITULO_REPLICACION } from './replicacion.js?v=dev';
import { abrirCuadro, TITULO as TITULO_CUADRO } from './cuadro.js?v=dev';
import { abrirHorquilla, TITULO as TITULO_HORQUILLA } from './horquilla.js?v=dev';
import { abrirBases, TITULO as TITULO_BASES } from './bases.js?v=20261027-1';
import { abrirCrucigrama } from './crucigrama.js?v=dev';
import { abrirOperones, TITULO as TITULO_OPERONES } from './operones.js?v=20261026-9';
import { abrirComunicacion, TITULO as TITULO_COMUNICACION } from './comunicacion.js?v=20261111-1';
import { abrirProteinaG, TITULO as TITULO_PROTEINA_G } from './proteina-g.js?v=20261027-2';
import { abrirLacTrp, TITULO as TITULO_LAC_TRP } from './lac-vs-trp.js?v=20261026-1';
import { abrirComparadorComunicacion, TITULO as TITULO_COMPARADOR_COMUNICACION } from './comparador-comunicacion.js?v=20261026-1';
import { abrirComparadores, TITULO as TITULO_COMPARADORES } from './comparadores.js?v=20261026-1';
import { abrirLab } from './lab.js?v=20261111-1';
import { abrirTelomeros, TITULO as TITULO_TELOMEROS } from './telomeros.js?v=20261027-1';
import { abrirAtlasCromosomas, TITULO as TITULO_ATLAS_CROMOSOMAS } from './atlas-cromosomas.js?v=20261110-1';
import { abrirGuiaKuhn } from './guia-kuhn.js?v=20261113-ipc-kath';
import { abrirDeduccionNatural, TITULO as TITULO_DEDUCCION_NATURAL } from './deduccion-natural.js?v=20261114-10';
import { abrirFormalizacion, BANCO_ENUNCIADOS, BANCO_ARGUMENTOS, FORMULAS_ESTRUCTURA } from './formalizacion.js?v=20261114-2';
const BANCO_FORMALIZACION = BANCO_ENUNCIADOS.length + BANCO_ARGUMENTOS.length + FORMULAS_ESTRUCTURA.length;
import { abrirEnvioImagenes } from './envios.js?v=20261114-3';
import { abrirComposicionQuimica } from './composicion-quimica.js?v=20261116-1';
import { abrirSpotFase } from './spot-fase.js?v=20261122-3';
import { abrirHerencia } from './spot-herencia.js?v=20261123-2';

const app = document.getElementById('app');
const avisoEl = document.getElementById('aviso');

// Actividades interactivas: un tema las activa con "actividad": "<clave>" en su JSON
const ACTIVIDADES = {
  replicacion: { titulo: TITULO_REPLICACION, icono: '🫧', abrir: abrirReplicacion },
  cuadro: { titulo: TITULO_CUADRO, icono: '📊', abrir: abrirCuadro },
  horquilla: { titulo: TITULO_HORQUILLA, icono: '🧪', abrir: abrirHorquilla },
  bases: { titulo: TITULO_BASES, icono: '🧬', abrir: abrirBases },
  telomeros: { titulo: TITULO_TELOMEROS, icono: '🧢', abrir: abrirTelomeros },
  'atlas-cromosomas': { titulo: TITULO_ATLAS_CROMOSOMAS, icono: '🧬', abrir: abrirAtlasCromosomas },
  operones: { titulo: TITULO_OPERONES, icono: '🧫', abrir: abrirOperones },
  comunicacion: { titulo: TITULO_COMUNICACION, icono: '⚡', abrir: abrirComunicacion },
  'proteina-g': { titulo: TITULO_PROTEINA_G, icono: '🧪', abrir: abrirProteinaG },
  'lac-vs-trp': { titulo: TITULO_LAC_TRP, icono: '🧫', abrir: abrirLacTrp },
  'comparador-comunicacion': { titulo: TITULO_COMPARADOR_COMUNICACION, icono: '🔁', abrir: abrirComparadorComunicacion },
  comparadores: { titulo: TITULO_COMPARADORES, icono: '⚖️', abrir: abrirComparadores },
  'deduccion-natural': { titulo: TITULO_DEDUCCION_NATURAL, icono: '🧩', abrir: abrirDeduccionNatural },
};

const LETRAS = ['A', 'B', 'C', 'D'];
const COLORES = ['#9B7BFF', '#FFB938', '#4FE0A0', '#FF7AA8', '#5CC8FF', '#FF8A5C'];
const HITOS = [3, 5, 10, 15, 20, 30, 50];   // rachas que disparan festejo
const MEGACLASE_TEMA_ID = 'megaclase-marucbc-2026';
const MEGACLASE_TOTAL = 135;
const resumenesInicioCache = new Map();

let indice = null;          // contenido de data/index.json
const cache = new Map();    // idTema -> preguntas ya cargadas
const cacheTarjetas = new Map();   // idTema -> tarjetas ya cargadas
let juego = null;           // partida en curso (null si no hay)
let sesionT = null;         // sesión de tarjetas en curso (null si no hay)
const dificultad = new Map();   // idPregunta -> { intentos, fallos } (datos de todos los jugadores)

// ---------- Utilidades ----------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mezclar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

let temporizadorAviso = null;
function avisar(texto) {
  avisoEl.textContent = texto;
  avisoEl.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => avisoEl.classList.remove('visible'), 1500);
}

function esCelular() {
  const ua = navigator.userAgent || '';
  // Chromium reciente ofrece una detección explícita; el patrón clásico cubre
  // Safari y otros navegadores que no implementan userAgentData.
  return navigator.userAgentData?.mobile === true ||
    /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|BlackBerry|webOS|Opera Mini/i.test(ua);
}

function esIOS() {
  return /iPhone|iPod/.test(navigator.userAgent || '');
}

function estaInstalada() {
  return instalacionCompletada ||
    window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
}

let eventoInstalacionPendiente = null;
let instalacionCompletada = false;

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  eventoInstalacionPendiente = evento;

  // Si el aviso nativo aparece después de renderizar el menú, conservar visible
  // el botón para que pueda abrirlo directamente.
  if (esCelular() && !estaInstalada()) {
    const contenedor = document.querySelector('.instalar-app-wrap');
    if (contenedor) contenedor.hidden = false;
  }
});

window.addEventListener('appinstalled', () => {
  instalacionCompletada = true;
  eventoInstalacionPendiente = null;
  document.querySelector('.instalar-app-wrap')?.remove();
  avisar('¡Parcialito se instaló correctamente!');
});

function mostrarAyudaInstalacionIOS() {
  window.alert('Para instalar Parcialito en tu iPhone:\n\n1. Abrí esta página en Safari.\n2. Tocá Compartir (el cuadrado con la flecha hacia arriba).\n3. Elegí «Añadir a pantalla de inicio».');
}

function mostrarAyudaInstalacionAndroid() {
  window.alert('Para instalar Parcialito en tu celular:\n\n1. Abrí el menú del navegador (⋮ o Compartir).\n2. Buscá «Instalar aplicación» o «Añadir a pantalla de inicio».\n3. Confirmá la instalación.\n\nCuando el navegador habilite el aviso nativo, este botón lo abrirá directamente.');
}

async function instalarParcialito() {
  if (!eventoInstalacionPendiente) {
    // Si la API de instalación no está disponible, explicar el método manual.
    if (esIOS()) mostrarAyudaInstalacionIOS();
    else mostrarAyudaInstalacionAndroid();
    return;
  }

  const evento = eventoInstalacionPendiente;
  eventoInstalacionPendiente = null;
  const contenedor = document.querySelector('.instalar-app-wrap');
  try {
    await evento.prompt();
    const eleccion = await evento.userChoice;
    if (eleccion?.outcome === 'accepted') {
      avisar('Parcialito se está instalando…');
    } else {
      // No ocultar el botón: el evento puede volver a estar disponible más tarde,
      // y si no, el botón ofrece las instrucciones manuales como alternativa.
      avisar('No hay problema. Podés instalarla más adelante.');
    }
  } catch (_) {
    avisar('No se pudo abrir la instalación. Volvé a intentarlo o usá el menú del navegador.');
  }
}

function iniciarDetectorActualizaciones(versionActual) {
  if (!versionActual || document.getElementById('aviso-actualizacion')) return;

  // El aviso vive fuera de #app para que no desaparezca al cambiar de pantalla.
  const estilo = document.createElement('style');
  estilo.id = 'estilos-aviso-actualizacion';
  estilo.textContent = [
    '#aviso-actualizacion { position:fixed; z-index:10000; left:50%; bottom:calc(16px + env(safe-area-inset-bottom)); transform:translateX(-50%); width:min(36rem, calc(100vw - 24px)); box-sizing:border-box; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 16px; color:#FFF3DC; background:#231845; border:1px solid #9B7BFF; border-radius:16px; box-shadow:0 12px 40px rgba(0,0,0,.4); font:500 14px/1.4 Inter, system-ui, sans-serif; }',
    '#aviso-actualizacion[hidden] { display:none !important; }',
    '#aviso-actualizacion .texto { display:flex; flex-direction:column; gap:2px; min-width:0; }',
    '#aviso-actualizacion .texto strong { font-size:14px; }',
    '#aviso-actualizacion .texto span { color:#D4C9EB; font-size:12px; }',
    '#aviso-actualizacion button { flex-shrink:0; border:0; border-radius:10px; padding:10px 13px; font:800 12px/1 Inter, system-ui, sans-serif; letter-spacing:.03em; background:#9B7BFF; color:#170F2E; cursor:pointer; }',
    '#aviso-actualizacion button:focus-visible { outline:3px solid #FFB938; outline-offset:3px; }',
    '@media (max-width:430px) { #aviso-actualizacion { align-items:stretch; flex-direction:column; gap:10px; } #aviso-actualizacion button { width:100%; padding:12px; } }'
  ].join('\n');
  document.head.appendChild(estilo);

  const banner = document.createElement('aside');
  banner.id = 'aviso-actualizacion';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = '<div class="texto"><strong>¡Hay una actualización disponible!</strong><span>Hay nuevos juegos o mejoras en Parcialito.</span></div><button type="button" id="btn-actualizar-app">↻ ACTUALIZAR</button>';
  document.body.appendChild(banner);

  document.getElementById('btn-actualizar-app').addEventListener('click', function () {
    if ((juego || sesionT) && !window.confirm('Hay una partida en curso. Si actualizás ahora, se reiniciará y perderás el progreso de esta partida. ¿Querés continuar?')) return;
    const url = new URL(window.location.href);
    url.searchParams.set('actualizar', String(Date.now()));
    window.location.replace(url.toString());
  });

  let comprobando = false;
  async function comprobar() {
    if (comprobando) return;
    comprobando = true;
    try {
      // El parámetro y no-store evitan comparar contra una copia cacheada del índice.
      const url = new URL('data/index.json', document.baseURI);
      url.searchParams.set('_actualizacion', String(Date.now()));
      const respuesta = await fetch(url.toString(), { cache: 'no-store' });
      if (!respuesta.ok) return;
      const datos = await respuesta.json();
      if (datos.generado && datos.generado !== versionActual) banner.hidden = false;
    } catch (_) {
      // Si no hay conexión o el sitio se está publicando, se volverá a comprobar.
    } finally {
      comprobando = false;
    }
  }

  window.setInterval(comprobar, 60000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) comprobar();
  });
}

function vistaCargando(texto) {
  app.innerHTML = `<div class="cargando"><div class="giro" aria-hidden="true"></div><p>${esc(texto)}</p></div>`;
}

function colorMateria(m, i) {
  return /^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : COLORES[i % COLORES.length];
}

// ---------- Datos ----------

function urlImagen(valor) {
  const u = String(valor || '').trim();
  return /^https:\/\/\S+$/i.test(u) || /^(?!\/)[\w./\%-]+$/.test(u) ? u : '';
}

function normalizar(json, tema, materia) {
  const salida = [];
  (json.preguntas || []).forEach((p, n) => {
    const textoPregunta = String(p.enunciado ?? p.pregunta ?? '').trim();
    const ops = Array.isArray(p.opciones)
      ? p.opciones.map((op) => String(typeof op === 'object' && op !== null ? (op.texto ?? op.text ?? '') : op))
      : [];
    const clave = String(p.respuestaCorrecta ?? p.correcta ?? '').trim().toUpperCase();
    const idx = LETRAS.indexOf(clave);
    if (!textoPregunta || ops.length !== 4 || ops.some((op) => !op) || idx < 0) {
      console.warn(`[Repaso] Pregunta ${n + 1} de "${tema.id}" descartada: formato inválido.`);
      return;
    }
    const expansion = Array.isArray(p.expansionEstudio)
      ? p.expansionEstudio
          .filter((x) => x && (x.pregunta || x.respuesta))
          .map((x) => ({ pregunta: String(x.pregunta || ''), respuesta: String(x.respuesta || '') }))
      : [];
    salida.push({
      id: p.id || hash(textoPregunta),
      texto: textoPregunta,
      opciones: ops,
      correcta: idx,
      explicacion: String(p.justificacionCorrecta ?? p.explicacion ?? ''),
      refutacionIncorrectas: p.refutacionIncorrectas && typeof p.refutacionIncorrectas === 'object'
        ? p.refutacionIncorrectas
        : {},
      expansionEstudio: expansion,
      autor: String(p.autor || ''),
      subtema: String(p.subtema || ''),
      imagen: urlImagen(p.imagen),
      imagenAlt: p.imagen_alt ? String(p.imagen_alt) : '',
      tema: p.subtema ? `${p.autor ? p.autor + ' · ' : ''}${p.subtema}` : tema.nombre,
      temaId: tema.id,
      materia: materia.nombre,
      archivoJson: tema.archivo || null,
      numeroPregunta: n + 1,
    });
  });
  return salida;
}

async function cargarTema(tema, materia) {
  if (cache.has(tema.id)) return cache.get(tema.id);
  const r = await fetch(tema.archivo, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se pudo leer ${tema.archivo} (${r.status})`);
  const json = await r.json();
  const preguntas = normalizar(json, tema, materia);
  cacheTarjetas.set(tema.id, normalizarTarjetas(json, tema, materia));
  const progreso = progresoMCDe(tema.id);
  const vigentes = new Set(preguntas.map((q) => q.id));
  for (const id of Object.keys(progreso)) {
    if (!vigentes.has(id)) delete progreso[id];
  }
  cache.set(tema.id, preguntas);
  return preguntas;
}

function progresoMCDe(temaId) {
  estado.dominioMC ||= {};
  return (estado.dominioMC[temaId] ||= {});
}

function datoDominioMC(q) {
  return progresoMCDe(q.temaId)[q.id] || null;
}

function estadoPreguntaMC(q) {
  const dato = datoDominioMC(q);
  if (!dato || !dato.intentos) return null;
  return {
    dominada: !!dato.dominada,
    racha: Math.min(3, Number(dato.racha) || 0),
    intentos: Number(dato.intentos) || 0,
  };
}

function registrarDominioMC(q, acerto, idSesion) {
  const progreso = progresoMCDe(q.temaId);
  const dato = progreso[q.id] || { intentos: 0, aciertos: 0, errores: 0, racha: 0, dominada: false };
  // Una pregunta suma como máximo una vez por partida: evita repetirla para acelerar el dominio.
  if (dato.ultimaSesion === idSesion) return;
  dato.intentos++;
  if (acerto) {
    dato.aciertos++;
    dato.racha = Math.min(3, (Number(dato.racha) || 0) + 1);
    // El dominio es permanente: una vez alcanzado, los errores posteriores no lo quitan.
    dato.dominada = !!dato.dominada || dato.racha >= 3;
  } else {
    dato.errores++;
    dato.racha = 0;
    // Si todavía no estaba dominada, sigue en práctica. Si ya lo estaba, conserva el dominio.
  }
  dato.ultimaSesion = idSesion;
  progreso[q.id] = dato;
}

function htmlEstadoPreguntaMC(q) {
  const estadoMC = estadoPreguntaMC(q);
  if (!estadoMC) return '';
  return estadoMC.dominada
    ? '<div class="estado-pregunta estado-pregunta-dominada"><span class="estado-punto"></span><span>Dominada</span></div>'
    : `<div class="estado-pregunta estado-pregunta-practica"><span class="estado-punto"></span><span>En práctica</span><small>${estadoMC.racha}/3 aciertos</small></div>`;
}

function actualizarEstadoVisualMC(q) {
  const tarjeta = document.getElementById('tarjeta');
  if (!tarjeta) return;
  tarjeta.classList.remove('pregunta-dominada', 'pregunta-practica');
  const anterior = tarjeta.querySelector('.estado-pregunta');
  anterior?.remove();
  const estadoMC = estadoPreguntaMC(q);
  if (!estadoMC) return;
  tarjeta.classList.add(estadoMC.dominada ? 'pregunta-dominada' : 'pregunta-practica');
  tarjeta.insertAdjacentHTML('afterbegin', htmlEstadoPreguntaMC(q));
}

function dominadasDe(tema) {
  return Object.values(progresoMCDe(tema.id)).filter((dato) => dato?.dominada).length;
}

function resumenDominioTema(tema) {
  const preguntas = cache.get(tema.id);
  const total = preguntas ? preguntas.length : Math.max(0, Number(tema.preguntas) || 0);
  const dominadas = preguntas
    ? preguntas.filter((q) => estadoPreguntaMC(q)?.dominada).length
    : Math.min(total, dominadasDe(tema));
  return {
    total,
    dominadas,
    pendientes: Math.max(0, total - dominadas),
    porcentaje: total ? Math.round((dominadas / total) * 100) : 0,
    completo: total > 0 && dominadas >= total,
  };
}

function dominio(materia) {
  if (!materia.temas.length) return 0;
  const suma = materia.temas.reduce((s, t) => s + (estado.mejores[t.id]?.precision || 0), 0);
  return Math.round(suma / materia.temas.length);
}

// ---------- Tarjetas tipo Anki ----------

const NUEVAS_POR_DIA = 10;   // tarjetas nuevas que se agregan por día
const MAX_REPASOS = 200;     // tope de tarjetas a repasar en una sesión
const diaHoy = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

function normalizarTarjetas(json, tema, materia) {
  const salida = [];
  (Array.isArray(json.tarjetas) ? json.tarjetas : []).forEach((c, n) => {
    const frente = String(c?.frente ?? c?.pregunta ?? '').trim();
    const dorso = String(c?.dorso ?? c?.respuesta ?? '').trim();
    if (!frente || !dorso) {
      console.warn(`[Repaso] Tarjeta ${n + 1} de "${tema.id}" descartada: le falta el frente o el dorso.`);
      return;
    }
    salida.push({ id: hash(`t|${frente}`), frente, dorso, tema: tema.nombre, temaId: tema.id, materia: materia.nombre });
  });
  return salida;
}

async function cargarTodas() {
  const listas = await Promise.all(indice.materias.flatMap((m) => m.temas.map((t) => cargarTema(t, m))));
  const mapa = new Map();
  for (const lista of listas) for (const q of lista) if (!mapa.has(q.id)) mapa.set(q.id, q);
  return mapa;
}

const memoria = () => (estado.tarjetas ||= {});
function nuevasHoy() {
  const hoy = diaHoy();
  if (estado.tarjetasHoy?.dia !== hoy) estado.tarjetasHoy = { dia: hoy, nuevas: 0 };
  return estado.tarjetasHoy;
}

function todasLasTarjetas() {
  const vistas = new Set(), lista = [];
  for (const m of indice.materias) {
    const fuentes = [...m.temas, ...(m.segundoParcial?.autores || [])];
    for (const t of fuentes) {
      for (const c of cacheTarjetas.get(t.id) || []) if (!vistas.has(c.id)) { vistas.add(c.id); lista.push(c); }
    }
  }
  return lista;
}

function resumenTarjetas(extra = 0) {
  const hoy = diaHoy(), mem = memoria(), todas = todasLasTarjetas();
  const pendientes = todas.filter((c) => mem[c.id] && mem[c.id].prox <= hoy).sort((x, y) => mem[x.id].prox - mem[y.id].prox);
  const nuevas = todas.filter((c) => !mem[c.id]);
  const cupo = Math.max(0, NUEVAS_POR_DIA - nuevasHoy().nuevas) + extra;
  return { total: todas.length, pendientes, nuevas, cupo, nNuevas: Math.min(cupo, nuevas.length) };
}

function programar(est, aprendiendo, r) {
  const ef0 = est?.ef ?? 2.5, iv0 = est?.iv ?? 0, l0 = est?.l ?? 0;
  if (r === 1) {
    const castiga = !!est && !aprendiendo;
    return { vuelve: true, ef: castiga ? Math.max(1.3, ef0 - 0.2) : ef0, iv: 0, l: castiga ? l0 + 1 : l0 };
  }
  if (aprendiendo) {
    if (r === 2) return { vuelve: true, ef: ef0, iv: 0, l: l0 };
    return { vuelve: false, ef: r === 4 ? ef0 + 0.15 : ef0, iv: r === 4 ? (est ? 3 : 4) : 1, l: l0 };
  }
  if (r === 2) return { vuelve: false, ef: Math.max(1.3, ef0 - 0.15), iv: Math.max(iv0 + 1, Math.round(iv0 * 1.2)), l: l0 };
  if (r === 3) return { vuelve: false, ef: ef0, iv: Math.max(iv0 + 1, Math.round(iv0 * ef0)), l: l0 };
  return { vuelve: false, ef: ef0 + 0.15, iv: Math.max(iv0 + 2, Math.round(iv0 * ef0 * 1.3)), l: l0 };
}

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const vibrar = (ms) => { if (!estado.silencio) navigator.vibrate?.(ms); };

function activarInclinacion(flip) {
  if (sinMovimiento() || !window.matchMedia('(hover: hover)').matches) return;
  const poner = (ry, rx, mx, my) => {
    flip.style.setProperty('--ry', `${ry}deg`);
    flip.style.setProperty('--rx', `${rx}deg`);
    flip.style.setProperty('--mx', `${mx}%`);
    flip.style.setProperty('--my', `${my}%`);
  };
  flip.addEventListener('pointermove', (e) => {
    if (flip.classList.contains('girando')) return;
    const b = flip.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    poner(((x - 0.5) * 9).toFixed(2), ((0.5 - y) * 7).toFixed(2), (x * 100).toFixed(1), (y * 100).toFixed(1));
  });
  flip.addEventListener('pointerleave', () => poner(0, 0, 50, 30));
}

function fmtIntervalo(d) {
  if (d <= 1) return '1 día';
  if (d < 30) return `${d} días`;
  if (d < 365) { const m = Math.round((d / 30) * 10) / 10; return `${String(m).replace('.', ',')} ${m === 1 ? 'mes' : 'meses'}`; }
  const y = Math.round((d / 365) * 10) / 10;
  return `${String(y).replace('.', ',')} ${y === 1 ? 'año' : 'años'}`;
}

function pintarTarjetasInicio() {
  const zona = document.getElementById('zona-tarjetas');
  if (!zona) return;
  const r = resumenTarjetas();
  if (!r.total) { zona.innerHTML = ''; return; }
  const n = r.pendientes.length + r.nNuevas;
  if (n) {
    zona.innerHTML = `<button class="banner-repaso" id="btn-tarjetas"><span>🃏 Repaso de hoy<small>${r.pendientes.length} para repasar · ${r.nNuevas} ${r.nNuevas === 1 ? 'nueva' : 'nuevas'}</small></span><b>${n}</b></button>`;
    document.getElementById('btn-tarjetas').addEventListener('click', () => { Sonido.clic(); lanzarTarjetas(); });
  } else {
    zona.innerHTML = `<p class="al-dia">🃏 Tarjetas al día: ¡hasta mañana!${r.nuevas.length ? ' <button class="btn enlace" id="btn-mas-tarjetas">Estudiar nuevas igual</button>' : ''}</p>`;
    document.getElementById('btn-mas-tarjetas')?.addEventListener('click', () => { Sonido.clic(); lanzarTarjetas(NUEVAS_POR_DIA); });
  }
}

function lanzarTarjetas(extra = 0) {
  vistaCargando('Preparando tus tarjetas…');
  cargarTodas().then(() => {
    const r = resumenTarjetas(extra);
    const cola = mezclar([...r.pendientes.slice(0, MAX_REPASOS), ...r.nuevas.slice(0, r.cupo)]);
    if (!cola.length) { vistaInicio(); avisar('No tenés tarjetas para hoy'); return; }
    empezarTarjetas(cola, () => vistaInicio());
  }).catch(vistaError);
}

async function lanzarTarjetasTemas(materia, temas, alFinalizar = null) {
  vistaCargando('Preparando tarjetas…');
  try {
    for (const t of temas) await cargarTema(t, materia);
    const hoy = diaHoy();
    const mem = memoria();

    const tarjetasTema = [];
    for (const t of temas) {
      for (const c of cacheTarjetas.get(t.id) || []) tarjetasTema.push(c);
    }

    if (!tarjetasTema.length) {
      const iM = indice.materias.indexOf(materia);
      if (iM >= 0) vistaMateria(iM); else vistaInicio();
      avisar('Los temas seleccionados no tienen tarjetas');
      return;
    }

    const pendientes = tarjetasTema.filter((c) => mem[c.id] && mem[c.id].prox <= hoy).sort((x, y) => mem[x.id].prox - mem[y.id].prox);
    const nuevas = tarjetasTema.filter((c) => !mem[c.id]);

    let cola = [];
    if (pendientes.length > 0 || nuevas.length > 0) {
      const cupo = Math.max(0, NUEVAS_POR_DIA - nuevasHoy().nuevas);
      cola = mezclar([...pendientes.slice(0, MAX_REPASOS), ...nuevas.slice(0, cupo)]);
    }
    
    if (!cola.length) {
      cola = mezclar([...tarjetasTema]);
    }

    const iMateria = indice.materias.indexOf(materia);
    empezarTarjetas(cola, alFinalizar || (() => vistaMateria(iMateria >= 0 ? iMateria : 0)));
  } catch (e) {
    vistaError(e);
  }
}

function empezarTarjetas(cola, volver = () => vistaInicio()) {
  const mem = memoria();
  sesionT = {
    cola: [...cola],
    total: cola.length,
    hechas: 0,                 
    nuevasVistas: 0, repasadas: 0, otraVez: 0,
    origen: new Map(cola.map((c) => [c.id, mem[c.id] ? 'repaso' : 'nueva'])),
    fallada: new Set(),        
    nuevaContada: new Set(),
    volteada: false,
    volver,
  };
  app.innerHTML = `
    <main class="pantalla">
      <div class="hud">
        <button class="icono" id="btn-salir" aria-label="Salir (se guarda lo que ya hiciste)">✕</button>
        <div class="progreso" role="progressbar" aria-label="Progreso" aria-valuemin="0" aria-valuemax="${cola.length}" aria-valuenow="0"><div class="barra" id="barra"></div></div>
        <div class="contadores-t" id="contadores-t" aria-label="Tarjetas pendientes"></div>
      </div>
      <div id="zona-t"></div>
    </main>`;
  document.getElementById('btn-salir').addEventListener('click', () => {
    Sonido.clic();
    const v = sesionT?.volver || vistaInicio;
    sesionT = null;
    guardar();
    v();
  });
  mostrarTarjeta();
  window.scrollTo(0, 0);
}

function pintarContadoresT() {
  const s = sesionT, mem = memoria();
  const aprendiendo = (c) => !!mem[c.id] && (mem[c.id].iv === 0 || s.fallada.has(c.id));
  const nNuevas = s.cola.filter((c) => !mem[c.id]).length;
  const nAprend = s.cola.filter(aprendiendo).length;
  const nRepaso = s.cola.length - nNuevas - nAprend;
  document.getElementById('contadores-t').innerHTML =
    `<span class="c-nueva" title="Nuevas">${nNuevas}</span><span class="c-aprend" title="Olvidadas, a recuperar">${nAprend}</span><span class="c-repaso" title="A repasar">${nRepaso}</span>`;
  document.getElementById('barra').style.width = `${(s.hechas / s.total) * 100}%`;
  document.querySelector('.progreso').setAttribute('aria-valuenow', String(s.hechas));
}

function mostrarTarjeta() {
  const s = sesionT, c = s.cola[0];
  s.volteada = false;
  pintarContadoresT();
  document.getElementById('zona-t').innerHTML = `
    <div class="flip entra" id="flip" role="button" tabindex="0" aria-label="Tarjeta. Tocá para ver la respuesta">
      <div class="flip-tilt">
        <div class="flip-interno">
          <div class="cara frente">
            <p class="tema-etq">${esc(c.tema)}</p>
            <div class="texto-t">${esc(c.frente)}</div>
            <p class="pista-t">Tocá la tarjeta para darla vuelta</p>
          </div>
          <div class="cara dorso" aria-hidden="true">
            <p class="tema-etq">Respuesta</p>
            <div class="texto-t">${esc(c.dorso)}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="acciones-t" id="acciones-t"><button class="btn primario" id="btn-voltear">Mostrar respuesta</button></div>
    <p class="ayuda-valorar" id="ayuda-valorar" hidden>Marcá qué tan bien la sabías: cuanto más fácil, más tarde vuelve a aparecer.</p>
    <p class="ayuda-teclas">Teclado: Espacio da vuelta la tarjeta · 1 Otra vez · 2 Difícil · 3 Bien · 4 Fácil</p>`;
  const flip = document.getElementById('flip');
  flip.addEventListener('click', voltearTarjeta);
  flip.addEventListener('animationend', (e) => { if (e.animationName === 'entra') flip.classList.remove('entra'); });
  activarInclinacion(flip);
  document.getElementById('btn-voltear').addEventListener('click', voltearTarjeta);
}

function voltearTarjeta() {
  const s = sesionT;
  if (!s || s.volteada) return;
  s.volteada = true;
  const c = s.cola[0], est = memoria()[c.id];
  const aprendiendo = !est || est.iv === 0 || s.fallada.has(c.id);
  const flip = document.getElementById('flip');
  flip.classList.remove('entra');
  flip.style.setProperty('--ry', '0deg');
  flip.style.setProperty('--rx', '0deg');
  flip.classList.add('volteada');
  if (!sinMovimiento()) {
    flip.classList.add('girando');
    setTimeout(() => flip.classList.remove('girando'), 950);
  }
  flip.setAttribute('aria-label', 'Tarjeta dada vuelta');
  flip.querySelector('.frente').setAttribute('aria-hidden', 'true');
  flip.querySelector('.dorso').removeAttribute('aria-hidden');

  const botones = [[1, 'Otra vez', 'otra'], [2, 'Difícil', 'dificil'], [3, 'Bien', 'bien'], [4, 'Fácil', 'facil']];
  document.getElementById('acciones-t').innerHTML = botones.map(([r, txt, clase]) => {
    const p = programar(est, aprendiendo, r);
    return `<button class="valorar ${clase}" data-r="${r}" style="--i:${r - 1}"><b>${txt}</b><small>${p.vuelve ? '< 10 min' : fmtIntervalo(p.iv)}</small></button>`;
  }).join('');
  document.querySelectorAll('.valorar').forEach((b) => b.addEventListener('click', () => valorarTarjeta(Number(b.dataset.r))));
  Sonido.voltear ? Sonido.voltear() : Sonido.clic();
  vibrar(12);
  document.getElementById('ayuda-valorar').hidden = false;
}

function valorarTarjeta(r) {
  const s = sesionT;
  if (!s || !s.volteada || s.bloqueada) return;
  const c = s.cola.shift();
  const mem = memoria(), est = mem[c.id], hoy = diaHoy();
  const aprendiendo = !est || est.iv === 0 || s.fallada.has(c.id);
  const res = programar(est, aprendiendo, r);

  if (!est && !s.nuevaContada.has(c.id)) {
    s.nuevaContada.add(c.id);
    nuevasHoy().nuevas++;
    s.nuevasVistas++;
  }
  if (r === 1) { s.fallada.add(c.id); s.otraVez++; }
  if (!(res.vuelve && !est)) mem[c.id] = { ef: res.ef, iv: res.iv, prox: hoy + res.iv, l: res.l };

  if (res.vuelve) {
    s.cola.splice(Math.min(s.cola.length, r === 1 ? 3 : 6), 0, c);
  } else {
    s.hechas++;
    if (s.origen.get(c.id) === 'repaso') s.repasadas++;
  }
  guardar();
  if (Sonido.valorar) Sonido.valorar(r); else if (r >= 3) Sonido.acierto(1); else Sonido.clic();
  vibrar(r === 1 ? [10, 40, 10] : 8);

  const siguiente = () => {
    if (sesionT !== s) return;
    s.bloqueada = false;
    if (!s.cola.length) terminarTarjetas(); else mostrarTarjeta();
  };
  const flip = document.getElementById('flip');
  if (flip && !sinMovimiento()) {
    s.bloqueada = true;
    flip.classList.remove('girando', 'entra');
    flip.classList.add(`sale-${r}`);
    setTimeout(siguiente, 300);
  } else {
    siguiente();
  }
}

function terminarTarjetas() {
  const s = sesionT;
  const volver = s?.volver || vistaInicio;
  sesionT = null;
  guardar();
  const hoy = diaHoy();
  const r = resumenTarjetas();
  const manana = Object.values(memoria()).filter((v) => v.prox <= hoy + 1).length;
  app.innerHTML = `
    <main class="pantalla resultado">
      <div class="grande" aria-hidden="true">🎉</div>
      <h1>¡Listo por hoy!</h1>
      <p class="sub">Terminaste tu repaso de tarjetas.</p>
      <div class="cifras">
        <div class="cifra"><b>${s.nuevasVistas}</b><span>Nuevas</span></div>
        <div class="cifra"><b>${s.repasadas}</b><span>Repasadas</span></div>
        <div class="cifra"><b>${s.otraVez}</b><span>Otra vez</span></div>
      </div>
      <p class="estado-ranking">Para mañana: ${plural(manana, 'tarjeta', 'tarjetas')}.</p>
      <div class="botones">
        ${r.nuevas.length ? `<button class="btn primario" id="btn-mas">Estudiar ${Math.min(NUEVAS_POR_DIA, r.nuevas.length)} nuevas más</button>` : ''}
        <button class="btn ${r.nuevas.length ? 'secundario' : 'primario'}" id="btn-inicio">Volver</button>
      </div>
    </main>`;
  document.getElementById('btn-mas')?.addEventListener('click', () => { Sonido.clic(); lanzarTarjetas(NUEVAS_POR_DIA); });
  document.getElementById('btn-inicio').addEventListener('click', () => { Sonido.clic(); volver(); });
  Sonido.fin(true);
  lanzarConfeti(s.hechas ? 80 : 30);
  window.scrollTo(0, 0);
}

// ---------- Dificultad real (datos de todos los jugadores) ----------

const MIN_DATOS = 10;

function cargarDificultad(ids) {
  if (!rankingActivo()) return;
  const faltan = [...new Set(ids)].filter((id) => !dificultad.has(id)).slice(0, 500);
  if (!faltan.length) return;
  dificultadDe(faltan).then((filas) => {
    for (const f of filas) dificultad.set(f.pregunta_id, { intentos: Number(f.intentos), fallos: Number(f.fallos) });
  }).catch(() => {});
}

function textoDificultad(id) {
  const d = dificultad.get(id);
  if (!d || d.intentos < MIN_DATOS) return '';
  const pct = Math.round((d.fallos / d.intentos) * 100);
  const etiqueta = pct >= 60 ? 'Difícil' : pct <= 20 ? 'Fácil' : 'Intermedia';
  return `<p class="dato-dificultad">📊 <b>${etiqueta}</b>: el ${pct}% de los jugadores la falla (${d.intentos} respuestas).</p>`;
}

// ---------- Pantalla: inicio ----------

function vistaInicio() {
  juego = null;
  sesionT = null;
  const nErrores = Object.keys(estado.errores).length;
  const tarjetas = indice.materias.map((m, i) => {
    const totalPreg = m.temas.reduce((s, t) => s + (t.preguntas || 0), 0);
    const totalTarj = m.temas.reduce((s, t) => s + (t.tarjetas || 0), 0);
    const pct = dominio(m);

    let metaTexto = '';
    if (totalPreg > 0 && totalTarj > 0) {
      metaTexto = `${plural(m.temas.length, 'tema', 'temas')}, ${plural(totalPreg, 'pregunta', 'preguntas')} · ${plural(totalTarj, 'tarjeta', 'tarjetas')}`;
    } else if (totalTarj > 0) {
      metaTexto = `${plural(m.temas.length, 'tema', 'temas')}, ${plural(totalTarj, 'tarjeta', 'tarjetas')}`;
    } else {
      metaTexto = `${plural(m.temas.length, 'tema', 'temas')}, ${plural(totalPreg, 'pregunta', 'preguntas')}`;
    }

    return `
      <button class="materia" data-materia="${i}" style="--c:${colorMateria(m, i)}">
        <span class="emoji" aria-hidden="true">${esc(m.emoji || '📚')}</span>
        <h2>${esc(m.nombre)}</h2>
        <span class="meta">${metaTexto}</span>
        <span class="dominio">
          <span class="riel"><span class="relleno" style="width:${pct}%"></span></span>
          <span>${pct}%</span>
        </span>
      </button>`;
  }).join('');

  app.innerHTML = `
    <main class="pantalla">
      <header class="cabecera">
        <h1 class="marca">Parcialito</h1>
        <div class="acciones-cabecera">
          <button class="icono" id="btn-sonido" aria-label="${estado.silencio ? 'Activar sonido' : 'Silenciar'}">${estado.silencio ? '🔇' : '🔊'}</button>
          <a class="dev-link" href="https://www.instagram.com/pritagoras/" target="_blank" rel="noopener noreferrer" aria-label="Instagram de Pritagoras" title="Instagram de Pritagoras">
            <svg class="instagram-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5" stroke="currentColor" stroke-width="2"/>
              <circle cx="12" cy="12" r="4.1" stroke="currentColor" stroke-width="2"/>
              <circle cx="17.65" cy="6.55" r="1.2" fill="currentColor"/>
            </svg>
          </a>
        </div>
      </header>
      <p class="bajada">Elegí una materia y practicá con preguntas de opción múltiple.</p>
      <button class="banner-juego" id="btn-spot-fase" type="button" aria-label="Nuevo juego: Encontrá la fase">
        <span class="banner-juego-celula" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="banner-juego-texto"><span class="banner-juego-nuevo">NUEVO JUEGO</span><strong>Encontrá la fase</strong><small>Tocá las células que te piden antes de que se acabe el tiempo: fases de la mitosis o ploidía y ADN (2n · 2C en G1, n · 1C en telofase II…).</small></span>
        <span class="banner-juego-accion">Jugar <b aria-hidden="true">↗</b></span>
      </button>
      <button class="banner-juego banner-juego-herencia" id="btn-herencia" type="button" aria-label="Nuevo juego: Herencia relámpago">
        <span class="banner-juego-pedigri" aria-hidden="true"><svg viewBox="0 0 56 56"><g stroke="#fff3dc" stroke-width="2" fill="none"><path d="M16 12H40M28 12V24M14 24H42M14 24V34M42 24V34"/><rect x="9" y="6" width="14" height="12" fill="#fff3dc"/><circle cx="40" cy="12" r="6"/><rect x="8" y="34" width="12" height="12"/><circle cx="42" cy="40" r="6" fill="#fff3dc"/></g></svg></span>
        <span class="banner-juego-texto"><span class="banner-juego-nuevo">NUEVO JUEGO</span><strong>Herencia relámpago</strong><small>Encontrá a las portadoras en genealogías o las gametas posibles de un genotipo, contra reloj.</small></span>
        <span class="banner-juego-accion">Jugar <b aria-hidden="true">↗</b></span>
      </button>
      <section class="banner-imagenes" aria-label="Compartir imágenes">
        <div class="banner-imagenes-icono" aria-hidden="true">📸</div>
        <div class="banner-imagenes-texto">
          <strong>Compartí con Parcialito</strong>
          <p>Apuntes, fotos, mascotas o memes.</p>
        </div>
        <button class="btn-subir-imagen" id="btn-subir-imagen" type="button">＋ Subir imagen</button>
      </section>
      <a class="banner-corrector" href="./corrector.html" aria-label="Abrir la corrección del segundo parcial, temas 43 y 44">
        <span class="corrector-sello" aria-hidden="true">✓</span>
        <span class="corrector-texto"><strong>Corrección del segundo parcial</strong><small>Compará tus respuestas con las grillas oficiales · Temas 43 y 44</small></span>
        <span class="corrector-accion">Abrir ↗</span>
      </a>
      <section class="banner-segundo" aria-labelledby="segundo-parcial-titulo">
        <div class="sp-cabecera"><span class="sp-sello">✦ BIOLOGÍA 1</span><span class="sp-numero">PARCIALES</span></div>
        <h2 id="segundo-parcial-titulo">Practicá los dos parciales</h2>
        <p class="sp-descripcion">Elegí un banco completo o probá un simulacro mixto con 20 preguntas de cada parcial.</p>
        <button class="sp-tema" id="btn-sp-primer" type="button">
          <span class="sp-tema-icono" aria-hidden="true">🧬</span>
          <span class="sp-tema-texto"><strong>Primer parcial de Biología · banco completo</strong><small>250 preguntas · opción múltiple</small></span>
          <span class="sp-tema-accion">Jugar <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-tema" id="btn-sp-ciclo" type="button">
          <span class="sp-tema-icono" aria-hidden="true">🧬</span>
          <span class="sp-tema-texto"><strong>Segundo parcial de Biología · banco completo</strong><small>547 preguntas · opción múltiple</small></span>
          <span class="sp-tema-accion">Jugar <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-tema sp-tema-por-tema" id="btn-sp-mixto" type="button">
          <span class="sp-tema-icono" aria-hidden="true">🎯</span>
          <span class="sp-tema-texto"><strong>Simulacro mixto · 40 preguntas</strong><small>20 del primer parcial + 20 del segundo · orden aleatorio</small></span>
          <span class="sp-tema-accion">Jugar <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-tema sp-tema-por-tema" id="btn-sp-temas" type="button">
          <span class="sp-tema-icono" aria-hidden="true">🗂️</span>
          <span class="sp-tema-texto"><strong>Estudiar por tema</strong><small>Núcleo, duplicación, transcripción, traducción, herencia y más</small></span>
          <span class="sp-tema-accion">Elegir <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-banco" id="btn-sp-banco" type="button">
          <span class="sp-banco-icono" aria-hidden="true">☷</span>
          <span class="sp-banco-texto"><strong>Ver el banco completo</strong><small>Explorá todas las preguntas, opciones y respuestas</small></span>
          <span class="sp-banco-flecha" aria-hidden="true">↗</span>
        </button>
      </section>
      <section class="banner-segundo banner-ipc-segundo" aria-labelledby="ipc-kath-titulo">
        <div class="sp-cabecera"><span class="sp-sello">✦ ESPACIO DE ESTUDIO</span><span class="sp-numero">IPC · KATH</span></div>
        <h2 id="ipc-kath-titulo">IPC para KATH</h2>
        <p class="sp-descripcion">Introducción al Pensamiento Científico. Se recuperaron los temas, las tarjetas de repaso y el banco completo del segundo parcial.</p>
        <button class="sp-tema" id="btn-ipc-temas-home" type="button">
          <span class="sp-tema-icono" aria-hidden="true">📚</span>
          <span class="sp-tema-texto"><strong>Explorar todos los temas</strong><small data-resumen-inicio="ipc-temas">Cargando resumen…</small></span>
          <span class="sp-tema-accion">Entrar <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-tema" id="btn-ipc-primer-home" type="button">
          <span class="sp-tema-icono" aria-hidden="true">📘</span>
          <span class="sp-tema-texto"><strong>Primer parcial · banco completo</strong><small data-resumen-inicio="ipc-primer">Cargando resumen…</small></span>
          <span class="sp-tema-accion">Practicar <b aria-hidden="true">↗</b></span>
        </button>
        <button class="sp-tema" id="btn-ipc-segundo-home" type="button">
          <span class="sp-tema-icono" aria-hidden="true">📜</span>
          <span class="sp-tema-texto"><strong>Segundo parcial · banco completo</strong><small data-resumen-inicio="ipc-segundo">Cargando resumen…</small></span>
          <span class="sp-tema-accion">Practicar <b aria-hidden="true">↗</b></span>
        </button>
      </section>
      <section class="banner-segundo banner-megaclase" aria-labelledby="megaclase-titulo">
        <div class="sp-cabecera"><span class="sp-sello">✦ MEGACLASE · MARU</span><span class="sp-numero">CBC · 2026</span></div>
        <h2 id="megaclase-titulo">Repaso del segundo parcial</h2>
        <p class="sp-descripcion">Practicá las <span data-resumen-inicio="megaclase">preguntas del compilado</span> con respuesta explicada y sus figuras originales. Las que ya dominás quedan al final cuando vuelvas.</p>
        <button class="sp-tema" id="btn-megaclase" type="button">
          <span class="sp-tema-icono" aria-hidden="true">📝</span>
          <span class="sp-tema-texto"><strong>Entrar al repaso de Maru</strong><small data-resumen-inicio="megaclase-progreso">Opción múltiple · Cargando resumen…</small></span>
          <span class="sp-tema-accion">Practicar <b aria-hidden="true">↗</b></span>
        </button>
      </section>

      <button class="banner-lab" id="btn-lab" type="button"><span class="banner-lab-icon">🧬</span><span class="banner-lab-text"><strong>LAB <span class="banner-lab-nuevo">NUEVO</span></strong><small>Explorá la biología con modelos interactivos y recorridos guiados.</small></span><span class="banner-lab-flecha">↗</span></button>
      ${estaInstalada() || !esCelular() ? '' : `
        <div class="instalar-app-wrap">
          <button class="btn secundario btn-instalar" id="btn-instalar-app" type="button">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5v11m0 0 4-4m-4 4-4-4M4.5 16v3.5h15V16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>Instalar Parcialito</span>
          </button>
        </div>`}
      ${rankingActivo() ? `
        <div class="barra-ranking">
          <button class="btn secundario" id="btn-ranking">🏆 Ranking</button>
          <button class="btn secundario" id="btn-jugadores">👥 Jugadores</button>
          <button class="btn secundario" id="btn-dificiles">🔥 Las más difíciles</button>
          <button class="btn secundario" id="btn-apodo">👤 ${estado.apodo ? esc(estado.apodo) : 'Elegir apodo'}</button>
        </div>` : ''}
      <div id="zona-tarjetas"></div>
      ${nErrores ? `<button class="banner-errores" id="btn-errores"><span>Repasar mis errores</span><b>${nErrores}</b></button>` : ''}
      ${indice.materias.length
        ? `<div class="materias">${tarjetas}</div>`
        : `<div class="vacio"><strong>Todavía no hay materias</strong>
             Agregá archivos <code>.json</code> dentro de <code>data/</code> y corré
             <code>python tools/actualizar_indice.py</code>.</div>`}
      <section class="participacion" aria-label="Comentarios y reportes">
        <details class="panel-comentarios" id="panel-comentarios">
          <summary>
            <svg class="icono-lineal" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>Comentarios</span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </summary>
          <div class="comentarios-contenido">
            <p class="participacion-ayuda">Dejá una idea, una duda o un comentario para quienes usan Parcialito.</p>
            <form id="form-comentario" class="form-participacion">
              <label class="campo"><span>Tu apodo</span><input id="comentario-apodo" name="apodo" maxlength="20" required placeholder="Ej. BioFan23" autocomplete="nickname"></label>
              <label class="campo"><span>Comentario</span><textarea id="comentario-texto" name="comentario" maxlength="500" rows="3" required placeholder="¿Qué te gustaría compartir?"></textarea></label>
              <button class="btn primario" id="comentario-enviar" type="submit">Publicar comentario</button>
              <p class="participacion-estado" id="comentario-estado" role="status" aria-live="polite"></p>
            </form>
            <div class="lista-comentarios" id="lista-comentarios"><p class="estado-ranking">Abrí esta sección para cargar los comentarios…</p></div>
          </div>
        </details>
        <button class="btn reporte-general-boton" id="btn-reporte-general" type="button">
          <svg class="icono-lineal" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>Enviar reporte privado</span>
        </button>
      </section>
    </main>`;

  document.getElementById('btn-sonido').addEventListener('click', alternarSonido);
  document.getElementById('btn-subir-imagen')?.addEventListener('click', (evento) => {
    evento.preventDefault();
    try {
      abrirEnvioImagenes({ avisar });
    } catch (error) {
      console.error('[Parcialito] No se pudo abrir el buzón de imágenes:', error);
      avisar('No se pudo abrir el buzón. Actualizá la página e intentá otra vez.');
    }
  });
  document.getElementById('btn-sp-primer')?.addEventListener('click', () => { Sonido.clic(); lanzarPrimerParcial(); });
  document.getElementById('btn-sp-ciclo')?.addEventListener('click', () => { Sonido.clic(); lanzarSegundoParcial(); });
  document.getElementById('btn-sp-mixto')?.addEventListener('click', () => { Sonido.clic(); lanzarSimulacroMixto(); });
  document.getElementById('btn-sp-temas')?.addEventListener('click', () => { Sonido.clic(); vistaEstudioBiologiaPorParcial(); });
  document.getElementById('btn-sp-banco')?.addEventListener('click', () => { Sonido.clic(); vistaBancoSegundoParcial(); });
  document.getElementById('btn-megaclase')?.addEventListener('click', () => { Sonido.clic(); lanzarMegaclase(); });
  document.getElementById('btn-ipc-temas-home')?.addEventListener('click', () => {
    Sonido.clic();
    const ipcIndex = indice.materias.findIndex((m) => m.id === 'ipc-2');
    if (ipcIndex >= 0) vistaMateria(ipcIndex);
    else avisar('No se encontró la materia IPC para KATH.');
  });
  document.getElementById('btn-ipc-primer-home')?.addEventListener('click', () => {
    Sonido.clic();
    const ipcIndex = indice.materias.findIndex((m) => m.id === 'ipc-2');
    const ipcMateria = indice.materias[ipcIndex];
    if (ipcMateria?.primerParcial) lanzarIPCPrimerParcial(ipcMateria, ipcIndex, vistaInicio);
    else avisar('No se encontró el banco del Primer Parcial de IPC.');
  });
  document.getElementById('btn-ipc-segundo-home')?.addEventListener('click', () => {
    Sonido.clic();
    const ipcIndex = indice.materias.findIndex((m) => m.id === 'ipc-2');
    const ipcMateria = indice.materias[ipcIndex];
    if (ipcMateria?.segundoParcial) vistaIPCSegundoParcial(ipcMateria, ipcIndex, vistaInicio);
    else avisar('No se encontró el banco del Segundo Parcial de IPC.');
  });
  document.getElementById('btn-lab')?.addEventListener('click', () => { Sonido.clic(); abrirLab({ app, volver: vistaInicio }); });
  document.getElementById('btn-spot-fase')?.addEventListener('click', () => { Sonido.iniciar(); Sonido.clic(); abrirSpotFase({ app, volver: vistaInicio }); });
  document.getElementById('btn-herencia')?.addEventListener('click', () => { Sonido.iniciar(); Sonido.clic(); abrirHerencia({ app, volver: vistaInicio }); });
  document.getElementById('btn-instalar-app')?.addEventListener('click', instalarParcialito);
  document.getElementById('btn-errores')?.addEventListener('click', () => { Sonido.clic(); lanzarErrores(); });
  document.getElementById('btn-dificiles')?.addEventListener('click', () => { Sonido.clic(); lanzarDificiles(); });
  document.getElementById('btn-ranking')?.addEventListener('click', () => { Sonido.clic(); vistaRanking(); });
  document.getElementById('btn-jugadores')?.addEventListener('click', () => { Sonido.clic(); vistaJugadores(); });
  document.getElementById('btn-apodo')?.addEventListener('click', () => { Sonido.clic(); vistaApodo(); });
  document.getElementById('panel-comentarios')?.addEventListener('toggle', (e) => {
    if (e.target.open) cargarComentariosPublicos();
  });
  document.getElementById('form-comentario')?.addEventListener('submit', publicarComentario);
  document.getElementById('btn-reporte-general')?.addEventListener('click', () => { Sonido.clic(); abrirReporteGeneral(); });
  app.querySelectorAll('.materia').forEach((b) =>
    b.addEventListener('click', () => { Sonido.clic(); vistaMateria(Number(b.dataset.materia)); }));
  pintarTarjetasInicio();
  pintarResumenSegundoParcial();
  cargarResumenesInicio();
}

async function jsonResumenInicio(archivo) {
  if (!resumenesInicioCache.has(archivo)) {
    resumenesInicioCache.set(archivo, fetch(archivo, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`No se pudo leer ${archivo} (${r.status})`);
      return r.json();
    }));
  }
  return resumenesInicioCache.get(archivo);
}

async function contarJsonInicio(archivo, clave) {
  const json = await jsonResumenInicio(archivo);
  if (!Array.isArray(json[clave])) throw new Error(`${archivo} no contiene ${clave}.`);
  return json[clave].length;
}

async function cargarResumenesInicio() {
  const mostrar = (clave, texto) => {
    const el = app.querySelector(`[data-resumen-inicio="${clave}"]`);
    if (el) el.textContent = texto;
  };
  const materiaIPC = indice.materias.find((m) => m.id === 'ipc-2');
  const temasIPC = materiaIPC?.temas || [];
  const segundoIPC = materiaIPC?.segundoParcial;
  const resolver = async (clave, tarea, alFallar) => {
    try { mostrar(clave, await tarea()); }
    catch { mostrar(clave, alFallar); }
  };
  void resolver('ipc-temas', async () => {
    const conteos = await Promise.all(temasIPC.map(async (t) => {
      const json = await jsonResumenInicio(t.archivo);
      if (!Array.isArray(json.preguntas)) throw new Error(`${t.archivo} no contiene preguntas.`);
      return [json.preguntas.length, Array.isArray(json.tarjetas) ? json.tarjetas.length : 0];
    }));
    const preguntas = conteos.reduce((s, x) => s + x[0], 0);
    const tarjetas = conteos.reduce((s, x) => s + x[1], 0);
    return `${plural(temasIPC.length, 'tema', 'temas')} · ${plural(preguntas, 'pregunta', 'preguntas')} + ${tarjetas} tarjetas SM-2`;
  }, 'Temas disponibles · opción múltiple y tarjetas SM-2');
  void resolver('ipc-primer', async () => {
    const archivo = materiaIPC?.primerParcial?.archivo;
    if (!archivo) throw new Error('No se encontró el banco.');
    const n = await contarJsonInicio(archivo, 'preguntas');
    return `${plural(n, 'pregunta', 'preguntas')} · opción múltiple y explicación`;
  }, 'Banco de opción múltiple y explicación');
  void resolver('ipc-segundo', async () => {
    const autores = segundoIPC?.autores || [];
    const [preguntas, tarjetas] = await Promise.all([
      Promise.all(autores.map((a) => contarJsonInicio(a.archivo, 'preguntas'))).then((x) => x.reduce((s, n) => s + n, 0)),
      Promise.all(autores.map((a) => contarJsonInicio(a.archivo, 'tarjetas'))).then((x) => x.reduce((s, n) => s + n, 0)),
    ]);
    if (!autores.length) throw new Error('No se encontraron bloques.');
    return `${preguntas} preguntas · ${tarjetas} tarjetas · modelo de 9 puntos y guía de Kuhn`;
  }, 'Banco completo · modelo de 9 puntos y guía de Kuhn');
  void resolver('megaclase', async () => {
    const n = await contarJsonInicio('data/megaclase-marucbc-2026.json', 'preguntas');
    return `${plural(n, 'pregunta', 'preguntas')} del compilado`;
  }, 'del compilado');
  void resolver('megaclase-progreso', async () => {
    const total = await contarJsonInicio('data/megaclase-marucbc-2026.json', 'preguntas');
    const dominadas = Math.min(Object.values(progresoMCDe(MEGACLASE_TEMA_ID)).filter((dato) => dato?.dominada).length, total);
    return `Opción múltiple · ${dominadas}/${total} dominadas`;
  }, 'Opción múltiple · progreso disponible');
}

// Segundo parcial: junta TODOS los JSON de la carpeta segundo-parcial/ en un único juego.
// La lista de archivos sale de segundo-parcial/index.json (lo genera tools/actualizar_indice.py).
const SEGUNDO_PARCIAL_TEMA_ID = 'segundo-parcial/todas';
let segundoParcialPool = null;

const TEMAS_SEGUNDO_PARCIAL = [
  { id: 'nucleo', nombre: 'Núcleo y cromatina', icono: '🔬', descripcion: 'Envoltura nuclear, nucléolo, cromatina y organización del ADN.', patron: /\b(nucleo|nucleolo|cromatina|nucleosoma|histonas?|eucromatina|heterocromatina|poro nuclear|envoltura nuclear)\b/ },
  { id: 'duplicacion', nombre: 'Duplicación del ADN', icono: '🧬', descripcion: 'Replicación, horquilla, enzimas y reparación del ADN.', patron: /\b(replicacion|duplicacion|replicar|duplicar|helicasa|primasa|ligasa|okazaki|horquilla|telomerasa|polimerasa de adn)\b/ },
  { id: 'transcripcion', nombre: 'Transcripción y maduración', icono: '📝', descripcion: 'Síntesis de ARN, promotores, splicing y procesamiento.', patron: /\b(transcripcion|transcripto|transcrito|arn polimerasa|splicing|empalme|intrones?|exones?|promotor|operon|poli.?a|cap 5)\b/ },
  { id: 'traduccion', nombre: 'Traducción y proteínas', icono: '🧫', descripcion: 'Ribosomas, código genético y síntesis de proteínas.', patron: /\b(traduccion|ribosomas?|arnm|arn t|arn de transferencia|codones?|anticodones?|aminoacidos?|polipeptidos?|proteinas?|peptidil|codigo genetico)\b/ },
  { id: 'herencia', nombre: 'Herencia y genética', icono: '🌱', descripcion: 'Genes, alelos, genotipos, fenotipos y patrones hereditarios.', patron: /\b(herencia|mendel|alelos?|genes?|genotipos?|fenotipos?|homocig|heterocig|dominante|recesiv|cruzamiento|mutacion|genetica|gametos?|hered)\b/ },
  { id: 'division', nombre: 'Mitosis y meiosis', icono: '🧩', descripcion: 'División celular, cromosomas, gametogénesis y variabilidad.', patron: /\b(mitosis|meiosis|cromosomas?|cromatidas?|homologos|crossing over|entrecruzamiento|sinapsis|anafase|profase|metafase|telofase|citocinesis|gametogenesis)\b/ },
  { id: 'ciclo', nombre: 'Ciclo celular', icono: '🔄', descripcion: 'Interfase, fases del ciclo y puntos de control.', patron: /\b(ciclo celular|interfase|fase s|fase g1|fase g2|punto de control|checkpoint|ciclinas?|cdk)\b/ },
];

async function cargarSegundoParcial() {
  if (segundoParcialPool) return segundoParcialPool;
  const r = await fetch('segundo-parcial/index.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se pudo leer segundo-parcial/index.json (${r.status})`);
  const manifiesto = await r.json();
  const materia = { nombre: 'Segundo parcial' };
  if (!Array.isArray(manifiesto.temas) || !manifiesto.temas.length) {
    throw new Error('El índice del Segundo parcial no contiene archivos.');
  }
  const listas = await Promise.all(manifiesto.temas.map(async (t) => {
    const rr = await fetch(t.archivo, { cache: 'no-cache' });
    if (!rr.ok) throw new Error(`No se pudo leer ${t.archivo} (${rr.status})`);
    const json = await rr.json();
    if (!Array.isArray(json.preguntas)) throw new Error(`${t.archivo} no contiene un array de preguntas válido.`);
    const stem = t.archivo.replace(/^.*\//, '').replace(/\.json$/, '');
    const normalizadas = normalizar(json, { id: `segundo-parcial/${stem}`, nombre: json.tema || stem, archivo: t.archivo }, materia);
    if (normalizadas.length !== json.preguntas.length) {
      throw new Error(`${t.archivo}: se cargaron ${normalizadas.length} de ${json.preguntas.length}; hay preguntas con formato inválido.`);
    }
    if (Number.isInteger(t.preguntas) && t.preguntas !== json.preguntas.length) {
      throw new Error(`${t.archivo}: el índice declara ${t.preguntas} preguntas, pero el JSON contiene ${json.preguntas.length}.`);
    }
    return normalizadas;
  }));
  // No descartamos preguntas por coincidencias de hash: cada registro válido del banco entra al juego.
  const pool = listas.flat().map((q) => ({ ...q, temaId: SEGUNDO_PARCIAL_TEMA_ID }));
  const totalDeclarado = manifiesto.temas.reduce((s, t) => s + (Number(t.preguntas) || 0), 0);
  if (totalDeclarado && pool.length !== totalDeclarado) {
    throw new Error(`El banco declara ${totalDeclarado} preguntas, pero se cargaron ${pool.length}.`);
  }
  segundoParcialPool = pool;
  return pool;
}

// Primer parcial de Biología 1: reutiliza el banco oficial ya incluido en data/index.json.
let primerParcialPool = null;

async function cargarPrimerParcial() {
  if (primerParcialPool) return primerParcialPool;
  const materia = indice.materias.find((m) => m.id === 'biologia-celular');
  const tema = materia?.temas.find((t) => /parcial completo.*banco de preguntas/i.test(t.nombre || ''));
  if (!materia || !tema) throw new Error('No se encontró el banco del Primer parcial de Biología 1.');
  const originales = await cargarTema(tema, materia);
  if (!originales.length) throw new Error('El banco original del Primer parcial está vacío.');
  if (Number.isInteger(tema.preguntas) && originales.length !== tema.preguntas) {
    throw new Error(`El banco original del Primer parcial declara ${tema.preguntas} preguntas, pero se cargaron ${originales.length}.`);
  }

  // Bancos adicionales independientes: se pueden retirar sin modificar el JSON original.
  const temasExtra = materia.temas.filter((t) => /adicional.*mix primer parcial/i.test(t.nombre || ''));
  const ids = new Set(originales.map((q) => q.id));
  const adicionales = [];
  for (const temaExtra of temasExtra) {
    const lote = await cargarTema(temaExtra, materia);
    if (lote.length !== temaExtra.preguntas) {
      throw new Error(`El banco adicional ${temaExtra.archivo} declara ${temaExtra.preguntas} preguntas, pero se cargaron ${lote.length}.`);
    }
    if (lote.some((q) => ids.has(q.id))) {
      throw new Error(`El banco adicional ${temaExtra.archivo} contiene identificadores repetidos con otro lote del Primer parcial.`);
    }
    for (const q of lote) ids.add(q.id);
    adicionales.push(...lote);
  }
  const pool = [...originales, ...adicionales];
  primerParcialPool = pool;
  return pool;
}

async function lanzarPrimerParcial() {
  vistaCargando('Preparando el banco del Primer parcial…');
  try {
    const pool = await cargarPrimerParcial();
    empezarJuego(mezclar(pool), {
      titulo: 'Primer parcial · Biología 1',
      temaId: 'biologia-celular/15-tema-parcial-completo-convertido',
      estilo: 'parcial-limpio',
      ranking: false,
      materiaNombre: 'Biología 1',
      temaNombre: 'Primer parcial completo',
      repetir: () => lanzarPrimerParcial(),
      volver: () => vistaInicio(),
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarSimulacroMixto() {
  vistaCargando('Armando el simulacro mixto…');
  try {
    const [primer, segundo] = await Promise.all([cargarPrimerParcial(), cargarSegundoParcial()]);
    if (primer.length < 20 || segundo.length < 20) {
      throw new Error('Cada parcial necesita al menos 20 preguntas para armar el simulacro.');
    }
    const seleccion = [
      ...mezclar(primer).slice(0, 20),
      ...mezclar(segundo).slice(0, 20),
    ];
    empezarJuego(mezclar(seleccion), {
      titulo: 'Simulacro mixto · Biología 1',
      temaId: null,
      estilo: 'parcial-limpio',
      ranking: false,
      materiaNombre: 'Biología 1',
      temaNombre: '20 preguntas del Primer parcial + 20 del Segundo parcial',
      repetir: () => lanzarSimulacroMixto(),
      volver: () => vistaInicio(),
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarSegundoParcial() {
  let pool;
  try {
    pool = await cargarSegundoParcial();
  } catch (e) {
    console.warn('[Segundo parcial]', e);
    alert('No se pudieron cargar las preguntas del Segundo parcial. Probá de nuevo en un rato.');
    return;
  }
  if (!pool.length) {
    alert('Todavía no hay preguntas en el Segundo parcial.');
    return;
  }
  const meta = {
    titulo: 'Segundo parcial',
    temaId: SEGUNDO_PARCIAL_TEMA_ID,
    estilo: 'parcial-limpio',
    ranking: false,
    materiaNombre: 'Segundo parcial',
    temaNombre: 'Todos los temas',
    repetir: () => lanzarSegundoParcial(),
    volver: () => vistaInicio(),
  };
  // Cada partida incluye TODO el banco (no se descarta ninguna pregunta), pero ordenado así:
  //   1) primero las que nunca respondiste,
  //   2) después las que la última vez fallaste,
  //   3) al final las que la última vez acertaste.
  // Dentro de cada grupo el orden es aleatorio.
  empezarJuego(ordenInteligente(pool), meta);
}

function preguntasDeTemaSegundoParcial(pool, tema) {
  return pool.filter((q) => tema.patron.test(normalizarTerminoBanco(`${q.texto} ${q.explicacion || ''}`)));
}

const TEMAS_PRIMER_PARCIAL = [
  { id: 'virus', nombre: 'Virus, bacteriófagos, viroides y priones', icono: '🦠', descripcion: 'Estructura viral, ciclos de infección y agentes subvirales.', patron: /\b(virus|viriones?|bacteriofagos?|fagos?|capsides?|profagos?|lisogenia|lisogenicos?|liticos?|viroides?|priones?|retrovirus|hiv)\b/ },
  { id: 'membrana', nombre: 'Membranas y transporte', icono: '🫧', descripcion: 'Membrana plasmática, lípidos y transporte celular.', patron: /\b(membranas?|fosfolipidos?|glucolipidos?|colesterol|bicapas?|difusion|osmosis|transporte|canales? ionicos?|bombas?|endocitosis|exocitosis|fagocitosis|pinocitosis|permeabilidad|potencial de membrana|gradiente electroquimico|glucocalix|oligosacaridos|sodio|potasio|cftr)\b/ },
  { id: 'metabolismo', nombre: 'Metabolismo y energía', icono: '⚡', descripcion: 'Enzimas, reacciones metabólicas, respiración y fotosíntesis.', patron: /\b(metabolismo|atp|anabolicos?|catabolicos?|exergonicos?|endergonicos?|respiracion|glucolisis|krebs|cadena respiratoria|fosforilacion oxidativa|fermentacion|fotosintesis|cloroplastos?|tilacoides?|calvin|enzimas?|sustratos?|catalisis|km|vmax|inhibicion|retroinhibicion|redox|oxido.?reduccion|nadph|nadh|fadh2|coenzimas?|fotolisis|fotorrespiracion|energia libre|energia|zimogeno|pep carboxilasa|rubisco|anabolica|catabolica)\b/ },
  { id: 'biomoleculas', nombre: 'Biomoléculas y ácidos nucleicos', icono: '🧬', descripcion: 'Agua, glúcidos, lípidos, proteínas, nucleótidos y ADN/ARN.', patron: /\b(agua|glucidos?|carbohidratos?|monosacaridos?|disacaridos?|polisacaridos?|lactosa|sacarosa|almidon|glucogeno|celulosa|lipidos?|acidos grasos|trigliceridos?|triacilgliceroles?|proteinas?|aminoacidos?|peptidos?|nucleotidos?|nucleosidos?|acidos nucleicos|adn|arn|bases nitrogenadas|chargaff|fosfodiester|vitaminas?|enlaces covalentes|puentes de hidrogeno|esteroides?|colageno|fenilalanina|condensacion|hidrolisis|hidrofobicos?|anfipaticos?|buffers?|saponificable|ribosa|desoxirribosa)\b/ },
  { id: 'celula', nombre: 'Organización celular', icono: '🔬', descripcion: 'Células procariotas y eucariotas, organelas y niveles de organización.', patron: /\b(celulas?|celular|procariotas?|eucariotas?|procariontes?|eucariontes?|organismos pluricelulares|organizacion celular|organelas?|organelos?|nucleos?|nucleolos?|ribosomas?|citoesqueleto|centriolos?|pared celular|bacterias?|arqueas?|mitocondrias?|peroxisomas?|lisosomas?|reticulo|golgi|microtubulos?|microfilamentos?|filamentos intermedios|actina|tubulina|microscopios?|niveles? de organizacion|teoria celular|homeostasis|endosimbiosis|endosimbionte|endomembranas?|copii|srp|histona|carioteca|resolucion|reinos?|plantae|sistemas abiertos|organo)\b/ },
  { id: 'integracion', nombre: 'Integración y conceptos generales', icono: '🧩', descripcion: 'Preguntas integradoras y conceptos que atraviesan varios temas.', patron: null }
];

function clasificarPreguntaPrimerParcial(q) {
  const subtema = normalizarTerminoBanco(q.subtema || '');
  if (/^integracion\b/.test(subtema)) return 'integracion';

  // Los subtemas explícitos tienen prioridad sobre palabras sueltas del enunciado.
  for (const tema of TEMAS_PRIMER_PARCIAL) {
    if (tema.patron && tema.patron.test(subtema)) return tema.id;
  }

  // Para el banco original se analiza primero el enunciado y recién después
  // las opciones, evitando que un distractor decida por sí solo el tema.
  const enunciado = normalizarTerminoBanco(q.texto || q.pregunta || q.enunciado || '');
  for (const tema of TEMAS_PRIMER_PARCIAL) {
    if (tema.patron && tema.patron.test(enunciado)) return tema.id;
  }

  const opciones = normalizarTerminoBanco((q.opciones || []).join(' '));
  for (const tema of TEMAS_PRIMER_PARCIAL) {
    if (tema.patron && tema.patron.test(opciones)) return tema.id;
  }
  return 'integracion';
}

function preguntasDeTemaPrimerParcial(pool, tema) {
  return pool.filter((q) => clasificarPreguntaPrimerParcial(q) === tema.id);
}

function vistaEstudioBiologiaPorParcial() {
  app.innerHTML = `
    <main class="pantalla estudio-sp">
      <button class="btn enlace" id="btn-volver-parciales-bio">← Inicio</button>
      <div class="titulo-materia"><span class="emoji" aria-hidden="true">🧬</span><h1>Estudiar por tema</h1></div>
      <p class="bajada">Elegí el parcial cuyos temas querés repasar.</p>
      <section class="estudio-sp-grid" aria-label="Parciales de Biología">
        <button class="estudio-sp-card" type="button" id="btn-temas-primer-parcial">
          <span class="estudio-sp-icono" aria-hidden="true">📘</span>
          <span class="estudio-sp-texto"><strong>Primer parcial</strong><small>Temas de Biología 1 · banco completo y preguntas adicionales</small></span>
          <span class="estudio-sp-flecha" aria-hidden="true">↗</span>
        </button>
        <button class="estudio-sp-card" type="button" id="btn-temas-segundo-parcial">
          <span class="estudio-sp-icono" aria-hidden="true">📗</span>
          <span class="estudio-sp-texto"><strong>Segundo parcial</strong><small>Núcleo, duplicación, expresión génica, división celular y más</small></span>
          <span class="estudio-sp-flecha" aria-hidden="true">↗</span>
        </button>
      </section>
    </main>`;
  document.getElementById('btn-volver-parciales-bio').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });
  document.getElementById('btn-temas-primer-parcial').addEventListener('click', () => { Sonido.clic(); vistaEstudioPrimerParcial(); });
  document.getElementById('btn-temas-segundo-parcial').addEventListener('click', () => { Sonido.clic(); vistaEstudioSegundoParcial(); });
  window.scrollTo(0, 0);
}

function vistaEstudioPrimerParcial() {
  vistaCargando('Preparando los temas del Primer parcial…');
  cargarPrimerParcial().then((pool) => {
    const temas = TEMAS_PRIMER_PARCIAL.map((tema) => ({ ...tema, cantidad: preguntasDeTemaPrimerParcial(pool, tema).length }));
    app.innerHTML = `
      <main class="pantalla estudio-sp">
        <button class="btn enlace" id="btn-volver-temas-primer">← Parciales</button>
        <div class="titulo-materia"><span class="emoji" aria-hidden="true">📘</span><h1>Primer parcial por tema</h1></div>
        <p class="bajada">Elegí un tema para practicar sus preguntas. Se incluyen el banco original y los lotes adicionales.</p>
        <section class="estudio-sp-grid" aria-label="Temas del Primer parcial">
          ${temas.filter((tema) => tema.cantidad > 0).map((tema) => `
            <button class="estudio-sp-card" type="button" data-tema-p1="${tema.id}">
              <span class="estudio-sp-icono" aria-hidden="true">${tema.icono}</span>
              <span class="estudio-sp-texto"><strong>${tema.nombre}</strong><small>${tema.descripcion}</small><em>${tema.cantidad} preguntas</em></span>
              <span class="estudio-sp-flecha" aria-hidden="true">↗</span>
            </button>`).join('')}
        </section>
      </main>`;
    document.getElementById('btn-volver-temas-primer').addEventListener('click', () => { Sonido.clic(); vistaEstudioBiologiaPorParcial(); });
    app.querySelectorAll('[data-tema-p1]').forEach((boton) => boton.addEventListener('click', () => {
      Sonido.clic();
      const tema = TEMAS_PRIMER_PARCIAL.find((item) => item.id === boton.dataset.temaP1);
      if (tema) lanzarPrimerParcialPorTema(tema, pool);
    }));
    window.scrollTo(0, 0);
  }).catch((e) => {
    console.error('[Temas del Primer parcial]', e);
    vistaError(e);
  });
}

function lanzarPrimerParcialPorTema(tema, poolOriginal) {
  const pool = preguntasDeTemaPrimerParcial(poolOriginal, tema);
  if (!pool.length) {
    avisar(`Todavía no hay preguntas clasificadas en ${tema.nombre}.`);
    return;
  }
  empezarJuego(mezclar(pool), {
    titulo: `Primer parcial · ${tema.nombre}`,
    temaId: 'biologia-celular/15-tema-parcial-completo-convertido',
    estilo: 'parcial-limpio',
    ranking: false,
    materiaNombre: 'Biología 1',
    temaNombre: tema.nombre,
    repetir: () => lanzarPrimerParcialPorTema(tema, poolOriginal),
    volver: () => vistaEstudioPrimerParcial(),
  });
}

function vistaEstudioSegundoParcial() {
  vistaCargando('Preparando los temas…');
  cargarSegundoParcial().then((pool) => {
    const temas = TEMAS_SEGUNDO_PARCIAL.map((tema) => ({ ...tema, cantidad: preguntasDeTemaSegundoParcial(pool, tema).length }));
    app.innerHTML = `
      <main class="pantalla estudio-sp">
        <button class="btn enlace" id="btn-volver-temas-sp">← Parciales</button>
        <div class="titulo-materia"><span class="emoji" aria-hidden="true">🗂️</span><h1>Segundo parcial por tema</h1></div>
        <p class="bajada">Elegí un tema para practicar sus preguntas. También podés volver al recorrido completo cuando quieras.</p>
        <section class="estudio-sp-grid" aria-label="Temas del segundo parcial">
          ${temas.map((tema) => `
            <button class="estudio-sp-card" type="button" data-tema-sp="${tema.id}" ${tema.cantidad ? '' : 'disabled'}>
              <span class="estudio-sp-icono" aria-hidden="true">${tema.icono}</span>
              <span class="estudio-sp-texto"><strong>${tema.nombre}</strong><small>${tema.descripcion}</small><em>${tema.cantidad} preguntas</em></span>
              <span class="estudio-sp-flecha" aria-hidden="true">↗</span>
            </button>`).join('')}
        </section>
        <button class="sp-banco estudio-sp-banco" id="btn-banco-desde-temas" type="button"><span class="sp-banco-icono" aria-hidden="true">☷</span><span class="sp-banco-texto"><strong>Ver el banco completo</strong><small>Explorá las preguntas, opciones y respuestas</small></span><span class="sp-banco-flecha" aria-hidden="true">↗</span></button>
      </main>`;
    document.getElementById('btn-volver-temas-sp').addEventListener('click', () => { Sonido.clic(); vistaEstudioBiologiaPorParcial(); });
    document.getElementById('btn-banco-desde-temas').addEventListener('click', () => { Sonido.clic(); vistaBancoSegundoParcial(); });
    app.querySelectorAll('[data-tema-sp]').forEach((boton) => boton.addEventListener('click', () => {
      Sonido.clic();
      const tema = TEMAS_SEGUNDO_PARCIAL.find((item) => item.id === boton.dataset.temaSp);
      if (tema) lanzarSegundoParcialPorTema(tema, pool);
    }));
    window.scrollTo(0, 0);
  }).catch((e) => {
    console.error('[Temas del segundo parcial]', e);
    vistaError(e);
  });
}

function lanzarSegundoParcialPorTema(tema, poolOriginal) {
  const pool = preguntasDeTemaSegundoParcial(poolOriginal, tema);
  if (!pool.length) {
    avisar(`Todavía no hay preguntas clasificadas en ${tema.nombre}.`);
    return;
  }
  empezarJuego(ordenInteligente(pool), {
    titulo: `Segundo parcial · ${tema.nombre}`,
    temaId: SEGUNDO_PARCIAL_TEMA_ID,
    estilo: 'parcial-limpio',
    ranking: false,
    materiaNombre: 'Segundo parcial',
    temaNombre: tema.nombre,
    repetir: () => lanzarSegundoParcialPorTema(tema, poolOriginal),
    volver: () => vistaEstudioSegundoParcial(),
  });
}

function ordenInteligente(pool) {
  const vistas = estado.vistasSP || {};
  const grupos = [[], [], []];
  for (const q of pool) {
    const v = vistas[q.id];
    grupos[v === 2 ? 2 : v === 1 ? 1 : 0].push(q);
  }
  return grupos.flatMap((g) => mezclar(g));
}

// Normaliza tildes y mayúsculas para que la búsqueda por palabras sea flexible.
function normalizarTerminoBanco(valor) {
  return String(valor || '').toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function separarPalabrasBanco(valor) {
  return [...new Set(normalizarTerminoBanco(valor).split(/[\s,;]+/).map((p) => p.trim()).filter(Boolean))];
}

function preguntasPorPalabras(pool, palabras) {
  return pool.filter((q) => {
    const contenido = normalizarTerminoBanco([
      q.texto, q.tema, ...(q.opciones || []), q.explicacion
    ].join(' '));
    // Con varias palabras se incluyen preguntas que coincidan con AL MENOS una.
    return palabras.some((palabra) => contenido.includes(palabra));
  });
}

async function lanzarBiologiaPorPalabras(entrada, incluirPrimer = true, incluirSegundo = true) {
  const palabras = separarPalabrasBanco(entrada);
  if (!palabras.length) {
    alert('Escribí al menos una palabra para preparar la práctica.');
    return;
  }
  if (!incluirPrimer && !incluirSegundo) {
    alert('Seleccioná al menos un parcial para buscar.');
    return;
  }
  let pool;
  try {
    const cargas = [];
    if (incluirPrimer) cargas.push(cargarPrimerParcial());
    if (incluirSegundo) cargas.push(cargarSegundoParcial());
    pool = (await Promise.all(cargas)).flat();
  } catch (e) {
    console.warn('[Práctica por palabras de Biología]', e);
    alert('No se pudieron cargar todos los bancos seleccionados. Probá de nuevo en un rato.');
    return;
  }
  const filtradas = preguntasPorPalabras(pool, palabras);
  if (!filtradas.length) {
    alert('No encontramos preguntas con esos términos en los parciales seleccionados.');
    return;
  }
  const etiqueta = palabras.join(', ');
  const parciales = [incluirPrimer ? 'Primer parcial' : '', incluirSegundo ? 'Segundo parcial' : ''].filter(Boolean);
  const origen = parciales.join(' + ');
  empezarJuego(mezclar(filtradas), {
    titulo: `${origen} · palabras clave`,
    temaId: null,
    estilo: 'parcial-limpio',
    ranking: false,
    materiaNombre: 'Biología 1',
    temaNombre: `${origen} · Palabras: ${etiqueta}`,
    repetir: () => lanzarBiologiaPorPalabras(entrada, incluirPrimer, incluirSegundo),
    volver: () => vistaBancoSegundoParcial(),
  });
}

// Compatibilidad con llamadas anteriores al buscador del Segundo parcial.
async function lanzarSegundoParcialPorPalabras(entrada) {
  return lanzarBiologiaPorPalabras(entrada, false, true);
}

// Vista de consulta: permite recorrer TODO el pool sin iniciar una partida.
function vistaBancoSegundoParcial() {
  vistaCargando('Cargando el banco completo…');
  Promise.all([cargarSegundoParcial(), cargarPrimerParcial()]).then(([poolOriginal, poolPrimerParcial]) => {
    const pool = poolOriginal.map((q, i) => ({ ...q, numeroPool: i + 1 }));
    const archivos = [...new Set(pool.map((q) => q.archivoJson).filter(Boolean))].sort((x, y) =>
      Number(x.match(/(\d+)\.json$/)?.[1] || 0) - Number(y.match(/(\d+)\.json$/)?.[1] || 0));
    const porPagina = 25;
    let busqueda = '';
    let archivoElegido = '';
    let pagina = 0;

    const nombreArchivo = (ruta) => {
      const n = ruta?.match(/(\d+)\.json$/)?.[1];
      return n ? `Archivo ${n}` : 'Archivo de origen';
    };

    app.innerHTML = `
      <main class="pantalla banco-sp">
        <button class="btn enlace" id="btn-volver-banco">← Inicio</button>
        <div class="titulo-materia">
          <span class="emoji" aria-hidden="true">📚</span>
          <h1>Banco completo</h1>
        </div>
        <p class="bajada">Segundo parcial · consultá las preguntas sin iniciar una partida.</p>
        <section class="banco-sp-panel">
          <div class="banco-sp-resumen">
            <div><strong>${pool.length}</strong><span>preguntas en el pool</span></div>
            <div><strong>${archivos.length}</strong><span>archivos integrados</span></div>
          </div>
          <section class="banco-practica-palabras" aria-labelledby="banco-practica-titulo">
            <div class="banco-practica-cabecera">
              <span class="banco-practica-icono" aria-hidden="true">⌕</span>
              <div>
                <h2 id="banco-practica-titulo">Practicar por palabras clave</h2>
                <p>Escribí una o varias palabras y jugá con las preguntas relacionadas.</p>
              </div>
            </div>
            <div class="banco-practica-parciales" role="group" aria-label="Bancos donde buscar">
              <label><input id="banco-practica-p1" type="checkbox" checked> <span>Primer parcial <small>· ${poolPrimerParcial.length} preguntas</small></span></label>
              <label><input id="banco-practica-p2" type="checkbox" checked> <span>Segundo parcial <small>· ${pool.length} preguntas</small></span></label>
            </div>
            <label class="banco-sp-busqueda" for="banco-practica-input">
              <span>¿Qué querés practicar?</span>
              <input id="banco-practica-input" type="search" placeholder="Ej.: mitosis, meiosis, membrana, enzimas…" autocomplete="off">
            </label>
            <div class="banco-practica-ayuda">Separá las palabras con espacios o comas. Se incluirán preguntas que coincidan con cualquiera de ellas.</div>
            <div class="banco-practica-resultado" id="banco-practica-resultado" aria-live="polite">Escribí para ver cuántas preguntas coinciden.</div>
            <button class="btn banco-practica-iniciar" id="btn-practicar-palabras" type="button" disabled>Practicar estas preguntas →</button>
          </section>
          <label class="banco-sp-busqueda">
            <span>Buscar una pregunta en el banco</span>
            <input id="banco-buscar" type="search" placeholder="Escribí para filtrar la lista…" autocomplete="off">
          </label>
          <label class="banco-sp-filtro">
            <span>Filtrar por archivo de origen</span>
            <select id="banco-archivo">
              <option value="">Todos los archivos</option>
              ${archivos.map((ruta) => `<option value="${esc(ruta)}">${esc(nombreArchivo(ruta))}</option>`).join('')}
            </select>
          </label>
          <div class="banco-sp-estado" id="banco-estado" aria-live="polite"></div>
          <div class="banco-sp-lista" id="banco-lista"></div>
          <nav class="banco-sp-paginacion" id="banco-paginacion" aria-label="Páginas del banco"></nav>
        </section>
      </main>`;

    document.getElementById('btn-volver-banco').addEventListener('click', () => {
      Sonido.clic();
      vistaInicio();
    });
    const inputPractica = document.getElementById('banco-practica-input');
    const checkPrimer = document.getElementById('banco-practica-p1');
    const checkSegundo = document.getElementById('banco-practica-p2');
    const botonPractica = document.getElementById('btn-practicar-palabras');
    const resultadoPractica = document.getElementById('banco-practica-resultado');
    const actualizarCoincidencias = () => {
      const palabras = separarPalabrasBanco(inputPractica.value);
      const incluirPrimer = checkPrimer.checked;
      const incluirSegundo = checkSegundo.checked;
      const seleccion = [
        ...(incluirPrimer ? poolPrimerParcial : []),
        ...(incluirSegundo ? poolOriginal : []),
      ];
      const cantidad = palabras.length && (incluirPrimer || incluirSegundo)
        ? preguntasPorPalabras(seleccion, palabras).length : 0;
      resultadoPractica.textContent = !incluirPrimer && !incluirSegundo
        ? 'Seleccioná al menos un parcial.'
        : palabras.length
          ? (cantidad
            ? `${cantidad} pregunta${cantidad === 1 ? '' : 's'} coinciden en ${[incluirPrimer ? 'Primer parcial' : '', incluirSegundo ? 'Segundo parcial' : ''].filter(Boolean).join(' + ')}. Se incluyen coincidencias con cualquiera de las palabras.`
            : 'No encontramos coincidencias en los parciales seleccionados. Probá con otros términos.')
          : 'Escribí para ver cuántas preguntas coinciden.';
      botonPractica.disabled = cantidad === 0;
      botonPractica.textContent = cantidad
        ? `Practicar ${cantidad} pregunta${cantidad === 1 ? '' : 's'} →`
        : 'Practicar estas preguntas →';
    };
    inputPractica.addEventListener('input', actualizarCoincidencias);
    checkPrimer.addEventListener('change', actualizarCoincidencias);
    checkSegundo.addEventListener('change', actualizarCoincidencias);
    botonPractica.addEventListener('click', () => {
      Sonido.clic();
      lanzarBiologiaPorPalabras(inputPractica.value, checkPrimer.checked, checkSegundo.checked);
    });

    document.getElementById('banco-buscar').addEventListener('input', (e) => {
      busqueda = e.target.value.trim().toLocaleLowerCase('es');
      pagina = 0;
      pintar();
    });
    document.getElementById('banco-archivo').addEventListener('change', (e) => {
      archivoElegido = e.target.value;
      pagina = 0;
      pintar();
    });

    function pintar() {
      const filtradas = pool.filter((q) => {
        if (archivoElegido && q.archivoJson !== archivoElegido) return false;
        if (!busqueda) return true;
        const texto = [q.texto, q.tema, ...q.opciones, q.explicacion].join(' ').toLocaleLowerCase('es');
        return texto.includes(busqueda);
      });
      const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
      pagina = Math.min(pagina, totalPaginas - 1);
      const inicio = pagina * porPagina;
      const visibles = filtradas.slice(inicio, inicio + porPagina);
      const estadoEl = document.getElementById('banco-estado');
      const lista = document.getElementById('banco-lista');
      const nav = document.getElementById('banco-paginacion');

      estadoEl.textContent = filtradas.length
        ? `Mostrando ${inicio + 1}–${inicio + visibles.length} de ${filtradas.length} preguntas`
        : 'No hay preguntas que coincidan con la búsqueda.';
      lista.innerHTML = visibles.map((q) => `
        <article class="banco-pregunta">
          <div class="banco-pregunta-meta">
            <span>Pregunta ${q.numeroPool}</span>
            <span>${esc(nombreArchivo(q.archivoJson))} · ${esc(q.tema)}</span>
          </div>
          <h2>${esc(q.texto)}</h2>
          ${q.imagen ? `<figure class="banco-pregunta-imagen"><img src="${esc(q.imagen)}" alt="${esc(q.imagenAlt || 'Imagen de la pregunta')}" loading="lazy"></figure>` : ''}
          <ol class="banco-opciones">
            ${q.opciones.map((op, n) => `
              <li class="${n === q.correcta ? 'es-correcta' : ''}">
                <span>${LETRAS[n]}.</span><span>${esc(op)}</span>
                ${n === q.correcta ? '<b>Correcta</b>' : ''}
              </li>`).join('')}
          </ol>
          ${q.explicacion ? `<details class="banco-explicacion"><summary>Ver explicación</summary><p>${esc(q.explicacion)}</p></details>` : ''}
        </article>`).join('');

      nav.innerHTML = `
        <button class="btn secundario" id="banco-anterior" ${pagina === 0 ? 'disabled' : ''}>← Anterior</button>
        <span>Página ${pagina + 1} de ${totalPaginas}</span>
        <button class="btn secundario" id="banco-siguiente" ${pagina >= totalPaginas - 1 ? 'disabled' : ''}>Siguiente →</button>`;
      document.getElementById('banco-anterior').addEventListener('click', () => {
        pagina--;
        pintar();
        window.scrollTo(0, 0);
      });
      document.getElementById('banco-siguiente').addEventListener('click', () => {
        pagina++;
        pintar();
        window.scrollTo(0, 0);
      });
    }

    pintar();
    window.scrollTo(0, 0);
  }).catch((e) => {
    console.error('[Banco del segundo parcial]', e);
    vistaError(e);
  });
}

// Actualiza el cartel del banner con la cantidad real de preguntas.
async function pintarResumenSegundoParcial() {
  const caja = document.querySelector('#btn-sp-ciclo .sp-tema-texto');
  if (!caja) return;
  try {
    const pool = await cargarSegundoParcial();
    if (!caja.isConnected) return;
    const archivos = new Set(pool.map((q) => q.archivoJson).filter(Boolean)).size;
    const vistas = estado.vistasSP || {};
    const nuevas = pool.filter((q) => !vistas[q.id]).length;
    const detalle = nuevas === pool.length ? 'ninguna respondida todavía' : `${nuevas} sin responder`;
    caja.innerHTML = `<strong>Segundo parcial de Biología · banco completo</strong><small>${pool.length} preguntas disponibles · ${detalle} · las ya respondidas van al final · ${archivos} archivos</small>`;
  } catch { /* se deja el texto por defecto */ }
}

function alternarSonido() {
  estado.silencio = !estado.silencio;
  guardar();
  const b = document.getElementById('btn-sonido');
  b.textContent = estado.silencio ? '🔇' : '🔊';
  b.setAttribute('aria-label', estado.silencio ? 'Activar sonido' : 'Silenciar');
  Sonido.clic();
}

// ---------- Participación: comentarios públicos y reportes privados ----------

let comentariosCargando = false;

async function cargarComentariosPublicos() {
  const caja = document.getElementById('lista-comentarios');
  if (!caja || comentariosCargando) return;
  comentariosCargando = true;
  caja.innerHTML = '<p class="estado-ranking">Cargando comentarios…</p>';
  try {
    const filas = await comentariosPublicos();
    if (!caja.isConnected) return;
    caja.innerHTML = filas.length ? filas.map((f) => `
      <article class="comentario-publico">
        <div class="comentario-cabecera"><strong>${esc(f.apodo)}</strong><time datetime="${esc(f.creado)}">${new Date(f.creado).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
        <p>${esc(f.comentario)}</p>
      </article>`).join('') : '<p class="estado-ranking">Todavía no hay comentarios. ¡Podés ser el primero!</p>';
  } catch {
    if (caja.isConnected) caja.innerHTML = '<p class="estado-ranking">No se pudieron cargar los comentarios. Probá de nuevo más tarde.</p>';
  } finally {
    comentariosCargando = false;
  }
}

async function publicarComentario(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const apodoEl = document.getElementById('comentario-apodo');
  const textoEl = document.getElementById('comentario-texto');
  const estadoEl = document.getElementById('comentario-estado');
  const boton = document.getElementById('comentario-enviar');
  const apodo = limpiarApodo(apodoEl.value);
  const comentario = textoEl.value.trim().slice(0, 500);
  if (!apodo || !comentario) { estadoEl.textContent = 'Completá el apodo y el comentario.'; return; }
  boton.disabled = true;
  estadoEl.textContent = 'Publicando…';
  try {
    await guardarComentarioPublico({ apodo, comentario });
    textoEl.value = '';
    estadoEl.textContent = '¡Comentario publicado!';
    await cargarComentariosPublicos();
  } catch {
    estadoEl.textContent = 'No se pudo publicar. Es posible que falte activar la tabla de comentarios en Supabase.';
  } finally {
    boton.disabled = false;
  }
}

function abrirReporteGeneral() {
  const dlg = document.createElement('dialog');
  dlg.className = 'reporte';
  dlg.setAttribute('aria-labelledby', 'reporte-general-titulo');
  dlg.innerHTML = `
    <h2 id="reporte-general-titulo">Reporte privado</h2>
    <p class="participacion-ayuda">Este mensaje solo vos, como responsable de Parcialito, podrás revisarlo. No aparecerá en los comentarios públicos.</p>
    <form id="form-reporte-general" class="form-participacion">
      <label class="campo"><span>Motivo</span><select id="reporte-general-motivo"><option value="error">Error en la página o una pregunta</option><option value="sugerencia">Sugerencia de mejora</option><option value="tecnico">Problema técnico</option><option value="otro">Otro</option></select></label>
      <label class="campo"><span>Apodo (opcional)</span><input id="reporte-general-apodo" maxlength="20" placeholder="Tu apodo"></label>
      <label class="campo"><span>Detalle</span><textarea id="reporte-general-texto" rows="4" maxlength="1000" required placeholder="Contame qué pasó o qué cambiarías"></textarea></label>
      <p class="participacion-estado" id="reporte-general-estado" role="status" aria-live="polite"></p>
      <div class="reporte-botones"><button class="btn secundario" id="reporte-general-cancelar" type="button">Cancelar</button><button class="btn primario" id="reporte-general-enviar" type="submit">Enviar en privado</button></div>
    </form>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.querySelector('#reporte-general-cancelar').addEventListener('click', () => dlg.close());
  dlg.querySelector('#form-reporte-general').addEventListener('submit', async (e) => {
    e.preventDefault();
    const boton = dlg.querySelector('#reporte-general-enviar');
    const estadoEl = dlg.querySelector('#reporte-general-estado');
    boton.disabled = true;
    estadoEl.textContent = 'Enviando…';
    try {
      await enviarReporteGeneral({
        motivo: dlg.querySelector('#reporte-general-motivo').value,
        apodo: limpiarApodo(dlg.querySelector('#reporte-general-apodo').value) || null,
        comentario: dlg.querySelector('#reporte-general-texto').value.trim().slice(0, 1000),
        pagina: location.pathname.slice(0, 200)
      });
      estadoEl.textContent = 'Reporte enviado de forma privada. ¡Gracias!';
      boton.textContent = 'Enviado';
      setTimeout(() => { if (dlg.open) dlg.close(); }, 1100);
    } catch {
      estadoEl.textContent = 'No se pudo enviar. Es posible que falte activar la tabla de reportes en Supabase.';
      boton.disabled = false;
    }
  });
  dlg.showModal();
}

// ---------- Pantalla: materia (elegir temas) ----------

// Actividades disponibles en una materia (sin repetir) según el campo "actividad" de sus temas
// "actividad" puede ser un texto o una lista de textos. Devuelve una entrada por (actividad, tema).
function actividadesDe(m) {
  const lista = [];
  for (const t of m.temas) {
    const claves = [].concat(t.actividad || []);
    for (const clave of claves) if (ACTIVIDADES[clave] && clave !== 'cuadro') lista.push({ clave, titulo: ACTIVIDADES[clave].titulo, icono: ACTIVIDADES[clave].icono || '🧩', tema: t });
  }
  // El laboratorio es una actividad autónoma: aparece una sola vez en las materias de Biología.
  if (/biolog/i.test((m.id || '') + ' ' + (m.nombre || ''))) {
    lista.push({ clave: 'operones', titulo: ACTIVIDADES.operones.titulo, icono: ACTIVIDADES.operones.icono, tema: null });
    lista.push({ clave: 'comunicacion', titulo: ACTIVIDADES.comunicacion.titulo, icono: ACTIVIDADES.comunicacion.icono, tema: null });
    lista.push({ clave: 'proteina-g', titulo: ACTIVIDADES['proteina-g'].titulo, icono: ACTIVIDADES['proteina-g'].icono, tema: null });
    if (m.id === 'biologia-celular2') {
      lista.push({ clave: 'atlas-cromosomas', titulo: TITULO_ATLAS_CROMOSOMAS, icono: '🧬', tema: null });
    }
    const temaCuadro = m.temas.find(t => [].concat(t.actividad || []).includes('cuadro'));
    if (temaCuadro) lista.push({ clave: 'comparadores', titulo: TITULO_COMPARADORES, icono: '⚖️', tema: temaCuadro });
  }
  return lista;
}

// Temas que tienen crucigrama ("actividad": [..., "crucigrama"]): salen como una fila propia debajo del tema
const tieneCrucigrama = (t) => [].concat(t.actividad || []).includes('crucigrama');

// Mejor resultado guardado de los crucigramas de un tema (el más estrellas y, a igual estrellas, el más rápido)
function mejorCrucigrama(t) {
  let mejor = null;
  for (const [k, g] of Object.entries(estado.crucigramas || {})) {
    if ((k === t.id || k.startsWith(`${t.id}#`)) && g?.mejor) {
      if (!mejor || g.mejor.estrellas > mejor.estrellas || (g.mejor.estrellas === mejor.estrellas && g.mejor.seg < mejor.seg)) mejor = g.mejor;
    }
  }
  return mejor;
}

function vistaSelectorJuegos(m, indiceMateria, actividades) {
  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver-selector">← ${esc(m.nombre)}</button>
      <div class="titulo-materia"><span class="emoji" aria-hidden="true">🎮</span><h1>Juegos interactivos</h1></div>
      <p class="bajada">Elegí una actividad para explorar el tema de forma visual e interactiva.</p>
      <div class="temas selector-juegos">
        ${actividades.map((a, n) => {
          const detalle = a.tema ? a.tema.nombre : (a.titulo.includes(':') ? a.titulo.slice(a.titulo.indexOf(':') + 1).trim() : 'Actividad interactiva');
          return `<button class="tema-cruci" data-juego="${n}">
            <span class="ic" aria-hidden="true">${esc(a.icono || '🧩')}</span>
            <span class="cuerpo"><span class="nombre">${esc(a.titulo)}</span><span class="detalle">${esc(detalle)}</span></span>
            <b aria-hidden="true">▶</b>
          </button>`;
        }).join('')}
      </div>
    </main>`;
  document.getElementById('btn-volver-selector').addEventListener('click', () => { Sonido.clic(); vistaMateria(indiceMateria); });
  app.querySelectorAll('[data-juego]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const a = actividades[Number(b.dataset.juego)];
    ACTIVIDADES[a.clave].abrir({ app, volver: () => vistaSelectorJuegos(m, indiceMateria, actividades), tema: a.tema, materia: m });
  }));
  window.scrollTo(0, 0);
}

function vistaSelectorCrucigramas(m, indiceMateria) {
  const temas = m.temas.filter(tieneCrucigrama);
  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver-selector">← ${esc(m.nombre)}</button>
      <div class="titulo-materia"><span class="emoji" aria-hidden="true">🔤</span><h1>Crucigramas</h1></div>
      <p class="bajada">Elegí el tema del crucigrama que querés resolver.</p>
      <div class="temas selector-crucigramas">
        ${temas.map((t, n) => {
          const rec = mejorCrucigrama(t);
          return `<button class="tema-cruci" data-crucigrama="${n}">
            <span class="ic" aria-hidden="true">🔤</span>
            <span class="cuerpo"><span class="nombre">${esc(t.nombre)}</span><span class="detalle">Completá el tablero con las pistas</span></span>
            ${rec ? `<span class="mejor">${'★'.repeat(rec.estrellas)}</span>` : '<b aria-hidden="true">▶</b>'}
          </button>`;
        }).join('')}
      </div>
    </main>`;
  document.getElementById('btn-volver-selector').addEventListener('click', () => { Sonido.clic(); vistaMateria(indiceMateria); });
  app.querySelectorAll('[data-crucigrama]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    abrirCrucigrama({ app, volver: () => vistaSelectorCrucigramas(m, indiceMateria), tema: temas[Number(b.dataset.crucigrama)], materia: m });
  }));
  window.scrollTo(0, 0);
}

function vistaMateria(i) {
  const m = indice.materias[i];
  const color = colorMateria(m, i);
  const opcionesCantidad = [[10, '10'], [20, '20'], [0, 'Todas']];
  const temasEnSubsecciones = new Set((m.subsecciones || []).flatMap((s) => (s.grupos || []).flatMap((g) => g.temaIds || [])));

  const filas = m.temas.map((t, n) => {
    if (temasEnSubsecciones.has(t.id)) return '';
    const mejor = estado.mejores[t.id];
    const nPreg = t.preguntas || 0;
    const nTarj = t.tarjetas || 0;
    const dominioTema = resumenDominioTema(t);

    let textoDetalle = '';
    if (nPreg > 0 && nTarj > 0) {
      textoDetalle = `${plural(nPreg, 'pregunta', 'preguntas')} · ${plural(nTarj, 'tarjeta', 'tarjetas')}`;
    } else if (nTarj > 0) {
      textoDetalle = plural(nTarj, 'tarjeta', 'tarjetas');
    } else {
      textoDetalle = plural(nPreg, 'pregunta', 'preguntas');
    }

    if (dominioTema.dominadas) {
      textoDetalle += ` · ${dominioTema.dominadas} dominadas`;
    }

    // Un tema que solo tiene crucigrama (sin preguntas ni tarjetas) no se muestra como tema: solo su fila de crucigrama
    const soloCruci = tieneCrucigrama(t) && nPreg === 0 && nTarj === 0;
    if (soloCruci) return '';

    const barraDominio = nPreg > 0 ? `
      <span class="tema-progreso" role="progressbar" aria-label="Dominio de ${esc(t.nombre)}" aria-valuemin="0" aria-valuemax="${dominioTema.total}" aria-valuenow="${dominioTema.dominadas}">
        <span class="tema-progreso-relleno" style="width:${dominioTema.porcentaje}%"></span>
      </span>
      <span class="tema-progreso-detalle">${dominioTema.dominadas}/${dominioTema.total} dominadas</span>` : '';

    return `
      <div class="tema-item">
        <label class="tema" style="--c:${color}">
          <input type="checkbox" data-n="${n}" checked>
          <span class="cuerpo">
            <span class="nombre">${esc(t.nombre)} ${dominioTema.completo ? '<span class="coronita" role="img" aria-label="Tema completamente dominado" title="Tema completamente dominado">👑</span>' : ''}</span><br>
            <span class="detalle">${textoDetalle}</span>
            ${barraDominio}
          </span>
          ${mejor ? `<span class="mejor ${mejor.precision >= 80 ? 'alto' : ''}">Mejor ${mejor.precision}%</span>` : ''}
        </label>
        ${nPreg > 0 ? `<div class="tema-practicas">
          ${dominioTema.pendientes > 0 ? `<button type="button" class="tema-practica-link" data-practicar-pendientes="${n}">Practicar no dominadas <span>${dominioTema.pendientes}</span></button>` : '<span class="tema-practica-completo">Todas dominadas</span>'}
          <button type="button" class="tema-practica-link" data-practicar-todas="${n}">Practicar todas <span>${nPreg}</span></button>
        </div>` : ''}
      </div>`;
  }).join('');

  const actividades = actividadesDe(m);
  const subseccionesMarkup = (m.subsecciones || []).map((seccion, indiceSeccion) => {
    const ids = (seccion.grupos || []).flatMap((g) => g.temaIds || []);
    const total = m.temas.filter((t) => ids.includes(t.id)).reduce((suma, t) => suma + (t.preguntas || 0), 0);
    return `<button type="button" class="banner-repaso" data-abrir-subseccion="${indiceSeccion}"><span>${esc(seccion.emoji || '⚗️')} ${esc(seccion.nombre)}<small>${esc(seccion.descripcion || '')} · ${plural(total, 'pregunta multiple choice', 'preguntas multiple choice')}</small></span><b>↗</b></button>`;
  }).join('');

  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver">← Materias</button>
      <div class="titulo-materia">
        <span class="emoji" aria-hidden="true">${esc(m.emoji || '📚')}</span>
        <h1>${esc(m.nombre)}</h1>
      </div>
      ${m.primerParcial ? `<button class="banner-repaso ipc-p1-entry" id="btn-ipc-p1"><span>📘 Primer parcial de IPC<small>${m.primerParcial.preguntas} preguntas · banco completo</small></span><b>▶</b></button>` : ''}
      ${m.segundoParcial ? `<button class="banner-repaso ipc-p2-entry" id="btn-ipc-p2"><span>📜 Segundo parcial de IPC<small>${m.segundoParcial.preguntas} preguntas · ${m.segundoParcial.tarjetas} tarjetas · modelo de 9 puntos</small></span><b>▶</b></button>` : ''}
      ${m.id === 'ipc-2' ? '<button class="banner-repaso" id="btn-ipc-deduccion"><span>🧩 Deducción natural<small>16 ejercicios con variantes · MP, MT, SH, SD, DN, Simp. y Conj.</small></span><b>▶</b></button>' : ''}
      ${m.id === 'ipc-2' ? '<button class="banner-repaso" id="btn-ipc-formalizacion"><span>🔣 Formalización<small>' + BANCO_FORMALIZACION + ' ejercicios · enunciados, argumentos y estructura de fórmulas</small></span><b>▶</b></button>' : ''}
      ${actividades.length ? `<button class="banner-repaso" id="btn-grupo-juegos"><span>🎮 Juegos interactivos<small>${plural(actividades.length, 'juego disponible', 'juegos disponibles')} · elegí cuál abrir</small></span><b>▶</b></button>` : ''}
      ${m.temas.some(tieneCrucigrama) ? `<button class="banner-repaso" id="btn-grupo-crucigramas"><span>🔤 Crucigramas<small>${plural(m.temas.filter(tieneCrucigrama).length, 'crucigrama disponible', 'crucigramas disponibles')} · elegí un tema</small></span><b>▶</b></button>` : ''}
      ${subseccionesMarkup}
      <div class="temas-barra">
        <span>Temas</span>
        <button class="btn enlace" id="btn-todos"></button>
      </div>
      <div class="temas">${filas}</div>
      <details class="banco-materia">
        <summary class="banco-materia-cabecera">
          <span class="banco-materia-textos">
            <strong id="banco-materia-titulo">Banco de preguntas</strong>
            <small>Ver todas las preguntas de cada tema, con sus opciones y respuestas correctas.</small>
          </span>
          <span class="banco-materia-flecha" aria-hidden="true">▾</span>
        </summary>
        <div class="banco-materia-temas" id="banco-materia-temas">
          ${m.temas.map((t,n)=>(!temasEnSubsecciones.has(t.id) && t.preguntas>0) ? `<button type="button" class="banco-materia-tema" data-banco-tema="${n}"><span>${esc(t.nombre)}</span><small>${t.preguntas} preguntas</small></button>` : '').join('')}
        </div>
      </details>
    </main>
    <div class="pie-fijo">
      <div class="interior">
        <div class="segmentos" role="radiogroup" aria-label="Cantidad de preguntas">
          ${opcionesCantidad.map(([v, txt]) => `
            <label><input type="radio" name="cantidad" value="${v}" ${estado.cantidad === v ? 'checked' : ''}><span>${txt}</span></label>`).join('')}
        </div>
        <div class="grupo-botones">
          <button class="btn primario" id="btn-empezar"></button>
        </div>
      </div>
    </div>`;

  const checks = [...app.querySelectorAll('.tema input')];
  const btnEmpezar = document.getElementById('btn-empezar');
  const btnTodos = document.getElementById('btn-todos');

  const seleccionados = () => checks.filter((c) => c.checked).map((c) => m.temas[Number(c.dataset.n)]);
  const cantidadElegida = () => Number(app.querySelector('input[name="cantidad"]:checked')?.value ?? 10);

  function actualizar() {
    const sel = seleccionados();
    const totalPreg = sel.reduce((s, t) => s + (t.preguntas || 0), 0);
    const totalTarj = sel.reduce((s, t) => s + (t.tarjetas || 0), 0);
    const c = cantidadElegida();
    const jugar = c === 0 ? totalPreg : Math.min(c, totalPreg);

    if (sel.length === 0) {
      btnEmpezar.disabled = true;
      btnEmpezar.textContent = 'Elegí un tema';
    } else if (totalPreg === 0 && totalTarj > 0) {
      btnEmpezar.disabled = false;
      btnEmpezar.textContent = `🃏 Ver tarjetas (${totalTarj})`;
    } else {
      btnEmpezar.disabled = totalPreg === 0;
      btnEmpezar.textContent = `Empezar (${jugar})`;
    }

    btnTodos.textContent = sel.length === checks.length ? 'Quitar todos' : 'Elegir todos';
  }

  app.querySelectorAll('[data-practicar-todas]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    lanzarPracticaTema(m, m.temas[Number(b.dataset.practicarTodas)], i, false);
  }));
  app.querySelectorAll('[data-practicar-pendientes]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    lanzarPracticaTema(m, m.temas[Number(b.dataset.practicarPendientes)], i, true);
  }));

  // El banco de cada tema va abajo de todo: cada botón abre el listado completo del tema (js/banco-temas.js).
  app.querySelectorAll('[data-banco-tema]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const tema = m.temas[Number(b.dataset.bancoTema)];
    if (window.ParcialitoBanco?.abrir) window.ParcialitoBanco.abrir(tema, m);
    else avisar('El banco de preguntas todavía no cargó. Probá de nuevo en un segundo.');
  }));
  checks.forEach((c) => c.addEventListener('change', () => { Sonido.clic(); actualizar(); }));
  app.querySelectorAll('input[name="cantidad"]').forEach((r) =>
    r.addEventListener('change', () => { estado.cantidad = cantidadElegida(); guardar(); Sonido.clic(); actualizar(); }));
  btnTodos.addEventListener('click', () => {
    const marcar = seleccionados().length !== checks.length;
    checks.forEach((c) => (c.checked = marcar));
    Sonido.clic();
    actualizar();
  });
  document.getElementById('btn-volver').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });
  app.querySelectorAll('[data-abrir-subseccion]').forEach((boton) => boton.addEventListener('click', () => {
    Sonido.clic();
    const seccion = m.subsecciones?.[Number(boton.dataset.abrirSubseccion)];
    if (!seccion) return;
    abrirComposicionQuimica({
      app, materia: m, subseccion: seccion,
      volver: () => vistaMateria(i),
      iniciar: (temas, cantidad, volver) => lanzarTemas(m, temas, cantidad, volver),
      practicar: (tema, pendientes, volver) => lanzarPracticaTema(m, tema, i, pendientes, volver),
      resumenDominioTema,
      abrirBanco: (tema) => {
        if (window.ParcialitoBanco?.abrir) window.ParcialitoBanco.abrir(tema, m);
        else avisar('El banco de preguntas todavía no cargó. Probá de nuevo en un segundo.');
      },
      cantidadActual: estado.cantidad,
      guardarCantidad: (cantidad) => { estado.cantidad = cantidad; guardar(); }
    });
  }));
  document.getElementById('btn-ipc-p1')?.addEventListener('click', () => { Sonido.clic(); lanzarIPCPrimerParcial(m, i, () => vistaMateria(i)); });
  document.getElementById('btn-ipc-p2')?.addEventListener('click', () => {
    Sonido.clic();
    vistaIPCSegundoParcial(m, i);
  });
  document.getElementById('btn-ipc-deduccion')?.addEventListener('click', () => {
    Sonido.clic();
    abrirDeduccionNatural({ app, volver: () => vistaMateria(i), materia: m });
  });
  document.getElementById('btn-ipc-formalizacion')?.addEventListener('click', () => {
    Sonido.clic();
    abrirFormalizacion({ app, volver: () => vistaMateria(i), materia: m });
  });
  document.getElementById('btn-grupo-juegos')?.addEventListener('click', () => {
    Sonido.clic();
    vistaSelectorJuegos(m, i, actividades);
  });
  document.getElementById('btn-grupo-crucigramas')?.addEventListener('click', () => {
    Sonido.clic();
    vistaSelectorCrucigramas(m, i);
  });

  btnEmpezar.addEventListener('click', () => {
    Sonido.clic();
    const sel = seleccionados();
    const totalPreg = sel.reduce((s, t) => s + (t.preguntas || 0), 0);
    const totalTarj = sel.reduce((s, t) => s + (t.tarjetas || 0), 0);

    if (totalPreg === 0 && totalTarj > 0) {
      lanzarTarjetasTemas(m, sel);
    } else {
      lanzarTemas(m, sel, cantidadElegida());
    }
  });

  actualizar();
  window.scrollTo(0, 0);
}

// ---------- IPC: modelo de parcial por puntos ----------
const IPC_MODELO_PARCIAL = [
  { id:'p1', numero:1, autorClave:'hacking', autorEtiqueta:'Hacking', titulo:'Ciencias humanas y clasificaciones', consigna:'Tesis de Hacking sobre cómo las clasificaciones de las ciencias humanas interactúan con las personas clasificadas.', subtemas:['Clases humanas e indiferentes','Nominalismo dinámico y making up people','Ontología histórica y tipos humanos','Ontología histórica','Representar e intervenir / realismo de entidades'] },
  { id:'p2', numero:2, autorClave:'hacking', autorEtiqueta:'Hacking', titulo:'Nicho ecológico', consigna:'Reconocer qué significa “nicho ecológico” dentro del análisis de Hacking.', subtemas:['Nicho ecológico y cuatro vectores'] },
  { id:'p3', numero:3, autorClave:'popper', autorEtiqueta:'Popper', titulo:'Psicologismo y enunciados básicos', consigna:'Identificar por qué Popper rechaza fundamentar los enunciados básicos en estados psicológicos o percepciones privadas.', subtemas:['Base empírica y trilema de Fries','Enunciados básicos y convención','Síntesis de Popper'] },
  { id:'p4', numero:4, autorClave:'popper', autorEtiqueta:'Popper', titulo:'Cuándo una teoría está falsada', consigna:'Distinguir falsabilidad, falsación efectiva, corroboración y verificación.', subtemas:['Estructura lógica de la falsación','Falsación, corroboración y verificación','Demarcación y falsabilidad'] },
  { id:'p5', numero:5, autorClave:'foucault', autorEtiqueta:'Foucault', titulo:'Ciencias humanas y modernidad política', consigna:'Relacionar la emergencia de las ciencias humanas con las formas modernas de organización política.', subtemas:['Ciencias humanas y modernidad política','Síntesis Foucault','Técnicas disciplinarias','Panoptismo y visibilidad'] },
  { id:'p6', numero:6, autorClave:'foucault', autorEtiqueta:'Foucault', titulo:'Concepción relacional del poder', consigna:'Reconocer el poder como una relación productiva y capilar, no como una cosa que alguien posee.', subtemas:['Concepción relacional, microfísica y saber-poder','Concepción relacional y productiva del poder','Microfísica del poder y saber-poder','Genealogía y transformación del castigo'] },
  { id:'p7', numero:7, autorClave:'kuhn', autorEtiqueta:'Kuhn', titulo:'Revolución científica y cambio de paradigma', consigna:'Consigna de desarrollo convertida a opción múltiple: explicar por qué una revolución no equivale a reemplazar un paradigma falso o refutado por otro definitivamente verdadero.', subtemas:['Revolución científica','Pérdida kuhniana','Paradigma y matriz disciplinar','Valores y elección de paradigmas','Síntesis de Kuhn','Paradigma, matriz disciplinar y ciencia normal','Valores, elección y carga teórica','Carga teórica y Gestalt'] },
  { id:'p8', numero:8, autorClave:'hacking', autorEtiqueta:'Hacking', titulo:'Clase interactiva', consigna:'Definir una clase interactiva y distinguirla de una clasificación indiferente.', subtemas:['Clases humanas e indiferentes','Efecto de bucle','Nominalismo dinámico y making up people'] },
  { id:'p9', numero:9, autorClave:'kuhn', autorEtiqueta:'Kuhn', titulo:'Situación problemática: anomalía, enigma o crisis', consigna:'Caso de referencia: una señal de radio no encaja con las leyes astrofísicas aceptadas; se revisan varias veces la calibración y el software, pero la anomalía persiste. Identificar y justificar el concepto kuhniano.', subtemas:['Identificación de conceptos: situaciones tipo parcial','Justificación de situaciones: variantes del ejercicio 9','Anomalía, enigma y crisis','Inconmensurabilidad','Ciencia normal y enigmas'] }
];

function autorIPCPorClave(m, clave) {
  return m.segundoParcial.autores.find((a) => a.clave === clave);
}

async function cargarPreguntasIPCPunto(m, punto) {
  const autor = autorIPCPorClave(m, punto.autorClave);
  if (!autor) return [];
  const pool = await cargarPreguntasIPC(m, [autor]);
  const subtemas = new Set(punto.subtemas);
  return pool.filter((q) => subtemas.has(q.subtema));
}

async function lanzarIPCPuntoModelo(m, materiaIndex, punto) {
  vistaCargando('Preparando el punto ' + punto.numero + ' del modelo…');
  try {
    const pool = mezclar(await cargarPreguntasIPCPunto(m, punto));
    if (!pool.length) throw new Error('Todavía no hay variantes disponibles para este punto.');
    empezarJuego(pool, {
      titulo: 'IPC · Modelo · Punto ' + punto.numero,
      temaId: 'ipc-modelo-' + punto.id,
      categoria: 'ipc-segundo-parcial',
      ranking: true,
      materiaNombre: m.nombre,
      temaNombre: 'Punto ' + punto.numero + ' · ' + punto.titulo,
      repetir: () => lanzarIPCPuntoModelo(m, materiaIndex, punto),
      volver: () => vistaIPCSegundoParcial(m, materiaIndex),
    });
  } catch (e) {
    vistaError(e);
  }
}

// Todas las variantes de todos los puntos, en orden de punto (1 → 9).
// Si una pregunta sirve para más de un punto, se cuenta una sola vez (en el primero).
async function cargarTodasPreguntasIPCModelo(m) {
  const porPunto = await Promise.all(IPC_MODELO_PARCIAL.map((p) => cargarPreguntasIPCPunto(m, p)));
  const usados = new Set();
  const pool = [];
  IPC_MODELO_PARCIAL.forEach((punto, i) => {
    const propias = porPunto[i].filter((q) => !usados.has(q.id));
    propias.forEach((q) => usados.add(q.id));
    pool.push(...mezclar(propias).map((q) => ({ ...q, tema: 'Punto ' + punto.numero + ' · ' + punto.titulo })));
  });
  return pool;
}

async function lanzarIPCModeloTodas(m, materiaIndex) {
  vistaCargando('Preparando todas las preguntas del modelo…');
  try {
    const pool = await cargarTodasPreguntasIPCModelo(m);
    if (!pool.length) throw new Error('Todavía no hay preguntas disponibles para el modelo.');
    empezarJuego(pool, {
      titulo: 'IPC · Modelo de parcial',
      temaId: 'ipc-modelo-todas',
      categoria: 'ipc-segundo-parcial',
      ranking: true,
      materiaNombre: m.nombre,
      temaNombre: 'Todas las preguntas del modelo',
      repetir: () => lanzarIPCModeloTodas(m, materiaIndex),
      volver: () => vistaIPCSegundoParcial(m, materiaIndex),
    });
  } catch (e) {
    vistaError(e);
  }
}

// ---------- IPC: Primer Parcial ----------

async function lanzarIPCPrimerParcial(m, materiaIndex, volver = () => vistaMateria(materiaIndex)) {
  vistaCargando('Preparando el Primer Parcial de IPC…');
  try {
    const config = m.primerParcial;
    if (!config?.archivo) throw new Error('No se encontró el banco del Primer Parcial de IPC.');
    const tema = {
      id: 'ipc-2/primer-parcial',
      nombre: 'Primer Parcial',
      archivo: config.archivo,
      preguntas: config.preguntas
    };
    const pool = mezclar(await cargarTema(tema, m));
    if (!pool.length) throw new Error('El banco del Primer Parcial de IPC está vacío.');
    if (Number.isInteger(config.preguntas) && pool.length !== config.preguntas) {
      throw new Error(`El banco declara ${config.preguntas} preguntas, pero se cargaron ${pool.length}.`);
    }
    empezarJuego(pool, {
      titulo: 'IPC · Primer Parcial',
      temaId: tema.id,
      categoria: 'ipc-primer-parcial',
      ranking: true,
      materiaNombre: m.nombre,
      temaNombre: 'Primer Parcial',
      repetir: () => lanzarIPCPrimerParcial(m, materiaIndex, volver),
      volver,
    });
  } catch (e) {
    vistaError(e);
  }
}

// ---------- IPC: Segundo Parcial por autor ----------

function vistaIPCSegundoParcial(m, materiaIndex, volver = () => vistaMateria(materiaIndex)) {
  const config = m.segundoParcial;
  if (!config?.autores?.length) {
    vistaMateria(materiaIndex);
    avisar('No se encontró la configuración del Segundo Parcial de IPC.');
    return;
  }
  let autorActivo = 'todos';
  const autores = config.autores;
  const listaAutores = () => autorActivo === 'todos'
    ? autores
    : autores.filter((a) => a.clave === autorActivo);
  const cantidadActiva = () => listaAutores().reduce((s, a) => s + (a.preguntas || 0), 0);
  const modeloMarkup = '<section class="ipc-modelo-panel">' +
    '<div class="ipc-modelo-intro"><div><span class="ipc-modelo-kicker">PRÁCTICA GUIADA</span><h2>Modelo de parcial</h2></div>' +
    '<p>Los puntos del examen de referencia, separados por consigna. Practicá cada punto con todas sus variantes o recorré todas las preguntas del modelo, ordenadas por punto.</p></div>' +
    '<button class="btn primario ipc-modelo-completo" id="btn-ipc-modelo-completo">Practicar todas las preguntas del modelo →</button>' +
    '<div class="ipc-modelo-puntos">' + IPC_MODELO_PARCIAL.map((p) =>
      '<article class="ipc-modelo-punto"><div class="ipc-modelo-punto-top"><span class="ipc-modelo-num">' + String(p.numero).padStart(2, '0') + '</span><span class="ipc-modelo-autor">' + esc(p.autorEtiqueta) + '</span></div>' +
      '<h3>' + esc(p.titulo) + '</h3><p>' + esc(p.consigna) + '</p>' +
      '<div class="ipc-modelo-punto-foot"><span data-ipc-modelo-count="' + p.id + '">Cargando variantes…</span><button class="btn enlace" type="button" data-ipc-modelo-punto="' + p.id + '">Practicar este punto →</button></div></article>'
    ).join('') + '</div></section>';
  const guiaMarkup = '<section class="ipc-guia-panel"><span class="ipc-modelo-kicker">GUÍA DE ESTUDIO</span>' +
    '<h2>Ejercicio 9: anomalía, enigma, crisis y paradigma</h2>' +
    '<p>Cómo distinguir cada concepto de Kuhn y cómo justificarlo cuando el parcial te da un texto.</p>' +
    '<button class="btn secundario" id="btn-ipc-guia-kuhn" type="button">Abrir la guía de Kuhn →</button></section>';


  app.innerHTML = `
    <main class="pantalla ipc-p2-wrap">
      <button class="btn enlace" id="btn-ipc-p2-volver">← IPC</button>
      <div class="titulo-materia">
        <span class="emoji" aria-hidden="true">📜</span>
        <h1>Segundo Parcial</h1>
      </div>
      <p class="bajada">Banco de estudio por autor y un bloque integrador. Cada pregunta incluye explicación, análisis de distractores y expansión de estudio.</p>
      ${modeloMarkup}
      ${guiaMarkup}
      <section class="ipc-p2-resumen">
        <strong>${config.preguntas}</strong>
        <span>preguntas de opción múltiple</span>
        <small>5 bloques · ${config.tarjetas} tarjetas SM-2 · banco imprimible</small>
      </section>
      <section class="ipc-p2-selector">
        <h2>Elegí el autor o el bloque</h2>
        <div class="ipc-p2-chips" id="ipc-p2-chips">
          <button class="ipc-p2-chip activa" type="button" data-autor="todos" aria-pressed="true">Todos <small>${config.preguntas}</small></button>
          ${autores.map((a) => `<button class="ipc-p2-chip" type="button" data-autor="${esc(a.clave)}" aria-pressed="false">${esc(a.etiqueta)} <small>${a.preguntas}</small></button>`).join('')}
        </div>
        <p class="ipc-p2-seleccion" id="ipc-p2-seleccion">Todos los bloques · ${config.preguntas} preguntas</p>
        <div class="ipc-p2-acciones">
          <button class="btn primario" id="btn-ipc-p2-practicar">Practicar los 5 bloques →</button>
          <button class="btn secundario" id="btn-ipc-p2-banco">Consultar banco completo</button>
          <button class="btn secundario" id="btn-ipc-p2-tarjetas">Repasar tarjetas SM-2</button>
        </div>
      </section>
      <section class="ipc-p2-autores" aria-label="Bloques por autor">
        ${autores.map((a) => `
          <article class="ipc-p2-autor">
            <div class="ipc-p2-autor-cabecera">
              <h3>${esc(a.autor)}</h3>
              <span>${a.preguntas} preguntas · ${a.tarjetas} tarjetas</span>
            </div>
            <p>${esc(a.clave === 'hacking' ? 'Clases humanas · efecto de bucle · nicho ecológico · ontología histórica · representar e intervenir' :
              a.clave === 'popper' ? 'Falsabilidad · corroboración · base empírica · enunciados básicos · modus tollens' :
              a.clave === 'foucault' ? 'Poder-saber · microfísica · Panóptico · disciplina · genealogía del castigo' :
              a.clave === 'kuhn' ? 'Matriz disciplinar · ciencia normal · anomalías · revoluciones · inconmensurabilidad · Kuhn-loss' :
              'Kuhn · Foucault · Bourdieu · visibilidad · habitus y campo')}</p>
            <div class="ipc-p2-autor-acciones">
              <button class="btn enlace" type="button" data-practicar-autor="${esc(a.clave)}">Practicar este bloque →</button>
              <button class="btn enlace" type="button" data-ver-autor="${esc(a.clave)}">Ver preguntas</button>
              <button class="btn enlace" type="button" data-tarjetas-autor="${esc(a.clave)}">Tarjetas SM-2 →</button>
            </div>
          </article>`).join('')}
      </section>
    </main>`;

  document.getElementById('btn-ipc-modelo-completo').addEventListener('click', () => {
    Sonido.clic();
    lanzarIPCModeloTodas(m, materiaIndex);
  });
  document.getElementById('btn-ipc-guia-kuhn').addEventListener('click', () => {
    Sonido.clic();
    abrirGuiaKuhn({
      app,
      volver: () => vistaIPCSegundoParcial(m, materiaIndex, volver),
      practicar: () => lanzarIPCPuntoModelo(m, materiaIndex, IPC_MODELO_PARCIAL.find((p) => p.id === 'p9')),
    });
  });
  app.querySelectorAll('[data-ipc-modelo-punto]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const punto = IPC_MODELO_PARCIAL.find((p) => p.id === b.dataset.ipcModeloPunto);
    if (punto) lanzarIPCPuntoModelo(m, materiaIndex, punto);
  }));
  IPC_MODELO_PARCIAL.forEach(async (p) => {
    try {
      const preguntas = await cargarPreguntasIPCPunto(m, p);
      const el = app.querySelector('[data-ipc-modelo-count="' + p.id + '"]');
      if (el) el.textContent = preguntas.length + (preguntas.length === 1 ? ' pregunta' : ' preguntas');
    } catch (e) {
      console.warn('[Modelo IPC]', e);
    }
  });
  cargarTodasPreguntasIPCModelo(m).then((todas) => {
    const btn = document.getElementById('btn-ipc-modelo-completo');
    if (btn && todas.length) btn.textContent = 'Practicar todas las preguntas del modelo (' + todas.length + ') →';
  }).catch((e) => console.warn('[Modelo IPC]', e));

  document.getElementById('btn-ipc-p2-volver').addEventListener('click', () => {
    Sonido.clic();
    volver();
  });
  const botonPracticar = document.getElementById('btn-ipc-p2-practicar');
  const botonBanco = document.getElementById('btn-ipc-p2-banco');

  function actualizarSeleccion() {
    const lista = listaAutores();
    const total = cantidadActiva();
    app.querySelectorAll('[data-autor]').forEach((b) => {
      const activo = b.dataset.autor === autorActivo;
      b.classList.toggle('activa', activo);
      b.setAttribute('aria-pressed', String(activo));
    });
    document.getElementById('ipc-p2-seleccion').textContent = autorActivo === 'todos'
      ? `Todos los bloques · ${total} preguntas`
      : `${lista[0].autor} · ${total} preguntas`;
    botonPracticar.textContent = autorActivo === 'todos'
      ? `Practicar los 5 bloques (${total}) →`
      : `Practicar ${lista[0].etiqueta} (${total}) →`;
  }

  app.querySelectorAll('[data-autor]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    autorActivo = b.dataset.autor;
    actualizarSeleccion();
  }));
  botonPracticar.addEventListener('click', () => {
    Sonido.clic();
    lanzarIPCSegundoParcial(m, materiaIndex, listaAutores());
  });
  botonBanco.addEventListener('click', () => {
    Sonido.clic();
    vistaBancoIPC(m, materiaIndex, listaAutores());
  });
  document.getElementById('btn-ipc-p2-tarjetas').addEventListener('click', () => {
    Sonido.clic();
    lanzarTarjetasIPCSegundoParcial(m, materiaIndex, listaAutores());
  });
  app.querySelectorAll('[data-practicar-autor]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const autor = autores.find((a) => a.clave === b.dataset.practicarAutor);
    if (autor) lanzarIPCSegundoParcial(m, materiaIndex, [autor]);
  }));
  app.querySelectorAll('[data-ver-autor]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const autor = autores.find((a) => a.clave === b.dataset.verAutor);
    if (autor) vistaBancoIPC(m, materiaIndex, [autor]);
  }));
  app.querySelectorAll('[data-tarjetas-autor]').forEach((b) => b.addEventListener('click', () => {
    Sonido.clic();
    const autor = autores.find((a) => a.clave === b.dataset.tarjetasAutor);
    if (autor) lanzarTarjetasIPCSegundoParcial(m, materiaIndex, [autor]);
  }));
  actualizarSeleccion();
  window.scrollTo(0, 0);
}

async function cargarPreguntasIPC(m, autores) {
  const pool = [];
  for (const autor of autores) {
    const tema = {
      id: autor.id,
      nombre: autor.etiqueta || autor.autor,
      archivo: autor.archivo,
      preguntas: autor.preguntas || 0,
    };
    pool.push(...await cargarTema(tema, m));
  }
  return pool;
}

async function lanzarTarjetasIPCSegundoParcial(m, materiaIndex, autores) {
  const temas = autores.map((autor) => ({
    id: autor.id,
    nombre: autor.etiqueta || autor.autor,
    archivo: autor.archivo,
    preguntas: autor.preguntas || 0,
    tarjetas: autor.tarjetas || 0,
  }));
  await lanzarTarjetasTemas(m, temas, () => vistaIPCSegundoParcial(m, materiaIndex));
}

async function lanzarIPCSegundoParcial(m, materiaIndex, autores) {
  vistaCargando('Preparando el Segundo Parcial de IPC…');
  try {
    const pool = mezclar(await cargarPreguntasIPC(m, autores));
    if (!pool.length) throw new Error('No se encontraron preguntas en los bloques elegidos.');
    const nombre = autores.length === 1 ? autores[0].autor : 'Segundo Parcial';
    empezarJuego(pool, {
      titulo: `IPC · ${nombre}`,
      temaId: autores.length === 1 ? autores[0].id : null,
      categoria: 'ipc-segundo-parcial',
      ranking: true,
      materiaNombre: m.nombre,
      temaNombre: nombre,
      repetir: () => lanzarIPCSegundoParcial(m, materiaIndex, autores),
      volver: () => vistaIPCSegundoParcial(m, materiaIndex),
    });
  } catch (e) {
    vistaError(e);
  }
}

async function vistaBancoIPC(m, materiaIndex, autoresIniciales = m.segundoParcial.autores) {
  vistaCargando('Cargando el banco de IPC…');
  try {
    const pool = await cargarPreguntasIPC(m, autoresIniciales);
    const autoresDisponibles = autoresIniciales;
    const subtemas = [...new Set(pool.map((q) => q.subtema).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    let autorFiltro = '';
    let subtemaFiltro = '';
    let busqueda = '';
    let pagina = 0;
    let porPagina = 20;

    app.innerHTML = `
      <main class="pantalla ipc-p2-bank-print">
        <div class="ipc-p2-bank-head ipc-no-print">
          <button class="btn enlace" id="btn-ipc-banco-volver">← Segundo Parcial</button>
          <div class="ipc-p2-bank-actions">
            <button class="btn secundario" id="btn-ipc-banco-print">Imprimir / guardar PDF</button>
            <button class="btn primario" id="btn-ipc-banco-practicar">Practicar búsqueda →</button>
          </div>
        </div>
        <div class="titulo-materia">
          <span class="emoji" aria-hidden="true">📚</span>
          <h1>Banco de preguntas · IPC</h1>
        </div>
        <p class="bajada ipc-no-print">Consultá la justificación de cada respuesta correcta. La impresión incluye todos los resultados del filtro seleccionado.</p>
        <section class="ipc-p2-bank-filtros ipc-no-print">
          <label><span>Buscar enunciado, opción o explicación</span><input id="ipc-buscar" type="search" placeholder="Ej.: efecto de bucle, enunciado básico, Panóptico…" autocomplete="off"></label>
          <label><span>Autor</span><select id="ipc-filtro-autor">
            <option value="">Todos los autores incluidos</option>
            ${autoresDisponibles.map((a) => `<option value="${esc(a.clave)}">${esc(a.etiqueta)}</option>`).join('')}
          </select></label>
          <label><span>Subtema</span><select id="ipc-filtro-subtema">
            <option value="">Todos los subtemas</option>
            ${subtemas.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
          </select></label>
        </section>
        <div class="ipc-p2-bank-count" id="ipc-banco-estado" aria-live="polite"></div>
        <section class="ipc-p2-bank-lista" id="ipc-banco-lista"></section>
        <nav class="ipc-p2-bank-pages ipc-no-print" id="ipc-banco-paginacion" aria-label="Páginas del banco"></nav>
        <footer class="ipc-p2-bank-footer">
          Parcialito · IPC · Segundo Parcial · ${pool.length} preguntas cargadas
        </footer>
      </main>`;

    document.getElementById('btn-ipc-banco-volver').addEventListener('click', () => {
      Sonido.clic();
      vistaIPCSegundoParcial(m, materiaIndex);
    });
    const input = document.getElementById('ipc-buscar');
    const selectAutor = document.getElementById('ipc-filtro-autor');
    const selectSubtema = document.getElementById('ipc-filtro-subtema');

    const filtradas = () => pool.filter((q) => {
      if (autorFiltro && q.autor !== (autoresDisponibles.find((a) => a.clave === autorFiltro)?.autor || '')) return false;
      if (subtemaFiltro && q.subtema !== subtemaFiltro) return false;
      if (!busqueda) return true;
      const exp = (q.expansionEstudio || []).flatMap((x) => [x.pregunta, x.respuesta]);
      const texto = [q.texto, q.autor, q.subtema, ...q.opciones, q.explicacion, ...exp].join(' ').toLocaleLowerCase('es');
      return texto.includes(busqueda);
    });

    function pintarBanco() {
      const todos = filtradas();
      const totalPaginas = Math.max(1, Math.ceil(todos.length / porPagina));
      pagina = Math.min(pagina, totalPaginas - 1);
      const inicio = pagina * porPagina;
      const visibles = todos.slice(inicio, inicio + porPagina);
      document.getElementById('ipc-banco-estado').textContent = todos.length
        ? `Mostrando ${inicio + 1}–${inicio + visibles.length} de ${todos.length} preguntas`
        : 'No hay preguntas que coincidan con los filtros.';
      document.getElementById('ipc-banco-lista').innerHTML = visibles.map((q, n) => {
        const expansiones = q.expansionEstudio || [];
        return `
          <article class="ipc-p2-banco-pregunta">
            <div class="ipc-p2-banco-meta">
              <span>Pregunta ${inicio + n + 1}</span>
              <span>${esc(q.autor || 'IPC')} · ${esc(q.subtema || q.tema)}</span>
            </div>
            <h2>${esc(q.texto)}</h2>
            <ol class="ipc-p2-banco-opciones">
              ${q.opciones.map((op, k) => `<li class="${k === q.correcta ? 'correcta' : ''}"><b>${LETRAS[k]}.</b><span>${esc(op)}</span>${k === q.correcta ? '<strong>Correcta</strong>' : ''}</li>`).join('')}
            </ol>
            <section class="ipc-p2-justificacion">
              <h3>Justificación de la respuesta correcta</h3>
              <p>${esc(q.explicacion || 'Sin justificación cargada.')}</p>
            </section>
            ${expansiones.length ? `<section class="ipc-p2-expansion">
              <h3>Expansión de estudio</h3>
              ${expansiones.map((x) => `<div><h4>${esc(x.pregunta)}</h4><p>${esc(x.respuesta)}</p></div>`).join('')}
            </section>` : ''}
          </article>`;
      }).join('');
      document.getElementById('ipc-banco-paginacion').innerHTML = `
        <button class="btn secundario" id="ipc-pagina-anterior" ${pagina === 0 ? 'disabled' : ''}>← Anterior</button>
        <span>Página ${pagina + 1} de ${totalPaginas}</span>
        <button class="btn secundario" id="ipc-pagina-siguiente" ${pagina >= totalPaginas - 1 ? 'disabled' : ''}>Siguiente →</button>`;
      document.getElementById('ipc-pagina-anterior').addEventListener('click', () => { pagina--; pintarBanco(); window.scrollTo(0, 0); });
      document.getElementById('ipc-pagina-siguiente').addEventListener('click', () => { pagina++; pintarBanco(); window.scrollTo(0, 0); });
      document.getElementById('btn-ipc-banco-practicar').disabled = todos.length === 0;
      document.getElementById('btn-ipc-banco-practicar').textContent = `Practicar estas ${todos.length} preguntas →`;
    }

    input.addEventListener('input', () => { busqueda = input.value.trim().toLocaleLowerCase('es'); pagina = 0; pintarBanco(); });
    selectAutor.addEventListener('change', () => { autorFiltro = selectAutor.value; pagina = 0; pintarBanco(); });
    selectSubtema.addEventListener('change', () => { subtemaFiltro = selectSubtema.value; pagina = 0; pintarBanco(); });
    document.getElementById('btn-ipc-banco-practicar').addEventListener('click', () => {
      const poolFiltrado = filtradas();
      if (!poolFiltrado.length) return;
      Sonido.clic();
      const keys = autoresDisponibles.filter((a) => poolFiltrado.some((q) => q.temaId === a.id));
      empezarJuego(mezclar(poolFiltrado), {
        titulo: 'IPC · Segundo Parcial',
        temaId: keys.length === 1 ? keys[0].id : null,
        categoria: 'ipc-segundo-parcial',
        ranking: true,
        materiaNombre: m.nombre,
        temaNombre: keys.length === 1 ? keys[0].autor : 'Banco filtrado',
        repetir: () => vistaBancoIPC(m, materiaIndex, keys.length ? keys : autoresDisponibles),
        volver: () => vistaBancoIPC(m, materiaIndex, autoresDisponibles),
      });
    });
    document.getElementById('btn-ipc-banco-print').addEventListener('click', () => {
      Sonido.clic();
      porPagina = Math.max(1, filtradas().length);
      pagina = 0;
      pintarBanco();
      window.print();
      porPagina = 20;
      pintarBanco();
    });

    pintarBanco();
    window.scrollTo(0, 0);
  } catch (e) {
    vistaError(e);
  }
}

// ---------- Armado de partidas ----------

async function lanzarPracticaTema(materia, tema, indiceMateria, soloNoDominadas = false, volver = () => vistaMateria(indiceMateria)) {
  vistaCargando(soloNoDominadas ? 'Preparando tus preguntas pendientes…' : 'Preparando el tema…');
  try {
    const preguntas = await cargarTema(tema, materia);
    const pool = soloNoDominadas
      ? preguntas.filter((q) => !estadoPreguntaMC(q)?.dominada)
      : preguntas;

    if (!pool.length) {
      volver();
      avisar(soloNoDominadas ? '¡Ya dominaste todas las preguntas de este tema!' : 'Este tema no tiene preguntas disponibles');
      return;
    }

    const iniciar = () => lanzarPracticaTema(materia, tema, indiceMateria, soloNoDominadas, volver);
    empezarJuego(mezclar(pool), {
      titulo: materia.nombre,
      temaId: tema.id,
      ranking: true,
      materiaNombre: materia.nombre,
      temaNombre: tema.nombre,
      repetir: iniciar,
      volver,
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarTemas(materia, temas, cantidad, volver = () => vistaInicio()) {
  vistaCargando('Preparando preguntas…');
  try {
    let pool = [];
    for (const t of temas) pool.push(...(await cargarTema(t, materia)));
    pool = mezclar(pool);
    if (cantidad > 0) pool = pool.slice(0, cantidad);
    empezarJuego(pool, {
      titulo: materia.nombre,
      temaId: temas.length === 1 ? temas[0].id : null,
      ranking: true,
      materiaNombre: materia.nombre,
      temaNombre: temas.length === 1 ? temas[0].nombre : 'Varios temas',
      repetir: () => lanzarTemas(materia, temas, cantidad, volver),
      volver,
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarMegaclase() {
  vistaCargando('Preparando las preguntas de la megaclase…');
  try {
    const r = await fetch('data/megaclase-marucbc-2026.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('No se pudo leer el repaso de Maru (' + r.status + ')');
    const json = await r.json();
    const materia = { nombre: json.materia || 'Biología CBC' };
    const tema = {
      id: MEGACLASE_TEMA_ID,
      nombre: json.tema || 'Megaclase de repaso · Segundo parcial 2026',
      archivo: 'data/megaclase-marucbc-2026.json',
    };
    const pool = normalizar(json, tema, materia);
    const ordenadas = [
      ...pool.filter((pregunta) => !estadoPreguntaMC(pregunta)?.dominada),
      ...pool.filter((pregunta) => estadoPreguntaMC(pregunta)?.dominada),
    ];
    empezarJuego(ordenadas, {
      titulo: tema.nombre,
      temaId: tema.id,
      ranking: false,
      estilo: 'parcial-limpio',
      materiaNombre: materia.nombre,
      temaNombre: tema.nombre,
      repetir: lanzarMegaclase,
      volver: vistaInicio,
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarErrores() {
  vistaCargando('Buscando tus errores…');
  try {
    let pool = [];
    for (const m of indice.materias) {
      for (const t of m.temas) pool.push(...(await cargarTema(t, m)));
    }
    pool = mezclar(pool.filter((q) => estado.errores[q.id]));
    if (!pool.length) {
      estado.errores = {};
      guardar();
      vistaInicio();
      avisar('No quedan errores por repasar');
      return;
    }
    empezarJuego(pool, {
      titulo: 'Repaso de errores',
      temaId: null,
      repetir: () => lanzarErrores(),
      volver: () => vistaInicio(),
    });
  } catch (e) {
    vistaError(e);
  }
}

async function lanzarDificiles() {
  vistaCargando('Buscando las preguntas más difíciles…');
  try {
    let filas;
    try {
      filas = await preguntasDificiles(MIN_DATOS, 60);
    } catch {
      vistaInicio();
      avisar('No se pudo leer la estadística');
      return;
    }
    const todas = await cargarTodas();
    const dificiles = filas.map((f) => todas.get(f.pregunta_id)).filter(Boolean);
    if (dificiles.length < 5) {
      vistaInicio();
      avisar('Todavía no hay datos suficientes');
      return;
    }
    const cuantas = estado.cantidad === 0 ? 20 : Math.max(estado.cantidad, 10);
    empezarJuego(mezclar(dificiles.slice(0, cuantas)), {
      titulo: 'Las más difíciles',
      temaId: null,
      repetir: () => lanzarDificiles(),
      volver: () => vistaInicio(),
    });
  } catch (e) {
    vistaError(e);
  }
}

function vistaError(e) {
  console.error(e);
  app.innerHTML = `
    <main class="pantalla">
      <div class="vacio">
        <strong>No se pudieron cargar las preguntas</strong>
        ${esc(e.message || e)}<br><br>
        Si abriste <code>index.html</code> con doble clic, el navegador bloquea la lectura de archivos.
        Levantá un servidor local con <code>python -m http.server</code> y entrá a
        <code>http://localhost:8000</code>.
      </div>
      <p style="margin-top:1rem"><button class="btn secundario" id="btn-reintentar">Volver al inicio</button></p>
    </main>`;
  document.getElementById('btn-reintentar').addEventListener('click', iniciar);
}

// ---------- Pantalla: juego ----------

function empezarJuego(pool, meta) {
  if (!pool.length) {
    vistaInicio();
    avisar('No hay preguntas para jugar');
    return;
  }
  registrarEventoActividad('juego_inicio', { materia: meta.materiaNombre || meta.titulo, tema: meta.temaNombre, modo: meta.ranking ? 'ronda' : 'repaso', total_preguntas: pool.length });
  cargarDificultad(pool.map((q) => q.id));
  juego = {
    meta,
    preguntas: pool.map((q) => ({ ...q, orden: mezclar([0, 1, 2, 3]) })),
    i: 0,
    puntos: 0,
    racha: 0,
    mejorRacha: 0,
    aciertos: 0,
    falladas: [],
    intentos: [],
    respondida: false,
    idSesion: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  };

  app.innerHTML = `
    <main class="pantalla ${meta.estilo === 'parcial-limpio' ? 'pantalla-segundo-limpia' : ''}">
      <div class="hud">
        <button class="icono" id="btn-salir" aria-label="Salir de la partida">✕</button>
        <div class="progreso" role="progressbar" aria-label="Progreso" aria-valuemin="0" aria-valuemax="${pool.length}" aria-valuenow="0"><div class="barra" id="barra"></div></div>
        <div class="puntos"><b id="puntos-n">0</b> pts</div>
        <div class="racha" id="racha" aria-label="Racha"><span class="llama" aria-hidden="true">🔥</span><span id="racha-n">0</span></div>
      </div>
      <div id="zona"></div>
      <div class="mascota-paseo" aria-hidden="true">${MASCOTA_HTML}</div>
    </main>`;

  document.getElementById('btn-salir').addEventListener('click', () => {
    if (window.confirm('¿Salir de la partida? Se pierde el progreso de esta ronda.')) {
      Sonido.clic();
      const volver = juego.meta.volver;
      registrarEventoActividad('juego_abandono', { materia: juego.meta.materiaNombre || juego.meta.titulo, tema: juego.meta.temaNombre, modo: juego.meta.ranking ? 'ronda' : 'repaso', total_preguntas: juego.preguntas.length, datos: { respondidas: juego.intentos.length } });
      enviarIntentos(juego);
      juego = null;
      volver();
    }
  });

  mostrarPregunta();
  window.scrollTo(0, 0);
}

function actualizarRacha(subio) {
  const caja = document.getElementById('racha');
  document.getElementById('racha-n').textContent = juego.racha;
  caja.classList.toggle('caliente', juego.racha >= 3);
  if (subio) {
    caja.classList.remove('sube');
    void caja.offsetWidth;
    caja.classList.add('sube');
  }
}


/* Perrito de Parcialito: SVG en línea y dividido en partes (cola, patas, cabeza, ojos, medalla)
   para animarlas por separado desde el CSS. */
const MASCOTA_HTML = `
  <div class="mascota-camina">
    <div class="mascota-sombra"></div>
    <div class="mascota-cuerpo">
      <svg class="perro" viewBox="0 0 180 126" focusable="false" aria-hidden="true">
        <defs>
          <linearGradient id="mp-pelo" x2="0" y2="1"><stop stop-color="#fffdf7"/><stop offset="1" stop-color="#e9dfd3"/></linearGradient>
          <linearGradient id="mp-azul" x2="0" y2="1"><stop stop-color="#4169bd"/><stop offset="1" stop-color="#18366f"/></linearGradient>
        </defs>
        <g class="p-cola">
          <path d="M39 66 C20 58 18 35 30 24 C41 15 53 27 48 39 C44 48 51 53 58 54" fill="none" stroke="#8d7d86" stroke-width="13" stroke-linecap="round"/>
          <path d="M39 64 C23 56 22 36 32 27 C40 20 48 29 44 39 C41 47 49 51 56 53" fill="none" stroke="url(#mp-pelo)" stroke-width="9" stroke-linecap="round"/>
        </g>
        <path d="M39 61 C47 46 77 43 107 52 C129 59 136 78 123 96 L48 98 C34 88 31 74 39 61Z" fill="url(#mp-pelo)" stroke="#8c7b85" stroke-width="2.5"/>
        <g class="p-pata p-pata-a"><path d="M48 83 L45 108 Q44 116 53 116 L63 116 Q68 113 64 107 L67 88" fill="url(#mp-pelo)" stroke="#8c7b85" stroke-width="2.2"/></g>
        <g class="p-pata p-pata-b"><path d="M103 85 L108 108 Q110 116 120 115 L128 112 Q131 108 124 103 L120 80" fill="url(#mp-pelo)" stroke="#8c7b85" stroke-width="2.2"/></g>
        <g class="p-pata p-pata-c"><path d="M75 84 L76 108 Q76 116 86 116 L95 114 Q98 110 91 104 L91 82" fill="#f7f0e7" stroke="#8c7b85" stroke-width="2.2"/></g>
        <g class="p-cabeza">
          <path d="M105 29 C91 23 87 41 94 57 C99 68 113 65 118 52Z" fill="#d9c9c1" stroke="#8c7b85" stroke-width="2"/>
          <path d="M108 31 C99 31 98 43 105 54 C111 58 117 49 116 41Z" fill="#f0d9d7"/>
          <path d="M105 31 C108 10 133 7 150 21 C168 35 166 65 151 79 C137 93 109 82 101 63 C94 48 96 37 105 31Z" fill="url(#mp-pelo)" stroke="#8c7b85" stroke-width="2.5"/>
          <path class="p-oreja" d="M143 20 C153 10 166 20 166 34 C165 45 157 49 150 42" fill="#f3e8df" stroke="#8c7b85" stroke-width="2"/>
          <g class="p-ojos">
            <ellipse cx="128" cy="49" rx="5" ry="7" fill="#211b2d"/><ellipse cx="153" cy="48" rx="5" ry="7" fill="#211b2d"/>
            <circle cx="129.5" cy="46.5" r="1.7" fill="#fff"/><circle cx="154.5" cy="45.5" r="1.7" fill="#fff"/>
          </g>
          <ellipse cx="144" cy="65" rx="19" ry="13" fill="#fffaf2"/>
          <path d="M139 61 Q145 54 151 61 Q149 67 144 67 Q140 66 139 61Z" fill="#292333"/>
          <ellipse class="p-lengua" cx="140" cy="77" rx="4.5" ry="5.5" fill="#f08a96"/>
          <path d="M144 68 Q143 76 136 74" fill="none" stroke="#8c5963" stroke-width="2" stroke-linecap="round"/>
          <path d="M122 17 Q111 7 113 20 Q114 28 125 24 L128 20 Q140 31 145 21 Q147 9 132 16 L128 19Z" fill="#e63946" stroke="#9e1e32" stroke-width="1.8"/>
          <circle cx="128" cy="20" r="4" fill="#f7b2a7" stroke="#9e1e32" stroke-width="1"/>
        </g>
        <path d="M103 73 Q124 91 151 77 L155 85 Q127 101 100 82Z" fill="url(#mp-azul)" stroke="#18366f" stroke-width="2"/>
        <g class="p-medalla">
          <path d="M130 91 L130 99" stroke="#d8a92e" stroke-width="3"/>
          <circle cx="130" cy="105" r="10" fill="#f5c84b" stroke="#8b5c19" stroke-width="2"/>
          <text x="130" y="109" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="900" fill="#32234d">T</text>
        </g>
        <g transform="translate(152 4)"><path class="p-corazon p-c1" d="M0 4 C-8 -2 -4 -9 0 -4 C4 -9 8 -2 0 4Z" fill="#ff5d7a"/></g>
        <g transform="translate(126 0)"><path class="p-corazon p-c2" d="M0 4 C-8 -2 -4 -9 0 -4 C4 -9 8 -2 0 4Z" fill="#ff8fa3"/></g>
        <g transform="translate(166 14)"><path class="p-corazon p-c3" d="M0 4 C-8 -2 -4 -9 0 -4 C4 -9 8 -2 0 4Z" fill="#ff5d7a"/></g>
        <g transform="translate(162 34)"><path class="p-gota" d="M0 -6 C4 0 5 4 0 6 C-5 4 -4 0 0 -6Z" fill="#7fc4ff" stroke="#3b8fd6" stroke-width="1"/></g>
      </svg>
    </div>
  </div>`;

/* El perrito se frena y reacciona: salta y mueve la cola si acertás, agacha la cabeza si fallás.
   En los hitos de racha hace una voltereta. Se reinicia solo al dibujar la pregunta siguiente. */
function reaccionMascota(acerto, hito) {
  const m = document.querySelector('.mascota-paseo');
  if (!m) return;
  m.dataset.estado = acerto ? 'acierto' : 'error';
  if (hito) m.dataset.hito = '1';
}


function mostrarPregunta() {
  const j = juego;
  const q = j.preguntas[j.i];
  registrarEventoActividad('pregunta', { materia: j.meta.materiaNombre || j.meta.titulo, tema: q.tema || j.meta.temaNombre, modo: j.meta.ranking ? 'ronda' : 'repaso', pregunta_id: q.id, pregunta: q.texto, numero_pregunta: j.i + 1, total_preguntas: j.preguntas.length });
  j.respondida = false;

  const zona = document.getElementById('zona');
  const mascota = document.querySelector('.mascota-paseo');
  const pantalla = zona?.closest('.pantalla');
  // Mantener viva la misma instancia del perrito mientras se reconstruye el contenido de cada pregunta.
  if (mascota && pantalla && mascota.parentElement !== pantalla) pantalla.appendChild(mascota);
  // La reacción de la respuesta anterior termina aquí; el paseo principal no se reinicia.
  mascota?.removeAttribute('data-estado');
  mascota?.removeAttribute('data-hito');

  document.getElementById('barra').style.width = `${(j.i / j.preguntas.length) * 100}%`;

  const estadoMC = estadoPreguntaMC(q);
  const claseEstadoMC = estadoMC ? (estadoMC.dominada ? 'pregunta-dominada' : 'pregunta-practica') : '';
  zona.innerHTML = `
    <p class="contador">Pregunta ${j.i + 1} de ${j.preguntas.length}</p>
    <div class="tarjeta-pregunta ${claseEstadoMC}" id="tarjeta">
      ${htmlEstadoPreguntaMC(q)}
      <p class="tema-etq">${esc(q.tema)}</p>
      <h2 class="pregunta">${esc(q.texto)}</h2>
      ${q.imagen ? `
        <figure class="q-figura">
          <a href="${esc(q.imagen)}" target="_blank" rel="noopener" aria-label="Abrir la imagen en tamaño completo">
            <img src="${esc(q.imagen)}" alt="${esc(q.imagenAlt)}" loading="eager" decoding="async">
          </a>
        </figure>` : ''}
      ${rankingActivo() && j.meta.estilo !== 'parcial-limpio' ? `
        <div class="pie-tarjeta">
          <button class="reportar" id="btn-reportar" type="button" ${estado.reportadas?.[q.id] ? 'disabled' : ''}>
            ${estado.reportadas?.[q.id] ? '✓ Reportada' : '⚑ Reportar pregunta'}
          </button>
        </div>` : ''}
    </div>
    <div class="opciones" id="opciones" role="group" aria-label="Opciones de respuesta">
      ${q.orden.map((oi, pos) => `
        <button class="opcion" data-pos="${pos}">
          <span class="letra" aria-hidden="true">${LETRAS[pos]}</span>
          <span>${esc(q.opciones[oi])}</span>
        </button>`).join('')}
    </div>
    <div class="feedback" id="feedback" aria-live="polite"></div>
    <div class="acciones"><button class="btn primario" id="btn-sig" hidden></button></div>
    ${rankingActivo() && j.meta.estilo === 'parcial-limpio' ? `
      <div class="pie-tarjeta pie-tarjeta-abajo">
        <button class="reportar" id="btn-reportar" type="button" ${estado.reportadas?.[q.id] ? 'disabled' : ''}>
          ${estado.reportadas?.[q.id] ? '✓ Reportada' : '⚑ Reportar pregunta'}
        </button>
      </div>` : ''}
    ${j.meta.estilo === 'parcial-limpio' ? '' : '<p class="ayuda-teclas">Teclado: 1 a 4 (o A a D) para responder, Enter para seguir.</p>'}`;

  // Volvemos a colocar el mismo nodo debajo de las opciones: sus animaciones CSS siguen en curso.
  const feedbackActual = document.getElementById('feedback');
  if (mascota && feedbackActual) zona.insertBefore(mascota, feedbackActual);

  document.querySelectorAll('.opcion').forEach((b) =>
    b.addEventListener('click', () => responder(Number(b.dataset.pos))));
  document.getElementById('btn-sig').addEventListener('click', siguiente);
  document.getElementById('btn-reportar')?.addEventListener('click', (e) => abrirReporte(q, e.currentTarget));
  document.querySelector('.q-figura img')?.addEventListener('error', (e) => {
    e.currentTarget.closest('.q-figura').innerHTML = '<p class="q-figura-error">No se pudo cargar la imagen.</p>';
  });
}


function detalleDidacticoHTML(q) {
  const esSegundoParcialIPC = q.temaId === SEGUNDO_PARCIAL_TEMA_ID;
  const refs = esSegundoParcialIPC ? [] : Object.entries(q.refutacionIncorrectas || {});
  const expansion = q.expansionEstudio || [];
  if (!refs.length && !expansion.length) return '';
  return `
    <details class="detalle-didactico">
      <summary>${refs.length ? 'Analizar distractores y ampliar estudio' : 'Ampliar estudio'}</summary>
      ${refs.length ? `<section><h4>Por qué son incorrectas las otras opciones</h4><ul>${refs.map(([letra, texto]) => `<li><b>${esc(letra)}.</b> ${esc(texto)}</li>`).join('')}</ul></section>` : ''}
      ${expansion.length ? `<section><h4>Expansión de estudio</h4>${expansion.map((x) => `<div class="detalle-expansion"><strong>${esc(x.pregunta)}</strong><p>${esc(x.respuesta)}</p></div>`).join('')}</section>` : ''}
    </details>`;
}

function responder(pos) {
  const j = juego;
  if (!j || j.respondida) return;
  j.respondida = true;

  const q = j.preguntas[j.i];
  const modoLimpio = j.meta.estilo === 'parcial-limpio';
  const acerto = q.orden[pos] === q.correcta;
  registrarEventoActividad('respuesta', { materia: j.meta.materiaNombre || j.meta.titulo, tema: q.tema || j.meta.temaNombre, modo: j.meta.ranking ? 'ronda' : 'repaso', pregunta_id: q.id, pregunta: q.texto, seleccion: q.opciones[q.orden[pos]], respuesta_correcta: q.opciones[q.correcta], acierto: acerto, numero_pregunta: j.i + 1, total_preguntas: j.preguntas.length });
  registrarDominioMC(q, acerto, j.idSesion);
  const feedback = document.getElementById('feedback');

  j.intentos.push({
    pregunta_id: q.id,
    tema_id: q.temaId,
    pregunta: q.texto.slice(0, 160),
    acierto: acerto,
    modo: j.meta.ranking ? 'ronda' : 'repaso',
  });

  // Segundo parcial: recordamos qué preguntas ya respondiste para mandarlas al final en la próxima partida.
  if (j.meta.temaId === SEGUNDO_PARCIAL_TEMA_ID) {
    (estado.vistasSP ||= {})[q.id] = acerto ? 2 : 1;
  }

  document.getElementById('opciones').classList.add('bloqueadas');
  document.querySelectorAll('.opcion').forEach((b, p) => {
    if (q.orden[p] === q.correcta) b.classList.add('ok');
    else if (p === pos) b.classList.add('mal');
    else b.classList.add('apagada');
  });

  let veredicto;
  if (acerto) {
    j.aciertos++;
    delete estado.errores[q.id];
    if (modoLimpio) {
      veredicto = '<p class="veredicto ok">¡Correcto!</p>';
    } else {
      j.racha++;
      j.mejorRacha = Math.max(j.mejorRacha, j.racha);
      const ganado = 100 + Math.min(j.racha - 1, 10) * 10;
      j.puntos += ganado;
      Sonido.acierto(j.racha);
      actualizarRacha(true);

      if (HITOS.includes(j.racha)) {
        setTimeout(() => {
          Sonido.hito();
          avisar(`¡Racha de ${j.racha}!`);
          lanzarConfeti(j.racha >= 10 ? 140 : 70);
        }, 250);
      }
      veredicto = `<p class="veredicto ok">¡Correcto! +${ganado}</p>`;
    }
  } else {
    if (!modoLimpio) {
      const perdida = j.racha;
      j.racha = 0;
      Sonido.error(perdida >= 3);
      actualizarRacha(false);
      document.getElementById('tarjeta').classList.add('tiembla');
      veredicto = `<p class="veredicto mal">Incorrecto${perdida >= 3 ? `: se corta la racha de ${perdida}` : ''}</p>`;
    } else {
      veredicto = '<p class="veredicto mal">Repasemos esta respuesta.</p>';
    }
    j.falladas.push(q);
    estado.errores[q.id] = 1;
  }
  reaccionMascota(acerto, acerto && !modoLimpio && HITOS.includes(j.racha));
  actualizarEstadoVisualMC(q);
  guardar();

  feedback.innerHTML = veredicto
    + (q.explicacion ? `<p class="explicacion">${esc(q.explicacion)}</p>` : '')
    + detalleDidacticoHTML(q)
    + (modoLimpio ? '' : textoDificultad(q.id));

  const ultima = j.i === j.preguntas.length - 1;
  document.getElementById('barra').style.width = `${((j.i + 1) / j.preguntas.length) * 100}%`;
  document.querySelector('.progreso').setAttribute('aria-valuenow', String(j.i + 1));
  const btn = document.getElementById('btn-sig');
  btn.textContent = ultima ? 'Ver resultado' : 'Siguiente';
  btn.hidden = false;
  btn.focus({ preventScroll: true });
  btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  document.getElementById('puntos-n').textContent = j.puntos;
}

function siguiente() {
  const j = juego;
  if (!j || !j.respondida) return;
  j.respondida = false;
  Sonido.clic();
  j.i++;
  if (j.i >= j.preguntas.length) vistaResultado();
  else mostrarPregunta();
}

// ---------- Dificultad real y reportes ----------

function enviarIntentos(j) {
  if (!j || !j.intentos.length) return;
  const filas = j.intentos.map(f => ({ ...f, actividad_session_id: idSesionActividad(), dispositivo_id: idDispositivo(), apodo: estado.apodo || null, materia: String(j.meta.materiaNombre || j.meta.titulo || '').slice(0,80), tema: String(j.meta.temaNombre || '').slice(0,80) }));
  j.intentos = [];
  if (rankingActivo()) registrarIntentos(filas).catch(() => {});
}

const MOTIVOS_REPORTE = [
  ['respuesta_incorrecta', 'La respuesta marcada como correcta está mal'],
  ['enunciado', 'El enunciado es confuso o tiene errores'],
  ['opciones', 'Las opciones están mal armadas'],
  ['imagen', 'La imagen no se ve o no corresponde'],
  ['otro', 'Otro motivo'],
];

function abrirReporte(q, boton) {
  const motivos = MOTIVOS_REPORTE.filter(([clave]) => clave !== 'imagen' || q.imagen);
  const dlg = document.createElement('dialog');
  dlg.className = 'reporte';
  dlg.setAttribute('aria-labelledby', 'reporte-titulo');
  dlg.innerHTML = `
    <h2 id="reporte-titulo">Reportar pregunta</h2>
    <p class="reporte-texto">${esc(q.texto)}</p>
    <label class="campo">
      <span>¿Qué está mal?</span>
      <select id="reporte-motivo">
        ${motivos.map(([clave, txt]) => `<option value="${clave}">${esc(txt)}</option>`).join('')}
      </select>
    </label>
    <label class="campo">
      <span>Comentario (opcional)</span>
      <textarea id="reporte-comentario" rows="3" maxlength="300" placeholder="Contanos qué viste mal"></textarea>
    </label>
    <p class="reporte-estado" id="reporte-estado" role="status"></p>
    <div class="reporte-botones">
      <button class="btn secundario" id="reporte-cancelar" type="button">Cancelar</button>
      <button class="btn primario" id="reporte-enviar" type="button">Enviar</button>
    </div>`;
  document.body.appendChild(dlg);

  const estadoEl = dlg.querySelector('#reporte-estado');
  const btnEnviar = dlg.querySelector('#reporte-enviar');
  dlg.querySelector('#reporte-cancelar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => dlg.remove());

  btnEnviar.addEventListener('click', async () => {
    btnEnviar.disabled = true;
    estadoEl.textContent = 'Enviando…';
    try {
      await enviarReporte({
        pregunta_id: q.id,
        pregunta_hash: q.id,
        tema_id: q.temaId,
        archivo_json: q.archivoJson || null,
        pregunta_numero: q.numeroPregunta || null,
        pregunta: q.texto.slice(0, 300),
        correcta: q.opciones[q.correcta].slice(0, 200),
        motivo: dlg.querySelector('#reporte-motivo').value,
        comentario: dlg.querySelector('#reporte-comentario').value.trim().slice(0, 300) || null,
        apodo: estado.apodo || null,
      });
      (estado.reportadas ||= {})[q.id] = 1;
      guardar();
      if (boton?.isConnected) { boton.disabled = true; boton.textContent = '✓ Reportada'; }
      dlg.close();
      avisar('¡Gracias por avisar!');
    } catch {
      btnEnviar.disabled = false;
      estadoEl.textContent = 'No se pudo enviar. Probá de nuevo.';
    }
  });

  dlg.showModal();
}

// ---------- Pantalla: resultado ----------

function filasProgreso(preguntas) {
  const ids = new Set(preguntas.map((q) => q.temaId));
  const filas = [];
  const vistos = new Set();
  for (const m of indice.materias) {
    const temas = [...(m.temas || []), ...(m.segundoParcial?.autores || [])];
    for (const t of temas) {
      if (!ids.has(t.id) || vistos.has(t.id)) continue;
      vistos.add(t.id);
      filas.push({
        apodo: estado.apodo, materia: m.nombre, tema_id: t.id, tema: t.nombre,
        dominadas: dominadasDe(t), total: t.preguntas,
        mejor_precision: estado.mejores[t.id]?.precision || 0,
      });
    }
  }
  if (ids.has(MEGACLASE_TEMA_ID) && !vistos.has(MEGACLASE_TEMA_ID)) {
    filas.push({
      apodo: estado.apodo, materia: 'Biología 2', tema_id: MEGACLASE_TEMA_ID,
      tema: 'Megaclase de repaso · Segundo parcial 2026 · Maru',
      dominadas: Math.min(dominadasDe({ id: MEGACLASE_TEMA_ID }), MEGACLASE_TOTAL),
      total: MEGACLASE_TOTAL, mejor_precision: estado.mejores[MEGACLASE_TEMA_ID]?.precision || 0,
    });
  }
  return filas;
}

function vistaResultado() {
  const j = juego;
  const total = j.preguntas.length;
  const precision = Math.round((j.aciertos / total) * 100);

  if (j.meta.temaId) {
    const prev = estado.mejores[j.meta.temaId] || { precision: 0, puntos: 0, racha: 0 };
    estado.mejores[j.meta.temaId] = {
      precision: Math.max(prev.precision, precision),
      puntos: Math.max(prev.puntos, j.puntos),
      racha: Math.max(prev.racha, j.mejorRacha),
    };
  }
  guardar();

  let emoji = '💪', titulo = 'A seguir practicando', sub = 'Repasá las falladas y probá de nuevo.';
  if (precision >= 90) { emoji = '🏆'; titulo = '¡Excelente!'; sub = 'Dominás este material.'; }
  else if (precision >= 70) { emoji = '🎉'; titulo = '¡Muy bien!'; sub = 'Un repaso más y lo tenés.'; }
  else if (precision >= 50) { emoji = '👍'; titulo = 'Vas por buen camino'; sub = 'Mirá las explicaciones de las falladas.'; }

  const falladas = j.falladas.map((q) => `
    <details>
      <summary>${esc(q.texto)}</summary>
      <div class="detalle">
        <p><strong>Respuesta:</strong> ${esc(q.opciones[q.correcta])}</p>
        ${q.explicacion ? `<p>${esc(q.explicacion)}</p>` : ''}
      </div>
    </details>`).join('');

  app.innerHTML = `
    <main class="pantalla resultado ${j.meta.estilo === 'parcial-limpio' ? 'pantalla-segundo-limpia' : ''}">
      <div class="grande" aria-hidden="true">${emoji}</div>
      <h1>${titulo}</h1>
      <p class="sub">${sub}</p>
      <div class="cifras">
        <div class="cifra"><b>${j.puntos}</b><span>Puntos</span></div>
        <div class="cifra"><b>${precision}%</b><span>${j.aciertos} de ${total}</span></div>
        <div class="cifra"><b>${j.mejorRacha}</b><span>Mejor racha</span></div>
      </div>
      <p class="estado-ranking" id="estado-ranking" role="status"></p>
      <div class="botones">
        <button class="btn primario" id="btn-otra">Jugar de nuevo</button>
        ${j.falladas.length ? `<button class="btn secundario" id="btn-falladas">Repasar falladas (${j.falladas.length})</button>` : ''}
        <button class="btn secundario" id="btn-inicio">Inicio</button>
      </div>
      ${j.falladas.length ? `<section class="falladas"><h2>Para repasar</h2>${falladas}</section>` : ''}
    </main>`;

  const { meta } = j;
  registrarEventoActividad('juego_fin', { materia: meta.materiaNombre || meta.titulo, tema: meta.temaNombre, modo: meta.ranking ? 'ronda' : 'repaso', total_preguntas: total, datos: { aciertos: j.aciertos, puntos: j.puntos, precision, racha_max: j.mejorRacha } });
  const falladasPool = j.falladas;
  enviarIntentos(j);
  juego = null;

  if (rankingActivo() && meta.ranking) {
    const estadoEl = document.getElementById('estado-ranking');
    if (!estado.apodo) {
      estadoEl.textContent = 'Elegí un apodo en el inicio para aparecer en el ranking.';
    } else {
      estadoEl.textContent = 'Guardando en el ranking…';
      guardarPartida({
        apodo: estado.apodo,
        materia: meta.materiaNombre,
        tema: meta.temaNombre,
        aciertos: j.aciertos,
        total,
        puntos: j.puntos,
        rachaMax: j.mejorRacha,
      }).then(
        () => { const el = document.getElementById('estado-ranking'); if (el) el.textContent = '✓ Guardado en el ranking'; },
        () => { const el = document.getElementById('estado-ranking'); if (el) el.textContent = 'No se pudo guardar en el ranking.'; },
      );
    }
  }

  if (rankingActivo() && estado.apodo) {
    guardarProgreso(filasProgreso(j.preguntas)).catch(() => {});
    registrarSesion({
      apodo: estado.apodo,
      modo: meta.ranking ? 'ronda' : 'repaso',
      materia: String(meta.materiaNombre || meta.titulo || '').slice(0, 80),
      tema: String(meta.temaNombre || '').slice(0, 80),
      aciertos: j.aciertos,
      total,
      puntos: j.puntos,
      racha_max: j.mejorRacha,
      dispositivo_id: idDispositivo(),
      actividad_session_id: idSesionActividad(),
      ...infoDispositivo(),
    }).catch(() => {});
  }

  document.getElementById('btn-otra').addEventListener('click', () => { Sonido.clic(); meta.repetir(); });
  document.getElementById('btn-falladas')?.addEventListener('click', () => {
    Sonido.clic();
    const metaFalladas = { ...meta, temaId: null, ranking: false };
    empezarJuego(falladasPool, { ...metaFalladas, titulo: 'Repaso de falladas', repetir: () => empezarJuego(falladasPool, metaFalladas) });
  });
  document.getElementById('btn-inicio').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });

  const bueno = precision >= 70;
  Sonido.fin(bueno);
  if (bueno) lanzarConfeti(precision >= 90 ? 160 : 100);
  window.scrollTo(0, 0);
}

// ---------- Visitas: quién entra a la página ----------

// Identificador anónimo y estable de este navegador (para reconocer a la misma persona entre visitas).
function idVisitante() {
  try {
    let id = localStorage.getItem('parcialito_visitante');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
      localStorage.setItem('parcialito_visitante', id);
    }
    return id;
  } catch (_) {
    return null;   // sin almacenamiento: no se puede reconocer al visitante
  }
}

// evento: 'entrada' (abrió la página) o 'apodo' (eligió o cambió su apodo: vincula el ID con el nombre).
async function anotarVisita(evento) {
  if (!rankingActivo()) return;
  const visitante = idVisitante();
  if (!visitante) return;
  let perfil = {};
  try {
    perfil = await perfilDispositivo();
  } catch (_) {
    // Si el navegador no expone el modelo, se registra la visita igualmente.
  }
  registrarVisita({
    visitante,
    dispositivo_id: idDispositivo(),
    apodo: estado.apodo || null,
    evento,
    ...infoDispositivo(),
    fabricante: perfil.fabricante || null,
    modelo: perfil.modelo || null,
  }).catch(() => {});
}

// Una "entrada" por sesión del navegador (recargar no cuenta como visita nueva).
function anotarEntrada() {
  try {
    if (sessionStorage.getItem('parcialito_entrada')) return;
    sessionStorage.setItem('parcialito_entrada', '1');
  } catch (_) { /* sin sessionStorage: se registra igual */ }
  anotarVisita('entrada');
}


// ---------- Directorio público de jugadores ----------

function claveTema(materia, tema) {
  const normalizar = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return `${normalizar(materia)}::${normalizar(tema)}`;
}

function catalogoTemasPublicados() {
  const porId = new Map();
  const porNombre = new Map();
  for (const m of indice.materias) {
    const temas = [...(m.temas || []), ...(m.segundoParcial?.autores || [])];
    for (const t of temas) {
      if (!t?.id || Number(t.preguntas || 0) < 1 || porId.has(t.id)) continue;
      const dato = { id: t.id, materia: m.nombre, tema: t.nombre };
      porId.set(t.id, dato);
      porNombre.set(claveTema(m.nombre, t.nombre), dato);
    }
  }
  // Banco externo de Maru, integrado a Biología 2 para perfiles y ranking.
  if (!porId.has(MEGACLASE_TEMA_ID)) {
    const dato = {
      id: MEGACLASE_TEMA_ID, materia: 'Biología 2',
      tema: 'Megaclase de repaso · Segundo parcial 2026 · Maru',
      preguntas: MEGACLASE_TOTAL,
    };
    porId.set(MEGACLASE_TEMA_ID, dato);
    porNombre.set(claveTema(dato.materia, dato.tema), dato);
  }
  return { lista: [...porId.values()], porId, porNombre };
}

function resumirJugadores(datos) {
  const catalogo = catalogoTemasPublicados();
  const mapa = new Map();
  const obtener = (apodo) => {
    const nombre = String(apodo || '').trim();
    if (!nombre) return null;
    const clave = nombre.toLocaleLowerCase('es');
    if (!mapa.has(clave)) {
      mapa.set(clave, {
        apodo: nombre, temas: new Set(), partidas: 0,
        aciertos: 0, preguntas: 0, ultimaActividad: null, ultimaMs: 0,
      });
    }
    return mapa.get(clave);
  };
  const actualizarFecha = (jugador, fecha) => {
    const ms = Date.parse(fecha || '');
    if (Number.isFinite(ms) && ms > jugador.ultimaMs) {
      jugador.ultimaMs = ms;
      jugador.ultimaActividad = fecha;
    }
  };

  for (const fila of datos.progreso || []) {
    const jugador = obtener(fila.apodo);
    if (!jugador) continue;
    const tema = catalogo.porId.get(fila.tema_id) ||
      catalogo.porNombre.get(claveTema(fila.materia, fila.tema));
    if (tema) jugador.temas.add(tema.id);
    actualizarFecha(jugador, fila.creado);
  }
  for (const fila of datos.partidas || []) {
    const jugador = obtener(fila.apodo);
    if (!jugador) continue;
    const tema = catalogo.porNombre.get(claveTema(fila.materia, fila.tema));
    if (tema) jugador.temas.add(tema.id);
    jugador.partidas++;
    jugador.aciertos += Number(fila.aciertos) || 0;
    jugador.preguntas += Number(fila.total) || 0;
    actualizarFecha(jugador, fila.creado);
  }

  const totalTemas = catalogo.lista.length;
  const jugadores = [...mapa.values()].map((j) => ({
    ...j,
    temas: j.temas.size,
    totalTemas,
    cobertura: totalTemas ? Math.round((j.temas.size / totalTemas) * 100) : 0,
    precision: j.preguntas ? Math.round((j.aciertos / j.preguntas) * 100) : null,
  })).sort((a, b) =>
    b.temas - a.temas ||
    b.partidas - a.partidas ||
    b.ultimaMs - a.ultimaMs ||
    a.apodo.localeCompare(b.apodo, 'es')
  );

  return { jugadores, totalTemas };
}

function fechaCorta(fecha) {
  if (!fecha) return 'Sin actividad reciente';
  const ms = Date.parse(fecha);
  if (!Number.isFinite(ms)) return 'Sin actividad reciente';
  return new Date(ms).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function vistaJugadores(filtroInicial = '') {
  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver">← Inicio</button>
      <h1 class="titulo-seccion">👥 Jugadores</h1>
      <p class="nota-ranking">Conocé quiénes juegan y cuánto contenido de Parcialito recorrió cada persona.</p>
      <div class="jugadores-cabecera" id="jugadores-cabecera"><span class="estado-ranking">Cargando jugadores…</span></div>
      <label class="jugadores-busqueda">
        <span>Buscar jugador</span>
        <input id="jugadores-filtro" type="search" maxlength="20" placeholder="Escribí un apodo…" autocomplete="off">
      </label>
      <p class="jugadores-contador" id="jugadores-contador"></p>
      <ol class="lista-jugadores" id="lista-jugadores"><li class="estado-ranking">Cargando…</li></ol>
    </main>`;

  document.getElementById('btn-volver').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });
  const filtro = document.getElementById('jugadores-filtro');
  const cabecera = document.getElementById('jugadores-cabecera');
  const contador = document.getElementById('jugadores-contador');
  const lista = document.getElementById('lista-jugadores');
  filtro.value = filtroInicial;

  let jugadores = [];
  let totalTemas = 0;
  function pintarLista() {
    const termino = filtro.value.trim().toLocaleLowerCase('es');
    const visibles = jugadores.filter((j) => j.apodo.toLocaleLowerCase('es').includes(termino));
    contador.textContent = `${visibles.length} de ${jugadores.length} jugadores`;
    if (!visibles.length) {
      lista.innerHTML = jugadores.length
        ? '<li class="estado-ranking">No hay jugadores que coincidan con esa búsqueda.</li>'
        : '<li class="estado-ranking">Todavía no hay jugadores registrados. ¡Sé el primero en aparecer!</li>';
      return;
    }
    lista.innerHTML = visibles.map((j) => `
      <li class="jugador-fila ${estado.apodo && estado.apodo.toLowerCase() === j.apodo.toLowerCase() ? 'jugador-propio' : ''}">
        <button class="jugador-enlace" type="button" data-apodo="${esc(j.apodo)}">
          <span class="jugador-cabecera-fila">
            <strong>${esc(j.apodo)}</strong>
            <span>${j.temas}/${totalTemas} temas</span>
          </span>
          <span class="jugador-riel" aria-label="${j.cobertura}% de cobertura temática"><i style="width:${j.cobertura}%"></i></span>
          <span class="jugador-detalle">
            ${j.partidas ? `${j.partidas} partidas puntuadas · ${j.precision}% de precisión` : 'Actividad registrada por tema'}
            <span>Última actividad: ${fechaCorta(j.ultimaActividad)}</span>
          </span>
          <span class="jugador-flecha" aria-hidden="true">↗</span>
        </button>
      </li>`).join('');
    lista.querySelectorAll('.jugador-enlace').forEach((b) => b.addEventListener('click', () => {
      Sonido.clic();
      const busqueda = filtro.value;
      vistaHistorial(b.dataset.apodo, () => vistaJugadores(busqueda));
    }));
  }

  filtro.addEventListener('input', pintarLista);
  window.scrollTo(0, 0);
  jugadoresPublicos().then((datos) => {
    if (!lista.isConnected) return;
    const resumen = resumirJugadores(datos);
    jugadores = resumen.jugadores;
    totalTemas = resumen.totalTemas;
    cabecera.innerHTML = `
      <div><strong>${jugadores.length}</strong><span>jugadores registrados</span></div>
      <div><strong>${totalTemas}</strong><span>temas disponibles</span></div>`;
    pintarLista();
  }).catch(() => {
    if (!lista.isConnected) return;
    cabecera.innerHTML = '';
    contador.textContent = '';
    lista.innerHTML = '<li class="estado-ranking">No se pudo cargar el directorio. Probá de nuevo en un rato.</li>';
  });
}

// ---------- Pantallas: apodo, ranking e historial ----------

function vistaApodo() {
  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver">← Inicio</button>
      <h1 class="titulo-seccion">Tu apodo</h1>
      <p class="bajada">Es el nombre que se ve en el ranking. Podés cambiarlo cuando quieras.</p>
      <form class="form-apodo" id="form-apodo">
        <input id="inp-apodo" type="text" maxlength="20" autocomplete="off"
               placeholder="Ej: Gonza" aria-label="Apodo" value="${esc(estado.apodo)}">
        <button class="btn primario" type="submit">Guardar</button>
      </form>
      ${estado.apodo ? '<button class="btn secundario" id="btn-historial">Ver mi historial</button>' : ''}
      <p class="aviso-datos">Al entrar a la página se registra la visita (con tu apodo, si ya lo elegiste). Al terminar una ronda se guardan tu apodo, tus resultados y el progreso de los temas practicados. El ranking y el directorio de jugadores muestran estadísticas asociadas a tu apodo. Los datos básicos de tu dispositivo se usan solo para estadísticas internas y no son públicos. También se registra, sin tu apodo, si cada pregunta se respondió bien o mal.</p>
    </main>`;

  const input = document.getElementById('inp-apodo');
  document.getElementById('btn-volver').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });
  document.getElementById('btn-historial')?.addEventListener('click', () => {
    Sonido.clic();
    vistaHistorial(estado.apodo, vistaApodo);
  });
  document.getElementById('form-apodo').addEventListener('submit', (e) => {
    e.preventDefault();
    const apodo = limpiarApodo(input.value);
    if (!apodo) { avisar('Escribí un apodo'); input.focus(); return; }
    estado.apodo = apodo;
    guardar();
    anotarVisita('apodo');
    Sonido.clic();
    vistaInicio();
    avisar(`Listo, ${apodo}`);
  });
  window.scrollTo(0, 0);
  input.focus();
}

let pedidoRanking = 0;

function vistaRanking(iMateria = 0, tema = '') {
  if (!indice.materias.length) { vistaInicio(); return; }
  const m = indice.materias[iMateria];

  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver">← Inicio</button>
      <h1 class="titulo-seccion">🏆 Ranking</h1>
      <div class="chips" role="group" aria-label="Materia">
        ${indice.materias.map((x, i) => `
          <button class="chip ${i === iMateria ? 'activo' : ''}" data-i="${i}">${esc(x.nombre)}</button>`).join('')}
      </div>
      <label class="filtro-tema">
        <span>Tema</span>
        <select id="sel-tema">
          <option value="">Todos</option>
          <option value="Varios temas" ${tema === 'Varios temas' ? 'selected' : ''}>Varios temas (mezclados)</option>
          ${[...(m.temas || []), ...(m.segundoParcial?.autores || []), ...(m.id === 'biologia-celular2' ? [{ nombre: 'Megaclase de repaso · Segundo parcial 2026 · Maru' }] : [])].map((t) => `<option value="${esc(t.nombre)}" ${t.nombre === tema ? 'selected' : ''}>${esc(t.nombre)}</option>`).join('')}
        </select>
      </label>
      <p class="nota-ranking">Se muestra la mejor partida de cada apodo, ordenada por puntos.</p>
      <div id="lista-ranking"><p class="estado-ranking">Cargando…</p></div>
    </main>`;

  document.getElementById('btn-volver').addEventListener('click', () => { Sonido.clic(); vistaInicio(); });
  app.querySelectorAll('.chip').forEach((b) =>
    b.addEventListener('click', () => { Sonido.clic(); vistaRanking(Number(b.dataset.i)); }));
  document.getElementById('sel-tema').addEventListener('change', (e) => {
    Sonido.clic();
    vistaRanking(iMateria, e.target.value);
  });
  window.scrollTo(0, 0);

  const mio = ++pedidoRanking;
  const caja = document.getElementById('lista-ranking');
  rankingMateria(m.nombre, tema || null).then((filas) => {
    if (mio !== pedidoRanking) return;
    if (!filas.length) {
      caja.innerHTML = '<p class="estado-ranking">Todavía nadie jugó acá. ¡Sé el primero!</p>';
      return;
    }
    caja.innerHTML = `<ol class="lista-ranking">${filas.map((f, n) => `
      <li class="${estado.apodo && f.apodo.toLowerCase() === estado.apodo.toLowerCase() ? 'yo' : ''}">
        <span class="pos">${n + 1}</span>
        <button class="nombre-jugador" data-apodo="${esc(f.apodo)}">${esc(f.apodo)}</button>
        <span class="detalle-fila">${esc(f.tema)} · ${f.total ? `${f.aciertos}/${f.total}` : 'progreso registrado'}</span>
        ${f.dominioTemas?.length ? `<span class="detalle-dominadas">${f.dominioTemas.map((d) => `${esc(d.tema)}: ${d.dominadas}/${d.total} dominadas`).join(' · ')}</span>` : ''}
        <b class="pts">${f.puntos}</b>
      </li>`).join('')}</ol>`;
    caja.querySelectorAll('.nombre-jugador').forEach((b) =>
      b.addEventListener('click', () => {
        Sonido.clic();
        vistaHistorial(b.dataset.apodo, () => vistaRanking(iMateria, tema));
      }));
  }).catch(() => {
    if (mio !== pedidoRanking) return;
    caja.innerHTML = '<p class="estado-ranking">No se pudo cargar el ranking. Probá de nuevo en un rato.</p>';
  });
}

function vistaHistorial(apodo, volver) {
  app.innerHTML = `
    <main class="pantalla">
      <button class="btn enlace" id="btn-volver">← Volver</button>
      <h1 class="titulo-seccion">Historial de ${esc(apodo)}</h1>
      <div id="lista-historial"><p class="estado-ranking">Cargando…</p></div>
    </main>`;
  document.getElementById('btn-volver').addEventListener('click', () => { Sonido.clic(); volver(); });
  window.scrollTo(0, 0);

  const caja = document.getElementById('lista-historial');
  Promise.all([historialDe(apodo, 500), progresoDe(apodo).catch(() => [])]).then(([filas, progreso]) => {
    if (!caja.isConnected) return;
    if (!filas.length && !progreso.length) {
      caja.innerHTML = '<p class="estado-ranking">Todavía no hay partidas guardadas.</p>';
      return;
    }
    const catalogo = catalogoTemasPublicados();
    const totalTemas = catalogo.lista.length;
    const temasJugados = new Set();
    for (const p of progreso) {
      const t = catalogo.porId.get(p.tema_id) || catalogo.porNombre.get(claveTema(p.materia, p.tema));
      if (t) temasJugados.add(t.id);
    }
    for (const f of filas) {
      const t = catalogo.porNombre.get(claveTema(f.materia, f.tema));
      if (t) temasJugados.add(t.id);
    }
    const aciertosTotales = filas.reduce((s, f) => s + (Number(f.aciertos) || 0), 0);
    const preguntasTotales = filas.reduce((s, f) => s + (Number(f.total) || 0), 0);
    const precisionGlobal = preguntasTotales ? Math.round((aciertosTotales / preguntasTotales) * 100) : null;
    const coberturaTemas = totalTemas ? Math.round((temasJugados.size / totalTemas) * 100) : 0;
    const partidasLabel = filas.length >= 500 ? '500+' : String(filas.length);
    const bloqueResumen = `
      <div class="jugador-stats">
        <div><strong>${temasJugados.size}/${totalTemas}</strong><span>temas practicados</span></div>
        <div><strong>${coberturaTemas}%</strong><span>cobertura temática</span></div>
        <div><strong>${partidasLabel}</strong><span>partidas puntuadas</span></div>
        <div><strong>${precisionGlobal === null ? '—' : precisionGlobal + '%'}</strong><span>precisión acumulada</span></div>
      </div>
      ${filas.length >= 500 ? '<p class="nota-ranking">Se muestran las últimas 500 partidas guardadas.</p>' : ''}`;
    const bloqueProgreso = progreso.length ? `
      <h2 class="subtitulo">Progreso por tema</h2>
      <ul class="lista-progreso">${progreso.map((p) => {
        const pct = Math.round((p.dominadas / p.total) * 100);
        return `
          <li>
            <div class="cuerpo">
              <span class="nombre">${esc(p.materia)} · ${esc(p.tema)}</span>
              <span class="riel"><span class="relleno" style="width:${pct}%"></span></span>
            </div>
            <span class="pct">${pct}%<small>${p.dominadas}/${p.total}</small></span>
          </li>`;
      }).join('')}</ul>
      ${filas.length ? '<h2 class="subtitulo">Partidas</h2>' : ''}` : '';
    caja.innerHTML = bloqueResumen + bloqueProgreso + `<ul class="lista-historial">${filas.map((f) => {
      const pct = Math.round((f.aciertos / f.total) * 100);
      const fecha = new Date(f.creado).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      return `
        <li>
          <div class="cuerpo">
            <span class="nombre">${esc(f.materia)} · ${esc(f.tema)}</span>
            <span class="detalle">${fecha} · ${f.aciertos}/${f.total} (${pct}%) · racha ${f.racha_max}</span>
          </div>
          <b class="pts">${f.puntos}</b>
        </li>`;
    }).join('')}</ul>`;
  }).catch(() => {
    if (caja.isConnected) caja.innerHTML = '<p class="estado-ranking">No se pudo cargar el historial.</p>';
  });
}

// ---------- Teclado ----------

document.addEventListener('keydown', (e) => {
  if ((!juego && !sesionT) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('dialog, input, textarea, select')) return;
  const k = e.key.toLowerCase();
  if (sesionT) {
    if (k === ' ' || k === 'enter') { e.preventDefault(); if (sesionT.volteada) valorarTarjeta(3); else voltearTarjeta(); }
    else if (sesionT.volteada && ['1', '2', '3', '4'].includes(k)) valorarTarjeta(Number(k));
    return;
  }
  if (!juego.respondida) {
    const pos = ['1', '2', '3', '4'].indexOf(k);
    const pos2 = ['a', 'b', 'c', 'd'].indexOf(k);
    if (pos >= 0) responder(pos);
    else if (pos2 >= 0) responder(pos2);
  } else if (k === 'enter' || k === ' ') {
    e.preventDefault();
    siguiente();
  }
});

document.addEventListener('pointerdown', () => Sonido.iniciar(), { once: true });
document.addEventListener('keydown', () => Sonido.iniciar(), { once: true });

// ---------- Arranque ----------

async function iniciar() {
  vistaCargando('Cargando materias…');
  try {
    const r = await fetch('data/index.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`No se pudo leer data/index.json (${r.status})`);
    indice = await r.json();
    indice.materias = indice.materias || [];
    iniciarDetectorActualizaciones(indice.generado);
    if (estado.srs) { delete estado.srs; guardar(); }
    vistaInicio();
    cargarTodas().then(pintarTarjetasInicio).catch(() => {});
  } catch (e) {
    vistaError(e);
  }
}

anotarEntrada();
iniciarActividad().catch(() => {});
iniciarTelemetria().catch(() => {});
iniciar();
iniciarSaludoAnioNuevo();
