// Lo que hace el cursor en cada video. Cada bloque se ejecuta una sola vez, cuando el elemento de "en" está a la vista
// en una parada (o al llegar a la página). Pasos: ['clic', selector, texto?, n?] · ['espera', s] · ['mover', x, y] ·
// ['arrastrar', selector, texto, selectorDestino] · ['bajar', px, s]
const c = (sel, texto, n) => ['clic', sel, texto, n];
const e = (s) => ['espera', s];

export default {
  brasa: [
    { en: '.fd', pasos: [['mover', 250, 250], ['mover', 1050, 600], c('.fd img[src*=tomates]'), e(.7), c('.fd img[src*=chorizo]'), e(.7), c('.fd img[src*=provoleta]'), e(1)] },
    { en: '.menu2__chip', pasos: [c('.menu2__chip', 'Parrilla'), e(1.4), c('.menu2__chip', 'Pastas'), e(1.4), c('.menu2__chip', 'Todo'), e(.8)] },
    { en: '.tray__fuel', pasos: [c('.tray__fuel'), e(.8), c('.tray__fuel'), e(.8), c('.tray__fuel'), e(1.2), c('[aria-label="Sumar chorizo"], button', 'chorizo'), e(.8), c('[aria-label="Sumar provoleta"]'), e(.8), c('[aria-label="Sumar morrón"]'), e(9), ['arrastrar', '.grill__stage .gb', '', '#grillPlate'], e(1.5)] },
    { en: '.cta-band .btn, a.btn, button.btn', texto: 'Reservar ahora', pasos: [c('button, a', 'Reservar ahora'), e(1.8), c('.woki-branch', 'Palermo'), e(2), c('#wokiClose'), e(.8)] },
  ],
  belfast: [
    { en: '.faq-nav__btn', pasos: [c('.faq-q__btn'), e(2), c('.faq-nav__btn', '02'), e(.8), c('.faq-q__btn', 'arquitecto'), e(2), c('.faq-nav__btn', '03'), e(.8), c('.faq-q__btn', 'presup'), e(2)] },
  ],
  nativa: [
    { en: '.planta-carousel__nav-btn', pasos: [c('.planta-carousel__nav-btn[aria-label="Planta siguiente"]'), e(1), c('.planta-carousel__nav-btn[aria-label="Planta siguiente"]'), e(1)] },
    { en: '.buscador-opt', pasos: [c('.buscador-opt', 'Media'), e(.7), c('.buscador-opt', 'Poco'), e(.7), c('#buscador-mascota'), e(2.5), c('.buscador-opt', 'Mucha'), e(2)] },
    { en: '.accordion-trigger', pasos: [c('.accordion-trigger', 'luz'), e(1.6), c('.accordion-trigger', 'riego'), e(1.6), c('.accordion-trigger', 'seguras'), e(1.8)] },
  ],
  noema: [
    { en: '#promoClose', pasos: [e(1.5), c('#promoClose'), e(.8)] },
    { en: 'select', pasos: [c('button', 'Mujer'), e(1.6), c('button', 'Accesorios'), e(1.6), c('button', 'Todos'), e(1)] },
    { en: '#qaConfirm, button', texto: 'ELEGÍ UN TALLE', pasos: [c('button', 'L'), e(1), c('button', 'AGREGAR'), e(2.5)] },
  ],
  vitta: [
    { en: 'button', texto: 'Cardiología', pasos: [c('button', 'Cardiología'), e(1.4), c('button', 'Odontología'), e(1.4), c('button', 'Laboratorio'), e(1.4)] },
    { en: '.login__demo-item', pasos: [c('.login__demo-item', 'Paciente'), e(.6), c('.login__submit'), e(2.5), c('button', 'Solicitar turno'), e(2.5), c('button', 'Cancelar'), e(1)] },
  ],
  santilliaparts: [
    { en: '.depto-carousel__nav-btn', pasos: [c('.depto-carousel__nav-btn[aria-label*=siguiente]'), e(1), c('.depto-carousel__nav-btn[aria-label*=siguiente]'), e(1)] },
    { en: 'button', texto: '+', pasos: [c('button', '+'), e(.6), c('button', 'Sí'), e(1.2)] },
    { en: '.leaflet-marker-icon', pasos: [c('.leaflet-marker-icon:not(.map-zona-label)', '', 3), e(2)] },
  ],
  'proyecto-s3': [
    { en: '.pieza__color', pasos: [c('.pieza__nav', '›'), e(1), c('.pieza__color[aria-label="Terracota"], .pieza__color[title="Terracota"]'), e(1), c('.pieza__color[aria-label="Verde patagonia"], .pieza__color[title="Verde patagonia"]'), e(1), c('.pieza__nav', '›'), e(1.2)] },
  ],
  bloom: [
    { en: '.tone', pasos: [c('.tone', 'Durazno'), e(1.6), c('.tone', 'Coral'), e(1.6), c('.tone', 'Frutos'), e(1.4)] },
  ],
  portfolio: [
    { en: '.work-card', pasos: [c('.work-card'), e(1.8), c('#lightboxNext'), e(1.4), c('#lightboxNext'), e(1.4), c('#lightboxClose'), e(.8)] },
  ],
  marumungo: [
    { en: '.navbar__lang-option', pasos: [c('.navbar__lang-option', 'EN'), e(2), c('.navbar__lang-option', 'ES'), e(1.2)] },
    { en: '.projects__grid .card', pasos: [e(1), c('.projects__grid .card'), e(2), ['bajar', 700, 3], e(1.5)] },
  ],
  terra: [
    { en: '#menuBtn', pasos: [c('#menuBtn'), e(2), c('#menuBtn'), e(.8)] },
  ],
  epsilon: [
    { en: '.cap-card', pasos: [c('.cap-card', 'Visión'), e(1.4), c('.cap-card', 'Predictiva'), e(1.4)] },
  ],
};
