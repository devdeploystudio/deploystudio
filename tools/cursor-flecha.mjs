// Cursor que se dibuja en los videos de los sitios que NO tienen cursor propio (Belfast, Proyecto S3):
// una flecha de puntero normal, y la manito cuando pasa por encima de algo clickeable. Se inyecta en la página.
// Los sitios con cursor propio (ver CURSOR_DEL_SITIO en interacciones.mjs) muestran el suyo.
export const CURSOR_FLECHA = String.raw`(()=>{if(document.getElementById('_cur'))return;
const c=document.createElement('div');c.id='_cur';
c.style.cssText='position:fixed;left:-80px;top:-80px;width:0;height:0;z-index:2147483647;pointer-events:none;transform-origin:0 0;transition:transform .12s';
c.innerHTML='<svg id="_cura" width="22" height="26" viewBox="0 0 22 26" style="position:absolute;left:-2px;top:-1px;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35))"><path d="M2 1.5v18.2l4.6-4.2 3.4 7.6 3.3-1.5-3.3-7.4h6.6z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg><svg id="_curh" width="26" height="28" viewBox="0 0 26 28" style="position:absolute;left:-10px;top:-2px;display:none;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35))"><path d="M10.2 4.2c0-1.2.9-2.1 2-2.1s2 .9 2 2.1v8h.5v-1.8c0-1.1.9-1.9 2-1.9s2 .8 2 1.9v1.9h.4c.2-.9 1-1.5 1.9-1.5 1.1 0 2 .8 2 1.9v6.5c0 3.8-2.3 7.2-6 7.2h-2.5c-2.2 0-3.5-1-4.7-2.6l-4.4-6.1c-.6-.9-.4-2 .5-2.5.8-.5 1.8-.3 2.5.4l1.8 2z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
document.documentElement.appendChild(c);
const A=c.querySelector('#_cura'),M=c.querySelector('#_curh');
addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px';let m=false;try{m=getComputedStyle(e.target).cursor==='pointer'}catch(_){}A.style.display=m?'none':'block';M.style.display=m?'block':'none'},true);
addEventListener('mousedown',()=>c.style.transform='scale(.86)',true);
addEventListener('mouseup',()=>c.style.transform='',true);
})()`;
