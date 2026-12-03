/* ═══════════════════════════════════════════════════════════
   Chrome compartido (nav + menú mobile) para páginas que no cargan
   js/script.js completo (/nosotros, /contacto) - script.js depende de
   elementos que solo existen en el home (hero, carrusel de servicios,
   etc.), así que estas páginas usan este archivo más chico en su lugar.
   El link a la página actual (Nosotros o Contacto) ya viene marcado
   .is-active directo en el HTML de cada página - acá no hace falta
   scroll-spy porque el resto de los links son anclas del home
   (/#servicios, etc.), no de esta página.
   ═══════════════════════════════════════════════════════════ */

(function cursor(){
  var cursors = document.querySelectorAll('[data-cursor]');
  if(!cursors.length) return;
  var on = true;
  setInterval(function(){
    on = !on;
    cursors.forEach(function(c){ c.classList.toggle('off', !on); });
  }, 530);
})();

(function nav(){
  var nav = document.getElementById('nav');
  var toTop = document.getElementById('toTop');
  if(!nav || !toTop) return;

  var onScroll = function(){
    var y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 40);
    toTop.classList.toggle('is-visible', y > 700);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  toTop.addEventListener('click', function(){
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();

(function mobileMenu(){
  var burger = document.getElementById('burger');
  var menu = document.getElementById('mobileMenu');
  if(!burger || !menu) return;

  var toggle = function(open){
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('is-locked', open);
  };

  burger.addEventListener('click', function(){
    toggle(burger.getAttribute('aria-expanded') !== 'true');
  });
  menu.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){ toggle(false); });
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape') toggle(false);
  });
})();

/* ─────────── ANALYTICS ───────────
   Mismos eventos que el home (js/script.js, sección 14): estas páginas no
   cargan ese archivo, así que sin esto no se medían sus clics. */
(function analytics(){
  document.addEventListener('click', function(e){
    var link = e.target.closest('a[href]');
    if(!link || typeof gtag !== 'function') return;
    var href = link.href;

    if(href.indexOf('wa.me/') > -1) gtag('event', 'click_whatsapp');
    if(href.indexOf('instagram.com/') > -1) gtag('event', 'click_instagram');
    if(href.indexOf('mail.google.com/') > -1 || href.indexOf('mailto:') === 0) gtag('event', 'click_email');

    /* Navegación interna: navbar, menú del celular y footer */
    var zona = link.closest('footer, nav, .mobile-menu');
    if(zona && link.origin === location.origin){
      gtag('event', 'navigation_click', {
        navigation_area: link.closest('footer') ? 'footer' : 'navbar',
        section_name: link.hash.replace('#', '') || link.pathname.replace(/^\/|\/$|\.html$/g, '') || 'inicio'
      });
    }
  });
})();
