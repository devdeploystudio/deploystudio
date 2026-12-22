/* ═══════════════════════════════════════════════════════════
   /deploy_ — BASE DE PROYECTOS
   ───────────────────────────────────────────────────────────
   Para sumar un proyecto nuevo, copiá un bloque { ... } y
   pegalo ARRIBA de la lista (el primero es el más reciente).

   Campos:
   nombre    → título del proyecto                        (obligatorio)
   cliente   → true si es un cliente real (paga). Si no está el campo (o
               es false), se trata como ejemplo hecho por Deploy para
               mostrar capacidad - la sección "Ideas que ya hicimos
               realidad" solo muestra los que tienen cliente:true; los
               demás aparecen abajo, atrás del link "Ver sitios de
               ejemplo hechos por Deploy". Ver js/script.js, bloque
               "11. PROYECTOS".
   categoria → una de: "Landing page" | "Sitio institucional" |
               "Tienda online" | "Web app" | "Portfolio" |
               "Logo / identidad"                            (obligatorio)
               Los filtros se arman solos con lo que uses acá. Usá
               los mismos nombres que las tarjetas de "Qué hacemos"
               (js/services.js) y los botones del formulario de
               contacto (index.html), para que todo coincida.
   anio      → año de entrega, ej: "2026"
   desc      → 1–2 oraciones sobre qué se hizo
   tags      → tecnologías / entregables (array de textos)
   url       → link al sitio en vivo. Si no hay, poné ""
   imagen    → ruta a la captura, ej: "img/proyectos/marca.jpg"
               Si la dejás en "", se dibuja un mock automático.
   mock      → estilo del mock automático (solo si no hay imagen):
               "landing" | "shop" | "app" | "brand"

   ───────────────────────────────────────────────────────────
   Para sacar la captura de un sitio nuevo:
     node tools/captura.js <url> img/proyectos/<nombre>.jpg
   ═══════════════════════════════════════════════════════════ */

