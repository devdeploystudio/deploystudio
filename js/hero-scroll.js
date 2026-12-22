/* ═══════════════════════════════════════════════════════════
   Efecto de inicio (home): el hero queda fijo y, mientras scrolleás,
   el resto de la página (el marquee negro + "Para quién") sube y lo
   tapa como una hoja. El contenido del hero sube más lento que la hoja
   (parallax), así parece que queda "atrás". Cuando el hero ya quedó
   totalmente tapado se oculta (así las secciones transparentes de más
   abajo no lo dejan ver).
   Sin JS o con "reducir movimiento" no hace nada: el hero es normal.

   Usa la propiedad independiente `translate` (no `transform`) para no
   pisar las animaciones de entrada (.reveal).
   ═══════════════════════════════════════════════════════════ */
(function heroScroll(){
  const hero = document.querySelector('main > .hero');
  if(!hero) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const main = hero.parentElement;
  const inner = hero.querySelector('.hero__inner');
  const heroLines = Array.prototype.slice.call(hero.querySelectorAll('.hero__title .line__inner'));
  const heroTerm = hero.querySelector('.terminal');
  if(!inner) return;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const suave = p => p * p * (3 - 2 * p);
  let pendiente = false;

  // Solo se activa si el hero entra entero en la pantalla: si es más alto (celular
  // o pantallas muy bajas), fijo se le cortaría la parte de abajo.
  const cabe = () => hero.offsetHeight <= window.innerHeight + 2;

  function actualizar(){
    pendiente = false;
    const activo = cabe();
    main.classList.toggle('hero-fx', activo);
    if(!activo){
      inner.style.removeProperty('translate');
      main.classList.remove('is-hero-gone');
      return;
    }
    const h = hero.offsetHeight || window.innerHeight;
    const y = window.scrollY;
    const e = suave(clamp(y / h, 0, 1));
    inner.style.translate = '0 ' + (-e * 150).toFixed(1) + 'px';
    /* el título se abre: cada renglón se va para un lado distinto, y la consola para la derecha */
    const W2 = Math.min(window.innerWidth * .62, 980);
    heroLines.forEach((l, i) => {
      if(e < .002){ l.style.removeProperty('translate'); l.style.removeProperty('opacity'); return; }
      const dir = i % 2 === 0 ? -1 : 1;
      l.style.translate = (dir * e * W2 * (1 + i * .12)).toFixed(1) + 'px 0';
      l.style.opacity = String(Math.max(0, 1 - e * 1.15).toFixed(2));
    });
    if(heroTerm){
      if(e < .002){ heroTerm.style.removeProperty('translate'); heroTerm.style.removeProperty('opacity'); }
      else { heroTerm.style.translate = (e * W2 * .55).toFixed(1) + 'px 0'; heroTerm.style.opacity = String(Math.max(0, 1 - e * 1.1).toFixed(2)); }
    }
    main.classList.toggle('is-hero-gone', y > h * 1.02);
  }
  const pedir = () => { if(!pendiente){ pendiente = true; requestAnimationFrame(actualizar); } };
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  actualizar();
})();
