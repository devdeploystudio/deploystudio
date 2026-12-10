/* ═══════════════════════════════════════════════
   /estudio - cartel de confirmación propio (reemplaza al confirm() del navegador).
   Uso:  if(!(await EstudioAsk({ title, text, ok, danger }))) return;
   Esc o tocar afuera = Cancelar. En las acciones que borran, el foco arranca
   en "Cancelar" para que un Enter apurado no borre nada.
   ═══════════════════════════════════════════════ */
(function(){
  'use strict';

  let box = null, done = null, before = null;

  function build(){
    box = document.createElement('div');
    box.className = 'es-ask';
    box.hidden = true;
    box.innerHTML = `<div class="es-ask__back"></div>
      <div class="es-ask__box" role="alertdialog" aria-modal="true" aria-labelledby="askTitle" aria-describedby="askText">
        <span class="es-ask__brand mono"><i>/</i>deploy<i>_</i></span>
        <h2 id="askTitle"></h2>
        <p id="askText"></p>
        <div class="es-ask__btns">
          <button type="button" class="es-ask__no mono">Cancelar</button>
          <button type="button" class="es-ask__yes mono"></button>
        </div>
      </div>`;
    document.body.appendChild(box);
    box.querySelector('.es-ask__back').addEventListener('click', () => close(false));
    box.querySelector('.es-ask__no').addEventListener('click', () => close(false));
    box.querySelector('.es-ask__yes').addEventListener('click', () => close(true));
  }

  function close(answer){
    if(!done) return;
    box.hidden = true;
    const f = done; done = null;
    if(before && before.focus) before.focus();
    f(answer);
  }

  // En captura y antes que los demás: Esc cierra solo este cartel, no lo que está debajo
  window.addEventListener('keydown', e => {
    if(!done) return;
    if(e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); close(false); }
    else if(e.key === 'Tab'){
      e.preventDefault();
      const a = box.querySelector('.es-ask__no'), b = box.querySelector('.es-ask__yes');
      (document.activeElement === a ? b : a).focus();
    }
  }, true);

  window.EstudioAsk = function(opts){
    if(!box) build();
    if(done) close(false);
    before = document.activeElement;
    box.querySelector('#askTitle').textContent = opts.title;
    box.querySelector('#askText').textContent = opts.text || '';
    box.querySelector('#askText').hidden = !opts.text;
    const yes = box.querySelector('.es-ask__yes');
    yes.textContent = opts.ok || 'Aceptar';
    box.classList.toggle('is-danger', !!opts.danger);
    box.hidden = false;
    box.querySelector(opts.danger ? '.es-ask__no' : '.es-ask__yes').focus();
    return new Promise(resolve => { done = resolve; });
  };
})();
