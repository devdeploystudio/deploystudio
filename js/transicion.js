/* ═══════════════════════════════════════════════════════════
   Loader corto entre páginas (Inicio / Nosotros / Contacto).
   Al tocar un link interno, una cortina negra con el /deploy_ sube y
   tapa la pantalla; la página nueva arranca tapada y la cortina se
   levanta. El HTML de la cortina (#pt) y el flag 'pt-in' de <html>
   los pone cada página: así no hay un parpadeo del contenido antes de
   que cargue este script. Sin JS la cortina nunca aparece.
   ═══════════════════════════════════════════════════════════ */
(function transicionEntrePaginas(){
  const html = document.documentElement;
  const pt = document.getElementById('pt');
  if(!pt) return;
  const dest = document.getElementById('ptDest');
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Páginas que tienen la cortina (las demás se abren sin transición)
  const DESTINOS = { '/': 'inicio', '/nosotros': 'nosotros', '/contacto': 'contacto', '/proyecto': 'proyecto', '/diagnostico': 'diagnóstico' };
  const clave = p => p.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/';

  const COVER_MS = 220;   // lo que tarda en subir la cortina
  const HOLD_MS = 240;    // pausa con la cortina cubriendo, ya en la página nueva (para que se alcance a leer)
  const LEAVE_MS = 300;   // lo que tarda en irse

  // ── Llegada: la página nueva arranca tapada y la cortina se levanta ──
  if(html.classList.contains('pt-in')){
    let nombre = '';
    try{ nombre = sessionStorage.getItem('deploy_pt') || ''; sessionStorage.removeItem('deploy_pt'); }catch(e){}
    if(dest && nombre) dest.textContent = nombre;
    const irse = () => {
      pt.classList.add('is-leave');
      document.dispatchEvent(new Event('pt:leave'));
      setTimeout(() => { html.classList.remove('pt-in'); pt.classList.remove('is-leave'); }, LEAVE_MS + 60);
    };
    // espera a que la página termine de cargar (con tope), pero nunca menos que HOLD_MS
    const t0 = performance.now();
    const listo = () => setTimeout(irse, Math.max(0, HOLD_MS - (performance.now() - t0)));
    if(document.readyState === 'complete') listo();
    else window.addEventListener('load', listo, { once: true });
    setTimeout(() => { if(!pt.classList.contains('is-leave') && html.classList.contains('pt-in')) irse(); }, 3000);
  }

  if(REDUCED) return;

  // ── Salida: al tocar un link interno ──
  document.addEventListener('click', e => {
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if(!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    let u;
    try{ u = new URL(a.href, location.href); }catch(err){ return; }
    if(u.origin !== location.origin) return;
    const k = clave(u.pathname);
    if(!(k in DESTINOS)) return;
    if(k === clave(location.pathname) && u.search === location.search) return;   // misma página (anclas): sin cortina
    e.preventDefault();
    const nombre = k === '/proyecto' ? 'proyectos/' + (u.searchParams.get('p') || '') : DESTINOS[k];
    try{ sessionStorage.setItem('deploy_pt', nombre); }catch(err){}
    if(dest) dest.textContent = nombre;
    pt.classList.remove('is-leave');
    pt.classList.add('is-cover');
    setTimeout(() => { location.href = a.href; }, COVER_MS + 40);
  });

  // Volver con "atrás" desde el caché: que no quede la cortina puesta
  window.addEventListener('pageshow', e => {
    if(e.persisted){ pt.classList.remove('is-cover', 'is-leave'); html.classList.remove('pt-in'); }
  });
})();
