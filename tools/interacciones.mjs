// Lo que hace el cursor en cada video. Cada bloque se ejecuta una sola vez, cuando el elemento de "en" está a la vista
// en una parada (o al llegar a la página). Pasos: ['clic', selector, texto?, n?] · ['espera', s] · ['mover', x, y] ·
// ['arrastrar', selector, texto, selectorDestino] · ['bajar', px, s] · ['pasar', selector, texto?, n?] (solo mover el cursor encima: hover)
const c = (sel, texto, n) => ['clic', sel, texto, n];
const e = (s) => ['espera', s];
/* hover: cursor encima del elemento n (0 = el primero) y espera s segundos para que se vea el efecto */
const h = (sel, texto, n, s) => [['pasar', sel, texto, n], e(s || 1.4)];

/* sitios donde el cursor da una vuelta en cada parada (efectos que siguen al mouse) */
export const PASEO = new Set(['belfast', 'nativa', 'terra', 'epsilon', 'brasa', 'bloom', 'portfolio', 'marumungo', 'santilliaparts']);

/* sitios con cursor propio (se ve el suyo, no el punto verde de Deploy); Belfast y Proyecto S3 no tienen */
export const CURSOR_DEL_SITIO = new Set(['santilliaparts', 'marumungo', 'nativa', 'terra', 'epsilon', 'brasa', 'noema', 'vitta', 'bloom', 'portfolio']);

