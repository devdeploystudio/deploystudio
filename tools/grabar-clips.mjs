// Videitos cortos de una función de un sitio (con cursor visible haciendo clic).
// Uso (desde la carpeta Web): node tools/grabar-clips.mjs            -> todos
//                             node tools/grabar-clips.mjs nativa-7   -> solo ese
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).replace(/%20/g, ' '), '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1360, H = 900;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const G = 'https://devdeploystudio.github.io';
const MM = 'https://marumungo.github.io/Portfolio/';

/* pasos: ['ver', selector] baja hasta ahí · ['clic', selector, texto?, n?] · ['bajar', px, segundos] · ['arrastrar', selector, dx, dy, n?] · ['espera', s] */
const CLIPS = {
  'marumungo-7': { url: MM, pasos: [['espera', 1], ['clic', '.navbar__lang-option', 'EN'], ['espera', 2.5], ['clic', '.navbar__lang-option', 'ES'], ['espera', 2]] },
  'marumungo-8': { url: MM, pasos: [['espera', 1], ['ver', '.home__featured-all'], ['espera', 1], ['clic', '.home__featured-all'], ['espera', 2.5], ['bajar', 500, 2.5], ['espera', 1], ['bajar', -500, 1.2], ['clic', '.projects__grid .card'], ['espera', 2.5], ['bajar', 800, 4], ['espera', 2]] },
  'belfast-11': { url: 'https://belfastcm.com/que-hacemos', pasos: [['bajar', 1100, 1.5], ['espera', .5], ['bajar', 900, 2.5], ['espera', 3.5], ['bajar', -1800, 3], ['espera', 2], ['bajar', 1800, 3], ['espera', 3]] },
  'nativa-7': { url: G + '/nativa-vivero/', pasos: [['ver', '.buscador-opt'], ['espera', 1], ['clic', '.buscador-opt', 'Media'], ['espera', .6], ['clic', '.buscador-opt', 'Poco'], ['espera', .6], ['clic', '#buscador-mascota'], ['espera', 3.5], ['clic', '.buscador-opt', 'Mucha'], ['espera', 3]] },
  'brasa-6': { url: G + '/brasa-parrilla/', pasos: [['espera', 2], ['mover', 250, 200], ['mover', 1150, 650], ['mover', 800, 300], ['espera', .5], ['clic', '.fd img[src*=tomates]'], ['espera', .5], ['clic', '.fd img[src*=provoleta]'], ['espera', .5], ['clic', '.fd img[src*=vermu]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['clic', '.fd img[src*=chorizo]'], ['espera', .5], ['espera', 3]] },
  'noema-7': { url: G + '/noema-indumentaria/pages/tienda/productos.html', pasos: [['espera', 1], ['bajar', 260, 1], ['clic', 'button', 'Mujer'], ['espera', 2], ['clic', 'button', 'Accesorios'], ['espera', 2], ['clic', 'button', 'Hombre'], ['espera', 1.5], ['bajar', 500, 2], ['espera', 1]] },
  'bloom-7': { url: G + '/bloom-producto/', pasos: [['ver', '.tone'], ['espera', 1], ['clic', '.tone', 'Durazno'], ['espera', 2], ['clic', '.tone', 'Coral'], ['espera', 2], ['clic', '.tone', 'Frutos'], ['espera', 2]] },
  'portfolio-7': { url: G + '/portfolio/', pasos: [['ver', '.work-card'], ['espera', 2], ['clic', '.work-card'], ['espera', 2], ['clic', '#lightboxNext'], ['espera', 1.5], ['clic', '#lightboxNext'], ['espera', 1.5], ['clic', '#lightboxClose'], ['espera', 1]] },
  'terra-7': { url: G + '/terra-arquitectura/', pasos: [['espera', 2.5], ['ver', '.h-scroll'], ['espera', 1], ['bajar', 2600, 7], ['espera', 1.5]] },
};

async function record(name, clip) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
  const port = 9900 + Math.floor(Math.random() * 90);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'perfil')}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
    const x0 = cx, y0 = cy, n = Math.max(2, Math.round(ms / 25));
    for (let i = 1; i <= n; i++) { const k = (1 - Math.cos(Math.PI * i / n)) / 2; cx = x0 + (x - x0) * k; cy = y0 + (y - y0) * k; await mouse('mouseMoved', cx, cy, extra); await sleep(20); }
  };
  /* centro del elemento visible que coincide (y lo trae a la pantalla si hace falta) */
  const punto = (sel, texto, n = 0) => ev(`(async()=>{const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetWidth>8&&(!${JSON.stringify(texto || '')}||e.textContent.includes(${JSON.stringify(texto || '')})));const e=l[Math.min(${n},l.length-1)];if(!e)return null;let r=e.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight){e.scrollIntoView({block:'center',behavior:'smooth'});await new Promise(s=>setTimeout(s,900));r=e.getBoundingClientRect();}return [r.left+r.width/2,r.top+r.height/2]})()`);

  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Page.navigate', { url: clip.url });
  await sleep(7000);
  await ev(`(()=>{document.getElementById('promoSkip')?.click();const c=document.createElement('div');c.id='_cur';c.style.cssText='position:fixed;left:-50px;top:-50px;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(132,230,0,.55);border:2px solid #000;z-index:2147483647;pointer-events:none;transition:transform .15s';document.documentElement.appendChild(c);addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'},true);addEventListener('mousedown',()=>c.style.transform='scale(.6)',true);addEventListener('mouseup',()=>c.style.transform='',true);})()`);
  recording = true;
  await send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H });
  for (const [accion, a, b, c, d] of clip.pasos) {
    if (accion === 'espera') await sleep(a * 1000);
    else if (accion === 'mover') await mover(a, b, 1100);
    else if (accion === 'ver') { await ev(`(()=>{const e=document.querySelector(${JSON.stringify(a)});if(e)scrollTo({top:e.getBoundingClientRect().top+scrollY-170,behavior:'smooth'})})()`); await sleep(1400); }
    else if (accion === 'bajar') await ev(`new Promise(res=>{document.documentElement.style.scrollBehavior='auto';const y0=scrollY,t0=performance.now();(function s(t){const k=Math.min(1,Math.max(0,(t-t0)/${b * 1000}));scrollTo(0,y0+${a}*k);k<1?requestAnimationFrame(s):res()})(t0)})`);
    else if (accion === 'clic') {
      const p = await punto(a, b, c); if (!p) { faltan.push(a + ' ' + (b || '')); continue; }
      await mover(p[0], p[1]); await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 }); await sleep(110); await mouse('mouseReleased', cx, cy, { button: 'left', clickCount: 1 });
    } else if (accion === 'arrastrar') {
      const p = await punto(a, '', d); if (!p) { faltan.push(a); continue; }
      await mover(p[0], p[1]); await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 });
      await mover(p[0] + b, p[1] + c, 900, { button: 'left', buttons: 1 }); await mouse('mouseReleased', cx, cy, { button: 'left', clickCount: 1 });
    }
  }
  const end = Date.now() / 1000;
  await send('Page.stopScreencast'); recording = false; ws.close(); chrome.kill();
  const q = (f) => f.replace(/\\/g, '/');
  fs.writeFileSync(path.join(tmp, 'lista.txt'), frames.map((f, i) => `file '${q(f.file)}'\nduration ${Math.max(0.001, (i + 1 < frames.length ? frames[i + 1].t : Math.max(end, f.t + .5)) - f.t).toFixed(4)}`).join('\n') + `\nfile '${q(frames[frames.length - 1].file)}'\n`);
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
