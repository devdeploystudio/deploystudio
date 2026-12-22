/* =====================================================================
   Deploy · capa de interacción (home)
   1) cursor-caret   2) barra "deploying" al scrollear   3) terminal usable
   Vanilla, sin dependencias. Cada bloque falla en silencio.
   ===================================================================== */
(function () {
  'use strict';
  var D = document, root = D.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer:fine)').matches;
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ------------------------------------------------------------------
     chispas planas (cuadraditos lima) para cuando el deploy sale bien
     ------------------------------------------------------------------ */
  var spark = null, sctx = null, bits = [], sRaf = 0;
  function burst(x, y, n, trail) {
    if (reduce) return;
    if (!spark) {
      spark = D.createElement('canvas'); spark.className = 'fxt__spark'; spark.setAttribute('aria-hidden', 'true');
      D.body.appendChild(spark); sctx = spark.getContext('2d');
    }
    if (spark.width !== window.innerWidth) spark.width = window.innerWidth;
    if (spark.height !== window.innerHeight) spark.height = window.innerHeight;
    for (var i = 0; i < n; i++) {
      var a = trail ? rnd(0, Math.PI * 2) : rnd(-Math.PI, 0), s = trail ? rnd(.2, 1) : rnd(2, 8);
      bits.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, l: 0, m: trail ? rnd(18, 32) : rnd(40, 80), z: trail ? rnd(3, 5) : rnd(4, 9), c: Math.random() < .75 ? '#84E600' : '#FAFAF8' });
    }
    if (!sRaf) sRaf = requestAnimationFrame(drawBits);
  }
  function drawBits() {
    sctx.clearRect(0, 0, spark.width, spark.height);
    for (var i = bits.length - 1; i >= 0; i--) {
      var b = bits[i]; b.l++; b.vy += .22; b.x += b.vx; b.y += b.vy; b.vx *= .99;
      if (b.l > b.m) { bits.splice(i, 1); continue; }
      sctx.globalAlpha = 1 - b.l / b.m; sctx.fillStyle = b.c; sctx.fillRect(b.x, b.y, b.z, b.z);
    }
    sctx.globalAlpha = 1;
    sRaf = bits.length ? requestAnimationFrame(drawBits) : 0;
    if (!bits.length) sctx.clearRect(0, 0, spark.width, spark.height);
  }

  /* ------------------------------------------------------------------
     1) cursor: el "_" de la marca
     ------------------------------------------------------------------ */
  function initCursor() {
    if (!fine || reduce) return;
    var c = D.createElement('div');
    c.className = 'fxc'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<div class="fxc__rot"><svg class="fxc__ico" viewBox="0 0 32 32">' +
      '<path class="fire" d="M13 23L16 30L19 23"/>' +
      '<path d="M10 18L4.5 24L10 22.5Z"/><path d="M22 18L27.5 24L22 22.5Z"/>' +
      '<path d="M16 2C20.5 6.5 22 12 22 18L22 23L10 23L10 18C10 12 11.5 6.5 16 2Z"/>' +
      '<circle class="win" cx="16" cy="12.5" r="2.7"/></svg></div><span class="fxc__tag"></span>';
    D.body.appendChild(c);
    var rot = $('.fxc__rot', c), tag = $('.fxc__tag', c), ico = $('.fxc__ico', c);
    var x = -50, y = -50, cx = -50, cy = -50, seen = false, ang = -45, lastMove = 0, lastTrail = 0;
    var TAGS = [
      ['.svx.is-off .svx__laptop', 'prender'],
      ['.svx__laptop', 'apagar'],
      ['.v2w__obj', 'tocá'],
      ['.v2chip', 'agarrá'],
      ['.v2t', 'girar'],
      ['.v2r__row', 'ver'],
      ['.v2g__pill', 'elegir'],
      ['.v2g__deploy', 'despegar'],
      ['.btn--lime', 'despegar'],
      ['.terminal', 'escribí acá'],
      ['.svx__stage', 'mirá'],
      ['.proj, [class*="proj"] a', 'ver'],
      ['a, button, [role="button"], label, summary', 'abrir']
    ];
    var hoverSel = 'a, button, [role="button"], label, summary, .terminal, .v2chip, .v2t, .v2w__obj, .svx__laptop';
    root.classList.add('fx-cursor');
    D.addEventListener('mousemove', function (e) {
      x = e.clientX; y = e.clientY; lastMove = performance.now();
      if (!seen) { seen = true; cx = x; cy = y; }
      root.classList.add('fx-on');
    }, { passive: true });
    D.addEventListener('mousedown', function () { c.classList.add('is-down'); burst(cx, cy, 16); });
    D.addEventListener('mouseup', function () { c.classList.remove('is-down'); });
    root.addEventListener('mouseleave', function () { root.classList.remove('fx-on'); });
    D.addEventListener('mouseover', function (e) {
      var t = e.target; if (!t.closest) return;
      var native = t.closest('input, textarea, select, iframe');
      root.classList.toggle('fx-off', !!native);
      var hov = !!t.closest(hoverSel) && !native;
      c.classList.toggle('is-hover', hov);
      var label = '';
      if (hov || t.closest('.svx__stage')) for (var i = 0; i < TAGS.length; i++) if (t.closest(TAGS[i][0])) { label = TAGS[i][1]; break; }
      if (label) { tag.textContent = label; c.classList.add('has-tag'); } else c.classList.remove('has-tag');
    });
    (function loop() {
      var dx = x - cx, dy = y - cy, sp = Math.sqrt(dx * dx + dy * dy);
      cx += dx * .32; cy += dy * .32;
      /* el cohete apunta hacia donde se mueve; quieto, vuelve a apuntar como un cursor normal */
      var target = (sp > 2.5) ? Math.atan2(dy, dx) * 57.2958 + 90 : -45;
      var diff = ((target - ang + 540) % 360) - 180;
      ang += diff * (sp > 2.5 ? .22 : .08);
      c.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      rot.style.transform = 'rotate(' + ang.toFixed(1) + 'deg)';
      ico.style.setProperty('--sp', clamp(sp / 30, 0, 1).toFixed(2));
      var now = performance.now();
      if (sp > 14 && now - lastTrail > 40) { lastTrail = now; burst(cx - dx * .6, cy - dy * .6, 1, true); }
      requestAnimationFrame(loop);
    })();
  }

  /* ------------------------------------------------------------------
     2) barra "deploying NN%" ligada al scroll
     ------------------------------------------------------------------ */
  function initProgress() {
    var bar = D.createElement('div'); bar.className = 'fxp'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>';
    var tagEl = D.createElement('div'); tagEl.className = 'fxp__t'; tagEl.setAttribute('aria-hidden', 'true');
    D.body.appendChild(bar); D.body.appendChild(tagEl);
    var tick = false, hideT = 0;
    function update() {
      tick = false;
      var H = window.innerHeight, total = Math.max(1, root.scrollHeight - H), p = clamp(window.scrollY / total, 0, 1);
      bar.style.setProperty('--p', p.toFixed(4));
      var pct = Math.round(p * 100);
      tagEl.innerHTML = p >= .995 ? '<b>✓</b> deployed' : 'deploying <b>' + pct + '%</b>';
      tagEl.classList.add('is-on');
      clearTimeout(hideT); hideT = setTimeout(function () { tagEl.classList.remove('is-on'); }, 1400);
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    bar.style.setProperty('--p', 0);
  }

  /* ------------------------------------------------------------------
     3) terminal del hero: después de escribirse sola, se puede usar
     ------------------------------------------------------------------ */
  var COMMANDS = {
    help: function (out) {
      out('<span class="cm">// comandos</span>');
      out('<span class="ok">deploy</span> · servicios · proyectos · nosotros · contacto · clear');
    },
    deploy: function (out, done, ctx) {
      var body = ctx.body, $$ = function (s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); };
      var bar = null, pct = 0;
      var steps = [
        ['<span class="p">$</span> deploy --prod', 300],
        ['<span class="cm">// compilando tu proyecto…</span>', 520],
        ['<span class="ok">✓ build ok</span> <span class="cm">· 1.2 s</span>', 420],
        ['<span class="cm">// subiendo archivos…</span>', 160],
        ['BAR', 0],
        ['<span class="ok">✓ 48 archivos subidos</span>', 380],
        ['<span class="ok">✓ certificado SSL activo</span>', 380],
        ['<span class="ok">✓ SEO + performance 98/100</span>', 420],
        ['<span class="p">✓ deployed →</span> tumarca.com', 360],
        ['<span class="lime-on">● tu página ya está online</span>', 0]
      ];
      var i = 0;
      (function next() {
        if (i >= steps.length) { ctx.celebrate(); done(); return; }
        var s = steps[i];
        if (s[0] === 'BAR') {
          out('<span class="fxt__bar"></span>'); bar = $$('.fxt__bar', body).pop();
          (function tick() {
            pct = Math.min(100, pct + rnd(4, 11));
            var n = Math.round(pct / 100 * 24);
            bar.innerHTML = '<span class="p">[' + new Array(n + 1).join('█') + new Array(24 - n + 1).join('░') + ']</span> ' + Math.round(pct) + '%';
            body.scrollTop = body.scrollHeight;
            if (pct < 100) setTimeout(tick, 120); else { i++; setTimeout(next, 320); }
          })();
          return;
        }
        out(s[0]); if (i === steps.length - 2) ctx.celebrate();
        i++; setTimeout(next, s[1]);
      })();
      return true;
    },
    servicios: function (out, done, ctx) { out('<span class="cm">// yendo a servicios…</span>'); ctx.go('#servicios'); },
    proyectos: function (out, done, ctx) { out('<span class="cm">// yendo a proyectos…</span>'); ctx.go('#proyectos'); },
    nosotros: function (out, done, ctx) { out('<span class="cm">// abriendo /nosotros…</span>'); ctx.open('/nosotros'); },
    contacto: function (out, done, ctx) { out('<span class="ok">✓ abriendo /contacto…</span>'); ctx.open('/contacto'); },
    ls: function (out) { out('servicios/  proyectos/  nosotros/  contacto/'); },
    sudo: function (out) { out('<span class="err">permiso denegado</span> <span class="cm">// buen intento</span>'); },
    hola: function (out) { out('<span class="ok">hola.</span> <span class="cm">// ¿empezamos un proyecto? escribí</span> <span class="p">contacto</span>'); }
  };
  COMMANDS.cd = COMMANDS.ls;

  function initTerminal() {
    var body = D.getElementById('termBody'), term = $('.terminal');
    if (!body || !term) return;
    var history = [], hi = 0, busy = false, armed = false;

    function scrollEnd() { body.scrollTop = body.scrollHeight; }
    function out(html) { body.insertAdjacentHTML('beforeend', '<br>' + html); scrollEnd(); }
    function prompt() {
      var line = D.createElement('div'); line.className = 'fxt__line';
      line.innerHTML = '<span class="p">~/tu-marca $</span><input class="fxt__in" type="text" maxlength="24" placeholder="escribí" aria-label="Terminal de ejemplo: escribí help y presioná Enter" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">';
      body.appendChild(line); scrollEnd();
      var input = $('input', line);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); run(input, line); }
        else if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = history[hi] || ''; }
        else if (e.key === 'ArrowDown' && history.length) { e.preventDefault(); hi = Math.min(history.length, hi + 1); input.value = history[hi] || ''; }
      });
      return input;
    }
    function run(input, line) {
      if (busy) return;
      var raw = input.value.trim(), cmd = raw.toLowerCase().split(/\s+/)[0];
      line.innerHTML = '<span class="p">~/tu-marca $</span> <span class="fxt__echo"></span>';
      $('.fxt__echo', line).textContent = raw;
      if (raw) { history.push(raw); hi = history.length; }
      if (!raw) { prompt().focus(); return; }
      if (cmd === 'clear') { body.innerHTML = ''; prompt().focus(); return; }
      var fn = COMMANDS[cmd];
      if (!fn) {
        out('<span class="err">command not found:</span> ' + raw.replace(/[<>&]/g, '') + ' <span class="cm">// escribí help</span>');
        prompt().focus(); return;
      }
      busy = true;
      var ctx = {
        body: body,
        celebrate: function () {
          var r = term.getBoundingClientRect();
          burst(r.left + r.width * .5, r.top + r.height * .55, 46);
          term.classList.add('fx-hot'); setTimeout(function () { term.classList.remove('fx-hot'); }, 1600);
        },
        go: function (sel) { var t = $(sel); if (t) setTimeout(function () { t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, 500); },
        open: function (url) { setTimeout(function () { window.location.href = url; }, 900); }
      };
      var async = fn(out, finish, ctx);
      if (!async) finish();
      function finish() { busy = false; prompt().focus({ preventScroll: true }); }
    }
    function arm() {
      if (armed) return; armed = true;
      /* bloqueamos el alto actual: el prompt nuevo hace scroll adentro, no agranda la portada */
      body.style.maxHeight = body.offsetHeight + 'px';
      body.classList.add('fx-live');
      var cur = $('.cur', body); if (cur) cur.remove();
      term.removeAttribute('aria-hidden'); term.classList.add('is-live');
      prompt();
    }
    /* el script de la home escribe la terminal; cuando termina (aparece el cursor), armamos el prompt */
    new MutationObserver(function () {
      if (body.querySelector('.cur') && !body.querySelector('.fxt__in')) { armed = false; body.classList.remove('fx-live'); body.style.maxHeight = ''; arm(); }
    }).observe(body, { childList: true, subtree: true });
    term.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.fxt__btn')) return; var i = $('.fxt__in', term); if (i) i.focus({ preventScroll: true }); });
    /* botón de deploy: escribe el comando solo y lo ejecuta */
    var foot = D.createElement('div'); foot.className = 'fxt__foot';
    foot.innerHTML = '<button type="button" class="fxt__btn mono" aria-label="Hacer deploy de ejemplo"><span class="fxt__play" aria-hidden="true">▶</span> deploy</button><span class="fxt__hint mono">// o escribí</span>';
    term.appendChild(foot);
    $('.fxt__btn', foot).addEventListener('click', function () {
      if (busy) return;
      var input = $('.fxt__in', body); if (!input) return;
      var txt = 'deploy', k = 0; input.value = '';
      (function typeIt() {
        if (k < txt.length) { input.value += txt[k++]; setTimeout(typeIt, reduce ? 0 : 70); }
        else setTimeout(function () { var ln = input.closest('.fxt__line'); run(input, ln); }, reduce ? 0 : 180);
      })();
    });
  }

  /* ------------------------------------------------------------------
     4) SERVICIOS · el escenario: notebook gigante fija, un servicio por tramo de scroll
     Datos: SERVICIOS (js/services.js). Fondos: papel → negro → lima → negro → papel.
     ------------------------------------------------------------------ */
  function initServicios() {
    var sec = $('#servicios.svx');
    if (!sec || typeof SERVICIOS === 'undefined' || !SERVICIOS.length) return;
    var S = SERVICIOS, n = S.length, cur = -1, swapT = 0, underT = 0;
    var BG = ['paper', 'ink', 'lime', 'ink', 'paper'];
    var el = function (id) { return D.getElementById(id); };
    var screen = el('svxScreen'), pScreen = el('svxPhoneScreen'), stage = el('svxStage');
    sec.style.setProperty('--n', n);

    function shot(src, alt) {
      var im = D.createElement('img');
      im.className = 'svx__shot'; im.alt = alt || ''; im.decoding = 'async'; im.draggable = false;
      im.setAttribute('data-src', src);
      return im;
    }
    var lapShots = [], phShots = [];
    S.forEach(function (s, i) {
      var a = shot(s.imagen, 'Ejemplo de ' + s.nombre.toLowerCase());
      var b = shot(s.imagenMobile || s.imagen, '');
      screen.appendChild(a); pScreen.appendChild(b); lapShots.push(a); phShots.push(b);
    });
    function load(i) {
      [lapShots[i], phShots[i]].forEach(function (im) {
        if (im && im.getAttribute('data-src')) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); }
      });
    }

    var dotsEl = el('svxDots');
    var dots = S.map(function (s, i) {
      var b = D.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Ver ' + s.nombre);
      b.addEventListener('click', function () { goTo(i); });
      dotsEl.appendChild(b); return b;
    });

    function pad(x) { return (x < 10 ? '0' : '') + x; }
    function swapShots(list, prev, next, delay) {
      var go = function () {
        list.forEach(function (im, k) { if (k !== next && k !== prev) im.classList.remove('is-on', 'is-under'); });
        if (prev > -1 && list[prev]) { list[prev].classList.remove('is-on'); list[prev].classList.add('is-under'); }
        list[next].classList.remove('is-under'); list[next].classList.add('is-on');
      };
      if (delay) setTimeout(go, delay); else go();
    }
    function setIndex(i) {
      if (i === cur || i < 0 || i >= n) return;
      var prev = cur, s = S[i]; cur = i;
      load(i); load(i + 1);
      swapShots(lapShots, prev, i, 0);
      swapShots(phShots, prev, i, prev < 0 ? 0 : 180);
      clearTimeout(underT);
      underT = setTimeout(function () { lapShots.concat(phShots).forEach(function (im) { im.classList.remove('is-under'); }); }, 1300);
      el('svxName').innerHTML = s.nombre + '<span class="lime">.</span>';
      el('svxSub').textContent = '// ' + s.sub;
      el('svxDesc').textContent = s.desc;
      el('svxPlazo').textContent = 'plazo · ' + s.plazo;
      el('svxAjustes').textContent = 'ajustes · ' + s.ajustes;
      el('svxUrl').textContent = s.url || 'tumarca.com';
      el('svxCount').textContent = pad(i + 1) + '/' + pad(n);
      el('svxList').innerHTML = (s.incluye || []).map(function (t) { return '<li></li>'; }).join('');
      Array.prototype.forEach.call(el('svxList').children, function (li, k) { li.textContent = s.incluye[k]; });
      el('svxEj').textContent = s.ej ? '// ej. ' + s.ej : '';
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
      sec.setAttribute('data-bg', BG[i % BG.length]);
      sec.classList.remove('is-open'); el('svxMore').setAttribute('aria-expanded', 'false');
      sec.classList.remove('is-off'); var lp = el('svxLaptop'); if (lp) lp.setAttribute('aria-pressed', 'false');
      if (prev > -1 && !reduce) {
        sec.classList.remove('is-swap'); void sec.offsetWidth; sec.classList.add('is-swap');
        clearTimeout(swapT); swapT = setTimeout(function () { sec.classList.remove('is-swap'); }, 900);
      }
    }

    function goTo(i) {
      i = clamp(i, 0, n - 1);
      if (reduce) { setIndex(i); return; }
      var H = window.innerHeight, total = sec.offsetHeight - H;
      var top = sec.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + total * ((i + .5) / n), behavior: 'smooth' });
    }
    el('svxPrev').addEventListener('click', function () { goTo(cur - 1); });
    el('svxNext').addEventListener('click', function () { goTo(cur + 1); });
    el('svxMore').addEventListener('click', function () {
      var open = sec.classList.toggle('is-open'); this.setAttribute('aria-expanded', String(open));
    });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sec.classList.contains('is-open')) { sec.classList.remove('is-open'); el('svxMore').setAttribute('aria-expanded', 'false'); } });

    function sync() {
      var r = sec.getBoundingClientRect(), H = window.innerHeight;
      if (r.bottom < -H * .5 || r.top > H * 1.5) return;
      if (!reduce) {
        var o = clamp(1 - r.top / (H * .85), 0, 1); o = o * o * (3 - 2 * o);
        sec.style.setProperty('--open', o.toFixed(3));
        var total = Math.max(1, sec.offsetHeight - H), p = clamp(-r.top / total, 0, 1);
        setIndex(Math.min(n - 1, Math.floor(p * n)));
      }
    }
    var tk = false;
    window.addEventListener('scroll', function () { if (!tk) { tk = true; requestAnimationFrame(function () { tk = false; sync(); }); } }, { passive: true });
    window.addEventListener('resize', sync);

    setIndex(0);
    if (reduce) sec.style.setProperty('--open', 1); else sec.style.setProperty('--open', 0);
    sync();
    /* precarga tranquila de las demás capturas */
    var idle = window.requestIdleCallback || function (f) { setTimeout(f, 1500); };
    idle(function () { S.forEach(function (s, i) { setTimeout(function () { load(i); }, i * 400); }); });
  }

  /* ------------------------------------------------------------------
     5) TODO ENTRA EN UNA PANTALLA: si una sección es más alta que la ventana,
        se escala su contenido justo lo necesario (zoom, mantiene el layout).
     ------------------------------------------------------------------ */
  function initFit() {
    var MIN = .62;
    function list() { return Array.prototype.slice.call(D.querySelectorAll('main > section:not(.svx):not(.v2pin), footer.footer')); }
    function fitOne(s) {
      s.classList.remove('is-fit'); s.style.removeProperty('--fit');
      var H = window.innerHeight, h = s.getBoundingClientRect().height;
      if (h <= H + 2) return;
      var cs = getComputedStyle(s), pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      var inner = Math.max(1, h - pad), z = clamp((H - pad) / inner, MIN, 1);
      if (z >= .995) return;
      s.style.setProperty('--fit', z.toFixed(3)); s.classList.add('is-fit');
    }
    var t = 0;
    function run() { list().forEach(fitOne); }
    function later() { clearTimeout(t); t = setTimeout(run, 120); }
    run();
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    window.addEventListener('load', function () { run(); setTimeout(run, 900); setTimeout(run, 2600); });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(run);
  }

  window.DeployFX = { burst: burst };

  function boot() {
    initServicios();
    initCursor();
    initProgress();
    initTerminal();
    initFit();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
