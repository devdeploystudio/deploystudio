/* ═══════════════════════════════════════════════
   estudio - Cloudflare Worker
   Back de /estudio (calendario de publicaciones de Deploy). Hace cuatro
   cosas, todo en el plan gratis y sin base de datos (solo un namespace
   de KV, igual que worker/contract.js):

   1. Login con mail + contraseña (solo Nacho y Maru).
   2. Guarda el plan (las publicaciones programadas) en KV.
   3. Guarda los archivos (fotos / videos) en KV, partidos en pedazos de
      20 MB, y los sirve en una URL pública (/m/<id>) mientras Instagram
      los necesita. Se borran solos apenas se publica.
   4. Cada minuto (Cron Trigger) revisa qué publicación ya llegó a su
      hora y la publica en Instagram (API oficial) o TikTok. También
      trae el feed real de Instagram para que la grilla muestre lo ya
      publicado + lo programado.

   RUTAS (todas piden "Authorization: Bearer <token>" salvo las públicas)
     POST /login            { email, password } → { ok, token, email }
     POST /verify           { token }           → { ok, email }
     GET  /plan                                  → { posts }
     POST /post             { post }             → upsert de UNA publicación
     DELETE /post/<id>                           → la borra (y sus archivos)
     POST /publish/<id>                          → la manda a publicar ya
     PUT  /media/<id>/<n>   (cuerpo = bytes)     → sube el pedazo n
     POST /media/<id>/commit { chunks,size,type,name }
     GET  /feed                                  → feed de Instagram (cache)
     POST /sync                                  → fuerza traer el feed
     GET  /notes                                 → las notas (papelitos)
     POST /note        { note }                  → crea o edita una nota
     DELETE /note/<id>                           → la borra
     GET  /stats                                 → métricas guardadas (cuenta, publicaciones, seguidores por día)
     POST /stats/refresh                         → pide actualizar las métricas ya
     GET  /followers                             → lista de cortes de seguidores subidos
     POST /followers   { at, followers, following } → guarda un corte nuevo
     GET  /followers/<id>                        → un corte completo
     DELETE /followers/<id>                      → borra un corte
     GET  /status                                → estado de las conexiones
     GET  /m/<id>                  (PÚBLICA)     → el archivo (lo lee Instagram)
     GET  /auth/tiktok/callback    (PÚBLICA)     → vuelta del login de TikTok
     POST /auth/tiktok/url                       → link para conectar TikTok

   CONFIGURACIÓN (ver "Estudio - puesta en marcha.md")
     KV namespace  ESTUDIO            (Settings → Bindings → KV)
     Secrets       ESTUDIO_SECRET     texto largo random (firma las sesiones)
                   ESTUDIO_USERS      {"mail1@x.com":"clave1","mail2@x.com":"clave2"}
                   IG_TOKEN           token largo de Instagram (primera vez)
                   TIKTOK_CLIENT_SECRET   (solo si se usa TikTok)
     Variables     IG_USER_ID         id numérico de la cuenta de Instagram
                   IG_API_BASE        solo si el token es de login de Facebook / unificado: https://graph.facebook.com
                   WORKER_URL         https://estudio.<tu-subdominio>.workers.dev
                   TIKTOK_CLIENT_KEY  (solo si se usa TikTok)
                   TIKTOK_AUDITED     "true" cuando TikTok apruebe la app
     Cron Trigger  * * * * *          (cada minuto)

   Pegar el archivo entero en el Worker, igual que los otros.
   ═══════════════════════════════════════════════ */

const PRODUCTION_ORIGIN = 'https://deploystudio.com.ar';
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
// El sitio con o sin "www" (y cualquier subdominio propio)
const SITE_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*deploystudio\.com\.ar$/i;

// Dos tipos de token de Instagram:
//  - Con login de Instagram (token de 60 días): IG_API_BASE no se define (usa graph.instagram.com).
//  - Con login de Facebook / "inicio de sesión unificado" (token de usuario del sistema, no vence):
//    IG_API_BASE = https://graph.facebook.com
const igApi = (env) => (env.IG_API_BASE || 'https://graph.instagram.com').replace(/\/+$/, '') + '/v23.0';
const igNoExpiry = (env) => /facebook\.com/i.test(env.IG_API_BASE || '');
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const FEED_SYNC_EVERY_MS = 20 * 60 * 1000;
const IG_REFRESH_WHEN_LEFT_MS = 20 * 24 * 3600 * 1000;
const ID_RE = /^[a-zA-Z0-9-]{8,64}$/;

