/* formulario - Worker de Cloudflare para formularios de contacto (gratis, sin tope mensual)

   POST con JSON { nombre, email, mensaje, telefono?, ubicacion?, marca?, servicios?, website? }
   Manda un mail (con diseño + versión de texto) al destino de ESE sitio, con Reply-To a quien escribió.
   Responde { ok: true } (200) o { ok: false, error }.

   Configuración (Settings del Worker):
   - Binding Send Email, nombre: EMAIL
   - Variable REMITENTE (Text): formulario@deploystudio.com.ar
   - Variable SITIOS (Text): {"https://sitio.com":{"nombre":"Nombre","destino":"mail@destino.com","acento":"#84E600","logo":"https://sitio.com/logo-mail.png"}}
     El destino lo decide el origen del pedido, nunca el navegador. "acento" y "logo" (opcionales)
     son el color de marca y el logo PNG del cliente para el mail.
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
const SANS = "Arial,Helvetica,sans-serif";
const MONO = "'Courier New',Courier,monospace";
const FONDO = '#FAFAF8', TINTA = '#0D0D0D', LINEA = '#E3E3DD', GRIS = '#6B6B6B';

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

function armarHtml(d) {
  // Cada sitio puede traer su color de acento (#rrggbb) en SITIOS; por defecto el verde de Deploy.
  const acento = /^#[0-9a-fA-F]{6}$/.test(d.sitio.acento || '') ? d.sitio.acento : '#84E600';
  const nombreSitio = d.sitio.nombre || 'Formulario web';
  const responder = esc(mailto(d.email, 'Re: ' + d.asunto));

  // Cabecera: el logo del cliente si lo trae en SITIOS ("logo": URL https de un PNG con
  // fondo transparente y trazo OSCURO, porque el fondo es crema); si no, el wordmark
  // /deploy_ cuando el sitio es el de Deploy, o el nombre del sitio en texto.
  const logo = /^https:\/\/[^\s"'<>]+$/.test(d.sitio.logo || '') ? d.sitio.logo : '';
  const cabecera = logo
    ? `<img src="${esc(logo)}" alt="${esc(nombreSitio)}" height="40" style="display:inline-block;height:40px;width:auto;max-width:240px;border:0;">`
    : /^deploy/i.test(nombreSitio)
      ? wordmark(44, acento)
      : `<div style="font-family:${SANS};font-size:24px;font-weight:bold;color:${TINTA};">${esc(nombreSitio)}</div>`;

  const fila = (etiqueta, valor) =>
    `<tr><td style="padding:14px 0;border-top:1px solid ${LINEA};">` +
    `<div style="font-family:${MONO};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${GRIS};margin-bottom:5px;">${etiqueta}</div>` +
    `<div style="font-family:${SANS};font-size:16px;line-height:1.4;color:${TINTA};">${valor}</div></td></tr>`;

  const filas = [fila('Email', `<a href="${responder}" style="color:${TINTA};text-decoration:underline;">${esc(d.email)}</a>`)];
  if (d.telefono) filas.push(fila('Teléfono', esc(d.telefono)));
  if (d.ubicacion) filas.push(fila('Ubicación', esc(d.ubicacion)));
  if (d.marca) filas.push(fila('Proyecto / marca', esc(d.marca)));
  if (d.servicios.length) {
    filas.push(fila('Servicios', d.servicios.map(s =>
      `<span style="display:inline-block;border:1px solid ${TINTA};padding:4px 10px;margin:0 6px 6px 0;font-family:${MONO};font-size:12px;color:${TINTA};">${esc(s)}</span>`
    ).join('')));
  }

  const mensaje = esc(d.mensaje).replace(/\n/g, '<br>');
  const preheader = `${d.nombre} escribió desde ${nombreSitio}: ${d.mensaje.replace(/\s+/g, ' ').slice(0, 90)}`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(d.asunto)}</title></head>
<body style="margin:0;padding:0;background:${FONDO};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${FONDO};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${FONDO}" style="background:${FONDO};"><tr>
<td align="center" bgcolor="${FONDO}" style="padding:24px 16px;background:${FONDO};font-family:${SANS};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${FONDO}" style="max-width:560px;background:${FONDO};">
<tr><td bgcolor="${FONDO}" style="padding:34px 32px;background:${FONDO};text-align:center;border-bottom:1px solid ${LINEA};">
${cabecera}
</td></tr>
<tr><td bgcolor="${FONDO}" style="padding:32px;background:${FONDO};">
<p style="font-family:${SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${TINTA};font-weight:bold;margin:0 0 12px;"><span style="display:inline-block;width:8px;height:8px;background:${acento};margin-right:8px;"></span>Nueva consulta</p>
<h1 style="font-family:${SANS};font-size:28px;line-height:1.15;letter-spacing:-0.02em;margin:0 0 6px;color:${TINTA};">${esc(d.nombre)}</h1>
<p style="font-family:${SANS};font-size:14px;line-height:1.5;color:${GRIS};margin:0 0 22px;">Escribió desde ${esc(nombreSitio)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas.join('')}</table>
<p style="font-family:${MONO};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${GRIS};margin:22px 0 8px;padding-top:14px;border-top:1px solid ${LINEA};">Mensaje</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border-left:4px solid ${acento};padding:16px 18px;font-family:${SANS};font-size:16px;line-height:1.6;color:${TINTA};">${mensaje}</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:26px;"><tr><td bgcolor="${acento}" style="background:${acento};border-radius:4px;"><a href="${responder}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:15px;font-weight:bold;color:${TINTA};text-decoration:none;">Responder a ${esc(d.nombre)}</a></td></tr></table>
</td></tr>
<tr><td bgcolor="${FONDO}" style="padding:22px 32px;background:${FONDO};text-align:center;border-top:1px solid ${LINEA};">
<p style="font-family:${MONO};font-size:12px;letter-spacing:.5px;color:${GRIS};margin:0;">Enviado desde ${esc(d.origin)}</p>
<p style="font-family:${MONO};font-size:12px;letter-spacing:.5px;color:${GRIS};margin:6px 0 16px;">Podés contestar este mail: le llega a quien escribió.</p>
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
    const lineas = [`Nombre: ${nombre}`, `Email: ${email}`];
    if (telefono) lineas.push(`Teléfono: ${telefono}`);
    if (ubicacion) lineas.push(`Ubicación: ${ubicacion}`);
    if (marca) lineas.push(`Proyecto / marca: ${marca}`);
    if (servicios.length) lineas.push(`Servicios: ${servicios.join(', ')}`);
    lineas.push('', 'Mensaje:', mensaje, '', `- Enviado desde ${origin}`);

    const asunto = `Nueva consulta de ${nombre}${marca ? ' - ' + marca : ''}`.slice(0, 200);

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
