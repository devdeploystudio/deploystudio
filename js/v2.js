/* =====================================================================
   Deploy · home v3 — interacciones por sección
   Para quién (frase + objeto 3D) · Servicios (click en la compu) ·
   Incluido (fichas que giran) · Proceso · Post-deploy (precio editable) ·
   Proyectos (riel arrastrable + caso a pantalla completa con video).
   Vanilla. Cada bloque falla en silencio. Respeta prefers-reduced-motion.
   ===================================================================== */
(function () {
  'use strict';
  var D = document, root = D.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer:fine)').matches;
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var el = function (id) { return D.getElementById(id); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  /* ------------------------------------------------------------------
     bloques fijos: un paso por tramo de scroll
     ------------------------------------------------------------------ */
  function pinStepper(sec, n, onIdx) {
    var cur = -1; sec.style.setProperty('--n', n);
    function sync() {
      if (reduce) return;
      var r = sec.getBoundingClientRect(), H = window.innerHeight;
      if (r.bottom < -H * .5 || r.top > H * 1.5) return;
      var total = Math.max(1, sec.offsetHeight - H), p = clamp(-r.top / total, 0, .9999), i = Math.floor(p * n);
      if (i !== cur) { var prev = cur; cur = i; onIdx(i, prev); }
    }
    var tk = false;
    window.addEventListener('scroll', function () { if (!tk) { tk = true; requestAnimationFrame(function () { tk = false; sync(); }); } }, { passive: true });
    window.addEventListener('resize', sync);
    function goTo(i) {
      i = ((i % n) + n) % n;
      if (reduce) { var pr = cur; cur = i; onIdx(i, pr); return; }
      var H = window.innerHeight, total = sec.offsetHeight - H, top = sec.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + total * ((i + .5) / n), behavior: 'smooth' });
    }
    cur = 0; onIdx(0, -1); if (!reduce) sync();
    return { goTo: goTo, idx: function () { return cur; } };
  }
  function swap(sec) { if (reduce) return; sec.classList.remove('is-swap'); void sec.offsetWidth; sec.classList.add('is-swap'); }
  function dots(wrap, n, label, go) {
    var out = [];
    for (var i = 0; i < n; i++) (function (i) {
      var b = D.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label + ' ' + (i + 1)); b.addEventListener('click', function () { go(i); });
      wrap.appendChild(b); out.push(b);
    })(i);
    return out;
  }

  var OBJ_WHO = { 'i-rocket': 'cohete', 'i-store': 'tienda', 'i-cart': 'bolsa', 'i-devices': 'engranajes', 'i-image': 'camara', 'i-edit': 'pregunta' };
  function initWho() {
    var sec = el('para-quien'), data = window.V2 && window.V2.who; if (!sec || !data || !data.length) return;
    var n = data.length, st;
    var dd = dots(el('v2wDots'), n, 'Ver caso', function (i) { st.goTo(i); });
    st = pinStepper(sec, n, function (i, prev) {
      var w = data[i];
      el('v2wQ').textContent = w.h; el('v2wP').textContent = w.p;
      var o = OBJ_WHO[w.ico];
      el('v2wObj').innerHTML = o ? '<img src="img/objetos/' + o + '.webp" alt="" width="420" height="420" decoding="async">' : '';
      var go = el('v2wGo'); go.textContent = '↳ ' + w.tag + ' →'; go.setAttribute('href', w.href || '#servicios');
      el('v2wCount').textContent = pad2(i + 1) + '/' + pad2(n);
      sec.setAttribute('data-bg', i % 2 ? 'ink' : 'paper');
      dd.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
      if (prev > -1) swap(sec);
    });
    el('v2wQ').addEventListener('click', function () { st.goTo(st.idx() + 1); });

    /* el objeto 3D: se inclina siguiendo el mouse; al tocarlo salta, gira y suelta chispas */
    var obj = el('v2wObj'), spinT = 0;
    if (fine && !reduce) {
      sec.addEventListener('mousemove', function (e) {
        var r = obj.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        obj.style.setProperty('--ox', clamp((e.clientX - cx) / (window.innerWidth * .45), -1, 1).toFixed(3));
        obj.style.setProperty('--oy', clamp((e.clientY - cy) / (window.innerHeight * .45), -1, 1).toFixed(3));
      });
      sec.addEventListener('mouseleave', function () { obj.style.setProperty('--ox', 0); obj.style.setProperty('--oy', 0); });
    }
    obj.addEventListener('click', function () {
      if (!reduce) {
        obj.classList.remove('is-spin'); void obj.offsetWidth; obj.classList.add('is-spin');
        clearTimeout(spinT); spinT = setTimeout(function () { obj.classList.remove('is-spin'); }, 950);
        var r = obj.getBoundingClientRect(); if (window.DeployFX) window.DeployFX.burst(r.left + r.width / 2, r.top + r.height / 2, 26);
      }
    });
    obj.removeAttribute('aria-hidden'); obj.setAttribute('role', 'button'); obj.setAttribute('tabindex', '0'); obj.setAttribute('aria-label', 'Objeto decorativo: tocalo para que gire');
    obj.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); obj.click(); } });
  }
  function initProceso() {
    var sec = el('proceso'), data = window.V2 && window.V2.steps; if (!sec || !data || !data.length) return;
    var n = data.length, st;
    var dd = dots(el('v2pDots'), n, 'Ver etapa', function (i) { st.goTo(i); });
    st = pinStepper(sec, n, function (i, prev) {
      var s = data[i];
      el('v2pNum').textContent = pad2(i + 1); el('v2pH').textContent = s.h.replace('&amp;', '&');
      el('v2pPp').textContent = s.p; el('v2pM').textContent = '↳ ' + s.m;
      el('v2pCount').textContent = pad2(i + 1) + '/' + pad2(n);
      el('v2pPct').textContent = Math.round((i + 1) / n * 100) + '%';
      sec.style.setProperty('--pp', ((i + 1) / n).toFixed(2));
      dd.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
      if (prev > -1) swap(sec);
    });
    el('v2pNum').addEventListener('click', function () { st.goTo(st.idx() + 1); });
  }

  /* ---- Servicios: tocar la compu la apaga (aparece /deploy_ titilando); otro toque la prende ---- */
  function initCompu() {
    var lap = el('svxLaptop'), sec = el('servicios'); if (!lap || !sec) return;
    function tog() { var off = sec.classList.toggle('is-off'); lap.setAttribute('aria-pressed', String(off)); }
    lap.addEventListener('click', tog);
    lap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
  }

  /* ---- Incluido: fichas que se dan vuelta ---- */
  function initTiles() {
    $$('.v2t:not(.v2t--banner)').forEach(function (t) {
      var locked = false;
      function set(on) { t.classList.toggle('is-flip', on); }
      if (fine) { t.addEventListener('mouseenter', function () { set(true); }); t.addEventListener('mouseleave', function () { if (!locked) set(false); }); }
      t.addEventListener('click', function () { if (fine) { locked = !locked; set(locked); } else set(!t.classList.contains('is-flip')); });
      t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!t.classList.contains('is-flip')); } });
    });
  }

  /* ---- Post-deploy: tilt + precio editable en vivo ---- */
  function initPost() {
    var inp = el('v2Precio'), out = el('v2PrecioOut');
    if (inp && out) {
      var fmt = function (v) { return '$ ' + (parseInt(v || '0', 10) || 0).toLocaleString('es-AR'); };
      inp.addEventListener('input', function () {
        inp.value = inp.value.replace(/\D/g, '').slice(0, 7);
        out.textContent = fmt(inp.value); out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      });
    }
    if (!fine || reduce) return;
    $$('.v2c').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var b = c.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - .5, py = (e.clientY - b.top) / b.height - .5;
        c.style.setProperty('--ry', (px * 6).toFixed(2) + 'deg'); c.style.setProperty('--rx', (-py * 5).toFixed(2) + 'deg');
      });
      c.addEventListener('mouseleave', function () { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); });
    });
  }

  /* ------------------------------------------------------------------
     Proyectos: riel de cards enormes (arrastrable) + caso a pantalla completa
     ------------------------------------------------------------------ */
  function initProyectos() {
    var rail = el('v2rRail'); if (!rail || typeof PROYECTOS === 'undefined') return;
    var CASOS_ = (typeof CASOS !== 'undefined') ? CASOS : {};
    var P = PROYECTOS.filter(function (p) { return p.imagen; }).sort(function (a, b) { return (b.cliente ? 1 : 0) - (a.cliente ? 1 : 0); });
    var slug = function (p) { return p.imagen.split('/').pop().replace(/\.jpg$/, ''); };
    var cards = [], moved = 0;
    P.forEach(function (p, i) {
      var b = D.createElement('button'); b.type = 'button'; b.className = 'v2card'; b.setAttribute('role', 'listitem'); b.setAttribute('aria-label', 'Ver el caso de ' + p.nombre);
      b.innerHTML = '<img class="v2card__img" src="' + p.imagen + '" alt="" decoding="async" loading="' + (i < 2 ? 'eager' : 'lazy') + '" draggable="false"><span class="v2card__n mono"></span>' +
        (p.cliente ? '<span class="v2card__real mono">CLIENTE</span>' : '') + '<span class="v2card__name"></span><span class="v2card__cat mono"></span>';
      $('.v2card__n', b).textContent = pad2(i + 1); $('.v2card__name', b).textContent = p.nombre; $('.v2card__cat', b).textContent = p.categoria;
      rail.appendChild(b); cards.push(b);
      b.addEventListener('click', function () { if (moved > 6) return; openCase(i, b); });
      if (fine && !reduce) {
        b.addEventListener('mousemove', function (e) { var r = b.getBoundingClientRect(); b.style.setProperty('--px', (((e.clientX - r.left) / r.width - .5) * -22).toFixed(1) + 'px'); b.style.setProperty('--py', (((e.clientY - r.top) / r.height - .5) * -14).toFixed(1) + 'px'); });
        b.addEventListener('mouseleave', function () { b.style.setProperty('--px', '0px'); b.style.setProperty('--py', '0px'); });
      }
    });
    var count = el('v2rCount'), prev = el('v2rPrev'), next = el('v2rNext');
    function cw() { return cards[0] ? cards[0].getBoundingClientRect().width + 20 : 600; }
    function upd() { var i = clamp(Math.round(rail.scrollLeft / cw()), 0, P.length - 1); count.textContent = pad2(i + 1) + '/' + pad2(P.length); }
    prev.addEventListener('click', function () { rail.scrollBy({ left: -cw(), behavior: 'smooth' }); });
    next.addEventListener('click', function () { rail.scrollBy({ left: cw(), behavior: 'smooth' }); });
    rail.addEventListener('scroll', upd, { passive: true }); upd();
    /* arrastrar con el mouse */
    var down = false, sx = 0, sl = 0;
    rail.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = rail.scrollLeft; });
    window.addEventListener('pointermove', function (e) {
      if (!down) return; var dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) { rail.classList.add('is-drag'); rail.scrollLeft = sl - dx; }
    });
    window.addEventListener('pointerup', function () { if (!down) return; down = false; setTimeout(function () { rail.classList.remove('is-drag'); moved = 0; }, 30); });

    /* ---- caso ---- */
    var box = el('v2case'), vid = el('v2caseVideo'), scroll = el('v2caseScroll'), cur = -1, opener = null;
    function fill(i) {
      var p = P[i], c = CASOS_[p.nombre] || {}, s = slug(p);
      cur = i;
      el('v2caseCount').textContent = pad2(i + 1) + ' / ' + pad2(P.length);
      el('v2caseMeta').textContent = p.categoria + ' · ' + p.anio + ' · ' + (p.cliente ? 'cliente' : 'caso de ejemplo');
      el('v2caseT').textContent = p.nombre;
      var go = el('v2caseGo'); if (p.url) { go.href = p.url; go.style.display = ''; } else go.style.display = 'none';
      el('v2caseAntes').textContent = c.antes || p.desc;
      el('v2caseRes').innerHTML = ''; (c.resolvimos || []).forEach(function (t) { var li = D.createElement('li'); li.textContent = t; el('v2caseRes').appendChild(li); });
      el('v2caseTags').innerHTML = ''; (p.tags || []).forEach(function (t) { var sp = D.createElement('span'); sp.textContent = t; el('v2caseTags').appendChild(sp); });
      el('v2caseTipo').textContent = p.cliente ? '// proyecto real de un cliente de Deploy' : '// caso de ejemplo creado por Deploy para mostrar capacidad';
      vid.poster = p.imagen; vid.pause(); vid.removeAttribute('src');
      vid.src = 'img/proyectos/video/' + s + '.mp4'; vid.load();
      var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {});
      scroll.scrollTop = 0;
      if (history.replaceState) history.replaceState(null, '', '#caso-' + s);
      box.classList.remove('is-in'); void box.offsetWidth; box.classList.add('is-in');
    }
    function openCase(i, from) {
      opener = from || null; fill(i);
      box.hidden = false; root.classList.add('v2-lock');
      if (!reduce && from) {
        var r = from.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
        box.style.transition = 'none'; box.style.clipPath = 'inset(' + r.top + 'px ' + (W - r.right) + 'px ' + (H - r.bottom) + 'px ' + r.left + 'px round 28px)';
        void box.offsetWidth; box.style.transition = 'clip-path .75s cubic-bezier(.76,0,.24,1)'; box.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      } else { box.style.clipPath = ''; }
      setTimeout(function () { var b = el('v2caseClose'); if (b) b.focus({ preventScroll: true }); }, 60);
    }
    function closeCase() {
      if (box.hidden) return;
      vid.pause();
      var done = function () { box.hidden = true; box.style.clipPath = ''; box.style.transition = ''; root.classList.remove('v2-lock'); if (opener) opener.focus({ preventScroll: true }); };
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      if (!reduce && opener && cards[cur]) {
        var r = cards[cur].getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
        box.style.transition = 'clip-path .6s cubic-bezier(.76,0,.24,1)';
        box.style.clipPath = 'inset(' + clamp(r.top, 0, H) + 'px ' + clamp(W - r.right, 0, W) + 'px ' + clamp(H - r.bottom, 0, H) + 'px ' + clamp(r.left, 0, W) + 'px round 28px)';
        setTimeout(done, 620);
      } else done();
    }
    function go(d) { fill(((cur + d) % P.length + P.length) % P.length); }
    el('v2caseClose').addEventListener('click', closeCase);
    el('v2casePrev').addEventListener('click', function () { go(-1); });
    el('v2caseNext').addEventListener('click', function () { go(1); });
    D.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') closeCase(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Tab') {
        var f = $$('button, a[href]', box).filter(function (x) { return x.offsetParent !== null; }); if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    /* link directo: tusitio.com/#caso-brasa */
    var m = (location.hash || '').match(/^#caso-(.+)$/);
    if (m) P.forEach(function (p, i) { if (slug(p) === m[1]) openCase(i, null); });
  }

  /* ---- Hero: las amebas reaccionan al mouse ----
     · al acercarte, la ameba se retrae: se achica y se corre del cursor
     · al hacerle clic, se hunde y vuelve con un rebote                                  */
  function initAmebas() {
    var box = $('.v2amebas'), hero = $('main > .hero'); if (!box || !hero || !fine || reduce) return;
    var bl = $$('i', box), K = [-46, 34, -22, 60];
    var st = bl.map(function () { return { s: 1, x: 0, y: 0 }; });
    var cx = -9999, cy = -9999, tx = -9999, ty = -9999, inside = false, vis = true, sinkT = [];
    var centers = [], sizes = [];
    function measure() { centers = bl.map(function (b) { return [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2]; }); sizes = bl.map(function (b) { return b.offsetWidth; }); }
    measure(); window.addEventListener('resize', measure);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { vis = en[0].isIntersecting; }).observe(hero);
    function local(e) { var r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; }
    hero.addEventListener('mousemove', function (e) {
      var p = local(e); tx = p[0]; ty = p[1];
      if (!inside) { inside = true; cx = tx; cy = ty; }
      var nx = p[0] / p[2].width - .5, ny = p[1] / p[2].height - .5;
      bl.forEach(function (b, i) { b.style.setProperty('--tx', (nx * K[i]).toFixed(1) + 'px'); b.style.setProperty('--ty', (ny * K[i] * .7).toFixed(1) + 'px'); });
    });
    hero.addEventListener('mouseleave', function () { inside = false; tx = ty = -9999; });
    /* slime: mientras mantenés apretado, la ameba se hunde SOLO en ese punto; al soltar se recupera con una onda.
       La hendidura es hija de la ameba, así que gira y se mueve con ella y queda recortada por su forma. */
    function toLocal(b, x, y) {
      var W = b.offsetWidth, H = b.offsetHeight;
      if (!b.__pr) {
        b.__pr = [[0, 0], [W, 0], [0, H]].map(function (p) {
          var s = D.createElement('span'); s.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;pointer-events:none;left:' + p[0] + 'px;top:' + p[1] + 'px';
          b.appendChild(s); return s;
        });
      }
      var A = b.__pr[0].getBoundingClientRect(), B = b.__pr[1].getBoundingClientRect(), C = b.__pr[2].getBoundingClientRect();
      var e1x = (B.left - A.left) / W, e1y = (B.top - A.top) / W, e2x = (C.left - A.left) / H, e2y = (C.top - A.top) / H;
      var qx = x - A.left, qy = y - A.top, det = e1x * e2y - e1y * e2x; if (!det) return null;
      return [(qx * e2y - qy * e2x) / det, (e1x * qy - e1y * qx) / det, W, H];
    }
    var dents = [];
    function release() {
      dents.forEach(function (d) { d.classList.remove('is-press'); d.classList.add('is-release'); (function (el) { setTimeout(function () { el.remove(); }, 2000); })(d); });
      dents = [];
    }
    hero.addEventListener('mousedown', function (e) {
      if (e.target.closest('a, button, input, .terminal, .hero__actions')) return;
      bl.forEach(function (b) {
        var l = toLocal(b, e.clientX, e.clientY); if (!l) return;
        var nx = l[0] / l[2] - .5, ny = l[1] / l[3] - .5;
        if (nx * nx + ny * ny > .2) return;                 /* fuera de la forma de la ameba */
        var d = D.createElement('div'); d.className = 'v2dent is-press';
        d.style.left = l[0].toFixed(1) + 'px'; d.style.top = l[1].toFixed(1) + 'px'; d.style.setProperty('--d', Math.max(120, l[2] * .3).toFixed(0) + 'px');
        b.appendChild(d); dents.push(d);
      });
    });
    window.addEventListener('mouseup', release);
    hero.addEventListener('mouseleave', release);
    (function loop() {
      requestAnimationFrame(loop);
      if (!vis) return;
      cx += (tx - cx) * .06; cy += (ty - cy) * .06;
      bl.forEach(function (b, i) {
        var dx = cx - centers[i][0], dy = cy - centers[i][1], d = Math.hypot(dx, dy) || 1, R = sizes[i] * .95;
        var k0 = inside ? clamp(1 - d / R, 0, 1) : 0, k = k0 * k0 * (3 - 2 * k0);   /* caída suave */
        var s = st[i];
        s.s += ((1 - k * .1) - s.s) * .035;                 /* se retrae, despacio */
        s.x += ((-dx / d) * k * 30 - s.x) * .035;           /* y se corre apenas, alejándose del cursor */
        s.y += ((-dy / d) * k * 30 - s.y) * .035;
        b.style.setProperty('--bs', s.s.toFixed(3));
        b.style.setProperty('--rx', s.x.toFixed(1) + 'px');
        b.style.setProperty('--ry', s.y.toFixed(1) + 'px');
      });
    })();
  }

  function boot() {
    [initAmebas, initWho, initCompu, initProceso, initTiles, initPost, initProyectos].forEach(function (f) {
      try { f(); } catch (e) { if (window.console) console.warn('v2:', f.name, e); }
    });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