/* ───────────── helpers generales ───────────── */

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const ok = origin === PRODUCTION_ORIGIN || SITE_ORIGIN.test(origin) || LOCALHOST_ORIGIN.test(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : PRODUCTION_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function toBase64Url(bytes) {
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(str.length + (4 - str.length % 4) % 4, '=');
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return toBase64Url(new Uint8Array(sig));
}
async function makeToken(email, secret, extra) {
  const payload = JSON.stringify({ email, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS, ...extra });
  const b64 = toBase64Url(new TextEncoder().encode(payload));
  return `${b64}.${await hmac(secret, b64)}`;
}
async function readToken(token, secret) {
  const [b64, sig] = String(token || '').split('.');
  if (!b64 || !sig) return null;
  if (!safeEqual(await hmac(secret, b64), sig)) return null;
  let p;
  try { p = JSON.parse(new TextDecoder().decode(fromBase64Url(b64))); } catch { return null; }
  if (!p.email || !p.exp || p.exp < Math.floor(Date.now() / 1000)) return null;
  return p;
}
// Comparación en tiempo constante: no filtra cuántos caracteres coinciden.
function safeEqual(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function kvJson(env, key, fallback) {
  const v = await env.ESTUDIO.get(key, 'json');
  return v == null ? fallback : v;
}
const kvPut = (env, key, val, opts) => env.ESTUDIO.put(key, typeof val === 'string' ? val : JSON.stringify(val), opts);

async function log(env, msg) {
  const arr = await kvJson(env, 'log', []);
  arr.unshift({ t: new Date().toISOString(), msg: String(msg).slice(0, 300) });
  await kvPut(env, 'log', arr.slice(0, 40));
}

/* ───────────── plan (publicaciones) ───────────── */

const SERVER_OWNED = ['igMediaId', 'permalink', 'publishedAt', 'ig', 'tt', 'error', 'attempts', 'storyIndex'];

async function getPlan(env) { return kvJson(env, 'plan', { posts: [] }); }
const savePlan = (env, plan) => kvPut(env, 'plan', plan);

function cleanPost(p) {
  const kinds = ['image', 'carousel', 'reel', 'story', 'video'];
  const plats = ['instagram', 'tiktok'];
  return {
    id: String(p.id),
    platform: plats.includes(p.platform) ? p.platform : 'instagram',
    kind: kinds.includes(p.kind) ? p.kind : 'image',
    title: String(p.title || '').slice(0, 120),
    caption: String(p.caption || '').slice(0, 2200),
    scheduledAt: p.scheduledAt ? new Date(p.scheduledAt).toISOString() : null,
    status: ['draft', 'ready', 'scheduled'].includes(p.status) ? p.status : 'draft',
    thumb: typeof p.thumb === 'string' && p.thumb.length < 120000 ? p.thumb : '',
    media: (Array.isArray(p.media) ? p.media : []).slice(0, 20).map(m => ({
      id: String(m.id), type: m.type === 'video' ? 'video' : 'image', name: String(m.name || '').slice(0, 120),
    })),
    notes: String(p.notes || '').slice(0, 1000),
    // Portada del reel (imagen aparte del video)
    cover: p.cover && ID_RE.test(String(p.cover.id)) ? { id: String(p.cover.id), name: String(p.cover.name || '').slice(0, 120) } : null,
  };
}

// Antes de programar o publicar: todas las piezas tienen que estar guardadas enteras
async function assertMedia(env, post) {
  if (post.kind === 'reel' && post.cover && !(await kvJson(env, `media:${post.cover.id}:meta`, null))) {
    throw new Error('La portada no está subida. Volvé a subirla: no se publica nada hasta que esté.');
  }
  for (let i = 0; i < post.media.length; i++) {
    if (!(await kvJson(env, `media:${post.media[i].id}:meta`, null))) {
      throw new Error(`La pieza ${i + 1} (${post.media[i].name || 'sin nombre'}) no está subida. Volvé a subirla: no se publica nada hasta que estén todas.`);
    }
  }
}

async function upsertPost(env, input) {
  const post = cleanPost(input);
  if (!ID_RE.test(post.id)) throw new Error('id inválido');
  if (post.status === 'scheduled') {
    if (!post.scheduledAt) throw new Error('Falta la fecha para programar');
    if (!post.media.length) throw new Error('Falta subir el archivo para programar');
    await assertMedia(env, post);
  }
  const plan = await getPlan(env);
  const i = plan.posts.findIndex(x => x.id === post.id);
  if (i >= 0) {
    const old = plan.posts[i];
    // Una vez que se está publicando o ya se publicó, el cliente no la toca.
    if (old.status === 'publishing' || old.status === 'published') return old;
    SERVER_OWNED.forEach(k => { if (old[k] !== undefined) post[k] = old[k]; });
    if (post.status === 'scheduled') { delete post.error; post.attempts = 0; delete post.ig; delete post.tt; }
    // Si cambiaron las piezas o su orden, la cuenta de historias ya publicadas deja de valer
    if (post.media.map(m => m.id).join() !== (old.media || []).map(m => m.id).join()) delete post.storyIndex;
    plan.posts[i] = post;
  } else {
    plan.posts.push(post);
  }
  await savePlan(env, plan);
  return post;
}

async function deleteMedia(env, id) {
  const meta = await kvJson(env, `media:${id}:meta`, null);
  if (!meta) return;
  for (let n = 0; n < (meta.chunks || 0); n++) await env.ESTUDIO.delete(`media:${id}:${n}`);
  await env.ESTUDIO.delete(`media:${id}:meta`);
}
async function deletePostMedia(env, post) {
  for (const m of post.media || []) await deleteMedia(env, m.id);
  if (post.cover) await deleteMedia(env, post.cover.id);
}

/* ───────────── archivos ───────────── */

async function putChunk(env, id, n, request) {
  if (!ID_RE.test(id) || !(n >= 0 && n < 50)) return false;
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 24 * 1024 * 1024) return false;
  await env.ESTUDIO.put(`media:${id}:${n}`, buf, { expirationTtl: 60 * 60 * 24 * 45 });
  return true;
}

// Sirve el archivo juntando los pedazos de KV. Lo lee Instagram.
async function serveMedia(env, id, method) {
  if (!ID_RE.test(id)) return new Response('no', { status: 404 });
  const meta = await kvJson(env, `media:${id}:meta`, null);
  if (!meta) return new Response('no existe', { status: 404 });
  const headers = {
    'Content-Type': meta.type || 'application/octet-stream',
    'Content-Length': String(meta.size),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*', // para poder reencuadrar una foto ya subida desde la página
    'X-Robots-Tag': 'noindex',
  };
  if (method === 'HEAD') return new Response(null, { headers });
  const { readable, writable } = new TransformStream();
  (async () => {
    try {
      for (let n = 0; n < meta.chunks; n++) {
        const s = await env.ESTUDIO.get(`media:${id}:${n}`, { type: 'stream' });
        if (!s) throw new Error('falta un pedazo');
        await s.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { await writable.abort(e); }
  })();
  return new Response(readable, { headers });
}

async function readMediaBytes(env, id, from, to) {
  // Devuelve los bytes [from,to) del archivo (para subir a TikTok por tramos).
  const meta = await kvJson(env, `media:${id}:meta`, null);
  const CH = 20 * 1024 * 1024;
  const parts = [];
  for (let n = Math.floor(from / CH); n < meta.chunks && n * CH < to; n++) {
    const buf = new Uint8Array(await env.ESTUDIO.get(`media:${id}:${n}`, 'arrayBuffer'));
    const a = Math.max(from - n * CH, 0), b = Math.min(to - n * CH, buf.length);
    parts.push(buf.subarray(a, b));
  }
  const out = new Uint8Array(to - from);
  let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; });
  return { bytes: out, meta };
}

const mediaUrl = (env, id) => `${env.WORKER_URL}/m/${id}`;

/* ───────────── Instagram ───────────── */

async function igToken(env) {
  let t = await kvJson(env, 'ig:token', null);
  // Si se cambia el secret IG_TOKEN por uno nuevo, se descarta el guardado y se usa el nuevo.
  const boot = env.IG_TOKEN ? env.IG_TOKEN.slice(-10) : null;
  if (env.IG_TOKEN && (!t || (t.boot && t.boot !== boot))) {
    t = { token: env.IG_TOKEN, boot, expiresAt: igNoExpiry(env) ? null : Date.now() + 55 * 24 * 3600 * 1000, since: Date.now() };
    await kvPut(env, 'ig:token', t);
  }
  return t;
}

async function igRefreshIfNeeded(env) {
  const t = await igToken(env);
  if (!t || igNoExpiry(env) || !t.expiresAt) return; // el token del usuario del sistema no vence
  if (t.expiresAt - Date.now() > IG_REFRESH_WHEN_LEFT_MS) return;
  if (Date.now() - (t.since || 0) < 25 * 3600 * 1000) return; // el token tiene que tener +24 h
  const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(t.token)}`);
  const d = await r.json().catch(() => ({}));
  if (d.access_token) {
    await kvPut(env, 'ig:token', { token: d.access_token, boot: t.boot, expiresAt: Date.now() + (d.expires_in || 5184000) * 1000, since: Date.now() });
    await log(env, 'Token de Instagram renovado');
  } else {
    await log(env, 'No se pudo renovar el token de Instagram: ' + JSON.stringify(d).slice(0, 200));
  }
}

async function igCall(env, path, params, method) {
  const t = await igToken(env);
  if (!t) throw new Error('Instagram no está conectado (falta IG_TOKEN)');
  const url = new URL(`${igApi(env)}/${path}`);
  const body = new URLSearchParams({ ...params, access_token: t.token });
  let res;
  if (method === 'POST') res = await fetch(url, { method: 'POST', body });
  else { body.forEach((v, k) => url.searchParams.set(k, v)); res = await fetch(url); }
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.error) throw new Error(d.error ? `${d.error.message} (código ${d.error.code})` : `Instagram respondió ${res.status}`);
  return d;
}

async function igSyncFeed(env) {
  try {
    const d = await igCall(env, `${env.IG_USER_ID}/media`, {
      fields: 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count', limit: '60',
    });
    const items = (d.data || []).map(m => ({
      id: m.id, type: m.media_type, product: m.media_product_type,
      thumb: m.thumbnail_url || m.media_url || '', permalink: m.permalink, timestamp: m.timestamp,
      caption: (m.caption || '').slice(0, 160), likes: m.like_count, comments: m.comments_count,
    }));
    // Perfil (foto, usuario, seguidores). Si falla, el feed igual se guarda.
    let profile = (await kvJson(env, 'ig:feed', {})).profile || null;
    try {
      const me = await igCall(env, env.IG_USER_ID, { fields: 'username,name,profile_picture_url,followers_count,follows_count,media_count' });
      profile = { username: me.username, name: me.name, picture: me.profile_picture_url,
        followers: me.followers_count, following: me.follows_count, media: me.media_count };
    } catch {}
    // Historias activas (las de las últimas 24 h)
    let stories = [];
    try {
      const s = await igCall(env, `${env.IG_USER_ID}/stories`, { fields: 'id,media_type,media_url,thumbnail_url,permalink,timestamp' });
      stories = (s.data || []).map(m => ({ id: m.id, type: m.media_type, thumb: m.thumbnail_url || m.media_url || '', permalink: m.permalink, timestamp: m.timestamp }));
    } catch {}
    await kvPut(env, 'ig:feed', { syncedAt: Date.now(), items, profile, stories });
    try { await statsRecordDaily(env, profile); } catch {}
    return { ok: true, items };
  } catch (e) {
    const prev = await kvJson(env, 'ig:feed', { items: [] });
    await kvPut(env, 'ig:feed', { ...prev, error: e.message, errorAt: Date.now() });
    return { ok: false, error: e.message };
  }
}

// Crea el "contenedor" de Instagram para cada pieza.
async function igCreate(env, post) {
  const cap = post.caption || '';
  const url = m => mediaUrl(env, m.id);
  if (post.kind === 'carousel') {
    const kids = [];
    for (const m of post.media) {
      const p = { is_carousel_item: 'true' };
      if (m.type === 'video') { p.media_type = 'VIDEO'; p.video_url = url(m); } else p.image_url = url(m);
      kids.push((await igCall(env, `${env.IG_USER_ID}/media`, p, 'POST')).id);
    }
    const d = await igCall(env, `${env.IG_USER_ID}/media`,
      { media_type: 'CAROUSEL', children: kids.join(','), caption: cap }, 'POST');
    return { creationId: d.id, children: kids };
  }
  const m = post.media[0];
  const p = {};
  if (post.kind === 'reel') { p.media_type = 'REELS'; p.video_url = url(m); p.caption = cap; p.share_to_feed = 'true'; if (post.cover) p.cover_url = url(post.cover); }
  else if (post.kind === 'story') { if (m.type === 'video') { p.media_type = 'STORIES'; p.video_url = url(m); } else { p.media_type = 'STORIES'; p.image_url = url(m); } }
  else if (m.type === 'video') { p.media_type = 'REELS'; p.video_url = url(m); p.caption = cap; p.share_to_feed = 'true'; }
  else { p.image_url = url(m); p.caption = cap; }
  const d = await igCall(env, `${env.IG_USER_ID}/media`, p, 'POST');
  return { creationId: d.id };
}

/* ───────────── TikTok (sin probar contra TikTok real) ───────────── */

async function ttToken(env) {
  const t = await kvJson(env, 'tt:token', null);
  if (!t) return null;
  if (t.expiresAt - Date.now() > 5 * 60 * 1000) return t;
  const r = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET,
      grant_type: 'refresh_token', refresh_token: t.refreshToken }),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error('No se pudo renovar TikTok: ' + JSON.stringify(d).slice(0, 160));
  const n = { accessToken: d.access_token, refreshToken: d.refresh_token || t.refreshToken,
    expiresAt: Date.now() + d.expires_in * 1000, openId: d.open_id || t.openId };
  await kvPut(env, 'tt:token', n);
  return n;
}

async function ttPublishVideo(env, post, t) {
  const m = post.media[0];
  const meta = await kvJson(env, `media:${m.id}:meta`, null);
  if (!meta) throw new Error('El video ya no está guardado');
  const CS = 20 * 1024 * 1024;
  const total = Math.max(1, Math.floor(meta.size / CS)); // el último tramo absorbe el resto
  const privacy = env.TIKTOK_AUDITED === 'true' ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY';
  const init = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: { Authorization: `Bearer ${t.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({
      post_info: { title: (post.caption || '').slice(0, 2200), privacy_level: privacy },
      source_info: { source: 'FILE_UPLOAD', video_size: meta.size, chunk_size: CS, total_chunk_count: total },
    }),
  }).then(r => r.json());
  if (init.error && init.error.code && init.error.code !== 'ok') throw new Error('TikTok: ' + init.error.message);
  const { upload_url, publish_id } = init.data;
  for (let i = 0; i < total; i++) {
    const from = i * CS, to = i === total - 1 ? meta.size : (i + 1) * CS;
    const { bytes } = await readMediaBytes(env, m.id, from, to);
    const r = await fetch(upload_url, { method: 'PUT',
      headers: { 'Content-Type': meta.type || 'video/mp4', 'Content-Range': `bytes ${from}-${to - 1}/${meta.size}` }, body: bytes });
    if (!r.ok && r.status !== 201 && r.status !== 206) throw new Error('TikTok rechazó el video (' + r.status + ')');
  }
  return publish_id;
}

