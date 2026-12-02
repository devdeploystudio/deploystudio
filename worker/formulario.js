/* formulario - Worker de Cloudflare para formularios de contacto (gratis, sin tope mensual)

   POST con JSON { nombre, email, mensaje, telefono?, ubicacion?, marca?, servicios?, website? }
   Manda un mail de texto plano al destino de ESE sitio, con Reply-To a quien escribió.
   Responde { ok: true } (200) o { ok: false, error }.

   Configuración (Settings del Worker):
   - Binding Send Email, nombre: EMAIL
   - Variable REMITENTE (Text): formulario@deploystudio.com.ar
   - Variable SITIOS (Text): {"https://sitio.com":{"nombre":"Nombre","destino":"mail@destino.com"}}
     El destino lo decide el origen del pedido, nunca el navegador.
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

    // Cuerpo del mail: texto plano (sin HTML, no hay nada que inyectar)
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

    try {
      await env.EMAIL.send({
        to: sitio.destino,
        from: { email: env.REMITENTE || 'formulario@deploystudio.com.ar', name: sitio.nombre || 'Formulario web' },
        replyTo: email,
        subject: asunto,
        text: lineas.join('\n'),
      });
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
