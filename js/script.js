/* ═══════════════════════════════════════════════
   /deploy_ — interacciones
   ═══════════════════════════════════════════════ */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Alto real del nav ya en modo .is-stuck (padding 12px + logo ~30px +
// borde 1px) - para cuando algo se PINEA, no dejarlo pegado literal
// contra el borde de la pantalla, tapado detrás del nav fijo. Usado
// por initProcesoDark().
const NAV_H = 70;

// Config común a los pin:true de la página (por ahora, solo Proceso) -
// en vez de repetirla suelta en el scrollTrigger. fastScrollEnd +
// anticipatePin son la recomendación puntual de GSAP para el bug de
// "scrolleás rápido y se ven secciones pineadas superpuestas".
const PIN_DEFAULTS = { invalidateOnRefresh: true, fastScrollEnd: true, anticipatePin: 1 };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

/* ─────────── 1. CURSOR TITILANTE ───────────
   Ritmo de consola real: 530ms encendido / 530ms apagado. */
(function blinkCursors(){
  const cursors = document.querySelectorAll('[data-cursor]');
  if(!cursors.length) return;
  let on = true;
  setInterval(() => {
    on = !on;
    cursors.forEach(c => c.classList.toggle('off', !on));
  }, 530);
})();

/* ─────────── 2. BOOT SEQUENCE ─────────── */
(function boot(){
  const boot = document.getElementById('boot');
  const log  = document.getElementById('bootLog');
  const bar  = document.getElementById('bootBar');
  if(!boot) return;

  const arrancar = () => {
    startReveals();
    watchTerminal();
    initProcesoDark();
    initServiciosProgress();
    // Fuerza un recálculo prolijo del ScrollTrigger de Proceso -
    // epsilon-robotics hace lo mismo (ScrollTrigger.refresh() al final
    // de su initAll()). Sin esto puede quedar calculado con el alto de
    // página de un momento distinto al de otro contenido que revela más
    // abajo (proyectos, etc.), y ahí es cuando el pin se termina
    // disparando en el rango equivocado al bajar y volver a subir.
    if(typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
  };

  const finish = () => {
    boot.classList.add('is-done');
    document.body.classList.remove('is-locked');
    setTimeout(() => boot.remove(), 600);
    arrancar();
  };

  // Ya se vio en esta sesión → no repetir. setTimeout (no arrancar()
  // directo): esta rama corre en el mismo pase síncrono en el que se
  // está parseando el script, así que se deja que termine de ejecutarse
  // el resto del archivo antes de armar los ScrollTrigger. setTimeout, no
  // requestAnimationFrame: rAF se pausa en una pestaña en segundo plano
  // (nunca llega a dispararse mientras no esté a la vista), setTimeout no.
  if(sessionStorage.getItem('deploy_booted') || REDUCED){
    boot.remove();
    // Si llegamos desde otra página del sitio, la cortina de transición todavía
    // tapa la pantalla: las animaciones de entrada esperan a que se levante.
    if(document.documentElement.classList.contains('pt-in')){
      let hecho = false;
      const ir = () => { if(!hecho){ hecho = true; arrancar(); } };
      document.addEventListener('pt:leave', ir, { once: true });
      setTimeout(ir, 1800);
    } else {
      setTimeout(arrancar, 0);
    }
    return;
  }

  sessionStorage.setItem('deploy_booted', '1');
  document.body.classList.add('is-locked');

  const lines = [
    '<b>$</b> deploy init',
    '<span>✓ resolviendo identidad de marca…</span>',
    '<span>✓ compilando sistema de diseño…</span>',
    '<span>✓ optimizando assets · 100%</span>',
    '<b>→</b> <em>listo. bienvenida a /deploy_</em>'
  ];

  let i = 0;
  const step = () => {
    if(i < lines.length){
      log.insertAdjacentHTML('beforeend', `<div>${lines[i]}</div>`);
      bar.style.transform = `scaleX(${(i + 1) / lines.length})`;
      i++;
      setTimeout(step, i === 1 ? 300 : 240);
    } else {
      setTimeout(finish, 380);
    }
  };
  setTimeout(step, 150);
})();

/* ─────────── 3. TERMINAL DEL HERO ───────────
   Se re-escribe cada vez que el hero vuelve a entrar en pantalla. */
let termToken = 0;

function typeTerminal(){
  const el = document.getElementById('termBody');
  if(!el) return;

  const script = [
    { t: '<span class="p">~/tu-marca $</span> ', speed: 0 },
    { t: 'deploy build --brand --web', speed: 34 },
    { t: '<br><span class="cm">// generando identidad + sitio</span>', speed: 0, pause: 420 },
    { t: '<br><span class="ok">✓ logo, paleta y tipografías</span>', speed: 0, pause: 380 },
    { t: '<br><span class="ok">✓ diseño responsive · 60 fps</span>', speed: 0, pause: 380 },
    { t: '<br><span class="ok">✓ SEO + performance 98/100</span>', speed: 0, pause: 420 },
    { t: '<br><span class="p">✓ deployed →</span> tumarca.com ', speed: 0 },
    { t: '<span class="cur"></span>', speed: 0 }
  ];

  const token = ++termToken;      // invalida cualquier tipeo anterior

  // Reserva el alto FINAL (con todo el texto ya puesto) antes de
  // arrancar a tipear, para que la caja no vaya creciendo de a poco
  // mientras aparece el texto - el min-height fijo del CSS era una
  // aproximación que se quedaba corta.
  el.innerHTML = script.map(s => s.t).join('');
  el.style.minHeight = el.offsetHeight + 'px';
  el.innerHTML = '';

  if(REDUCED){
    el.innerHTML = script.map(s => s.t).join('');
    return;
  }

  let li = 0;
  const next = () => {
    if(token !== termToken || li >= script.length) return;
    const item = script[li];

    if(item.speed === 0){
      el.insertAdjacentHTML('beforeend', item.t);
      li++;
      setTimeout(next, item.pause || 60);
      return;
    }

    let ci = 0;
    const holder = document.createElement('span');
    el.appendChild(holder);
    const tick = setInterval(() => {
      if(token !== termToken){ clearInterval(tick); return; }
      holder.textContent += item.t[ci++];
      if(ci >= item.t.length){
        clearInterval(tick);
        li++;
        setTimeout(next, item.pause || 200);
      }
    }, item.speed);
  };
  next();
}

function watchTerminal(){
  const term = document.querySelector('.terminal');
  if(!term) return;

  if(!('IntersectionObserver' in window)){ typeTerminal(); return; }

  let dentro = false;
  new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if(e.isIntersecting && !dentro){
        dentro = true;
        typeTerminal();
      } else if(!e.isIntersecting && dentro){
        dentro = false;              // al volver, se escribe de nuevo
      }
    });
  }, { threshold: .35 }).observe(term);
}

/* ─────────── 4. REVEALS AL SCROLL ───────────
   Se repiten: al salir de pantalla se resetean y vuelven a animarse. */
