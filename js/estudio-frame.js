/* ═══════════════════════════════════════════════
   /estudio - encuadre de fotos
   Como el recorte de Instagram: se elige el formato (3:4, 4:5, cuadrado,
   horizontal, 9:16 para historias), se mueve la foto arrastrándola, se
   hace zoom, y se elige si llena todo el cuadro o entra entera con un
   color de fondo. Devuelve un JPG ya encuadrado, listo para subir.
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  const $ = id => document.getElementById(id);
  const FORMATS = {
    '3:4':    [1080, 1440, '3:4 · Feed (como las publis)'],
    '4:5':    [1080, 1350, '4:5 · Feed vertical'],
    '1:1':    [1080, 1080, '1:1 · Cuadrado'],
    '1.91:1': [1080, 566,  '1,91:1 · Horizontal'],
    '9:16':   [1080, 1920, '9:16 · Historia / Reel'],
  };
  const BGS = [['#FFFFFF', 'blanco'], ['#FAFAF8', 'crema'], ['#0D0D0D', 'negro'], ['#A9ED4C', 'verde']];

  let st = null;

  function loadImage(blob){
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(blob);
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('No pude abrir la imagen'));
      i.src = url;
    });
  }

  // Dibuja la foto en el cuadro de W x H, escalado por k (para la vista previa)
  function render(ctx, k, W, H){
    ctx.save(); ctx.scale(k, k);
    ctx.fillStyle = st.bg; ctx.fillRect(0, 0, W, H);
    const iw = st.img.naturalWidth, ih = st.img.naturalHeight;
    const base = st.mode === 'fill' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
    const s = base * st.zoom, w = iw * s, h = ih * s;
    ctx.drawImage(st.img, (W - w) / 2 + st.ox, (H - h) / 2 + st.oy, w, h);
    ctx.restore();
  }

  function draw(){
    const [W, H] = FORMATS[st.fmt];
    const cv = $('frCanvas');
    const pw = Math.min(340, Math.round(window.innerHeight * 0.52 * W / H));
    cv.width = pw; cv.height = Math.round(pw * H / W);
    render(cv.getContext('2d'), cv.width / W, W, H);
    $('frInfo').textContent = `${W} × ${H} px`;
  }

  function reset(){ st.zoom = 1; st.ox = 0; st.oy = 0; $('frZoom').value = 1; draw(); }

  function setMode(mode){
    st.mode = mode;
    document.querySelectorAll('[data-frmode]').forEach(b => b.classList.toggle('is-on', b.dataset.frmode === mode));
    reset();
  }

  function close(){ $('frame').hidden = true; st = null; if($('modal').hidden && $('preview').hidden) document.body.classList.remove('es-noscroll'); }

  async function open(opts){
    let img;
    try{ img = await loadImage(opts.blob); }catch(e){ opts.onError && opts.onError(e); return; }
    const tall = opts.kind === 'story' || opts.kind === 'reel';
    const cover = opts.kind === 'cover';
    st = { img, fmt: cover ? '1:1' : (opts.kind === 'reelcover' ? '9:16' : (opts.fmt || (tall ? '9:16' : '3:4'))), mode: 'fill', zoom: 1, ox: 0, oy: 0, bg: '#FFFFFF', onApply: opts.onApply };
    $('frFormat').innerHTML = Object.entries(FORMATS).map(([k, v]) => `<option value="${k}"${k === st.fmt ? ' selected' : ''}>${v[2]}</option>`).join('');
    $('frBgs').innerHTML = BGS.map(([c, n], i) => `<button type="button" class="es-sw${i === 0 ? ' is-on' : ''}" data-bg="${c}" style="background:${c}" title="${n}" aria-label="Fondo ${n}"></button>`).join('');
    $('frZoom').value = 1;
    $('frFormat').closest('.es-field').hidden = cover || opts.kind === 'reelcover';
    $('frCanvas').classList.toggle('is-circle', cover);
    document.querySelectorAll('[data-frmode]').forEach(b => b.classList.toggle('is-on', b.dataset.frmode === 'fill'));
    $('frame').hidden = false; document.body.classList.add('es-noscroll');
    draw();
  }

  function init(){
    $('frFormat').addEventListener('change', e => { st.fmt = e.target.value; reset(); });
    $('frZoom').addEventListener('input', e => { st.zoom = parseFloat(e.target.value); draw(); });
    document.querySelectorAll('[data-frmode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.frmode)));
    $('frBgs').addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if(!b) return;
      st.bg = b.dataset.bg; $('frBgs').querySelectorAll('.es-sw').forEach(x => x.classList.toggle('is-on', x === b)); draw();
    });
    $('frReset').addEventListener('click', reset);
    document.querySelectorAll('[data-frclose]').forEach(el => el.addEventListener('click', close));

    // Arrastrar la foto
    const cv = $('frCanvas');
    let drag = false;
    cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); cv.classList.add('is-drag'); });
    cv.addEventListener('pointerup', () => { drag = false; cv.classList.remove('is-drag'); });
    cv.addEventListener('pointermove', e => {
      if(!drag || !st) return;
      const [W] = FORMATS[st.fmt]; const k = W / cv.clientWidth;
      st.ox += e.movementX * k; st.oy += e.movementY * k; draw();
    });
    cv.addEventListener('wheel', e => {
      if(!st) return; e.preventDefault();
      st.zoom = Math.min(3, Math.max(0.4, st.zoom + (e.deltaY < 0 ? 0.08 : -0.08)));
      $('frZoom').value = st.zoom; draw();
    }, { passive: false });

    $('frApply').addEventListener('click', async () => {
      if(!st) return;
      const [W, H] = FORMATS[st.fmt];
      const out = document.createElement('canvas'); out.width = W; out.height = H;
      render(out.getContext('2d'), 1, W, H);
      const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', 1));
      const cb = st.onApply, info = { w: W, h: H, fmt: st.fmt };
      close();
      cb && cb(blob, info);
    });
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('frame').hidden) close(); });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.EstudioFrame = { open };
})();
