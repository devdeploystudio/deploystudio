/* ═══════════════════════════════════════════════
   /estudio - pestaña Notas: papelitos de colores para dejarnos mensajes.
   Cada nota puede tener autor (Nacho / Maru), una fecha (se ve en el
   calendario) y una publicación (se ve en su vista previa).
   Usa window.Estudio (definido en js/estudio.js).
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  const E = () => window.Estudio;
  const $ = id => document.getElementById(id);
  const esc = s => E().esc(s);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'n' + Date.now() + Math.random().toString(16).slice(2));
  const COLORS = [['yellow', 'amarillo'], ['green', 'verde'], ['cream', 'crema'], ['black', 'negro']];
  const AUTHOR_KEY = 'estAuthor';

  const F = { show: 'pending', author: '', kind: '' };
  let editing = null, kindSel = 'general';

  const notes = () => E().state.notes || [];
  const find = id => notes().find(n => n.id === id);
  // Un leve giro distinto para cada papelito, siempre el mismo para la misma nota
  const tilt = id => { let h = 0; for(const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 5) - 2) * 0.7; };

  function dayText(key){
    if(!key) return '';
    const [y, m, d] = key.split('-').map(Number);
    return `${d} ${E().MESES[m - 1].slice(0, 3)}`;
  }

  /* ───────────── tablero ───────────── */

  function render(){
    const root = $('notesBoard'); if(!root) return;
    let list = notes().slice();
    if(F.show === 'pending') list = list.filter(n => !n.done);
    if(F.show === 'done') list = list.filter(n => n.done);
    if(F.author) list = list.filter(n => n.author === F.author);
    if(F.kind === 'general') list = list.filter(n => !n.postId);
    if(F.kind === 'post') list = list.filter(n => n.postId);
    list.sort((a, b) => (a.done - b.done) || (b.updatedAt - a.updatedAt));

    root.innerHTML = list.length ? list.map(n => `
      <article class="es-sticky es-sticky--${n.color}${n.done ? ' is-done' : ''}" data-id="${esc(n.id)}" style="--tilt:${tilt(n.id)}deg" tabindex="0">
        <p class="es-sticky__text">${esc(n.text)}</p>
        ${E().postChip(n.postId)}
        <footer class="es-sticky__foot mono">
          ${n.author ? `<b>${esc(n.author)}</b>` : ''}
          ${n.date ? `<span>${esc(dayText(n.date))}</span>` : ''}
          <label class="es-sticky__done" title="Marcar como hecha"><input type="checkbox" ${n.done ? 'checked' : ''} data-done="${esc(n.id)}" /> hecha</label>
        </footer>
      </article>`).join('') : `<p class="es-empty mono">${F.show === 'pending' && !F.author && !F.kind ? 'No hay notas pendientes. Dejá la primera con “+ Nota”.' : 'No hay notas con ese filtro.'}</p>`;

    root.querySelectorAll('.es-sticky').forEach(el => {
      el.addEventListener('click', ev => { if(ev.target.closest('.es-sticky__done')) return; edit(el.dataset.id); });
      el.addEventListener('keydown', ev => { if(ev.key === 'Enter' && ev.target === el) edit(el.dataset.id); });
    });
    root.querySelectorAll('[data-done]').forEach(cb => cb.addEventListener('change', async () => {
      const n = find(cb.dataset.done); if(!n) return;
      try{ await save(Object.assign({}, n, { done: cb.checked })); }catch(err){ E().toast(err.message, true); }
      E().renderAll();
    }));
  }

  async function save(n){
    await E().api.noteSave(n);
    const arr = notes().filter(x => x.id !== n.id);
    E().state.notes = [Object.assign({}, n, { updatedAt: Date.now(), createdAt: n.createdAt || Date.now() }), ...arr];
  }

  /* ───────────── editor ───────────── */

  function edit(id, preset){
    const base = id ? find(id) : null;
    const pre = Object.assign({}, preset || {}); const preTitle = pre._title; delete pre._title; delete pre.kind;
    editing = base ? Object.assign({}, base) : Object.assign({ id: uid(), text: '', color: 'yellow', author: localStorage.getItem(AUTHOR_KEY) || '', date: '', postId: '', done: false, isNew: true }, pre);
    kindSel = editing.postId ? 'post' : 'general';
    $('ntTitle').textContent = base ? 'Editar nota' : 'Nueva nota';
    $('ntText').value = editing.text;
    $('ntAuthor').value = editing.author;
    $('ntDate').value = editing.date || '';
    $('ntDone').checked = !!editing.done;
    const posts = E().state.posts.slice().sort((a, b) => (Date.parse(b.scheduledAt) || 0) - (Date.parse(a.scheduledAt) || 0));
    $('ntPost').innerHTML = '<option value="">Ninguna</option>' + posts.map(p => `<option value="${esc(p.id)}">${esc(p.title || 'Sin nombre')}${p.scheduledAt ? ' · ' + esc(dayText(p.scheduledAt.slice(0, 10))) : ''}</option>`).join('');
    // Si la publicación todavía no se guardó (se está creando), igual se puede vincular
    if(editing.postId && !posts.some(p => p.id === editing.postId)) $('ntPost').insertAdjacentHTML('beforeend', '<option value="' + esc(editing.postId) + '">' + esc(preTitle || 'Esta publicación (todavía sin guardar)') + '</option>');
    $('ntPost').value = editing.postId || '';
    setKind(kindSel);
    $('ntColors').innerHTML = COLORS.map(([c, n]) => `<button type="button" class="es-sw es-sw--${c}${c === editing.color ? ' is-on' : ''}" data-color="${c}" title="${n}" aria-label="Color ${n}"></button>`).join('');
    $('ntDelete').hidden = !base;
    $('ntStatus').hidden = true;
    $('noteModal').hidden = false; document.body.classList.add('es-noscroll');
    setTimeout(() => $('ntText').focus(), 50);
  }

  function setKind(k){
    kindSel = k;
    $('ntKind').querySelectorAll('[data-ntkind]').forEach(b => b.classList.toggle('is-on', b.dataset.ntkind === k));
    $('ntPostWrap').hidden = k !== 'post';
    paintPostPreview();
  }

  function paintPostPreview(){
    const box = $('ntPostPrev');
    const id = kindSel === 'post' ? $('ntPost').value : '';
    const p = id ? E().state.posts.find(x => x.id === id) : null;
    box.hidden = !p;
    if(!p){ box.innerHTML = ''; return; }
    box.innerHTML = `<span class="es-ntprev__img">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" />` : ''}</span>
      <span class="es-ntprev__info"><b>${esc(p.title || E().KIND_NAME[p.kind])}</b>
      <small class="mono">${esc(E().KIND_NAME[p.kind])} · ${esc(E().STATUS_NAME[p.status])}${p.scheduledAt ? ' · ' + esc(E().fmtLong(p.scheduledAt)) : ''}</small>
      <button type="button" class="es-link mono" id="ntOpenPost">Ver la publicación →</button></span>`;
    $('ntOpenPost').addEventListener('click', () => { closeEdit(); E().openPreview(p.id); });
  }

  function closeEdit(){ $('noteModal').hidden = true; editing = null; if($('modal').hidden && $('preview').hidden) document.body.classList.remove('es-noscroll'); }

  async function submit(ev){
    ev.preventDefault(); if(!editing) return;
    const text = $('ntText').value.trim();
    const st = $('ntStatus');
    if(!text){ st.hidden = false; st.className = 'es-status mono is-error'; st.textContent = 'Escribí algo en la nota.'; return; }
    if(!$('ntAuthor').value){ st.hidden = false; st.className = 'es-status mono is-error'; st.textContent = 'Elegí quién la escribe (Nacho o Maru).'; return; }
    if(kindSel === 'post' && !$('ntPost').value){ st.hidden = false; st.className = 'es-status mono is-error'; st.textContent = 'Elegí la publicación, o cambiá el tipo a General.'; return; }
    const n = Object.assign({}, editing, { text, author: $('ntAuthor').value, date: $('ntDate').value, postId: kindSel === 'post' ? $('ntPost').value : '', done: $('ntDone').checked });
    delete n.isNew;
    localStorage.setItem(AUTHOR_KEY, n.author);
    try{ await save(n); closeEdit(); E().renderAll(); E().toast('Nota guardada'); }
    catch(err){ st.hidden = false; st.className = 'es-status mono is-error'; st.textContent = err.message; }
  }

  async function remove(){
    if(!editing || editing.isNew || !(await EstudioAsk({ title: '¿Borrar esta nota?', ok: 'Borrar', danger: true }))) return;
    try{
      await E().api.noteDel(editing.id);
      E().state.notes = notes().filter(n => n.id !== editing.id);
      closeEdit(); E().renderAll(); E().toast('Nota borrada');
    }catch(err){ E().toast(err.message, true); }
  }

  function init(){
    $('newNote').addEventListener('click', () => edit(null));
    $('ntFilter').addEventListener('change', e => { F.show = e.target.value; render(); });
    $('ntPost').addEventListener('change', paintPostPreview);
    $('ntFilterKind').addEventListener('change', e => { F.kind = e.target.value; render(); });
    $('ntKind').addEventListener('click', e => { const b = e.target.closest('[data-ntkind]'); if(b) setKind(b.dataset.ntkind); });
    $('ntFilterAuthor').addEventListener('change', e => { F.author = e.target.value; render(); });
    $('noteForm').addEventListener('submit', submit);
    $('ntDelete').addEventListener('click', remove);
    $('ntColors').addEventListener('click', e => {
      const b = e.target.closest('[data-color]'); if(!b || !editing) return;
      editing.color = b.dataset.color; $('ntColors').querySelectorAll('.es-sw').forEach(x => x.classList.toggle('is-on', x === b));
    });
    document.querySelectorAll('[data-nclose]').forEach(el => el.addEventListener('click', closeEdit));
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('noteModal').hidden) closeEdit(); });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.EstudioNotes = { render, edit };
})();
