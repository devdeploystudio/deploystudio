/* =====================================================================
   /deploy_ · home v4
   Boot con Tabi · cursor caret · barra "deploying" · terminal del hero ·
   secciones fijas (para quién, servicios, proceso, proyectos) manejadas
   por el scroll · lector de "incluido" · demos de post-deploy · caso a
   pantalla completa. Vanilla; cada bloque falla en silencio.
   En celular también hay secciones fijas (clase .fijo); si la pantalla es
   muy baja o se pide menos movimiento, todo fluye.
   ===================================================================== */
(function () {
  'use strict';
  var D = document, root = D.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); };
  var clamp = function (v, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  /* secciones fijas: en compu siempre; en celular y tablet, si la pantalla tiene alto suficiente */
  var moderno = !!(window.CSS && CSS.supports && CSS.supports('height', '100svh') && CSS.supports('selector(:has(*))')); // si no, en celular va en flujo normal
  var wide = function () { return innerWidth > 900 || (!reduce && moderno && innerHeight >= 500); };
  var angosto = function () { return innerWidth <= 900; };
  var marcarFijo = function () { root.classList.toggle('fijo', wide()); };
  marcarFijo(); addEventListener('resize', marcarFijo);
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var safe = function (name, fn) { try { fn(); } catch (e) { if (window.console) console.warn('[home] ' + name, e); } };
  var pinned = []; // { el, fn(p) }

  /* progreso (0..1) de una sección alta con contenido fijo */
  function prog(sec) {
    var r = sec.getBoundingClientRect();
    var total = r.height - innerHeight;
    return total > 0 ? clamp(-r.top / total) : 0;
  }
  function pinTop(sec, p) { // scrollY donde la sección está en progreso p
    var r = sec.getBoundingClientRect();
    var total = r.height - innerHeight;
    return scrollY + r.top + total * p;
  }
  function onPin(sel, fn) { var el = $(sel); if (el) pinned.push({ el: el, fn: fn }); return el; }

  /* ---------- 0) boot ---------- */
  safe('boot', function () {
    var hb = $('#hb');
    var seen = false;
    try { seen = !!sessionStorage.getItem('deploy_boot'); } catch (e) {}
    seen = seen || root.classList.contains('pt-in'); // si se llega navegando, alcanza con la cortina corta
    if (!hb || seen || reduce) { root.classList.add('hb-skip'); if (hb) hb.remove(); return; }
    root.classList.add('hb-wait');
    var bar = $('#hbBar'), pct = $('#hbPct'), tabi = $('#hbTabi'), track = $('.hb__track');
    var frames = ['caminar-1', 'caminar-2', 'caminar-3', 'caminar-2'];
    var t0 = performance.now(), dur = 1700, fi = 0, last = 0;
    (function tick(t) {
      var k = clamp((t - t0) / dur), e = 1 - Math.pow(1 - k, 2.2);
      bar.style.width = (e * 100) + '%';
      pct.textContent = Math.round(e * 100) + '%';
      tabi.style.left = (e * track.clientWidth) + 'px';
      if (t - last > 120) { last = t; fi = (fi + 1) % frames.length; tabi.src = 'img/tabi/' + frames[fi] + '.webp'; }
      if (k < 1) requestAnimationFrame(tick);
      else {
        tabi.src = 'img/tabi/festejar.webp';
        pct.textContent = 'deployed ✓';
        setTimeout(function () {
          hb.classList.add('is-done');
          root.classList.remove('hb-wait');
          try { sessionStorage.setItem('deploy_boot', '1'); } catch (e) {}
          setTimeout(function () { hb.remove(); }, 1100);
        }, 420);
      }
    })(t0);
  });

  /* ---------- nav: alto real, tema según la sección, link activo ---------- */
  var nav = $('#nav');
  safe('nav', function () {
    var links = $$('.nav__links a[href^="#"], .mobile-menu a[href^="#"]');
    var secs = $$('main > section[data-theme], footer.footer');
    function upd() {
      if (nav) root.style.setProperty('--navh', nav.offsetHeight + 'px');
      var y = (nav ? nav.offsetHeight : 70) / 2, cur = null;
      secs.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) cur = s; });
      var dark = cur && (cur.getAttribute('data-theme') === 'ink' || cur.classList.contains('footer'));
      if (nav) nav.classList.toggle('is-dark', !!dark);
      var id = cur && cur.id;
      if (id === 'incluye') id = 'servicios';
      if (id === 'diagnostico') id = '';
      links.forEach(function (a) { a.classList.toggle('is-active', !!id && a.getAttribute('href') === '#' + id); });
    }
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  });

  /* ---------- barra de avance + cursor ---------- */
  safe('deploybar', function () {
    var bar = $('.hbar'), fill = $('#hbarFill'), txt = $('#hbarTxt'), timer;
    function upd() {
      var h = D.documentElement.scrollHeight - innerHeight;
      var p = h > 0 ? clamp(scrollY / h) : 0;
      fill.style.width = (p * 100) + '%';
      txt.innerHTML = p > .995 ? '<b>✓</b> deployed' : 'deploying <b>' + Math.round(p * 100) + '%</b>';
      bar.classList.add('is-on'); clearTimeout(timer); timer = setTimeout(function () { bar.classList.remove('is-on'); }, 900);
    }
    addEventListener('scroll', upd, { passive: true });
  });

  safe('cursor', function () {
    if (!fine || reduce) return;
    var c = D.createElement('div'); c.className = 'fxc'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<i class="fxc__dot"></i><div class="fxc__rot"><svg class="fxc__ico" viewBox="0 0 32 32"><path class="fire" d="M13 23L16 30L19 23"/><path d="M10 18L4.5 24L10 22.5Z"/><path d="M22 18L27.5 24L22 22.5Z"/><path d="M16 2C20.5 6.5 22 12 22 18L22 23L10 23L10 18C10 12 11.5 6.5 16 2Z"/><circle class="win" cx="16" cy="12.5" r="2.7"/></svg></div><span class="fxc__tag"></span>';
    D.body.appendChild(c);
    var rot = $('.fxc__rot', c), tag = $('.fxc__tag', c), ico = $('.fxc__ico', c);
    var x = -50, y = -50, cx = -50, cy = -50, seen = false, ang = -45, lastTrail = 0;
    var HOT = 'a, button, [data-lab], [tabindex="0"], .pc, label, summary, [contenteditable="true"]';
    root.classList.add('hcur-on');
    function burst(px, py, n, small) {
      for (var i = 0; i < n; i++) {
        var d = D.createElement('i'); d.className = 'fxs'; d.style.left = px + 'px'; d.style.top = py + 'px'; if (small) { d.style.width = d.style.height = '4px'; }
        D.body.appendChild(d); var a = Math.random() * 6.28, dist = small ? 14 + Math.random() * 14 : 30 + Math.random() * 46;
        if (d.animate) d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * dist + 'px,' + Math.sin(a) * dist + 'px) scale(.2)', opacity: 0 }], { duration: small ? 420 : 640, easing: 'cubic-bezier(.2,.8,.2,1)' });
        setTimeout(function (n2) { return function () { n2.remove(); }; }(d), 700);
      }
    }
    D.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; if (!seen) { seen = true; cx = x; cy = y; } root.classList.add('hcur-on'); }, { passive: true });
    D.addEventListener('mousedown', function () { c.classList.add('is-down'); burst(cx, cy, 12); });
    D.addEventListener('mouseup', function () { c.classList.remove('is-down'); });
    root.addEventListener('mouseleave', function () { root.classList.remove('hcur-on'); });
    D.addEventListener('mouseover', function (e) {
      var t = e.target; if (!t.closest) return;
      var native = t.closest('input, textarea, select');
      root.classList.toggle('hcur-off', !!native);
      var hot = !native && t.closest(HOT);
      c.classList.toggle('is-hover', !!hot);
      if (hot) { var l = hot.getAttribute('data-lab') || (hot.classList.contains('pc') ? 'ver caso' : (hot.tagName === 'A' ? 'ir' : 'tocar')); tag.textContent = l; c.classList.add('has-tag'); } else c.classList.remove('has-tag');
      c.classList.toggle('is-ink', !!(t.closest('[data-theme="ink"], .term, .hk, .footer, .hb')));
    });
    (function loop() {
      var dx = x - cx, dy = y - cy, sp = Math.sqrt(dx * dx + dy * dy);
      cx += dx * .6; cy += dy * .6;
      var target = sp > 2.5 ? Math.atan2(dy, dx) * 57.2958 + 90 : -45;
      var diff = ((target - ang + 540) % 360) - 180; ang += diff * (sp > 2.5 ? .22 : .08);
      c.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      rot.style.transform = 'rotate(' + ang.toFixed(1) + 'deg)';
      ico.style.setProperty('--sp', clamp(sp / 30, 0, 1).toFixed(2));
      var now = performance.now(); if (sp > 14 && now - lastTrail > 40) { lastTrail = now; burst(cx - dx * .6, cy - dy * .6, 1, true); }
      requestAnimationFrame(loop);
    })();
  });

  /* ---------- 00) hero: terminal que entiende frases + objetos ---------- */
  safe('hero', function () {
    var hero = $('.hh'), stage = $('#hStage'), term = $('#term'), log = $('#termLog'), body = $('#termBody'), go = $('#termGo');
    var prompt = $('#termPrompt'), input = $('#termIn'), tabi = $('.term__tabi', term);
    if (!hero || !log) return;
    hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect();
      stage.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5) * 2);
      stage.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5) * 2);
    }, { passive: true });

    var epoch = 0, busy = false, queue = Promise.resolve(), hist = [], hi = -1;
    var later = function (fn, ms) { var e = epoch; return setTimeout(function () { if (e === epoch) fn(); }, reduce ? 0 : ms); };
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var norm = function (s) { return ' ' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ@.$ ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; };
    var toBottom = function () { body.scrollTop = body.scrollHeight; };
    var PS = '<span class="c">~/tu-marca</span> <span class="k">$</span> ';
    function addLine(html) { var d = D.createElement('div'); d.innerHTML = html; log.appendChild(d); toBottom(); return d; }

    /* escribe una respuesta letra por letra y después pone los links */
    function say(text, links) {
      var e = epoch;
      return new Promise(function (res) {
        var d = D.createElement('div'); d.className = 'r'; log.appendChild(d);
        var i = 0;
        (function step() {
          if (e !== epoch) return res();
          i += reduce ? 999 : 2; d.textContent = text.slice(0, i); toBottom();
          if (i < text.length) return setTimeout(step, 13);
          if (links && links.length) {
            d.appendChild(D.createElement('br'));
            links.forEach(function (l, k) {
              var a = D.createElement('a'); a.textContent = '↳ ' + l.t; a.href = l.href; a.setAttribute('data-lab', 'ir');
              if (l.ext) { a.target = '_blank'; a.rel = 'noopener'; }
              d.appendChild(a); if (k < links.length - 1) d.appendChild(D.createElement('br'));
            }); toBottom();
          }
          res();
        })();
      });
    }
    function sayAll(arr, links) { arr.forEach(function (t, i) { queue = queue.then(function () { return say(t, i === arr.length - 1 ? links : null); }); }); return queue; }

    /* ----- lo que sabe la terminal ----- */
    var WA_M = 'https://wa.me/5491125851237?text=' + encodeURIComponent('¡Hola! Me gustaría empezar un proyecto con ustedes. ¿Coordinamos una reunión?');
    var WA_I = 'https://wa.me/5491176262733?text=' + encodeURIComponent('¡Hola! Me gustaría empezar un proyecto con ustedes. ¿Coordinamos una reunión?');
    var CONTACT = [{ t: 'WhatsApp con Mariana', href: WA_M, ext: 1 }, { t: 'WhatsApp con Ignacio', href: WA_I, ext: 1 }, { t: 'o dejanos tu consulta', href: '/contacto' }];
    var svc = function (n) { var s = (typeof SERVICIOS !== 'undefined') && SERVICIOS.filter(function (x) { return x.nombre.toLowerCase().indexOf(n) === 0; })[0]; return s ? s.nombre + ': ' + s.desc + ' Plazo: ' + s.plazo + ' · ajustes: ' + s.ajustes + '.' : ''; };
    var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var R = [
      /* acciones */
      { re: /^ (reiniciar|reinicia|reiniciala|reset|clear|cls|limpiar|limpia|borrar todo|volver a empezar|empezar de nuevo)( |$)/, act: 'reset' },
      { re: /^ (deploy|desplegar|despliega|build|deployar|publicar la web|poner online|salir online)( |$)/, act: 'deploy' },
      /* saludos y charla */
      { low: 1, re: /\b(hola|holi|holis|holaa+|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|ey|que tal|como andas|como estas|como va|como te va|todo bien|que haces|que onda|saludos)\b/, a: ['Hola, acá Deploy. Todo bien por acá, gracias por preguntar. ¿Y vos? Contame qué estás pensando o escribí "ayuda".', '¡Hola! Estoy de guardia en la terminal. ¿En qué te puedo dar una mano? Probá con "quiero un proyecto".', 'Holaa. Andamos bien, deployando ideas. ¿Qué necesitás?'] },
      { low: 1, re: /\b(bien|joya|genial|barbaro|de diez|excelente|buenisimo|perfecto|dale|ok|oka|okey|listo|entendido|copado|buenazo)\b/, a: ['Qué bueno. ¿Seguimos? Escribí "servicios", "plazos" o "quiero un proyecto".', 'Perfecto. Cuando quieras ver cómo se hace todo, apretá "deploy".'] },
      { low: 1, re: /\b(gracias|gracias|mil gracias|te agradezco|muchas gracias|genio|crack|capo|capa)\b/, a: ['¡De nada! Para eso estamos.', 'A vos. Si te queda alguna duda, acá sigo.'] },
      { re: /\b(chau|chau chau|adios|hasta luego|nos vemos|bye|me voy|hasta pronto|buen finde|saludos a)\b/, a: ['¡Chau! Cuando quieras, acá estamos. Dejá la pestaña abierta, Tabi te cuida el lugar.', 'Hasta pronto. Si te quedó algo en el tintero, escribinos.'] },
      { low: 1, re: /\b(jaja+|jeje+|jiji+|haha+|lol|xd|jajaja)\b/, a: ['jaja, ya estás entendiendo cómo funciona esto.', 'Me alegra que te rías. Es la mejor señal de un buen proyecto.'] },
      { re: /\b(quien sos|quien eres|que sos|que eres|sos un bot|sos real|sos humano|sos una ia|sos ia|robot|chatgpt|inteligencia artificial|como te llamas|tu nombre)\b/, a: ['Soy la terminal de Deploy: un programita hecho a mano con respuestas escritas por Nacho y Maru. No soy una IA, pero me defiendo.'], l: [{ t: 'hablá con las personas', href: '/contacto' }] },
      { re: /\b(tabi|personaje|mascota|pestana|el muneco|el dibujito)\b/, a: ['Ese es Tabi, la pestañita de Deploy. Nunca cierra una pestaña y siempre tiene zapatillas lima.', 'Tabi es nuestro personaje: una ventanita de navegador con cara. Anda dando vueltas por la web.'] },
      { re: /\b(te quiero|sos lindo|sos linda|me gustas|te amo|genio total|que lindo|que linda|me encanta|me gusta la web|buen trabajo|felicitaciones)\b/, a: ['Me sonrojo (en lima). Gracias, hecho a mano con cariño.', 'Qué lindo leerte. Eso se lo cuento a Nacho y Maru.'] },
      { re: /\b(nacho|ignacio|gonzalez trezza|maru|mariana|mungo|quienes son|equipo|nosotros|arquitect|quien esta detras|quienes hacen|el estudio)\b/, a: ['Somos Ignacio González Trezza (estrategia de marca y visión comercial) y Mariana Mungo (diseño y desarrollo). Un estudio chico, hecho a mano: hablás directo con quienes piensan, diseñan y desarrollan tu proyecto.'], l: [{ t: 'conocer al equipo', href: '/nosotros' }] },
      /* quiero algo */
      { id: 'quiero', re: /\b(quiero un proyecto|tengo una idea|tengo un negocio|tengo un emprendimiento|tengo una empresa|me pueden ayudar|pueden ayudarme|estoy buscando|busco una web|busco alguien|necesito una app|quiero una tienda|quiero una landing|quiero un logo|necesito un logo|quiero una web|quiero un sitio|quiero una pagina|necesito una web|necesito un sitio|necesito una pagina|necesito ayuda|quiero hacer|quiero empezar|quiero arrancar|quisiera|me gustaria|empezar|arrancar|presupuesto|cotizacion|cotizar|cuanto sale|cuanto cuesta|cuanto cobran|cuanto es|precio|precios|valor|tarifa|costo|cuanto me sale|quiero contratar|contratar|trabajar con ustedes|me interesa|estoy interesado|estoy interesada)\b/, a: ['¡Buenísimo, vamos a eso! Contanos qué tenés en mente y te pasamos un presupuesto sin compromiso. Los valores dependen del servicio y del alcance, por eso los definimos antes de arrancar.', 'Genial. El primer paso es charlarlo: qué hacés, a quién le hablás y qué necesitás resolver. Escribinos y armamos el plan.'], l: CONTACT },
      { re: /\b(no se que|no se por donde|no tengo claro|no estoy segur|por donde empiezo|como empiezo|primera vez|nunca hice|ayudame a decidir|asesor|orientar|orientame|que me conviene|que necesito)\b/, a: ['No hace falta que llegues con todo definido. Contanos en qué etapa está tu proyecto, qué querés resolver y qué tenés hoy, y te ayudamos a ordenar la idea y decidir qué hacer primero.'], l: [{ t: 'contanos tu caso', href: '/contacto' }, { t: 'ver para quién es cada servicio', href: '#para-quien' }] },
      /* servicios */
      { re: /\b(landing|landing page|pagina de aterrizaje|una sola pagina|lanzamiento|lanzar un producto|campana)\b/, a: [function () { return svc('landing'); }], l: [{ t: 'ver servicios', href: '#servicios' }] },
      { re: /\b(institucional|sitio institucional|consultorio|empresa|negocio|inmobiliaria|constructora|presentar mi|pagina para mi negocio|web para mi)\b/, a: [function () { return svc('sitio inst'); }], l: [{ t: 'ver servicios', href: '#servicios' }] },
      { re: /\b(tienda|tienda online|ecommerce|e commerce|vender|vendo|vender online|carrito|catalogo|mercado pago|mercadopago|productos online|shop)\b/, a: [function () { return svc('tienda'); }], l: [{ t: 'ver servicios', href: '#servicios' }] },
      { re: /\b(web app|webapp|aplicacion|app|sistema|turnos|reservas|pedidos|gestion|planilla|planillas|excel|automatizar|panel de control|gestionar)\b/, a: [function () { return svc('web app'); }], l: [{ t: 'ver servicios', href: '#servicios' }] },
      { re: /\b(portfolio|portafolio|fotografo|fotografa|artista|disenador|disenadora|ilustrador|mostrar mi trabajo|mi trabajo)\b/, a: [function () { return svc('portfolio'); }], l: [{ t: 'ver servicios', href: '#servicios' }] },
      { re: /\b(logo|logotipo|identidad|branding|marca propia|colores|tipografia|paleta|imagen de marca|crear una marca|rediseno de marca)\b/, a: ['Si el proyecto lo necesita, sumamos logo, colores y tipografías junto con la construcción del sitio. Se ofrece como complemento de la web, no como diseño gráfico suelto.'], l: [{ t: 'contanos qué necesitás', href: '/contacto' }] },
      { re: /\b(servicios|que hacen|que ofrecen|que ofrecen|ofrecen|que servicios|a que se dedican|a que se dedica|trabajan con|que tipo de|que pueden hacer|que hacen ustedes|hacen paginas)\b/, a: ['Hacemos landing pages, sitios institucionales, tiendas online, web apps y portfolios. Si el proyecto lo necesita, sumamos identidad de marca. Escribí el nombre de uno ("tienda", "landing"…) y te cuento más.'], l: [{ t: 'ver todos los servicios', href: '#servicios' }] },
      { re: /\b(redisen|renovar|actualizar mi web|mi web esta vieja|mi sitio esta viejo|ya tengo una web|ya tengo un sitio|mejorar mi web|mejorar mi sitio)\b/, a: ['Podemos rediseñar un sitio que ya tenés. Primero analizalo gratis (te decimos qué está bien y qué se puede mejorar en SEO y velocidad) y después vemos si conviene rehacer o ajustar.'], l: [{ t: 'analizar mi sitio gratis', href: '/diagnostico' }] },
      { re: /\b(diagnostico|analizar|analiza|mi sitio|mi web|velocidad|lenta|lento|tarda en cargar|seo gratis|auditoria|revisar mi)\b/, a: ['Analizalo gratis: en segundos te decimos qué está bien y qué se puede mejorar en SEO y velocidad, en palabras simples. Abajo de todo está el analizador.'], l: [{ t: 'analizar mi sitio', href: '/diagnostico' }] },
      /* cómo trabajamos */
      { re: /\b(plazo|plazos|cuanto tarda|cuanto tardan|demora|demoran|cuanto tiempo|semanas|dias|cuando estaria|urgente|para cuando|entrega|entregan)\b/, a: ['Depende del trabajo: una landing puede estar lista en unas 2 semanas y un sitio institucional suele llevar entre 3 y 4. Una tienda online o una web app requieren más tiempo. Antes de arrancar definimos el alcance y te damos un plazo claro.'], l: [{ t: 'ver plazos por servicio', href: '#servicios' }] },
      { re: /\b(pago|pagar|pagos|anticipo|sena|cuotas|transferencia|factura|forma de pago|como se paga|abonar|medios de pago|tarjeta|efectivo)\b/, a: ['Trabajamos con un anticipo para reservar el proyecto y el resto se divide según sus etapas. El presupuesto y la forma de pago quedan definidos antes de arrancar.'], l: CONTACT.slice(0, 2) },
      { re: /\b(proceso|como trabajan|como es el proceso|etapas|pasos|briefing|como funciona|metodologia|como arrancamos)\b/, a: ['Cuatro etapas: 1) Briefing, entendemos tu proyecto. 2) Diseño, le damos forma y lo ajustamos juntos. 3) Desarrollo, lo convertimos en algo listo para usar. 4) Deploy y entrega, lo publicamos y te acompañamos 30 días.'], l: [{ t: 'ver el proceso', href: '#proceso' }] },
      { re: /\b(incluye|incluido|viene con|incluyen|hosting|dominio|ssl|certificado|candado|seguridad|analytics|google analytics|responsive|celular|tablet|metricas|garantia)\b/, a: ['Todos nuestros sitios incluyen: diseño para celular, tablet y compu; optimización de velocidad; dominio .com.ar y hosting por 1 año; certificado SSL; SEO básico; Google Analytics; 30 días de soporte y un panel para actualizar textos e imágenes. El dominio queda siempre a tu nombre.'], l: [{ t: 'ver qué incluye', href: '#incluye' }] },
      { re: /\b(actualizar|editar|modificar|cambiar textos|cambiar fotos|cambiar precios|panel|administrar|autogestion|mantenimiento|yo mismo|yo misma|despues de la entrega|post entrega|soporte|ayuda tecnica)\b/, a: ['Sí: cuando el proyecto lo necesita, te dejamos un panel para cambiar textos, fotos, precios, productos o stock sin tocar código. Y si preferís no encargarte, ofrecemos mantenimiento mensual o por actualización puntual. Probá el precio editable en "Post-deploy".'], l: [{ t: 'ver post-deploy', href: '#post-deploy' }] },
      { re: /\b(textos|redactar|redaccion|contenido|fotos|imagenes|material|no tengo fotos|no tengo textos|copy)\b/, a: ['No necesariamente tenés que llegar con todo. Si ya tenés textos, fotos o material de marca, trabajamos sobre eso. Si no, te ayudamos a ordenar y redactar los textos y a generar o adaptar las imágenes.'] },
      /* ver y contactar */
      { re: /\b(proyectos|trabajos|ejemplos|casos|clientes|referencias|que hicieron|que han hecho|ya hicieron|portfolio de deploy|muestras|belfast|santilli|brasa|noema|vitta|bloom|terra|epsilon|nativa)\b/, a: ['Abajo tenés los proyectos: los de clientes primero y después varios sitios de ejemplo que armamos para mostrar cómo trabajamos. Hacé clic en uno para ver el caso completo.'], l: [{ t: 'ver los proyectos', href: '#proyectos' }] },
      { re: /\b(contacto|contactar|contactarlos|escribirles|escribir|hablar|hablarles|reunion|reunirnos|llamar|llamada|telefono|numero|whatsapp|wsp|wpp|mail|correo|email|instagram|insta|ig|redes|agendar)\b/, a: ['Podés escribirnos cuando quieras: por WhatsApp a Mariana o a Ignacio, por mail a contact.deploystudio@gmail.com, o por Instagram a @deploystudio_. Sin compromiso.'], l: CONTACT.concat([{ t: '@deploystudio_ en Instagram', href: 'https://instagram.com/deploystudio_', ext: 1 }]) },
      { re: /\b(donde estan|ubicacion|donde queda|direccion|oficina|buenos aires|argentina|sede|presencial)\b/, a: ['Somos un estudio chico de Argentina y trabajamos a distancia con clientes de todo el país. Por videollamada o WhatsApp nos arreglamos perfecto.'], l: [{ t: 'coordinemos', href: '/contacto' }] },
      { re: /\b(gratis|free|regalo|descuento|promo|promocion|oferta|barato|economico|caro)\b/, a: ['Gratis, gratis: el análisis de tu sitio. Los proyectos se presupuestan según alcance, y se definen antes de arrancar para que no haya sorpresas.'], l: [{ t: 'analizar mi sitio gratis', href: '/diagnostico' }] },
      /* ayuda y huevos de pascua */
      { re: /\b(ayuda|help|comandos|que puedo escribir|que puedo preguntar|opciones|menu)\b/, a: ['Probá con: hola · quiero un proyecto · servicios · landing · tienda · web app · portfolio · plazos · pagos · qué incluye · proceso · proyectos · contacto · quiénes son · analizar mi sitio · deploy · reiniciar.'] },
      { re: /\b(ls|dir)\b/, a: ['servicios/  proceso/  proyectos/  contacto/  tabi.webp  README.md  (escribí "ayuda" para ver qué más)'] },
      { re: /\b(pwd)\b/, a: ['/home/visitante/tu-marca'] },
      { re: /\b(whoami|quien soy)\b/, a: ['visitante, con muy buen gusto para visitar webs.'] },
      { re: /\b(sudo|root|admin|hack|hackear)\b/, a: ['Buen intento. Acá no hace falta ser root: cualquiera puede empezar un proyecto.'] },
      { re: /\b(rm rf|rm|borrar|delete|format)\b/, a: ['Permiso denegado. Ni lo intentes: Tabi se pone triste.'] },
      { re: /\b(git|npm|node|python|ssh|cd|cat|echo|vim|nano|exit|quit|salir)\b/, a: ['Eso lo dejamos para Maru. Acá hablamos en cristiano: escribí "ayuda".'] },
      { re: /\b(que hora|hora es|fecha|que dia)\b/, a: [function () { return 'Son las ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + '. Siempre es buena hora para lanzar algo.'; }] },
      { re: /\b(mate|cafe|cafecito|te invito|birra|cerveza|fernet)\b/, a: ['Aceptamos mate. Pero primero contame de tu proyecto.'] },
      { re: /\b(futbol|messi|boca|river|mundial)\b/, a: ['De eso no sé nada. De webs, bastante.'] },
      { re: /\b(idioma|ingles|english|portugues)\b/, a: ['Trabajamos en español. Si necesitás otro idioma en tu sitio, contanos y lo evaluamos.'], l: [{ t: 'consultanos', href: '/contacto' }] }
    ];
    var FALL = ['Eso todavía no lo sé. Probá con "servicios", "plazos", "quiero un proyecto" o "ayuda". O escribile a Nacho o Maru.', 'Mmm, esa no me la sé. Escribí "ayuda" para ver de qué puedo hablar, o charlalo con las personas.', 'No entendí del todo. Con palabras simples me va mejor: "precio", "plazos", "contacto"…'];

    var VOC = 'proyecto proyectos quiero necesito busco quisiera pagina paginas sitio tienda precio precios presupuesto cotizacion servicios servicio contacto hola gracias chau landing portfolio dominio hosting plazo plazos tarda cuanto cuesta empezar hacer armar crear web app aplicacion ayuda reiniciar deploy proceso equipo nosotros trabajos ejemplos negocio emprendimiento empresa marca logo identidad whatsapp instagram mail correo pagar pagos seguridad soporte mantenimiento idea ayudarme informacion consulta diseno desarrollo pasar contratar vender online tengo ayudar'.split(' ');
    function lev(a, b) { var m = a.length, n = b.length, d = [], i, k; for (i = 0; i <= m; i++) d[i] = [i]; for (k = 1; k <= n; k++) d[0][k] = k; for (i = 1; i <= m; i++) for (k = 1; k <= n; k++) d[i][k] = Math.min(d[i - 1][k] + 1, d[i][k - 1] + 1, d[i - 1][k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); return d[m][n]; }
    var ALIAS = { kiero: 'quiero', kero: 'quiero', quero: 'quiero', ola: 'hola', olaa: 'hola', buenas: 'buenas', info: 'informacion', pag: 'pagina', pagin: 'pagina', xq: 'porque', pq: 'porque', tmb: 'tambien', tmbn: 'tambien', ps: 'pues', q: 'que', cuanto: 'cuanto', cuantos: 'cuanto', nesecito: 'necesito', nececito: 'necesito', proyeto: 'proyecto', proyecto: 'proyecto', wep: 'web', whatsap: 'whatsapp', wasap: 'whatsapp', wsp: 'whatsapp' };
    function fixWord(w) {
      if (ALIAS[w]) return ALIAS[w];
      if (w.length < 4 || VOC.indexOf(w) >= 0) return w;
      var max = w.length >= 8 ? 2 : 1, best = w, bd = 9;
      VOC.forEach(function (v) { if (Math.abs(v.length - w.length) <= max) { var d = lev(w, v); if (d <= max && d < bd) { bd = d; best = v; } } });
      return best;
    }
    var WANT = ' quiero necesito busco quisiera armar hacer crear pasar contratar encargar pedir tengo ayudar ayudarme empezar ', THING = ' proyecto proyectos web pagina paginas sitio tienda app aplicacion logo marca landing portfolio diseno desarrollo negocio emprendimiento empresa idea ';
    function answer(q) {
      var toks = norm(q).trim().split(" ").map(fixWord), n = " " + toks.join(" ") + " ", r = null, i;
      var low = null;
      for (i = 0; i < R.length; i++) { if (R[i].re.test(n)) { if (R[i].low) { low = low || R[i]; continue; } r = R[i]; break; } }
      if (!r) { var wants = toks.some(function (t) { return WANT.indexOf(" " + t + " ") >= 0; }), thing = toks.some(function (t) { return THING.indexOf(" " + t + " ") >= 0; }); if (wants && thing) r = R.filter(function (x) { return x.id === "quiero"; })[0]; }
      r = r || low;
      if (!r) { if (toks.some(function (t) { return t === 'proyecto' || t === 'proyectos'; })) r = R.filter(function (x) { return x.id === 'quiero'; })[0]; else return sayAll([pick(FALL)], [{ t: 'escribirles a las personas', href: '/contacto' }]); }
      if (r.act === 'reset') return reset();
      if (r.act === 'deploy') return deploy();
      var t = pick(r.a); if (typeof t === 'function') t = t();
      return sayAll([t], r.l);
    }
    function submit(q) {
      q = q.trim(); if (!q || busy) return;
      hist.unshift(q); hi = -1;
      addLine(PS + '<span class="u">' + esc(q) + '</span>');
      input.value = '';
      answer(q);
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(input.value); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi < hist.length - 1) input.value = hist[++hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); input.value = hi > 0 ? hist[--hi] : (hi = -1, ''); }
    });
    term.addEventListener('click', function (e) { if (!e.target.closest('button, a') && !prompt.hidden) input.focus({ preventScroll: true }); });
    $('#termChips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || prompt.hidden) return; submit(b.getAttribute('data-q')); });
    $('#termReset').addEventListener('click', function () { reset(); });

    /* ----- intro ----- */
    var L = [
      PS + 'deploy build --brand --web',
      '<span class="m">// generando identidad + sitio</span>',
      '<span class="c">✓</span> logo, paleta y tipografías',
      '<span class="c">✓</span> diseño responsive · 60 fps',
      '<span class="c">✓</span> SEO + performance 98/100'
    ];
    function intro() {
      var i = 0;
      (function next() {
        if (i >= L.length) {
          addLine('<span class="m">// escribile algo a la terminal</span>');
          prompt.hidden = false; term.classList.add('is-ready'); toBottom(); return;
        }
        addLine(L[i]); i++; later(next, i === 1 ? 900 : 480);
      })();
    }
    var wait = root.classList.contains('hb-wait') ? 2300 : 400;
    var started = false;
    function start() { if (started) return; started = true; later(intro, 0); }
    setTimeout(start, reduce ? 0 : wait);

    /* ----- reiniciar: todo de cero ----- */
    function reset() {
      epoch++; busy = false; queue = Promise.resolve();
      log.innerHTML = ''; input.value = ''; prompt.hidden = true;
      term.classList.remove('is-ready', 'is-party', 'is-busy'); hero.classList.remove('is-boom');
      var su = $('.siteup', stage); if (su) su.classList.remove('is-up');
      tabi.src = 'img/tabi/sentado-borde.webp'; go.textContent = '↵ deploy';
      $$('.spark', stage).forEach(function (s) { s.remove(); });
      later(intro, 450);
    }

    /* ----- deploy: la página sale online ----- */
    function spark(n, big) {
      var r = term.getBoundingClientRect(), s = stage.getBoundingClientRect(), cls = ['', 's2', 's3', 'sq'];
      for (var i = 0; i < n; i++) {
        var d = D.createElement('i'); d.className = 'spark ' + cls[i % 4];
        var fromTop = false; // los cuadraditos salen solo desde la terminal, nada cae desde arriba
        var sx = fromTop ? Math.random() * s.width : r.left - s.left + r.width * (.1 + Math.random() * .8);
        var sy = fromTop ? -20 : r.top - s.top + r.height * (.15 + Math.random() * .7);
        d.style.left = sx + 'px'; d.style.top = sy + 'px'; stage.appendChild(d);
        var a = Math.random() * Math.PI * 2, dist = 90 + Math.random() * (big ? 280 : 190);
        var dx = fromTop ? (Math.random() - .5) * 120 : Math.cos(a) * dist, dy = fromTop ? s.height * (.5 + Math.random() * .6) : Math.sin(a) * dist - 40;
        if (d.animate) d.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (Math.random() * 540 - 270) + 'deg) scale(.3)', opacity: 0 }], { duration: 1100 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.3,1)', delay: Math.random() * 250 });
        setTimeout(function (n2) { return function () { n2.remove(); }; }(d), 2400);
      }
    }
    function siteUp() {
      var su = $('.siteup', stage);
      if (!su) {
        su = D.createElement('div'); su.className = 'siteup'; su.setAttribute('aria-hidden', 'true');
        su.innerHTML = '<div class="siteup__bar mono"><i></i><i></i><i></i><span class="siteup__url">https://tumarca.com.ar</span><b class="siteup__on">● online</b></div><div class="siteup__page"><span class="hero-b"></span><span class="big"></span><span></span><span></span><span class="btn-b"></span></div><span class="siteup__stamp mono">¡página online!</span>';
        stage.appendChild(su);
      }
      void su.offsetWidth; su.classList.add('is-up'); return su;
    }
    function deploy() {
      if (busy) return Promise.resolve(); busy = true; term.classList.add('is-busy'); term.classList.remove('is-party');
      addLine(PS + 'deploy --prod');
      var e = epoch, n = 0, bar = addLine('');
      return new Promise(function (res) {
        (function step() {
          if (e !== epoch) return res();
          n++; bar.innerHTML = '<span class="m">building [' + Array(n + 1).join('▓') + Array(11 - n).join('░') + '] ' + n * 10 + '%</span>';
          if (n < 10) return setTimeout(step, reduce ? 0 : 110);
          var seq = ['<span class="c">✓</span> imágenes optimizadas', '<span class="c">✓</span> certificado SSL activo', '<span class="c">✓</span> dominio .com.ar conectado', '<span class="c">✓</span> analytics configurado', '<span class="c">●</span> <span class="k">página online</span> → <a href="#top" tabindex="-1">tumarca.com.ar</a>'], k = 0;
          (function more() {
            if (e !== epoch) return res();
            addLine(seq[k]); k++;
            if (k < seq.length) return setTimeout(more, reduce ? 0 : 260);
            // final: ventana online + festejo + chispas + objetos
            siteUp(); spark(46, true);
            hero.classList.remove('is-boom'); void hero.offsetWidth; hero.classList.add('is-boom');
            tabi.src = 'img/tabi/festejar.webp'; term.classList.add('is-party');
            addLine('<span class="m">// listo: lo que diseñás hoy, mañana está online.</span>');
            go.textContent = '↻ otra vez'; busy = false; term.classList.remove('is-busy');
            later(function () { var su = $('.siteup', stage); su && su.classList.remove('is-up'); spark(18, false); }, 5200);
            later(function () { term.classList.remove('is-party'); tabi.src = 'img/tabi/sentado-borde.webp'; }, 5600);
            res();
          })();
        })();
      });
    }
    go.addEventListener('click', function () { if (/^↻/.test(go.textContent)) reset(); else deploy(); });
  });

  /* ---------- 00b) pelotitas: agarralas y revoleálas ---------- */
  safe('balls', function () {
    var hero = $('.hh'), cv = $('#ameba'), tip = $('#amebaTip');
    if (!hero || !cv || !cv.getContext) return;
    if (reduce && angosto()) { cv.style.display = 'none'; if (tip) tip.style.display = 'none'; return; }
    var ctx = cv.getContext('2d'), dpr = 1, W = 0, H = 0, floorY = 0, topY = 0;
    var balls = [], grab = null, ptr = { x: 0, y: 0, hist: [] }, visible = true, raf = 0, last = 0, spawned = false, touched = false;
    var G = 1700, REST = .66, AIR = .12; cv.__balls = balls; cv.__obst = function () { return obst; }; cv.__refresh = function () { refreshObs(); };
    var SPEC = [ // [radio relativo, color, etiqueta]
      [1.7, 'lime', '/'], [1.25, 'ink', '_'], [1, 'lime', ''], [.8, 'paper', ''], [1.45, 'ink', '↵'],
      [.9, 'lime', ''], [.7, 'ink', ''], [1.1, 'paper', '01'], [.75, 'lime', ''], [1.3, 'ink', '']
    ];
    var COL = { lime: ['#84E600', '#000'], ink: ['#000', '#84E600'], paper: ['#FAFAF8', '#000'] };

    var obst = [];
    function refreshObs() {
      var hb = hero.getBoundingClientRect(); obst = [];
      if (innerWidth < 600) return; // en celular las pelotitas quedan en el hueco sobre la terminal, sin tapar el texto
      $$('.term, .hh__cta .btn, .term__tabi', hero).forEach(function (el) { if (el.classList.contains('is-away')) return; var r = el.getBoundingClientRect(), t = el.classList.contains('term__tabi'), ix = t ? r.width * .16 : 0, iy = t ? r.height * .08 : 0; if (r.width > 4) obst.push({ x: r.left - hb.left + ix, y: r.top - hb.top + iy, w: r.width - ix * 2, h: r.height - iy * 2, tabi: t }); });
    }
    function rectHit(b, o, h) {
      var qx = Math.max(o.x, Math.min(b.x, o.x + o.w)), qy = Math.max(o.y, Math.min(b.y, o.y + o.h)), dx = b.x - qx, dy = b.y - qy, d2 = dx * dx + dy * dy, nx, ny, pen;
      if (d2 >= b.r * b.r) return;
      if (d2 > .0001) { var d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = b.r - d; }
      else { var l = b.x - o.x, rr = o.x + o.w - b.x, t = b.y - o.y, bt = o.y + o.h - b.y, m = Math.min(l, rr, t, bt); if (m === t) { nx = 0; ny = -1; pen = t + b.r; } else if (m === bt) { nx = 0; ny = 1; pen = bt + b.r; } else if (m === l) { nx = -1; ny = 0; pen = l + b.r; } else { nx = 1; ny = 0; pen = rr + b.r; } }
      b.x += nx * pen; b.y += ny * pen;
      var vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= (1 + REST) * vn * nx; b.vy -= (1 + REST) * vn * ny; hit(b, -vn, Math.atan2(ny, nx) + Math.PI); if (o.tabi && -vn > 260) ouch(-vn); }
      if (ny < -.7) { if (Math.abs(b.vy) < 70) b.vy = 0; b.vx *= Math.pow(.25, h); b.vr += b.vx * .0006; }
    }
    var tabiEl = $('.term__tabi', hero), termEl = $('#term'), hurtT = 0, hurtOk = true, auch = null;
    var AUCH = ['¡Auch!', '¡Ay!', '¡Ey!', '¡Cuidado!', '¡Eso dolió!', '¡Mi cabeza!', '¡Auuu!'];
    function ouch(v) {
      if (!tabiEl || !hurtOk) return; hurtOk = false; setTimeout(function () { hurtOk = true; }, 650);
      if (!auch) { auch = D.createElement('span'); auch.className = 'term__auch mono'; auch.setAttribute('aria-hidden', 'true'); termEl.appendChild(auch); }
      auch.textContent = AUCH[Math.floor(Math.random() * AUCH.length)] + (v > 900 ? '!' : ''); auch.classList.remove('is-on'); void auch.offsetWidth; auch.classList.add('is-on');
      var party = termEl.classList.contains('is-party');
      if (!party) tabiEl.src = 'img/tabi/golpeado.webp';
      termEl.classList.add('is-hurt'); clearTimeout(hurtT);
      hurtT = setTimeout(function () { termEl.classList.remove('is-hurt'); auch.classList.remove('is-on'); if (!termEl.classList.contains('is-party')) tabiEl.src = 'img/tabi/sentado-borde.webp'; }, 1100);
    }
    function size() {
      var b = hero.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      floorY = H - Math.max(14, H * .035); topY = 58;
      var enCel = innerWidth < 600, tm = $('#term');
      if (enCel && tm) floorY = tm.getBoundingClientRect().top - b.top - 2;
      var u = enCel ? 13 : angosto() ? Math.max(14, Math.min(20, W * .045)) : Math.max(15, Math.min(30, H * .04));
      if (!balls.length) {
        (angosto() ? SPEC.slice(0, 7) : SPEC).forEach(function (s, i) {
          var r = u * s[0];
          balls.push({ x: W * (.12 + Math.random() * .76), y: -r * 2 - i * 70, vx: (Math.random() - .5) * 160, vy: 0, r: r, m: r * r, c: s[1], t: s[2], sq: 0, sa: 0, rot: 0, vr: (Math.random() - .5) * 2 });
        });
      } else balls.forEach(function (b) { b.x = Math.min(W - b.r, b.x); b.y = Math.min(floorY - b.r, b.y); });
      refreshObs();
    }

    function step(dt) {
      var sub = 2, h = dt / sub;
      for (var s = 0; s < sub; s++) {
        balls.forEach(function (b) {
          if (b === (grab && grab.b)) {
            // el que tenés agarrado sigue al puntero con un resorte; la velocidad queda lista para el lanzamiento
            var tx = ptr.x - grab.ox, ty = ptr.y - grab.oy;
            b.vx = (tx - b.x) * 22; b.vy = (ty - b.y) * 22; b.vx = Math.max(-3800, Math.min(3800, b.vx)); b.vy = Math.max(-3800, Math.min(3800, b.vy));
          } else { b.vy += G * h; var d = Math.pow(1 - AIR, h); b.vx *= d; b.vy *= d; }
          b.x += b.vx * h; b.y += b.vy * h; b.rot += b.vr * h; b.vr *= Math.pow(.6, h);
          if (b.x < b.r) { b.x = b.r; if (b.vx < 0) { hit(b, -b.vx, 0); b.vx *= -REST; } }
          if (b.x > W - b.r) { b.x = W - b.r; if (b.vx > 0) { hit(b, b.vx, Math.PI); b.vx *= -REST; } }
          if (b.y < topY + b.r && b.vy < 0) { b.y = topY + b.r; if (b.vy < 0) { hit(b, -b.vy, Math.PI / 2); b.vy *= -REST; } }
          if (b.y > floorY - b.r) {
            b.y = floorY - b.r;
            if (b.vy > 0) { hit(b, b.vy, -Math.PI / 2); b.vy *= -REST; if (b.vy > -60) b.vy = 0; }
            b.vx *= Math.pow(.25, h); b.vr += b.vx * .0006;
          }
        });
        balls.forEach(function (b) { if (!(grab && grab.b === b)) obst.forEach(function (o) { rectHit(b, o, h); }); });
        for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) collide(balls[i], balls[j]);
      }
      balls.forEach(function (b) { b.sq *= Math.pow(.004, dt); });
    }
    function hit(b, v, ang) { var q = Math.min(.3, v / 2600); if (q > b.sq) { b.sq = q; b.sa = ang; } }
    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d === 0) return;
      var nx = dx / d, ny = dy / d, over = min - d, ma = a.m, mb = b.m, ia = 1 / ma, ib = 1 / mb;
      var ag = grab && grab.b === a, bg = grab && grab.b === b;
      var wa = ag ? 0 : ia / (ia + ib), wb = bg ? 0 : ib / (ia + ib); if (ag && bg) return; if (ag) wb = 1; if (bg) wa = 1;
      a.x -= nx * over * wa; a.y -= ny * over * wa; b.x += nx * over * wb; b.y += ny * over * wb;
      var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv > 0) return;
      var e = .78, jj = -(1 + e) * rv / (ia + ib);
      if (!ag) { a.vx -= jj * ia * nx; a.vy -= jj * ia * ny; }
      if (!bg) { b.vx += jj * ib * nx; b.vy += jj * ib * ny; }
      var q = Math.min(.25, -rv / 2600); a.sq = Math.max(a.sq, q); b.sq = Math.max(b.sq, q); a.sa = Math.atan2(ny, nx); b.sa = Math.atan2(-ny, -nx);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      balls.forEach(function (b) {
        var c = COL[b.c], k = b.sq;
        // sombra dura de la marca (la misma de la terminal)
        ctx.save(); ctx.translate(b.x + 3, b.y + 3); ctx.rotate(b.sa); ctx.scale(1 - k, 1 + k * .55);
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.sa); ctx.scale(1 - k, 1 + k * .55);
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fillStyle = c[0]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.restore();
        if (b.t && b.r > 20) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.font = '600 ' + Math.round(b.r * .7) + 'px ' + getComputedStyle(root).getPropertyValue('--font-mono'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c[1]; ctx.fillText(b.t, 0, 1); ctx.restore(); }
      });
      if (grab) { // mientras la tenés agarrada: la fuerza con la que la vas a tirar
        var b = grab.b, sp = Math.hypot(b.vx, b.vy), f = Math.min(99, Math.round(sp / 38));
        ctx.font = '600 11px ' + getComputedStyle(root).getPropertyValue('--font-mono'); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        var lab = 'fuerza ' + (f < 10 ? '0' + f : f), tw = ctx.measureText(lab).width + 12, lx = b.x, ly = b.y - b.r - 12;
        ctx.fillStyle = '#000'; ctx.fillRect(lx - tw / 2, ly - 13, tw, 18); ctx.fillStyle = '#84E600'; ctx.fillText(lab, lx, ly);
        if (sp > 140) { ctx.beginPath(); ctx.setLineDash([4, 5]); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.vx * .11, b.y + b.vy * .11); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.setLineDash([]); }
      }
    }

    function frame(ts) {
      raf = 0; if (!visible) return;
      var dt = Math.min(.033, (ts - last) / 1000 || .016); last = ts;
      step(dt); draw(); raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    function local(e) { var b = hero.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
    function ballAt(p) { for (var i = balls.length - 1; i >= 0; i--) { var b = balls[i]; if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + 3) return b; } return null; }

    hero.addEventListener('pointermove', function (e) {
      var p = local(e); ptr.x = p.x; ptr.y = p.y; var n = performance.now(); ptr.hist.push([n, p.x, p.y]); while (ptr.hist.length && n - ptr.hist[0][0] > 90) ptr.hist.shift();
      // el lienzo recibe el mouse solo cuando estás sobre una pelotita: el resto de la página sigue clickeable
      if (!grab) cv.style.pointerEvents = ballAt(p) ? 'auto' : 'none';
    }, { passive: true });
    function agarrar(e) {
      var p = local(e), b = ballAt(p); if (!b) return false;
      grab = { b: b, ox: p.x - b.x, oy: p.y - b.y }; ptr.x = p.x; ptr.y = p.y; ptr.hist = [[performance.now(), p.x, p.y]];
      balls.splice(balls.indexOf(b), 1); balls.push(b); b.vy = 0; b.vx = 0;
      if (!touched) { touched = true; if (tip) tip.classList.remove('is-on'); }
      wake(); return true;
    }
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || !agarrar(e)) return;
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    // con el dedo: solo se frena el scroll si tocás justo una pelotita
    hero.addEventListener('touchstart', function (e) {
      if (e.target.closest('.term__tabi, a, button, input')) return;
      if (e.touches.length === 1 && agarrar(e.touches[0])) e.preventDefault();
    }, { passive: false });
    hero.addEventListener('touchmove', function (e) {
      if (!grab) return; e.preventDefault();
      var p = local(e.touches[0]), n = performance.now(); ptr.x = p.x; ptr.y = p.y; ptr.hist.push([n, p.x, p.y]); while (ptr.hist.length && n - ptr.hist[0][0] > 90) ptr.hist.shift();
    }, { passive: false });
    function release() {
      if (!grab) return; var b = grab.b; grab = null;
      // la velocidad de lanzamiento sale de cómo venía moviéndose el puntero (por eso cada tiro sale distinto)
      var h = ptr.hist, n = performance.now();
      if (h.length > 1 && n - h[h.length - 1][0] < 120) {
        var f = h[0], l = h[h.length - 1], dt = Math.max(.016, (l[0] - f[0]) / 1000);
        b.vx = Math.max(-3600, Math.min(3600, (l[1] - f[1]) / dt)); b.vy = Math.max(-3600, Math.min(3600, (l[2] - f[2]) / dt));
        b.vr = b.vx * .004;
      }
      cv.style.pointerEvents = 'none';
    }
    cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
    hero.addEventListener('touchend', release); hero.addEventListener('touchcancel', release);
    hero.addEventListener('pointerleave', function () { if (!grab) cv.style.pointerEvents = 'none'; });
    // tocá una pelotita en el celular: salta
    hero.addEventListener('touchstart', function (e) { var t = e.touches[0], p = local(t), b = ballAt(p); if (b && !grab) { b.vy = -900 - Math.random() * 500; b.vx += (Math.random() - .5) * 500; } }, { passive: true });

    // cada vez que se entra al hero, las pelotitas vuelven a caer desde arriba
    var away = false;
    function drop() {
      grab = null;
      balls.forEach(function (b, i) { b.x = W * (.1 + Math.random() * .8); b.y = -b.r * 2 - i * 75; b.vx = (Math.random() - .5) * 180; b.vy = 60; b.sq = 0; b.vr = (Math.random() - .5) * 3; });
      refreshObs(); wake();
    }
    new IntersectionObserver(function (es) {
      var e = es[0]; visible = e.isIntersecting;
      if (e.intersectionRatio < .05) away = true;
      else if (away && e.intersectionRatio > .35) { away = false; drop(); }
      if (visible) wake();
    }, { threshold: [0, .05, .35, .6] }).observe(hero);
    addEventListener('resize', function () { size(); wake(); });
    size();
    if (reduce) { balls.forEach(function (b) { b.y = floorY - b.r; }); draw(); return; }
    // la primera caída se ve entera: arranca cuando termina la pantalla de entrada
    if (root.classList.contains('hb-wait')) { var bw = setInterval(function () { if (!root.classList.contains('hb-wait')) { clearInterval(bw); setTimeout(drop, 350); } }, 100); } else drop();
    setTimeout(refreshObs, 1500); setTimeout(refreshObs, 4000); setInterval(function () { if (visible) refreshObs(); }, 2500);
    setTimeout(function () { if (!touched && tip) tip.classList.add('is-on'); }, 3600);
    setTimeout(function () { if (tip) tip.classList.remove('is-on'); }, 14000);
  });

  /* ---------- 01) para quién: una afirmación grande por caso ---------- */
  var hq = null;
  safe('who', function () {
    hq = $('#para-quien'); if (!hq) return;
    var DATA = [
      { q: 'Estás por hacer un lanzamiento de algo nuevo', p: 'Un producto, una marca o un proyecto que necesita empezar con una presencia propia desde el día uno.', t: 'Landing page', svc: 0, obj: 'cohete', th: 'paper' },
      { q: 'Tu negocio necesita un lugar propio', p: 'Tenés un estudio, consultorio, empresa o negocio y necesitás una web que lo presente.', t: 'Sitio institucional', svc: 1, obj: 'tienda', th: 'ink' },
      { q: 'Vendés productos y querés hacerlo online', p: 'Tenés stock, catálogo o producción propia y querés vender directamente desde tu propia tienda online.', t: 'Tienda online', svc: 2, obj: 'bolsa', th: 'lime' },
      { q: 'Tu negocio crece, pero sigue siendo manual', p: 'Turnos, pedidos, reservas o datos que todavía manejás entre planillas, cuadernos y mensajes.', t: 'Web app', svc: 3, obj: 'engranajes', th: 'ink' },
      { q: 'Tu trabajo se ve, pero no como debería', p: 'Tenés proyectos para mostrar y necesitás un espacio propio donde el trabajo sea protagonista.', t: 'Portfolio', svc: 4, obj: 'camara', th: 'paper' }
    ];
    var Q = $('#hwQ'), P = $('#hwP'), G = $('#hqGo'), O = $('#hwObj'), C = $('#hwCount'), dots = $('#hwDots'), N = DATA.length, cur = -1;
    dots.innerHTML = DATA.map(function (d, i) { return '<button type="button" aria-label="Ver caso ' + (i + 1) + '" data-lab="elegir"></button>'; }).join('');
    var bs = $$('button', dots);
    function set(i) {
      if (i === cur) return; cur = i; var d = DATA[i];
      hq.setAttribute('data-theme', d.th);
      bs.forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
      C.textContent = pad2(i + 1) + '/' + pad2(N);
      // se vuelven a insertar para que la animación de entrada se repita
      [Q, O, P, G].forEach(function (el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
      Q.textContent = d.q; P.textContent = d.p; G.textContent = '↳ ' + d.t + ' →';
      O.innerHTML = '<img src="img/objetos/' + d.obj + '.webp" alt="">';
      G.setAttribute('data-svc', d.svc);
    }
    function goTo(i) { if (wide()) scrollTo({ top: pinTop(hq, (i + .5) / N), behavior: reduce ? 'auto' : 'smooth' }); else set(i); }
    bs.forEach(function (b, i) { b.addEventListener('click', function () { goTo(i); }); });
    Q.addEventListener('click', function () { goTo((cur + 1) % N); });
    Q.setAttribute('data-lab', 'siguiente');
    pinned.push({ el: hq, fn: function (p) { if (wide()) set(Math.min(N - 1, Math.floor(p * N * .999))); } });
    set(0);
  });

  /* ---------- 02) servicios ---------- */
  var hv = null, svcGoto = null;
  safe('services', function () {
    hv = $('#servicios'); if (!hv || typeof SERVICIOS === 'undefined') return;
    var S = SERVICIOS.filter(function (s) { return s.grupo === 'web' || !s.grupo; });
    var N = S.length, cur = -1;
    var tabs = $('#hvTabs'), lap = $('#hvLap'), ph = $('#hvPhone'), url = $('#hvUrl'), cnt = $('#hvCount');
    tabs.innerHTML = S.map(function (s, i) { return '<li><button type="button" data-i="' + i + '" data-lab="seleccionar"><span class="n mono">' + pad2(i + 1) + '</span><span class="t">' + s.nombre + '</span><span class="s mono">' + s.sub + '</span></button></li>'; }).join('');
    lap.innerHTML = S.map(function (s, i) { return '<img src="' + (s.imagen || '') + '" alt="' + s.nombre + ' (versión computadora)"' + '>'; }).join('');
    ph.innerHTML = S.map(function (s, i) { return '<img src="' + (s.imagenMobile || s.imagen || '') + '" alt="' + s.nombre + ' (versión celular)"' + '>'; }).join('');
    function set(i) {
      if (i === cur) return; cur = i;
      var s = S[i], card = $('#hvCard');
      $$('button', tabs).forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
      $$('img', lap).forEach(function (m, k) { m.classList.toggle('is-on', k === i); });
      $$('img', ph).forEach(function (m, k) { m.classList.toggle('is-on', k === i); });
      url.textContent = s.url || 'tumarca.com';
      cnt.textContent = pad2(i + 1) + '/' + pad2(N);
      card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
      var m0 = $('#hvMac'), c0 = $('#hvCel'); m0.classList.remove('is-shut'); if (m0.classList.contains('is-off')) $('#hvKey').click(); if (c0.classList.contains('is-locked')) $('#hvPower').click();
      card.innerHTML = '<span class="k mono">// ' + pad2(i + 1) + ' · ' + s.nombre.toLowerCase() + '</span><h3>' + s.nombre + '</h3><p class="sub mono">' + s.sub + '</p><p class="desc">' + s.desc + '</p>' +
        '<div class="hv__stats"><div><b>' + s.plazo + '</b><span class="mono">plazo</span></div><div><b>' + s.ajustes + '</b><span class="mono">ajustes</span></div></div>' +
        '<ul class="hv__inc">' + (s.incluye || []).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    }
    // los dos aparatos se pueden tocar: ampliar la captura, cerrar la notebook, bloquear el celular
    var mac = $('#hvMac'), cel = $('#hvCel'), key = $('#hvKey'), power = $('#hvPower');
    function shut(v) { mac.classList.toggle('is-shut', v); }
    function off(v) { mac.classList.toggle('is-off', v); key.setAttribute('data-lab', v ? 'prender' : 'apagar'); key.setAttribute('aria-label', v ? 'Prender la computadora' : 'Apagar la computadora'); }
    function lock(v) {
      cel.classList.toggle('is-locked', v); power.setAttribute('data-lab', v ? 'desbloquear' : 'bloquear');
      if (v) { var n = new Date(); $('#hvTime').textContent = n.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }); $('#hvDate').textContent = n.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }); }
    }
    key.addEventListener('click', function () { off(!mac.classList.contains('is-off')); });
    $('#hvPower').addEventListener('click', function () { lock(!cel.classList.contains('is-locked')); });
    $('#hvLock').addEventListener('click', function () { lock(false); });
    $('.hv__base', mac).addEventListener('click', function () { shut(!mac.classList.contains('is-shut')); });
    $('.hv__shut', mac).addEventListener('click', function () { shut(false); });
    lap.addEventListener('click', function () { var s = S[cur]; if (s && openLb) openLb(s.imagen, s.nombre + ' · en computadora'); });
    ph.addEventListener('click', function () { var s = S[cur]; if (s && openLb) openLb(s.imagenMobile || s.imagen, s.nombre + ' · en celular'); });
    addEventListener('keydown', function (e) { var lb = $('#lightbox'); if (e.key === 'Escape' && lb && !lb.hidden) lb.hidden = true; });

    svcGoto = function (i) { if (wide()) scrollTo({ top: pinTop(hv, (i + .5) / N), behavior: reduce ? 'auto' : 'smooth' }); else { set(i); hv.scrollIntoView({ behavior: 'smooth' }); } };
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var i = +b.getAttribute('data-i'); if (wide()) svcGoto(i); else set(i); });
    $('#hvPrev').addEventListener('click', function () { var i = clamp(cur - 1, 0, N - 1); if (wide()) svcGoto(i); else set(i); });
    $('#hvNext').addEventListener('click', function () { var i = clamp(cur + 1, 0, N - 1); if (wide()) svcGoto(i); else set(i); });
    pinned.push({ el: hv, fn: function (p) { if (wide()) set(Math.min(N - 1, Math.floor(p * N * .999))); } });
    set(0);
  });

  var openLb = null;
  /* ---------- 02a) identidad: láminas ---------- */
  safe('identidad', function () {
    var wrap = $('#hidBoards'); if (!wrap) return; var bs = $$('.hid__b', wrap), hint = $('.hid__hint', wrap);
    bs.forEach(function (b) { b.addEventListener('click', function () { if (b.classList.contains('is-front')) { openLb && openLb(b.getAttribute('data-src'), b.getAttribute('data-t')); return; } bs.forEach(function (x) { x.classList.toggle('is-front', x === b); }); if (hint) hint.style.opacity = 0; }); });
  });

  /* ---------- 02b) incluido: lector tipo terminal ---------- */
  safe('incluye', function () {
    var items = $$('#hiGrid li'), out = $('#hiReadTxt'), tm, last = '';
    if (!items.length) return;
    function say(t) {
      if (t === last) return; last = t; clearTimeout(tm);
      if (reduce) { out.textContent = t; return; }
      var i = 0; out.textContent = '';
      (function step() { i += 3; out.textContent = t.slice(0, i); if (i < t.length) tm = setTimeout(step, 14); })();
    }
    items.forEach(function (li) {
      var on = function () { items.forEach(function (x) { x.classList.remove('is-on'); }); li.classList.add('is-on'); say(li.getAttribute('data-tip')); };
      li.addEventListener('mouseenter', on); li.addEventListener('focus', on); li.addEventListener('click', on);
    });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !last) { say(items[0].getAttribute('data-tip')); items[0].classList.add('is-on'); } }); }, { threshold: .4 });
    io.observe($('#hiGrid'));
    openLb = function (src, t) { var lb2 = $('#lightbox'); if (!lb2) return; $('#lightboxImg').src = src; $('#lightboxTitle').textContent = t || ''; lb2.hidden = false; };
    var lbx = $('#lightboxClose'); if (lbx) lbx.addEventListener('click', function () { $('#lightbox').hidden = true; });
    var lb = $('#lightbox'); if (lb) lb.addEventListener('click', function (e) { if (e.target === lb) lb.hidden = true; });
    $$('#lightboxPrev, #lightboxNext').forEach(function (b) { b.hidden = true; });
  });

  /* ---------- 03) proceso: Tabi camina el proyecto de punta a punta ---------- */
  safe('process', function () {
    var hp = $('#proceso'); if (!hp) return;
    var road = $('#hpRoad'), tabi = $('#hpTabi'), fill = $('#hpFill'), steps = $$('.hp__step', hp), frames = ['caminar-1', 'caminar-2', 'caminar-3', 'caminar-2'], fi = 0, lastX = -999, done = false;
    pinned.push({ el: hp, fn: function (p) {
      if (!wide()) { steps.forEach(function (s) { s.classList.add('is-on'); }); return; }
      var W = road.clientWidth, q = clamp((p - .05) / .88);
      var x = (.125 + q * .75) * W;
      tabi.style.left = x + 'px'; fill.style.width = (x / W * 100) + '%';
      steps.forEach(function (s, i) { s.classList.toggle('is-on', x >= (i + .5) / 4 * W - W * .03); });
      if (Math.abs(x - lastX) > 26) { lastX = x; fi = (fi + 1) % frames.length; if (!done) tabi.src = 'img/tabi/' + frames[fi] + '.webp'; }
      var end = q >= .995; if (end !== done) { done = end; road.classList.toggle('is-done', end); tabi.src = 'img/tabi/' + (end ? 'festejar' : frames[fi]) + '.webp'; }
    } });
  });

  /* ---------- Tabi: agarralo, tiralo y baja en paracaídas ---------- */
  safe('tabi-vuelo', function () {
    var hero = $('.hh'), cv = $('#ameba'), seat = $('.term__tabi', hero);
    if (!hero || !seat || reduce) return;
    var POSES = ['sorpresa', 'saltar', 'parado', 'golpeado', 'rascarse', 'sentado-borde'];
    POSES.forEach(function (n) { var i = new Image(); i.src = 'img/tabi/' + n + '.webp'; });

    // el "otro" Tabi: el que vuela. Mientras vuela, el sentado se esconde.
    var fly = D.createElement('div'); fly.className = 'tfly'; fly.setAttribute('aria-hidden', 'true');
    fly.innerHTML =
      '<svg class="tfly__chute" viewBox="0 0 200 150" aria-hidden="true"><g stroke="#000" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">' +
      '<path fill="none" d="M8 70 L53 150 M45 70 L53 150 M82 70 L53 150 M118 70 L148 150 M155 70 L148 150 M192 70 L148 150"/>' +
      '<path fill="#84E600" d="M8 70 C8 28 48 4 100 4 C152 4 192 28 192 70 Q173.5 56 155 70 Q136.5 56 118 70 Q100 56 82 70 Q63.5 56 45 70 Q26.5 56 8 70 Z"/>' +
      '<path fill="#000" d="M100 4 Q88 30 82 70 Q100 56 118 70 Q112 30 100 4 Z"/>' +
      '<path fill="none" d="M100 4 Q70 30 45 70 M100 4 Q130 30 155 70"/></g></svg>' +
      '<img alt="" draggable="false"><span class="tfly__bub mono"></span>';
    hero.appendChild(fly);
    var img = $('img', fly), bub = $('.tfly__bub', fly);

    var W = 0, H = 0, floorY = 0, topY = 70, tw = 0, th = 0;
    var st = 'seat', x = 0, y = 0, vx = 0, vy = 0, ang = 0, tm = 0, tf = 0, last = 0, raf = 0;
    var ptr = { x: 0, y: 0, hist: [] }, off = { x: 0, y: 0 }, down = null, timers = [], bubT = 0, chuteOn = false, rt = null, visible = true;
    var G = 1700, AIR = .12, REST = .5, FALL = 150;

    function local(e) { var b = hero.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
    function seatPos() { var r = seat.getBoundingClientRect(), b = hero.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; }
    function measure() { var b = hero.getBoundingClientRect(); W = b.width; H = angosto() ? Math.min(b.height, innerHeight) : b.height; floorY = H - Math.max(14, H * .035); }
    function pose(n) { img.src = 'img/tabi/' + n + '.webp'; }
    function after(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function clearT() { timers.forEach(clearTimeout); timers = []; }
    function say(t, ms) { bub.textContent = t; bub.classList.add('is-on'); clearTimeout(bubT); bubT = setTimeout(function () { bub.classList.remove('is-on'); }, ms || 1500); }
    function chute(on) { chuteOn = on; fly.classList.toggle('has-chute', on); fly.classList.remove('is-down'); }
    function refresh() { if (cv && cv.__refresh) cv.__refresh(); }
    function draw() {
      fly.style.transformOrigin = chuteOn ? '50% -80%' : '50% 35%';
      fly.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ang.toFixed(2) + 'deg)';
    }
    function wake() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    function pickUp(e) {
      measure(); var s = seatPos(); tw = s.w; th = s.h; x = s.x; y = s.y; vx = vy = 0; ang = 0;
      fly.style.width = tw + 'px'; fly.style.height = th + 'px'; fly.style.display = 'block'; pose('sorpresa'); chute(false);
      seat.classList.add('is-away'); refresh();
      var p = local(e); off.x = p.x - x; off.y = p.y - y; st = 'held'; fly.classList.add('is-held'); tm = 0; draw(); wake();
      if (cv) cv.style.pointerEvents = 'none';
    }
    function release() {
      fly.classList.remove('is-held');
      var h = ptr.hist, n = performance.now(); vx = 0; vy = 0;
      if (h.length > 1 && n - h[h.length - 1][0] < 120) {
        var f = h[0], l = h[h.length - 1], dt = Math.max(.016, (l[0] - f[0]) / 1000);
        vx = Math.max(-3000, Math.min(3000, (l[1] - f[1]) / dt)); vy = Math.max(-3000, Math.min(3000, (l[2] - f[2]) / dt));
      }
      st = 'fly'; tf = 0; say(Math.hypot(vx, vy) > 1500 ? '¡¡Aaaah!!' : '¡Ey, bajame!', 1300); wake();
    }

    seat.addEventListener('pointerdown', function (e) {
      if (e.button || st !== 'seat') return;
      var p = local(e); down = { x: e.clientX, y: e.clientY, p: p, t: performance.now() };
      ptr.x = p.x; ptr.y = p.y; ptr.hist = [[performance.now(), p.x, p.y]];
    });
    D.addEventListener('pointermove', function (e) {
      if (!down && st !== 'held') return;
      var p = local(e); ptr.x = p.x; ptr.y = p.y; var n = performance.now(); ptr.hist.push([n, p.x, p.y]); while (ptr.hist.length && n - ptr.hist[0][0] > 90) ptr.hist.shift();
      // recién cuando lo arrastrás un poco se "levanta" (un clic solo sigue haciendo que hable)
      if (down && st === 'seat' && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { var d = down; down = null; pickUp(e); off.x = d.p.x - x; off.y = d.p.y - y; }
    }, { passive: true });
    function up() { down = null; if (st === 'held') release(); }
    D.addEventListener('pointerup', up); D.addEventListener('pointercancel', up);

    function land(hard) {
      st = 'landed'; y = floorY - th; vx = vy = 0; ang = 0;
      fly.classList.add('is-down'); chuteOn = false; fly.classList.remove('has-chute');
      pose(hard ? 'golpeado' : 'parado'); say(hard ? '¡Auch!' : '¡Aterrizaje perfecto!', 1200);
      after(hard ? 1300 : 1000, function () {
        pose('rascarse'); say('Mmm... ¿cómo subo?', 1100);
        after(1000, function () {
          measure(); var s = seatPos(); rt = { x0: x, y0: y, t0: tm, dur: 2.2 + Math.max(0, (y - s.y)) / 650 };
          chute(true); pose('saltar'); say('¡Allá voy!', 1300); st = 'return'; wake();
        });
      });
    }
    function arrive() {
      st = 'seat'; clearT(); chute(false); fly.style.display = 'none'; bub.classList.remove('is-on');
      seat.classList.remove('is-away'); seat.src = 'img/tabi/sentado-borde.webp'; refresh();
      seat.classList.remove('is-back'); void seat.offsetWidth; seat.classList.add('is-back');
    }
    function reset() { if (st === 'seat') return; clearT(); down = null; arrive(); }

    function update(dt) {
      tm += dt;
      if (st === 'held') {
        var tx = ptr.x - off.x, ty = ptr.y - off.y;
        vx = Math.max(-3800, Math.min(3800, (tx - x) * 22)); vy = Math.max(-3800, Math.min(3800, (ty - y) * 22));
        x += vx * dt; y += vy * dt; ang += (Math.max(-22, Math.min(22, vx * .012)) - ang) * Math.min(1, dt * 10);
        x = Math.max(0, Math.min(W - tw, x)); y = Math.max(topY, Math.min(floorY - th, y));
      } else if (st === 'fly' || st === 'chute') {
        tf += dt;
        if (st === 'fly') {
          vy += G * dt; var d = Math.pow(1 - AIR, dt); vx *= d; vy *= d;
          ang += (Math.max(-25, Math.min(25, vx * .01)) - ang) * Math.min(1, dt * 6);
          // si todavía queda altura, se abre el paracaídas
          if (tf > .3 && vy > 120 && floorY - (y + th) > 130) { st = 'chute'; chute(true); pose('saltar'); say('¡Paracaídas!', 1100); tm = 0; }
        } else {
          vy += (FALL - vy) * Math.min(1, dt * 3.2);
          vx += (Math.sin(tm * 1.9) * 55 - vx) * Math.min(1, dt * 2);
          ang = Math.sin(tm * 1.9 - .6) * 9;
        }
        x += vx * dt; y += vy * dt;
        if (x < 0) { x = 0; if (vx < 0) vx *= -REST; } if (x > W - tw) { x = W - tw; if (vx > 0) vx *= -REST; }
        if (y < topY) { y = topY; if (vy < 0) vy *= -REST; }
        if (y + th >= floorY) land(st === 'fly' && vy > 650);
      } else if (st === 'return') {
        var s = seatPos(), u = Math.min(1, (tm - rt.t0) / rt.dur), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        x = rt.x0 + (s.x - rt.x0) * e + Math.sin(u * Math.PI * 3) * 34 * (1 - e);
        y = rt.y0 + (s.y - rt.y0) * e; ang = Math.sin(tm * 2.1) * 8 * (1 - u);
        if (u >= 1) arrive();
      }
    }
    function frame(ts) {
      raf = 0; var dt = Math.min(.033, (ts - last) / 1000 || .016); last = ts;
      update(dt); if (st !== 'seat') { draw(); raf = requestAnimationFrame(frame); }
    }

    // si te vas del hero con Tabi de paseo, vuelve a su lugar
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (es[0].intersectionRatio < .05) reset(); else if (st !== 'seat') wake();
    }, { threshold: [0, .05] }).observe(hero);
    var anchoAntes = innerWidth; // en el celu la barra del navegador cambia el alto al scrollear: eso no lo reinicia
    addEventListener('resize', function () { measure(); if (innerWidth !== anchoAntes && st !== 'seat') reset(); anchoAntes = innerWidth; });
    measure();
  });

  /* ---------- Tabi contesta cuando lo clickeás ---------- */
  safe('tabi-habla', function () {
    var SAY = [
      { sel: '.term__tabi', t: ['¡Hola! Escribile algo a la terminal.', 'Probá escribir "deploy".', 'Acá arriba se está cómodo.', 'Ojo con las pelotitas, que duelen.'] },
      { sel: '.hw__tabi', t: ['¿No te viste? Igual lo resolvemos.', 'Cada proyecto es distinto, contame el tuyo.', 'Este cartel pesa, eh.'] },
      { sel: '.hp__tabi', t: ['Vamos paso a paso.', 'Scrolleá, que sigo caminando.', 'Sin apuro, pero sin colgarnos.'] },
      { sel: '.hg__tabi', t: ['El ticket manda.', 'Arrastrá las piezas a la ventana.', '¡Vos podés!'] },
      { sel: '.hc__tabi', t: ['¡Escribinos! No mordemos.', 'Contanos tu idea, aunque esté a medias.', 'Te leemos.'] }
    ];
    var ALL = ['¡Hola! Soy Tabi.', '¡Cosquillas no!', 'Nunca cierro una pestaña.', '¿Deployamos algo?'];
    var bub = null, tm, last = '';
    $$('img[src*="img/tabi/"]').forEach(function (im) {
      if (im.id === 'hbTabi' || im.closest('a, button, [class*="chat"]')) return;
      im.classList.add('is-tabi'); im.setAttribute('data-lab', 'saludar');
    });
    function hide() { if (bub) { bub.remove(); bub = null; } }
    D.addEventListener('click', function (e) {
      var im = e.target.closest && e.target.closest('img.is-tabi'); if (!im) return;
      var pool = ALL;
      SAY.forEach(function (s) { if (im.matches(s.sel)) pool = s.t.concat(ALL.slice(1, 3)); });
      var t; do { t = pool[Math.floor(Math.random() * pool.length)]; } while (t === last); last = t;
      hide(); clearTimeout(tm);
      bub = D.createElement('div'); bub.className = 'tsay'; bub.setAttribute('role', 'status'); bub.textContent = t; D.body.appendChild(bub);
      var r = im.getBoundingClientRect(), w = bub.offsetWidth, x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
      bub.style.left = x + 'px'; bub.style.top = Math.max(12, r.top - bub.offsetHeight - 8) + 'px';
      bub.style.setProperty('--tx', (r.left + r.width / 2 - x) + 'px');
      if (im.animate && !reduce) im.animate([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 0' }], { duration: 550, easing: 'ease-out' });
      tm = setTimeout(hide, 2600);
    });
    addEventListener('scroll', hide, { passive: true });
  });

  /* ---------- 04a) juego: armá la web del cliente ---------- */
  safe('game', function () {
    var sec = $('#juego'); if (!sec) return;
    var slip = $('#gSlip'), tray = $('#gTray'), page = $('#gPage'), win = $('#gWin'), say = $('#gBub'), tabi = $('#gTabi'), dep = $('#gDeploy'), on = $('#gOn'), url = $('#gUrl'), emp = $('#gEmpty');
    // todas las piezas, en el orden en que se apilan en la página
    var MODS = [
      { k: 'menu', n: 'Logo y menú' }, { k: 'portada', n: 'Portada' }, { k: 'galeria', n: 'Galería de fotos' }, { k: 'catalogo', n: 'Catálogo de productos' },
      { k: 'turnos', n: 'Turnos online' }, { k: 'testi', n: 'Testimonios' }, { k: 'mapa', n: 'Mapa y horarios' }, { k: 'form', n: 'Formulario de contacto' },
      { k: 'carrito', n: 'Carrito de compras' }, { k: 'wsp', n: 'Botón de WhatsApp' },
      { k: 'seo', n: 'SEO y velocidad' }, { k: 'panel', n: 'Panel de edición' }
    ];
    var INC = { seo: 1, panel: 1 };
    var ORDERS = [
      { who: 'Hojas & Flores', what: 'florería', url: 'hojasyflores.com.ar', need: ['menu', 'catalogo', 'carrito', 'wsp'], time: 'una tienda online lleva entre 4 y 6 semanas' },
      { who: 'Dra. Vega', what: 'consultorio', url: 'dravega.com.ar', need: ['portada', 'turnos', 'mapa', 'form'], time: 'un sitio institucional lleva entre 3 y 4 semanas' },
      { who: 'Martina D.', what: 'fotógrafa', url: 'martinaduarte.com.ar', need: ['portada', 'galeria', 'testi', 'form'], time: 'un portfolio lleva entre 2 y 3 semanas' },
      { who: 'Don Tito', what: 'parrilla de barrio', url: 'dontito.com.ar', need: ['menu', 'galeria', 'mapa', 'wsp'], time: 'un sitio institucional lleva entre 3 y 4 semanas' },
      { who: 'Estudio Roca', what: 'arquitectura', url: 'estudioroca.com.ar', need: ['menu', 'portada', 'galeria', 'form'], time: 'un portfolio lleva entre 2 y 3 semanas' },
      { who: 'Lola Ropa', what: 'indumentaria', url: 'lolaropa.com.ar', need: ['portada', 'catalogo', 'carrito', 'testi', 'wsp'], time: 'una tienda online lleva entre 4 y 6 semanas' },
      { who: 'Gym Fuerte', what: 'gimnasio', url: 'gymfuerte.com.ar', need: ['portada', 'turnos', 'mapa', 'wsp'], time: 'una web app lleva desde 6 semanas' },
      { who: 'Bloom', what: 'lanza un producto', url: 'bloom.com.ar', need: ['portada', 'testi', 'form', 'wsp'], time: 'una landing puede estar lista en unas 2 semanas' },
      { who: 'Vivero Nativa', what: 'vivero', url: 'viveronativa.com.ar', need: ['menu', 'catalogo', 'mapa', 'form'], time: 'un sitio institucional lleva entre 3 y 4 semanas' },
      { who: 'Moni Peluquería', what: 'peluquería', url: 'monipelo.com.ar', need: ['menu', 'turnos', 'galeria', 'wsp'], time: 'una web app lleva desde 6 semanas' },
      { who: 'Sol & Asociados', what: 'estudio contable', url: 'solasociados.com.ar', need: ['menu', 'portada', 'mapa', 'form'], time: 'un sitio institucional lleva entre 3 y 4 semanas' },
      { who: 'La Miga', what: 'panadería', url: 'lamiga.com.ar', need: ['menu', 'catalogo', 'carrito', 'mapa', 'wsp'], time: 'una tienda online lleva entre 4 y 6 semanas' }
    ];
    var WRONG = ['Eso el cliente no lo pidió. Cada pieza de más es plata de más.', 'Mmm, esa no va en este pedido.', 'No lo pidieron. Leé el ticket de la izquierda.', 'Buena idea, pero otra vez será: hoy se arma solo lo del ticket.'];
    var DUP = ['Esa ya la pusiste.', 'Ya está en la página, ¡no la dupliques!'];
    var INCMSG = 'Eso ya viene incluido en todos los proyectos: no hace falta pedirlo.';
    var oi = -1, order = null, got = {}, done = false, online = false, tt;
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    var byK = function (k) { return MODS.filter(function (m) { return m.k === k; })[0]; };
    var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    function tabiPose(n, ms) { tabi.src = 'img/tabi/' + n + '.webp'; clearTimeout(tt); if (ms) tt = setTimeout(function () { tabi.src = 'img/tabi/' + (done && !online ? 'saludar' : online ? 'festejar' : 'parado') + '.webp'; }, ms); }
    function talk(t, after) { say.textContent = ''; say.classList.add('is-on'); var i = 0; (function s() { i += 2; say.textContent = t.slice(0, i); if (i < t.length) setTimeout(s, 14); else if (after) after(); })(); }

    function block(k) {
      var m = byK(k), d = D.createElement('div'); d.className = 'pb pb--' + k; d.setAttribute('data-k', k);
      var inner = {
        menu: '<i class="lg"></i><span></span><span></span><span></span>', portada: '<b></b><span></span><span class="s"></span><em></em>', galeria: '<i></i><i></i><i></i>',
        catalogo: '<i></i><i></i><i></i><i></i>', turnos: '<i></i><i></i><i></i><i></i><i></i><i></i><i class="on"></i><i></i>', testi: '<span></span><span class="s"></span>',
        mapa: '<i class="pin"></i>', form: '<span></span><span></span><em></em>', carrito: '<span class="n">2</span>', wsp: '<span class="w">●</span>'
      }[k] || '';
      d.innerHTML = inner + '<small class="mono">' + m.n.toLowerCase() + '</small>';
      return d;
    }
    function newRound() {
      if (oi < 0) ORDERS = [ORDERS[0]].concat(shuffle(ORDERS.slice(1)));
      oi = (oi + 1) % ORDERS.length; order = ORDERS[oi]; got = {}; done = false; online = false; clearTimeout(tt);
      page.querySelectorAll('.pb, .gm__view').forEach(function (b) { b.remove(); }); sec.classList.remove('is-done'); emp.style.display = '';
      on.textContent = '● sin publicar'; on.classList.remove('is-on'); url.textContent = 'tumarca.com.ar'; dep.disabled = true; win.classList.remove('is-live'); sec.classList.remove('is-won');
      var n = pad(14 + oi);
      slip.innerHTML = '<span class=\"hg__sh mono\">pedido n° ' + n + '</span><h3>' + order.who + '</h3><p class=\"mono\">' + order.what + '</p><ul>' + order.need.map(function (k) { return '<li data-k=\"' + k + '\"><i></i>' + byK(k).n + '</li>'; }).join('') + '</ul><p class=\"hg__sf mono\">0 de ' + order.need.length + ' listas</p>';
      var others = shuffle(MODS.filter(function (m) { return order.need.indexOf(m.k) < 0; })).slice(0, 5);
      // siempre al menos una de las que "ya vienen incluidas" para que aparezca la gracia
      if (!others.some(function (m) { return INC[m.k]; })) others[0] = byK(pick(['seo', 'panel']));
      var all = shuffle(order.need.map(byK).concat(others));
      tray.innerHTML = all.map(function (m) { return '<button type=\"button\" class=\"gp\" data-k=\"' + m.k + '\" data-lab=\"agarrar\"><i class=\"gp__i gp__i--' + m.k + '\"></i><span class=\"mono\">' + m.n + '</span></button>'; }).join('');
      tabiPose('parado'); talk('Pedido de ' + order.who + ' (' + order.what + '). Armale lo que pide el ticket.');
    }
    function place(k) {
      if (online) return;
      if (got[k]) { tabiPose('sorpresa', 1400); return talk(pick(DUP)); }
      if (order.need.indexOf(k) < 0) { var p = tray.querySelector('[data-k=\"' + k + '\"]'); if (p) { p.classList.remove('is-no'); void p.offsetWidth; p.classList.add('is-no'); } tabiPose('sorpresa', 1600); return talk(INC[k] ? INCMSG : pick(WRONG)); }
      got[k] = 1; emp.style.display = 'none';
      var b = block(k), idx = MODS.map(function (m) { return m.k; }).indexOf(k), ref = null;
      page.querySelectorAll('.pb').forEach(function (x) { if (!ref && MODS.map(function (m) { return m.k; }).indexOf(x.getAttribute('data-k')) > idx) ref = x; });
      page.insertBefore(b, ref); requestAnimationFrame(function () { b.classList.add('is-in'); });
      var pc = tray.querySelector('[data-k=\"' + k + '\"]'); if (pc) pc.classList.add('is-used');
      var li = slip.querySelector('li[data-k=\"' + k + '\"]'); if (li) li.classList.add('is-ok');
      var c = Object.keys(got).length; slip.querySelector('.hg__sf').textContent = c + ' de ' + order.need.length + ' listas';
      if (c === order.need.length) { done = true; dep.disabled = false; tabiPose('saludar'); talk('¡Está todo lo que pidió! Apretá publicar.'); }
      else { tabiPose('parado'); talk(pick(['Bien ahí.', 'Esa va.', 'Eso es justo lo que pedía.', 'Perfecto, la siguiente.'])); }
    }
    function publish() {
      if (!done || online) return; online = true; dep.disabled = true; win.classList.add('is-live'); sec.classList.add('is-won');
      url.textContent = order.url; on.textContent = '● online'; on.classList.add('is-on'); tabiPose('festejar');
      setTimeout(showSite, reduce ? 0 : 1100);
      for (var i = 0; i < 34; i++) { var s = D.createElement('i'); s.className = 'spark' + (i % 3 ? '' : ' s2'); var r = win.getBoundingClientRect(), a = sec.getBoundingClientRect(); s.style.cssText = 'position:fixed;left:' + (r.left + r.width * (.1 + Math.random() * .8)) + 'px;top:' + (r.top + r.height * (.15 + Math.random() * .7)) + 'px;z-index:60'; D.body.appendChild(s); var ang = Math.random() * 6.28, dist = 90 + Math.random() * 220; if (s.animate) s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(ang) * dist + 'px,' + (Math.sin(ang) * dist - 40) + 'px) scale(.2) rotate(200deg)', opacity: 0 }], { duration: 1000 + Math.random() * 700, easing: 'cubic-bezier(.2,.8,.2,1)' }); setTimeout(function (n) { return function () { n.remove(); }; }(s), 1800); }
      talk('¡' + order.who + ' ya está online! En la vida real, ' + order.time + '. ¿Armamos el tuyo?', function () { var cta = D.createElement('a'); cta.className = 'hg__cta mono'; cta.href = '/contacto'; cta.setAttribute('data-lab', 'hablemos'); cta.textContent = '↳ armemos el tuyo →'; say.appendChild(D.createElement('br')); say.appendChild(cta); });
    }
    function showSite() { if (online && window.verPagina) { window.verPagina(order, page); sec.classList.add('is-done'); } }
    dep.addEventListener('click', publish);
    $('#gAgain').addEventListener('click', newRound);

    /* arrastrar (mouse y dedo); un toque también la coloca */
    var drag = null;
    tray.addEventListener('pointerdown', function (e) {
      var p = e.target.closest('.gp'); if (!p || p.classList.contains('is-used') || online) return;
      e.preventDefault(); var g = p.cloneNode(true); g.classList.add('gp--ghost'); D.body.appendChild(g);
      drag = { p: p, g: g, x: e.clientX, y: e.clientY, moved: false }; move(e);
    });
    function over(e) { var r = win.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; }
    function move(e) {
      if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
      drag.g.style.transform = 'translate3d(' + (e.clientX - 60) + 'px,' + (e.clientY - 22) + 'px,0) rotate(' + Math.max(-12, Math.min(12, (e.clientX - drag.x) * .05)) + 'deg)';
      win.classList.toggle('is-over', over(e));
    }
    D.addEventListener('pointermove', move);
    function up(e) { if (!drag) return; var d = drag; drag = null; d.g.remove(); win.classList.remove('is-over'); if (!d.moved || over(e)) place(d.p.getAttribute('data-k')); }
    D.addEventListener('pointerup', up); D.addEventListener('pointercancel', function () { if (drag) { drag.g.remove(); drag = null; win.classList.remove('is-over'); } });
    newRound();
  });

  /* ---------- 04) post-deploy: cuatro mini-demos ---------- */
  safe('post', function () {
    var bars = $('#hdBars'), vis = $('#hdVis'), a = $('#hdA'); if (!a) return;
    bars.innerHTML = Array(12).join('<i></i>') + '<i></i>';
    var bi = $$('i', bars), btm;
    function jitter(first) { bi.forEach(function (b, i) { b.style.height = (first ? 14 + i * 6 + Math.random() * 12 : 20 + Math.random() * 74) + '%'; }); }
    function count(to) { var t0 = performance.now(); (function s(t) { var k = clamp((t - t0) / 1400); vis.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('es-AR'); if (k < 1) requestAnimationFrame(s); })(t0); }
    var shownA = false, shownC = false;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
      if (!e.isIntersecting) return;
      if (e.target === a && !shownA) { shownA = true; jitter(true); count(1248); clearInterval(btm); btm = setInterval(function () { jitter(false); }, 2600); }
      if (e.target.id === 'hdC' && !shownC) { shownC = true; chat(); }
    }); }, { threshold: .55 });
    io.observe(a); io.observe($('#hdC'));
    function typeInto(el, t, cb) { var i = 0; el.textContent = ''; (function s() { i++; el.textContent = t.slice(0, i); if (i < t.length) setTimeout(s, reduce ? 0 : 26); else cb && cb(); })(); }
    function chat() { typeInto($('#hdM1'), '¿Podemos cambiar la foto de portada?', function () { setTimeout(function () { typeInto($('#hdM2'), 'Listo, ya está publicado ✓', null); }, 600); }); }
    var pvH = $('#pvH'), pvBtn = $('#pvBtn'), pvOk = $('#pvOk'), pvI = 0, pvT, pvO;
    var PV = ['Promo de invierno', 'Reservá tu mesa', 'Ya llegó la temporada', 'Nueva colección'];
    pvBtn.addEventListener('click', function () {
      pvI = (pvI + 1) % PV.length; var t = PV[pvI], i = 0; clearTimeout(pvT); clearTimeout(pvO); pvOk.classList.remove('is-on'); pvH.textContent = '';
      (function s() { i++; pvH.textContent = t.slice(0, i); if (i < t.length) pvT = setTimeout(s, reduce ? 0 : 38); else { pvOk.classList.add('is-on'); pvO = setTimeout(function () { pvOk.classList.remove('is-on'); }, 1800); } })();
    });
    var stack = $('#hdStack'), add = $('#hdAdd');
    add.addEventListener('click', function () {
      var n = stack.children.length;
      if (n >= 5) { while (stack.children.length > 2) stack.removeChild(stack.lastChild); add.textContent = '+ sumar sección'; return; }
      stack.appendChild(D.createElement('i')); add.textContent = n + 1 >= 5 ? '↺ empezar de nuevo' : '+ sumar sección';
    });
  });

  /* ---------- nosotros: las cuatro ideas entran de a una ---------- */
  safe('piensa', function () {
    var sec = $('.np2'); if (!sec) return;
    var li = $$('.np2__list li', sec);
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !wide()) e.target.classList.add('is-in'); }); }, { threshold: .4 });
    li.forEach(function (x) { io.observe(x); });
    function update() {
      if (!wide()) return;
      var p = prog(sec), near = sec.getBoundingClientRect().top < innerHeight * .35;
      li.forEach(function (x, i) { x.classList.toggle('is-in', near && p >= i * .24 - .001); });
    }
    pinned.push({ el: sec, fn: update }); addEventListener('resize', update); update();
  });

  /* ---------- 05) proyectos ---------- */
  safe('projects', function () {
    var hr = $('#proyectos'); if (!hr || typeof PROYECTOS === 'undefined') return;
    var track = $('#hrTrack'), view = $('.hr__view', hr), filters = $('#hrFilters'), cnt = $('#hrCount'), fill = $('#hrFill');
    var P = PROYECTOS.slice().sort(function (a, b) { return (b.cliente ? 1 : 0) - (a.cliente ? 1 : 0); });
    var base = function (p) { return (p.imagen || '').split('/').pop().replace(/\.\w+$/, ''); };
    var html = '', shownDemo = false;
    P.forEach(function (p, i) {
      if (!p.cliente && !shownDemo) { shownDemo = true; html += '<div class="pg mono"><span><b>//</b> sitios de ejemplo hechos por Deploy</span><span>→</span></div>'; }
      html += '<a href="proyecto.html?p=' + base(p) + '" class="pc" data-i="' + i + '" data-cat="' + p.categoria + '" data-lab="ver proyecto"><img src="' + p.imagen + '" alt="' + p.nombre + '" loading="lazy" width="800" height="550"><video muted loop playsinline preload="none" data-src="img/proyectos/video/' + base(p) + '.mp4"></video><span class="pc__no mono">' + pad2(i + 1) + '</span>' + (p.cliente ? '<span class="pc__cli mono">cliente</span>' : '') + '<span class="pc__meta"><span class="pc__n">' + p.nombre + '</span><span class="pc__c mono">' + p.categoria + ' · ' + p.anio + '</span></span></a>';
    });
    track.innerHTML = html;
    var cards = $$('.pc', track), groupEl = $('.pg', track), cats = [];
    P.forEach(function (p) { if (cats.indexOf(p.categoria) < 0) cats.push(p.categoria); });
    var fcur = 'todos';
    filters.innerHTML = ['todos'].concat(cats).map(function (c) { var n = c === 'todos' ? P.length : P.filter(function (p) { return p.categoria === c; }).length; return '<button type="button" data-c="' + c + '" class="' + (c === 'todos' ? 'is-on' : '') + '" data-lab="filtrar">' + c.toLowerCase() + ' ' + n + '</button>'; }).join('');
    function visible() { return cards.filter(function (c) { return !c.classList.contains('is-off'); }); }
    filters.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; fcur = b.getAttribute('data-c');
      $$('button', filters).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      cards.forEach(function (c) { c.classList.toggle('is-off', fcur !== 'todos' && c.getAttribute('data-cat') !== fcur); });
      if (groupEl) groupEl.style.display = fcur === 'todos' ? '' : 'none';
      update(); if (wide()) scrollTo({ top: pinTop(hr, 0) + 2 });
    });
    var playing = null;
    function play(c) {
      if (playing === c) return;
      if (playing) { var pv = $('video', playing); pv.pause(); playing.classList.remove('is-play'); }
      playing = c; if (!c) return;
      var v = $('video', c); if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
      var pr = v.play(); if (pr && pr.then) pr.then(function () { c.classList.add('is-play'); }).catch(function () {});
    }
    function update() {
      var vs = visible(), tw = track.scrollWidth, vw = view.clientWidth;
      if (!wide()) { cnt.textContent = '01/' + pad2(vs.length); return; }
      var p = prog(hr), max = Math.max(0, tw - vw);
      track.style.transform = 'translate3d(' + (-p * max).toFixed(1) + 'px,0,0)';
      fill.style.width = (p * 100) + '%';
      var mid = vw / 2 + p * max, best = 0, bd = 1e9;
      vs.forEach(function (c, i) { var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
      cnt.textContent = pad2(best + 1) + '/' + pad2(vs.length);
      if (fine || angosto()) play(vs[best]);
    }
    pinned.push({ el: hr, fn: update });
    addEventListener('resize', update);
    cards.forEach(function (c) {
      c.addEventListener('mouseenter', function () { if (fine) play(c); });
    });

    update();
  });

  /* ---------- scroll: un solo lazo para todo lo fijo ---------- */
  var ticking = false;
  function frame() {
    ticking = false;
    pinned.forEach(function (x) {
      var r = x.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) return;
      safe('pin', function () { x.fn(prog(x.el)); });
    });
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame); addEventListener('load', frame); frame();

  /* ---------- aparición de títulos + anclas ---------- */
  safe('reveal', function () {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('is-in'); }); }, { threshold: .02 });
    $$('main > section').forEach(function (s) { io.observe(s); });
    D.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      var h = a.getAttribute('href'); if (h.length < 2) return;
      var t = $(h); if (!t) return;
      e.preventDefault();
      var m = $('#mobileMenu'); if (m && m.classList.contains('is-open')) { var bg = $('#burger'); bg && bg.click(); }
      var si = a.getAttribute('data-svc');
      if (h === '#servicios' && si !== null && +si >= 0 && svcGoto) { svcGoto(+si); return; }
      var top = t.classList.contains('hs--pin') ? pinTop(t, 0) + 2 : scrollY + t.getBoundingClientRect().top;
      scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    });
    var yr = $('#year'); if (yr) yr.textContent = new Date(Date.now() + 14 * 864e5).getFullYear();
    var ag = $('#agYear'); if (ag) ag.textContent = new Date(Date.now() + 14 * 864e5).getFullYear(); /* desde 2 semanas antes ya muestra el año que viene */
  });
})();

/* celular: el botón del chat se esconde mientras la portada o el juego están en pantalla */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var vistas = new Set();
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { vistas[e.intersectionRatio >= .5 ? 'add' : 'delete'](e.target); });
    document.documentElement.classList.toggle('fab-fuera', vistas.size > 0);
  }, { threshold: [0, .5] });
  ['inicio', 'juego'].forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
})();
