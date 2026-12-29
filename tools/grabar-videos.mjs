// Graba el video de cada proyecto: baja por el sitio siempre a la misma velocidad y frena 2 s en cada sección.
// Uso (desde la carpeta Web, con Chrome y ffmpeg instalados):
//   node tools/grabar-videos.mjs                 -> todos los de js/projects.js
//   node tools/grabar-videos.mjs bloom brasa     -> solo esos (nombre del archivo de imagen)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import INTERACCIONES, { PASEO, CURSOR_DEL_SITIO } from './interacciones.mjs';
import { CURSOR_FLECHA } from './cursor-flecha.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).replace(/%20/g, ' '), '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1280, H = 860, SPEED = 800 /* px por segundo */, PAUSE = 1000;
/* ritmo: las esperas largas se acortan (las cortas a ~55 %, las de 4 s o más a ~75 %, porque suelen ser una animación que hay que ver entera) */
const espera = (s) => Math.max(0.35, s * (s >= 4 ? 0.75 : 0.55));
const PROYECTOS = new Function(fs.readFileSync(path.join(root, 'js/projects.js'), 'utf8') + '; return PROYECTOS;')();
const slug = (p) => p.imagen.split('/').pop().replace(/\.\w+$/, '');
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
/* sitios donde una animación termina un poco más abajo del comienzo de su sección: cuántos px de más bajar antes de frenar */
const AJUSTES = { epsilon: { texto: 'Creemos que', px: 310 } };
/* sitios con páginas propias: después de la portada se recorren también estas */
const PAGINAS = {
  belfast: ['/obras', '/que-hacemos', '/como-trabajamos', '/nosotros', '/preguntas-frecuentes', '/contacto'],
  santilliaparts: ['/departamentos/', '/departamentos/depto-01-av-callao-966/', '/nosotros/'],
  noema: ['pages/tienda/productos.html', 'pages/tienda/producto.html?id=p1'],
  vitta: ['http://localhost:8871/pages/sistema/portal.html'],
  marumungo: ['#proyectos'],
  'proyecto-s3': ['/estudio/', '/proyectos/', '/proyectos/b953/', '/objeto/', '/contacto/'],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* se ejecuta dentro del sitio: paradas = comienzo de cada sección */
/* CÁMARA LENTA: el sitio corre K veces más despacio mientras se graba y el video se acelera después.
   Así cada animación (loader, cambios de página, textos) sale fluida. */
const K = 4;
const LENTO = `(()=>{const K=${K}; const pn=performance.now.bind(performance), t0=pn(); performance.now=()=>t0+(pn()-t0)/K;
  const dn=Date.now.bind(Date), d0=dn(); Date.now=()=>Math.round(d0+(dn()-d0)/K);
  const st=window.setTimeout.bind(window), si=window.setInterval.bind(window); window.setTimeout=(f,ms,...a)=>st(f,(ms||0)*K,...a); window.setInterval=(f,ms,...a)=>si(f,(ms||0)*K,...a);
  const raf=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=f=>raf(()=>f(performance.now()));
  const lenta=()=>document.querySelectorAll('video').forEach(v=>v.playbackRate=1/K); document.addEventListener('play',lenta,true);})()`;
/* paradas revisadas a mano (tools/paradas.json); si un sitio no está, se calculan solas */
const A_MANO = fs.existsSync(path.join(root, 'tools/paradas.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'tools/paradas.json'), 'utf8')) : {};
const PLAN = process.argv.includes('--paradas');

/* alto de la barra medido en la vuelta sin grabar */
const BARRA = { previa: 0 };
const TOUR = (adj, fijas, soloPlan) => `(async () => {
  const ADJ = ${JSON.stringify(adj || null)};
  document.documentElement.style.scrollBehavior = 'auto';
  const nap = (ms) => new Promise(r => setTimeout(r, ms));
  const max = () => document.documentElement.scrollHeight - innerHeight;
  /* alto de la barra fija de arriba: la sección tiene que quedar justo debajo */
  const barra = Math.max(0, ${BARRA.previa || 0}, ...[...document.querySelectorAll('header, nav, [class*=nav], [class*=header]')].map(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect();
    return (c.position === 'fixed' || c.position === 'sticky') && c.visibility !== 'hidden' && +c.opacity > .5 && r.width > innerWidth * .8 && r.top < 8 && r.height < 140 ? r.bottom : 0; }));
  const marcas = [];
  [...document.querySelectorAll('section, footer')].filter(e => e.offsetHeight > 260).forEach(e => {
    const top = Math.round(e.getBoundingClientRect().top + scrollY), h = e.offsetHeight;
    const extra = ADJ && e.textContent.includes(ADJ.texto) ? ADJ.px : 0;
    /* secciones que quedan fijas mientras se animan (texto que se pinta, etc.): se frena al TERMINAR la animación */
    const fija = h > innerHeight * 1.35 && [...e.querySelectorAll('*')].some(c => getComputedStyle(c).position === 'sticky' && c.offsetHeight > innerHeight * .6);
    if (fija) { marcas.push(top + h - innerHeight + extra); return; }
    /* si la sección entra en la pantalla (debajo de la barra), se frena con ella CENTRADA; si no, alineada arriba */
    const util = innerHeight - barra;
    marcas.push(h < util - 40 ? Math.round(top - barra - (util - h) / 2) + extra : top - Math.round(barra) + extra);
    /* si no entra entera en la pantalla, segunda parada alineada con su final */
    if (h > innerHeight - barra + 160) marcas.push(top + h - innerHeight);
  });
  marcas.sort((a, b) => a - b);
  const stops = [];
  for (const t of marcas) { const y = Math.round(Math.min(t, max())); if (y > 200 && (!stops.length || y - stops[stops.length - 1] > 220)) stops.push(y); }
  /* la última parada es siempre el final de todo */
  while (stops.length && max() - stops[stops.length - 1] < 220) stops.pop();
  stops.push(max());
  /* sitios sin secciones marcadas: paradas parejas, una por pantalla */
  if (marcas.length < 3 && stops.length < 4 && max() > 1500) { const n = Math.max(3, Math.round(max() / (innerHeight * .8))); stops.length = 0; for (let i = 1; i <= n; i++) stops.push(Math.round(max() * i / n)); }
  const FIJAS = ${JSON.stringify(fijas || null)};
  if (FIJAS) { stops.length = 0; FIJAS.forEach(y => stops.push(Math.min(y, max()))); }
  if (${soloPlan ? 'true' : 'false'}) return JSON.stringify(stops);
  const go = async (y) => {
    const from = scrollY, dist = y - from, ms = Math.abs(dist) / ${SPEED} * 1000, t0 = performance.now();
    if (ms > 0) await new Promise(res => (function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / ms)); scrollTo(0, from + dist * k); k < 1 ? requestAnimationFrame(step) : res(); })(t0));
    await nap(${PAUSE});
  };
  await nap(300);
  for (const y of stops) await go(y);
  /* si la página creció mientras se recorría, se sigue hasta el nuevo final */
  for (let i = 0; i < 5 && max() - scrollY > 4; i++) await go(max());
  return stops.length + ' (quedó a ' + Math.round(max() - scrollY) + ' px del final)';
})()`;

async function record(p) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const chrome = spawn(CHROME, ['--headless=new', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'perfil')}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {} await sleep(200); }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0, recording = false, armed = false; const pend = new Map(), frames = [];
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); return; }
    if (armed && d.method === 'Page.lifecycleEvent' && d.params.name === 'firstContentfulPaint') recording = true;
    if (d.method === 'Page.screencastFrame') {
      send('Page.screencastFrameAck', { sessionId: d.params.sessionId });
      if (!recording) return;
      const file = path.join(tmp, `f${String(frames.length).padStart(5, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(d.params.data, 'base64'));
      frames.push({ file, t: d.params.metadata.timestamp });
    }
  };
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  /* 1ª vuelta, sin grabar: deja todo en caché para que la grabación no arranque trabada */
  await send('Page.navigate', { url: p.url });
  await sleep(6000);
  await ev("(async()=>{const nap=m=>new Promise(r=>setTimeout(r,m)); document.documentElement.style.scrollBehavior='auto'; for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight){scrollTo(0,y); await nap(200);} scrollTo(0,0); try{sessionStorage.clear(); localStorage.clear();}catch(e){}})()");
  BARRA.previa = await ev("(async()=>{const nap=m=>new Promise(r=>setTimeout(r,m)); scrollTo(0,innerHeight); await nap(600); const h=Math.max(0,...[...document.querySelectorAll('header, nav, [class*=nav], [class*=header]')].map(e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect(); return (c.position==='fixed'||c.position==='sticky')&&c.visibility!=='hidden'&&+c.opacity>.5&&r.width>innerWidth*.8&&r.top<8&&r.height<140?r.bottom:0})); scrollTo(0,0); return Math.round(h)})()") || 0;
  if (PLAN) {
    const dir = path.join(process.env.PLAN_DIR || os.tmpdir(), 'plan'); fs.mkdirSync(dir, { recursive: true });
    const plan = {};
    for (const ruta of ['/', ...(PAGINAS[slug(p)] || [])]) {
      if (ruta !== '/') { await send('Page.navigate', { url: new URL(ruta, p.url).href }); await sleep(5000); }
      const lista = JSON.parse(await ev(TOUR(ruta === '/' ? AJUSTES[slug(p)] : null, null, true)));
      plan[ruta] = lista;
      let y0 = 0, n = 0;
      for (const y of [0, ...lista]) {
        await ev(`new Promise(res=>{document.documentElement.style.scrollBehavior='auto';const a=${y0},b=${y},ms=Math.max(1,Math.abs(b-a)/${SPEED}*1000),t0=performance.now();(function s(t){const k=Math.min(1,Math.max(0,(t-t0)/ms));scrollTo(0,a+(b-a)*k);k<1?requestAnimationFrame(s):setTimeout(res,1800)})(t0)})`);
        const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
        fs.writeFileSync(path.join(dir, `${slug(p)}_${ruta.replace(/\W+/g, '-')}_${String(n++).padStart(2, '0')}_${y}.jpg`), Buffer.from(shot.result.data, 'base64'));
        y0 = y;
      }
    }
    fs.writeFileSync(path.join(dir, slug(p) + '.json'), JSON.stringify(plan));
    ws.close(); chrome.kill(); console.log('plan', slug(p), JSON.stringify(plan)); return;
  }
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(500);
  /* 2ª vuelta, grabando desde la primera pintura: se ve el loader del sitio */
  const suelta = (A_MANO[slug(p)] || {});
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LENTO });
  await send('Animation.enable');
  await send('Animation.setPlaybackRate', { playbackRate: 1 / K });
  await send('Page.setLifecycleEventsEnabled', { enabled: true });
  await send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 2, maxWidth: W, maxHeight: H });
  armed = true;
  await send('Page.navigate', { url: p.url });
  for (let i = 0; i < 50 && !recording; i++) await sleep(100);
  recording = true;
  /* esperar a que el loader se vaya */
  await sleep(1200 * K);
  await ev("(async()=>{const nap=m=>new Promise(r=>setTimeout(r,m)); const tapa=()=>[...document.querySelectorAll('body *')].some(e=>{if(!/load|splash|intro|curtain|cortina|preload|boot/i.test(e.id+' '+(e.getAttribute('class')||'')))return false; const c=getComputedStyle(e), r=e.getBoundingClientRect(); return c.position==='fixed'&&c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>.05&&r.width>innerWidth*.9&&r.height>innerHeight*.9&&r.top<innerHeight*.5&&r.bottom>innerHeight*.5;}); for(let i=0;i<60&&tapa();i++) await nap(150); await nap(1100); await nap(400);})()");
  const cargas = [[0, frames.length]]; // tramos de carga: ahí ningún cuadro quieto dura de más
  /* cursor visible + interacciones */
  const hechas = new Set(), faltan = [];
  const mouse = async (type, x, y, extra = {}) => { const r = await send('Input.dispatchMouseEvent', { type, x, y, ...extra }); if (process.env.DEBUG_CLIC && r.error && type !== 'mouseMoved') console.log('    ERROR CDP', type, JSON.stringify(r.error)); return r; };
  let cx = W * .72, cy = H * .7;
  const cursor = () => CURSOR_DEL_SITIO.has(slug(p)) ? null : ev(CURSOR_FLECHA);
  const mover = async (x, y, ms = 450, extra = {}) => { const x0 = cx, y0 = cy, n = Math.round(ms * K / 33); for (let i = 1; i <= n; i++) { const k = (1 - Math.cos(Math.PI * i / n)) / 2; cx = x0 + (x - x0) * k; cy = y0 + (y - y0) * k; await mouse('mouseMoved', cx, cy, extra); await sleep(30); } };
  const buscar = (sel, texto, n, traer) => ev(`(async()=>{const t=${JSON.stringify(texto || '')};const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetWidth>6&&getComputedStyle(e).visibility!=='hidden'&&(!t||(t.length<3?e.textContent.trim()===t:(e.textContent+' '+(e.getAttribute('aria-label')||'')).toLowerCase().includes(t.toLowerCase()))));const e=l[Math.min(${n || 0},l.length-1)];if(!e)return null;let r=e.getBoundingClientRect();if(${!!traer}&&(r.top<60||r.bottom>innerHeight)){e.scrollIntoView({block:'center',behavior:'smooth'});await new Promise(s=>setTimeout(s,900));r=e.getBoundingClientRect();}const x=r.left+r.width/2,y=r.top+r.height/2;return (${!!traer}||(x>0&&x<innerWidth&&y>50&&y<innerHeight))?[x,y]:null})()`);
  const boton = async (tipo, extra = {}) => mouse(tipo, cx, cy, { button: 'left', clickCount: 1, ...extra });
  async function interactuar() {
    for (const [i, bloque] of (INTERACCIONES[slug(p)] || []).entries()) {
      if (hechas.has(i) || !(await buscar(bloque.en, bloque.texto, 0, false))) continue;
      hechas.add(i);
      for (const [accion, a, b, c] of bloque.pasos) {
        if (accion === 'espera') await sleep(espera(a) * 1000 * K);
        else if (accion === 'mover') await mover(a, b, 900);
        else if (accion === 'deslizar') { const pt = await buscar(a, '', 0, true); if (!pt) { faltan.push('deslizar ' + a); continue; } await mover(pt[0], pt[1], 700); await boton('mousePressed'); await sleep(120 * K); await mover(pt[0] + b, pt[1] + (c || 0), 1000, { button: 'left', buttons: 1 }); await boton('mouseReleased'); }
        else if (accion === 'pasar') { const pt = await buscar(a, b, c, true); if (process.env.DEBUG_CLIC) console.log('  pasar', a, b || '', c || 0, '->', pt ? pt.map(Math.round).join(',') : 'NO'); if (!pt) faltan.push('pasar ' + a + ' ' + (b || '') + ' #' + (c || 0)); else await mover(pt[0], pt[1], 550); }
        else if (accion === 'bajar') await ev(`new Promise(res=>{const y0=scrollY,t0=performance.now();(function s(){const k=Math.min(1,(performance.now()-t0)/${b * 1000});scrollTo(0,y0+${a}*k);k<1?requestAnimationFrame(s):res()})()})`);
        else {
          const pt = await buscar(a, b, accion === 'clic' ? c : 0, true);
          if (process.env.DEBUG_CLIC) console.log('  paso', accion, a, b || '', '->', pt ? pt.map(Math.round).join(',') : 'NO');
          if (!pt) { faltan.push(a + ' ' + (b || '')); continue; }
          if (process.env.DEBUG_CLIC) await ev("(()=>{window.__ev=[];['pointerdown','mousedown','mouseup','click'].forEach(t=>document.addEventListener(t,e=>window.__ev.push(t+':'+e.target.tagName+(e.isTrusted?'':'(sintético)')),true))})()");
          if (accion === 'clic') await ev("window.__clk=0;if(!window.__clkL){window.__clkL=1;document.addEventListener('click',()=>window.__clk++,true)}");
          await mover(pt[0], pt[1]); await boton('mousePressed'); await sleep(110 * K);
          if (accion === 'arrastrar') { const d = await buscar(c, '', 0, false); if (d) await mover(d[0], d[1], 900, { button: 'left', buttons: 1 }); }
          await boton('mouseReleased');
          if (accion === 'clic') { await sleep(150 * K); if (!(await ev('window.__clk'))) { const r = await ev(`(()=>{const e=document.elementFromPoint(${Math.round(cx)},${Math.round(cy)});const t=e&&e.closest('button,a,[role=button],input,label,select,summary');if(t){t.click();return 1}return 0})()`); if (process.env.DEBUG_CLIC) console.log('    el clic no llegó; se activó por código:', r); } }
          if (process.env.DEBUG_CLIC) { await sleep(700 * K); console.log('    eventos:', await ev('(window.__ev||[]).join(" ")'), '|', 'bajo el cursor:', await ev(`(()=>{const e=document.elementFromPoint(${Math.round(cx)},${Math.round(cy)});return (e?e.tagName+'.'+String(e.className).slice(0,40):'nada')+' | modal abierto: '+!!document.querySelector('.modal-backdrop.is-visible')+' | hash: '+location.hash})()`)); }
        }
      }
      await sleep(300 * K);
    }
  }
  const bajarA = (y) => ev(`(async()=>{const nap=m=>new Promise(r=>setTimeout(r,m)); document.documentElement.style.scrollBehavior='auto'; const from=scrollY, y=Math.min(${y}, document.documentElement.scrollHeight-innerHeight), ms=Math.abs(y-from)/${SPEED}*1000, t0=performance.now(); if(ms>0) await new Promise(res=>(function s(){const k=Math.min(1,(performance.now()-t0)/ms); scrollTo(0,from+(y-from)*k); k<1?requestAnimationFrame(s):res()})()); await nap(${PAUSE});})()`);
  /* sitios con efectos que siguen al mouse (brillo, parallax, cursor propio): en cada parada el cursor da una vuelta */
  const paseo = async () => { if (!PASEO.has(slug(p))) return; await mover(W * .28, H * .42, 500); await mover(W * .72, H * .58, 550); await mover(W * .5, H * .4, 500); };
  async function recorrer(adj, fijas) {
    await cursor();
    const lista = JSON.parse(await ev(TOUR(adj, fijas, true)));
    await interactuar(); await paseo();
    for (const y of lista) { await bajarA(y); await interactuar(); await paseo(); }
    await bajarA(1e9);
    return lista.length;
  }
  let stops = await recorrer(AJUSTES[slug(p)], suelta['/']);
  for (const ruta of PAGINAS[slug(p)] || []) {
    const desde = frames.length;
    await send('Page.navigate', { url: new URL(ruta, p.url).href });
    await send('Animation.setPlaybackRate', { playbackRate: 1 / K });
    await sleep(3000 * K);
    cargas.push([desde, frames.length]);
    stops += ' + ' + await recorrer(null, suelta[ruta]);
  }
  const end = Date.now() / 1000;
  await send('Page.stopScreencast');
  recording = false; ws.close(); chrome.kill();

  const list = frames.map((f, i) => `file '${f.file.replace(/\\/g, '/')}'\nduration ${Math.min(cargas.some(([a, b]) => i >= a && i < b) ? 0.9 : 99, Math.max(0.001, (i + 1 < frames.length ? frames[i + 1].t : Math.max(end, f.t + 1)) - f.t) / K).toFixed(4)}`).join('\n') + `\nfile '${frames[frames.length - 1].file.replace(/\\/g, '/')}'\n`;
  fs.writeFileSync(path.join(tmp, 'lista.txt'), list);
  const out = path.join(root, 'img/proyectos/video', slug(p) + '.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'lista.txt'), '-vf', 'fps=30,scale=1080:726', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  await sleep(500);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  console.log(r.status === 0 ? 'ok' : 'FALLÓ', slug(p), `paradas: ${stops}`, `cuadros: ${frames.length}`, faltan.length ? 'NO ENCONTRADO: ' + faltan.join(' | ') : '', `${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
}

for (const p of PROYECTOS) {
  if (!p.url || (only.length && !only.includes(slug(p)))) continue;
  try { await record(p); } catch (e) { console.log('FALLÓ', slug(p), e.message); }
}
