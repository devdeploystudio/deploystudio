/* ════════════════════════════════════════════════════════════
   /deploy_ — CASOS (lo que se ve al abrir un proyecto)
   ────────────────────────────────────────────────────────────
   Clave = el "nombre" del proyecto en js/projects.js.
   antes      → la situación de partida (1–2 oraciones)
   resolvimos → qué se resolvió (3–4 ítems cortos)
   El video sale de img/proyectos/video/<archivo-de-la-imagen>.mp4
   (se graba con tools/grabar-videos.js). El botón al sitio usa la
   "url" de projects.js. Para sumar un caso nuevo: agregá el
   proyecto en projects.js y su bloque acá.
   ════════════════════════════════════════════════════════════ */
const CASOS = {
  'Belfast Construction Management': {
    antes: 'Las obras no se podían ver en ningún lado: no había dónde mostrar la trayectoria ni explicar cómo trabajan.',
    resolvimos: ['Las obras terminadas a la vista, cada una con su nombre', 'Cómo trabajan, explicado paso a paso', 'Una portada que dice en una frase qué hacen', 'Preguntas frecuentes y contacto directo']
  },
  'Santilli Aparts': {
    antes: 'Solo se manejaban con redes sociales: para conocer los departamentos había que escribir y preguntar.',
    resolvimos: ['Un catálogo online para ver los departamentos sin tener que preguntar', 'Las dos zonas, Recoleta y Palermo, en un solo sitio', 'Consulta desde la página con el mensaje de WhatsApp ya escrito']
  },
  'Proyecto S3': {
    antes: 'El estudio y la marca de muebles no tenían un lugar propio donde verse, y la información quedaba dispersa.',
    resolvimos: ['Cada reforma y obra con su propia ficha', 'Objeto, la marca de muebles, con su espacio e identidad', 'La historia de la familia contada en el sitio']
  },
  'Mariana Mungo': {
    antes: 'Los proyectos no se podían ver juntos en ningún lado: había que mandarlos uno por uno.',
    resolvimos: ['Todos los proyectos juntos, ordenados por escala y contexto', 'Filtros para ver cada categoría', 'Un solo link para mandar, con currículum descargable', 'Versión en español e inglés']
  },
  'Nativa Vivero': {
    antes: 'La gente tenía que escribir o acercarse para saber qué plantas había y cuál le convenía.',
    resolvimos: ['Las plantas destacadas online, con filtros', 'Guía de cuidados por especie para elegir sin dudas', 'Consulta directa por WhatsApp']
  },
  'TERRA': {
    antes: 'La web anterior no tenía información clara y las viviendas casi no se veían.',
    resolvimos: ['Las viviendas en grande, con fotografía a pantalla completa', 'Cada proyecto con su nombre y su lugar', 'Formulario para que la consulta llegue directo']
  },
  'EPSILON': {
    antes: 'No había forma simple de entender qué hacen: la información era técnica y estaba desordenada.',
    resolvimos: ['La información ordenada en capacidades, tecnología y proceso', 'Cada tecnología explicada en palabras simples', 'Cierre con formulario de contacto']
  },
  'BRASA': {
    antes: 'Las reservas entraban por mensajes y no quedaba claro qué sucursal era cuál ni qué había en el menú.',
    resolvimos: ['Reserva al instante con Woki, con WhatsApp como respaldo', 'Cada sucursal con su ubicación', 'El menú completo online']
  },
  'NOEMA': {
    antes: 'Solo vendían por redes: la gente no podía ver todo el catálogo ni comprar online.',
    resolvimos: ['Todo el catálogo online, por categoría', 'Carrito para comprar desde la web', 'Guía de talles y seguimiento de envío', 'Lista de deseados']
  },
  'VITTA': {
    antes: 'Los turnos se pedían por teléfono y se anotaban a mano; el paciente no podía ver los suyos.',
    resolvimos: ['Cada paciente pide o cancela turnos desde su portal', 'Ve sus próximos turnos sin llamar', 'La agenda de las sedes ordenada en un solo sistema']
  },
  'BLOOM': {
    antes: 'El producto no tenía una página propia: quien quería saber más o comprar no tenía dónde hacerlo.',
    resolvimos: ['Una página propia que presenta el producto', 'Las tres variantes de color a la vista', 'Registro anticipado con descuento por pre-compra', 'Cuenta regresiva hasta el día de salida']
  },
  'Martina Duarte': {
    antes: 'Las fotos estaban repartidas en redes, chicas y mezcladas, sin un lugar para ver el trabajo completo.',
    resolvimos: ['Un lugar propio para ver las fotos en grande', 'Galería con una ficha por serie', 'Servicios, testimonios y contacto en el mismo sitio']
  }
};

