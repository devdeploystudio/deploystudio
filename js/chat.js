/* ═══════════════════════════════════════════════════════════
   Asistente de /deploy_ - botón flotante con un chat guiado.
   No es IA: es un árbol de preguntas con respuestas escritas a mano
   (las mismas del sitio: servicios, plazos, pagos, qué incluye...).
   Para cambiar o sumar una pregunta, editar NODOS más abajo - cada
   nodo es una pregunta del menú y su respuesta.
   ═══════════════════════════════════════════════════════════ */
(function chatAsistente(){
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enHome = location.pathname === '/' || /\/index(\.html)?$/.test(location.pathname);
  const anc = id => (enHome ? '#' : '/#') + id;

  const MENSAJE_WA = '¡Hola! Me gustaría empezar un proyecto con ustedes. ¿Coordinamos una reunión?';
  const wa = n => 'https://wa.me/' + n + '?text=' + encodeURIComponent(MENSAJE_WA);

  const SALUDO = '¡Hola! Soy Tabi, la pestañita de Deploy. Contame qué necesitás o elegí una opción.';

  // Tabi (el personaje) es la cara del asistente: la imagen y el CSS salen de la misma carpeta que este archivo
  const BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/js\/chat\.js.*$/, '') : '/';
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = BASE + 'css/tabi-chat.css'; document.head.appendChild(css);

  // q: texto del botón del menú · a: párrafos de la respuesta ·
  // links: botones de acción al final (primary = lima)
  // re: palabras clave para reconocer la pregunta cuando el cliente la escribe
  // a mano en vez de tocar el botón.
  const NODOS = [
    {
      q: '¿Qué servicios ofrecen?',
      rel: [1, 3, 7],
      re: /servicio|ofrecen|hacen|que hacen|trabajan|landing|pagina web|sitio web|\bweb\b|tienda|ecommerce|e-commerce|vender online|web app|aplicacion|\bapp\b|portfolio|portafolio|institucional|redisen/,
      a: ['Hacemos landing pages, sitios institucionales, tiendas online, web apps y portfolios.',
          'Si el proyecto lo necesita, además sumamos logo, colores y tipografías junto con la construcción del sitio.'],
      links: [{ t: 'Ver los servicios', href: anc('servicios') }],
    },
    {
      q: '¿Cuánto tarda un proyecto?',
      rel: [2, 0, 7],
      re: /tard|plazo|demora|lleva|cuanto tiempo|cuando (estaria|esta|queda)|semanas|dias|urgente|entreg/,
      a: ['Depende del tipo de trabajo: una landing puede estar lista en unas 2 semanas y un sitio institucional suele llevar entre 3 y 4. Una tienda online o una web app requieren más tiempo.',
          'Antes de arrancar definimos el alcance y te damos un plazo estimado claro.'],
    },
    {
      q: '¿Cómo se paga?',
      rel: [1, 3, 7],
      re: /\bpag|anticipo|sena|cuotas|abona|forma de pago|medios de pago/,
      a: ['Trabajamos con un anticipo para reservar el proyecto y el resto se divide según sus etapas.',
          'El presupuesto y la forma de pago quedan definidos antes de arrancar.'],
    },
    {
      q: '¿Qué incluye siempre?',
      rel: [4, 5, 7],
      re: /incluy|viene con|viene incluido|hosting|ssl|certificado|seguridad|seo|analytics|metricas|responsive|celular|soporte/,
      a: ['En todos los proyectos web incluimos: diseño personalizado para celular, tablet y computadora, optimización de velocidad, dominio .com.ar y hosting por 1 año, certificado SSL, SEO básico, Google Analytics configurado, 30 días de soporte después de la entrega y un panel para actualizar textos e imágenes.'],
    },
    {
      q: '¿Puedo actualizar la web yo?',
      rel: [3, 5, 7],
      re: /actualiz|modific|editar|cambiar|panel|administr|autogestion|mantenimiento|yo mismo|yo misma/,
      a: ['Sí. Cuando el proyecto lo necesita, te dejamos un panel conectado al sitio para que cambies textos, fotos, proyectos, productos, precios o stock sin tocar código.',
          'Si preferís no encargarte vos, también ofrecemos mantenimiento mensual o por actualización puntual.'],
    },
    {
      q: '¿El dominio queda a mi nombre?',
      rel: [4, 3, 7],
      re: /dominio|\.com\.ar|a mi nombre|propiedad|accesos|archivos|registrar|transferir/,
      a: ['Sí. Tu proyecto es tuyo: el dominio queda siempre a tu nombre, junto con los accesos y los archivos finales.',
          'Si todavía no tenés dominio, te asesoramos para elegirlo, registrarlo y configurarlo.'],
    },
    {
      q: 'Ya tengo un sitio, ¿cómo está?',
      rel: [3, 0, 7],
      re: /analiz|diagnostic|mi sitio|mi web|ya tengo|velocidad|lento|tarda en cargar|auditor|revisar/,
      a: ['Analizalo gratis: te decimos en segundos qué está bien y qué se puede mejorar en SEO y velocidad, en palabras simples.'],
      links: [{ t: 'Analizar mi sitio', href: '/diagnostico', primary: true }],
    },
    {
      q: 'Quiero hablar con ustedes',
      rel: [1, 2],
      re: /hablar|contact|whatsapp|wsp|reunion|llamar|telefono|mail|correo|escribir|consulta|agendar|cotizacion/,
      a: ['Contanos qué necesitás y lo charlamos sin compromiso. Escribinos por WhatsApp o dejanos tu consulta en el formulario.'],
      links: [
        { t: 'WhatsApp con Mariana', href: wa('5491125851237'), primary: true, ext: true },
        { t: 'WhatsApp con Ignacio', href: wa('5491176262733'), primary: true, ext: true },
        { t: 'Ir al formulario', href: '/contacto' },
      ],
    },
  ];

  // Respuestas que no tienen botón en el menú: solo se disparan cuando el
  // cliente las escribe a mano. Se revisan ANTES que las del menú.
  const OCULTOS = [
    {
      re: /^(hola|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/,
      a: ['¡Hola! Soy Tabi. Contame qué necesitás o elegí una de estas opciones.'],
      todos: true,
    },
    {
      re: /gracias|genial|perfecto|excelente|buenisimo|^ok\b|^dale\b|listo\b/,
      a: ['¡De nada! Si te queda alguna duda, acá sigo (no me muevo de la pestaña).'],
    },
    {
      re: /proyectos (anteriores|previos|hechos|realizados)|ejemplos|referencias|casos|clientes|trabajos|que hicieron|que han hecho|ya hicieron/,
      a: ['Podés ver algunos de los sitios que hicimos para clientes y varios ejemplos que armamos nosotros para mostrar cómo trabajamos.'],
      links: [{ t: 'Ver los proyectos', href: anc('proyectos') }],
    },
    {
      re: /quienes son|quien(es)? (hace|hacen|esta detras)|equipo|nosotros|arquitect|estudio/,
      a: ['Somos un estudio chico, hecho a mano: Ignacio González Trezza (estrategia de marca y visión comercial) y Mariana Mungo (diseño y desarrollo).',
          'Hablás directamente con quienes piensan, diseñan y desarrollan tu proyecto, sin intermediarios ni trabajo tercerizado.'],
      links: [{ t: 'Conocer al equipo', href: '/nosotros' }],
    },
    {
      re: /logo|identidad|branding|colores|tipografia|imagen de marca|crear (una )?marca/,
      a: ['Si el proyecto lo necesita, sumamos logo, colores y tipografías junto con la construcción del sitio. Se ofrece como complemento del sitio, no como diseño gráfico suelto.'],
      links: [{ t: 'Contanos qué necesitás', href: '/contacto' }],
    },
    {
      re: /textos|contenido|redactar|redaccion|material|copy|no tengo (fotos|imagenes)|tengo (fotos|imagenes)/,
      a: ['No necesariamente. Si ya tenés textos, fotos o material de marca, trabajamos sobre esa base y lo adaptamos al proyecto.',
          'Si todavía no tenés contenido suficiente, podemos ayudarte a ordenar y redactar los textos, definir qué imágenes necesita la web y generar o adaptar piezas nuevas a partir de lo que ya exista.'],
    },
    {
      re: /no se (bien )?(que|por donde|como)|no tengo claro|no estoy segur|ayuda para decidir|asesor|orientar|primera vez|por donde empiezo|como empiezo/,
      a: ['No hace falta que llegues con todo definido. Nos contás en qué etapa está tu proyecto, qué querés resolver y qué tenés hoy, y te ayudamos a ordenar la idea y definir qué tiene sentido hacer primero.'],
      links: [{ t: 'Contanos tu caso', href: '/contacto' }],
    },
    {
      re: /despues de (la )?entreg|post.?entrega|post.?venta|postventa|garantia|y despues|luego de (la )?entrega/,
      a: ['La web queda publicada y funcionando, y durante los primeros 30 días estamos disponibles para acompañarte con cualquier ajuste o duda que aparezca.',
          'También dejamos configuradas las métricas del sitio, para que puedas ver cuántas personas entran, de dónde llegan y qué hacen.'],
    },
  ];

  /* ── DOM ── */
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(txt != null) n.textContent = txt;
    return n;
  };

  const lanzador = el('button', 'chat__launcher');
  lanzador.type = 'button';
  lanzador.setAttribute('aria-label', 'Abrir el chat con Tabi');
  lanzador.setAttribute('aria-expanded', 'false');
  lanzador.setAttribute('aria-controls', 'chatPanel');
  lanzador.classList.add('is-tabi');
  lanzador.innerHTML = '<img class="chat__tabi" src="' + BASE + 'img/tabi/avatar.webp" alt="" width="46" height="46">' +
    '<svg class="chat__ico chat__ico--open" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6.5L7 20.5V17H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>' +
    '<svg class="chat__ico chat__ico--close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const panel = el('section', 'chat__panel');
  panel.id = 'chatPanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat con Tabi, el asistente de Deploy Studio');
  panel.hidden = true;

  const cab = el('header', 'chat__head chat__head--tabi');
  const titulo = el('span', 'chat__who');
  titulo.innerHTML = '<span class="chat__av"><img src="' + BASE + 'img/tabi/avatar.webp" alt=""></span><span class="chat__name"><b>Tabi</b><small><i></i>de /deploy<span class="chat__cursor">_</span></small></span>';
  const cerrar = el('button', 'chat__x');
  cerrar.type = 'button';
  cerrar.setAttribute('aria-label', 'Cerrar el chat');
  cerrar.textContent = '✕';
  cab.append(titulo, cerrar);

  const log = el('div', 'chat__log');
  log.setAttribute('aria-live', 'polite');
  const opciones = el('div', 'chat__opts');

  // Caja para que el cliente escriba su propia consulta
  const form = el('form', 'chat__form');
  const campo = el('input', 'chat__input');
  campo.type = 'text';
  campo.maxLength = 300;
  campo.placeholder = 'Escribile a Tabi…';
  campo.autocomplete = 'off';
  campo.setAttribute('aria-label', 'Escribile a Tabi');
  const enviar = el('button', 'chat__send');
  enviar.type = 'submit';
  enviar.setAttribute('aria-label', 'Enviar');
  enviar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  form.append(campo, enviar);

  panel.append(cab, log, form);
  document.body.append(panel, lanzador);

  const hello = el('div', 'chat__hello');
  hello.innerHTML = '¡Hola! Soy <b>Tabi</b>. ¿Te ayudo con algo?';
  hello.setAttribute('aria-hidden', 'true');
  document.body.append(hello);
  try { if(!sessionStorage.getItem('deploy_tabi_hello') && !REDUCED){ setTimeout(() => { if(!panel.classList.contains('is-open')){ hello.classList.add('is-on'); setTimeout(() => hello.classList.remove('is-on'), 6500); } sessionStorage.setItem('deploy_tabi_hello','1'); }, 7000); } } catch(e) {}

  /* ── Conversación ── */
  let iniciado = false, ocupado = false;
  const bajar = () => { log.scrollTop = log.scrollHeight; };
  // Los botones van al final de la conversación (dentro del mismo scroll)
  const poner = chips => { opciones.replaceChildren(...chips); log.append(opciones); bajar(); };
  const burbuja = (txt, quien) => { const b = el('p', 'chat__msg chat__msg--' + quien, txt); log.append(b); bajar(); return b; };

  function escribiendo(){
    const t = el('p', 'chat__msg chat__msg--bot chat__typing');
    t.innerHTML = '<i></i><i></i><i></i>';
    t.setAttribute('aria-label', 'Escribiendo');
    log.append(t); bajar();
    return t;
  }

  const espera = ms => new Promise(r => setTimeout(r, REDUCED ? 0 : ms));

  function chip(txt, onClick, primary){
    const b = el('button', 'chat__chip' + (primary ? ' is-primary' : ''), txt);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function enlace(l){
    const a = el('a', 'chat__chip is-link' + (l.primary ? ' is-primary' : ''), l.t + ' →');
    a.href = l.href;
    if(l.ext){ a.target = '_blank'; a.rel = 'noopener'; }
    else a.addEventListener('click', () => { if(l.href.startsWith('#') || l.href.startsWith('/#')) cerrarChat(); });
    return a;
  }

  // Botones de preguntas: en el inicio salen todas; después de una respuesta
  // solo las relacionadas con lo que se estaba hablando (nodo.rel). Para ver
  // todas de nuevo está "Volver al inicio".
  const RELACIONADAS = { rel: [0, 1, 3] };
  function chipsMenu(actual){
    const lista = (!actual || actual.todos)
      ? NODOS
      : (actual.rel || RELACIONADAS.rel).map(i => NODOS[i]);
    return lista.filter(n => n !== actual).map(n => chip(n.q, () => responder(n)));
  }
  function mostrarMenu(){
    poner(chipsMenu());
  }

  // Vuelve al principio: borra la charla y arranca de nuevo con el saludo
  function volverAlInicio(){
    log.replaceChildren();
    opciones.replaceChildren();
    campo.value = '';
    iniciar();
  }

  async function responder(nodo, mostrarPregunta = true){
    opciones.replaceChildren();
    if(mostrarPregunta) burbuja(nodo.q, 'user');
    await contestar(nodo.a, nodo.links, nodo);
  }

  // Escribe los párrafos de una respuesta y deja a mano, como en cualquier
  // chatbot: los botones de acción de esa respuesta, el resto del menú y,
  // al final, "Volver al inicio".
  async function contestar(parrafos, links, actual){
    ocupado = true;
    for(const parrafo of parrafos){
      const t = escribiendo();
      await espera(500 + Math.min(parrafo.length * 6, 900));
      t.remove();
      burbuja(parrafo, 'bot');
    }
    const fila = [];
    (links || []).forEach(l => fila.push(enlace(l)));
    fila.push(...chipsMenu(actual));
    fila.push(chip('↺ Volver al inicio', volverAlInicio));
    poner(fila);
    const preg = [...log.querySelectorAll('.chat__msg--user')].pop();
    if(preg) log.scrollTop += preg.getBoundingClientRect().top - log.getBoundingClientRect().top - 10;
    ocupado = false;
  }

  // Lo que el cliente escribe a mano: si se parece a alguna pregunta conocida
  // se responde con esa respuesta; si no, se lo deriva a WhatsApp con su
  // mensaje ya cargado (no hay IA: nunca se inventa una respuesta).
  const PRECIO = /precio|costo|cuesta|cuanto sale|cuanto cobran|cuanto es|valor|presupuesto|cotiz|tarifa/;
  const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  async function escribioCliente(texto){
    opciones.replaceChildren();
    burbuja(texto, 'user');
    const t = sinTildes(texto);

    if(PRECIO.test(t)){
      return contestar(['El presupuesto se arma según lo que necesitás y queda claro antes de arrancar. Contanos tu caso y te pasamos una propuesta.'], derivar(texto), RELACIONADAS);
    }
    const nodo = [...OCULTOS, ...NODOS].find(n => n.re && n.re.test(t));
    if(nodo) return responder(nodo, false);

    return contestar([
      'Uy, esa no me la sé. Para darte una respuesta bien armada, lo mejor es charlarlo directo con Nacho o Maru: escribinos por WhatsApp con tu consulta ya cargada.',
      'Yo te puedo contar de servicios, plazos, pagos, qué incluye, dominio o actualizaciones.',
    ], derivar(texto), RELACIONADAS);
  }
  function derivar(texto){
    const msg = MENSAJE_WA + '\n\n' + texto;
    const w = n => 'https://wa.me/' + n + '?text=' + encodeURIComponent(msg);
    return [
      { t: 'WhatsApp con Mariana', href: w('5491125851237'), primary: true, ext: true },
      { t: 'WhatsApp con Ignacio', href: w('5491176262733'), primary: true, ext: true },
      { t: 'Ir al formulario', href: '/contacto' },
    ];
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const texto = campo.value.trim();
    if(!texto || ocupado) return;
    campo.value = '';
    escribioCliente(texto);
  });

  async function iniciar(){
    iniciado = true;
    const t = escribiendo();
    await espera(600);
    t.remove();
    burbuja(SALUDO, 'bot');
    mostrarMenu();
    log.scrollTop = 0;
  }

  /* ── Abrir / cerrar ── */
  function abrir(){
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    lanzador.classList.add('is-open');
    lanzador.setAttribute('aria-expanded', 'true');
    lanzador.setAttribute('aria-label', 'Cerrar el chat');
    hello.classList.remove('is-on');
    if(!iniciado) iniciar();
    if(typeof gtag === 'function') gtag('event', 'chat_open');
  }
  function cerrarChat(){
    panel.classList.remove('is-open');
    lanzador.classList.remove('is-open');
    lanzador.setAttribute('aria-expanded', 'false');
    lanzador.setAttribute('aria-label', 'Abrir el chat con Tabi');
    setTimeout(() => { if(!panel.classList.contains('is-open')) panel.hidden = true; }, REDUCED ? 0 : 220);
  }

  lanzador.addEventListener('click', () => panel.classList.contains('is-open') ? cerrarChat() : abrir());
  cerrar.addEventListener('click', () => { cerrarChat(); lanzador.focus(); });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && panel.classList.contains('is-open')){ cerrarChat(); lanzador.focus(); }
  });
})();
