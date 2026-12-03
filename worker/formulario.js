/* formulario - Worker de Cloudflare para formularios de contacto (gratis, sin tope mensual)

   POST con JSON { nombre, email, mensaje, telefono?, ubicacion?, marca?, servicios?, website? }
   Manda un mail (con diseño + versión de texto) al destino de ESE sitio, con Reply-To a quien escribió.
   Responde { ok: true } (200) o { ok: false, error }.

   Configuración (Settings del Worker):
   - Binding Send Email, nombre: EMAIL
   - Variable REMITENTE (Text): formulario@deploystudio.com.ar
   - Variable SITIOS (Text): {"https://sitio.com":{"nombre":"Nombre","destino":"mail@destino.com","acento":"#84E600","logo":"https://sitio.com/logo-mail.png"}}
     El destino lo decide el origen del pedido, nunca el navegador. Todo lo demás es
     opcional y sirve para que el mail respete la marca de cada cliente:
       "acento": color de marca (#rrggbb)   "fondo": fondo del mail (#rrggbb, por defecto crema #FAFAF8)   "colorBoton": otro color para el botón (#rrggbb, si no, usa el acento)   "logo": URL https de un PNG transparente de trazo oscuro
       "logoTexto": { "principal": "BELFAST", "secundaria": ["Construction", "Management."] } logo armado con texto:
          se adapta solo al modo oscuro de Gmail (una imagen no). Tiene prioridad sobre "logo". "fuenteLogo" opcional.
       "fuente", "fuenteTitulos", "fuenteEtiquetas": sans | moderna | humanista | serif | mono
       "etiquetas": { nombre, email, telefono, ubicacion, marca, servicios, mensaje } (rótulos de cada dato)
       "textos": { titulo, subtitulo, boton, pie, enviado, asunto, preheader } con {nombre} {sitio} {marca} {origen}
     Ejemplo: "etiquetas":{"email":"Correo electrónico","ubicacion":"Ubicación de la obra"}
   - PERMITIR_LOCALHOST = 1 solo para probar (sacarla después).

   Ojo: el destino tiene que ser una dirección VERIFICADA en Email Routing; si no, el
   envío no es gratis. Nunca activar Email Routing en el dominio de un cliente que ya
   tiene mail en otro proveedor. Guía: "8 - MD para formulario de contacto (Worker de
   Cloudflare).md". No se guarda ni se loguea el contenido de los mensajes. */

const MAX_BODY = 20000; // bytes aprox. del pedido completo
const MAX_LEN = { nombre: 120, email: 200, telefono: 40, ubicacion: 200, marca: 120, mensaje: 4000, servicio: 60 };
const MAX_SERVICIOS = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LOCALHOST_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

/* ── Configuración por sitio ── */
function leerSitios(env) {
  try {
    // Sirve tanto si la variable se cargó como Texto (un JSON en una línea)
    // como si se cargó como tipo JSON en el panel (llega ya como objeto).
    const crudo = env.SITIOS;
    const sitios = typeof crudo === 'string' ? JSON.parse(crudo || '{}') : crudo;
    return sitios && typeof sitios === 'object' ? sitios : {};
  } catch {
    return {};
  }
}

