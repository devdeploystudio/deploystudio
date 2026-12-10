/* ═══════════════════════════════════════════════
   /estudio - historias destacadas del perfil.
   Instagram no las entrega por la API, así que se cargan a mano: nombre e
   imágenes (la primera es la portada). Se ven como en el perfil y al tocar
   una se pasan sus historias. No cambia nada en Instagram.
   Usa window.Estudio (definido en js/estudio.js).
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  const E = () => window.Estudio;
  const $ = id => document.getElementById(id);
  const esc = s => E().esc(s);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'h' + Date.now() + Math.random().toString(16).slice(2));
  const MAX_SLIDES = 30;

  let list = [], view = null, editing = null, busy = false;

  /* ───────────── fila de círculos ───────────── */

  function render(){
    const box = $('highlights'); if(!box) return;
    box.innerHTML = list.map(h => `<button type="button" class="es-story es-story--hl" data-hl="${esc(h.id)}" draggable="true">
        <span class="es-story__ring">${h.cover ? `<img src="${esc(h.cover)}" alt="" draggable="false" />` : '<i></i>'}</span>
        <span class="es-story__label">${esc(h.name)}</span></button>`).join('') +
      '<button type="button" class="es-story es-story--new" id="hlNew"><span class="es-story__ring">+</span><span class="es-story__label mono">destacada</span></button>';
    $('hlNew').addEventListener('click', () => edit(null));

    let from = null;
    box.querySelectorAll('[data-hl]').forEach(b => {
      b.addEventListener('click', () => open(b.dataset.hl));
      // arrastrar para ordenarlas como en el perfil
      b.addEventListener('dragstart', e => { from = b.dataset.hl; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', from); });
      b.addEventListener('dragover', e => { if(from) e.preventDefault(); });
      b.addEventListener('drop', async e => {
        e.preventDefault();
        const a = list.findIndex(h => h.id === from), z = list.findIndex(h => h.id === b.dataset.hl); from = null;
        if(a < 0 || z < 0 || a === z) return;
        const [item] = list.splice(a, 1); list.splice(z, 0, item); render();
        try{ await E().api.hlOrder(list.map(h => h.id)); }catch(err){ E().toast(err.message, true); load(); }
      });
    });
  }

  async function load(){
    try{ list = (await E().api.hlList()).list || []; }catch{ /* Worker sin la ruta todavía */ }
    render();
  }

  /* ───────────── visor ───────────── */

  async function open(id){
    const h = list.find(x => x.id === id); if(!h) return;
    try{
      const d = await E().api.hlGet(id);
      view = { id, name: h.name, cover: h.cover, slides: d.slides || [], i: 0 };
      $('hlView').hidden = false; document.body.classList.add('es-noscroll');
      paint();
    }catch(e){ E().toast(e.message, true); }
  }

  function paint(){
    if(!view) return;
    const n = view.slides.length;
    $('hlTitle').textContent = view.name;
    $('hlImg').src = view.slides[view.i] || '';
    $('hlBars').innerHTML = view.slides.map((_, i) => `<i class="${i <= view.i ? 'is-on' : ''}"></i>`).join('');
    $('hlPrev').hidden = view.i === 0;
    $('hlNext').hidden = view.i >= n - 1;
  }

  const step = d => { if(!view) return; view.i = Math.max(0, Math.min(view.slides.length - 1, view.i + d)); paint(); };
  function closeView(){ $('hlView').hidden = true; view = null; document.body.classList.remove('es-noscroll'); }

  /* ───────────── editor ───────────── */

  function edit(id, current){
    editing = id ? { id, name: current.name, cover: current.cover || '', slides: current.slides.slice(), isNew: false } : { id: uid(), name: '', cover: '', slides: [], isNew: true };
    $('hlEdTitle').textContent = id ? 'Editar destacada' : 'Nueva destacada';
    $('hlName').value = editing.name;
    $('hlDelete').hidden = !id;
    status('');
    paintCover();
    paintSlides();
    $('hlEdit').hidden = false; document.body.classList.add('es-noscroll');
  }
  function closeEdit(){ $('hlEdit').hidden = true; editing = null; document.body.classList.remove('es-noscroll'); }

  function status(text){ const s = $('hlStatus'); s.hidden = !text; s.textContent = text; s.className = 'es-status mono is-error'; }

  function paintSlides(){
    const box = $('hlSlides');
    box.innerHTML = editing.slides.map((s, i) => `<div class="es-hlslide" draggable="true" data-i="${i}">
      <img src="${esc(s)}" alt="" draggable="false" />
      <button type="button" data-rm="${i}" aria-label="Quitar">✕</button></div>`).join('');
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { editing.slides.splice(+b.dataset.rm, 1); paintSlides(); }));
    let from = null;
    box.querySelectorAll('.es-hlslide').forEach(el => {
      el.addEventListener('dragstart', e => { from = +el.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); });
      el.addEventListener('dragover', e => { if(from != null) e.preventDefault(); });
      el.addEventListener('drop', e => {
        if(from == null) return;
        e.preventDefault();
        const [item] = editing.slides.splice(from, 1); editing.slides.splice(+el.dataset.i, 0, item); from = null; paintSlides();
      });
    });
  }

  // Recorta al centro en un cuadrado (para la portada cuando no se eligió una)
  function square(src){
    const S = 240, c = document.createElement('canvas'); c.width = S; c.height = S;
    const r = Math.max(S / src.width, S / src.height);
    c.getContext('2d').drawImage(src, (S - src.width * r) / 2, (S - src.height * r) / 2, src.width * r, src.height * r);
    return c.toDataURL('image/jpeg', 0.85);
  }
  // Achica las historias sin recortarlas: conservan su proporción
  function fit(src){
    const k = Math.min(1, 540 / src.width, 960 / src.height);
    const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  }
  const bitmap = async url => createImageBitmap(await (await fetch(url)).blob());

  /* ── portada (el círculo): cuadrada, aparte de las historias ── */
  function paintCover(){
    $('hlCoverImg').innerHTML = editing.cover ? `<img src="${esc(editing.cover)}" alt="" />` : '';
    $('hlCoverAdjust').hidden = !editing.coverSrc && !editing.cover;
  }

  function frameCover(blob){
    window.EstudioFrame.open({
      blob, kind: 'cover',
      onError: err => status(err.message),
      async onApply(out){
        if(!editing) return;
        editing.cover = square(await createImageBitmap(out)); paintCover();
        document.body.classList.add('es-noscroll');
      },
    });
  }

  async function addImages(files){
    if(!editing) return;
    busy = true;
    for(const f of files){
      if(!f.type.startsWith('image/')){ status('Solo imágenes (de un video, subí una captura).'); continue; }
      if(editing.slides.length >= MAX_SLIDES){ status(`Como máximo ${MAX_SLIDES} imágenes.`); break; }
      try{ editing.slides.push(fit(await createImageBitmap(f))); paintSlides(); }
      catch{ status('No pude abrir ' + f.name); }
    }
    busy = false;
  }

  async function submit(ev){
    ev.preventDefault(); if(!editing || busy) return;
    const name = $('hlName').value.trim();
    if(!name) return status('Ponele un nombre.');
    if(!editing.slides.length) return status('Sumá al menos una imagen.');
    try{
      const cover = editing.cover || square(await bitmap(editing.slides[0]));
      await E().api.hlSave({ id: editing.id, name, cover, slides: editing.slides });
      closeEdit(); await load(); E().toast('Destacada guardada');
    }catch(e){ status(e.message === 'No encontrado' ? 'Falta pegar el Worker nuevo en Cloudflare para poder guardar destacadas.' : e.message); }
  }

  function init(){
    $('hlPrev').addEventListener('click', () => step(-1));
    $('hlNext').addEventListener('click', () => step(1));
    $('hlImg').addEventListener('click', () => view && view.i < view.slides.length - 1 ? step(1) : closeView());
    $('hlEditBtn').addEventListener('click', () => { const v = view; closeView(); edit(v.id, v); });
    document.querySelectorAll('[data-hlclose]').forEach(el => el.addEventListener('click', closeView));
    document.querySelectorAll('[data-hledclose]').forEach(el => el.addEventListener('click', closeEdit));
    $('hlInput').addEventListener('change', e => { addImages([...e.target.files]); e.target.value = ''; });
    $('hlForm').addEventListener('submit', submit);
    $('hlCoverInput').addEventListener('change', e => {
      const f = e.target.files[0]; e.target.value = '';
      if(!f || !editing) return;
      if(!f.type.startsWith('image/')) return status('La portada tiene que ser una imagen.');
      editing.coverSrc = f; frameCover(f);
    });
    $('hlCoverAdjust').addEventListener('click', async () => {
      if(editing) frameCover(editing.coverSrc || await (await fetch(editing.cover)).blob());
    });
    $('hlDelete').addEventListener('click', async () => {
      if(!editing || !(await EstudioAsk({ title: '¿Borrar esta destacada?', text: 'Se borra solo del estudio. En Instagram no se toca.', ok: 'Borrar', danger: true }))) return;
      try{ await E().api.hlDel(editing.id); closeEdit(); await load(); E().toast('Destacada borrada'); }catch(e){ status(e.message); }
    });
    document.addEventListener('keydown', e => {
      if(e.key === 'Escape' && $('frame').hidden){ if(view) closeView(); else if(editing) closeEdit(); }
      if(view && e.key === 'ArrowRight') step(1);
      if(view && e.key === 'ArrowLeft') step(-1);
    }, true);
    load();
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
