// Videitos cortos de una función de un sitio (con cursor visible haciendo clic).
// Uso (desde la carpeta Web): node tools/grabar-clips.mjs            -> todos
//                             node tools/grabar-clips.mjs nativa-7   -> solo ese
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CURSOR_DEL_SITIO } from './interacciones.mjs';
import { CURSOR_FLECHA } from './cursor-flecha.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).replace(/%20/g, ' '), '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1360, H = 900;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* cámara lenta (igual que grabar-videos.mjs): el sitio corre K veces más lento y el video se acelera después, así sale fluido */
const K = 4;
const LENTO = `(()=>{const K=${K}; const pn=performance.now.bind(performance), t0=pn(); performance.now=()=>t0+(pn()-t0)/K;
  const dn=Date.now.bind(Date), d0=dn(); Date.now=()=>Math.round(d0+(dn()-d0)/K);
  const st=window.setTimeout.bind(window), si=window.setInterval.bind(window); window.setTimeout=(f,ms,...a)=>st(f,(ms||0)*K,...a); window.setInterval=(f,ms,...a)=>si(f,(ms||0)*K,...a);
  const raf=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=f=>raf(()=>f(performance.now()));
  const lenta=()=>document.querySelectorAll('video').forEach(v=>v.playbackRate=1/K); document.addEventListener('play',lenta,true);})()`;
const G = 'https://devdeploystudio.github.io';
const MM = 'https://marumungo.github.io/Portfolio/';

/* opciones del clip: irA (selector de la sección: se salta ahí antes de grabar) · desde (px de scroll) · desdeCarga (graba desde que empieza a cargar)
   pasos: ['recorrer', selector, segundos?] baja de a poco por toda la sección · ['pasar', selector, texto?, n?] cursor encima (hover) · ['ver', selector] baja hasta ahí · ['clic', selector, texto?, n?] · ['bajar', px, segundos] · ['arrastrar', selector, dx, dy, n?] · ['espera', s] */