async function ttStatus(t, publishId) {
  const d = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
    method: 'POST',
    headers: { Authorization: `Bearer ${t.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ publish_id: publishId }),
  }).then(r => r.json());
  return d.data || {};
}

/* ───────────── estadísticas ───────────── */

// Necesitan que el token tenga el permiso instagram_business_manage_insights.
const STATS_EVERY_MS = 6 * 3600 * 1000;
const STATS_PER_TICK = 8; // publicaciones por pasada (el plan gratis permite ~50 pedidos externos por ejecución)
const FL_MAX = 24;
const artDay = (t) => new Date((t || Date.now()) - 3 * 3600 * 1000).toISOString().slice(0, 10);
const getStats = (env) => kvJson(env, 'stats', { daily: [], posts: {}, account: null, series: [], accountAt: 0, postsAt: 0, job: null });

// Una foto por día de la cantidad de seguidores (así se arma el gráfico y el saldo del mes)
async function statsRecordDaily(env, profile) {
  if (!profile || profile.followers == null) return;
  const st = await getStats(env);
  const row = { d: artDay(), followers: profile.followers, following: profile.following ?? null, media: profile.media ?? null };
  const last = st.daily[st.daily.length - 1];
  if (last && last.d === row.d) {
    if (last.followers === row.followers && last.following === row.following && last.media === row.media) return;
    st.daily[st.daily.length - 1] = row;
  } else st.daily.push(row);
  st.daily = st.daily.slice(-800);
  await kvPut(env, 'stats', st);
}

async function mediaInsights(env, id) {
  let err = '';
  for (const metric of ['reach,views,saved,shares,total_interactions', 'reach,saved,shares,total_interactions', 'reach']) {
    try {
      const d = await igCall(env, `${id}/insights`, { metric });
      const o = { at: Date.now() };
      (d.data || []).forEach(m => { o[m.name] = m.values && m.values[0] ? m.values[0].value : (m.total_value && m.total_value.value); });
      return o;
    } catch (e) { err = e.message; }
  }
  return { at: Date.now(), error: err };
}

async function statsTick(env) {
  if (!env.IG_USER_ID || !(await igToken(env))) return;
  const st = await getStats(env), now = Date.now();
  let dirty = false;
  if (now - (st.accountAt || 0) > STATS_EVERY_MS) {
    const until = Math.floor(now / 1000), since = until - 29 * 86400;
    try {
      const tv = await igCall(env, `${env.IG_USER_ID}/insights`, { metric: 'reach,views,profile_views,accounts_engaged,total_interactions',
        period: 'day', metric_type: 'total_value', since: String(since), until: String(until) });
      const acc = { at: now, days: 30 };
      (tv.data || []).forEach(m => { acc[m.name] = m.total_value && m.total_value.value; });
      st.account = acc; delete st.accountError;
    } catch (e) { st.accountError = e.message; }
    try {
      const fc = await igCall(env, `${env.IG_USER_ID}/insights`, { metric: 'follower_count', period: 'day', since: String(since), until: String(until) });
      st.series = ((fc.data && fc.data[0] && fc.data[0].values) || []).map(v => ({ d: String(v.end_time).slice(0, 10), v: v.value }));
    } catch {}
    st.accountAt = now; dirty = true;
  }
  if (!st.job && now - (st.postsAt || 0) > STATS_EVERY_MS) {
    const feed = await kvJson(env, 'ig:feed', { items: [] });
    st.job = { ids: feed.items.slice(0, 40).map(i => i.id), i: 0 }; dirty = true;
  }
  if (st.job) {
    const batch = st.job.ids.slice(st.job.i, st.job.i + STATS_PER_TICK);
    for (const id of batch) st.posts[id] = await mediaInsights(env, id);
    st.job.i += batch.length;
    if (st.job.i >= st.job.ids.length) { st.job = null; st.postsAt = now; }
    dirty = true;
  }
  if (dirty) await kvPut(env, 'stats', st);
}

/* Cortes de seguidores: listas de usuarios que se suben desde el archivo de Instagram */
const cleanList = (a) => [...new Set((Array.isArray(a) ? a : []).map(x => String(x).trim().toLowerCase().replace(/^@/, '')).filter(x => x && x.length < 40))].sort();
async function saveFollowers(env, body) {
  const followers = cleanList(body.followers), following = cleanList(body.following);
  if (!followers.length && !following.length) throw new Error('El archivo no tiene seguidores ni seguidos');
  if (followers.length > 60000 || following.length > 60000) throw new Error('Demasiados usuarios');
  const at = Date.parse(body.at) ? new Date(body.at).toISOString().slice(0, 10) : artDay();
  const id = 'fl-' + Date.now();
  const index = await kvJson(env, 'fl:index', []);
  index.push({ id, at, followers: followers.length, following: following.length, savedAt: Date.now() });
  index.sort((a, b) => a.at.localeCompare(b.at) || a.savedAt - b.savedAt);
  await kvPut(env, 'fl:' + id, { id, at, followers, following });
  while (index.length > FL_MAX) { const old = index.shift(); await env.ESTUDIO.delete('fl:' + old.id); }
  await kvPut(env, 'fl:index', index);
  return { id, at, followers: followers.length, following: following.length };
}

/* ───────────── notas (papelitos para dejarnos mensajes) ───────────── */

const NOTE_COLORS = ['yellow', 'green', 'cream', 'black'];
async function saveNote(env, input) {
  const id = String(input.id || '');
  if (!ID_RE.test(id)) throw new Error('id inválido');
  const text = String(input.text || '').trim().slice(0, 1000);
  if (!text) throw new Error('La nota está vacía');
  const notes = await kvJson(env, 'notes', []);
  const i = notes.findIndex(n => n.id === id);
  const note = {
    id, text,
    color: NOTE_COLORS.includes(input.color) ? input.color : 'yellow',
    author: ['Nacho', 'Maru'].includes(input.author) ? input.author : '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : '',
    postId: ID_RE.test(input.postId || '') ? input.postId : '',
    done: !!input.done,
    createdAt: i >= 0 ? notes[i].createdAt : Date.now(),
    updatedAt: Date.now(),
  };
  if (i >= 0) notes[i] = note; else notes.unshift(note);
  await kvPut(env, 'notes', notes.slice(0, 300));
  return note;
}

/* ───────────── destacadas del perfil (cargadas a mano: la API no las entrega) ───────────── */

const isImg = (s, max) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s) && s.length < max;
async function saveHighlight(env, input) {
  const id = String(input.id || '');
  if (!ID_RE.test(id)) throw new Error('id inválido');
  const name = String(input.name || '').trim().slice(0, 30);
  if (!name) throw new Error('Falta el nombre');
  const slides = (Array.isArray(input.slides) ? input.slides : []).filter(s => isImg(s, 200000)).slice(0, 30);
  if (!slides.length) throw new Error('Sumá al menos una imagen');
  const list = await kvJson(env, 'highlights', []);
  const item = { id, name, cover: isImg(input.cover, 60000) ? input.cover : '', count: slides.length };
  const i = list.findIndex(h => h.id === id);
  if (i >= 0) list[i] = item;
  else if (list.length >= 30) throw new Error('Como máximo 30 destacadas');
  else list.push(item);
  await kvPut(env, 'hl:' + id, { slides });
  await kvPut(env, 'highlights', list);
  return item;
}

/* ───────────── el motor: publica lo que llegó a su hora ───────────── */

// Varias historias: primero se preparan TODAS en Instagram y recién cuando todas están listas se
// publican, en orden. Si una falla antes, no sale ninguna.
async function advanceStories(env, post) {
  const done = post.storyIndex || 0, total = post.media.length;
  if (!post.ig) {
    const ids = [];
    for (let i = done; i < total; i++) {
      try { ids.push((await igCreate(env, { ...post, media: [post.media[i]] })).creationId); }
      catch (e) { throw new Error(`Falló la pieza ${i + 1} de ${total}: ${e.message}. ${done ? '' : 'No se publicó ninguna.'}`); }
    }
    post.ig = { ids };
    return;
  }
  const first = total - post.ig.ids.length;
  for (let k = 0; k < post.ig.ids.length; k++) {
    const st = await igCall(env, post.ig.ids[k], { fields: 'status_code,status' });
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') {
      throw new Error(`Instagram no pudo procesar la pieza ${first + k + 1} de ${total}: ${st.status || st.status_code}. ${done ? '' : 'No se publicó ninguna.'}`);
    }
    if (st.status_code !== 'FINISHED') return;
  }
  let pub;
  while (post.ig.ids.length) {
    try { pub = await igCall(env, `${env.IG_USER_ID}/media_publish`, { creation_id: post.ig.ids[0] }, 'POST'); }
    catch (e) { throw new Error(`Salieron ${post.storyIndex || 0} de ${total} historias y falló el resto: ${e.message}`); }
    post.ig.ids.shift();
    post.storyIndex = (post.storyIndex || 0) + 1;
  }
  post.igMediaId = pub.id;
  post.status = 'published'; post.publishedAt = new Date().toISOString();
}

async function advance(env, post) {
  if (post.platform === 'instagram') {
    // Una historia con varias piezas sale como varias historias seguidas, en el orden de la lista.
    // storyIndex recuerda cuántas ya salieron, para no repetirlas si hay que reintentar.
    const multiStory = post.kind === 'story' && post.media.length > 1;
    if (!post.ig) await assertMedia(env, { kind: post.kind, cover: post.cover, media: post.media.slice(post.storyIndex || 0) });
    if (multiStory) return advanceStories(env, post);
    if (!post.ig) { post.ig = await igCreate(env, post); return; }
    const st = await igCall(env, post.ig.creationId, { fields: 'status_code,status' });
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw new Error('Instagram no pudo procesar el archivo: ' + (st.status || st.status_code));
    if (st.status_code !== 'FINISHED') return; // sigue procesando, se vuelve a mirar en el próximo minuto
    const pub = await igCall(env, `${env.IG_USER_ID}/media_publish`, { creation_id: post.ig.creationId }, 'POST');
    post.igMediaId = pub.id;
    try { post.permalink = (await igCall(env, pub.id, { fields: 'permalink' })).permalink; } catch {}
    post.status = 'published'; post.publishedAt = new Date().toISOString();
    return;
  }
  if (post.platform === 'tiktok') {
    const t = await ttToken(env);
    if (!t) throw new Error('TikTok no está conectado');
    if (!post.tt) { post.tt = { publishId: await ttPublishVideo(env, post, t) }; return; }
    const st = await ttStatus(t, post.tt.publishId);
    if (st.status === 'FAILED') throw new Error('TikTok falló: ' + (st.fail_reason || ''));
    if (st.status === 'PUBLISH_COMPLETE') { post.status = 'published'; post.publishedAt = new Date().toISOString(); }
    return;
  }
  throw new Error('Plataforma desconocida');
}

let running = false;
async function publishDue(env, onlyId) {
  if (running) return; running = true;
  try {
    let plan = await getPlan(env);
    const now = Date.now();
    const due = plan.posts.filter(p =>
      (onlyId ? p.id === onlyId && p.status !== 'published' : (p.status === 'scheduled' && p.scheduledAt && Date.parse(p.scheduledAt) <= now)) ||
      p.status === 'publishing');
    if (!due.length) return;

    // Primero se marcan como "publishing" y se guarda, así dos pasadas seguidas no publican dos veces.
    let marked = false;
    due.forEach(p => { if (p.status !== 'publishing') { p.status = 'publishing'; marked = true; } });
    if (marked) await savePlan(env, plan);

    let published = false;
    for (const d of due) {
      try {
        const teniaContenedor = !!d.ig;
        await advance(env, d);
        // Las fotos se procesan en segundos: se vuelve a mirar enseguida en vez de esperar al próximo minuto.
        if (!teniaContenedor && d.ig && d.status !== 'published' && d.media.every(m => m.type === 'image')) {
          for (let k = 0; k < 3 && d.status !== 'published'; k++) { await new Promise(r => setTimeout(r, 2500)); await advance(env, d); }
        }
        if (d.status === 'published') { published = true; await log(env, `Publicada en ${d.platform}: ${d.title || d.id}`); }
      } catch (e) {
        d.attempts = (d.attempts || 0) + 1;
        // Errores de red/transitorios: reintenta hasta 3 veces; el resto falla de una.
        if (d.attempts < 3 && /fetch|network|timeout|5\d\d/i.test(e.message)) { d.error = e.message; }
        else { d.status = 'failed'; d.error = e.message; await log(env, `Falló ${d.title || d.id}: ${e.message}`); }
      }
    }
    // Se vuelve a leer el plan y se aplican solo los cambios del motor, por si alguien editó mientras tanto.
    const fresh = await getPlan(env);
    due.forEach(d => {
      const i = fresh.posts.findIndex(x => x.id === d.id);
      if (i >= 0) fresh.posts[i] = d; // el motor es dueño de esta pieza mientras se publica
    });
    await savePlan(env, fresh);
    for (const d of due) if (d.status === 'published') { await deletePostMedia(env, d); }
    if (published) await igSyncFeed(env);
  } finally { running = false; }
}

/* ───────────── rutas ───────────── */

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await publishDue(env);
      const feed = await kvJson(env, 'ig:feed', null);
      if (env.IG_USER_ID && (!feed || Date.now() - (feed.syncedAt || 0) > FEED_SYNC_EVERY_MS)) await igSyncFeed(env);
      await igRefreshIfNeeded(env);
      try { await statsTick(env); } catch (e) { await log(env, 'Estadísticas: ' + e.message); }
    })());
  },

  async fetch(request, env, ctx) {
    const headers = corsHeaders(request);
    if (request.method === 'OPTIONS') return new Response(null, { headers });
    const url = new URL(request.url);
    const path = url.pathname;
    const parts = path.split('/').filter(Boolean);

    // ── públicas ──
    if (parts[0] === 'm' && parts[1] && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveMedia(env, parts[1], request.method);
    }
    if (path === '/auth/tiktok/callback') {
      try {
        const st = await readToken(url.searchParams.get('state'), env.ESTUDIO_SECRET);
        if (!st || !url.searchParams.get('code')) throw new Error('state inválido');
        const d = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET,
            code: url.searchParams.get('code'), grant_type: 'authorization_code',
            redirect_uri: `${env.WORKER_URL}/auth/tiktok/callback` }),
        }).then(r => r.json());
        if (!d.access_token) throw new Error(JSON.stringify(d).slice(0, 200));
        await kvPut(env, 'tt:token', { accessToken: d.access_token, refreshToken: d.refresh_token,
          expiresAt: Date.now() + d.expires_in * 1000, openId: d.open_id });
        await log(env, 'TikTok conectado');
        return Response.redirect(`${PRODUCTION_ORIGIN}/estudio/?tiktok=ok`, 302);
      } catch (e) {
        return Response.redirect(`${PRODUCTION_ORIGIN}/estudio/?tiktok=error`, 302);
      }
    }

    // ── login (con freno a los intentos fallidos) ──
    if (path === '/login' && request.method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || 'x';
      const failKey = `fail:${ip}`;
      const fails = parseInt(await env.ESTUDIO.get(failKey) || '0', 10);
      if (fails >= 8) return json({ error: 'Demasiados intentos. Probá en 15 minutos.' }, 429, headers);
      const body = await request.json().catch(() => ({}));
      const email = String(body.email || '').trim().toLowerCase();
      let users = {};
      try { users = JSON.parse(env.ESTUDIO_USERS || '{}'); } catch {}
      const pass = Object.entries(users).find(([m]) => m.toLowerCase() === email)?.[1];
      const ok = pass && safeEqual(pass, String(body.password || ''));
      if (!ok) {
        await env.ESTUDIO.put(failKey, String(fails + 1), { expirationTtl: 900 });
        return json({ error: 'Mail o contraseña incorrectos.' }, 401, headers);
      }
      return json({ ok: true, email, token: await makeToken(email, env.ESTUDIO_SECRET) }, 200, headers);
    }

    // ── el resto pide sesión ──
    const auth = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const session = await readToken(auth, env.ESTUDIO_SECRET);
    if (path === '/verify') return json({ ok: !!session, email: session?.email }, 200, headers);
    if (!session) return json({ error: 'Sesión vencida' }, 401, headers);

    try {
      if (path === '/plan' && request.method === 'GET') return json(await getPlan(env), 200, headers);

      if (path === '/post' && request.method === 'POST') {
        const body = await request.json();
        return json({ ok: true, post: await upsertPost(env, body.post || {}) }, 200, headers);
      }
      if (parts[0] === 'post' && parts[1] && request.method === 'DELETE') {
        const plan = await getPlan(env);
        const p = plan.posts.find(x => x.id === parts[1]);
        if (p && p.status === 'publishing') return json({ error: 'Se está publicando ahora, esperá un momento.' }, 409, headers);
        plan.posts = plan.posts.filter(x => x.id !== parts[1]);
        await savePlan(env, plan);
        if (p) await deletePostMedia(env, p);
        return json({ ok: true }, 200, headers);
      }
      if (parts[0] === 'publish' && parts[1] && request.method === 'POST') {
        const plan = await getPlan(env);
        const p = plan.posts.find(x => x.id === parts[1]);
        if (!p) return json({ error: 'No existe' }, 404, headers);
        if (!p.media.length) return json({ error: 'Falta subir el archivo' }, 400, headers);
        if (p.status === 'failed') { delete p.ig; delete p.tt; delete p.error; p.attempts = 0; await savePlan(env, plan); }
        ctx.waitUntil(publishDue(env, p.id));
        return json({ ok: true }, 200, headers);
      }

      if (parts[0] === 'media' && parts[1] && parts[2] === 'commit' && request.method === 'POST') {
        const b = await request.json();
        if (!ID_RE.test(parts[1])) return json({ error: 'id inválido' }, 400, headers);
        await kvPut(env, `media:${parts[1]}:meta`,
          { chunks: Number(b.chunks), size: Number(b.size), type: String(b.type || ''), name: String(b.name || '') },
          { expirationTtl: 60 * 60 * 24 * 45 });
        return json({ ok: true }, 200, headers);
      }
      if (parts[0] === 'media' && parts[1] && parts[2] != null && request.method === 'PUT') {
        const ok = await putChunk(env, parts[1], parseInt(parts[2], 10), request);
        return json(ok ? { ok: true } : { error: 'Pedazo inválido o demasiado grande' }, ok ? 200 : 400, headers);
      }

      if (path === '/highlights' && request.method === 'GET') return json({ list: await kvJson(env, 'highlights', []) }, 200, headers);
      if (path === '/highlight' && request.method === 'POST') return json({ ok: true, item: await saveHighlight(env, await request.json()) }, 200, headers);
      if (path === '/highlights/order' && request.method === 'POST') {
        const ids = (await request.json()).ids || [];
        const list = await kvJson(env, 'highlights', []);
        const pos = id => { const i = ids.indexOf(id); return i < 0 ? 999 : i; };
        await kvPut(env, 'highlights', list.sort((a, b) => pos(a.id) - pos(b.id)));
        return json({ ok: true }, 200, headers);
      }
      if (parts[0] === 'highlight' && parts[1] && ID_RE.test(parts[1])) {
        if (request.method === 'GET') return json(await kvJson(env, 'hl:' + parts[1], { slides: [] }), 200, headers);
        if (request.method === 'DELETE') {
          await env.ESTUDIO.delete('hl:' + parts[1]);
          await kvPut(env, 'highlights', (await kvJson(env, 'highlights', [])).filter(h => h.id !== parts[1]));
          return json({ ok: true }, 200, headers);
        }
      }

      if (path === '/notes' && request.method === 'GET') return json({ notes: await kvJson(env, 'notes', []) }, 200, headers);
      if (path === '/note' && request.method === 'POST') return json({ ok: true, note: await saveNote(env, (await request.json()).note || {}) }, 200, headers);
      if (parts[0] === 'note' && parts[1] && request.method === 'DELETE') {
        await kvPut(env, 'notes', (await kvJson(env, 'notes', [])).filter(n => n.id !== parts[1]));
        return json({ ok: true }, 200, headers);
      }

      if (path === '/stats' && request.method === 'GET') return json(await getStats(env), 200, headers);
      if (path === '/stats/refresh' && request.method === 'POST') {
        const st = await getStats(env); st.accountAt = 0; st.postsAt = 0; st.job = null;
        await kvPut(env, 'stats', st); ctx.waitUntil(statsTick(env));
        return json({ ok: true }, 200, headers);
      }
      if (path === '/followers' && request.method === 'GET') return json({ snapshots: await kvJson(env, 'fl:index', []) }, 200, headers);
      if (path === '/followers' && request.method === 'POST') return json({ ok: true, snapshot: await saveFollowers(env, await request.json()) }, 200, headers);
      if (parts[0] === 'followers' && parts[1] && ID_RE.test(parts[1])) {
        if (request.method === 'GET') {
          const s = await kvJson(env, 'fl:' + parts[1], null);
          return s ? json(s, 200, headers) : json({ error: 'No existe' }, 404, headers);
        }
        if (request.method === 'DELETE') {
          await env.ESTUDIO.delete('fl:' + parts[1]);
          await kvPut(env, 'fl:index', (await kvJson(env, 'fl:index', [])).filter(x => x.id !== parts[1]));
          return json({ ok: true }, 200, headers);
        }
      }

      if (path === '/feed' && request.method === 'GET') {
        return json({ ...(await kvJson(env, 'ig:feed', { items: [] })), order: await kvJson(env, 'grid:order', []) }, 200, headers);
      }
      // Orden de la cuadrícula tal como quedó en Instagram (Instagram no lo informa por la API)
      if (path === '/order' && request.method === 'POST') {
        const b = await request.json();
        const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter(x => /^[0-9a-zA-Z_-]{1,64}$/.test(x)).slice(0, 500);
        await kvPut(env, 'grid:order', ids);
        return json({ ok: true }, 200, headers);
      }
      if (path === '/sync' && request.method === 'POST') return json(await igSyncFeed(env), 200, headers);

      if (path === '/status' && request.method === 'GET') {
        const ig = await igToken(env);
        const feed = await kvJson(env, 'ig:feed', {});
        const tt = await kvJson(env, 'tt:token', null);
        return json({
          instagram: { connected: !!ig && !!env.IG_USER_ID, expiresAt: ig?.expiresAt || null, syncedAt: feed.syncedAt || null, error: feed.error || null },
          tiktok: { connected: !!tt, audited: env.TIKTOK_AUDITED === 'true', configured: !!env.TIKTOK_CLIENT_KEY },
          log: await kvJson(env, 'log', []).then(l => l.slice(0, 12)),
        }, 200, headers);
      }

      if (path === '/auth/tiktok/url' && request.method === 'POST') {
        if (!env.TIKTOK_CLIENT_KEY) return json({ error: 'Falta TIKTOK_CLIENT_KEY' }, 400, headers);
        const state = await makeToken(session.email, env.ESTUDIO_SECRET);
        const q = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, response_type: 'code',
          scope: 'user.info.basic,video.publish,video.upload', redirect_uri: `${env.WORKER_URL}/auth/tiktok/callback`, state });
        return json({ url: `https://www.tiktok.com/v2/auth/authorize/?${q}` }, 200, headers);
      }
    } catch (e) {
      return json({ error: e.message || 'Error' }, 500, headers);
    }

    return json({ error: 'No encontrado' }, 404, headers);
  },
};
