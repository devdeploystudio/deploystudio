/* arma la página de un proyecto: proyecto.html?p=<nombre del archivo de imagen> */
(function () {
  var D = document, main = D.getElementById('pj');
  if (!main || typeof PROYECTOS === 'undefined') return;
  var slug = function (p) { return p.imagen.split('/').pop().replace(/\.\w+$/, ''); };
  var P = PROYECTOS.slice().sort(function (a, b) { return (b.cliente ? 1 : 0) - (a.cliente ? 1 : 0); });
  var want = new URLSearchParams(location.search).get('p');
  var i = 0; P.forEach(function (p, n) { if (slug(p) === want) i = n; });
  var p = P[i], s = slug(p), c = (typeof CASOS !== 'undefined' && CASOS[p.nombre]) || {};
  var prev = P[(i - 1 + P.length) % P.length], next = P[(i + 1) % P.length];
  var host = p.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  D.title = p.nombre + ' | Deploy Studio';
  var meta = D.querySelector('meta[name="description"]'); if (meta) meta.content = p.desc;
  var link = D.querySelector('link[rel="canonical"]'); if (link) link.href = 'https://deploystudio.com.ar/proyecto?p=' + s;

  var feats = (c.muestra || []).map(function (m, n) {
    return '<article class="pj-feat"><figure class="pj-shot"><figcaption class="mono"><i></i><i></i><i></i><span>' + host + '</span></figcaption>' +
      /* id 'v7' = videito (img/proyectos/clips/<proyecto>-7.mp4); un número = captura */
      (String(m[0]).charAt(0) === 'v'
        ? '<video class="pj-clip" src="img/proyectos/clips/' + s + '-' + String(m[0]).slice(1) + '.mp4" aria-label="' + p.nombre + ': ' + m[1] + '" muted loop playsinline preload="metadata" width="1088" height="720"></video></figure>'
        : '<img src="img/proyectos/capturas/' + s + '-' + m[0] + '.webp" alt="' + p.nombre + ': ' + m[1] + '" loading="lazy" width="1360" height="900" data-lab="ampliar"></figure>') +
      '<div class="pj-txt"><b>// ' + (n < 9 ? '0' : '') + (n + 1) + '</b><h3>' + m[1] + '</h3><p>' + m[2] + '</p></div></article>';
  }).join('');

  main.innerHTML =
    '<section class="pj-top"><div class="pj-info">' +
      '<a class="pj-back" href="index.html#proyectos" data-lab="volver">‹ Volver a proyectos</a>' +
      '<p class="pj-cat mono">' + p.categoria + ' · ' + p.anio + ' · ' + (p.cliente ? 'cliente' : 'ejemplo de Deploy') + '</p>' +
      '<h1 class="pj-name">' + p.nombre + '</h1>' +
      '<div class="pj-cta">' + (p.url ? '<a class="pj-btn pj-btn--lime" href="' + p.url + '" target="_blank" rel="noopener" data-lab="visitar">Ver el sitio en vivo ↗</a>' : '') +
      '<a class="pj-btn" href="/contacto" data-lab="hablemos">Quiero algo así</a></div>' +
    '</div><div class="pj-stage"><div class="pj-pc"><img src="img/dispositivos/notebook.webp" alt="" width="1507" height="925">' +
      '<div class="pj-screen"><video src="img/proyectos/video/' + s + '.mp4" poster="' + p.imagen + '" muted loop playsinline autoplay preload="auto" aria-label="Recorrido por el sitio de ' + p.nombre + '"></video></div></div>' +
      '<div class="pj-bar mono"><button type="button" class="pj-play" aria-label="Pausar el video">❚❚</button>' +
      '<input type="range" class="pj-seek" min="0" max="1000" value="0" step="1" aria-label="Adelantar o atrasar el video" data-lab="arrastrar">' +
      '<button type="button" class="pj-restart" data-lab="reiniciar" aria-label="Ver desde el principio">↻</button></div></div></section>' +
    '<section class="pj-cols"><div><h2 class="mono">// antes</h2><p>' + (c.antes || p.desc) + '</p></div>' +
      '<div><h2 class="mono">// qué resolvimos</h2><ul>' + (c.resolvimos || []).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>' +
      '<div><h2 class="mono">// qué entregamos</h2><p class="pj-tags">' + (p.tags || []).map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</p><p class="pj-tipo mono">' + (p.cliente ? '// proyecto real de un cliente de Deploy' : '// ejemplo creado por Deploy') + '</p></div></section>' +
    (feats ? '<section class="pj-more"><h2 class="pj-h2">Qué incorpora</h2>' + feats + '</section>' : '') +
    '<nav class="pj-next" aria-label="Otros proyectos"><a href="proyecto.html?p=' + slug(prev) + '" data-lab="anterior"><small>← anterior</small>' + prev.nombre + '</a>' +
      '<a class="btn btn--ink" href="/contacto" data-lab="hablemos">quiero una así →</a>' +
      '<a href="proyecto.html?p=' + slug(next) + '" data-lab="siguiente"><small>siguiente →</small>' + next.nombre + '</a></nav>';

  var vid = main.querySelector('video');
  /* barra para ir para atrás y para adelante */
  var seek = main.querySelector('.pj-seek'), play = main.querySelector('.pj-play'), agarrado = false, seguia = true;
  function pintar() {
    if (vid.duration && !agarrado) seek.value = Math.round(vid.currentTime / vid.duration * 1000);
    seek.style.setProperty('--p', seek.value / 10 + '%');
    requestAnimationFrame(pintar);
  }
  function estado() { play.textContent = vid.paused ? '▶' : '❚❚'; play.setAttribute('aria-label', vid.paused ? 'Reproducir el video' : 'Pausar el video'); }
  function dar() { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
  vid.addEventListener('play', estado); vid.addEventListener('pause', estado);
  play.addEventListener('click', function () { if (vid.paused) dar(); else vid.pause(); });
  seek.addEventListener('input', function () { if (!agarrado) { agarrado = true; seguia = !vid.paused; vid.pause(); } if (vid.duration) vid.currentTime = seek.value / 1000 * vid.duration; });
  seek.addEventListener('change', function () { agarrado = false; if (seguia) dar(); });
  requestAnimationFrame(pintar);

  main.querySelector('.pj-restart').addEventListener('click', function () { vid.currentTime = 0; var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); });

  /* cada videito arranca desde el principio cuando aparece en pantalla y se frena al salir */
  var clips = main.querySelectorAll('.pj-clip');
  if (clips.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var v = e.target; if (e.isIntersecting) { v.currentTime = 0; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause(); }); }, { threshold: .55 });
    clips.forEach(function (v) { io.observe(v); });
  } else clips.forEach(function (v) { v.controls = true; });

  var zoom = D.createElement('div'); zoom.className = 'pj-zoom'; zoom.hidden = true; zoom.innerHTML = '<img alt="">'; D.body.appendChild(zoom);
  main.addEventListener('click', function (e) { var im = e.target.closest('.pj-shot img'); if (!im) return; zoom.firstChild.src = im.src; zoom.firstChild.alt = im.alt; zoom.hidden = false; });
  zoom.addEventListener('click', function () { zoom.hidden = true; });
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape') zoom.hidden = true; });
})();
