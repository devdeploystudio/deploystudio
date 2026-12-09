/* ═══════════════════════════════════════════════
   /estudio - calendario de publicaciones de Deploy
   Habla con worker/estudio.js. Con "?demo" en localhost usa datos de
   prueba guardados en el navegador, sin Worker (para ver cómo queda).
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  const WORKER_URL = 'https://estudio.contact-deploystudio.workers.dev';
  const TOKEN_KEY = 'estToken', EMAIL_KEY = 'estEmail';
  const CHUNK = 20 * 1024 * 1024;
  const DEMO = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('demo');

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now() + Math.random().toString(16).slice(2));

  const KINDS = {
    instagram: [['image','Foto'],['carousel','Carrusel'],['reel','Reel'],['story','Historia']],
    tiktok: [['video','Video']],
  };
  const KIND_NAME = { image:'Foto', carousel:'Carrusel', reel:'Reel', story:'Historia', video:'Video' };
  const STATUS_NAME = { draft:'Borrador', ready:'Lista', scheduled:'Programada', publishing:'Publicando…', published:'Publicada', failed:'Falló' };
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  // Qué le falta a una publicación. "req" impide programarla; "rec" es solo un aviso.
  const MISS_SHORT = { media: 'archivo', date: 'fecha', caption: 'texto', name: 'nombre' };
  function missingOf(p, forNow){
    const req = [], rec = [];
    const media = p.media || [];
    if(!media.length) req.push({ k: 'media', msg: 'Subir el archivo (foto o video)' });
    else if(p.kind === 'carousel' && media.length < 2) req.push({ k: 'media', msg: 'Un carrusel necesita al menos 2 piezas' });
    else if(p.kind !== 'carousel' && media.length > 1) req.push({ k: 'media', msg: 'Este tipo lleva una sola pieza (para varias, elegí Carrusel)' });
    else if((p.kind === 'reel' || p.kind === 'video') && media[0].type !== 'video') req.push({ k: 'media', msg: 'Un Reel / Video necesita un archivo de video' });
    if(!forNow){
      if(!p.scheduledAt) req.push({ k: 'date', msg: 'Elegir fecha y hora de publicación' });
      else if(Date.parse(p.scheduledAt) < Date.now() + 60000 && p.status !== 'published') req.push({ k: 'date', msg: 'La fecha ya pasó: elegí una futura o usá “Publicar ahora”' });
    }
    if(!(p.title || '').trim()) rec.push({ k: 'name', msg: 'Ponerle un nombre interno' });
    if(!(p.caption || '').trim() && p.kind !== 'story') rec.push({ k: 'caption', msg: 'Escribir el texto (caption)' });
    return { req, rec };
  }
  // Para borradores/listas: "Falta: archivo, fecha" (vacío si no falta nada o ya está en marcha)
  function missText(p){
    if(!(p.status === 'draft' || p.status === 'ready')) return '';
    const m = missingOf(p).req.filter(x => !(x.k === 'date' && p.scheduledAt)); // fecha pasada no cuenta acá
    return m.length ? 'Falta: ' + [...new Set(m.map(x => MISS_SHORT[x.k]))].join(', ') : '';
  }

  const state = {
    posts: [], feed: { items: [] }, status: null,
    view: 'feed', drafts: false, onlyLive: false,
    cal: new Date(), selDay: null, free: null, editing: null, busy: 0,
  };

  /* ───────────── API (real o demo) ───────────── */

  function goLogin(){
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(EMAIL_KEY);
    location.replace('login');
  }

  async function call(method, path, body, raw){
    const res = await fetch(WORKER_URL + path, {
      method,
      headers: Object.assign({ Authorization: 'Bearer ' + localStorage.getItem(TOKEN_KEY) },
        raw ? {} : (body ? { 'Content-Type': 'application/json' } : {})),
      body: raw ? body : (body ? JSON.stringify(body) : undefined),
    });
    if(res.status === 401){ goLogin(); throw new Error('Sesión vencida'); }
    const data = await res.json().catch(() => ({}));
    if(!res.ok) throw new Error(data.error || ('Error ' + res.status));
    return data;
  }

  const realApi = {
    plan: () => call('GET', '/plan'),
    feed: () => call('GET', '/feed'),
    status: () => call('GET', '/status'),
    sync: () => call('POST', '/sync'),
    save: post => call('POST', '/post', { post }),
    del: id => call('DELETE', '/post/' + id),
    publish: id => call('POST', '/publish/' + id),
    async upload(id, blob, onProgress, fileName){
      const n = Math.max(1, Math.ceil(blob.size / CHUNK));
      for(let i = 0; i < n; i++){
        await call('PUT', `/media/${id}/${i}`, blob.slice(i * CHUNK, (i + 1) * CHUNK), true);
        onProgress && onProgress((i + 1) / n);
      }
      await call('POST', `/media/${id}/commit`, { chunks: n, size: blob.size, type: blob.type, name: fileName || '' });
    },
    tiktokUrl: () => call('POST', '/auth/tiktok/url'),
    stats: () => call('GET', '/stats'),
    statsRefresh: () => call('POST', '/stats/refresh'),
    flList: () => call('GET', '/followers'),
    flGet: id => call('GET', '/followers/' + id),
    flSave: snap => call('POST', '/followers', snap),
    flDel: id => call('DELETE', '/followers/' + id),
  };

  const demoApi = (function(){
    const KEY = 'estDemoPlan';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { posts: [] }; } catch { return { posts: [] }; } };
    const store = p => localStorage.setItem(KEY, JSON.stringify(p));
    const tile = (n, bg, fg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480"><rect width="360" height="480" fill="${bg}"/><text x="30" y="250" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="46" fill="${fg}">publi ${n}</text></svg>`);
    const fakeFeed = () => {
      const bgs = [['#FAFAF8','#0D0D0D'],['#A9ED4C','#0D0D0D'],['#0D0D0D','#FAFAF8']];
      const items = [];
      for(let i = 0; i < 9; i++){
        const [bg, fg] = bgs[i % 3];
        items.push({ id: 'f' + i, type: i % 4 === 1 ? 'CAROUSEL_ALBUM' : (i === 4 ? 'VIDEO' : 'IMAGE'), thumb: tile(9 - i, bg, fg),
          permalink: '#', timestamp: new Date(Date.now() - (i + 1) * 2 * 864e5).toISOString(), caption: 'demo' });
      }
      return items;
    };
    return {
      plan: async () => load(),
      feed: async () => ({ syncedAt: Date.now(), items: fakeFeed() }),
      status: async () => ({ instagram: { connected: true, expiresAt: Date.now() + 41 * 864e5, syncedAt: Date.now() },
        tiktok: { connected: false, configured: true }, log: [{ t: new Date().toISOString(), msg: 'Modo demo: nada se publica de verdad' }] }),
      sync: async () => ({ ok: true }),
      async save(post){
        const plan = load(); const i = plan.posts.findIndex(x => x.id === post.id);
        if(i >= 0) plan.posts[i] = Object.assign({}, plan.posts[i], post); else plan.posts.push(post);
        store(plan); return { ok: true, post };
      },
      async del(id){ const plan = load(); plan.posts = plan.posts.filter(p => p.id !== id); store(plan); return { ok: true }; },
      async publish(id){
        const plan = load(); const p = plan.posts.find(x => x.id === id);
        if(p){ p.status = 'published'; p.publishedAt = new Date().toISOString(); p.permalink = '#'; store(plan); }
        return { ok: true };
      },
      upload: async (id, blob, cb) => { cb && cb(1); },
      tiktokUrl: async () => { throw new Error('No disponible en demo'); },
      async stats(){
        const daily = [], series = []; let f = 1180;
        for(let i = 59; i >= 0; i--){
          const d = new Date(Date.now() - i * 864e5); f += Math.round(Math.sin(i / 3) * 4 + 2);
          const key = d.toISOString().slice(0, 10);
          daily.push({ d: key, followers: f, following: 412, media: 40 });
          if(i < 30) series.push({ d: key, v: Math.max(0, Math.round(Math.sin(i / 2) * 3 + 3)) });
        }
        const posts = {}; fakeFeed().forEach((it, i) => { posts['f' + i] = { reach: 900 - i * 70, views: 1500 - i * 110, saved: 20 - i, shares: 12 - i, total_interactions: 120 - i * 9 }; });
        return { daily, series, posts, account: { days: 30, reach: 8450, views: 14210, profile_views: 612, accounts_engaged: 390, total_interactions: 1075 } };
      },
      statsRefresh: async () => ({ ok: true }),
      async flList(){ const s = JSON.parse(localStorage.getItem('estDemoFl') || '[]'); return { snapshots: s.map(x => ({ id: x.id, at: x.at, followers: x.followers.length, following: x.following.length })) }; },
      async flGet(id){ return JSON.parse(localStorage.getItem('estDemoFl') || '[]').find(x => x.id === id); },
      async flSave(snap){
        const s = JSON.parse(localStorage.getItem('estDemoFl') || '[]');
        const id = 'fl-' + Date.now(); s.push({ id, at: snap.at, followers: [...new Set(snap.followers.map(x => x.toLowerCase()))].sort(), following: [...new Set(snap.following.map(x => x.toLowerCase()))].sort() });
        s.sort((a, b) => a.at.localeCompare(b.at)); localStorage.setItem('estDemoFl', JSON.stringify(s));
        return { ok: true, snapshot: { id } };
      },
      async flDel(id){ localStorage.setItem('estDemoFl', JSON.stringify(JSON.parse(localStorage.getItem('estDemoFl') || '[]').filter(x => x.id !== id))); return { ok: true }; },
    };
  })();

  const api = DEMO ? demoApi : realApi;

  /* ───────────── fechas ───────────── */

  const pad = n => String(n).padStart(2, '0');
  const toInput = iso => { if(!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fmtShort = iso => { const d = new Date(iso); return `${d.getDate()} ${MESES[d.getMonth()].slice(0,3)}`; };
  const fmtLong = iso => new Date(iso).toLocaleString('es-AR', { weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
  const fmtTime = iso => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function until(iso){
    const ms = new Date(iso) - Date.now(); if(ms <= 0) return 'ahora';
    const m = Math.round(ms / 60000); if(m < 60) return `en ${m} min`;
    const h = Math.round(m / 60); if(h < 48) return `en ${h} h`;
    return `en ${Math.round(h / 24)} días`;
  }

  /* ───────────── carga y refresco ───────────── */

  async function refresh(){
    try{
      const [plan, feed, status] = await Promise.all([api.plan(), api.feed(), api.status()]);
      state.posts = plan.posts || []; state.feed = feed || { items: [] }; state.status = status;
      if(!$('modal').hidden || !$('preview').hidden || state.free) { renderPills(); return; } // no pisar lo que se está editando
      render();
    }catch(e){ if(e.message !== 'Sesión vencida') toast('No pudimos conectar: ' + e.message, true); }
  }

  function toast(msg, err){
    let t = $('toast');
    if(!t){ t = document.createElement('div'); t.id = 'toast'; t.className = 'es-toast mono'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'es-toast mono is-on' + (err ? ' is-error' : '');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('is-on'), 4200);
  }

  /* ───────────── composición del feed ───────────── */

  function feedTiles(){
    const livePosts = new Set(state.feed.items.map(i => i.id));
    const tiles = [];
    // Lo que viene: arriba a la izquierda va lo último en salir.
    if(!state.onlyLive){
      let up = state.posts.filter(p => p.platform === 'instagram' && p.kind !== 'story' && (
        p.status === 'scheduled' || p.status === 'publishing' || p.status === 'failed' ||
        (p.status === 'published' && !livePosts.has(p.igMediaId)) ||
        (state.drafts && (p.status === 'draft' || p.status === 'ready'))));
      up.sort((a, b) => (Date.parse(b.scheduledAt) || Infinity) - (Date.parse(a.scheduledAt) || Infinity));
      if(state.free){
        const idx = []; up.forEach((p, i) => { if(state.free.set.has(p.id)) idx.push(i); });
        const byId = {}; up.forEach(p => { byId[p.id] = p; });
        const arranged = up.slice();
        state.free.ids.forEach((id, k) => { if(byId[id] && idx[k] != null) arranged[idx[k]] = byId[id]; });
        up = arranged;
      }
      up.forEach(p => {
        const k = state.free ? state.free.ids.indexOf(p.id) : -1;
        tiles.push({ kind: p.status === 'published' ? 'live' : 'plan', post: p, thumb: p.thumb, type: p.kind,
          slot: k >= 0 ? state.free.slots[k] : null });
      });
    }
    state.feed.items.slice().sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).forEach(i => {
      tiles.push({ kind: 'live', item: i, thumb: i.thumb,
        type: i.type === 'CAROUSEL_ALBUM' ? 'carousel' : (i.type === 'VIDEO' ? 'reel' : 'image') });
    });
    return tiles;
  }

  const FALLBACK_AVATAR = '../img/favicon.png';
  const profile = () => state.feed.profile || {};
  const avatarUrl = () => profile().picture || FALLBACK_AVATAR;
  const userName = () => profile().username || 'deploystudio_';
  function paintAvatar(img){
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.onerror = null; img.src = FALLBACK_AVATAR; };
    img.src = avatarUrl();
  }

  const ICON = {
    carousel: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4h12a1 1 0 011 1v12h-2V6H7V4zM4 7h11a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z"/></svg>',
    reel: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  };

  /* ───────────── vistas ───────────── */

  function render(){
    renderPills(); renderTabs();
    $('viewFeed').hidden = state.view !== 'feed';
    $('viewCal').hidden = state.view !== 'cal';
    $('viewList').hidden = state.view !== 'list';
    $('viewStats').hidden = state.view !== 'stats';
    $('freeBtn').style.display = state.view === 'feed' ? '' : 'none';
    $('feedOpts').style.display = state.view === 'feed' ? '' : 'none';
    if(state.view === 'feed') renderFeed();
    if(state.view === 'cal') renderCal();
    if(state.view === 'list') renderList();
  }

  function renderTabs(){
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('is-on', b.dataset.view === state.view));
  }

  function renderPills(){
    const s = state.status; if(!s) return;
    const ig = $('pillIg'), tt = $('pillTt');
    ig.className = 'es-pill mono ' + (s.instagram.connected && !s.instagram.error ? 'is-ok' : (s.instagram.connected ? 'is-warn' : 'is-off'));
    tt.className = 'es-pill mono ' + (s.tiktok.connected ? 'is-ok' : 'is-off');
  }

  function renderFeed(){
    const tiles = feedTiles();
    const planned = tiles.filter(t => t.kind === 'plan').length;
    const live = state.feed.items.length;
    paintAvatar($('profAvatar')); $('profName').textContent = userName();
    const pr = profile();
    $('profileCounts').textContent = (pr.followers != null ? `${pr.followers.toLocaleString('es-AR')} seguidores · ` : '') + `${pr.media != null ? pr.media : live} publicadas · ${planned} por salir`;
    const grid = $('grid');
    grid.innerHTML = tiles.map((t, i) => {
      const p = t.post;
      const cls = ['es-tile', t.kind === 'plan' ? 'is-plan' : 'is-live'];
      if(p && p.status === 'failed') cls.push('is-failed');
      if(p && p.status === 'publishing') cls.push('is-publishing');
      if(p && (p.status === 'draft' || p.status === 'ready')) cls.push('is-draft');
      if(p && missText(p)) cls.push('is-incomplete');
      const moved = !!(t.slot && p && t.slot !== p.scheduledAt);
      if(moved) cls.push('is-moved');
      if(state.free && p && !t.slot) cls.push('is-locked');
      if(state.free && t.kind === 'live') cls.push('is-locked');
      const dateTxt = p ? ((t.slot || p.scheduledAt) ? (moved ? '→ ' : '') + fmtShort(t.slot || p.scheduledAt) : 'sin fecha') : '';
      const miss = p ? missText(p) : '';
      const tag = p && p.status === 'failed' ? 'falló' : (p && p.status === 'publishing' ? 'publicando' : (miss ? 'faltan datos' : dateTxt));
      const img = t.thumb ? `<img src="${esc(t.thumb)}" alt="" loading="lazy" draggable="false" />` : '<span class="es-tile__empty mono">sin imagen</span>';
      const drag = state.free && t.slot ? ' draggable="true"' : '';
      return `<div class="${cls.join(' ')}" data-i="${i}"${p ? ` data-id="${esc(p.id)}"` : ''}${drag}>
        ${img}
        ${ICON[t.type] ? `<span class="es-tile__icon">${ICON[t.type]}</span>` : ''}
        ${p && !(p.status === 'published') ? `<span class="es-tile__tag mono">${esc(tag)}</span>` : ''}
      </div>`;
    }).join('') || '<p class="es-empty mono">Todavía no hay nada para mostrar.</p>';

    grid.querySelectorAll('.es-tile').forEach(el => {
      const t = tiles[+el.dataset.i];
      el.addEventListener('click', () => {
        if(state.free) return;
        openPreview(t.post ? { post: t.post } : { item: t.item });
      });
    });
    setupDrag(grid);

    $('gridHint').textContent = state.free
      ? 'Solo se mueven las programadas. Las ya publicadas quedan fijas.'
      : (planned ? 'Borde lima = programada. Con “Orden libre” podés probar otro orden.' : 'Todavía no hay nada programado.');
    renderFreeBar();

    // Próximas
    const next = state.posts.filter(p => p.status === 'scheduled' || p.status === 'publishing')
      .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)).slice(0, 7);
    $('nextList').innerHTML = next.map(p => `<li data-id="${esc(p.id)}">
      <span class="es-dot es-dot--${p.platform}"></span>
      <div><b>${esc(p.title || KIND_NAME[p.kind])}</b><small class="mono">${p.status === 'publishing' ? 'publicando…' : esc(fmtLong(p.scheduledAt)) + ' · ' + until(p.scheduledAt)}</small></div>
    </li>`).join('') || '<li class="es-empty mono">Nada programado.</li>';
    $('nextList').querySelectorAll('li[data-id]').forEach(li => li.addEventListener('click', () => openPreview({ post: state.posts.find(p => p.id === li.dataset.id) })));

    renderConn();
    const log = (state.status && state.status.log) || [];
    $('logList').innerHTML = log.map(l => `<li><time>${esc(fmtLong(l.t))}</time> ${esc(l.msg)}</li>`).join('') || '<li>Sin actividad todavía.</li>';
  }

  function renderConn(){
    const s = state.status; if(!s) return;
    const ig = s.instagram, tt = s.tiktok;
    const dias = ig.expiresAt ? Math.max(0, Math.round((ig.expiresAt - Date.now()) / 864e5)) : null;
    $('conn').innerHTML = `
      <div class="es-conn"><span class="es-dot ${ig.connected && !ig.error ? 'es-dot--ok' : 'es-dot--off'}"></span>
        <div><b>Instagram</b><small class="mono">${ig.connected ? (ig.error ? 'error al leer el feed: ' + esc(ig.error) : 'conectado' + (dias != null ? ` · el permiso se renueva solo (vence en ${dias} d si no se usa)` : '') + (ig.syncedAt ? ' · feed al ' + esc(fmtTime(new Date(ig.syncedAt).toISOString())) : '')) : 'sin conectar: ver la guía de puesta en marcha'}</small></div></div>
      <div class="es-conn"><span class="es-dot ${tt.connected ? 'es-dot--ok' : 'es-dot--off'}"></span>
        <div><b>TikTok</b><small class="mono">${tt.connected ? 'conectado' + (tt.audited ? '' : ' · publica en privado hasta que TikTok apruebe la app') : (tt.configured ? '<button type="button" class="es-link" id="ttConnect">conectar ahora →</button>' : 'sin configurar')}</small></div></div>`;
    const b = $('ttConnect');
    if(b) b.addEventListener('click', async () => {
      try{ const d = await api.tiktokUrl(); location.href = d.url; }catch(e){ toast(e.message, true); }
    });
  }

  /* ── Orden libre: se prueba otro orden del feed; al guardar, las fechas se intercambian ── */
  function freeChanges(){
    if(!state.free) return [];
    return state.free.ids.map((id, k) => ({ id, from: state.free.dates[id], to: state.free.slots[k] })).filter(c => c.from !== c.to);
  }

  function enterFree(){
    state.onlyLive = false; $('optOnlyLive').checked = false;
    const mov = state.posts.filter(p => p.platform === 'instagram' && p.kind !== 'story' && p.status === 'scheduled' && p.scheduledAt)
      .sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt));
    if(mov.length < 2){ toast('Necesitás al menos 2 publicaciones programadas para reordenar.', true); return; }
    state.free = { ids: mov.map(p => p.id), set: new Set(mov.map(p => p.id)), slots: mov.map(p => p.scheduledAt),
      dates: Object.fromEntries(mov.map(p => [p.id, p.scheduledAt])) };
    state.view = 'feed'; render();
  }

  function exitFree(){ state.free = null; render(); }

  function renderFreeBar(){
    const bar = $('freeBar'), btn = $('freeBtn');
    btn.classList.toggle('is-on', !!state.free);
    btn.hidden = !!state.free;
    bar.hidden = !state.free;
    if(!state.free) return;
    const n = freeChanges().length;
    $('freeInfo').innerHTML = n
      ? `<b>${n} publicaciones cambian de fecha</b> al guardar. Hasta entonces es solo una prueba.`
      : '<b>Orden libre.</b> Arrastrá una publicación sobre otra para intercambiarlas. Nada se guarda hasta que aprietes “Guardar”.';
    $('freeSave').disabled = !n;
    $('freeSave').textContent = n ? `Guardar (${n})` : 'Guardar';
  }

  async function saveFree(){
    const ch = freeChanges(); if(!ch.length) return;
    if(!confirm(`Se van a intercambiar las fechas de ${ch.length} publicaciones. ¿Guardar?`)) return;
    $('freeSave').disabled = true;
    try{
      // Se comprueba que nada haya cambiado mientras se probaba el orden
      const fresh = (await api.plan()).posts || [];
      for(const id of state.free.ids){
        const p = fresh.find(x => x.id === id);
        if(!p || p.status !== 'scheduled' || p.scheduledAt !== state.free.dates[id]) throw new Error('Cambió una publicación mientras reordenabas. Se descartó la prueba; probá de nuevo.');
      }
      const byId = Object.fromEntries(fresh.map(p => [p.id, p]));
      for(const c of ch) await api.save(Object.assign(clientPost(byId[c.id]), { scheduledAt: c.to }));
      state.free = null;
      toast('Fechas intercambiadas');
    }catch(e){ toast(e.message, true); state.free = null; }
    await refresh();
  }

  /* Arrastrar (solo en modo libre) */
  function setupDrag(grid){
    let from = null;
    grid.querySelectorAll('.es-tile[draggable="true"]').forEach(el => {
      el.addEventListener('dragstart', e => { from = el.dataset.id; el.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', from); });
      el.addEventListener('dragend', () => { el.classList.remove('is-drag'); grid.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); });
    });
    grid.querySelectorAll('.es-tile[data-id]').forEach(el => {
      el.addEventListener('dragover', e => { if(from && el.dataset.id !== from && el.draggable){ e.preventDefault(); el.classList.add('is-over'); } });
      el.addEventListener('dragleave', () => el.classList.remove('is-over'));
      el.addEventListener('drop', async e => {
        e.preventDefault(); el.classList.remove('is-over');
        const A = from, B = el.dataset.id; from = null;
        if(!state.free || !A || A === B) return;
        const ia = state.free.ids.indexOf(A), ib = state.free.ids.indexOf(B);
        if(ia < 0 || ib < 0) return;
        [state.free.ids[ia], state.free.ids[ib]] = [state.free.ids[ib], state.free.ids[ia]];
        renderFeed();
      });
    });
  }

  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const postsOfDay = key => state.posts.filter(p => p.scheduledAt && dayKey(new Date(p.scheduledAt)) === key)
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));

  function renderCal(){
    const y = state.cal.getFullYear(), m = state.cal.getMonth();
    if(!state.selDay) state.selDay = dayKey(new Date());
    $('calTitle').textContent = `${MESES[m]} ${y}`;
    const offset = (new Date(y, m, 1).getDay() + 6) % 7; // semana desde el lunes
    const days = new Date(y, m + 1, 0).getDate();
    const head = ['lun','mar','mié','jue','vie','sáb','dom'].map(d => `<div class="es-cal__dow mono">${d}</div>`).join('');
    const todayKey = dayKey(new Date());
    const MAX = 2;
    let cells = '';
    for(let i = 0; i < Math.ceil((offset + days) / 7) * 7; i++){
      const day = i - offset + 1;
      if(day < 1 || day > days){ cells += '<div class="es-cal__cell is-out"></div>'; continue; }
      const key = `${y}-${pad(m+1)}-${pad(day)}`;
      const items = postsOfDay(key);
      const cls = ['es-cal__cell'];
      if(key === todayKey) cls.push('is-today');
      if(key === state.selDay) cls.push('is-sel');
      cells += `<div class="${cls.join(' ')}" data-date="${key}">
        <span class="es-cal__n mono">${day}</span>
        ${items.slice(0, MAX).map(p => `<div class="es-chip es-chip--${p.status} es-chip--${p.platform}"><i></i><span class="es-chip__t mono">${fmtTime(p.scheduledAt)}</span><span class="es-chip__name">${esc(p.title || KIND_NAME[p.kind])}</span></div>`).join('')}
        ${items.length > MAX ? `<div class="es-chip__more mono">+${items.length - MAX} más</div>` : ''}
      </div>`;
    }
    $('calGrid').innerHTML = head + cells;
    $('calGrid').querySelectorAll('.es-cal__cell[data-date]').forEach(c => c.addEventListener('click', () => { state.selDay = c.dataset.date; renderCal(); }));
    renderDay();
  }

  function renderDay(){
    const key = state.selDay; if(!key) return;
    const [y, m, d] = key.split('-').map(Number);
    const items = postsOfDay(key);
    const title = new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('dayPanel').innerHTML = `
      <h3 class="es-day__title">${esc(title)}</h3>
      <p class="es-day__count mono">${items.length ? items.length + (items.length === 1 ? ' publicación' : ' publicaciones') : 'Nada este día'}</p>
      <div class="es-day__list">${items.map(p => `
        <button type="button" class="es-day__item" data-id="${esc(p.id)}">
          <span class="es-day__thumb">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" />` : ''}</span>
          <span class="es-day__info">
            <b>${esc(p.title || KIND_NAME[p.kind])}</b>
            <small class="mono">${fmtTime(p.scheduledAt)} · ${p.platform === 'instagram' ? 'Instagram' : 'TikTok'} · ${KIND_NAME[p.kind]}</small>
            <span class="es-badge es-badge--${p.status} mono">${STATUS_NAME[p.status]}</span>
            ${missText(p) ? `<small class="es-miss mono">${esc(missText(p))}</small>` : ''}
          </span>
        </button>`).join('')}
      </div>
      <button type="button" class="btn" id="dayNew">+ Nueva publicación este día</button>`;
    $('dayPanel').querySelectorAll('.es-day__item').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.id)));
    $('dayNew').addEventListener('click', () => openEditor(null, key + 'T19:00'));
  }

  function renderList(){
    const rows = state.posts.slice().sort((a, b) => (Date.parse(b.scheduledAt) || 0) - (Date.parse(a.scheduledAt) || 0));
    $('listBox').innerHTML = rows.length ? `<table class="es-table"><thead class="mono"><tr><th></th><th>Nombre</th><th>Plataforma</th><th>Tipo</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>` +
      rows.map(p => `<tr data-id="${esc(p.id)}">
        <td class="es-table__thumb">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" />` : ''}</td>
        <td><b>${esc(p.title || '(sin nombre)')}</b></td>
        <td class="mono">${p.platform === 'instagram' ? 'Instagram' : 'TikTok'}</td>
        <td class="mono">${KIND_NAME[p.kind]}</td>
        <td class="mono">${p.scheduledAt ? esc(fmtLong(p.scheduledAt)) : '-'}</td>
        <td><span class="es-badge es-badge--${p.status} mono">${STATUS_NAME[p.status]}</span>${missText(p) ? `<small class="es-miss mono">${esc(missText(p))}</small>` : ''}${p.error ? `<small class="es-err mono">${esc(p.error)}</small>` : ''}</td>
      </tr>`).join('') + '</tbody></table>' : '<p class="es-empty mono">Todavía no hay publicaciones. Creá la primera con “Nueva publicación”.</p>';
    $('listBox').querySelectorAll('tr[data-id]').forEach(r => r.addEventListener('click', () => openEditor(r.dataset.id)));
  }

  /* ───────────── vista previa ───────────── */

  const pv = { slides: [], i: 0, post: null };

  function openPreview(src){
    const p = src.post, it = src.item;
    if(!p && !it) return;
    const kind = p ? p.kind : (it.type === 'CAROUSEL_ALBUM' ? 'carousel' : (it.type === 'VIDEO' ? 'reel' : 'image'));
    // Si el archivo todavía está guardado (no se publicó), se ve el original; si no, la miniatura.
    const hasFiles = p && !DEMO && p.media.length && p.status !== 'published';
    pv.post = p || null; pv.i = 0; pv.kind = kind;
    pv.slides = hasFiles
      ? p.media.map((m, i) => ({ type: m.type, url: `${WORKER_URL}/m/${m.id}`, thumb: i === 0 ? p.thumb : '' }))
      : [{ type: kind === 'reel' || kind === 'video' ? 'video' : 'image', url: '', thumb: p ? p.thumb : it.thumb }];
    const platform = p ? p.platform : 'instagram';
    const caption = p ? p.caption : it.caption;
    const when = p ? (p.scheduledAt ? fmtLong(p.scheduledAt) : '') : fmtLong(it.timestamp);
    const status = p ? p.status : 'published';
    const link = p ? p.permalink : it.permalink;
    const miss = p ? missText(p) : '';
    $('pvBody').innerHTML = `
      <div class="es-pv__meta">
        <img alt="" class="es-pv__av" id="pvAvatar" />
        <div><b>${esc(userName())}</b><small class="mono">${platform === 'instagram' ? 'Instagram' : 'TikTok'} · ${KIND_NAME[kind] || ''}</small></div>
        <span class="es-badge es-badge--${status} mono">${STATUS_NAME[status]}</span>
      </div>
      <div class="es-pv__stage es-pv__stage--${kind === 'reel' || kind === 'story' || kind === 'video' ? 'tall' : 'post'}" id="pvStage"></div>
      <div class="es-pv__dots" id="pvDots"></div>
      <div class="es-pv__text">
        ${p && p.title ? `<p class="es-pv__name mono">${esc(p.title)}</p>` : ''}
        ${kind === 'story' ? '' : `<p class="es-pv__caption">${caption ? '<b>' + esc(userName()) + '</b> ' + esc(caption) : '<span class="es-pv__none mono">Sin texto todavía</span>'}</p>`}
        ${when ? `<p class="es-pv__when mono">${status === 'published' ? 'Publicada' : 'Sale'} el ${esc(when)}</p>` : '<p class="es-pv__when mono">Sin fecha</p>'}
        ${miss ? `<p class="es-miss mono">${esc(miss)}</p>` : ''}
        ${p && p.error ? `<p class="es-err mono">${esc(p.error)}</p>` : ''}
        ${link && link !== '#' ? `<a class="es-pv__link mono" href="${esc(link)}" target="_blank" rel="noopener">Ver en ${platform === 'instagram' ? 'Instagram' : 'TikTok'} ↗</a>` : ''}
      </div>`;
    paintAvatar($('pvAvatar'));
    $('pvEdit').hidden = !(p && p.status !== 'published' && p.status !== 'publishing');
    paintSlide();
    $('preview').hidden = false; document.body.classList.add('es-noscroll');
  }

  function paintSlide(){
    const s = pv.slides[pv.i], stage = $('pvStage'); if(!stage) return;
    const n = pv.slides.length;
    let media;
    if(s.type === 'video' && s.url) media = `<video controls playsinline preload="metadata" poster="${esc(s.thumb)}" src="${esc(s.url)}"></video>`;
    else media = s.thumb || s.url ? `<img src="${esc(s.url || s.thumb)}" alt="" />` : '<div class="es-pv__blank mono">sin imagen</div>';
    stage.innerHTML = media + (n > 1 ? '<button type="button" class="es-pv__nav es-pv__nav--prev" aria-label="Anterior">‹</button><button type="button" class="es-pv__nav es-pv__nav--next" aria-label="Siguiente">›</button>' : '');
    // Si el original ya no está en el Worker, se cae a la miniatura
    const img = stage.querySelector('img'); if(img && s.url && s.thumb) img.onerror = () => { img.onerror = null; img.src = s.thumb; };
    const prev = stage.querySelector('.es-pv__nav--prev'), next = stage.querySelector('.es-pv__nav--next');
    if(prev) prev.onclick = () => { pv.i = (pv.i - 1 + n) % n; paintSlide(); };
    if(next) next.onclick = () => { pv.i = (pv.i + 1) % n; paintSlide(); };
    $('pvDots').innerHTML = n > 1 ? pv.slides.map((_, i) => `<i class="${i === pv.i ? 'is-on' : ''}"></i>`).join('') : '';
  }

  function closePreview(){ $('preview').hidden = true; if($('modal').hidden) document.body.classList.remove('es-noscroll'); }

  /* ───────────── editor ───────────── */

  function clientPost(p){
    return { id: p.id, platform: p.platform, kind: p.kind, title: p.title, caption: p.caption, scheduledAt: p.scheduledAt,
      status: p.status, thumb: p.thumb, media: p.media, notes: p.notes };
  }

  // Las historias no llevan texto: se oculta el campo
  function toggleCaption(){
    const story = $('edKind').value === 'story';
    $('edFieldCaption').hidden = story;
    if(story) $('edCaption').value = '';
  }

  function fillKinds(platform, value){
    $('edKind').innerHTML = KINDS[platform].map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
    if(value && KINDS[platform].some(k => k[0] === value)) $('edKind').value = value;
  }

  function openEditor(id, dateInput){
    const p = id ? state.posts.find(x => x.id === id) : null;
    state.editing = p ? JSON.parse(JSON.stringify(p)) : { id: uid(), platform: 'instagram', kind: 'image', title: '', caption: '', scheduledAt: null, status: 'draft', thumb: '', media: [], notes: '', isNew: true };
    const e = state.editing;
    e._locked = e.status === 'publishing' || e.status === 'published';
    $('edTitle').textContent = p ? (e._locked ? 'Publicación' : 'Editar publicación') : 'Nueva publicación';
    $('edPlatform').value = e.platform; fillKinds(e.platform, e.kind); toggleCaption();
    $('edName').value = e.title; $('edCaption').value = e.caption;
    $('edDate').value = dateInput || toInput(e.scheduledAt); $('edNotes').value = e.notes || '';
    $('edCount').textContent = `(${e.caption.length}/2200)`;
    [...$('editor').querySelectorAll('input,select,textarea')].forEach(el => { if(el.type !== 'file') el.disabled = e._locked; });
    $('edDelete').hidden = !p || e.status === 'publishing';
    ['edDraft', 'edNow', 'edSchedule'].forEach(i => { $(i).hidden = e._locked; });
    const info = $('edInfo'); info.hidden = true;
    if(e.status === 'published'){ info.hidden = false; info.innerHTML = 'Publicada' + (e.publishedAt ? ' el ' + esc(fmtLong(e.publishedAt)) : '') + (e.permalink && e.permalink !== '#' ? ` · <a href="${esc(e.permalink)}" target="_blank" rel="noopener">ver en ${e.platform === 'instagram' ? 'Instagram' : 'TikTok'} ↗</a>` : ''); }
    else if(e.status === 'publishing'){ info.hidden = false; info.textContent = 'Se está publicando ahora. Esperá un momento.'; }
    else if(e.status === 'failed'){ info.hidden = false; info.className = 'es-info mono is-error'; info.textContent = 'Falló: ' + (e.error || 'error desconocido') + '. Revisá y volvé a programar.'; }
    setStatus('');
    state.tried = false;
    renderFiles();
    updateMissing();
    $('modal').hidden = false; document.body.classList.add('es-noscroll');
  }

  function closeEditor(){
    if(state.busy && !confirm('Se está subiendo un archivo. ¿Cerrar igual?')) return;
    $('modal').hidden = true; document.body.classList.remove('es-noscroll'); state.editing = null;
  }

  function setStatus(text, err){
    const s = $('edStatus'); s.hidden = !text; s.textContent = text || '';
    s.className = 'es-status mono ' + (err ? 'is-error' : 'is-ok');
  }

  // Foto instantánea de lo que hay hoy en el formulario (sin tocar el estado)
  function snapshot(){
    const e = state.editing, d = $('edDate').value;
    return { platform: $('edPlatform').value, kind: $('edKind').value, title: $('edName').value, caption: $('edCaption').value,
      scheduledAt: d ? new Date(d).toISOString() : null, status: e.status, media: e.media };
  }

  function updateMissing(){
    const e = state.editing, box = $('edMissing'); if(!e || e._locked){ box.hidden = true; return; }
    const m = missingOf(snapshot());
    const f = { media: $('edFieldMedia'), date: $('edFieldDate'), caption: $('edFieldCaption'), name: $('edFieldName') };
    Object.values(f).forEach(el => el.classList.remove('is-missing', 'is-warn'));
    m.req.forEach(x => state.tried && f[x.k].classList.add('is-missing'));
    m.rec.forEach(x => state.tried && f[x.k].classList.add('is-warn'));
    box.hidden = false;
    box.className = 'es-missing mono' + (m.req.length ? (state.tried ? ' is-bad' : '') : ' is-ok');
    const li = (arr, c) => arr.map(x => `<li class="${c}" data-k="${x.k}">${esc(x.msg)}</li>`).join('');
    box.innerHTML = (state.busy ? '<p>Subiendo archivo…</p>' : '') +
      (m.req.length ? `<p><b>Para programarla falta:</b></p><ul>${li(m.req, 'req')}</ul>` : '<p><b>✓ Tiene todo para programarse.</b></p>') +
      (m.rec.length ? `<p class="es-missing__rec">Conviene completar:</p><ul>${li(m.rec, 'rec')}</ul>` : '');
    // El cartel rojo de "Falta: ..." de abajo también se actualiza (o se va) cuando se completa el dato
    const st = $('edStatus');
    if(!st.hidden && st.classList.contains('is-error') && st.textContent.indexOf('Falta') === 0){
      if(m.req.length) st.textContent = 'Falta: ' + m.req.map(x => x.msg.charAt(0).toLowerCase() + x.msg.slice(1)).join(' · ');
      else setStatus('');
    }
    box.querySelectorAll('li').forEach(li => li.addEventListener('click', () => {
      const el = f[li.dataset.k]; el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const inp = el.querySelector('input:not([type=file]),textarea'); if(inp) inp.focus();
    }));
  }

  // Encuadre de una foto: se parte del original (si se subió en esta sesión) o se baja del Worker
  async function frameFile(i){
    const e = state.editing; const m = e && e.media[i]; if(!m || !window.EstudioFrame) return;
    let src = m.orig;
    if(!src){
      try{ src = await (await fetch(`${WORKER_URL}/m/${m.id}`)).blob(); if(!src.size) throw new Error('vacío'); m.orig = src; }
      catch{ setStatus('No pude abrir el original de esta foto. Volvé a subirla para encuadrarla.', true); return; }
    }
    window.EstudioFrame.open({
      blob: src, kind: $('edKind').value,
      onError: err => setStatus(err.message, true),
      async onApply(blob, info){
        state.busy++; m.progress = 0; renderFiles();
        try{
          await api.upload(m.id, blob, p => { m.progress = p; renderFiles(); }, m.name);
          m.progress = 1; m.w = info.w; m.h = info.h;
          m.thumb = await thumbOf(blob, 'image');
        }catch(err){ setStatus('No se pudo subir la foto encuadrada: ' + err.message, true); m.progress = 1; }
        finally{ state.busy--; refreshThumb(); renderFiles(); }
      },
    });
  }

  function renderFiles(){
    const e = state.editing; if(!e) return;
    $('edFiles').innerHTML = e.media.map((m, i) => `<div class="es-file">
      <span class="es-file__n mono">${i + 1}</span>
      <span class="es-file__name">${esc(m.name || m.type)}</span>
      <span class="es-file__t mono">${m.type === 'video' ? 'video' : 'foto'}${m.progress != null && m.progress < 1 ? ' · subiendo ' + Math.round(m.progress * 100) + '%' : ''}</span>
      ${e._locked ? '' : `${m.type === 'image' && (m.orig || !DEMO) ? `<button type="button" class="es-link mono" data-frame="${i}" ${m.progress != null && m.progress < 1 ? 'disabled' : ''}>Encuadrar</button>` : ''}<button type="button" class="es-link mono" data-up="${i}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="es-link mono" data-rm="${i}">✕</button>`}
      ${!e._locked && m.type === 'image' && $('edKind').value === 'story' && m.w && Math.abs(m.w / m.h - 9 / 16) > 0.02 ? '<span class="es-file__hint mono">No es 9:16: usá “Encuadrar” para acomodarla a la historia.</span>' : ''}
    </div>`).join('');
    $('edDrop').hidden = e._locked;
    $('edFiles').querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { e.media.splice(+b.dataset.rm, 1); refreshThumb(); renderFiles(); }));
    updateMissing();
    $('edFiles').querySelectorAll('[data-frame]').forEach(b => b.addEventListener('click', () => frameFile(+b.dataset.frame)));
    $('edFiles').querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.up; [e.media[i-1], e.media[i]] = [e.media[i], e.media[i-1]]; refreshThumb(); renderFiles(); }));
  }

  /* Miniatura 3:4 de la primera pieza (la que se ve en la grilla) */
  function makeThumb(source, w, h){
    const c = document.createElement('canvas'); c.width = 360; c.height = 480;
    const ctx = c.getContext('2d');
    const r = Math.max(360 / w, 480 / h);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 360, 480);
    ctx.drawImage(source, (360 - w * r) / 2, (480 - h * r) / 2, w * r, h * r);
    return c.toDataURL('image/jpeg', 0.72);
  }
  function loadImage(blob){
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blob); });
  }
  function loadVideoFrame(blob){
    return new Promise((res, rej) => {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
      v.onloadeddata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
      v.onseeked = () => res(v); v.onerror = rej; v.src = URL.createObjectURL(blob);
    });
  }
  async function thumbOf(blob, type){
    try{
      if(type === 'video'){ const v = await loadVideoFrame(blob); return makeThumb(v, v.videoWidth, v.videoHeight); }
      const i = await loadImage(blob); return makeThumb(i, i.naturalWidth, i.naturalHeight);
    }catch{ return ''; }
  }
  // Instagram solo acepta JPG: las PNG se pasan a JPG (máx. 1440 px de ancho)
  async function toJpeg(blob, name){
    const img = await loadImage(blob);
    const k = Math.min(1, 1440 / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
    return { blob: out, name: name.replace(/\.[^.]+$/, '') + '.jpg' };
  }

  async function refreshThumb(){
    const e = state.editing; if(!e) return;
    if(!e.media.length) e.thumb = '';
    else if(e.media[0].thumb) e.thumb = e.media[0].thumb;
  }

  async function addFiles(files){
    const e = state.editing; if(!e) return;
    for(const f of files){
      const isVideo = f.type.startsWith('video/');
      if(!isVideo && !f.type.startsWith('image/')) { setStatus('Solo fotos o videos.', true); continue; }
      if(e.platform === 'tiktok' && !isVideo){ setStatus('TikTok: solo video.', true); continue; }
      if(f.size > 400 * 1024 * 1024){ setStatus(`${f.name} pesa más de 400 MB.`, true); continue; }
      let blob = f, nameOut = f.name;
      if(!isVideo && f.type !== 'image/jpeg' && e.platform === 'instagram'){ try{ const j = await toJpeg(f, f.name); blob = j.blob; nameOut = j.name; }catch{ setStatus('No pude convertir ' + f.name, true); continue; } }
      let dims = {};
      if(!isVideo){ try{ const im = await loadImage(blob); dims = { w: im.naturalWidth, h: im.naturalHeight }; }catch{} }
      const m = { id: uid(), type: isVideo ? 'video' : 'image', name: nameOut, progress: 0, thumb: await thumbOf(blob, isVideo ? 'video' : 'image'),
        orig: isVideo ? null : f, w: dims.w, h: dims.h };
      e.media.push(m); refreshThumb(); renderFiles();
      state.busy++;
      try{
        await api.upload(m.id, blob, p => { m.progress = p; renderFiles(); }, nameOut);
        m.progress = 1;
      }catch(err){
        e.media = e.media.filter(x => x !== m); setStatus('Falló la subida de ' + m.name + ': ' + err.message, true);
      }finally{ state.busy--; refreshThumb(); renderFiles(); }
    }
  }

  function collect(status){
    const e = state.editing;
    e.platform = $('edPlatform').value; e.kind = $('edKind').value; e.title = $('edName').value.trim();
    e.caption = e.kind === 'story' ? '' : $('edCaption').value; e.notes = $('edNotes').value;
    const d = $('edDate').value; e.scheduledAt = d ? new Date(d).toISOString() : null;
    e.status = status;
    return Object.assign(clientPost(e), { media: e.media.map(m => ({ id: m.id, type: m.type, name: m.name })), thumb: e.thumb || '' });
  }

  function validate(post, status){
    if(state.busy) return 'Esperá a que termine de subirse el archivo.';
    if(status === 'draft') return '';
    const m = missingOf(post, status === 'now').req;
    if(!m.length) return '';
    state.tried = true; updateMissing();
    const first = $('edMissing').querySelector('li.req'); if(first) first.click();
    return 'Falta: ' + m.map(x => x.msg.charAt(0).toLowerCase() + x.msg.slice(1)).join(' · ');
  }

  async function submit(status){
    if(!state.editing) return;
    const post = collect(status);
    const err = validate(post, status);
    if(err){ setStatus(err, true); return; }
    if(status === 'now' ){ post.status = 'ready'; }
    setStatus(status === 'now' ? 'Publicando…' : 'Guardando…');
    try{
      await api.save(post);
      if(status === 'now') await api.publish(post.id);
      closeEditor();
      const falta = status === 'draft' ? missText(Object.assign({}, post, { status: 'draft' })) : '';
      toast(status === 'draft' ? 'Borrador guardado' + (falta ? '. ' + falta.replace('Falta', 'Todavía falta') : '') : status === 'now' ? 'Publicando… se actualiza solo en unos segundos' : 'Programada para ' + fmtLong(post.scheduledAt));
      await refresh();
      if(status === 'now') setTimeout(refresh, 6000);
    }catch(e){ setStatus(e.message, true); }
  }

  /* ───────────── eventos ───────────── */

  function init(){
    if(DEMO){ $('demoBar').hidden = false; }
    document.documentElement.classList.add('es-ok');
    $('userMail').textContent = DEMO ? 'demo' : (localStorage.getItem(EMAIL_KEY) || '');
    $('logout').addEventListener('click', goLogin);

    $('tabs').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if(b){ state.view = b.dataset.view; render(); if(state.view === 'stats' && window.EstudioStats) window.EstudioStats.open(); } });
    $('newPost').addEventListener('click', () => openEditor(null));
    $('freeBtn').addEventListener('click', enterFree);
    $('freeSave').addEventListener('click', saveFree);
    $('freeCancel').addEventListener('click', exitFree);
    $('optDrafts').addEventListener('change', e => { state.drafts = e.target.checked; render(); });
    $('optOnlyLive').addEventListener('change', e => { state.onlyLive = e.target.checked; render(); });
    $('syncBtn').addEventListener('click', async () => { if(state.view === 'stats' && window.EstudioStats){ window.EstudioStats.refresh(); return; } try{ await api.sync(); await refresh(); toast('Feed actualizado'); }catch(e){ toast(e.message, true); } });

    $('calPrev').addEventListener('click', () => { state.cal = new Date(state.cal.getFullYear(), state.cal.getMonth() - 1, 1); renderCal(); });
    $('calNext').addEventListener('click', () => { state.cal = new Date(state.cal.getFullYear(), state.cal.getMonth() + 1, 1); renderCal(); });
    $('calToday').addEventListener('click', () => { state.cal = new Date(); renderCal(); });

    document.querySelectorAll('[data-pclose]').forEach(el => el.addEventListener('click', closePreview));
    $('pvEdit').addEventListener('click', () => { const id = pv.post && pv.post.id; closePreview(); if(id) openEditor(id); });
    document.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeEditor));
    document.addEventListener('keydown', e => {
      if(e.key === 'Escape'){ if(!$('frame').hidden) return; if(!$('modal').hidden) closeEditor(); else if(!$('preview').hidden) closePreview(); }
      if(!$('preview').hidden && pv.slides.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')){ pv.i = (pv.i + (e.key === 'ArrowRight' ? 1 : -1) + pv.slides.length) % pv.slides.length; paintSlide(); }
    });
    $('edPlatform').addEventListener('change', () => {
      const e = state.editing; if(!e) return;
      fillKinds($('edPlatform').value); toggleCaption();
      e.platform = $('edPlatform').value;
      updateMissing();
      $('edFileHint').textContent = e.platform === 'tiktok' ? 'TikTok: solo video vertical 9:16.' : 'Las fotos se pasan a JPG solas (Instagram no acepta PNG).';
    });
    ['edName', 'edDate', 'edKind'].forEach(i => { $(i).addEventListener('input', updateMissing); $(i).addEventListener('change', updateMissing); });
    $('edKind').addEventListener('change', updateMissing);
    $('edCaption').addEventListener('input', updateMissing);
    $('edKind').addEventListener('change', () => { toggleCaption(); if(state.editing) renderFiles(); });
    $('edCaption').addEventListener('input', () => { $('edCount').textContent = `(${$('edCaption').value.length}/2200)`; });
    $('edInput').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
    ['dragover', 'dragenter'].forEach(ev => $('edDrop').addEventListener(ev, e => { e.preventDefault(); $('edDrop').classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => $('edDrop').addEventListener(ev, () => $('edDrop').classList.remove('is-over')));
    $('edDrop').addEventListener('drop', e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });

    $('editor').addEventListener('submit', e => { e.preventDefault(); submit('scheduled'); });
    $('edDraft').addEventListener('click', () => submit('draft'));
    $('edNow').addEventListener('click', () => { if(confirm('¿Publicar ahora mismo?')) submit('now'); });
    $('edDelete').addEventListener('click', async () => {
      const e = state.editing; if(!e || !confirm('¿Eliminar esta publicación? No se puede deshacer.')) return;
      try{ if(!e.isNew) await api.del(e.id); closeEditor(); await refresh(); toast('Eliminada'); }catch(err){ setStatus(err.message, true); }
    });

    const qs = new URLSearchParams(location.search);
    if(qs.get('tiktok') === 'ok') toast('TikTok conectado');
    if(qs.get('tiktok') === 'error') toast('No se pudo conectar TikTok', true);

    refresh();
    setInterval(() => { if(!document.hidden && $('modal').hidden && $('preview').hidden) refresh(); }, 30000);
    document.addEventListener('visibilitychange', () => { if(!document.hidden && $('modal').hidden) refresh(); });
  }

  window.Estudio = { api, state, esc, toast, MESES, KIND_NAME };
  init();
})();