export default {
  brasa: [
    { en: '.hero__title .ch', pasos: [...h('.hero__title .ch', '', 1, .6), ...h('.hero__title .ch', '', 3, .6), ...h('.hero__title .ch', '', 5, .6), ...h('.seal', '', 0, 1.2)] },
    { en: '.fd', pasos: [['mover', 250, 250], ['mover', 1050, 600], c('.fd img[src*=tomates]'), e(.7), c('.fd img[src*=chorizo]'), e(.7), c('.fd img[src*=provoleta]'), e(1)] },
    { en: '.menu2__row', pasos: [...h('.menu2__row', '', 0, 1), ...h('.menu2__row', '', 1, 1), ...h('.menu2__row', '', 3, 1), ...h('.menu2__row', '', 5, 1)] },
    { en: '.menu2__chip', pasos: [c('.menu2__chip', 'Parrilla'), e(1.4), c('.menu2__chip', 'Pastas'), e(1.4), c('.menu2__chip', 'Todo'), e(.8)] },
    { en: '.tray__fuel', pasos: [c('.tray__fuel'), e(.8), c('.tray__fuel'), e(.8), c('.tray__fuel'), e(1.2), c('[aria-label="Sumar chorizo"]'), e(.8), c('[aria-label="Sumar provoleta"]'), e(.8), c('[aria-label="Sumar morrón"]'), e(9), ['arrastrar', '.grill__stage .gb', '', '#grillPlate'], e(1.5)] },
    { en: '.loc', pasos: [...h('.loc', '', 0, 1.5), ...h('.loc', '', 1, 1.5), ...h('.loc', '', 2, 1.5)] },
    { en: '.brasita', pasos: [...h('.brasita', '', 0, 1.5)] },
    { en: '.foot__giant .ltr', pasos: [...h('.foot__giant .ltr', '', 0, .7), ...h('.foot__giant .ltr', '', 2, .7), ...h('.foot__giant .ltr', '', 3, .9)] },
    { en: '.cta-band .btn, a.btn, button.btn', texto: 'Reservar ahora', pasos: [c('button, a', 'Reservar ahora'), e(1.8), c('.woki-branch', 'Palermo'), e(2), c('#wokiClose'), e(.8)] },
  ],
  belfast: [
    { en: '.svc__head', pasos: [...h('.svc__head', '', 0, 2.4), ...h('.svc__head', '', 1, 2.4), ...h('.svc__head', '', 2, 2.4), ...h('.svc__head', '', 3, 2.4), ...h('.svc__head', '', 4, 2.4), ...h('.svc__head', '', 5, 2.4)] },
    { en: '.seq__card', pasos: [...h('.seq__card', '', 1, 1.8), ...h('.seq__card', '', 0, 1.2)] },
    { en: '.obras__item', pasos: [...h('.obras__item', '', 0, 1.8), ...h('.obras__item', '', 1, 1.8), ...h('.obras__item', '', 2, 1.8), ...h('.obras__item', '', 4, 1.8)] },
    { en: '.obras-filter__btn', pasos: [c('.obras-filter__btn', '', 1), e(1.8), c('.obras-filter__btn', '', 2), e(1.8), c('.obras-filter__btn', '', 0), e(1.2), ...h('.obra-card', '', 0, 1.6), ...h('.obra-card', '', 1, 1.6), ...h('.obra-card', '', 2, 1.6)] },
    { en: '.faq-nav__btn', pasos: [c('.faq-q__btn'), e(2), c('.faq-nav__btn', '02'), e(.8), c('.faq-q__btn', 'arquitecto'), e(2), c('.faq-nav__btn', '03'), e(.8), c('.faq-q__btn', 'presup'), e(2)] },
  ],
  nativa: [
    { en: '.cui__stage', pasos: [...h('.cui__stage', '', 0, 5.5)] },
    { en: '.fav__item', pasos: [...h('.fav__item', '', 1, 1.6), ...h('.fav__item', '', 2, 1.6), ...h('.fav__item', '', 3, 1.6), ...h('.fav__item', '', 0, 1)] },
    { en: '.hs__dot', pasos: [...h('.hs__dot', '', 0, 1.3), ...h('.hs__dot', '', 2, 1.3), ...h('.hs__dot', '', 4, 1.3)] },
    { en: '.rincon__shelf .rp', pasos: [...h('.rincon__shelf .rp', '', 0, 1.2), ...h('.rincon__shelf .rp', '', 2, 1.2)] },
    { en: '.eti__tag', pasos: [...h('.eti__tag', '', 0, 1.4), ...h('.eti__tag', '', 1, 1.4), ...h('.eti__tag', '', 2, 1.4)] },
    { en: '.planta-carousel__nav-btn', pasos: [c('.planta-carousel__nav-btn[aria-label="Planta siguiente"]'), e(1), c('.planta-carousel__nav-btn[aria-label="Planta siguiente"]'), e(1)] },
    { en: '.rtile', pasos: [c('.rtile', 'Exterior'), e(1.4), c('.rtile', 'Interior'), e(.8), c('.rtile', 'Poca'), e(1.2), c('.rtile', 'Mucha'), e(1.2), c('.rtile', 'Mucho'), e(1), c('.rtile', 'tengo'), e(2.5), c('.rtile', 'Media'), e(.8), c('.rtile', 'Moderado'), e(.8), c('.rtile', 'No'), e(2)] },
    { en: '.accordion-trigger', pasos: [c('.accordion-trigger', 'luz'), e(1.6), c('.accordion-trigger', 'riego'), e(1.6), c('.accordion-trigger', 'seguras'), e(1.8)] },
  ],
  noema: [
    { en: '.fit__p', pasos: [...h('.fit__p', '', 1, 1.5), ...h('.fit__p', '', 2, 1.5), ...h('.fit__p', '', 0, 1.2)] },
    { en: '.wl', pasos: [...h('.wl', '', 0, 1), ...h('.wl', '', 2, 1)] },
    { en: '.rt', pasos: [...h('.rt', '', 0, 1), ...h('.rt', '', 1, 1)] },
    { en: '.sort-select', pasos: [...h('.product', '', 0, 1.6), ...h('.product', '', 1, 1.6), ...h('.product', '', 4, 1.6), ...h('.product', '', 5, 1.6)] },
    { en: '#promoClose', pasos: [e(1.5), c('#promoClose'), e(.8)] },
    { en: 'select', pasos: [c('button', 'Mujer'), e(1.6), c('button', 'Accesorios'), e(1.6), c('button', 'Todos'), e(1)] },
    { en: '#qaConfirm, button', texto: 'ELEGÍ UN TALLE', pasos: [c('button', 'L'), e(1), c('button', 'AGREGAR'), e(2.5)] },
  ],
  vitta: [
    { en: 'button', texto: 'Cardiología', pasos: [c('button', 'Cardiología'), e(1.4), c('button', 'Odontología'), e(1.4), c('button', 'Laboratorio'), e(1.4)] },
    { en: '.login__demo-item', pasos: [c('.login__demo-item', 'Paciente'), e(.6), c('.login__submit'), e(2.5), c('button', 'Solicitar turno'), e(2.5), c('.modal__foot button', 'Cancelar'), e(1)] },
  ],
  santilliaparts: [
    { en: '[class*="hover:shadow-xl"]', pasos: [...h('[class*="hover:shadow-xl"]', '', 0, 1.3), ...h('[class*="hover:shadow-xl"]', '', 1, 1.3), ...h('[class*="hover:shadow-xl"]', '', 2, 1.3), ['deslizar', '.depto-carousel__viewport', -420, 0], e(1.2)] },
    { en: '.reviews-carousel__viewport', pasos: [...h('.reviews-carousel__viewport', '', 0, 1), ['deslizar', '.reviews-carousel__viewport', -380, 0], e(1.2)] },
    { en: '.reviews-carousel__nav-btn', pasos: [c('.reviews-carousel__nav-btn[aria-label*=iguiente]'), e(1.2), c('.reviews-carousel__nav-btn[aria-label*=iguiente]'), e(1.2)] },
    { en: '.depto-carousel__nav-btn', pasos: [c('.depto-carousel__nav-btn[aria-label*=siguiente]'), e(1), c('.depto-carousel__nav-btn[aria-label*=siguiente]'), e(1)] },
    { en: 'button', texto: '+', pasos: [c('button', '+'), e(.6), c('button', 'Sí'), e(1.2)] },
    { en: '.leaflet-marker-icon', pasos: [c('.leaflet-marker-icon:not(.map-zona-label)', '', 3), e(2)] },
  ],
  'proyecto-s3': [
    { en: '.card', pasos: [...h('.card', '', 0, 1.4), ...h('.card', '', 1, 1.4), ...h('.card', '', 2, 1.4), ['deslizar', '.carousel-proyectos__viewport', -420, 0], e(1.2)] },
    { en: '.galeria__item', pasos: [...h('.galeria__item', '', 1, 1.1), ...h('.galeria__item', '', 2, 1.1), ...h('.galeria__item', '', 4, 1.1), ...h('.galeria__item', '', 6, 1.1)] },
    { en: '.canal', pasos: [...h('.canal', '', 0, 1.2), ...h('.canal', '', 1, 1.2), ...h('.canal', '', 2, 1.2)] },
    { en: '.pieza__color', pasos: [c('.pieza__nav', '›'), e(1), c('.pieza__color', '', 1), e(1), c('.pieza__color', '', 2), e(1), c('.pieza__nav', '›'), e(1.2)] },
  ],
  bloom: [
    { en: '.foot__giant span', pasos: [...h('.foot__giant span', '', 0, .7), ...h('.foot__giant span', '', 2, .7), ...h('.foot__giant span', '', 4, .9)] },
    { en: '.tone', pasos: [c('.tone', 'Durazno'), e(1.6), c('.tone', 'Coral'), e(1.6), c('.tone', 'Frutos'), e(1.4)] },
  ],
  portfolio: [
    { en: '.service-card', pasos: [...h('.service-card', '', 0, 1.2), ...h('.service-card', '', 1, 1.2), ...h('.service-card', '', 2, 1.2)] },
    { en: '.work-card', pasos: [...h('.work-card', '', 1, 1.2), ...h('.work-card', '', 2, 1.2), ...h('.work-card', '', 3, 1.2), c('.work-card'), e(1.8), c('#lightboxNext'), e(1.4), c('#lightboxNext'), e(1.4), c('#lightboxClose'), e(.8)] },
  ],
  marumungo: [
    { en: '.home__photo', pasos: [...h('.home__photo', '', 0, 1.4)] },
    { en: '.home__bim-shot', pasos: [...h('.home__bim-shot', '', 0, 1.4)] },
    { en: '.featured-card', pasos: [...h('.featured-card', '', 0, 1.3), ...h('.featured-card', '', 1, 1.3), ...h('.featured-card', '', 2, 1.3), ['deslizar', '.home__featured-viewport', -420, 0], e(1.2), ['deslizar', '.home__featured-viewport', -420, 0], e(1)] },
    { en: '.navbar__lang-option', pasos: [c('.navbar__lang-option', 'EN'), e(2), c('.navbar__lang-option', 'ES'), e(1.2)] },
    { en: '.projects__grid .card', pasos: [e(1), c('.projects__grid .card'), e(2), ['bajar', 700, 3], e(1.5)] },
  ],
  terra: [
    { en: '#menuBtn', pasos: [c('#menuBtn'), e(1.4), ...h('.menu-link', '', 0, 1.2), ...h('.menu-link', '', 1, 1.2), ...h('.menu-link', '', 2, 1.2), c('#menuBtn'), e(.8)] },
    { en: '.project-reveal', pasos: [...h('.project-reveal', '', 0, 1.6), ...h('.project-reveal', '', 1, 1.6)] },
    { en: '.h-panel', pasos: [...h('.h-panel', '', 0, 1), ...h('.h-panel', '', 1, 1), ...h('.h-panel', '', 2, 1)] },
  ],
  epsilon: [
    { en: '[data-hover]', pasos: [...h('[data-hover]', '', 1, .7), ...h('[data-hover]', '', 2, .7), ...h('[data-hover]', '', 5, 1.2)] },
    { en: '.cap-card', pasos: [...h('.cap-card', 'Robótica', 0, 1.3), c('.cap-card', 'Visión'), e(1.4), c('.cap-card', 'Predictiva'), e(1.4)] },
  ],
};
