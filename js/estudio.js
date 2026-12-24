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
  // Proporciones: en un carrusel Instagram recorta todas las fotos a la de la primera
  const SHAPES = [['3:4', 3 / 4], ['4:5', 4 / 5], ['1:1', 1], ['1.91:1', 1.91], ['9:16', 9 / 16]];
  const nearestShape = m => SHAPES.reduce((a, b) => Math.abs(b[1] - m.w / m.h) < Math.abs(a[1] - m.w / m.h) ? b : a);
  const shapeName = m => { const n = nearestShape(m); return Math.abs(n[1] / (m.w / m.h) - 1) <= 0.02 ? n[0] : `${m.w}×${m.h}`; };
  const off = (r, target) => Math.abs(r / target - 1) > 0.02;
  // Qué piezas no tienen la proporción que corresponde al tipo: [{ i, msg }]
  function shapeIssues(kind, media){
    const out = [], first = media[0];
    media.forEach((m, i) => {
      if(!m.w || !m.h || m.failed) return;
      const r = m.w / m.h, es = `Es ${shapeName(m)}`;
      const fix = m.type === 'video' ? 'exportá el video en la proporción correcta' : 'usá “Encuadrar”';
      if(kind === 'story' || kind === 'reel' || kind === 'video'){
        if(off(r, 9 / 16)) out.push({ i, msg: `${es} y va 9:16: ${fix}.` });
      } else if(kind === 'carousel' && i > 0){
        if(first.w && off(r, first.w / first.h)) out.push({ i, msg: `${es} y la primera es ${shapeName(first)}: Instagram la recorta para igualarla. Para elegir el recorte, ${fix}.` });
      } else if(off(r, 3 / 4)){
        const fuera = r < 0.75 || r > 1.91 * 1.02;
        out.push({ i, msg: `${es}${fuera ? ': Instagram la va a recortar' : ', no 3:4: en la grilla del perfil se ve recortada'}. Si no es a propósito, ${fix}.` });
      }
    });
    return out;
  }
  const issuesText = list => list.map(x => `Pieza ${x.i + 1}: ${x.msg}`).join('\n');

  function missingOf(p, forNow){
    const req = [], rec = [];
    const media = p.media || [];
    if(p.cover && p.cover.failed) req.push({ k: 'media', msg: 'La portada no se subió: reintentala o quitala' });
    else if(media.some(m => m.failed)) req.push({ k: 'media', msg: 'Hay un archivo que no se subió: reintentalo o quitalo' });
    else if(!media.length) req.push({ k: 'media', msg: 'Subir el archivo (foto o video)' });
    else if(p.kind === 'carousel' && media.length < 2) req.push({ k: 'media', msg: 'Un carrusel necesita al menos 2 piezas' });
    else if(p.kind !== 'carousel' && p.kind !== 'story' && media.length > 1) req.push({ k: 'media', msg: 'Este tipo lleva una sola pieza (para varias, elegí Carrusel o Historia)' });
    else if(media.length > 10) req.push({ k: 'media', msg: 'Como máximo 10 piezas' });
    else if((p.kind === 'reel' || p.kind === 'video') && media[0].type !== 'video') req.push({ k: 'media', msg: 'Un Reel / Video necesita un archivo de video' });
    if(!forNow){
      if(!p.scheduledAt) req.push({ k: 'date', msg: 'Elegir fecha y hora de publicación' });
      else if(Date.parse(p.scheduledAt) < Date.now() + 60000 && p.status !== 'published') req.push({ k: 'date', msg: 'La fecha ya pasó: elegí una futura o usá “Publicar ahora”' });
    }
    shapeIssues(p.kind, media).forEach(x => rec.push({ k: 'media', msg: media.length > 1 ? `Pieza ${x.i + 1}: ${x.msg}` : x.msg }));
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
    cal: new Date(), selDay: null, free: null, notes: [], editing: null, busy: 0,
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
    setOrder: ids => call('POST', '/order', { ids }),
    status: () => call('GET', '/status'),
    sync: () => call('POST', '/sync'),
    save: post => call('POST', '/post', { post }),
    del: id => call('DELETE', '/post/' + id),
    publish: id => call('POST', '/publish/' + id),
    async upload(id, blob, onProgress, fileName){
      const n = Math.max(1, Math.ceil(blob.size / CHUNK));
      for(let i = 0; i < n; i++){
        for(let t = 1; ; t++){
          try{ await call('PUT', `/media/${id}/${i}`, blob.slice(i * CHUNK, (i + 1) * CHUNK), true); break; }
          catch(err){ if(t >= 3) throw err; await new Promise(r => setTimeout(r, 1500 * t)); }
        }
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
    hlList: () => call('GET', '/highlights'),
    hlGet: id => call('GET', '/highlight/' + id),
    hlSave: h => call('POST', '/highlight', h),
    hlDel: id => call('DELETE', '/highlight/' + id),
    hlOrder: ids => call('POST', '/highlights/order', { ids }),
    notes: () => call('GET', '/notes'),
    noteSave: note => call('POST', '/note', { note }),
    noteDel: id => call('DELETE', '/note/' + id),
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
      feed: async () => ({ syncedAt: Date.now(), items: fakeFeed(), order: JSON.parse(localStorage.getItem('estDemoOrder') || '[]'),
        stories: [{ id: 's1', type: 'IMAGE', thumb: tile('hoy', '#0D0D0D', '#A9ED4C'), permalink: '#', timestamp: new Date(Date.now() - 36e5).toISOString() }] }),
      setOrder: async ids => { localStorage.setItem('estDemoOrder', JSON.stringify(ids)); return { ok: true }; },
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
      async hlList(){ return { list: JSON.parse(localStorage.getItem('estDemoHl') || '[]').map(h => ({ id: h.id, name: h.name, cover: h.cover, count: h.slides.length })) }; },
      async hlGet(id){ return JSON.parse(localStorage.getItem('estDemoHl') || '[]').find(h => h.id === id) || { slides: [] }; },
      async hlSave(h){ const l = JSON.parse(localStorage.getItem('estDemoHl') || '[]'); const i = l.findIndex(x => x.id === h.id); if(i >= 0) l[i] = h; else l.push(h); localStorage.setItem('estDemoHl', JSON.stringify(l)); return { ok: true }; },
      async hlDel(id){ localStorage.setItem('estDemoHl', JSON.stringify(JSON.parse(localStorage.getItem('estDemoHl') || '[]').filter(x => x.id !== id))); return { ok: true }; },
      async hlOrder(ids){ const l = JSON.parse(localStorage.getItem('estDemoHl') || '[]'); localStorage.setItem('estDemoHl', JSON.stringify(ids.map(i => l.find(x => x.id === i)).filter(Boolean))); return { ok: true }; },
      async notes(){
        const t = n => new Date(Date.now() - n * 36e5).getTime();
        const stored = localStorage.getItem('estDemoNotes');
        if(stored) return { notes: JSON.parse(stored) };
        return { notes: [
          { id: 'nnnnnnnn-1', text: 'Subir el reel de El botón antes del viernes y pedir el caption a Maru.', color: 'yellow', author: 'Nacho', date: '', postId: '', done: false, createdAt: t(5), updatedAt: t(5) },
          { id: 'nnnnnnnn-2', text: 'Revisar los colores de la portada: el verde se ve apagado.', color: 'green', author: 'Maru', date: '', postId: '', done: false, createdAt: t(3), updatedAt: t(3) },
          { id: 'nnnnnnnn-3', text: 'Ya mandé el material a Tino.', color: 'cream', author: 'Nacho', date: '', postId: '', done: true, createdAt: t(30), updatedAt: t(30) },
        ] };
      },
      async noteSave(note){
        const cur = (await this.notes()).notes.filter(n => n.id !== note.id);
        localStorage.setItem('estDemoNotes', JSON.stringify([Object.assign({}, note, { updatedAt: Date.now() }), ...cur])); return { ok: true };
      },
      async noteDel(id){ localStorage.setItem('estDemoNotes', JSON.stringify((await this.notes()).notes.filter(n => n.id !== id))); return { ok: true }; },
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
      const [plan, feed, status, nts] = await Promise.all([api.plan(), api.feed(), api.status(), api.notes().catch(() => null)]);
      if(nts) state.notes = nts.notes || [];
      state.posts = plan.posts || []; state.feed = feed || { items: [] }; state.status = status;
      if(!$('modal').hidden || !$('preview').hidden || state.free) { renderPills(); return; } // no pisar lo que se está editando
      render();
    }catch(e){ if(e.message !== 'Sesión vencida') toast('No pudimos conectar: ' + e.message, true); }
  }

  // Barra y botón de "cargando" mientras se trae algo
  function setLoading(on){
    $('loadbar').hidden = !on;
    const b = $('syncBtn'); b.disabled = on; b.classList.toggle('is-loading', on);
    b.innerHTML = on ? '<span class="es-spin" aria-hidden="true"></span> Actualizando…' : '↻ Actualizar';
    $('viewFeed').classList.toggle('is-loading', on);
  }

  async function syncNow(){
    setLoading(true);
    try{
      if(state.view === 'stats' && window.EstudioStats) await window.EstudioStats.refresh();
      else {
        const res = await api.sync();
        await refresh();
        if(res && res.ok === false) toast('Instagram no respondió: ' + (res.error || 'probá de nuevo'), true);
        else toast('Feed actualizado');
      }
    }catch(e){ toast(e.message, true); }
    finally{ setLoading(false); }
  }

  function toast(msg, err){
    let t = $('toast');
    if(!t){ t = document.createElement('div'); t.id = 'toast'; t.className = 'es-toast mono'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'es-toast mono is-on' + (err ? ' is-error' : '');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('is-on'), 4200);
  }

  /* ───────────── composición del feed ───────────── */

  // Piezas del feed en su orden real. Cada una lleva una "key" y si se puede mover en el modo libre
  // (las programadas y las ya publicadas que trae Instagram).
  // Publicadas en el orden en que se ven. Instagram no informa si se reordenó la cuadrícula,
  // así que se respeta el orden guardado desde "Orden libre"; las nuevas van arriba.
  // En la misma lista se guardan el orden y las fijadas ("pin_<id>")
  const rawPins = () => (state.feed.order || []).filter(x => x.indexOf('pin_') === 0).map(x => x.slice(4));
  const savedOrder = () => (state.feed.order || []).filter(x => x.indexOf('pin_') !== 0);
  const pinIds = () => rawPins().filter(id => state.feed.items.some(i => i.id === id)).slice(0, 3);
  async function storeOrder(order, pins){
    const list = pins.map(id => 'pin_' + id).concat(order);
    await api.setOrder(list); state.feed.order = list;
  }

  function orderedItems(){
    const items = state.feed.items.slice();
    const order = savedOrder();
    if(!order.length) return items;
    const pos = new Map(order.map((id, i) => [id, i]));
    return items.filter(i => !pos.has(i.id)).concat(items.filter(i => pos.has(i.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id)));
  }

  // Las programadas se ven hasta que salen. Una que ya salió desde acá pero todavía no figura en
  // el feed de Instagram se sigue mostrando 5 minutos por las dudas (el Worker vuelve a traer el
  // feed apenas publica); pasado ese rato, si no está en el feed es porque se borró en Instagram.
  const GRACIA_FEED_MS = 5 * 60 * 1000;
  function recienPublicada(p){
    const t = Date.parse(p.publishedAt);
    return !!t && Date.now() - t < GRACIA_FEED_MS;
  }

  function baseTiles(){
    const livePosts = new Set(state.feed.items.map(i => i.id));
    const tiles = [];
    // Lo que viene: arriba a la izquierda va lo último en salir.
    if(!state.onlyLive){
      const up = state.posts.filter(p => p.platform === 'instagram' && p.kind !== 'story' && (
        p.status === 'scheduled' || p.status === 'publishing' || p.status === 'failed' ||
        (p.status === 'published' && !livePosts.has(p.igMediaId) && recienPublicada(p)) ||
        (state.drafts && (p.status === 'draft' || p.status === 'ready'))));
      up.sort((a, b) => (Date.parse(b.scheduledAt) || Infinity) - (Date.parse(a.scheduledAt) || Infinity));
      up.forEach(p => tiles.push({ key: p.id, kind: p.status === 'published' ? 'live' : 'plan', post: p, thumb: p.thumb, type: p.kind,
        movable: p.status === 'scheduled' && !!p.scheduledAt }));
    }
    const pins = pinIds();
    const liveTile = (i, pinned) => ({ key: 'ig:' + i.id, kind: 'live', item: i, thumb: i.thumb, movable: !pinned, pinned,
      type: i.type === 'CAROUSEL_ALBUM' ? 'carousel' : (i.type === 'VIDEO' ? 'reel' : 'image') });
    // Las fijadas quedan siempre arriba, como en el perfil
    tiles.unshift(...pins.map(id => liveTile(state.feed.items.find(i => i.id === id), true)));
    orderedItems().filter(i => pins.indexOf(i.id) < 0).forEach(i => {
      tiles.push(liveTile(i, false));
    });
    return tiles;
  }

  function feedTiles(){
    const tiles = baseTiles();
    if(!state.free) return tiles;
    // En el modo libre, las piezas movibles se acomodan según el orden simulado
    const idx = []; tiles.forEach((t, i) => { if(t.movable) idx.push(i); });
    const byKey = {}; tiles.forEach(t => { byKey[t.key] = t; });
    const arranged = tiles.slice();
    state.free.order.forEach((key, k) => { if(byKey[key] && idx[k] != null) arranged[idx[k]] = byKey[key]; });
    const plan = freePlan();
    arranged.forEach(t => { if(t.post && t.movable) t.slot = plan.dates[t.post.id] || null; });
    return arranged;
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

  const PIN_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 3l6 6-2 1-3 3-.5 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5-.5 3-3z"/></svg>';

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
    $('viewNotes').hidden = state.view !== 'notes';
    if(state.view === 'notes' && window.EstudioNotes) window.EstudioNotes.render();
    $('freeBtn').style.display = state.view === 'feed' ? '' : 'none';
    $('feedOpts').style.display = state.view === 'feed' ? '' : 'none';
    $('guide').style.display = state.view === 'feed' ? '' : 'none';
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
      const moved = !!(state.free && t.movable && state.free.order.indexOf(t.key) !== state.free.base.indexOf(t.key));
      const newDate = !!(t.slot && p && t.slot !== p.scheduledAt);
      if(moved) cls.push('is-moved');
      if(state.free && !t.movable) cls.push('is-locked');
      const dateTxt = p ? ((t.slot || p.scheduledAt) ? (newDate ? '→ ' : '') + fmtShort(t.slot || p.scheduledAt) : 'sin fecha') : '';
      const miss = p ? missText(p) : '';
      const tag = p && p.status === 'failed' ? 'falló' : (p && p.status === 'publishing' ? 'publicando' : (miss ? 'faltan datos' : dateTxt));
      const img = t.thumb ? `<img src="${esc(t.thumb)}" alt="" loading="lazy" draggable="false" />` : '<span class="es-tile__empty mono">sin imagen</span>';
      const drag = state.free && t.movable ? ' draggable="true"' : '';
      const tagTxt = (p && p.status !== 'published') ? (moved && !newDate ? 'movida' : tag) : (moved ? 'movida' : '');
      return `<div class="${cls.join(' ')}" data-i="${i}" data-key="${esc(t.key)}"${p ? ` data-id="${esc(p.id)}"` : ''}${drag}>
        ${img}
        ${ICON[t.type] ? `<span class="es-tile__icon">${ICON[t.type]}</span>` : ''}
        ${t.pinned ? '<span class="es-tile__pin" title="Fijada">' + PIN_ICON + '</span>' : ''}
        ${tagTxt ? `<span class="es-tile__tag mono">${esc(tagTxt)}</span>` : ''}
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
      ? 'Publicadas: arrastrá una y se mete en ese lugar, como en Instagram. Programadas: se intercambian y cambian sus fechas.'
      : (planned ? 'Borde lima = programada. ' : '') + 'Instagram no informa si reordenaste la cuadrícula: acomodala igual con “Orden libre” y guardá. El estudio la recuerda.';
    renderFreeBar();
    renderStories();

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
        <div><b>Instagram</b><small class="mono">${ig.connected ? (ig.error ? 'no se pudo leer el feed. ' + errHtml(ig.error) : 'conectado' + (dias != null ? ` · el permiso se renueva solo (vence en ${dias} d si no se usa)` : '') + (ig.syncedAt ? ' · feed al ' + esc(fmtTime(new Date(ig.syncedAt).toISOString())) : '')) : 'todavía no está conectado. En Cloudflare, en el Worker “estudio”, cargá el secret IG_TOKEN y las variables IG_USER_ID e IG_API_BASE (pasos en la guía “9 - MD para el estudio de publicaciones”) y tocá ↻ Actualizar.'}</small></div></div>
      <div class="es-conn"><span class="es-dot ${tt.connected ? 'es-dot--ok' : 'es-dot--off'}"></span>
        <div><b>TikTok</b><small class="mono">${tt.connected ? 'conectado' + (tt.audited ? '' : ' · publica en privado hasta que TikTok apruebe la app') : (tt.configured ? '<button type="button" class="es-link" id="ttConnect">conectar ahora →</button>' : 'sin configurar')}</small></div></div>`;
    const b = $('ttConnect');
    if(b) b.addEventListener('click', async () => {
      try{ const d = await api.tiktokUrl(); location.href = d.url; }catch(e){ toast(e.message, true); }
    });
  }

  /* ── Orden libre: se prueba otro orden de TODO el feed. Al guardar, las programadas intercambian
        sus fechas; el orden de lo ya publicado no se puede aplicar desde acá (solo se simula). ── */

  // Qué pasaría con el orden simulado: nuevas fechas de las programadas y cuántas publicadas se movieron
  function freePlan(){
    const f = state.free, dates = {}, changes = [];
    let i = 0;
    f.order.forEach(key => {
      if(f.sched.has(key)){
        dates[key] = f.slots[i++];
        if(dates[key] !== f.orig[key]) changes.push({ id: key, from: f.orig[key], to: dates[key] });
      }
    });
    const liveNow = f.order.filter(k => !f.sched.has(k)), liveBase = f.base.filter(k => !f.sched.has(k));
    const liveMoved = liveNow.filter((k, j) => k !== liveBase[j]).length;
    const moved = f.order.filter((k, j) => k !== f.base[j]).length;
    return { dates, changes, liveMoved, moved };
  }

  const freeChanges = () => state.free ? freePlan().changes : [];

  function enterFree(){
    state.onlyLive = false; $('optOnlyLive').checked = false; state.free = null;
    const mov = baseTiles().filter(t => t.movable);
    if(mov.length < 2){ toast('Necesitás al menos 2 publicaciones para reordenar.', true); return; }
    const sched = mov.filter(t => t.post);
    state.free = {
      order: mov.map(t => t.key), base: mov.map(t => t.key), sched: new Set(sched.map(t => t.key)),
      slots: sched.map(t => t.post.scheduledAt).sort((a, b) => Date.parse(b) - Date.parse(a)),
      orig: Object.fromEntries(sched.map(t => [t.post.id, t.post.scheduledAt])),
    };
    state.view = 'feed'; render();
  }

  function exitFree(){ state.free = null; render(); }

  function renderFreeBar(){
    const bar = $('freeBar'), btn = $('freeBtn');
    btn.classList.toggle('is-on', !!state.free);
    btn.hidden = !!state.free;
    bar.hidden = !state.free;
    if(!state.free) return;
    const pl = freePlan(), n = pl.changes.length;
    let h;
    if(!pl.moved) h = '<b>Orden libre.</b> Arrastrá para dejar el feed como en tu perfil o para probar cómo quedaría. Entre publicadas se inserta; con una programada se intercambian. Nada se guarda hasta que aprietes “Guardar”.';
    else {
      h = `<b>${pl.moved} ${pl.moved === 1 ? 'pieza cambió' : 'piezas cambiaron'} de lugar.</b> ` +
        (n ? `Al guardar, ${n} programadas cambian de fecha.` : 'Ninguna programada cambia de fecha.');
      if(pl.liveMoved) h += ' <span class="es-free__warn">El orden de lo publicado se guarda acá, en el estudio. En Instagram no cambia: hacelo también en la app.</span>';
    }
    $('freeInfo').innerHTML = h;
    $('freeSave').disabled = !n && !pl.liveMoved;
    $('freeSave').textContent = 'Guardar';
    $('freeReset').hidden = !savedOrder().length;
    $('freeCopy').hidden = !pl.moved;
  }

  // Texto con el orden simulado, de arriba a la izquierda hacia abajo
  function copyFreeOrder(){
    const lines = feedTiles().map((t, i) => {
      const p = t.post, it = t.item;
      const name = p ? (p.title || KIND_NAME[p.kind]) : ((it.caption || '').split('\n')[0].slice(0, 50) || 'Publicación del ' + fmtShort(it.timestamp));
      const extra = p && p.status === 'scheduled' ? ` (programada: ${fmtShort(t.slot || p.scheduledAt)})` : (p ? '' : ` (publicada el ${fmtShort(it.timestamp)})`);
      return `${i + 1}. ${name}${extra}`;
    });
    navigator.clipboard.writeText('Orden del feed (de arriba a la izquierda hacia abajo):\n' + lines.join('\n'));
    toast('Orden copiado');
  }

  async function saveFree(){
    const pl = freePlan(), ch = pl.changes; if(!ch.length && !pl.liveMoved) return;
    const liveIds = state.free.order.filter(k => !state.free.sched.has(k)).map(k => k.slice(3));
    const partes = [];
    if(ch.length) partes.push(`Se intercambian las fechas de ${ch.length} publicaciones programadas.`);
    if(pl.liveMoved) partes.push('El nuevo orden de lo publicado queda guardado en el estudio. En Instagram no cambia.');
    if(!(await EstudioAsk({ title: '¿Guardar el nuevo orden?', text: partes.join('\n\n'), ok: 'Guardar' }))) return;
    $('freeSave').disabled = true;
    try{
      // Se comprueba que nada haya cambiado mientras se probaba el orden
      const fresh = (await api.plan()).posts || [];
      for(const id of state.free.sched){
        const p = fresh.find(x => x.id === id);
        if(!p || p.status !== 'scheduled' || p.scheduledAt !== state.free.orig[id]) throw new Error('Cambió una publicación mientras reordenabas. Se descartó la prueba; probá de nuevo.');
      }
      const byId = Object.fromEntries(fresh.map(p => [p.id, p]));
      for(const c of ch) await api.save(Object.assign(clientPost(byId[c.id]), { scheduledAt: c.to }));
      if(pl.liveMoved){
        // las fijadas conservan su lugar en el orden, para cuando se desfijen
        const fixed = pinIds(); let n = 0;
        await storeOrder(orderedItems().map(i => fixed.indexOf(i.id) >= 0 ? i.id : liveIds[n++]), rawPins());
      }
      state.free = null;
      toast('Orden guardado');
    }catch(e){ toast(e.message, true); state.free = null; }
    await refresh();
  }

  /* Arrastrar (solo en modo libre) */
  function setupDrag(grid){
    let from = null;
    grid.querySelectorAll('.es-tile[draggable="true"]').forEach(el => {
      el.addEventListener('dragstart', e => { from = el.dataset.key; el.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', from); });
      el.addEventListener('dragend', () => { el.classList.remove('is-drag'); grid.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); });
    });
    grid.querySelectorAll('.es-tile[data-key]').forEach(el => {
      el.addEventListener('dragover', e => { if(from && el.dataset.key !== from && el.draggable){ e.preventDefault(); el.classList.add('is-over'); } });
      el.addEventListener('dragleave', () => el.classList.remove('is-over'));
      el.addEventListener('drop', e => {
        e.preventDefault(); el.classList.remove('is-over');
        const A = from, B = el.dataset.key; from = null;
        if(!state.free || !A || A === B) return;
        const ia = state.free.order.indexOf(A), ib = state.free.order.indexOf(B);
        if(ia < 0 || ib < 0) return;
        const f = state.free;
        if(!f.sched.has(A) && !f.sched.has(B)){
          // Entre publicadas: se mueve e inserta, como en Instagram (las demás se corren)
          const live = f.order.filter(k => !f.sched.has(k));
          const from_ = live.indexOf(A), to = live.indexOf(B);
          live.splice(from_, 1); live.splice(to, 0, A);
          let n = 0; f.order = f.order.map(k => f.sched.has(k) ? k : live[n++]);
        } else {
          // Si hay una programada de por medio, se intercambian (y con ellas sus fechas)
          [f.order[ia], f.order[ib]] = [f.order[ib], f.order[ia]];
        }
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
        <span class="es-cal__n mono">${day}${state.notes.filter(n => n.date === key && !n.done).length ? `<i class="es-cal__note" title="Notas de este día">${state.notes.filter(n => n.date === key && !n.done).length}</i>` : ''}</span>
        ${items.slice(0, MAX).map(p => `<div class="es-chip es-chip--${p.status} es-chip--${p.platform}"><i></i><span class="es-chip__t mono">${fmtTime(p.scheduledAt)}</span><span class="es-chip__name">${esc(p.title || KIND_NAME[p.kind])}</span></div>`).join('')}
        ${items.length > MAX ? `<div class="es-chip__more mono">+${items.length - MAX} más</div>` : ''}
      </div>`;
    }
    $('calGrid').innerHTML = head + cells;
    $('calGrid').querySelectorAll('.es-cal__cell[data-date]').forEach(c => c.addEventListener('click', () => { state.selDay = c.dataset.date; renderCal(); }));
    renderDay();
    renderCalNotes();
  }

  // Foto y nombre de la publicación a la que está pegada una nota
  function postChip(id){
    if(!id) return '';
    const p = state.posts.find(x => x.id === id);
    if(!p) return '<span class="es-notepost"><span class="es-notepost__img"></span><span class="es-notepost__t">publicación borrada</span></span>';
    return `<span class="es-notepost"><span class="es-notepost__img">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" />` : ''}</span><span class="es-notepost__t">${esc(p.title || KIND_NAME[p.kind])}${p.scheduledAt ? ' · ' + esc(fmtShort(p.scheduledAt)) : ''}</span></span>`;
  }

  /* Columna "Notas" al costado del calendario: generales y de publicaciones, por separado */
  function renderCalNotes(){
    const box = $('calNotes'); if(!box) return;
    const pending = state.notes.filter(n => !n.done).sort((a, b) => b.updatedAt - a.updatedAt);
    const general = pending.filter(n => !n.postId), ofPost = pending.filter(n => n.postId);
    const dayTxt = k => { const [y, m, d] = k.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)}`; };
    const mini = n => {
      return `<button type="button" class="es-mini es-mini--${n.color}" data-cnote="${esc(n.id)}">${esc(n.text)}<small class="mono">${esc(n.author || '')}${n.date ? ' · ' + esc(dayTxt(n.date)) : ''}</small>${postChip(n.postId)}</button>`;
    };
    const group = (title, arr) => arr.length ? `<h4 class="es-calnotes__h mono">${title} <span>${arr.length}</span></h4><div class="es-day__notes">${arr.slice(0, 6).map(mini).join('')}</div>${arr.length > 6 ? `<p class="es-note mono">y ${arr.length - 6} más en la pestaña Notas</p>` : ''}` : '';
    box.innerHTML = `<div class="es-calnotes__head"><h3 class="es-day__title">Notas</h3><button type="button" class="es-link mono" id="calNoteNew">+ Nota</button></div>` +
      (pending.length ? group('Generales', general) + group('De publicaciones', ofPost) : '<p class="es-empty mono">No hay notas pendientes.</p>') +
      `<button type="button" class="es-link mono es-link--left" id="calNoteAll">Ver todas →</button>`;
    box.querySelectorAll('[data-cnote]').forEach(b => b.addEventListener('click', () => window.EstudioNotes && window.EstudioNotes.edit(b.dataset.cnote)));
    $('calNoteNew').addEventListener('click', () => window.EstudioNotes && window.EstudioNotes.edit(null, state.selDay ? { date: state.selDay } : {}));
    $('calNoteAll').addEventListener('click', () => { state.view = 'notes'; render(); });
  }

  /* Notas de la publicación que se está editando */
  function renderEdNotes(){
    const e = state.editing, box = $('edNoteList'); if(!e || !box) return;
    const list = state.notes.filter(n => n.postId === e.id).sort((a, b) => (a.done - b.done) || (b.updatedAt - a.updatedAt));
    box.innerHTML = list.map(n => `<button type="button" class="es-mini es-mini--${n.color}${n.done ? ' is-done' : ''}" data-ednote="${esc(n.id)}">${esc(n.text)}<small class="mono">${esc(n.author || '')}${n.done ? ' · hecha' : ''}</small></button>`).join('');
    box.querySelectorAll('[data-ednote]').forEach(b => b.addEventListener('click', () => window.EstudioNotes && window.EstudioNotes.edit(b.dataset.ednote)));
  }

  function renderDay(){
    const key = state.selDay; if(!key) return;
    const [y, m, d] = key.split('-').map(Number);
    const items = postsOfDay(key);
    const dayNotes = state.notes.filter(n => n.date === key);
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
      ${dayNotes.length ? `<div class="es-day__notes">${dayNotes.map(n => `<button type="button" class="es-mini es-mini--${n.color}${n.done ? ' is-done' : ''}" data-note="${esc(n.id)}">${esc(n.text)}<small class="mono">${esc(n.author || '')}${n.done ? ' · hecha' : ''}</small>${postChip(n.postId)}</button>`).join('')}</div>` : ''}
      <button type="button" class="btn" id="dayNew">+ Nueva publicación este día</button>
      <button type="button" class="es-link mono" id="dayNewNote">+ Nota para este día</button>`;
    $('dayPanel').querySelectorAll('[data-note]').forEach(b => b.addEventListener('click', () => window.EstudioNotes && window.EstudioNotes.edit(b.dataset.note)));
    $('dayNewNote').addEventListener('click', () => window.EstudioNotes && window.EstudioNotes.edit(null, { date: key }));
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
        <td><span class="es-badge es-badge--${p.status} mono">${STATUS_NAME[p.status]}</span>${missText(p) ? `<small class="es-miss mono">${esc(missText(p))}</small>` : ''}${p.error ? `<small class="es-err mono">${errHtml(p.error)}</small>` : ''}</td>
      </tr>`).join('') + '</tbody></table>' : '<p class="es-empty mono">Todavía no hay publicaciones. Creá la primera con “Nueva publicación”.</p>';
    $('listBox').querySelectorAll('tr[data-id]').forEach(r => r.addEventListener('click', () => openEditor(r.dataset.id)));
  }

  /* ── Historias: las que están al aire (24 h) y las programadas, como los círculos de Instagram ── */
  function renderStories(){
    const box = $('stories'); if(!box) return;
    const live = (state.feed.stories || []).slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    const planned = state.onlyLive ? [] : state.posts.filter(p => p.platform === 'instagram' && p.kind === 'story' &&
      (p.status === 'scheduled' || p.status === 'publishing' || p.status === 'failed' || (state.drafts && (p.status === 'draft' || p.status === 'ready'))))
      .sort((a, b) => (Date.parse(a.scheduledAt) || Infinity) - (Date.parse(b.scheduledAt) || Infinity));
    const card = (cls, attr, thumb, label, count) => `<button type="button" class="es-storycard ${cls}" ${attr}>
      <span class="es-storycard__img">${thumb ? `<img src="${esc(thumb)}" alt="" referrerpolicy="no-referrer" />` : ''}${count > 1 ? `<span class="es-storycard__count mono">${count}</span>` : ''}</span>
      <span class="es-storycard__label mono">${esc(label)}</span></button>`;
    const when = p => p.status === 'failed' ? 'falló' : (p.status === 'publishing' ? 'saliendo' : (p.scheduledAt ? `${fmtShort(p.scheduledAt)} ${fmtTime(p.scheduledAt)}` : 'borrador'));
    box.innerHTML = '<button type="button" class="es-storycard es-storycard--new" id="storyNew"><span class="es-storycard__img">+</span><span class="es-storycard__label mono">nueva</span></button>' +
      planned.map(p => card('is-plan' + (p.status === 'failed' ? ' is-failed' : ''), `data-splan="${esc(p.id)}"`, p.thumb, when(p), p.media.length)).join('') +
      live.map((s, i) => card('is-live', `data-slive="${i}"`, s.thumb, 'al aire', 1)).join('');
    // Como en Instagram: aro en la foto de perfil cuando hay una historia al aire
    const av = $('profAvatar'); av.classList.toggle('has-story', !!live.length);
    av.onclick = live.length ? () => openPreview({ item: live[0], story: true }) : null;
    $('storyNew').addEventListener('click', () => { openEditor(null); $('edKind').value = 'story'; $('edKind').dispatchEvent(new Event('change', { bubbles: true })); });
    box.querySelectorAll('[data-slive]').forEach(b => b.addEventListener('click', () => openPreview({ item: live[+b.dataset.slive], story: true })));
    box.querySelectorAll('[data-splan]').forEach(b => b.addEventListener('click', () => openPreview({ post: state.posts.find(p => p.id === b.dataset.splan) })));
  }

  /* ───────────── vista previa ───────────── */

  const pv = { slides: [], i: 0, post: null };

  function openPreview(src){
    const p = src.post, it = src.item;
    if(!p && !it) return;
    const kind = p ? p.kind : (src.story ? 'story' : (it.type === 'CAROUSEL_ALBUM' ? 'carousel' : (it.type === 'VIDEO' ? 'reel' : 'image')));
    // Si el archivo todavía está guardado (no se publicó), se ve el original; si no, la miniatura.
    const hasFiles = p && !DEMO && p.media.length && p.status !== 'published';
    pv.post = p || null; pv.i = 0; pv.kind = kind;
    pv.slides = hasFiles
      ? p.media.map((m, i) => ({ type: m.type, url: `${WORKER_URL}/m/${m.id}`, thumb: i === 0 ? p.thumb : '' }))
      : [{ type: kind === 'reel' || kind === 'video' ? 'video' : 'image', url: '', thumb: p ? p.thumb : it.thumb }];
    if(hasFiles && p.kind === 'reel' && p.cover) pv.slides[0].thumb = `${WORKER_URL}/m/${p.cover.id}`;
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
        ${p && p.error ? `<p class="es-err mono">${errHtml(p.error)}</p>` : ''}
        ${p && state.notes.some(n => n.postId === p.id && !n.done) ? `<div class="es-pv__notes">${state.notes.filter(n => n.postId === p.id && !n.done).map(n => `<div class="es-mini es-mini--${n.color}">${esc(n.text)}<small class="mono">${esc(n.author || '')}</small></div>`).join('')}</div>` : ''}
        ${link && link !== '#' ? `<a class="es-pv__link mono" href="${esc(link)}" target="_blank" rel="noopener">Ver en ${platform === 'instagram' ? 'Instagram' : 'TikTok'} ↗</a>` : ''}
      </div>`;
    paintAvatar($('pvAvatar'));
    $('pvEdit').hidden = !(p && p.status !== 'published' && p.status !== 'publishing');
    const igId = src.story ? null : (it ? it.id : (p && p.status === 'published' ? p.igMediaId : null));
    pv.igId = igId && state.feed.items.some(i => i.id === igId) ? igId : null;
    paintPinButton();
    paintSlide();
    $('preview').hidden = false; document.body.classList.add('es-noscroll');
  }

  function paintPinButton(){
    const b = $('pvPin');
    b.hidden = !pv.igId;
    if(pv.igId) b.textContent = pinIds().indexOf(pv.igId) >= 0 ? 'Quitar fijada' : 'Fijar';
  }

  async function togglePin(){
    const id = pv.igId; if(!id) return;
    let pins = rawPins().filter(x => state.feed.items.some(i => i.id === x));
    const was = pins.indexOf(id) >= 0;
    if(!was && pins.length >= 3){ toast('Instagram deja fijar hasta 3. Quitá una primero.', true); return; }
    pins = was ? pins.filter(x => x !== id) : [id].concat(pins);
    $('pvPin').disabled = true;
    try{
      await storeOrder(savedOrder(), pins);
      render(); paintPinButton();
      toast(was ? 'Ya no está fijada en el estudio' : 'Fijada en el estudio. Acordate de fijarla también en Instagram.');
    }catch(e){ toast(e.message, true); }
    $('pvPin').disabled = false;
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
      status: p.status, thumb: p.thumb, media: p.media, notes: p.notes, cover: p.cover || null };
  }

  // Las historias no llevan texto: se oculta el campo
  function toggleCaption(){
    const story = $('edKind').value === 'story';
    $('edFieldCaption').hidden = story;
    if(story) $('edCaption').value = '';
    const hints = {
      image: 'Una sola foto. Si no es 3:4 (como las publis), usá “Encuadrar”.',
      carousel: 'De 2 a 10 piezas (fotos o videos) que se deslizan hacia el costado. Subilas en el orden en que van.',
      reel: 'Video vertical 9:16 en MP4. Se ve en el feed y en la pestaña de Reels.',
      story: 'Fotos o videos verticales 9:16. Duran 24 horas y no llevan texto. Si subís varias (hasta 10), salen como historias seguidas en el orden de la lista: arrastralas para ordenarlas.',
      video: 'Video vertical 9:16 en MP4.',
    };
    $('edKindHint').textContent = hints[$('edKind').value] || '';
    paintCover();
  }

  /* ── Portada del reel: va aparte del video, en 9:16. En la grilla se ve recortada a 3:4 ── */
  const wantsCover = () => $('edKind').value === 'reel' && $('edPlatform').value === 'instagram';

  function paintCover(){
    const e = state.editing; if(!e) return;
    $('edFieldCover').hidden = !wantsCover();
    if(!wantsCover()) return;
    const c = e.cover, busy = !!c && c.progress != null && c.progress < 1;
    const src = c ? (c.thumb || (!DEMO && e.status !== 'published' ? `${WORKER_URL}/m/${c.id}` : e.thumb)) : '';
    $('edCoverImg').innerHTML = src ? `<img src="${esc(src)}" alt="Portada" />` : '';
    const msg = $('edCoverMsg');
    msg.textContent = !c ? 'Sin portada, Instagram usa un cuadro del video.' : (c.failed ? '✕ ' + c.failed : (busy ? 'Subiendo…' : 'Así se va a ver en la grilla del perfil.'));
    msg.classList.toggle('is-error', !!(c && c.failed));
    $('edCoverPick').hidden = e._locked;
    $('edCoverAdjust').hidden = e._locked || !c || busy || (DEMO && !c.orig);
    $('edCoverDel').hidden = e._locked || !c || busy;
    $('edCoverRetry').hidden = e._locked || !(c && c.failed && c.pending);
  }

  async function setCover(blob, name, orig){
    const e = state.editing; if(!e) return;
    const c = { id: uid(), type: 'image', name, orig, progress: 0, thumb: await thumbOf(blob, 'image') };
    e.cover = c;
    await sendFile(c, blob);
  }

  function frameCover(src, orig){
    window.EstudioFrame.open({
      blob: src, kind: 'reelcover',
      onError: err => setStatus(err.message, true),
      onApply: blob => setCover(blob, 'portada.jpg', orig),
    });
  }

  async function pickCover(file){
    if(!state.editing || !file) return;
    if(!file.type.startsWith('image/')){ setStatus('La portada tiene que ser una imagen.', true); return; }
    let img; try{ img = await loadImage(file); }catch{ setStatus('No pude abrir esa imagen.', true); return; }
    // Si no es 9:16 (o pesa demasiado para Instagram) se abre el encuadre
    if(Math.abs((img.naturalWidth / img.naturalHeight) / (9 / 16) - 1) > 0.02 || file.size > 8e6) return frameCover(file, file);
    let blob = file, name = file.name;
    if(file.type !== 'image/jpeg'){ const j = await toJpeg(file, file.name); blob = j.blob; name = j.name; }
    await setCover(blob, name, file);
  }

  // Los errores de Instagram vienen en inglés técnico: acá se traducen a qué hacer
  function friendlyError(msg){
    const raw = String(msg || '');
    const rules = [
      [/code 190|access token|OAuthException|token/i, 'Instagram rechazó la conexión (el token venció o se revocó). Generá un token nuevo en Meta y reemplazá IG_TOKEN en Cloudflare.'],
      [/code 10\b|code 200\b|permission|permiso/i, 'Al token le falta un permiso (instagram_content_publish). Agregalo en Meta, generá un token nuevo y reemplazá IG_TOKEN.'],
      [/aspect|ratio|proporci|2207009|2207010/i, 'Instagram no aceptó la proporción de la foto. Tocá “Encuadrar” y elegí 4:5 o 3:4.'],
      [/code 4\b|code 17\b|code 32\b|limit|rate/i, 'Instagram puso un límite temporal. Esperá un rato y volvé a programarla.'],
      [/code 9007|code 9004|media|procesar|process/i, 'Instagram no pudo procesar el archivo. Probá con una foto JPG o un video MP4 (H.264, audio AAC).'],
    ];
    const hit = rules.find(([re]) => re.test(raw));
    return { text: hit ? hit[1] : 'Instagram devolvió un error. Revisá el detalle y volvé a programarla.', raw };
  }
  const errHtml = msg => { const f = friendlyError(msg); return `${esc(f.text)}<small class="es-err__raw">Detalle técnico: ${esc(f.raw)}</small>`; };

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
    $('edDate').value = dateInput || toInput(e.scheduledAt);    $('edCount').textContent = `(${e.caption.length}/2200)`;
    [...$('editor').querySelectorAll('input,select,textarea')].forEach(el => { if(el.type !== 'file') el.disabled = e._locked; });
    $('edDelete').hidden = !p || e.status === 'publishing';
    ['edDraft', 'edNow', 'edSchedule'].forEach(i => { $(i).hidden = e._locked; });
    const info = $('edInfo'); info.hidden = true;
    if(e.status === 'published'){ info.hidden = false; info.innerHTML = 'Publicada' + (e.publishedAt ? ' el ' + esc(fmtLong(e.publishedAt)) : '') + (e.permalink && e.permalink !== '#' ? ` · <a href="${esc(e.permalink)}" target="_blank" rel="noopener">ver en ${e.platform === 'instagram' ? 'Instagram' : 'TikTok'} ↗</a>` : ''); }
    else if(e.status === 'publishing'){ info.hidden = false; info.textContent = 'Se está publicando ahora. Esperá un momento.'; }
    else if(e.status === 'failed'){ info.hidden = false; info.className = 'es-info mono is-error'; info.innerHTML = '<b>No se pudo publicar.</b> ' + errHtml(e.error || 'error desconocido') + '<br>Corregilo y volvé a tocar “Programar”.'; }
    setStatus('');
    state.tried = false;
    renderFiles();
    paintCover();
    updateMissing();
    renderEdNotes();
    $('modal').hidden = false; document.body.classList.add('es-noscroll');
  }

  async function closeEditor(){
    if(state.busy && !(await EstudioAsk({ title: 'Se está subiendo un archivo', text: 'Si cerrás ahora, puede quedar sin subir.', ok: 'Cerrar igual', danger: true }))) return;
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
      scheduledAt: d ? new Date(d).toISOString() : null, status: e.status, media: e.media, cover: wantsCover() ? e.cover : null };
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
      fmt: $('edKind').value === 'carousel' && i > 0 && e.media[0].w ? nearestShape(e.media[0])[0] : null, // historias 9:16, feed 3:4
      onError: err => setStatus(err.message, true),
      async onApply(blob, info){
        state.busy++; m.progress = 0; renderFiles();
        try{
          await api.upload(m.id, blob, p => { m.progress = p; renderFiles(); }, m.name);
          m.progress = 1; m.w = info.w; m.h = info.h;
          m.thumb = await thumbOf(blob, 'image');
        }catch(err){ m.failed = 'No se subió el encuadre: ' + err.message; m.pending = blob; m.progress = 1; }
        finally{ state.busy--; refreshThumb(); renderFiles(); }
      },
    });
  }

  function renderFiles(){
    const e = state.editing; if(!e) return;
    const many = e.media.length > 1;
    $('edFiles').innerHTML = e.media.map((m, i) => `<div class="es-file${m.failed ? ' is-failed' : ''}${many && !e._locked ? ' is-drag-able' : ''}" data-fi="${i}"${many && !e._locked ? ' draggable="true"' : ''}>
      ${many && !e._locked ? '<span class="es-file__grip" aria-hidden="true">⋮⋮</span>' : ''}
      <span class="es-file__n mono">${i + 1}</span>
      <span class="es-file__img">${m.type !== 'video' && (m.thumb || !DEMO) && e.status !== 'published' ? `<img src="${esc(m.thumb || `${WORKER_URL}/m/${m.id}`)}" alt="" draggable="false" />` : (m.thumb ? `<img src="${esc(m.thumb)}" alt="" draggable="false" />` : '▶')}</span>
      <span class="es-file__name">${esc(m.name || m.type)}</span>
      <span class="es-file__t mono">${m.type === 'video' ? 'video' : 'foto'}${m.progress != null && m.progress < 1 ? ' · subiendo ' + Math.round(m.progress * 100) + '%' : ''}</span>
      ${e._locked ? '' : `${m.type === 'image' && (m.orig || !DEMO) ? `<button type="button" class="es-link mono" data-frame="${i}" ${m.progress != null && m.progress < 1 ? 'disabled' : ''}>Encuadrar</button>` : ''}<button type="button" class="es-link mono" data-up="${i}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="es-link mono" data-rm="${i}">✕</button>`}
      ${m.failed ? `<span class="es-file__fail mono">✕ ${esc(m.failed)}. ${m.pending ? `<button type="button" class="es-link mono" data-retry="${i}">Reintentar</button>` : 'Quitalo y subí otro.'}</span>` : ''}
      ${!e._locked ? shapeIssues($('edKind').value, e.media).filter(x => x.i === i).map(x => `<span class="es-file__hint mono">${esc(x.msg)}</span>`).join('') : ''}
    </div>`).join('');
    $('edDrop').hidden = e._locked;
    paintCover();
    e.media.forEach(m => {
      if(DEMO || m.w || m.probed || e.status === 'published') return;
      m.probed = true;
      const done = (w, h) => { m.w = w; m.h = h; if(state.editing === e) renderFiles(); };
      if(m.type === 'video'){ const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight); v.src = `${WORKER_URL}/m/${m.id}`; }
      else { const img = new Image(); img.onload = () => done(img.naturalWidth, img.naturalHeight); img.src = `${WORKER_URL}/m/${m.id}`; }
    });
    $('edFiles').querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { e.media.splice(+b.dataset.rm, 1); refreshThumb(); renderFiles(); }));
    updateMissing();
    $('edFiles').querySelectorAll('[data-retry]').forEach(b => b.addEventListener('click', () => { const m = e.media[+b.dataset.retry]; if(m && m.pending) sendFile(m, m.pending); }));
    $('edFiles').querySelectorAll('[data-frame]').forEach(b => b.addEventListener('click', () => frameFile(+b.dataset.frame)));
    // Arrastrar una pieza para cambiar el orden en que sale
    let from = null;
    $('edFiles').querySelectorAll('.es-file[draggable="true"]').forEach(row => {
      row.addEventListener('dragstart', ev => { from = +row.dataset.fi; row.classList.add('is-drag'); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(from)); });
      row.addEventListener('dragend', () => { from = null; row.classList.remove('is-drag'); });
      row.addEventListener('dragover', ev => { if(from == null) return; ev.preventDefault(); row.classList.add('is-over'); });
      row.addEventListener('dragleave', () => row.classList.remove('is-over'));
      row.addEventListener('drop', ev => {
        if(from == null) return;
        ev.preventDefault();
        const to = +row.dataset.fi, moved = from; from = null;
        if(to === moved){ row.classList.remove('is-over'); return; }
        const [item] = e.media.splice(moved, 1); e.media.splice(to, 0, item);
        refreshThumb(); renderFiles();
      });
    });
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
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 1));
    return { blob: out, name: name.replace(/\.[^.]+$/, '') + '.jpg' };
  }

  async function refreshThumb(){
    const e = state.editing; if(!e) return;
    if(wantsCover() && e.cover && !e.cover.failed){ if(e.cover.thumb) e.thumb = e.cover.thumb; return; }
    if(!e.media.length){ e.thumb = ''; return; }
    const first = e.media[0];
    // Al reordenar una publicación ya guardada, la miniatura de la nueva primera se arma desde el Worker
    if(!first.thumb && !DEMO){
      try{ const b = await (await fetch(`${WORKER_URL}/m/${first.id}`)).blob(); if(b.size) first.thumb = await thumbOf(b, first.type); }catch{}
    }
    if(first.thumb && e.media[0] === first) e.thumb = first.thumb;
  }

  async function addFiles(files){
    const e = state.editing; if(!e) return;
    for(const f of files){
      const isVideo = f.type.startsWith('video/');
      const reject = why => { e.media.push({ id: uid(), type: isVideo ? 'video' : 'image', name: f.name, progress: 1, thumb: '', failed: why }); renderFiles(); };
      if(!isVideo && !f.type.startsWith('image/')) { reject('No es una foto ni un video'); continue; }
      if(e.platform === 'tiktok' && !isVideo){ reject('TikTok solo acepta video'); continue; }
      if(f.size > 400 * 1024 * 1024){ reject('Pesa más de 400 MB'); continue; }
      let blob = f, nameOut = f.name;
      if(!isVideo && f.type !== 'image/jpeg' && e.platform === 'instagram'){ try{ const j = await toJpeg(f, f.name); blob = j.blob; nameOut = j.name; }catch{ reject('No se pudo convertir a JPG'); continue; } }
      let dims = {};
      try{
        if(isVideo){ const v = await loadVideoFrame(blob); dims = { w: v.videoWidth, h: v.videoHeight }; }
        else { const im = await loadImage(blob); dims = { w: im.naturalWidth, h: im.naturalHeight }; }
      }catch{}
      const m = { id: uid(), type: isVideo ? 'video' : 'image', name: nameOut, progress: 0, thumb: await thumbOf(blob, isVideo ? 'video' : 'image'),
        orig: isVideo ? null : f, w: dims.w, h: dims.h };
      e.media.push(m); refreshThumb(); renderFiles();
      await sendFile(m, blob);
    }
  }

  // Sube (o vuelve a subir) un archivo. Si falla, queda marcado y con el archivo a mano para reintentar.
  async function sendFile(m, blob){
    state.busy++; delete m.failed; m.progress = 0; renderFiles();
    try{
      await api.upload(m.id, blob, p => { m.progress = p; renderFiles(); }, m.name);
      delete m.pending;
    }catch(err){
      m.failed = 'No se subió: ' + err.message; m.pending = blob;
    }finally{ m.progress = 1; state.busy--; refreshThumb(); renderFiles(); }
  }

  function collect(status){
    const e = state.editing;
    e.platform = $('edPlatform').value; e.kind = $('edKind').value; e.title = $('edName').value.trim();
    e.caption = e.kind === 'story' ? '' : $('edCaption').value;
    const d = $('edDate').value; e.scheduledAt = d ? new Date(d).toISOString() : null;
    e.status = status;
    const cover = wantsCover() && e.cover ? { id: e.cover.id, name: e.cover.name } : null;
    return Object.assign(clientPost(e), { media: e.media.map(m => ({ id: m.id, type: m.type, name: m.name })), cover, thumb: e.thumb || '' });
  }

  function validate(post, status){
    if(state.busy) return 'Esperá a que termine de subirse el archivo.';
    if(state.editing.media.some(m => m.failed) || (wantsCover() && state.editing.cover && state.editing.cover.failed)){
      state.tried = true; updateMissing();
      return 'Un archivo no se subió, así que no se guardó nada. Reintentalo o quitalo (mirá la lista de archivos).';
    }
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
    const odd = status !== 'draft' ? shapeIssues(post.kind, state.editing.media) : [];
    if(odd.length && !(await EstudioAsk({ title: 'Revisá la proporción', text: issuesText(odd), ok: status === 'now' ? 'Publicar igual' : 'Programar igual' }))) return;
    setStatus(status === 'now' ? 'Publicando…' : 'Guardando…');
    try{
      const res = await api.save(post);
      if(post.cover && res && res.post && !res.post.cover){
        await api.save(Object.assign({}, post, { status: 'draft' }));
        setStatus('El Worker de Cloudflare todavía no guarda portadas: pegá la versión nueva. Quedó como borrador, no se programó nada.', true);
        return;
      }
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
    $('freeCopy').addEventListener('click', copyFreeOrder);
    $('freeReset').addEventListener('click', async () => {
      if(!(await EstudioAsk({ title: '¿Volver al orden de Instagram?', text: 'Se borra el orden guardado en el estudio.', ok: 'Restablecer', danger: true }))) return;
      try{ await storeOrder([], rawPins()); state.free = null; await refresh(); toast('Orden restablecido'); }catch(e){ toast(e.message, true); }
    });

    // Guía de uso: se muestra la primera vez y se puede volver a abrir con "? Cómo se usa"
    const guide = $('guide');
    if(!localStorage.getItem('estHelpDone')) guide.hidden = false;
    $('guideClose').addEventListener('click', () => { guide.hidden = true; localStorage.setItem('estHelpDone', '1'); });
    $('helpBtn').addEventListener('click', () => {
      if(state.view !== 'feed'){ state.view = 'feed'; render(); }
      guide.hidden = !guide.hidden; if(!guide.hidden) guide.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('optDrafts').addEventListener('change', e => { state.drafts = e.target.checked; render(); });
    $('optOnlyLive').addEventListener('change', e => { state.onlyLive = e.target.checked; render(); });
    $('syncBtn').addEventListener('click', syncNow);

    $('calPrev').addEventListener('click', () => { state.cal = new Date(state.cal.getFullYear(), state.cal.getMonth() - 1, 1); renderCal(); });
    $('calNext').addEventListener('click', () => { state.cal = new Date(state.cal.getFullYear(), state.cal.getMonth() + 1, 1); renderCal(); });
    $('calToday').addEventListener('click', () => { state.cal = new Date(); renderCal(); });

    document.querySelectorAll('[data-pclose]').forEach(el => el.addEventListener('click', closePreview));
    $('pvEdit').addEventListener('click', () => { const id = pv.post && pv.post.id; closePreview(); if(id) openEditor(id); });
    $('pvPin').addEventListener('click', togglePin);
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
    $('edKind').addEventListener('change', () => { toggleCaption(); if(state.editing){ renderFiles(); refreshThumb(); } });
    $('edCoverInput').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; pickCover(f); });
    $('edCoverDel').addEventListener('click', () => { state.editing.cover = null; state.editing.thumb = ''; refreshThumb(); paintCover(); updateMissing(); });
    $('edCoverRetry').addEventListener('click', () => { const c = state.editing.cover; if(c && c.pending) sendFile(c, c.pending); });
    $('edCoverAdjust').addEventListener('click', async () => {
      const c = state.editing && state.editing.cover; if(!c) return;
      let src = c.orig;
      if(!src){ try{ src = await (await fetch(`${WORKER_URL}/m/${c.id}`)).blob(); if(!src.size) throw new Error(); }catch{ setStatus('No pude abrir la portada guardada. Volvé a subirla.', true); return; } }
      frameCover(src, src);
    });
    $('edCaption').addEventListener('input', () => { $('edCount').textContent = `(${$('edCaption').value.length}/2200)`; });
    $('edInput').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
    ['dragover', 'dragenter'].forEach(ev => $('edDrop').addEventListener(ev, e => { e.preventDefault(); $('edDrop').classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => $('edDrop').addEventListener(ev, () => $('edDrop').classList.remove('is-over')));
    $('edDrop').addEventListener('drop', e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });

    $('editor').addEventListener('submit', e => { e.preventDefault(); submit('scheduled'); });
    $('edDraft').addEventListener('click', () => submit('draft'));
    $('edNow').addEventListener('click', async () => { if(await EstudioAsk({ title: '¿Publicar ahora mismo?', text: 'Sale en Instagram en menos de un minuto.', ok: 'Publicar ahora' })) submit('now'); });
    $('edDelete').addEventListener('click', async () => {
      const e = state.editing; if(!e || !(await EstudioAsk({ title: '¿Eliminar esta publicación?', text: 'No se puede deshacer.', ok: 'Eliminar', danger: true }))) return;
      try{ if(!e.isNew) await api.del(e.id); closeEditor(); await refresh(); toast('Eliminada'); }catch(err){ setStatus(err.message, true); }
    });

    const qs = new URLSearchParams(location.search);
    if(qs.get('tiktok') === 'ok') toast('TikTok conectado');
    if(qs.get('tiktok') === 'error') toast('No se pudo conectar TikTok', true);

    setLoading(true);
    refresh().finally(() => setLoading(false));
    setInterval(() => { if(!document.hidden && $('modal').hidden && $('preview').hidden) refresh(); }, 30000);
    document.addEventListener('visibilitychange', () => { if(!document.hidden && $('modal').hidden) refresh(); });
  }

  window.Estudio = { api, state, esc, toast, MESES, KIND_NAME, STATUS_NAME, postChip, fmtLong, openPreview: id => { const p = state.posts.find(x => x.id === id); if(p) openPreview({ post: p }); }, renderAll: () => { render(); if(state.editing) renderEdNotes(); } };
  $('edNoteNew').addEventListener('click', () => {
    const e = state.editing; if(!e || !window.EstudioNotes) return;
    const d = $('edDate').value;
    window.EstudioNotes.edit(null, { kind: 'post', postId: e.id, date: d ? d.slice(0, 10) : '', _title: $('edName').value.trim() });
  });
  init();
})();
