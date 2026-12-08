'use strict';
/* "Ver como" (solo Administrador, versión con Supabase): muestra el menú, las pantallas y los botones de otro usuario
   en SOLO LECTURA. No cambia la sesión ni los permisos del servidor: nada de lo que se haga en esta vista se guarda. */
(() => {
  let vista = null; /* { id, real } · vive solo en memoria: al recargar la página se sale de la vista */
  const AVISO = 'Vista de solo lectura: aquí no se puede guardar ni autorizar.';
  const soyAdmin = () => { const a = typeof Acceso !== 'undefined' && Acceso.usuario(); return ABStore.esSupabase() && !!a && a.perfil === 'admin'; };
  const candidatos = () => db.usuarios.filter(x => x.activo !== false && x.usuario && x.perfil && x.perfil !== 'admin');
  const inicioDe = u => (VISTAS[u.perfil] || ['inicio'])[0];

  function entrar(id) {
    const t = candidatos().find(x => x.id === id); const real = vista ? vista.real : ui.actor;
    if (!soyAdmin() || !t) return;
    log(U(real), 'Vista como (solo lectura)', '—', t.nombre + ' · ' + (PERFILES[t.perfil] || t.perfil)); saveDB();
    vista = { id: t.id, real }; ui.actor = t.id; ui.modal = null; PL = null; go(inicioDe(t));
  }
  function salir() {
    if (!vista) return;
    ui.actor = vista.real; vista = null; ui.modal = null; PL = null; go(inicioDe(me()));
  }

  /* Candados: ninguna acción del usuario observado puede escribir. */
  const needBase = need;
  need = function (u, p) { if (vista && u && u.id === vista.id) throw new PermError(AVISO); return needBase.apply(this, arguments); };
  const vistoBase = api.marcarVisto;
  api.marcarVisto = function () { if (vista) return; return vistoBase.apply(this, arguments); };
  /* La llegada de registros de los formularios sigue a nombre del Administrador, no del usuario observado. */
  if (typeof Externos !== 'undefined') { const sinc = Externos.sincronizar; Externos.sincronizar = function (u, manual) { return sinc.call(this, vista ? U(vista.real) : u, manual); }; }

  /* Solo se permite navegar; cualquier otro botón o envío se detiene antes de llegar a la plataforma. */
  const LIBRES = ['go', 'ficha', 'tab', 'menu', 'menuclose', 'cerrar', 'salir', 'print'];
  const detener = e => { e.preventDefault(); e.stopImmediatePropagation(); toast(AVISO, true); };
  window.addEventListener('click', e => {
    if (!vista) return;
    if (e.target.closest('[data-vc-salir]')) { e.preventDefault(); e.stopImmediatePropagation(); salir(); return; }
    const b = e.target.closest('button, [data-act], input[type=submit], input[type=button]'); if (!b) return;
    if (!LIBRES.includes(b.dataset.act)) detener(e);
  }, true);
  window.addEventListener('submit', e => { if (vista) detener(e); }, true);
  window.addEventListener('change', e => { if (vista && e.target.type === 'file') { e.target.value = ''; detener(e); } }, true);
  window.addEventListener('change', e => { if (e.target.id === 'vc-sel' && e.target.value) entrar(e.target.value); });

  const renderBase = render;
  render = function () {
    if (vista && !candidatos().some(x => x.id === vista.id)) { ui.actor = vista.real; vista = null; }
    renderBase.apply(this, arguments);
    if (!soyAdmin()) return;
    const quien = document.querySelector('header.top .who'); if (!quien) return;
    if (!vista) {
      const lista = candidatos(); if (!lista.length) return;
      quien.insertAdjacentHTML('beforeend', ` <label style="margin-left:14px">Ver como <select id="vc-sel"><option value="">Elija un usuario…</option>${lista.map(x => `<option value="${esc(x.id)}">${esc(x.nombre)} · ${esc(PERFILES[x.perfil] || x.perfil)}</option>`).join('')}</select></label>`);
    } else {
      const t = me();
      const cab = quien.querySelector('span'); if (cab) cab.innerHTML = `Vista de <b>${esc(t.nombre)}</b> · ${esc(PERFILES[t.perfil] || t.perfil)}`;
      document.getElementById('main').insertAdjacentHTML('afterbegin', `<div role="status" style="position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:#fff3cd;color:#5c4400;border:2px solid #c9a227;border-radius:10px;padding:10px 14px;margin-bottom:14px"><span><b>Viendo como ${esc(t.nombre)}</b> · ${esc(PERFILES[t.perfil] || t.perfil)} · solo lectura</span><button type="button" class="btn sm" data-vc-salir>Salir de la vista</button></div>`);
    }
  };
  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
