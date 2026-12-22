/* la página terminada del juego: se arma con las piezas del pedido, con la marca de cada cliente */
(function () {
  var D = document;
  var SERIF = "Georgia, 'Times New Roman', serif", SANS = "Geist, system-ui, sans-serif", MONO = "'Geist Mono', monospace";

  /* bg = fondo, ink = texto, ac = acento, on = texto sobre el acento */
  var W = {
    'Hojas & Flores': { img: 'flores', bg: '#FBF6EF', ink: '#24392B', ac: '#C2556B', on: '#fff', f: SERIF, h: 'Flores que llegan el mismo día', p: 'Ramos armados a mano, con lo que hay de estación.', cta: 'Ver ramos', cat: 'Ramos de la semana', items: ['Ramo de estación', 'Flores del día', 'Armado a pedido', 'Flores secas'] },
    'Dra. Vega': { img: 'vega', bg: '#F5F9FA', ink: '#12343B', ac: '#1F7A8C', on: '#fff', f: SANS, h: 'Tu salud, con tiempo y escucha', p: 'Clínica médica. Atención personalizada, sin apuro.', cta: 'Sacar turno', turnos: 'Elegí tu turno' },
    'Martina D.': { img: 'martina', bg: '#111110', ink: '#F4F1EA', ac: '#D9B46A', on: '#111110', f: SERIF, h: 'Fotos que se sienten', p: 'Retratos, bodas y editorial en Buenos Aires.', cta: 'Ver trabajos', gal: 'Últimos trabajos', quote: 'Vimos las fotos y volvimos a ese día. Una genia.', by: 'Caro y Fede' },
    'Don Tito': { img: 'tito', bg: '#1C1411', ink: '#F7EBD9', ac: '#E2632B', on: '#fff', f: SERIF, h: 'La parrilla del barrio, desde siempre', p: 'Fuego de leña, mesa larga y porciones como en casa.', cta: 'Reservar mesa', gal: 'Desde la parrilla' },
    'Estudio Roca': { img: 'roca', bg: '#EFEDE8', ink: '#1D1D1B', ac: '#8A6A4A', on: '#fff', f: SANS, h: 'Casas pensadas para vivirlas', p: 'Proyecto, obra y dirección. Arquitectura sin vueltas.', cta: 'Ver proyectos', gal: 'Proyectos' },
    'Lola Ropa': { img: 'lola', bg: '#FFF7F2', ink: '#2A1B16', ac: '#E4572E', on: '#fff', f: SANS, h: 'Nueva temporada', p: 'Prendas cómodas, hechas para usar todos los días.', cta: 'Comprar', cat: 'Lo recién llegado', items: ['Campera de jean', 'Básicos tierra', 'Sweater tejido', 'Bolso y zapas'], quote: 'Me llegó en dos días y la campera es mejor que en la foto.', by: 'Juli R.' },
    'Gym Fuerte': { img: 'gym', bg: '#0F1012', ink: '#F5F5F0', ac: '#FFD23F', on: '#0F1012', f: "'Arial Black', Geist, sans-serif", h: 'Entrená a tu ritmo', p: 'Pesas, funcional y clases grupales todos los días.', cta: 'Reservar clase', turnos: 'Reservá tu clase' },
    'Bloom': { img: 'bloom', bg: '#F6F1FF', ink: '#2B1E4A', ac: '#7C5CE0', on: '#fff', f: SANS, h: 'La botella que te sigue el día', p: 'Frío 24 horas, caliente 12. Ya está acá.', cta: 'Quiero la mía', quote: 'La dejé en el auto al sol y el agua seguía fría.', by: 'Nico, primer comprador' },
    'Vivero Nativa': { img: 'vivero', bg: '#F3F4E9', ink: '#1F3A24', ac: '#4E7A3A', on: '#fff', f: SERIF, h: 'Plantas que sí sobreviven', p: 'Te ayudamos a elegir según tu luz y tu tiempo.', cta: 'Ver plantas', cat: 'Para empezar', items: ['Para interior', 'Monsteras', 'Suculentas', 'Sustratos'] },
    'Moni Peluquería': { img: 'moni', bg: '#FFF3F4', ink: '#3A1D29', ac: '#B4436C', on: '#fff', f: SERIF, h: 'Salís como querías entrar', p: 'Corte, color y brushing con turno, sin esperas.', cta: 'Pedir turno', turnos: 'Tu próximo turno', gal: 'El salón' },
    'Sol & Asociados': { img: 'sol', bg: '#FAFAF7', ink: '#14223F', ac: '#23458F', on: '#fff', f: SERIF, h: 'Tus números, claros', p: 'Impuestos, sueldos y monotributo sin dolores de cabeza.', cta: 'Hacer una consulta' },
    'La Miga': { img: 'miga', bg: '#FCF5E8', ink: '#40260F', ac: '#B5722A', on: '#fff', f: SERIF, h: 'Pan de masa madre, cada mañana', p: 'Horneamos desde las seis. Pedí y pasá a buscar.', cta: 'Hacer un pedido', cat: 'Del horno', items: ['Masa madre', 'Medialunas', 'Facturas', 'Para amasar'] }
  };

  var img = function (w, i, alt) { return '<img src="img/juego/' + w.img + '-' + i + '.webp" alt="' + (alt || '') + '" onerror="this.style.visibility=\'hidden\'">'; };

  var SEC = {
    menu: function (w, o, has) { return '<nav class="ws-nav"><b>' + o.who + '</b><ul><li>Inicio</li><li>Nosotros</li><li>Contacto</li></ul>' + (has.carrito ? '<em class="ws-cart">carrito <i>0</i></em>' : '') + '</nav>'; },
    portada: function (w) { return '<header class="ws-hero">' + img(w, 1) + '<div><h1>' + w.h + '</h1><p>' + w.p + '</p><button type="button" class="ws-btn">' + w.cta + '</button></div></header>'; },
    galeria: function (w, o, has) { var from = has.portada ? 2 : 1, s = '', i; for (i = from; i <= 4; i++) s += '<figure>' + img(w, i) + '</figure>'; return '<section class="ws-sec"><h2>' + (w.gal || 'Galería') + '</h2><div class="ws-gal ws-gal--' + (5 - from) + '">' + s + '</div></section>'; },
    catalogo: function (w, o, has) { return '<section class="ws-sec"><h2>' + (w.cat || 'Productos') + '</h2><div class="ws-cat">' + (w.items || ['Uno', 'Dos', 'Tres', 'Cuatro']).map(function (n, i) { return '<article><figure>' + img(w, i + 1, n) + '</figure><h3>' + n + '</h3><button type="button" class="ws-btn ws-btn--s' + (has.carrito ? ' ws-add">+ agregar' : '">ver más') + '</button></article>'; }).join('') + '</div></section>'; },
    turnos: function (w) { var days = ['lun', 'mar', 'mié', 'jue', 'vie'], hs = ['10:00', '11:30', '16:00', '18:30']; return '<section class="ws-sec"><h2>' + (w.turnos || 'Turnos') + '</h2><div class="ws-days">' + days.map(function (d, i) { return '<button type="button" class="ws-day' + (i === 1 ? ' is-on' : '') + '">' + d + '<b>' + (12 + i) + '</b></button>'; }).join('') + '</div><div class="ws-hs">' + hs.map(function (h) { return '<button type="button" class="ws-h">' + h + '</button>'; }).join('') + '</div><p class="ws-ok" aria-live="polite">Elegí un horario</p></section>'; },
    testi: function (w) { return '<section class="ws-sec ws-testi"><p>“' + (w.quote || 'Volvería sin dudarlo.') + '”</p><span>' + (w.by || 'Cliente') + '</span></section>'; },
    mapa: function (w) { return '<section class="ws-sec ws-map"><div class="ws-street"><i></i></div><div><h2>Dónde estamos</h2><p>Av. del Barrio 1234</p><p>Lunes a sábado · 9 a 19 h</p><button type="button" class="ws-btn ws-btn--s">cómo llegar</button></div></section>'; },
    form: function () { return '<section class="ws-sec ws-form"><h2>Escribinos</h2><form><input type="text" placeholder="Tu nombre" aria-label="Tu nombre"><input type="text" placeholder="Tu email" aria-label="Tu email"><textarea rows="3" placeholder="¿En qué te ayudamos?" aria-label="Mensaje"></textarea><button type="submit" class="ws-btn">Enviar</button></form></section>'; }
  };
  var ORDER = ['menu', 'portada', 'galeria', 'catalogo', 'turnos', 'testi', 'mapa', 'form'];

  /* la web terminada se dibuja adentro de la ventana del juego */
  function acciones(view) {
    var site = view.firstChild;
    view.addEventListener('click', function (e) {
      var add = e.target.closest('.ws-add');
      if (add) { site.querySelectorAll('.ws-cart i').forEach(function (n) { n.textContent = +n.textContent + 1; }); add.textContent = '✓ agregado'; setTimeout(function () { add.textContent = '+ agregar'; }, 900); return; }
      var day = e.target.closest('.ws-day');
      if (day) { site.querySelectorAll('.ws-day').forEach(function (b) { b.classList.toggle('is-on', b === day); }); return; }
      var h = e.target.closest('.ws-h');
      if (h) { site.querySelectorAll('.ws-h').forEach(function (b) { b.classList.toggle('is-on', b === h); }); site.querySelector('.ws-ok').textContent = '✓ Turno reservado a las ' + h.textContent; return; }
      if (e.target.closest('.ws-wa')) view.querySelector('.ws-chat').classList.toggle('is-on');
    });
    view.addEventListener('submit', function (e) { e.preventDefault(); e.target.querySelector('button').textContent = '✓ Mensaje enviado'; e.target.reset(); });
  }

  window.verPagina = function (order, page) {
    var w = W[order.who]; if (!w || !page) return;
    var has = {}; order.need.forEach(function (k) { has[k] = 1; });
    var html = has.menu ? '' : '<nav class="ws-nav"><b>' + order.who + '</b>' + (has.carrito ? '<em class="ws-cart">carrito <i>0</i></em>' : '') + '</nav>';
    ORDER.forEach(function (k) { if (has[k]) html += SEC[k](w, order, has); });
    html += '<footer class="ws-foot"><b>' + order.who + '</b><span>hecha con /deploy_</span></footer>';
    var view = D.createElement('div'); view.className = 'gm__view';
    view.style.cssText = '--w-bg:' + w.bg + ';--w-ink:' + w.ink + ';--w-ac:' + w.ac + ';--w-on:' + w.on + ';--w-f:' + w.f + ';--w-mono:' + MONO;
    view.innerHTML = '<div class="gm__site" tabindex="0" aria-label="Así quedó la página">' + html + '</div>' +
      (has.wsp ? '<div class="ws-float"><p class="ws-chat">¡Hola! ¿En qué te ayudamos?</p><button type="button" class="ws-wa">WhatsApp</button></div>' : '');
    page.querySelectorAll('.gm__view').forEach(function (n) { n.remove(); });
    page.appendChild(view); acciones(view);
  };
})();
