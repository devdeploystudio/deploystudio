/* ═══════════════════════════════════════════════
   /estudio - pestaña Estadísticas
   - Resumen del mes y gráfico de seguidores (foto diaria que guarda el Worker)
   - Métricas de la cuenta (últimos 30 días) y ranking de publicaciones
   - Cortes de seguidores: se sube el archivo de Instagram (followers / following
     en JSON), se guarda, y cada corte nuevo se compara con el anterior para ver
     quién entró, quién se fue y quién no te sigue de vuelta.
   Usa window.Estudio (definido en js/estudio.js).
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  const E = () => window.Estudio;
  const $ = id => document.getElementById(id);
  const root = () => $('statsRoot');
  const esc = s => E().esc(s);
  const num = n => n == null || isNaN(n) ? '–' : Number(n).toLocaleString('es-AR');
  const signed = n => n == null ? '–' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('es-AR');
  const pad = n => String(n).padStart(2, '0');
  const MAX_ROWS = 300;

  const S = { stats: null, snaps: [], cache: {}, a: null, b: null, metric: 'reach', month: null, parsed: null, busy: false, open: {} };

  function dayLabel(key){ const [y, m, d] = key.split('-').map(Number); return `${d} ${E().MESES[m - 1].slice(0, 3)}`; }
  function monthLabel(key){ const [y, m] = key.split('-').map(Number); return `${E().MESES[m - 1]} ${y}`; }

  /* ───────────── carga ───────────── */

  async function load(){
    const [stats, fl] = await Promise.all([E().api.stats(), E().api.flList()]);
    S.stats = stats; S.snaps = (fl.snapshots || []).slice().sort((a, b) => a.at.localeCompare(b.at) || (a.savedAt || 0) - (b.savedAt || 0));
    const months = monthsOf();
    if(!S.month || !months.includes(S.month)) S.month = months[months.length - 1] || null;
    if(!S.snaps.some(s => s.id === S.b)) S.b = S.snaps.length ? S.snaps[S.snaps.length - 1].id : null;
    if(!S.snaps.some(s => s.id === S.a) || S.a === S.b) S.a = S.snaps.length > 1 ? S.snaps[S.snaps.length - 2].id : null;
    await fetchSnap(S.a); await fetchSnap(S.b);
  }

  async function fetchSnap(id){
    if(!id || S.cache[id]) return;
    try{ S.cache[id] = await E().api.flGet(id); }catch(e){ E().toast(e.message, true); }
  }

  async function open(){
    root().innerHTML = '<p class="es-empty mono">Cargando estadísticas…</p>';
    try{ await load(); paint(); }catch(e){ root().innerHTML = `<p class="es-empty mono">No pudimos cargar: ${esc(e.message)}</p>`; }
  }

  async function refresh(){
    try{ await E().api.statsRefresh(); E().toast('Pidiendo métricas nuevas a Instagram. Tardan unos minutos.'); await new Promise(r => setTimeout(r, 4000)); await open(); }
    catch(e){ E().toast(e.message, true); }
  }

  /* ───────────── armado de datos ───────────── */

  function monthsOf(){
    return [...new Set(((S.stats && S.stats.daily) || []).map(r => r.d.slice(0, 7)))].sort();
  }

  function monthSummary(){
    const daily = (S.stats && S.stats.daily) || [];
    if(!S.month || !daily.length) return null;
    const inMonth = daily.filter(r => r.d.startsWith(S.month));
    if(!inMonth.length) return null;
    const before = daily.filter(r => r.d < S.month + '-01').pop();
    const start = before || inMonth[0], end = inMonth[inMonth.length - 1];
    return { start, end, exact: !!before, delta: end.followers - start.followers, dfollowing: (end.following != null && start.following != null) ? end.following - start.following : null };
  }

  function postRows(){
    const st = (S.stats && S.stats.posts) || {};
    return E().state.feed.items.map(it => {
      const m = st[it.id] || {};
      const interactions = m.total_interactions != null ? m.total_interactions : ((it.likes || 0) + (it.comments || 0) + (m.saved || 0) + (m.shares || 0));
      return { id: it.id, thumb: it.thumb, link: it.permalink, at: it.timestamp, type: it.type === 'CAROUSEL_ALBUM' ? 'Carrusel' : (it.type === 'VIDEO' ? 'Reel' : 'Foto'),
        reach: m.reach, views: m.views, likes: it.likes, comments: it.comments, saved: m.saved, shares: m.shares, interactions,
        eng: m.reach ? (interactions / m.reach) * 100 : null, hasMetrics: !!st[it.id] && !st[it.id].error };
    });
  }

  function diff(a, b){ const s = new Set(b); return a.filter(x => !s.has(x)); }

  /* ───────────── dibujo ───────────── */

  function lineChart(points){
    if(points.length < 2) return '<p class="es-empty mono">El gráfico aparece cuando haya al menos 2 días de datos.</p>';
    const W = 640, H = 210, L = 44, R = 12, T = 14, B = 26;
    const xs = points.map(p => Date.parse(p.d)), ys = points.map(p => p.v);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); if(y0 === y1){ y0 -= 1; y1 += 1; }
    const padY = (y1 - y0) * 0.15; y0 -= padY; y1 += padY;
    const X = t => L + (x1 === x0 ? 0 : (t - x0) / (x1 - x0)) * (W - L - R);
    const Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    const pts = points.map(p => `${X(Date.parse(p.d)).toFixed(1)},${Y(p.v).toFixed(1)}`);
    const area = `M${X(x0)},${H - B} L${pts.join(' L')} L${X(x1)},${H - B} Z`;
    const ticks = [y0 + padY, (y0 + y1) / 2, y1 - padY].map(v => `<g><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="es-ch__grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="es-ch__t">${num(Math.round(v))}</text></g>`).join('');
    const last = points[points.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" class="es-ch" role="img" aria-label="Seguidores por día">
      ${ticks}
      <path d="${area}" class="es-ch__area"/><polyline points="${pts.join(' ')}" class="es-ch__line"/>
      <circle cx="${X(Date.parse(last.d))}" cy="${Y(last.v)}" r="4" class="es-ch__dot"/>
      <text x="${L}" y="${H - 6}" class="es-ch__t">${dayLabel(points[0].d)}</text>
      <text x="${W - R}" y="${H - 6}" text-anchor="end" class="es-ch__t">${dayLabel(last.d)}</text>
    </svg>`;
  }

  function barChart(series){
    if(!series || !series.length) return '';
    const W = 640, H = 90, max = Math.max(1, ...series.map(s => s.v)), bw = (W - 20) / series.length;
    return `<svg viewBox="0 0 ${W} ${H + 18}" class="es-ch es-ch--bars" role="img" aria-label="Seguidores nuevos por día">
      ${series.map((s, i) => `<rect x="${10 + i * bw + 1}" y="${H - (s.v / max) * (H - 6)}" width="${Math.max(1, bw - 2)}" height="${(s.v / max) * (H - 6)}" class="es-ch__bar"><title>${dayLabel(s.d)}: ${s.v}</title></rect>`).join('')}
      <text x="10" y="${H + 14}" class="es-ch__t">${dayLabel(series[0].d)}</text>
      <text x="${W - 10}" y="${H + 14}" text-anchor="end" class="es-ch__t">${dayLabel(series[series.length - 1].d)}</text>
    </svg>`;
  }

  function stat(label, value, sub, tone){
    return `<div class="es-stat${tone ? ' es-stat--' + tone : ''}"><span class="es-stat__l mono">${esc(label)}</span><b class="es-stat__v">${value}</b>${sub ? `<small class="es-stat__s mono">${esc(sub)}</small>` : ''}</div>`;
  }

  function paint(){
    const st = S.stats || {};
    const months = monthsOf();
    const sum = monthSummary();
    const acc = st.account;
    let h = '';

    /* 1. Resumen */
    h += `<section class="es-sec"><header class="es-sec__head"><h2>Resumen</h2>
      ${months.length ? `<select id="stMonth" class="es-input mono">${months.slice().reverse().map(m => `<option value="${m}"${m === S.month ? ' selected' : ''}>${esc(monthLabel(m))}</option>`).join('')}</select>` : ''}</header>`;
    if(sum){
      h += `<div class="es-stats">
        ${stat('Seguidores', num(sum.end.followers), 'al ' + dayLabel(sum.end.d))}
        ${stat('Saldo del mes', signed(sum.delta), 'desde el ' + dayLabel(sum.start.d), sum.delta > 0 ? 'up' : sum.delta < 0 ? 'down' : '')}
        ${stat('Seguidos', num(sum.end.following), sum.dfollowing != null ? signed(sum.dfollowing) + ' en el mes' : '')}
        ${stat('Publicaciones', num(sum.end.media))}
      </div>`;
    } else {
      h += '<p class="es-empty mono">Todavía no hay datos de seguidores. El Worker guarda una foto por día desde que Instagram está conectado.</p>';
    }
    h += '</section>';

    /* 2. Alcance de la cuenta */
    h += `<section class="es-sec"><header class="es-sec__head"><h2>Llegada de la cuenta</h2><span class="es-sec__sub mono">últimos 30 días</span></header>`;
    if(acc){
      h += `<div class="es-stats">
        ${stat('Alcance', num(acc.reach), 'cuentas distintas que vieron algo')}
        ${stat('Visualizaciones', num(acc.views), 'veces que se vio el contenido')}
        ${stat('Visitas al perfil', num(acc.profile_views))}
        ${stat('Cuentas que interactuaron', num(acc.accounts_engaged))}
        ${stat('Interacciones', num(acc.total_interactions), 'likes, comentarios, guardados, compartidos')}
      </div>
      <details class="es-how"><summary class="mono">¿Qué significa cada número?</summary>
        <ul class="mono es-how__list">
          <li><b>Alcance:</b> a cuántas personas <i>distintas</i> les llegó algo tuyo. Si una persona lo ve 3 veces, cuenta 1.</li>
          <li><b>Visualizaciones:</b> cuántas veces se vio tu contenido en total. Siempre es igual o mayor que el alcance.</li>
          <li><b>Visitas al perfil:</b> cuántas veces entraron a tu perfil.</li>
          <li><b>Cuentas que interactuaron:</b> personas distintas que dieron like, comentaron, guardaron o compartieron.</li>
          <li><b>Interacciones:</b> la suma de todos esos likes, comentarios, guardados y compartidos.</li>
          <li><b>Interac. / alcance</b> (en la tabla de publicaciones): de cada 100 personas que la vieron, cuántas interactuaron. Sirve para comparar publicaciones de distinto tamaño: como referencia, un valor de 3 % o más suele considerarse bueno.</li>
        </ul></details>`;
    } else if(st.accountError){
      h += `<div class="es-warn mono"><p>No pudimos traer las métricas de la cuenta: ${esc(st.accountError)}</p>
        <p><b>Qué hacer:</b></p>
        <ol><li>En Meta (developers.facebook.com), abrí tu app → <b>Editar permisos</b> de la configuración y agregá <b>instagram_manage_insights</b> (en el login de Instagram se llama <b>instagram_business_manage_insights</b>).</li>
        <li>Generá un <b>token nuevo</b>.</li>
        <li>En Cloudflare, reemplazá el secret <b>IG_TOKEN</b> del Worker por el nuevo y desplegá.</li>
        <li>Volvé acá y tocá <b>↻ Actualizar</b>.</li></ol>
        <p>Algunas métricas piden además que la cuenta tenga más de 100 seguidores.</p></div>`;
    } else {
      h += '<p class="es-empty mono">Todavía no hay métricas. Aparecen unos minutos después de conectar Instagram, o con “↻ Actualizar”.</p>';
    }
    h += '</section>';

    /* 3. Gráficos */
    h += `<section class="es-sec"><header class="es-sec__head"><h2>Seguidores día a día</h2></header>
      ${lineChart(((st.daily) || []).slice(-120).map(r => ({ d: r.d, v: r.followers })))}
      ${st.series && st.series.length ? `<p class="es-sec__sub mono es-sec__sub--below">Seguidores nuevos por día (últimos 30 días)</p>${barChart(st.series)}` : ''}</section>`;

    /* 4. Publicaciones */
    const rows = postRows().sort((a, b) => (b[S.metric] == null ? -1 : b[S.metric]) - (a[S.metric] == null ? -1 : a[S.metric]));
    const cols = [['reach', 'Alcance'], ['views', 'Visualiz.'], ['likes', 'Likes'], ['comments', 'Coment.'], ['saved', 'Guardados'], ['shares', 'Compart.'], ['interactions', 'Interac.'], ['eng', 'Interac. / alcance']];
    h += `<section class="es-sec"><header class="es-sec__head"><h2>Publicaciones</h2><span class="es-sec__sub mono">tocá una columna para ordenar</span></header>`;
    if(!rows.length) h += '<p class="es-empty mono">Todavía no hay publicaciones para analizar.</p>';
    else {
      if(!rows.some(r => r.hasMetrics)) h += '<p class="es-note mono">Los likes y comentarios ya se ven. Alcance, visualizaciones y guardados aparecen cuando Instagram devuelve las métricas (unos minutos después de conectar).</p>';
      h += `<div class="es-tablewrap"><table class="es-table es-table--stats"><thead class="mono"><tr><th></th><th>Publicación</th>${cols.map(([k, n]) => `<th class="es-th-sort${S.metric === k ? ' is-on' : ''}" data-sort="${k}">${n}${S.metric === k ? ' ↓' : ''}</th>`).join('')}</tr></thead><tbody>
        ${rows.map((r, i) => `<tr>
          <td class="es-table__thumb">${r.thumb ? `<img src="${esc(r.thumb)}" alt="" referrerpolicy="no-referrer" />` : ''}</td>
          <td>${r.link && r.link !== '#' ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">` : '<span>'}<b>${esc(r.type)}</b>${r.link && r.link !== '#' ? '</a>' : '</span>'}<small class="mono es-sub">${r.at ? esc(dayLabel(r.at.slice(0, 10))) : ''}</small></td>
          ${cols.map(([k]) => `<td class="mono${i < 3 && S.metric === k && r[k] != null ? ' is-top' : ''}">${k === 'eng' ? (r.eng == null ? '–' : r.eng.toFixed(1).replace('.', ',') + '%') : num(r[k])}</td>`).join('')}
        </tr>`).join('')}</tbody></table></div>
        <p class="es-note mono">Los likes y comentarios se ven enseguida. El alcance, las visualizaciones, los guardados y los compartidos los pide el estudio a Instagram cada 6 horas, así que una publicación nueva puede tardar un rato en tener todos sus números. El “–” significa que Instagram todavía no devolvió ese dato.</p>`;
    }
    h += '</section>';

    /* 5. Seguidores: nombres */
    h += followersSection();
    root().innerHTML = h;
    bind();
  }

  /* ───────────── seguidores con nombres ───────────── */

  function followersSection(){
    const snaps = S.snaps;
    let h = `<section class="es-sec"><header class="es-sec__head"><h2>Quiénes: seguidores y seguidos</h2></header>
      <p class="es-sec__lead">Instagram no deja ver nombres por la API, pero sí te entrega un archivo con tus seguidores. Cada vez que subas uno nuevo se guarda y se compara con el anterior. No hace falta que sea todos los meses.</p>
      <details class="es-how"${snaps.length ? '' : ' open'}><summary class="mono">Paso a paso: cómo bajar el archivo de Instagram</summary>
        <ol class="mono">
          <li><b>Entrá a Instagram</b> con la cuenta del estudio (desde el celular o desde instagram.com en la compu).</li>
          <li>Andá a tu perfil → menú (las tres rayitas) → <b>Configuración y actividad</b> → <b>Centro de cuentas</b>.</li>
          <li>Tocá <b>Tu información y permisos</b> → <b>Exportar tu información</b> → <b>Crear exportación</b>.</li>
          <li>Elegí el perfil de <b>@deploystudio_</b> y después <b>Exportar al dispositivo</b>.</li>
          <li>En “Personalizar información”, tocá <b>Seleccionar todo</b> para deshacer y marcá <b>solo “Seguidores y seguidos”</b> (está en la parte de conexiones).</li>
          <li><b>Intervalo de fechas:</b> “Desde siempre”. <b>Formato: JSON</b> (importante: no HTML). Tocá <b>Iniciar exportación</b>.</li>
          <li>Instagram te avisa por <b>mail</b> cuando está listo. Suele tardar de unos minutos a unas horas. El link dura unos días.</li>
          <li>Descargá el .zip y <b>descomprimilo</b>. Los archivos están en la carpeta <b>connections → followers_and_following</b>: <b>followers_1.json</b> (a veces hay más: followers_2…) y <b>following.json</b>.</li>
          <li>Volvé acá, tocá “Elegir archivos”, seleccioná <b>todos esos archivos juntos</b>, poné la fecha en que lo pediste y tocá <b>Guardar este corte</b>.</li>
        </ol>
        <p class="es-how__tip mono">Los nombres de los menús de Instagram cambian seguido: si alguno no aparece igual, buscá “Exportar información” o “Descargar tu información”. Cada vez que subas un archivo nuevo se compara con el último que tengas guardado, así que no hace falta que sea justo todos los meses.</p>
      </details>
      <div class="es-up">
        <label class="es-drop mono" id="flDrop"><input type="file" id="flInput" accept=".json,application/json" multiple hidden />
          <b>+ Elegir followers_1.json y following.json</b><small>Podés elegir varios a la vez</small></label>
        <div class="es-up__row">
          <label class="es-field"><span class="mono">Fecha del archivo</span><input type="date" id="flDate" class="es-input mono" value="${new Date().toISOString().slice(0, 10)}" /></label>
          <button type="button" class="btn btn--lime" id="flSave" ${S.parsed && !S.busy ? '' : 'disabled'}>Guardar este corte</button>
        </div>
        <div class="es-status mono${S.parsed && S.parsed.error ? ' is-error' : ' is-ok'}" id="flMsg" ${S.parsed ? '' : 'hidden'}>${S.parsed ? esc(S.parsed.msg) : ''}</div>
      </div>`;

    if(!snaps.length){ h += '<p class="es-empty mono">Todavía no hay cortes guardados. Con el primero ya se puede ver quién no te sigue de vuelta; con el segundo, quién entró y quién se fue.</p></section>'; return h; }

    h += `<div class="es-snaps">${snaps.map(s => `<div class="es-snap"><b class="mono">${esc(dayLabel(s.at))} ${esc(s.at.slice(0, 4))}</b><span class="mono">${num(s.followers)} seguidores · ${num(s.following)} seguidos</span><button type="button" class="es-link es-link--danger mono" data-delsnap="${esc(s.id)}">borrar</button></div>`).join('')}</div>`;

    const A = S.a ? S.cache[S.a] : null, B = S.b ? S.cache[S.b] : null;
    const opts = sel => snaps.map(s => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(dayLabel(s.at))} ${esc(s.at.slice(0, 4))}</option>`).join('');
    if(snaps.length > 1) h += `<div class="es-cmp mono">Comparar <select id="flA" class="es-input mono">${opts(S.a)}</select> con <select id="flB" class="es-input mono">${opts(S.b)}</select></div>`;
    if(!B){ h += '</section>'; return h; }

    const lists = [];
    if(A && A.id !== B.id){
      lists.push({ k: 'gain', t: 'Nuevos seguidores', d: `desde el ${dayLabel(A.at)}`, items: diff(B.followers, A.followers), tone: 'up' });
      lists.push({ k: 'lost', t: 'Dejaron de seguirte', d: `desde el ${dayLabel(A.at)}`, items: diff(A.followers, B.followers), tone: 'down' });
    }
    lists.push({ k: 'notback', t: 'Seguís y no te siguen', d: `al ${dayLabel(B.at)}`, items: diff(B.following, B.followers) });
    lists.push({ k: 'fans', t: 'Te siguen y no seguís', d: `al ${dayLabel(B.at)}`, items: diff(B.followers, B.following) });
    if(A && A.id !== B.id){
      lists.push({ k: 'nowfollow', t: 'Empezaste a seguir', d: `desde el ${dayLabel(A.at)}`, items: diff(B.following, A.following) });
      lists.push({ k: 'unfollowed', t: 'Dejaste de seguir', d: `desde el ${dayLabel(A.at)}`, items: diff(A.following, B.following) });
    }
    if(!(A && A.id !== B.id)) h += '<p class="es-note mono">Con un segundo archivo más adelante vas a ver también quién entró y quién se fue.</p>';
    h += `<div class="es-stats es-stats--lists">${lists.slice(0, 4).map(l => stat(l.t, num(l.items.length), l.d, l.tone)).join('')}</div>`;
    h += lists.map(l => `<details class="es-names" data-k="${l.k}"${S.open[l.k] ? ' open' : ''}><summary class="mono">${esc(l.t)} <b>${num(l.items.length)}</b> <small>${esc(l.d)}</small></summary>
      <div class="es-names__body" data-body="${l.k}"></div></details>`).join('');
    S.lists = lists;
    return h + '</section>';
  }

  function paintNames(k){
    const l = (S.lists || []).find(x => x.k === k); if(!l) return;
    const body = document.querySelector(`[data-body="${k}"]`); if(!body) return;
    const q = (body.querySelector('input') ? body.querySelector('input').value : '').trim().toLowerCase();
    const filtered = q ? l.items.filter(u => u.includes(q)) : l.items;
    body.innerHTML = l.items.length ? `<div class="es-names__bar"><input class="es-input mono" placeholder="buscar usuario" value="${esc(q)}" /><button type="button" class="es-link mono" data-copy="${k}">copiar lista</button></div>
      <ul class="es-names__list">${filtered.slice(0, MAX_ROWS).map(u => `<li><a href="https://instagram.com/${esc(u)}" target="_blank" rel="noopener" class="mono">@${esc(u)}</a></li>`).join('')}</ul>
      ${filtered.length > MAX_ROWS ? `<p class="es-note mono">Se muestran ${MAX_ROWS} de ${num(filtered.length)}. Usá el buscador o copiá la lista completa.</p>` : ''}` : '<p class="es-empty mono">Nadie en esta lista.</p>';
    const inp = body.querySelector('input'); if(inp){
      inp.addEventListener('input', () => { const pos = inp.selectionStart; paintNames(k); const n = document.querySelector(`[data-body="${k}"] input`); n.focus(); n.setSelectionRange(pos, pos); });
    }
    const cp = body.querySelector('[data-copy]'); if(cp) cp.addEventListener('click', () => { navigator.clipboard.writeText(l.items.map(u => '@' + u).join('\n')); E().toast('Lista copiada'); });
  }

  /* ───────────── lectura del archivo de Instagram ───────────── */

  function usersOf(arr){
    return (Array.isArray(arr) ? arr : []).map(it => {
      const d = (it.string_list_data && it.string_list_data[0]) || {};
      return (d.value || it.title || String(d.href || '').replace(/\/+$/, '').split('/').pop() || '').trim();
    }).filter(Boolean);
  }

  async function parseFiles(files){
    const out = { followers: [], following: [], used: [], skipped: [] };
    for(const f of files){
      const name = f.name.toLowerCase();
      let json;
      try{ json = JSON.parse(await f.text()); }catch{ out.skipped.push(f.name); continue; }
      if(/followers/.test(name) && !/request/.test(name)){
        out.followers.push(...usersOf(Array.isArray(json) ? json : json.relationships_followers)); out.used.push(f.name);
      } else if(/following/.test(name) && !/hashtag/.test(name)){
        out.following.push(...usersOf(Array.isArray(json) ? json : json.relationships_following)); out.used.push(f.name);
      } else out.skipped.push(f.name);
    }
    const uniq = a => [...new Set(a.map(x => x.toLowerCase()))];
    out.followers = uniq(out.followers); out.following = uniq(out.following);
    return out;
  }

  /* ───────────── eventos ───────────── */

  function bind(){
    const r = root();
    const m = $('stMonth'); if(m) m.addEventListener('change', () => { S.month = m.value; paint(); });
    r.querySelectorAll('[data-sort]').forEach(th => th.addEventListener('click', () => { S.metric = th.dataset.sort; paint(); }));

    const inp = $('flInput');
    if(inp) inp.addEventListener('change', async e => {
      const files = [...e.target.files]; if(!files.length) return;
      const p = await parseFiles(files);
      if(!p.followers.length && !p.following.length) S.parsed = { error: true, msg: 'No encontré seguidores ni seguidos en esos archivos. Tienen que llamarse followers_1.json y following.json (formato JSON).' };
      else S.parsed = { ...p, msg: `Detecté ${num(p.followers.length)} seguidores y ${num(p.following.length)} seguidos` + (p.skipped.length ? `. Ignorados: ${p.skipped.join(', ')}` : '') + (!p.followers.length ? '. Falta followers_1.json.' : '') + (!p.following.length ? '. Falta following.json.' : '') };
      paint();
    });

    const save = $('flSave');
    if(save) save.addEventListener('click', async () => {
      if(!S.parsed || S.parsed.error) return;
      S.busy = true; save.disabled = true;
      try{
        const res = await E().api.flSave({ at: $('flDate').value, followers: S.parsed.followers, following: S.parsed.following });
        S.parsed = null; S.cache = {};
        const prev = S.snaps.length ? S.snaps[S.snaps.length - 1].id : null;
        await load();
        // el corte nuevo es el último; se compara con el anterior
        const last = S.snaps[S.snaps.length - 1]; S.b = last.id; S.a = S.snaps.length > 1 ? S.snaps[S.snaps.length - 2].id : null;
        await fetchSnap(S.a); await fetchSnap(S.b);
        E().toast(prev ? 'Corte guardado y comparado con el anterior' : 'Primer corte guardado');
      }catch(e){ E().toast(e.message, true); }
      S.busy = false; paint();
    });

    const a = $('flA'), b = $('flB');
    const onCmp = async () => { S.a = a.value; S.b = b.value; await fetchSnap(S.a); await fetchSnap(S.b); paint(); };
    if(a) a.addEventListener('change', onCmp); if(b) b.addEventListener('change', onCmp);

    r.querySelectorAll('[data-delsnap]').forEach(btn => btn.addEventListener('click', async () => {
      if(!(await EstudioAsk({ title: '¿Borrar este corte de seguidores?', text: 'No se puede deshacer.', ok: 'Borrar', danger: true }))) return;
      try{ await E().api.flDel(btn.dataset.delsnap); S.cache = {}; await load(); paint(); }catch(e){ E().toast(e.message, true); }
    }));

    r.querySelectorAll('details.es-names').forEach(d => {
      const k = d.dataset.k;
      d.addEventListener('toggle', () => { S.open[k] = d.open; if(d.open) paintNames(k); });
      if(d.open) paintNames(k);
    });
  }

  window.EstudioStats = { open, refresh };
})();