function startReveals(){
  const items = document.querySelectorAll('.reveal');
  if(REDUCED){ items.forEach(i => i.classList.add('is-in')); return; }

  // Red de seguridad: si el observer no llega a disparar, mostramos
  // igual todo lo que ya está en pantalla.
  setTimeout(() => {
    document.querySelectorAll('.reveal:not(.is-in)').forEach(el => {
      if(el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-in');
    });
  }, 2500);

  if(!('IntersectionObserver' in window)){
    items.forEach(i => i.classList.add('is-in'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const el = entry.target;
      // El delay se pone en el elemento que de verdad tiene la transición.
      // En el título del hero es .line__inner (el que se desliza) - .line
      // en sí ya no anima nada (ver el comentario junto a esa regla en
      // css/styles.css). En cualquier otro .reveal normal, es el propio
      // elemento, como siempre.
      const target = el.querySelector(':scope > .line__inner') || el;

      if(entry.isIntersecting && entry.intersectionRatio >= .08){
        // Delay escalonado entre hermanos
        const siblings = [...(el.parentElement?.children || [])]
          .filter(c => c.classList.contains('reveal'));
        const idx = Math.max(0, siblings.indexOf(el));
        target.style.transitionDelay = `${Math.min(idx * 80, 400)}ms`;
        el.classList.add('is-in');
      } else if(!entry.isIntersecting){
        // Fuera de pantalla: se rearma para la próxima pasada
        target.style.transitionDelay = '0ms';
        el.classList.remove('is-in');
      }
    });
  }, { threshold: [0, .08], rootMargin: '0px 0px -6% 0px' });

  items.forEach(i => io.observe(i));
}

/* ─────────── 4b. "PROCESO" - PIN + CARDS QUE SE REEMPLAZAN ───────────
   Lo que pidió explícito: llegás al bloque, se pone negro, queda fijo
   en pantalla (pin, como "10b. IMPACT" de epsilon-robotics), y sólo
   ahí adentro - sin que la página siga bajando - van entrando las 4
   cards de a una, reemplazando a la anterior.
   Para que se sienta una card entrando de verdad (no "le cambia el
   texto a la de siempre"), cada .step:
     - tiene su propio fondo/borde de card (gsap.set más abajo, look
       de tarjeta oscura con relieve, no solo texto suelto)
     - se mueve de verdad al entrar/salir (translateY), no solo opacity
   Se superponen en el mismo lugar (position:absolute) porque tienen
   que ocupar el mismo espacio para "reemplazarse" - la altura de
   .steps se fija a mano (gsap.set) porque un contenedor con hijos
   absolutos no tiene alto propio. */
