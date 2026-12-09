/* ═══════════════════════════════════════════════
   estudio/login.html — mail + contraseña contra worker/estudio.js.
   Guarda el token en localStorage; js/estudio.js lo usa en cada llamada.
   ═══════════════════════════════════════════════ */
(function(){
  const WORKER_URL = 'https://estudio.contact-deploystudio.workers.dev';
  const TOKEN_KEY = 'estToken';
  const EMAIL_KEY = 'estEmail';

  const form = document.getElementById('loginForm');
  const email = document.getElementById('loginEmail');
  const pass = document.getElementById('loginPass');
  const btn = document.getElementById('loginSubmit');
  const status = document.getElementById('loginStatus');
  if(!form) return;

  if(localStorage.getItem(TOKEN_KEY)){ location.href = './'; return; }

  const show = (text, err) => {
    status.hidden = false;
    status.textContent = text;
    status.className = 'es-status mono ' + (err ? 'is-error' : 'is-ok');
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    btn.disabled = true;
    show('Verificando…', false);
    try{
      const res = await fetch(`${WORKER_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.value.trim(), password: pass.value }),
      });
      const data = await res.json().catch(() => ({}));
      if(!res.ok || !data.ok){
        show(data.error || 'No pudimos verificar el acceso.', true);
        btn.disabled = false;
        pass.value = '';
        return;
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(EMAIL_KEY, data.email);
      location.href = './';
    }catch(err){
      show('No pudimos conectar. Revisá la conexión e intentá de nuevo.', true);
      btn.disabled = false;
    }
  });
})();