const PROYECTOS = [
  {
    nombre: "Belfast Construction Management",
    cliente: true,
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Empresa que construye y gestiona obras junto a propietarios y estudios de arquitectura, desde las primeras definiciones hasta la entrega. El sitio explica qué hacen y cómo trabajan, muestra sus obras (Puertos del Lago, Virazón, Castores, Santa Bárbara, Puentes) y resuelve las dudas frecuentes antes del primer contacto.",
    tags: ["Construcción", "Gestión de obras", "Obras terminadas", "Preguntas frecuentes"],
    url: "https://belfastcm.com",
    imagen: "img/proyectos/belfast.jpg",
    mock: "landing"
  },
  {
    nombre: "Santilli Aparts",
    cliente: true,
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Alquiler temporario de departamentos en Recoleta y Palermo. Se manejaban solo con redes sociales: ahora sus más de 60 departamentos están en un catálogo online y los huéspedes los contactan desde la página, con mensajes de WhatsApp prearmados.",
    tags: ["Alquiler temporario", "WhatsApp", "Múltiples zonas", "Atención personalizada"],
    url: "https://santilliaparts.com.ar",
    imagen: "img/proyectos/santilliaparts.jpg",
    mock: "landing"
  },
  {
    nombre: "Proyecto S3",
    cliente: true,
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Estudio familiar de arquitectura y construcción, con tres generaciones en el oficio. El sitio cuenta la historia de la familia, muestra cada reforma y obra con su propia ficha y presenta aparte a Objeto, su marca de muebles a medida, con identidad propia.",
    tags: ["Arquitectura", "Construcción", "Estudio familiar", "Portfolio de proyectos"],
    url: "https://proyecto-s3.com.ar",
    imagen: "img/proyectos/proyecto-s3.jpg",
    mock: "landing"
  },
  {
    nombre: "Mariana Mungo",
    cliente: true,
    categoria: "Portfolio",
    anio: "2026",
    desc: "Portfolio de una arquitecta con experiencia en espacio público y dirección de obra. Ordena sus proyectos por escala y contexto (urbano, residencial, institucional), con filtros por categoría, currículum descargable y versión en español e inglés.",
    tags: ["Portfolio", "Arquitectura", "Bilingüe (ES/EN)", "Contacto directo"],
    url: "https://marumungo.github.io/Portfolio/",
    imagen: "img/proyectos/marumungo.jpg",
    mock: "landing"
  },
  {
    nombre: "Nativa Vivero",
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Un vivero que vende asesorando: nadie elige una planta sin saber si le va a durar. Catálogo de destacadas con filtros, guía de cuidados por especie y consulta directa por WhatsApp antes de comprar.",
    tags: ["Catálogo", "Guía de cuidados", "WhatsApp", "Plantas destacadas"],
    url: "https://devdeploystudio.github.io/nativa-vivero/",
    imagen: "img/proyectos/nativa.jpg",
    mock: "landing"
  },
  {
    nombre: "TERRA",
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Para un estudio de viviendas de autor, lo que vende es lo que se ve. La fotografía a pantalla completa y una tipografía editorial hablan por los espacios, y el formulario lleva la consulta directo de quien quiere construir.",
    tags: ["Arquitectura", "Fotografía a pantalla completa", "Diseño editorial", "Formulario de contacto"],
    url: "https://devdeploystudio.github.io/terra-arquitectura/",
    imagen: "img/proyectos/terra.jpg",
    mock: "landing"
  },
  {
    nombre: "EPSILON",
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Tecnología compleja explicada para quien decide la compra. El sitio ordena lo que hace la empresa (robótica colaborativa, visión artificial e inteligencia predictiva) en capacidades, tecnología y proceso de trabajo, y termina en un formulario de contacto.",
    tags: ["Robótica industrial", "Diseño oscuro", "Animaciones", "Formulario de contacto"],
    url: "https://devdeploystudio.github.io/epsilon-robotics/",
    imagen: "img/proyectos/epsilon.jpg",
    mock: "landing"
  },
  {
    nombre: "BRASA",
    categoria: "Sitio institucional",
    anio: "2026",
    desc: "Una parrilla con tres sucursales necesita que cada cliente llegue a la sede correcta. Cada una tiene su ubicación en el mapa, el menú completo está online y la reserva se hace al instante con Woki, con WhatsApp como respaldo.",
    tags: ["Menú", "Reservas Woki", "WhatsApp", "Mapas"],
    url: "https://devdeploystudio.github.io/brasa-parrilla/",
    imagen: "img/proyectos/brasa.jpg",
    mock: "landing"
  },
  {
    nombre: "NOEMA",
    categoria: "Tienda online",
    anio: "2026",
    desc: "Una marca de ropa que vende desde su propia tienda. Catálogo por categoría y carrito, con las dudas de compra resueltas ahí mismo: guía de talles, seguimiento de envío, lista de deseados y descuento de bienvenida para sumar suscriptores.",
    tags: ["Tienda online", "Favoritos", "Seguimiento de envío", "Guía de talles"],
    url: "https://devdeploystudio.github.io/noema-indumentaria/",
    imagen: "img/proyectos/noema.jpg",
    mock: "shop"
  },
  {
    nombre: "VITTA",
    categoria: "Web app",
    anio: "2026",
    desc: "Un centro de salud con tres sedes necesita ordenar sus turnos. Desde el portal, los pacientes piden, cambian o cancelan solos, y ahí mismo acceden a sus resultados y a una historia clínica compartida entre sedes.",
    tags: ["Portal de turnos", "Login", "Historia clínica", "Multi-sede"],
    url: "https://devdeploystudio.github.io/vitta-consultorios/",
    imagen: "img/proyectos/vitta.jpg",
    mock: "app"
  },
  {
    nombre: "BLOOM",
    categoria: "Landing page",
    anio: "2026",
    desc: "Un lanzamiento tiene fecha y la landing la usa a favor: cuenta regresiva hasta el día de salida, las tres variantes de color a la vista y registro anticipado con descuento por pre-compra, para llegar al día uno con compradores esperando.",
    tags: ["Lanzamiento", "Cuenta regresiva", "Pre-venta", "Animaciones"],
    url: "https://devdeploystudio.github.io/bloom-producto/",
    imagen: "img/proyectos/bloom.jpg",
    mock: "landing"
  },
  {
    nombre: "Martina Duarte",
    categoria: "Portfolio",
    anio: "2026",
    desc: "Para una fotógrafa, la web es su vidriera: las fotos se ven grandes y cargan rápido. Galería con ficha por serie, servicios y testimonios en un solo lugar, para que quien escribe ya sepa qué hace y cómo trabaja.",
    tags: ["Portfolio", "Galería", "Fotografía", "Contacto"],
    url: "https://devdeploystudio.github.io/portfolio/",
    imagen: "img/proyectos/portfolio.jpg",
    mock: "landing"
  }
];