const CLIPS = {
  'epsilon-1': { url: G + '/epsilon-robotics/', pasos: [['espera', 2.5], ['mover', 900, 500], ['espera', 1.5], ['bajar', 947, 3.5], ['espera', 2]] },
  'epsilon-2': { url: G + '/epsilon-robotics/', irA: '.pin-spacer:has(.cap-card)', pasos: [['espera', 1.2], ['recorrer', '.pin-spacer:has(.cap-card)'], ['espera', 1]] },
  'epsilon-3': { url: G + '/epsilon-robotics/', irA: '#tecnologia', pasos: [['espera', 1.2], ['recorrer', '#tecnologia'], ['espera', 1]] },
  'brasa-2': { url: G + '/brasa-parrilla/', irA: '#parrillada', pasos: [['espera', 1.5], ['clic', '.tray__fuel'], ['espera', .8], ['clic', '.tray__fuel'], ['espera', .8], ['clic', '.tray__fuel'], ['espera', 1], ['clic', '[aria-label="Sumar chorizo"]'], ['espera', .8], ['clic', '[aria-label="Sumar provoleta"]'], ['espera', .8], ['clic', '[aria-label="Sumar morrón"]'], ['espera', 5], ['recorrer', '#parrillada'], ['espera', 1]] },
  'noema-1': { url: G + '/noema-indumentaria/', irA: '#destacados', pasos: [['espera', 1.2], ['recorrer', '#destacados'], ['espera', 1]] },
  'noema-2': { url: G + '/noema-indumentaria/', irA: '#colecciones', pasos: [['espera', 1], ['pasar', '.fit__p', '', 0], ['espera', 1.3], ['pasar', '.fit__p', '', 1], ['espera', 1.3], ['pasar', '.fit__p', '', 2], ['espera', 1.3], ['recorrer', '#colecciones'], ['espera', 1]] },
  'vitta-1': { url: G + '/vitta-consultorios/', irA: '#turno', pasos: [['espera', 1.2], ['recorrer', '#turno'], ['espera', 1]] },
  'bloom-1': { url: G + '/bloom-producto/', irA: '#beneficios', pasos: [['espera', 1.2], ['recorrer', '#beneficios'], ['espera', 1]] },
  'bloom-3': { url: G + '/bloom-producto/', irA: '#aplicacion', pasos: [['espera', 1.2], ['recorrer', '#aplicacion'], ['espera', 1]] },
  'portfolio-1': { url: G + '/portfolio/', irA: '#trabajos', pasos: [['espera', 1.2], ['recorrer', '#trabajos'], ['espera', 1]] },
  'nativa-1': { url: G + '/nativa-vivero/', irA: '.fav-wrap', pasos: [['espera', 1], ['pasar', '.fav__item', '', 1], ['espera', 1.4], ['pasar', '.fav__item', '', 2], ['espera', 1.4], ['pasar', '.fav__item', '', 3], ['espera', 1.4], ['recorrer', '.fav-wrap'], ['espera', 1]] },
  'marumungo-2': { url: MM, desde: 1250, pasos: [['espera', 1], ['bajar', 520, 3], ['espera', 3]] },
  'marumungo-3': { url: MM, desde: 2110, pasos: [['espera', 1], ['bajar', 520, 3], ['espera', 3]] },
  'marumungo-4': { url: MM, desde: 3850, pasos: [['espera', 1], ['bajar', 560, 3], ['espera', 3]] },
  'marumungo-7': { url: MM, pasos: [['espera', 1], ['clic', '.navbar__lang-option', 'EN'], ['espera', 2.5], ['clic', '.navbar__lang-option', 'ES'], ['espera', 2]] },
  'marumungo-8': { url: MM, pasos: [['espera', 1], ['ver', '.home__featured-all'], ['espera', 1], ['clic', '.home__featured-all'], ['espera', 2.5], ['bajar', 500, 2.5], ['espera', 1], ['bajar', -500, 1.2], ['clic', '.projects__grid .card'], ['espera', 2.5], ['bajar', 800, 4], ['espera', 2]] },
  'belfast-1': { url: 'https://belfastcm.com/', pasos: [['espera', 1], ['mover', 900, 520], ['espera', 1], ['mover', 420, 380], ['espera', 2]] },
  'belfast-6': { url: 'https://belfastcm.com/que-hacemos/', pasos: [['espera', 1.5], ['bajar', 900, 3], ['espera', 1], ['pasar', '.svc__head', '', 0], ['espera', 2.2], ['pasar', '.svc__head', '', 1], ['espera', 2.2], ['pasar', '.svc__head', '', 2], ['espera', 2.2], ['pasar', '.svc__head', '', 3], ['espera', 2.2], ['pasar', '.svc__head', '', 4], ['espera', 2.2], ['pasar', '.svc__head', '', 5], ['espera', 2.2]] },
  'belfast-11': { url: 'https://belfastcm.com/que-hacemos', pasos: [['bajar', 1100, 1.5], ['espera', .5], ['bajar', 900, 2.5], ['espera', 3.5], ['bajar', -1800, 3], ['espera', 2], ['bajar', 1800, 3], ['espera', 3]] },
  'nativa-7': { url: G + '/nativa-vivero/', irA: '#rincon', pasos: [['espera', 1.2], ['clic', '.rtile', 'Exterior'], ['espera', 1.2], ['clic', '.rtile', 'Interior'], ['espera', .8], ['clic', '.rtile', 'Poca'], ['espera', 1.2], ['clic', '.rtile', 'Mucha'], ['espera', 1.2], ['clic', '.rtile', 'Mucho'], ['espera', 1], ['clic', '.rtile', 'tengo'], ['espera', 3], ['clic', '.rtile', 'No'], ['espera', 2]] },
  'brasa-6': { url: G + '/brasa-parrilla/', pasos: [['espera', 2], ['mover', 250, 200], ['mover', 1150, 650], ['mover', 800, 300], ['espera', .5], ['clic', '.fd img[src*=tomates]'], ['espera', .5], ['clic', '.fd img[src*=provoleta]'], ['espera', .5], ['clic', '.fd img[src*=vermu]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['espera', 3]] },
  'noema-7': { url: G + '/noema-indumentaria/pages/tienda/productos.html', pasos: [['espera', 1], ['bajar', 260, 1], ['clic', 'button', 'Mujer'], ['espera', 2], ['clic', 'button', 'Accesorios'], ['espera', 2], ['clic', 'button', 'Hombre'], ['espera', 1.5], ['bajar', 500, 2], ['espera', 1]] },
  'bloom-7': { url: G + '/bloom-producto/', irA: '#tonos', pasos: [['espera', 1.2], ['clic', '.tone', 'Durazno'], ['espera', 2], ['clic', '.tone', 'Coral'], ['espera', 2], ['clic', '.tone', 'Frutos'], ['espera', 2]] },
  'portfolio-7': { url: G + '/portfolio/', irA: '#trabajos', pasos: [['espera', 2], ['clic', '.work-card'], ['espera', 2], ['clic', '#lightboxNext'], ['espera', 1.5], ['clic', '#lightboxNext'], ['espera', 2.5]] },
  'terra-7': { url: G + '/terra-arquitectura/', irA: '.h-scroll', pasos: [['espera', 1.5], ['bajar', 2600, 7], ['espera', 1.5]] },
  /* ---- 25 de diciembre: cada captura fija pasa a clip, con hovers, clics y scroll ---- */
  'belfast-2': { url: 'https://belfastcm.com/', irTexto: 'Construimos y gestionamos', centrar: true, pasos: [['espera', 1.5], ['bajar', 900, 6], ['espera', 1.5]] },
  'belfast-3': { url: 'https://belfastcm.com/', irTexto: 'Nuestras obras', centrar: true, pasos: [['espera', 1.2], ['pasar', '.obras__item', '', 0], ['espera', 1.4], ['pasar', '.obras__item', '', 1], ['espera', 1.4], ['pasar', '.obras__item', '', 2], ['espera', 1.4], ['pasar', '.obras__item', '', 4], ['espera', 1.4]] },
  'belfast-4': { url: 'https://belfastcm.com/', irTexto: 'Tenés un proyecto en mente', centrar: true, pasos: [['espera', 1.5], ['mover', 700, 480], ['espera', 1.5], ['mover', 450, 420], ['espera', 1.5]] },
  'belfast-5': { url: 'https://belfastcm.com/obras/', pasos: [['espera', 1.5], ['clic', '.obras-filter__btn', '', 1], ['espera', 1.8], ['clic', '.obras-filter__btn', '', 2], ['espera', 1.8], ['clic', '.obras-filter__btn', '', 0], ['espera', 1.2], ['pasar', '.obra-card', '', 0], ['espera', 1.4], ['pasar', '.obra-card', '', 1], ['espera', 1.4], ['pasar', '.obra-card', '', 2], ['espera', 1.4]] },
  'belfast-7': { url: 'https://belfastcm.com/como-trabajamos/', desde: 760, pasos: [['espera', 1.5], ['bajar', 1500, 8], ['espera', 1.5]] },
  'belfast-8': { url: 'https://belfastcm.com/nosotros/', desde: 760, pasos: [['espera', 1.5], ['bajar', 1400, 7], ['espera', 1.5]] },
  'belfast-9': { url: 'https://belfastcm.com/preguntas-frecuentes/', pasos: [['espera', 1.5], ['clic', '.faq-q__btn', '', 0], ['espera', 2], ['clic', '.faq-q__btn', 'arquitecto'], ['espera', 2], ['clic', '.faq-q__btn', 'presup'], ['espera', 2]] },
  'belfast-10': { url: 'https://belfastcm.com/contacto/', irA: 'form', centrar: true, pasos: [['espera', 1.5], ['escribir', 'input:not([type=hidden]):not([type=checkbox]), textarea', 'Laura Gómez', 0], ['escribir', 'input:not([type=hidden]):not([type=checkbox]), textarea', 'laura@correo.com', 1], ['escribir', 'textarea', 'Quiero construir una casa de dos plantas.', 0], ['espera', 1.5]] },
  'santilliaparts-2': { url: 'https://santilliaparts.com.ar/', irTexto: 'Todo preparado', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'santilliaparts-3': { url: 'https://santilliaparts.com.ar/', irA: '#como-se-reserva', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'santilliaparts-4': { url: 'https://santilliaparts.com.ar/', irTexto: 'Lo que cuentan quienes se hospedaron', centrar: true, pasos: [['espera', 1], ['pasar', '.reviews-carousel__viewport', '', 0], ['espera', 1], ['arrastrar', '.reviews-carousel__viewport', -380, 0], ['espera', 1.4], ['arrastrar', '.reviews-carousel__viewport', -380, 0], ['espera', 1.2]] },
  'santilliaparts-5': { url: 'https://santilliaparts.com.ar/departamentos/', desde: 200, pasos: [['espera', 1.5], ['pasar', 'a[href*="/departamentos/depto"]', '', 0], ['espera', 1.3], ['pasar', 'a[href*="/departamentos/depto"]', '', 1], ['espera', 1.3], ['bajar', 500, 3], ['pasar', 'a[href*="/departamentos/depto"]', '', 5], ['espera', 1.3], ['pasar', 'a[href*="/departamentos/depto"]', '', 6], ['espera', 1.3]] },
  'santilliaparts-6': { url: 'https://santilliaparts.com.ar/departamentos/depto-01-av-callao-966/', pasos: [['espera', 1.5], ['pasar', 'img', '', 2], ['espera', 1.2], ['bajar', 650, 4], ['espera', 1.5]] },
  'santilliaparts-7': { url: 'https://santilliaparts.com.ar/', irA: '#zonas', centrar: true, pasos: [['espera', 1.5], ['pasar', '.leaflet-marker-icon', '', 0], ['espera', 1.3], ['pasar', '.leaflet-marker-icon', '', 2], ['espera', 1.3], ['pasar', '.leaflet-marker-icon', '', 4], ['espera', 1.3]] },
  'santilliaparts-8': { url: 'https://santilliaparts.com.ar/departamentos/depto-01-av-callao-966/', irA: '.leaflet-container', centrar: true, pasos: [['espera', 1.5], ['mover', 900, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'proyecto-s3-1': { url: 'https://proyecto-s3.com.ar/', desde: 0, pasos: [['espera', 2], ['mover', 900, 450], ['espera', 1], ['bajar', 700, 4], ['espera', 1.5]] },
  'proyecto-s3-2': { url: 'https://proyecto-s3.com.ar/', irTexto: 'Reformas y obras', centrar: true, pasos: [['espera', 1], ['pasar', '.card', '', 1], ['espera', 1.2], ['arrastrar', '.carousel-proyectos__viewport', -480, 0], ['espera', 1.4], ['arrastrar', '.carousel-proyectos__viewport', -480, 0], ['espera', 1.2]] },
  'proyecto-s3-4': { url: 'https://proyecto-s3.com.ar/', irTexto: 'También hacemos muebles', centrar: true, pasos: [['espera', 1.5], ['mover', 700, 440], ['espera', 1.5], ['mover', 900, 520], ['espera', 1.5]] },
  'proyecto-s3-5': { url: 'https://proyecto-s3.com.ar/proyectos/b953/', desde: 0, pasos: [['espera', 1.5], ['mover', 900, 450], ['bajar', 1500, 7], ['espera', 1.5]] },
  'nativa-2': { url: G + '/nativa-vivero/', irA: '#cuidados', centrar: true, pasos: [['espera', 1], ['clic', '.accordion-trigger', 'luz'], ['espera', 1.6], ['clic', '.accordion-trigger', 'riego'], ['espera', 1.6], ['clic', '.accordion-trigger', 'seguras'], ['espera', 1.8]] },
  'nativa-3': { url: G + '/nativa-vivero/', irA: '#opiniones', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'terra-4': { url: G + '/terra-arquitectura/', pasos: [['espera', 2], ['mover', 900, 450], ['espera', 1.5], ['mover', 450, 500], ['espera', 1.5], ['bajar', 350, 2.5], ['espera', 1]] },
  'terra-1': { url: G + '/terra-arquitectura/', irA: '#proyectos', pasos: [['espera', 1], ['pasar', '.project-reveal', '', 0], ['espera', 1.4], ['pasar', '.project-reveal', '', 1], ['espera', 1.4], ['recorrer', '#proyectos'], ['espera', 1]] },
  'terra-2': { url: G + '/terra-arquitectura/', irA: '#estudio', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'terra-3': { url: G + '/terra-arquitectura/', irA: '#contacto', centrar: true, pasos: [['espera', 1.5], ['pasar', '#contacto a', '', 0], ['espera', 1.4], ['pasar', '#contacto a', '', 1], ['espera', 1.4]] },
  'brasa-1': { url: G + '/brasa-parrilla/', irA: '#menu', centrar: true, pasos: [['espera', 1], ['pasar', '.menu2__row', '', 0], ['espera', 1], ['pasar', '.menu2__row', '', 2], ['espera', 1], ['clic', '.menu2__chip', 'Parrilla'], ['espera', 1.4], ['clic', '.menu2__chip', 'Pastas'], ['espera', 1.4], ['clic', '.menu2__chip', 'Todo'], ['espera', 1]] },
  'brasa-3': { url: G + '/brasa-parrilla/', irA: '#sucursales', centrar: true, pasos: [['espera', 1], ['pasar', '.loc', '', 0], ['espera', 1.5], ['pasar', '.loc', '', 1], ['espera', 1.5], ['pasar', '.loc', '', 2], ['espera', 1.5]] },
  'brasa-5': { url: G + '/brasa-parrilla/', irA: '.cta-band', centrar: true, pasos: [['espera', 1.2], ['clic', 'button, a', 'Reservar ahora'], ['espera', 1.8], ['clic', '.woki-branch', 'Palermo'], ['espera', 2], ['clic', '#wokiClose'], ['espera', 1]] },
  'noema-8': { url: G + '/noema-indumentaria/', sinPromo: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 2], ['mover', 600, 500], ['espera', 1.5]] },
  'noema-3': { url: G + '/noema-indumentaria/', irA: '#nosotros', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'noema-4': { url: G + '/noema-indumentaria/', irTexto: 'Lo que dicen', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['espera', 1.5], ['mover', 500, 500], ['espera', 1.5]] },
  'noema-6': { url: G + '/noema-indumentaria/pages/tienda/productos.html', pasos: [['espera', 1], ['bajar', 300, 1.5], ['pasar', '.product', '', 0], ['espera', 1.4], ['pasar', '.product', '', 1], ['espera', 1.4], ['pasar', '.product', '', 4], ['espera', 1.4], ['pasar', '.product', '', 5], ['espera', 1.4]] },
  'vitta-2': { url: G + '/vitta-consultorios/', irA: '#servicios', centrar: true, pasos: [['espera', 1], ['clic', 'button', 'Cardiología'], ['espera', 1.4], ['clic', 'button', 'Odontología'], ['espera', 1.4], ['clic', 'button', 'Laboratorio'], ['espera', 1.4]] },
  'vitta-3': { url: G + '/vitta-consultorios/', irTexto: 'Pensado para que', centrar: true, pasos: [['espera', 1.5], ['mover', 800, 450], ['bajar', 300, 2.5], ['espera', 1.5]] },
  'vitta-5': { url: 'http://localhost:8871/pages/sistema/portal.html', pasos: [['espera', 1], ['clic', '.login__demo-item', 'Paciente'], ['espera', .6], ['clic', '.login__submit'], ['espera', 3], ['mover', 800, 450], ['espera', 1.5]] },
  'vitta-6': { url: 'http://localhost:8871/pages/sistema/portal.html', pasos: [['espera', 1], ['clic', '.login__demo-item', 'Paciente'], ['espera', .6], ['clic', '.login__submit'], ['espera', 2.5], ['clic', 'button', 'Solicitar turno'], ['espera', 2.5], ['clic', '.modal__foot button', 'Cancelar'], ['espera', 1]] },
  'portfolio-2': { url: G + '/portfolio/', irA: '#servicios', centrar: true, pasos: [['espera', 1.2], ['pasar', '.service-card', '', 0], ['espera', 1.3], ['pasar', '.service-card', '', 1], ['espera', 1.3], ['pasar', '.service-card', '', 2], ['espera', 1.3]] },
  'portfolio-3': { url: G + '/portfolio/', irA: '#contacto', centrar: true, pasos: [['espera', 1.5], ['escribir', 'input:not([type=hidden]):not([type=checkbox]), textarea', 'Laura Gómez', 0], ['escribir', 'input:not([type=hidden]):not([type=checkbox]), textarea', 'laura@correo.com', 1], ['espera', 1.5]] },
};

async function record(name, clip) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
  const port = 9900 + Math.floor(Math.random() * 90);
  const chrome = spawn(CHROME, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'perfil')}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {} await sleep(200); }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0, recording = false; const pend = new Map(), frames = [], faltan = [];
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); return; }
    if (d.method === 'Page.screencastFrame') {
      send('Page.screencastFrameAck', { sessionId: d.params.sessionId });
      if (!recording) return;
      const file = path.join(tmp, `f${String(frames.length).padStart(5, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(d.params.data, 'base64'));
      frames.push({ file, t: d.params.metadata.timestamp });
    }
  };
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
  let cx = W * .6, cy = H * .7;
  const mover = async (x, y, ms = 650, extra = {}) => {
    const x0 = cx, y0 = cy, n = Math.max(2, Math.round(ms * K / 33));
    for (let i = 1; i <= n; i++) { const k = (1 - Math.cos(Math.PI * i / n)) / 2; cx = x0 + (x - x0) * k; cy = y0 + (y - y0) * k; await mouse('mouseMoved', cx, cy, extra); await sleep(30); }
  };
  /* centro del elemento visible que coincide (y lo trae a la pantalla si hace falta) */
  const punto = (sel, texto, n = 0) => ev(`(async()=>{const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetWidth>8&&(!${JSON.stringify(texto || '')}||e.textContent.includes(${JSON.stringify(texto || '')})));const e=l[Math.min(${n},l.length-1)];if(!e)return null;let r=e.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight){const y0=scrollY,y1=Math.max(0,scrollY+r.top+r.height/2-innerHeight/2),t0=performance.now();document.documentElement.style.scrollBehavior='auto';await new Promise(res=>(function s(){const k=Math.min(1,(performance.now()-t0)/900),q=(1-Math.cos(Math.PI*k))/2;scrollTo(0,y0+(y1-y0)*q);k<1?requestAnimationFrame(s):res()})());await new Promise(s=>setTimeout(s,250));r=e.getBoundingClientRect();}return [r.left+r.width/2,r.top+r.height/2]})()`);

  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LENTO });
  await send('Animation.enable');
  await send('Animation.setPlaybackRate', { playbackRate: 1 / K });
  if (clip.desdeCarga) await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 2, maxWidth: W, maxHeight: H });
  await send('Page.navigate', { url: clip.url });
  if (clip.desdeCarga) { await sleep(300); recording = true; await sleep(1500 * K); }
  else await sleep(7000 * K);
  if (!clip.sinPromo) await ev("document.getElementById('promoSkip')?.click()");
  if (!CURSOR_DEL_SITIO.has(name.replace(/-\d+$/, ''))) await ev(CURSOR_FLECHA);
  if (clip.desde != null || clip.irA || clip.irTexto) {
    await ev(`(()=>{document.documentElement.style.scrollBehavior='auto';const d=${JSON.stringify(clip.desde ?? null)},a=${JSON.stringify(clip.irA || null)},tx=${JSON.stringify(clip.irTexto || null)},ce=${!!clip.centrar};if(d!=null){scrollTo(0,d);return}let e=null;if(tx){const h=[...document.querySelectorAll('h1,h2,h3,h4,p,span,a,button')].find(x=>x.offsetHeight>0&&x.textContent.replace(/\\s+/g,' ').includes(tx));e=h?(h.closest('section')||h):null}else e=document.querySelector(a);if(!e)return;const t=getComputedStyle(e).position==='sticky'?e.parentElement:e;const top=t.getBoundingClientRect().top+scrollY,hh=t.offsetHeight;scrollTo(0,Math.max(0,ce&&hh<innerHeight?top-(innerHeight-hh)/2:top))})()`);
    await sleep(1200 * K);
  }
  if (!clip.desdeCarga) { recording = true; await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 2, maxWidth: W, maxHeight: H }); }
  for (const [accion, a, b, c, d] of clip.pasos) {
    if (accion === 'espera') await sleep(Math.max(0.35, a * (a >= 4 ? 0.75 : 0.55)) * 1000 * K);
    else if (accion === 'mover') await mover(a, b, 1100);
    else if (accion === 'ver') { await ev(`(async()=>{const e=document.querySelector(${JSON.stringify(a)});if(!e)return;const y0=scrollY,y1=Math.max(0,e.getBoundingClientRect().top+scrollY-170),t0=performance.now();document.documentElement.style.scrollBehavior='auto';await new Promise(res=>(function s(){const k=Math.min(1,(performance.now()-t0)/1200),q=(1-Math.cos(Math.PI*k))/2;scrollTo(0,y0+(y1-y0)*q);k<1?requestAnimationFrame(s):res()})())})()`); await sleep(400 * K); }
    else if (accion === 'bajar') await ev(`new Promise(res=>{document.documentElement.style.scrollBehavior='auto';const y0=scrollY,t0=performance.now();(function s(t){const k=Math.min(1,Math.max(0,(t-t0)/${b * 1000}));scrollTo(0,y0+${a}*k);k<1?requestAnimationFrame(s):res()})(t0)})`);
    else if (accion === 'clic') {
      const p = await punto(a, b, c); if (!p) { faltan.push(a + ' ' + (b || '')); continue; }
      await ev("window.__clk=0;if(!window.__clkL){window.__clkL=1;document.addEventListener('click',()=>window.__clk++,true)}");
      await mover(p[0], p[1]); await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 }); await sleep(110 * K); await mouse('mouseReleased', cx, cy, { button: 'left', clickCount: 1 });
      await sleep(150 * K); if (!(await ev('window.__clk'))) await ev(`(()=>{const e=document.elementFromPoint(${Math.round(cx)},${Math.round(cy)});const t=e&&e.closest('button,a,[role=button],input,label,select,summary');if(t)t.click()})()`);
    } else if (accion === 'escribir') {
      const p = await punto(a, '', c); if (!p) { faltan.push('escribir ' + a + ' #' + (c || 0)); continue; }
      await mover(p[0], p[1]); await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', cx, cy, { button: 'left', clickCount: 1 });
      for (const ch of b) { await send('Input.insertText', { text: ch }); await sleep(70 * K); }
    } else if (accion === 'recorrer') {
      await ev(`(async()=>{const e=document.querySelector(${JSON.stringify(a)});if(!e)return;const t=getComputedStyle(e).position==='sticky'?e.parentElement:e;const r=t.getBoundingClientRect(),y0=scrollY;let y1=r.bottom+scrollY-innerHeight;if(y1<y0+200)y1=y0+Math.min(900,t.offsetHeight);const dur=${b ? b * 1000 : 0}||Math.min(12,Math.max(3,(y1-y0)/650))*1000;document.documentElement.style.scrollBehavior='auto';const t0=performance.now();await new Promise(res=>(function s(){const k=Math.min(1,(performance.now()-t0)/dur);scrollTo(0,y0+(y1-y0)*k);k<1?requestAnimationFrame(s):res()})())})()`);
    } else if (accion === 'pasar') {
      const p = await punto(a, b, c); if (!p) { faltan.push('pasar ' + a + ' #' + (c || 0)); continue; }
      await mover(p[0], p[1], 800);
    } else if (accion === 'arrastrar') {
      const p = await punto(a, '', d); if (!p) { faltan.push(a); continue; }
      await mover(p[0], p[1]); await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 });
      await mover(p[0] + b, p[1] + c, 900, { button: 'left', buttons: 1 }); await mouse('mouseReleased', cx, cy, { button: 'left', clickCount: 1 });
    }
  }
  const end = Date.now() / 1000;
  await send('Page.stopScreencast'); recording = false; ws.close(); chrome.kill();
  const q = (f) => f.replace(/\\/g, '/');
  fs.writeFileSync(path.join(tmp, 'lista.txt'), frames.map((f, i) => `file '${q(f.file)}'\nduration ${(Math.min(99, Math.max(0.001, (i + 1 < frames.length ? frames[i + 1].t : Math.max(end, f.t + .5)) - f.t)) / K).toFixed(4)}`).join('\n') + `\nfile '${q(frames[frames.length - 1].file)}'\n`);
  const dir = path.join(root, 'img/proyectos/clips'); fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, name + '.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'lista.txt'), '-vf', 'fps=30,scale=1088:720', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  await sleep(500);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  console.log(r.status === 0 ? 'ok' : 'FALLÓ', name, `cuadros: ${frames.length}`, faltan.length ? 'NO ENCONTRADO: ' + faltan.join(' | ') : '');
}

const only = process.argv.slice(2);
for (const [name, clip] of Object.entries(CLIPS)) {
  if (only.length && !only.includes(name)) continue;
  try { await record(name, clip); } catch (e) { console.log('FALLÓ', name, e.message); }
}