/* muestra → lo que se ve en la página de cada proyecto, abajo: [
      id de la captura, título, texto,
    ].
   La imagen es img/proyectos/capturas/<proyecto>-<id>.webp */
CASOS["Belfast Construction Management"].muestra = [
  ['v1', "Una portada con presencia", "La obra a pantalla completa y la marca al frente, apenas se entra."],
  ['v2', "Qué hacen, en una frase", "Construimos y gestionamos tu obra: se entiende sin tener que buscar."],
  ['v3', "Todas las obras en una lista", "Cada obra por su nombre, grande y ordenada."],
  ['v4', "El contacto al final del recorrido", "Quien tiene un proyecto en mente encuentra dónde consultarlo."],
  ['v5', "Las obras, con filtros", "Todas las obras en fotos, para ver las finalizadas o las que están en proceso."],
  ['v6', "Qué hacemos", "Pasás el cursor por cada servicio y se abre su detalle."],
  ['v7', "Cómo trabajamos", "El proceso explicado, desde las primeras definiciones."],
  ['v8', "Quiénes somos", "La empresa y su gente, con su propio espacio."],
  ['v9', "Preguntas frecuentes", "Las dudas se responden de a una, con un clic."],
  ['v10', "Contacto", "Formulario para contar el proyecto."],
  ['v11', "Seguinos en redes", "Al final de la página aparecen fotos de obras y un cartel con las redes, que se guarda al volver a subir."]
];
CASOS["Santilli Aparts"].muestra = [
  ['v2', "Las comodidades, a la vista", "Ropa blanca, wifi, cocina equipada y lo demás, de un vistazo."],
  ['v3', "Cómo se reserva", "Los cuatro pasos explicados antes de que alguien pregunte."],
  ['v4', "Lo que cuentan los huéspedes", "Los mensajes de quienes ya se hospedaron, como prueba real."],
  ['v5', "Todos los departamentos, con buscador", "Se buscan por número o nombre y se filtran por zona y cantidad de personas."],
  ['v6', "La ficha de cada departamento", "Galería de fotos, descripción y servicios incluidos: la misma plantilla para todos."],
  ['v7', "El mapa por zonas", "Todos los departamentos marcados en el mapa."],
  ['v8', "Consulta por WhatsApp", "Se eligen fechas y huéspedes, y el mensaje llega armado a WhatsApp."]
];
CASOS["Proyecto S3"].muestra = [
  ['v1', "La historia al frente", "Un estudio familiar: se cuenta quiénes son desde la primera pantalla."],
  ['v2', "Cada obra con su ficha", "Reformas y obras para recorrer, cada una con su propio proyecto."],
  ['v5', "La ficha de una obra", "Al abrir una obra, su propia página: tipo de reforma, concepto del proyecto y fotos."],
  ['v4', "Objeto, una segunda marca", "Los muebles a medida, con su identidad y su propia página."]
];
CASOS["Mariana Mungo"].muestra = [
  ['v7', "Presentación en dos idiomas", "Un clic en ES o EN y todo el sitio cambia de idioma."],
  ['v2', "La trayectoria ordenada", "Experiencia, formación y cursos en una sola vista."],
  ['v3', "Herramientas y metodología", "El trabajo con BIM y el nivel en cada programa."],
  ['v4', "Currículum descargable", "El CV y los canales de contacto, a un clic."],
  ['v8', "Los proyectos", "La grilla completa por categoría, y cada trabajo con su propia ficha."]
];
CASOS["Nativa Vivero"].muestra = [
  ['v1', "Catálogo de destacadas", "Cada planta con su foto, sus cuidados y la consulta a mano."],
  ['v2', "Guía de cuidados", "Luz, riego y trasplante: las dudas resueltas en el sitio."],
  ['v3', "Confianza en números", "Opiniones de clientes y los datos del vivero juntos."],
  ['v7', "El test de plantas", "Luz, tiempo y mascotas: según las respuestas recomienda una planta."]
];
CASOS["TERRA"].muestra = [
  ['v4', "Una portada que abre el relato", "Una casa de noche a pantalla completa y la promesa del estudio en una frase."],
  ['v1', "Los proyectos en grande", "Cada casa se presenta con su foto, su nombre y su lugar."],
  ['v2', "El estudio en pocas líneas", "Quiénes son y los números que los respaldan."],
  ['v3', "Una pregunta que invita", "El cierre lleva a escribir por el formulario o por WhatsApp."],
  ['v7', "Los proyectos, de costado", "Al bajar, las casas pasan en horizontal, una al lado de la otra."]
];
CASOS["EPSILON"].muestra = [
  ['v1', "El mensaje primero", "Una portada oscura que dice de qué se trata en cuatro palabras."],
  ['v2', "Capacidades en tarjetas", "Robótica, visión artificial e inteligencia predictiva, cada una en la suya."],
  ['v3', "La tecnología, explicada", "Cómo funciona cada sistema, con un gráfico que acompaña."]
];
CASOS["BRASA"].muestra = [
  ['v6', "La portada", "Foto del lugar, el logo bien grande y objetos 3D que acompañan el mouse y reaccionan al clic."],
  ['v1', "El menú online", "La carta por categorías, con foto y precio de cada plato."],
  ['v2', "Un juego para armar la parrillada", "Se prende el fuego, se tira la carne y se cumple el pedido."],
  ['v3', "Tres sucursales, sin confusiones", "Cada sede con su dirección, cómo llegar y su reserva."],
  ['v5', "Reservas con Woki", "Se integra Woki: se elige la sucursal y se reserva la mesa sin salir del sitio."]
];
CASOS["NOEMA"].muestra = [
  ['v8', "Descuento de bienvenida", "Al entrar, un cartel ofrece 15% en la primera compra a quien se suscribe."],
  ['v1', "El perchero de la temporada", "Las prendas cuelgan como en el local, con nombre y precio."],
  ['v2', "Entrar por categoría", "Hombre, mujer y accesorios, elegidos desde una imagen."],
  ['v3', "Colección cápsula", "Un lanzamiento destacado, con piezas numeradas."],
  ['v4', "Opiniones de compradores", "Colgadas como etiquetas, en el mismo lenguaje de la marca."],
  ['v7', "Todo el catálogo, con filtros", "Todos los productos con su foto, para filtrar por categoría y ordenar."],
  ['v6', "Descuentos a la vista", "La prenda en oferta muestra el porcentaje, el precio anterior y el nuevo."]
];
CASOS["VITTA"].muestra = [
  ['v1', "El turno en tres pasos", "Especialidad, sede y horario, y queda confirmado."],
  ['v2', "Todas las especialidades", "Se elige una y aparece para qué sirve y cómo pedir turno."],
  ['v3', "El portal del paciente", "Turnos, historia clínica y equipo, explicados en un bloque."],
  ['v5', "Portal para pacientes", "Cada paciente entra y ve sus próximos turnos."],
  ['v6', "Pedir un turno", "Elige profesional, día y horario desde su propio portal."]
];
CASOS["BLOOM"].muestra = [
  ['v1', "Por qué elegirlo", "Cada ventaja del producto aparece mientras se recorre."],
  ['v3', "Registro anticipado", "Se deja el correo para enterarse primero del lanzamiento."],
  ['v7', "Elegí tu tono", "Cada tono cambia el producto y los colores de la pantalla."]
];
CASOS["Martina Duarte"].muestra = [
  ['v1', "El muro del estudio", "Los trabajos como fotos en una pared, para recorrer serie por serie."],
  ['v2', "Servicios claros", "Cada tipo de sesión con lo que incluye."],
  ['v3', "Formulario de sesión", "Quien escribe ya cuenta qué necesita y para cuándo."],
  ['v7', "Las fotos en grande", "Cada trabajo se abre a pantalla completa y se pasa de uno a otro."]
];
