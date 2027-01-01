import { registrarEventoActividad, idSesionActividad } from './actividad.js?v=20261113-1';

const CAMPANIA = 'feliz-ano-nuevo-2027';
const EVENTO = 'saludo_anio_nuevo_mostrado';
const CLAVE = 'parcialito_saludo_2027_v1';
const INICIO = '2027-01-01';
const FIN = '2027-01-05';

function fechaArgentina() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const dato = Object.fromEntries(partes.map(p => [p.type, p.value]));
  return `${dato.year}-${dato.month}-${dato.day}`;
}

function agregarEstilos() {
  if (document.getElementById('saludo-anio-nuevo-styles')) return;
  const style = document.createElement('style');
  style.id = 'saludo-anio-nuevo-styles';
  style.textContent = `
    .saludo-overlay{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(10,7,22,.76);backdrop-filter:blur(9px);animation:saludo-fade-in .28s ease both}
    .saludo-card{position:relative;width:min(460px,100%);overflow:hidden;padding:34px 28px 26px;text-align:center;color:#fff3dc;background:radial-gradient(circle at 50% -10%,#59417f 0,#2b2047 45%,#1b1430 100%);border:1px solid rgba(201,180,255,.35);border-radius:26px;box-shadow:0 28px 90px rgba(0,0,0,.48);animation:saludo-pop-in .42s cubic-bezier(.2,.8,.2,1) both}
    .saludo-card:before,.saludo-card:after{content:"✦";position:absolute;color:#d8c5ff;opacity:.55;font-size:22px;animation:saludo-twinkle 2.4s ease-in-out infinite alternate}
    .saludo-card:before{top:24px;left:25px}.saludo-card:after{right:26px;top:58px;animation-delay:.8s}
    .saludo-kicker{margin:0 0 10px;color:#d5c3ff;font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}
    .saludo-card h2{margin:0 0 14px;font-size:clamp(29px,7vw,39px);line-height:1.08;letter-spacing:-.04em}
    .saludo-card h2 span{color:#d2baff}
    .saludo-card p{margin:0 auto;max-width:350px;color:#e4dced;font-size:15px;line-height:1.65}
    .saludo-card .saludo-deseo{margin-top:13px;color:#fff3dc;font-weight:650}
    .saludo-cierre{margin-top:23px!important;color:#bba9d6!important;font-size:12px!important}
    .saludo-aceptar{margin-top:23px;padding:12px 24px;border:0;border-radius:999px;background:#b99cff;color:#1a102e;font:inherit;font-weight:800;cursor:pointer;transition:transform .18s ease,filter .18s ease}
    .saludo-aceptar:hover{transform:translateY(-2px);filter:brightness(1.08)}
    .saludo-aceptar:focus-visible{outline:3px solid #fff3dc;outline-offset:4px}
    @keyframes saludo-fade-in{from{opacity:0}to{opacity:1}}
    @keyframes saludo-pop-in{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes saludo-twinkle{from{opacity:.25;transform:scale(.8) rotate(0)}to{opacity:.9;transform:scale(1.15) rotate(18deg)}}
    @media(prefers-reduced-motion:reduce){.saludo-overlay,.saludo-card,.saludo-card:before,.saludo-card:after{animation:none}}
  `;
  document.head.appendChild(style);
}

function yaSeMostro() {
  try { if (localStorage.getItem(CLAVE) === 'mostrado') return true; } catch {}
  try { if (sessionStorage.getItem(CLAVE) === 'mostrado') return true; } catch {}
  return false;
}

function marcarMostrado() {
  try { localStorage.setItem(CLAVE, 'mostrado'); return; } catch {}
  try { sessionStorage.setItem(CLAVE, 'mostrado'); } catch {}
}

function esperarSesionYRegistrar() {
  let intentos = 0;
  const timer = setInterval(() => {
    intentos += 1;
    const sesion = idSesionActividad();
    if (sesion) {
      clearInterval(timer);
      registrarEventoActividad(EVENTO, {
        datos: { campania: CAMPANIA, version: 1, mostrado: true },
      });
    } else if (intentos >= 75) {
      clearInterval(timer);
      console.warn('[Parcialito] No se pudo asociar el saludo de Año Nuevo a una sesión.');
    }
  }, 200);
}

function mostrar() {
  agregarEstilos();
  const overlay = document.createElement('div');
  overlay.className = 'saludo-overlay';
  overlay.innerHTML = `
    <section class="saludo-card" role="dialog" aria-modal="true" aria-labelledby="saludo-titulo" aria-describedby="saludo-mensaje">
      <div class="saludo-kicker">Un nuevo comienzo · 2027</div>
      <h2 id="saludo-titulo">¡Feliz Año <span>Nuevo!</span> ✨</h2>
      <p id="saludo-mensaje">Gracias por acompañar a Parcialito y por hacerlo parte de tus momentos de estudio.</p>
      <p class="saludo-deseo">Ojalá este año venga lleno de aprendizajes, proyectos que salgan bien, metas cumplidas y muchos motivos para celebrar.</p>
      <p class="saludo-cierre">Que tengas un gran 2027. 💜</p>
      <button class="saludo-aceptar" type="button">¡Vamos por un gran año!</button>
    </section>`;
  const cerrar = () => overlay.remove();
  overlay.querySelector('.saludo-aceptar').addEventListener('click', cerrar);
  overlay.addEventListener('click', event => { if (event.target === overlay) cerrar(); });
  document.addEventListener('keydown', function escape(event) {
    if (event.key === 'Escape') {
      cerrar();
      document.removeEventListener('keydown', escape);
    }
  });
  document.body.appendChild(overlay);
  marcarMostrado();
  esperarSesionYRegistrar();
}

export function iniciarSaludoAnioNuevo() {
  const hoy = fechaArgentina();
  if (hoy < INICIO || hoy > FIN) return;
  if (yaSeMostro()) return;
  // La marca se guarda al insertarlo en pantalla, no antes del pequeño retraso.
  window.setTimeout(() => {
    if (!yaSeMostro()) mostrar();
  }, 850);
}