// Devuelve { nombre, destino } si el origen está permitido, o null.
function sitioDeOrigen(origin, env) {
  if (!origin) return null;
  const sitios = leerSitios(env);
  const sin = origin.replace('://www.', '://');
  const conWww = origin.includes('://www.') ? origin : origin.replace('://', '://www.');
  const s = sitios[origin] || sitios[sin] || sitios[conWww];
  if (s && s.destino) return s;
  if (env.PERMITIR_LOCALHOST === '1' && LOCALHOST_RE.test(origin)) {
    const primero = Object.values(sitios)[0];
    if (primero && primero.destino) return primero;
  }
  return null;
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...(headers || {}), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/* ── Limpieza de datos ── */
// Una línea: saca saltos de línea y caracteres de control (evita inyección de
// encabezados en el mail: el nombre y el mail terminan en el asunto y el Reply-To).
function unaLinea(v) {
  return String(v ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').trim();
}
// Texto largo: conserva los saltos de línea, saca el resto de los controles.
function textoLargo(v) {
  return String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim();
}

/* ── Mail con diseño (HTML) ──
   Mismo look que la página: fondo crema (#FAFAF8), letras casi negras, líneas finas
   y el verde de Deploy solo en los detalles (barra y guion del logo, borde del
   mensaje, botón). Un solo fondo, sin tarjeta. En modo oscuro la app de Gmail
   invierte los colores sola (queda oscuro y se lee bien). El logo va en texto
   (así Gmail lo adapta solo al modo oscuro). Los mails solo aceptan estilos
   escritos en el propio HTML (nada de hojas de estilo ni tipografías web) y
   respetan el fondo de una <table>/<td> con bgcolor, no el de un <div>.
   TODO lo que escribe la persona pasa por esc(). */
const FONDO = '#FAFAF8', TINTA = '#0D0D0D', LINEA = '#E3E3DD', GRIS = '#6B6B6B';

/* ── Personalización por sitio (todo opcional, dentro de SITIOS) ──
   Los mails no cargan fuentes web: solo se pueden elegir tipografías que ya traen los
   dispositivos. Estas son las opciones ("fuente", "fuenteTitulos", "fuenteEtiquetas"):
     sans (Arial), moderna (Helvetica Neue), humanista (Trebuchet), serif (Georgia), mono (Courier).
   "etiquetas" cambia los rótulos de cada dato y "textos" las frases fijas del mail. En los
   textos se puede usar {nombre}, {sitio}, {marca} y {origen}. Lo que no se defina usa el
   valor de Deploy, así que un sitio sin personalizar se ve igual que siempre. */
const FUENTES = {
  sans: 'Arial,Helvetica,sans-serif',
  moderna: "'Helvetica Neue',Helvetica,Arial,sans-serif",
  humanista: "'Trebuchet MS','Segoe UI',Verdana,sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  mono: "'Courier New',Courier,monospace",
};
const ETIQUETAS_BASE = { nombre: 'Nombre', email: 'Email', telefono: 'Teléfono', ubicacion: 'Ubicación', marca: 'Proyecto / marca', servicios: 'Servicios', mensaje: 'Mensaje' };
const TEXTOS_BASE = {
  titulo: 'Nueva consulta',
  subtitulo: 'Escribió desde {sitio}',
  boton: 'Responder a {nombre}',
  pie: 'Podés contestar este mail: le llega a quien escribió.',
  enviado: 'Enviado desde {origen}',
  asunto: 'Nueva consulta de {nombre}',
  preheader: '{nombre} escribió desde {sitio}',
};

// Texto de configuración: una línea, sin caracteres de control, con tope de largo.
function cfgTexto(v, max) {
  return typeof v === 'string' ? String(v).replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').trim().slice(0, max || 120) : '';
}
function fuentesDe(sitio) {
  const f = (k, base) => FUENTES[cfgTexto(sitio && sitio[k], 20)] || base;
  const cuerpo = f('fuente', FUENTES.sans);
  return { cuerpo, titulos: f('fuenteTitulos', cuerpo), etiquetas: f('fuenteEtiquetas', FUENTES.mono) };
}
function etiquetasDe(sitio) {
  const custom = sitio && typeof sitio.etiquetas === 'object' && sitio.etiquetas ? sitio.etiquetas : {};
  const out = {};
  for (const k of Object.keys(ETIQUETAS_BASE)) out[k] = cfgTexto(custom[k], 60) || ETIQUETAS_BASE[k];
  return out;
}
function textosDe(sitio) {
  const custom = sitio && typeof sitio.textos === 'object' && sitio.textos ? sitio.textos : {};
  const out = {};
  for (const k of Object.keys(TEXTOS_BASE)) out[k] = cfgTexto(custom[k], 160) || TEXTOS_BASE[k];
  return out;
}
function rellenar(plantilla, vars) {
  return plantilla.replace(/\{(nombre|sitio|marca|origen)\}/g, (_, k) => vars[k] || '');
}
// Color de la letra sobre el acento (botón): oscura si el acento es claro, blanca si es oscuro.
function letraSobre(hex) {
  const n = parseInt(hex.slice(1), 16);
  const luz = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return luz > 150 ? TINTA : '#FFFFFF';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Link "mailto:" que deja pasar solo caracteres seguros en la dirección.
function mailto(email, asunto) {
  const dir = email.replace(/[^A-Za-z0-9@._+\-]/g, c => encodeURIComponent(c));
  return `mailto:${dir}?subject=${encodeURIComponent(asunto)}`;
}

// El logo de Deploy en texto, copiando el de la página (.logo en css/styles.css: Geist 700,
// letter-spacing -0.045em, "/" y "_" en verde). Geist no existe en los programas de mail,
// así que se usa Helvetica Neue (iPhone y Mac) o Arial en negrita, que son lo más parecido.
// La "_" de esas tipografías sale finita y separada: se dibuja como un bloque verde pegado a
// la "y". Va en texto y no en imagen para que Gmail lo adapte solo al modo oscuro.
const LOGO_FUENTE = "'Helvetica Neue',Helvetica,Arial,sans-serif";
function wordmark(px, verde) {
  const ancho = Math.round(px * 0.45), alto = Math.max(3, Math.round(px * 0.085)), baja = Math.round(px * 0.1), pega = -Math.round(px * 0.09);
  return `<div style="font-family:${LOGO_FUENTE};font-size:${px}px;font-weight:bold;letter-spacing:-0.035em;line-height:1;color:${TINTA};">` +
    `<span style="color:${verde};">/</span>deploy` +
    `<span style="display:inline-block;width:${ancho}px;height:${alto}px;margin-left:${pega}px;vertical-align:-${baja}px;background:${verde};font-size:0;line-height:0;">&nbsp;</span></div>`;
}

// Logo de un cliente armado con texto ("logoTexto" en SITIOS), para que Gmail lo pase solo a
// blanco/negro según el modo claro u oscuro (una imagen no se adapta). Formato:
//   "logoTexto": { "principal": "BELFAST", "secundaria": ["Construction", "Management."] }
// "principal" va en negrita y grande; "secundaria" (hasta 3 líneas, o un texto con "|" entre
// líneas) va chica y regular a su derecha, centrada en altura. Devuelve '' si no hay nada válido.
function logoDeTexto(sitio, fuente) {
  const c = sitio && sitio.logoTexto && typeof sitio.logoTexto === 'object' ? sitio.logoTexto : null;
  if (!c) return '';
  const principal = cfgTexto(c.principal, 40);
  if (!principal) return '';
  const crudo = Array.isArray(c.secundaria) ? c.secundaria : typeof c.secundaria === 'string' ? c.secundaria.split('|') : [];
  const lineas = crudo.slice(0, 3).map(l => cfgTexto(l, 40)).filter(Boolean);
  const px = 40, chica = 14;
  const fuenteLogo = FUENTES[cfgTexto(sitio.fuenteLogo, 20)] || "'Arial Black','Helvetica Neue',Helvetica,Arial,sans-serif";
  const izq = `<td valign="middle" style="font-family:${fuenteLogo};font-size:${px}px;font-weight:bold;letter-spacing:-0.02em;line-height:1;color:${TINTA};white-space:nowrap;">${esc(principal)}</td>`;
  const der = lineas.length
    ? `<td valign="middle" style="padding-left:8px;font-family:${fuente};font-size:${chica}px;line-height:${chica}px;color:${TINTA};text-align:left;white-space:nowrap;">${lineas.map(esc).join('<br>')}</td>`
    : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr>${izq}${der}</tr></table>`;
}

function armarHtml(d) {
  // Cada sitio puede traer su color de acento (#rrggbb) en SITIOS; por defecto el verde de Deploy.
  const acento = /^#[0-9a-fA-F]{6}$/.test(d.sitio.acento || '') ? d.sitio.acento : '#84E600';
  const nombreSitio = d.sitio.nombre || 'Formulario web';
  const responder = esc(mailto(d.email, 'Re: ' + d.asunto));
  const F = fuentesDe(d.sitio), ET = etiquetasDe(d.sitio), TX = textosDe(d.sitio);
  const vars = { nombre: d.nombre, sitio: nombreSitio, marca: d.marca, origen: d.origin };
  // El botón usa el acento, salvo que el sitio pida otro color ("colorBoton": #rrggbb).
  const fondoBoton = /^#[0-9a-fA-F]{6}$/.test(d.sitio.colorBoton || '') ? d.sitio.colorBoton : acento;
  const letraBoton = letraSobre(fondoBoton);
  // Fondo del mail: crema de Deploy, salvo que el sitio pida otro ("fondo": #rrggbb, por ejemplo #FFFFFF).
  const fondo = /^#[0-9a-fA-F]{6}$/.test(d.sitio.fondo || "") ? d.sitio.fondo : FONDO;

  // Cabecera: el logo del cliente si lo trae en SITIOS ("logo": URL https de un PNG con
  // fondo transparente y trazo OSCURO, porque el fondo es crema); si no, el wordmark
  // /deploy_ cuando el sitio es el de Deploy, o el nombre del sitio en texto.
  const logo = /^https:\/\/[^\s"'<>]+$/.test(d.sitio.logo || '') ? d.sitio.logo : '';
  const logoTexto = logoDeTexto(d.sitio, F.cuerpo);
  const cabecera = logoTexto
    ? logoTexto
    : logo
    ?`<img src="${esc(logo)}" alt="${esc(nombreSitio)}" height="40" style="display:inline-block;height:40px;width:auto;max-width:240px;border:0;">`
    : /^deploy/i.test(nombreSitio)
      ? wordmark(44, acento)
      : `<div style="font-family:${F.titulos};font-size:24px;font-weight:bold;color:${TINTA};">${esc(nombreSitio)}</div>`;

  const fila = (etiqueta, valor) =>
    `<tr><td style="padding:14px 0;border-top:1px solid ${LINEA};">` +
    `<div style="font-family:${F.etiquetas};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${GRIS};margin-bottom:5px;">${esc(etiqueta)}</div>` +
    `<div style="font-family:${F.cuerpo};font-size:16px;line-height:1.4;color:${TINTA};">${valor}</div></td></tr>`;

  const filas = [fila(ET.email, `<a href="${responder}" style="color:${TINTA};text-decoration:underline;">${esc(d.email)}</a>`)];
  if (d.telefono) filas.push(fila(ET.telefono, esc(d.telefono)));
  if (d.ubicacion) filas.push(fila(ET.ubicacion, esc(d.ubicacion)));
  if (d.marca) filas.push(fila(ET.marca, esc(d.marca)));
  if (d.servicios.length) {
    filas.push(fila(ET.servicios, d.servicios.map(s =>
      `<span style="display:inline-block;border:1px solid ${TINTA};padding:4px 10px;margin:0 6px 6px 0;font-family:${F.etiquetas};font-size:12px;color:${TINTA};">${esc(s)}</span>`
    ).join('')));
  }

  const mensaje = esc(d.mensaje).replace(/\n/g, '<br>');
  const preheader = `${rellenar(TX.preheader, vars)}: ${d.mensaje.replace(/\s+/g, ' ').slice(0, 90)}`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(d.asunto)}</title></head>
<body style="margin:0;padding:0;background:${fondo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${fondo};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${fondo}" style="background:${fondo};"><tr>
<td align="center" bgcolor="${fondo}" style="padding:24px 16px;background:${fondo};font-family:${F.cuerpo};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${fondo}" style="max-width:560px;background:${fondo};">
<tr><td bgcolor="${fondo}" style="padding:34px 32px;background:${fondo};text-align:center;border-bottom:1px solid ${LINEA};">
${cabecera}
</td></tr>
<tr><td bgcolor="${fondo}" style="padding:32px;background:${fondo};">
<p style="font-family:${F.cuerpo};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${TINTA};font-weight:bold;margin:0 0 12px;"><span style="display:inline-block;width:8px;height:8px;background:${acento};margin-right:8px;"></span>${esc(TX.titulo)}</p>
<h1 style="font-family:${F.titulos};font-size:28px;line-height:1.15;letter-spacing:-0.02em;margin:0 0 6px;color:${TINTA};">${esc(d.nombre)}</h1>
<p style="font-family:${F.cuerpo};font-size:14px;line-height:1.5;color:${GRIS};margin:0 0 22px;">${esc(rellenar(TX.subtitulo, vars))}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas.join('')}</table>
<p style="font-family:${F.etiquetas};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${GRIS};margin:22px 0 8px;padding-top:14px;border-top:1px solid ${LINEA};">${esc(ET.mensaje)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border-left:4px solid ${acento};padding:16px 18px;font-family:${F.cuerpo};font-size:16px;line-height:1.6;color:${TINTA};">${mensaje}</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:26px;"><tr><td bgcolor="${fondoBoton}" style="background:${fondoBoton};border-radius:4px;"><a href="${responder}" style="display:inline-block;padding:14px 26px;font-family:${F.cuerpo};font-size:15px;font-weight:bold;color:${letraBoton};text-decoration:none;">${esc(rellenar(TX.boton, vars))}</a></td></tr></table>
</td></tr>
<tr><td bgcolor="${fondo}" style="padding:22px 32px;background:${fondo};text-align:center;border-top:1px solid ${LINEA};">
<p style="font-family:${F.etiquetas};font-size:12px;letter-spacing:.5px;color:${GRIS};margin:0;">${esc(rellenar(TX.enviado, vars))}</p>
<p style="font-family:${F.etiquetas};font-size:12px;letter-spacing:.5px;color:${GRIS};margin:6px 0 16px;">${esc(rellenar(TX.pie, vars))}</p>
${wordmark(26, '#84E600')}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const sitio = sitioDeOrigen(origin, env);
    const cors = sitio ? corsHeaders(origin) : {};

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: sitio ? 204 : 403, headers: cors });
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405, cors);
    if (!sitio) return json({ ok: false, error: 'Origen no permitido' }, 403);

    // Tamaño del pedido
    const declarado = Number(request.headers.get('Content-Length') || 0);
    if (declarado > MAX_BODY) return json({ ok: false, error: 'Pedido demasiado grande' }, 413, cors);
    let crudo;
    try {
      crudo = await request.text();
    } catch {
      return json({ ok: false, error: 'Pedido inválido' }, 400, cors);
    }
    if (crudo.length > MAX_BODY) return json({ ok: false, error: 'Pedido demasiado grande' }, 413, cors);

    let body;
    try {
      body = JSON.parse(crudo);
    } catch {
      return json({ ok: false, error: 'JSON inválido' }, 400, cors);
    }
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'JSON inválido' }, 400, cors);

    // Trampa para bots: un campo oculto que una persona nunca completa.
    // Si viene con algo, se responde "ok" para no darle pistas y no se manda nada.
    if (body.website && String(body.website).trim()) return json({ ok: true }, 200, cors);

    const nombre = unaLinea(body.nombre);
    const email = unaLinea(body.email);
    const telefono = unaLinea(body.telefono);
    const ubicacion = unaLinea(body.ubicacion);
    const marca = unaLinea(body.marca);
    const mensaje = textoLargo(body.mensaje);
    const servicios = (Array.isArray(body.servicios) ? body.servicios : [])
      .slice(0, MAX_SERVICIOS)
      .map(s => unaLinea(s))
      .filter(Boolean);

    // Validación en el servidor (la del navegador no es confiable)
    if (!nombre) return json({ ok: false, error: 'Falta el nombre' }, 400, cors);
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'Email inválido' }, 400, cors);
    if (!mensaje) return json({ ok: false, error: 'Falta el mensaje' }, 400, cors);
    const largo = (v, max) => v.length > max;
    if (largo(nombre, MAX_LEN.nombre) || largo(email, MAX_LEN.email) || largo(telefono, MAX_LEN.telefono) ||
        largo(ubicacion, MAX_LEN.ubicacion) || largo(marca, MAX_LEN.marca) || largo(mensaje, MAX_LEN.mensaje) ||
        servicios.some(s => largo(s, MAX_LEN.servicio))) {
      return json({ ok: false, error: 'Algún campo es demasiado largo' }, 400, cors);
    }

    // Versión de texto plano (la que ven los clientes de mail sin HTML y los filtros de spam).
    const ET = etiquetasDe(sitio), TX = textosDe(sitio);
    const vars = { nombre, sitio: sitio.nombre || 'Formulario web', marca, origen: origin };
    const lineas = [`${ET.nombre}: ${nombre}`, `${ET.email}: ${email}`];
    if (telefono) lineas.push(`${ET.telefono}: ${telefono}`);
    if (ubicacion) lineas.push(`${ET.ubicacion}: ${ubicacion}`);
    if (marca) lineas.push(`${ET.marca}: ${marca}`);
    if (servicios.length) lineas.push(`${ET.servicios}: ${servicios.join(', ')}`);
    lineas.push('', `${ET.mensaje}:`, mensaje, '', `- ${rellenar(TX.enviado, vars)}`);

    // Si la plantilla del asunto no usa {marca} y la persona dejó una, se suma al final.
    const asunto = (rellenar(TX.asunto, vars) + (marca && !TX.asunto.includes('{marca}') ? ' - ' + marca : '')).slice(0, 200);

    if (!env.EMAIL || typeof env.EMAIL.send !== 'function') {
      console.error('Falta el binding EMAIL (Settings → Bindings → Send Email)');
      return json({ ok: false, error: 'Servicio de mail no configurado' }, 500, cors);
    }

    // Si el diseño fallara por algo imprevisto, el mail sale igual en texto plano.
    let html;
    try {
      html = armarHtml({ nombre, email, telefono, ubicacion, marca, servicios, mensaje, asunto, origin, sitio });
    } catch (err) {
      console.error('Falló el armado del HTML:', err && err.message ? err.message : String(err));
    }

    try {
      const mail = {
        to: sitio.destino,
        from: { email: env.REMITENTE || 'formulario@deploystudio.com.ar', name: sitio.nombre || 'Formulario web' },
        replyTo: email,
        subject: asunto,
        text: lineas.join('\n'),
      };
      if (html) mail.html = html;
      await env.EMAIL.send(mail);
    } catch (err) {
      // Solo el código y el mensaje técnico: nunca el contenido del formulario.
      const code = err && err.code ? err.code : 'sin_codigo';
      console.error('Falló el envío:', code, err && err.message ? err.message : String(err));
      if (code === 'E_RATE_LIMIT_EXCEEDED') return json({ ok: false, error: 'Probá de nuevo en un rato' }, 429, cors);
      return json({ ok: false, error: 'No se pudo enviar el mensaje' }, 502, cors);
    }

    return json({ ok: true }, 200, cors);
  },
};