function initProcesoDark(){
  if(REDUCED || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  const section = document.getElementById('proceso');
  const bg = document.getElementById('bgLayer');
  const nav = document.getElementById('nav');
  const stepsList = section?.querySelector('.steps');
  const steps = stepsList ? [...stepsList.querySelectorAll('.step')] : [];
  if(!section || !bg || !stepsList || !steps.length) return;

  // Celular o pantallas donde la sección no entra entera: fijarla dejaría
  // cortadas las últimas tarjetas, así que queda como sección normal.
  // Ojo: el alto se mide YA con la grilla 2×2 armada (en modo lista es mucho
  // más alto y siempre daría que no entra).
  stepsList.classList.add('is-gsap-grid');
  if(window.matchMedia('(max-width:760px)').matches || section.offsetHeight > window.innerHeight){
    stepsList.classList.remove('is-gsap-grid');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  const title = section.querySelector('.section__title');
  const lead = section.querySelector('.section__lead');
  const eyebrow = section.querySelector('.eyebrow');
  const stepH3s = section.querySelectorAll('.step h3');
  const stepPs = section.querySelectorAll('.step p');
  const stepNs = section.querySelectorAll('.step__n');
  const stepMetas = section.querySelectorAll('.step__meta');

  // Título, bajada Y cards escondidos de antemano: al acercarse a la
  // sección solo tiene que verse "03 — Proceso" - nada de ver ya el
  // resto armado antes de que el fondo se ponga negro. Todo entra recién
  // como parte de la secuencia, con el pin ya enganchado.
  gsap.set([title, lead], { opacity: 0 });
  gsap.set(steps, { opacity: 0, y: 50, scale: .92 });

  // La grilla 2×2 se pone de una, ANTES de crear el pin (no en medio del
  // timeline como antes) - si no, ScrollTrigger mide el alto de la
  // sección todavía en modo lista (una card por fila, mucho más alta) y
  // deja ese alto trabado para todo el pin, aunque después la grilla
  // real ocupe mucho menos: la caja fija quedaba con un hueco enorme
  // vacío abajo y no entraba en la pantalla. Midiendo ya en modo grilla
  // el pin queda del alto real que se ve.
  stepsList.classList.add('is-gsap-grid');

  // Duraciones con nombre en vez de números sueltos, para que se pueda
  // reordenar la secuencia sin tener que recalcular todo a mano.
  const EYEBROW_IN = .2;                      // 03 — Proceso se ilumina
  const TITLE_AT = EYEBROW_IN;                // el título entra recién después
  const TITLE_IN = .3;
  const GRID_AT = TITLE_AT + TITLE_IN;        // ahí se arma la grilla 2×2
  const CARD_GAP = .5, CARD_IN = .5;          // cada card entra .5 después de la anterior
  const END_BUFFER = .2;                      // poco margen muerto antes de salir
  const totalUnits = GRID_AT + (steps.length - 1) * CARD_GAP + CARD_IN + END_BUFFER;
  const EXIT_DUR = .12;                       // salida: snap rápido, no fundido lento
  const EXIT_AT = totalUnits - EXIT_DUR;

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      // "top top+=NAV_H": el pin no deja la sección pegada literal contra
      // el borde de la pantalla (ahí quedaba tapado el eyebrow detrás
      // del nav fijo) - la deja fija un poco más abajo.
      start: `top top+=${NAV_H}`,
      end: () => '+=' + Math.round(window.innerHeight * totalUnits),
      scrub: true,
      pin: true,
      ...PIN_DEFAULTS,
      // El nav pasa a modo oscuro exactamente durante el pin (no con
      // scroll suelto): coincide en altura (offset de arriba) y en
      // color con el fondo ya negro de la sección.
      onEnter: () => nav?.classList.add('is-dark'),
      onEnterBack: () => nav?.classList.add('is-dark'),
      onLeave: () => nav?.classList.remove('is-dark'),
      onLeaveBack: () => nav?.classList.remove('is-dark'),
    },
  });

  // 1) Fondo + eyebrow: lo primero que se ve al entrar. El eyebrow
  // cambia de color MÁS RÁPIDO que el fondo (no a la par) - si los dos
  // pasan por gris al mismo tiempo, el texto se termina mimetizando con
  // el fondo un instante y queda ilegible justo ahí. Llegando antes a
  // blanco, siempre hay contraste contra el fondo (todavía claro o ya
  // oscuro, nunca los dos a mitad de camino juntos).
  tl.to(bg, { opacity: 1, duration: EYEBROW_IN }, 0);
  if(eyebrow) tl.to(eyebrow, { color: '#FAFAF8', duration: EYEBROW_IN * .4, ease: 'power2.out' }, 0);

  // 2) Título + bajada: recién cuando el eyebrow ya está. opacity tiene
  // que estar en el objeto "to" - los escondimos con opacity:0 más
  // arriba, si no se repite acá GSAP nunca los vuelve a poner en 1.
  tl.fromTo(title,
    { opacity: 0, color: '#0D0D0D', y: 20 },
    { opacity: 1, color: '#FAFAF8', y: 0, duration: TITLE_IN, ease: 'power2.out' },
    TITLE_AT,
  );
  if(lead) tl.to(lead, { opacity: 1, color: '#B7B7B7', duration: TITLE_IN, ease: 'power2.out' }, TITLE_AT);

  // 3) Acá (.set, instantáneo) se arma la grilla 2×2 - .is-gsap-grid en
  // el CSS pone el display:grid y el look de card CLARO por default
  // (para cuando se sale del pin más abajo). El fondo/borde oscuro de
  // acá SÍ se anima (to, no set): entra al entrar al pin y se revierte
  // al salir, igual que el resto de los colores - así no hace falta
  // sacar la clase entera a la salida, la sección queda siempre en
  // modo grilla, solo cambian los colores.
  // Todas las cards arrancan invisibles: van apareciendo de a una y SE
  // QUEDAN puestas (se acumulan), no se reemplazan entre sí.
  tl.to(steps, { backgroundColor: 'rgba(255,255,255,.05)', borderColor: 'rgba(255,255,255,.12)', duration: EYEBROW_IN }, GRID_AT)
    .set(stepH3s, { color: '#FAFAF8' }, GRID_AT)
    .set(stepPs, { color: '#c7c7c7' }, GRID_AT)
    .set(stepNs, { color: 'var(--lime)' }, GRID_AT)
    .set(stepMetas, { color: '#B7B7B7' }, GRID_AT);

  // 4) Las 4 cards entran de a una, con el mismo "aterrizaje" con
  // impulso (power2.out) - el número de cada una hace un pop propio un
  // toque después.
  steps.forEach((step, i) => {
    const at = GRID_AT + i * CARD_GAP;
    const numIn = step.querySelector('.step__n');
    tl.to(step, { opacity: 1, y: 0, scale: 1, duration: CARD_IN, ease: 'power2.out' }, at);
    if(numIn){
      tl.fromTo(numIn,
        { scale: 1.6, opacity: 0 },
        { scale: 1, opacity: 1, duration: CARD_IN * .6, ease: 'back.out(2)' },
        at + CARD_IN * .2,
      );
    }
  });

  // Salida: snap rápido pegado al final, no un fundido lento - antes
  // quedaba un tramo largo viéndose todo ya claro pero todavía adentro
  // del pin ("ya se fue pero seguís atrapado ahí"). Revierte TODAS las
  // cards (ya están las 4 acumuladas, no solo la última).
  tl.to(bg, { opacity: 0, duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(title, { color: '#0D0D0D', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(lead || [], { color: '#555555', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(stepH3s, { color: '#0D0D0D', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(stepPs, { color: '#5a5a5a', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(stepNs, { color: '#555555', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    .to(stepMetas, { color: '#555555', duration: EXIT_DUR, ease: 'none' }, EXIT_AT)
    // La grilla (.is-gsap-grid) NO se saca - se queda para siempre, con
    // su look claro de card de base (ver el CSS). Solo el fondo/borde
    // oscuro que se había animado más arriba vuelve a ese valor claro.
    .to(steps, { backgroundColor: 'rgba(255,255,255,.7)', borderColor: 'var(--mist)', duration: EXIT_DUR, ease: 'none' }, EXIT_AT);
  if(eyebrow) tl.to(eyebrow, { color: '#555555', duration: EXIT_DUR, ease: 'none' }, EXIT_AT);
}

/* ─────────── 4d. "SERVICIOS" - LÍNEA QUE SE COMPLETA CON EL SCROLL ───
   Sin pin: esta sección tiene tabs + rail con scroll nativo + mockups de
   notebook/celu que cambian entre sí - pinearla y manejarla desde el
   scroll vertical pelearía con toda esa lógica ya armada. En cambio,
   mismo espíritu que "14. PROCESS - SVG line draw" de epsilon-robotics
   (ver 07. Producto - apps/ejemplo 6/assets/js/main.js): un filito
   (reemplaza el borde estático del eyebrow, ver #servicios .eyebrow en
   el CSS) se completa de izquierda a derecha a medida que la sección
   pasa por pantalla, scrolleando 100% normal. */
function initServiciosProgress(){
  if(REDUCED || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  const section = document.getElementById('servicios');
  const bar = section?.querySelector('.eyebrow__progress');
  if(!section || !bar) return;

  gsap.registerPlugin(ScrollTrigger);

  gsap.to(bar, {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: section, start: 'top 75%', end: 'bottom 60%', scrub: .6 },
  });
}

/* ─────────── 5. NAV: sticky + link activo ─────────── */
(function nav(){
  const nav = document.getElementById('nav');
  const toTop = document.getElementById('toTop');
  const links = [...document.querySelectorAll('.nav__links a')];
  // Los links que no son anclas de esta página (ej. /nosotros, /contacto)
  // quedan como null acá para no correr los índices del resto - el
  // resaltado activo simplemente los ignora.
  const sections = links.map(a => {
    const href = a.getAttribute('href');
    return href.startsWith('#') ? document.querySelector(href) : null;
  });

  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 40);
    toTop.classList.toggle('is-visible', y > 700);

    let current = -1;
    sections.forEach((s, i) => {
      if(s && s.getBoundingClientRect().top <= 140) current = i;
    });
    links.forEach((l, i) => l.classList.toggle('is-active', i === current));
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();

/* ─────────── 5b. ANCLAS: scroll a mano (no scroll-behavior:smooth) ───────────
   Cualquier <a href="#seccion"> de la página (nav, menú mobile, botones del
   hero, footer) - se intercepta el click y se calcula el destino ACÁ, en
   vez de dejar que el navegador salte solo. Ver el comentario largo en
   html{} de styles.css: el salto nativo persigue la posición del destino en
   vivo cuadro a cuadro, y si el destino es una sección que GSAP pinea
   (Proceso), a mitad de camino el pin la pasa a position:fixed - el
   navegador se termina peleando con eso y la página queda con el scroll
   trabado en 0 y la sección pineada superpuesta arriba del hero. Con el
   destino ya calculado de antemano (un solo scrollTo, nada de perseguir el
   elemento cuadro a cuadro) ese conflicto no pasa.
   Ojo con getBoundingClientRect() para el destino: sirve para una sección
   suelta, pero para Proceso (la única pineada) da un valor distinto según
   desde dónde se lo mida - GSAP le deja un transform puesto que representa
   su posición de salida del pin, no la de entrada, si se lo mide viniendo
   de más abajo en la página. self.start del ScrollTrigger de esa sección
   es el valor que GSAP mismo usa para saber dónde empieza su pin - siempre
   da lo mismo sin importar desde dónde se lo consulte, así que se usa ese
   en vez del rect cuando existe. */
(function anchorScroll(){
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if(!a || a.getAttribute('href').length < 2) return;
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if(!target) return;
    e.preventDefault();
    const st = typeof ScrollTrigger !== 'undefined'
      && ScrollTrigger.getAll().find(t => t.trigger === target && t.pin);
    // Los bloques a pantalla completa (.fs, ver styles.css) ya traen su
    // propio padding-top para el nav - ahí se aterriza justo en su borde
    // superior (0), no 70px más arriba, o el bloque quedaría cortado abajo.
    const esPantallaCompleta = target.classList.contains('fs')
      && window.matchMedia('(min-width:1360px) and (min-height:680px)').matches;
    const y = st
      ? st.start
      : Math.max(0, target.getBoundingClientRect().top + window.scrollY - (esPantallaCompleta ? 0 : NAV_H));
    window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  });
})();

/* ─────────── 6. MENÚ MOBILE ─────────── */
(function mobileMenu(){
  const burger = document.getElementById('burger');
  const menu = document.getElementById('mobileMenu');
  if(!burger || !menu) return;

  const toggle = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('is-locked', open);
  };

  burger.addEventListener('click', () =>
    toggle(burger.getAttribute('aria-expanded') !== 'true'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggle(false)));
  document.addEventListener('keydown', e => { if(e.key === 'Escape') toggle(false); });
})();

/* ─────────── 7. SPOTLIGHT LIME (toda la página) ───────────
   Escribe --mx / --my en :root; el CSS los usa tanto en .spot como
   en la copia que llevan los bloques oscuros. */
(function spotlight(){
  const spot = document.getElementById('spot');
  if(!spot || REDUCED || window.matchMedia('(hover:none)').matches) return;

  const root = document.documentElement;
  const darkBlocks = [...document.querySelectorAll('.footer, .marquee')];
  let tx = window.innerWidth / 2, ty = window.innerHeight * .4;
  let cx = tx, cy = ty, raf = null, idle = null;

  // Cada bloque oscuro recibe su propia copia de --mx/--my, en
  // coordenadas LOCALES a su caja (mx real - su offset en el viewport),
  // para que el brillo quede alineado al cursor real aunque el
  // bloque no empiece en (0,0) por el scroll.
  function paintDarkBlocks(){
    darkBlocks.forEach(el => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(cx - r.left).toFixed(1)}px`);
      el.style.setProperty('--my', `${(cy - r.top).toFixed(1)}px`);
    });
  }

  window.addEventListener('pointermove', e => {
    tx = e.clientX;
    ty = e.clientY;
    root.style.setProperty('--spot-op', '1');
    if(!raf) raf = requestAnimationFrame(loop);

    clearTimeout(idle);
    idle = setTimeout(() => root.style.setProperty('--spot-op', '.55'), 2600);
  }, { passive: true });

  window.addEventListener('scroll', paintDarkBlocks, { passive: true });

  document.addEventListener('mouseleave', () => root.style.setProperty('--spot-op', '0'));

  function loop(){
    cx += (tx - cx) * .085;
    cy += (ty - cy) * .085;
    root.style.setProperty('--mx', `${cx.toFixed(1)}px`);
    root.style.setProperty('--my', `${cy.toFixed(1)}px`);
    paintDarkBlocks();

    if(Math.abs(tx - cx) < .4 && Math.abs(ty - cy) < .4){ raf = null; return; }
    raf = requestAnimationFrame(loop);
  }
})();

/* ─────────── 8. CONTADORES ───────────
   También se reinician al salir de pantalla. */
(function counters(){
  const nums = document.querySelectorAll('[data-count]');
  if(!nums.length) return;

  const run = (el) => {
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix ?? '+';
    if(REDUCED){ el.textContent = target + suffix; return; }

    const dur = 1500;
    const t0 = performance.now();
    const token = (el._t = (el._t || 0) + 1);

    const frame = (now) => {
      if(token !== el._t) return;
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if(p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  if(!('IntersectionObserver' in window)){ nums.forEach(run); return; }

  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if(e.isIntersecting && !e.target._on){
        e.target._on = true;
        run(e.target);
      } else if(!e.isIntersecting && e.target._on){
        e.target._on = false;
        e.target._t = (e.target._t || 0) + 1;   // corta la animación en curso
        e.target.textContent = '0';
      }
    });
  }, { threshold: .6 });

  nums.forEach(n => io.observe(n));

  // Fallback por si el observer no dispara
  setTimeout(() => {
    nums.forEach(n => {
      const r = n.getBoundingClientRect();
      if(n.textContent === '0' && r.top < window.innerHeight && r.bottom > 0 && !n._on){
        n._on = true; run(n);
      }
    });
  }, 2600);
})();

/* ─────────── 9. SERVICIOS: carrusel + notebook + teléfono ─────────── */
(function servicios(){
  const rail = document.getElementById('svcRail');
  const tabsEl = document.getElementById('svcTabs');
  if(!rail || typeof SERVICIOS === 'undefined') return;

  const lapView  = document.getElementById('lapView');
  const lapUrl   = document.getElementById('lapUrl');
  const phoneUrl = document.getElementById('phoneUrl');
  const lapNow   = document.getElementById('lapNow');
  const lapNowGroup = document.getElementById('lapNowGroup');
  const laptop   = document.getElementById('laptop');
  const phoneView = document.getElementById('phoneView');
  const phone    = document.getElementById('phone');
  const lapWrap  = document.querySelector('.laptop-wrap');
  const devToggle = document.getElementById('deviceToggle');
  const devToggleTxt = document.getElementById('deviceToggleTxt');
  const count    = document.getElementById('railCount');
  const track    = document.getElementById('railTrack');
  const prev     = document.getElementById('railPrev');
  const next     = document.getElementById('railNext');

  /* Botón desktop/mobile: en mobile va arriba, a la par de las pestañas
     (sitios web/identidad de marca), no abajo del dispositivo — así no
     depende de si el teléfono (bien alto) empujó todo hacia abajo y hay
     que scrollear para encontrarlo. En desktop tiene que seguir DENTRO de
     .laptop-wrap (ver el comentario de más abajo, en la media query):
     ahí es donde .laptop-wrap arma su propia fila con la notebook/celu
     así el botón no salta de posición al cambiar de vista. Como es el
     mismo nodo movido de lugar (no una copia), el resto del código
     (setDevice, el listener de click, etc.) no se entera del cambio. */
  const railHead = document.querySelector('.rail__head');
  const laptopTools = document.querySelector('.laptop__tools');
  const toolsHome = document.createComment('laptop__tools-home');
  if(laptopTools) laptopTools.after(toolsHome);
  /* El contador "01/06" se suma al mismo renglón del botón (adentro de
     .laptop__tools, primero) en vez de quedarse solo en .rail__nav: así
     no le queda un renglón aparte, casi vacío, arriba (las flechas de al
     lado ya están ocultas en táctil) mientras el botón y el nombre del
     servicio quedan abajo en el suyo. Mismo truco que .laptop__tools:
     se mueve el nodo real, no una copia, así el resto del código
     (setCount, etc.) no se entera. */
  const countHome = document.createComment('rail-count-home');
  if(count) count.after(countHome);
  const mqToolsArriba = window.matchMedia('(max-width:1000px)');
  const ubicarTools = () => {
    if(!laptopTools) return;
    if(mqToolsArriba.matches){
      railHead?.appendChild(laptopTools);
      if(count && lapNowGroup) lapNowGroup.appendChild(count);
    } else {
      toolsHome.after(laptopTools);
      if(count) countHome.after(count);
    }
  };
  ubicarTools();
  mqToolsArriba.addEventListener('change', ubicarTools);

  // Identidad de marca ya no es una pestaña acá - se ofrece como banner
  // fijo debajo del carrusel (ver .svcs__identity-banner en index.html).
  // Se deja el array por si en el futuro vuelve a haber más de un grupo;
  // con uno solo, la "pestaña" queda como una etiqueta fija (llena el
  // hueco a la izquierda de las flechas en vez de dejarlo vacío).
  const GRUPOS = [
    { id: 'web', label: 'Servicios' }
  ];

  let lista = [];
  let activo = 0;
  let deviceMode = 'desktop';   // 'desktop' muestra la notebook · 'mobile' muestra el teléfono
  const dosDig = (n) => String(n).padStart(2, '0');

  /* Lightbox: ver la captura en grande, con flechas para recorrer todas
     las fotos del grupo actual. La galería se arma según qué pantalla
     tocaron (la de la notebook o la del teléfono), así "siguiente foto"
     no mezcla capturas desktop con mobile. */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  let galeria = [];
  let galIdx = 0;

  const pintarLightbox = () => {
    const item = galeria[galIdx];
    if(!item) return;
    lightboxImg.src = item.imagen;
    lightboxImg.alt = `Ejemplo de ${item.nombre}`;
    lightboxTitle.textContent = `${item.nombre} · ${galIdx + 1}/${galeria.length}`;
  };
  const irLightbox = (delta) => {
    if(galeria.length < 2) return;
    galIdx = (galIdx + delta + galeria.length) % galeria.length;
    pintarLightbox();
  };
  const abrirLightbox = (imagenActual, tipo, nombreFallback) => {
    galeria = lista
      .map(s => ({ imagen: tipo === 'mobile' ? (s.imagenMobile || s.imagen) : s.imagen, nombre: s.nombre }))
      .filter(g => g.imagen);
    let idx = galeria.findIndex(g => g.imagen === imagenActual);
    // La imagen no pertenece al grupo activo (ej. el banner fijo de
    // identidad, que no vive en SERVICIOS): se abre sola, sin flechas.
    if(idx < 0 && nombreFallback){
      galeria = [{ imagen: imagenActual, nombre: nombreFallback }];
      idx = 0;
    }
    galIdx = idx >= 0 ? idx : 0;
    const multi = galeria.length > 1;
    lightboxPrev.hidden = !multi;
    lightboxNext.hidden = !multi;
    pintarLightbox();
    lightbox.hidden = false;
    lightboxClose.focus();
  };
  const cerrarLightbox = () => { lightbox.hidden = true; lightboxImg.src = ''; };

  // Miniatura fija del banner de identidad (.svcs__identity-banner, fuera
  // del carrusel) - abre el mismo lightbox, pero sin flechas de "siguiente".
  const identityThumb = document.getElementById('identityBannerThumb');
  identityThumb?.addEventListener('click', () => {
    const img = identityThumb.querySelector('img');
    abrirLightbox(img.getAttribute('src'), 'desktop', 'Identidad de marca');
  });

  lightboxClose.addEventListener('click', cerrarLightbox);
  lightboxPrev.addEventListener('click', () => irLightbox(-1));
  lightboxNext.addEventListener('click', () => irLightbox(1));
  lightbox.addEventListener('click', e => { if(e.target === lightbox) cerrarLightbox(); });
  document.addEventListener('keydown', e => {
    if(lightbox.hidden) return;
    if(e.key === 'Escape') cerrarLightbox();
    if(e.key === 'ArrowRight') irLightbox(1);
    if(e.key === 'ArrowLeft') irLightbox(-1);
  });

  /* Estado del pase automático */
  const PASO = 5500;          // cada cuánto pasa de tarjeta
  const ESPERA = 12000;       // pausa después de que la persona toca algo
  let encima = false;         // mouse o foco sobre el bloque
  let aLaVista = true;        // el bloque está en pantalla
  let esperaHasta = 0;

  /* Pestañas */
  tabsEl.innerHTML = GRUPOS.map((g, i) => `
    <button class="svcs__tab${i === 0 ? ' is-active' : ''}" data-grupo="${g.id}"
            role="tab" aria-selected="${i === 0}">
      ${esc(g.label)} <span>${SERVICIOS.filter(s => s.grupo === g.id).length}</span>
    </button>`).join('');

  /* Tarjeta */
  const card = (s, i) => `
    <article class="svc-card" data-i="${i}">
      <button
        type="button"
        class="svc-card__trigger"
        aria-label="Ver ${esc(s.nombre)} en la pantalla">
      </button>
      <div class="svc-card__top">
        <span class="svc-card__n mono">${dosDig(i + 1)}</span>
        <span class="svc-card__sub mono">${esc(s.sub)}</span>
      </div>
      <h3>${esc(s.nombre)}</h3>
      <p class="svc-card__desc">${esc(s.desc)}</p>
      <p class="svc-card__ex mono"><span>ej.</span>${esc(s.ej)}</p>
      <span class="svc-card__k mono">Qué incluye la base (se pueden agregar extras)</span>
      <ul class="svc-card__list">${s.incluye.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="svc-card__meta mono">
        <div><b>Plazo estimado</b>${esc(s.plazo)}</div>
        <div><b>Ajustes</b>${esc(s.ajustes)}</div>
      </div>
      <p class="svc-card__disclaimer">Plazo y ajustes estimados: empiezan a contar una vez que tenemos todo el material necesario para arrancar.</p>
    </article>`;

  /* Pinta una pantalla (notebook o teléfono) con un crossfade real: la
     captura anterior se desvanece mientras entra la nueva, en vez de
     cortarse de golpe (con las capturas ya precargadas, entra al toque).
     Se llama una vez por dispositivo cada vez que cambia la tarjeta, así
     las dos quedan siempre listas y cambiar de vista es instantáneo. */
  const pintarVista = (el, imagenSrc, s) => {
    const viejos = [...el.children];
    const temp = document.createElement('div');
    const esDesktop = imagenSrc === s.imagen;
    const srcset = esDesktop && s.imagenSmall
      ? `srcset="${esc(s.imagenSmall)} 640w, ${esc(imagenSrc)} 1300w"
         sizes="(max-width: 760px) 320px, 561px"`
      : '';

    temp.innerHTML = imagenSrc
      ? `<img
           src="${esc(imagenSrc)}"
           ${srcset}
           alt="Ejemplo de ${esc(s.nombre)}"
           loading="lazy"
           decoding="async"
         />`
      : `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"
            role="img" aria-label="Ejemplo de ${esc(s.nombre)}">${s.pantalla}</svg>`;
    const nuevo = temp.firstElementChild;
    el.appendChild(nuevo);
    // Fuerza el reflow para que el navegador registre opacity:0 ANTES de
    // pasar a is-in — si no, no hay transición de la que colgarse.
    void nuevo.offsetHeight;
    nuevo.classList.add('is-in');

    viejos.forEach(anterior => {
      anterior.classList.remove('is-in');
      let sacado = false;
      const sacar = () => { if(sacado) return; sacado = true; anterior.remove(); };
      anterior.addEventListener('transitionend', sacar, { once: true });
      setTimeout(sacar, 600);
    });
  };

  let mostrando = null;   // índice ya pintado, para no repetir
  const mostrar = (i) => {
    const s = lista[i];
    if(!s || i === mostrando) return;
    mostrando = i;

    pintarVista(lapView, s.imagen, s);
    pintarVista(phoneView, s.imagenMobile || s.imagen, s);

    lapUrl.textContent = s.url;
    phoneUrl.textContent = s.url;
    lapNow.textContent = s.nombre;
  };

  // Click en la captura: verla en grande, con flechas para pasar a la
  // foto anterior / siguiente del mismo grupo y del mismo dispositivo.
  lapView.addEventListener('click', () => {
    if(laptop.classList.contains('is-closed')) return;
    const img = lapView.querySelector('img.is-in') || lapView.querySelector('img');
    if(img) abrirLightbox(img.getAttribute('src'), 'desktop');
  });
  phoneView.addEventListener('click', () => {
    if(phone.classList.contains('is-locked')) return;
    const img = phoneView.querySelector('img.is-in') || phoneView.querySelector('img');
    if(img) abrirLightbox(img.getAttribute('src'), 'mobile');
  });

  // La notebook/el celu tienen que medir lo mismo que la tarjeta activa
  // (no lo que le convenga a su propio aspect-ratio). Con align-items:
  // stretch del grid solo no alcanzaba: .laptop-wrap sí se achicaba al
  // alto de la tarjeta, pero adentro suyo .laptop es OTRO grid (comparte
  // celda con .phone) y ese alto:100% seguía resolviendo contra el alto
  // "natural" de .laptop (ancho × aspect-ratio), no contra el nuevo alto
  // ya achicado del wrapper - círculo parecido, un nivel más adentro.
  // Fijando el alto de .laptop A MANO (inline, gana seguro sobre
  // cualquier regla del CSS) se corta ese círculo del todo.
  const sincronizarAlto = () => {
    if(!lapWrap || !rail.children.length) return;
    // Todo se mide con offsetHeight y con el rect del RIEL (que no se mueve):
    // nada depende de la tarjeta activa ni de la animación de scroll, así el
    // alto no cambia al pasar de un servicio a otro.
    const altoCard = Math.max(...[...rail.children].map(c => c.offsetHeight));
    const rr = rail.getBoundingClientRect();
    const rw = lapWrap.getBoundingClientRect();
    // Lado a lado: la compu ocupa desde donde arranca su columna hasta el
    // borde de abajo de las cards (no solo el alto de una card). Apilados
    // (celular/tablet): mide lo mismo que una card.
    const ladoALado = rw.left >= rr.right - 1;
    const railWrap = rail.closest('.rail-wrap');
    const alto = railWrap ? railWrap.offsetHeight - (rail.offsetHeight - altoCard) : altoCard;
    // Apilados (celular/tablet): sin alto forzado, la compu/el celu usan su
    // proporción natural (si no, quedaba un hueco enorme arriba).
    if(!ladoALado){
      lapWrap.style.height = '';
      laptop.style.height = '';
      return;
    }
    const h = Math.max(altoCard, alto);
    lapWrap.style.height = `${h}px`;
    laptop.style.height = `${h}px`;
  };
  window.addEventListener('resize', sincronizarAlto);

  const marcar = (i) => {
    activo = i;
    [...rail.children].forEach((c, n) => {
      const on = n === i;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-current', on ? 'true' : 'false');
    });
    count.textContent = `${dosDig(i + 1)}/${dosDig(lista.length)}`;
    // Segmentos rectos, uno por servicio: los ya vistos quedan en verde
    if(track.children.length !== lista.length){
      track.innerHTML = lista.map((s, k) => `<button type="button" class="rail__seg" data-i="${k}" aria-label="Ver ${esc(s.nombre)}"><span></span></button>`).join('');
    }
    [...track.children].forEach((b, k) => {
      b.classList.toggle('is-done', k <= i);
      b.classList.toggle('is-on', k === i);
      b.setAttribute('aria-current', k === i ? 'true' : 'false');
    });
    mostrar(i);
    sincronizarAlto();
  };

  // Mientras el scroll lo dispara el propio código (traer), el listener de
  // scroll de más abajo tiene que ignorarlo: si no, durante la animación
  // del scroll "cree" que la tarjeta activa todavía es la vieja y llama a
  // mostrar() de nuevo con el índice anterior, pisando el crossfade que
  // recién arrancó. Eso era lo que se veía "trucho" en el cambio de foto.
  let scrollProgramatico = false;
  let scrollLockTimer = null;

  const traer = (i, instant = false) => {
    const c = rail.children[i];
    if(!c) return;
    const delta = c.getBoundingClientRect().left - rail.getBoundingClientRect().left;
    if(Math.abs(delta) < 1) return;
    scrollProgramatico = true;
    clearTimeout(scrollLockTimer);
    scrollLockTimer = setTimeout(() => { scrollProgramatico = false; }, 500);
    rail.scrollBy({ left: delta, behavior: instant ? 'instant' : (REDUCED ? 'auto' : 'smooth') });
  };

  /* El scrollLeft del riel es un número de píxeles fijo — cuando cambia el
     ancho de la ventana, el ANCHO DE CADA TARJETA cambia con él, pero
     scrollLeft se queda con el valor viejo (el navegador solo lo clampea
     si se pasa del máximo, no lo re-alinea). Resultado: si redimensionás
     la ventana estando en, digamos, la tarjeta 3, esa tarjeta deja de
     estar alineada con el borde del riel — a veces por decenas de
     píxeles, no un problema de redondeo — y se le corta el borde. Este
     listener re-trae la tarjeta activa (sin animación, instant) cada vez
     que el viewport cambia de tamaño, así siempre queda encuadrada bien
     sea cual sea el ancho final. Debounce de 120ms para no recalcular en
     cada frame mientras se arrastra el borde de la ventana. */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => traer(activo, true), 120);
  });

  /* Abrir / cerrar la notebook, bloquear / desbloquear el teléfono.
     Los dos se manejan tocando el marco del dispositivo (no la pantalla:
     eso abre la foto en grande) — con la tapa cerrada o el teléfono
     bloqueado, tocar cualquier parte lo despierta. El puntito lima de
     la esquina (.device__hint) es la única pista visual de que se puede
     tocar; el resto de la accesibilidad va por aria-label/aria-pressed. */
  const setTapaLaptop = (cerrada) => {
    laptop.classList.toggle('is-closed', cerrada);
    laptop.setAttribute('aria-pressed', String(cerrada));
    laptop.setAttribute('aria-label', cerrada ? 'Abrir notebook' : 'Cerrar notebook');
  };
  const abrirLaptop = () => { if(laptop.classList.contains('is-closed')) setTapaLaptop(false); };

  laptop.addEventListener('click', e => {
    if(laptop.classList.contains('is-closed')){ setTapaLaptop(false); return; }
    if(e.target.closest('.laptop__screen')) return;   // eso ya abrió (o no) el lightbox
    setTapaLaptop(true);
  });
  laptop.addEventListener('keydown', e => {
    if(e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    setTapaLaptop(!laptop.classList.contains('is-closed'));
  });

  const setLockPhone = (bloqueado) => {
    phone.classList.toggle('is-locked', bloqueado);
    phone.setAttribute('aria-pressed', String(bloqueado));
    phone.setAttribute('aria-label', bloqueado ? 'Ver teléfono' : 'Bloquear teléfono');
  };
  const desbloquearPhone = () => { if(phone.classList.contains('is-locked')) setLockPhone(false); };

  phone.addEventListener('click', e => {
    if(phone.classList.contains('is-locked')){ setLockPhone(false); return; }
    if(e.target.closest('.phone__screen')) return;    // eso ya abrió (o no) el lightbox
    setLockPhone(true);
  });
  phone.addEventListener('keydown', e => {
    if(e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    setLockPhone(!phone.classList.contains('is-locked'));
  });

  /* Da la vuelta en los extremos, así el pase automático nunca se traba */
  const ir = (i, dePersona = true) => {
    if(!lista.length) return;
    const n = (i + lista.length) % lista.length;
    marcar(n);
    traer(n);
    if(dePersona){
      esperaHasta = Date.now() + ESPERA;   // pausa el pase automático
      abrirLaptop();                       // si el dispositivo activo estaba
      desbloquearPhone();                  // "cerrado", se despierta para mostrar
    }
  };

  /* Switch desktop ⇄ mobile: intercambia qué dispositivo se ve, sin
     tocar el estado abierto/cerrado de ninguno de los dos (así, si
     volvés a un dispositivo que habías cerrado, lo encontrás como lo
     dejaste). Las dos pantallas ya están pintadas de antes (mostrar()
     las actualiza siempre a la vez), así que el cambio es instantáneo. */
  const setDevice = (modo) => {
    deviceMode = modo;
    const mobile = modo === 'mobile';
    // is-off (visibility:hidden), no hidden/display:none: el que está
    // apagado sigue ocupando su lugar en el grid, así el alto de la fila
    // (y la posición del botón de abajo) no cambia al cambiar de vista.
    laptop.classList.toggle('is-off', mobile);
    phone.classList.toggle('is-off', !mobile);
    devToggle.dataset.mode = modo;
    devToggle.setAttribute('aria-pressed', String(mobile));
    devToggle.setAttribute('aria-label',
      mobile ? 'Ver la versión desktop de este servicio' : 'Ver la versión mobile de este servicio');
    devToggleTxt.textContent = mobile ? 'Versión desktop' : 'Versión mobile';
  };
  devToggle.addEventListener('click', () => setDevice(deviceMode === 'desktop' ? 'mobile' : 'desktop'));

  /* Render de un grupo */
  const render = (grupoId) => {
    lista = SERVICIOS.filter(s => s.grupo === grupoId);
    rail.innerHTML = lista.map(card).join('');
    rail.scrollLeft = 0;
    mostrando = null;   // grupo nuevo: el índice 0 es un servicio distinto
    marcar(0);
  };

  /* Eventos */
  tabsEl.addEventListener('click', e => {
    const btn = e.target.closest('.svcs__tab');
    if(!btn) return;
    tabsEl.querySelectorAll('.svcs__tab').forEach(b => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    render(btn.dataset.grupo);
  });

  let dragged = false;
  rail.addEventListener('click', e => {
    if(dragged){ dragged = false; return; }
    const c = e.target.closest('.svc-card');
    if(c) ir(+c.dataset.i);
  });

  rail.addEventListener('keydown', e => {
    if(e.key === 'ArrowRight'){ e.preventDefault(); ir(activo + 1); }
    if(e.key === 'ArrowLeft'){ e.preventDefault(); ir(activo - 1); }
  });

  prev.addEventListener('click', () => ir(activo - 1));
  next.addEventListener('click', () => ir(activo + 1));
  track.addEventListener('click', e => { const b = e.target.closest('.rail__seg'); if(b) ir(+b.dataset.i); });

  /* Arrastre con mouse en desktop. El táctil queda afuera (pointerType
     === 'touch') y usa el scroll nativo del navegador: con
     scroll-snap-type:x mandatory el propio navegador ya garantiza que
     el swipe encaje una tarjeta entera, de forma mucho más confiable
     que reimplementarlo a mano con pointer events (probado en
     dispositivo real: a veces no respondía en ningún sentido). Umbral
     de 6px antes de considerarlo "arrastre" para no interferir con un
     click normal sobre la tarjeta; ese mismo flag (dragged) frena al
     listener de click de arriba para que soltar no dispare su ir(). */
  let arrastrando = false, startX = 0, startScroll = 0, lastDelta = 0;
  rail.addEventListener('pointerdown', e => {
    if(e.pointerType === 'touch') return;
    arrastrando = true;
    startX = e.clientX;
    startScroll = rail.scrollLeft;
    lastDelta = 0;
    try { rail.setPointerCapture(e.pointerId); } catch {}
  });
  rail.addEventListener('pointermove', e => {
    if(!arrastrando) return;
    lastDelta = e.clientX - startX;
    if(!dragged && Math.abs(lastDelta) > 6){
      dragged = true;
      rail.classList.add('is-dragging');
    }
    if(dragged) rail.scrollLeft = startScroll - lastDelta;
  });
  const soltarRail = () => {
    if(!arrastrando) return;
    arrastrando = false;
    rail.classList.remove('is-dragging');
    if(!dragged) return;
    const umbral = rail.clientWidth * 0.18;
    if(lastDelta < -umbral) ir(activo + 1);
    else if(lastDelta > umbral) ir(activo - 1);
    else ir(activo);
  };
  rail.addEventListener('pointerup', soltarRail);
  rail.addEventListener('pointercancel', soltarRail);

  // Al arrastrar / scrollear el riel, se activa la tarjeta más a la izquierda
  let raf = null;
  rail.addEventListener('scroll', () => {
    if(raf) return;
    raf = requestAnimationFrame(() => {
      raf = null;
      if(scrollProgramatico) return;   // este scroll lo iniciamos nosotros, no la persona
      const base = rail.getBoundingClientRect().left;
      let mejor = 0, min = Infinity;
      [...rail.children].forEach((c, i) => {
        const d = Math.abs(c.getBoundingClientRect().left - base);
        if(d < min){ min = d; mejor = i; }
      });
      if(mejor !== activo) marcar(mejor);
    });
  }, { passive: true });

  /* ── Pase automático ──
     Se frena cuando el mouse o el foco están encima, cuando el bloque
     no está en pantalla, cuando el dispositivo que se está mostrando
     está "cerrado" (si no, cambia la pantalla sin que se vea, y al
     abrir podía verse un resto de la transición) y por 12 segundos
     después de cada clic. */
  if(!REDUCED){
    /* rail (las tarjetas), no solo lapWrap (la notebook/celu): antes
       apoyar el mouse en una tarjeta no frenaba el pase automático, así
       que podía cambiar de tarjeta mientras la estabas leyendo. */
    [lapWrap, rail].forEach(el => {
      ['pointerenter', 'focusin'].forEach(ev => el.addEventListener(ev, () => encima = true));
      ['pointerleave', 'focusout'].forEach(ev => el.addEventListener(ev, () => encima = false));
    });

    if('IntersectionObserver' in window){
      new IntersectionObserver(([e]) => { aLaVista = e.isIntersecting; },
        { threshold: .25 }).observe(document.getElementById('servicios'));
    }

    setInterval(() => {
      if(encima || !aLaVista || Date.now() < esperaHasta) return;
      if(deviceMode === 'desktop' && laptop.classList.contains('is-closed')) return;
      if(deviceMode === 'mobile' && phone.classList.contains('is-locked')) return;
      ir(activo + 1, false);
    }, PASO);
  }

  setDevice('desktop');
  render('web');
})();

/* ─────────── 9c. SERVICIOS: ancho de la notebook ───────────
   La notebook se dimensiona por el alto de pantalla (ver .fs en
   styles.css), así que queda más angosta que su columna. Se publica su
   ancho real en --lap-w para que la bajada de arriba y la fila de abajo se
   alineen al mismo ancho. */
(function syncAnchoNotebook(){
  const stage = document.querySelector('.svcs__stage');
  const laptop = document.querySelector('.laptop');
  if(!stage || !laptop || typeof ResizeObserver === 'undefined') return;
  new ResizeObserver(() => {
    stage.style.setProperty('--lap-w', laptop.getBoundingClientRect().width + 'px');
  }).observe(laptop);
})();

/* ─────────── 11. PROYECTOS: cards en grande ───────────
   De a un proyecto por vez: primero los de clientes reales y después los
   ejemplos de Deploy (marcados como tales), con la captura grande y la
   descripción al costado. Pasan solos (se frena con el mouse encima, con
   el foco en el slider o cuando no está a la vista) y también se pasan con
   las flechas, el teclado o deslizando. */
(function featuredProjects(){
  const track = document.getElementById('pfTrack');
  if(!track || typeof PROYECTOS === 'undefined') return;
  const todos = [...PROYECTOS.filter(p => p.cliente), ...PROYECTOS.filter(p => !p.cliente)];
  if(!todos.length) return;

  const slide = p => `
    <article class="pf__slide">
      <a class="pf__shot" href="${esc(p.url || '#')}" target="_blank" rel="noopener" aria-label="Ver el sitio de ${esc(p.nombre)}">
        <img src="${esc(p.imagen)}" alt="Captura del sitio ${esc(p.nombre)}" loading="lazy" />
      </a>
      <div class="pf__info">
        <div class="pf__meta mono"><span>${esc(p.categoria)}</span><span class="pf__dot" aria-hidden="true">·</span><span>${esc(p.anio)}</span><span class="pf__dot" aria-hidden="true">·</span><span class="pf__flag${p.cliente ? ' pf__flag--client' : ''}">${p.cliente ? 'Cliente real' : 'Ejemplo'}</span></div>
        <h3>${esc(p.nombre)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="pf__tags">${(p.tags || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>
        ${p.url ? `<a class="pf__link mono" href="${esc(p.url)}" target="_blank" rel="noopener">Ver sitio en vivo <span>→</span></a>` : ''}
      </div>
    </article>`;

  const count = document.getElementById('pfCount');
  const prev = document.getElementById('pfPrev');
  const next = document.getElementById('pfNext');
  const root = document.getElementById('pf');
  const filtersEl = document.getElementById('pfFilters');
  const AUTO_MS = 6500;
  let items = todos, i = 0, timer = null, pausado = false, visible = false;
  const pad = n => String(n).padStart(2, '0');

  const precargar = n => { const im = new Image(); im.src = items[(n + items.length) % items.length].imagen; };
  const go = n => {
    i = (n + items.length) % items.length;
    track.style.transform = `translateX(${-i * 100}%)`;
    count.textContent = `${pad(i + 1)}/${pad(items.length)}`;
    precargar(i + 1);
    reiniciar();
  };
  function reiniciar(){
    clearInterval(timer);
    if(REDUCED || items.length < 2) return;
    timer = setInterval(() => { if(!pausado && visible && !document.hidden) go(i + 1); }, AUTO_MS);
  }
  function mostrar(lista){
    items = lista;
    track.innerHTML = items.map(slide).join('');
    const solo = items.length < 2;
    prev.hidden = solo; next.hidden = solo;
    go(0);
  }

  // Filtros por categoría (los botones se arman solos con lo que haya en projects.js)
  const cats = [...new Set(todos.map(p => p.categoria))];
  const botones = [['Todos', todos], ...cats.map(c => [c, todos.filter(p => p.categoria === c)])];
  filtersEl.innerHTML = botones.map(([nombre, lista], k) =>
    `<button type="button" class="filter${k === 0 ? ' is-active' : ''}" data-k="${k}">${esc(nombre)} <span>${lista.length}</span></button>`).join('');
  filtersEl.addEventListener('click', e => {
    const btn = e.target.closest('.filter');
    if(!btn) return;
    filtersEl.querySelectorAll('.filter').forEach(b => b.classList.toggle('is-active', b === btn));
    mostrar(botones[+btn.dataset.k][1]);
  });

  mostrar(todos);
  prev.addEventListener('click', () => go(i - 1));
  next.addEventListener('click', () => go(i + 1));

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: .35 }).observe(root);
  ['pointerenter', 'focusin'].forEach(ev => root.addEventListener(ev, () => pausado = true));
  ['pointerleave', 'focusout'].forEach(ev => root.addEventListener(ev, () => pausado = false));

  root.setAttribute('tabindex', '0');
  root.addEventListener('keydown', e => {
    if(e.key === 'ArrowLeft') go(i - 1);
    if(e.key === 'ArrowRight') go(i + 1);
  });

  // Deslizar (touch / mouse) cambia de proyecto
  let x0 = null;
  root.addEventListener('pointerdown', e => { if(!e.target.closest('.filter')) x0 = e.clientX; });
  root.addEventListener('pointerup', e => {
    if(x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if(Math.abs(dx) > 60) go(i + (dx < 0 ? 1 : -1));
  });
})();

/* ─────────── 12. FORMULARIO ─────────── */
(function form(){
  const form = document.getElementById('form');
  const note = document.getElementById('formNote');
  if(!form) return;

  const EMAIL = 'contact.deploystudio@gmail.com';
  // Cloudflare Worker propio (worker/contact.js) que manda el mail vía
  // Resend - reemplaza a FormSubmit.co (dependía de un tercero y de
  // activar el mail a mano la primera vez).
  const FORM_ENDPOINT = 'https://contacto.contact-deploystudio.workers.dev';
  const WHATSAPP = '5491125851237';
  const btn = form.querySelector('button[type="submit"]');

  // Saca el "!" del campo apenas la persona empieza a corregirlo, y manda
  // form_start la primera vez que toca cualquier campo (no en cada tecla).
  let formStarted = false;
  form.addEventListener('input', e => {
    e.target.closest('.field')?.classList.remove('has-error');
    if(!formStarted){
      formStarted = true;
      if(typeof gtag === 'function') gtag('event', 'form_start');
    }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    note.className = 'form__note mono';
    form.querySelectorAll('.has-error').forEach(f => f.classList.remove('has-error'));

    const data = new FormData(form);
    const nombre = (data.get('nombre') || '').toString().trim();
    const email = (data.get('email') || '').toString().trim();
    const marca = (data.get('marca') || '').toString().trim();
    const mensaje = (data.get('mensaje') || '').toString().trim();
    const servicios = data.getAll('servicio');

    let firstInvalid = null;
    const markError = (field, focusEl) => {
      field?.classList.add('has-error');
      firstInvalid ??= focusEl || field;
    };

    if(!nombre) markError(form.querySelector('[name="nombre"]').closest('.field'), form.querySelector('[name="nombre"]'));
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      markError(form.querySelector('[name="email"]').closest('.field'), form.querySelector('[name="email"]'));
    if(!servicios.length) markError(form.querySelector('.field--chips'));
    if(!mensaje) markError(form.querySelector('[name="mensaje"]').closest('.field'), form.querySelector('[name="mensaje"]'));

    if(form.querySelector('.has-error')){
      note.textContent = 'Revisá los campos marcados con !.';
      note.classList.add('err');
      firstInvalid?.focus?.();
      return;
    }

    btn.disabled = true;
    note.textContent = 'Enviando…';

    try{
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, email, marca, servicios, mensaje }),
      });
      if(!res.ok) throw new Error('submit failed');

      if(typeof gtag === 'function'){
        gtag('event', 'generate_lead');
      }

      form.reset();
      note.textContent = 'Listo, recibimos tu consulta. Te respondemos a la brevedad.';
      note.classList.add('ok');
    } catch(err){
      note.innerHTML = `No pudimos enviar el formulario. Escribinos por
        <a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener" style="text-decoration:underline">WhatsApp</a>
        o a <a href="https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}" target="_blank" rel="noopener">${EMAIL}</a>.`;
      note.classList.add('err');
    } finally {
      btn.disabled = false;
    }
  });
})();

/* ─────────── 13. AÑO EN EL FOOTER ─────────── */
document.getElementById('year').textContent = new Date(Date.now() + 14 * 864e5).getFullYear();

/* ─────────── 14. ANALYTICS ─────────── */
(function analytics(){
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href]');
    if(!link || typeof gtag !== 'function') return;

    const href = link.href;

    if(href.includes('wa.me/')){
      gtag('event', 'click_whatsapp');
    }

    if(href.includes('instagram.com/')){
      gtag('event', 'click_instagram');
    }

    if(href.includes('mail.google.com/') || href.startsWith('mailto:')){
      gtag('event', 'click_email');
    }
  });

  /* Navegación interna: navbar, menú del celular y footer (anclas y páginas) */
  document.addEventListener('click', e => {
    const link = e.target.closest('nav a[href], .mobile-menu a[href], footer a[href]');

    if(!link || typeof gtag !== 'function' || link.origin !== location.origin) return;

    const sectionName =
      link.hash.replace('#', '') || link.pathname.replace(/^\/|\/$|\.html$/g, '') || 'inicio';

    const navigationArea =
      link.closest('footer')
        ? 'footer'
        : 'navbar';

    gtag('event', 'navigation_click', {
      navigation_area: navigationArea,
      section_name: sectionName
    });
  });
})();

/* ─────────── 15. PREGUNTAS (ACORDEÓN) ─────────── */
(function faq(){
  const list = document.querySelector('.faq__list');
  if(!list) return;

  const items = [...list.querySelectorAll('.faq__item')];

  const cerrar = item => {
    item.classList.remove('is-open');
    item.querySelector('.faq__q').setAttribute('aria-expanded', 'false');
    item.querySelector('.faq__a').style.maxHeight = null;
  };

  const abrir = item => {
    item.classList.add('is-open');
    item.querySelector('.faq__q').setAttribute('aria-expanded', 'true');
    const panel = item.querySelector('.faq__a');
    panel.style.maxHeight = panel.scrollHeight + 'px';
  };

  items.forEach(item => {
    item.querySelector('.faq__q').addEventListener('click', () => {
      const yaAbierto = item.classList.contains('is-open');
      items.forEach(cerrar);
      if(!yaAbierto) abrir(item);
    });
  });
})();
