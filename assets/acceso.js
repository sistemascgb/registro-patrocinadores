/* Pantalla de acceso (usuario y contraseña).
   En la versión con Supabase el inicio de sesión es real: la contraseña se valida en el servidor (Supabase Auth)
   y los datos no se entregan sin sesión. Las cuentas las administra el perfil Administrador en Usuarios. */
const SUPA_MODO = typeof AB_CONFIG !== 'undefined' && AB_CONFIG.modo === 'supabase';
const ACCESO_USUARIOS = SUPA_MODO ? [] : [
  { usuario: 'rh', nombre: 'Recursos Humanos', huella: '31d32206c86d78fb8f46cb81cfbbe0b85eb28ab5d0524348340a464e22d8d893' }
];
const Acceso = (() => {
  const CLAVE = 'ab-sesion'; let mem = null;
  const leer = () => { try { return sessionStorage.getItem(CLAVE) || mem; } catch (e) { return mem; } };
  let carga = null;
  const guardar = v => { mem = v; try { if (v) sessionStorage.setItem(CLAVE, v); else sessionStorage.removeItem(CLAVE); } catch (e) { } };
  const huella = async t => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const usuarioActual = () => {
    if (SUPA_MODO) { if (!Supa.hay()) return null; const m = Supa.meta(); return m.usuario ? { usuario: m.usuario, nombre: m.nombre || m.usuario, userId: m.userId || '', perfil: m.perfil || '' } : null; }
    try { const o = JSON.parse(leer() || 'null'); return o && o.usuario ? o : null; } catch (e) { return null; }
  };
  let fallos = 0, hasta = 0;
  function pantalla(alEntrar) {
    const app = document.getElementById('app');
    app.innerHTML = `<main class="login-wrap"><form class="login" id="lg" novalidate aria-labelledby="lg-t"><img class="logo" onerror="this.style.display='none'" src="assets/logo.png" alt="Bellavista Golf &amp; Country Club"><h1 id="lg-t">Control de accesos</h1><p class="muted">Ingrese con su usuario y contraseña.</p>
    <div class="field"><label for="lg-u">Usuario</label><input id="lg-u" type="text" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
    <div class="field"><label for="lg-p">Contraseña</label><div class="pw"><input id="lg-p" type="password" autocomplete="current-password"><button type="button" class="btn t44" id="lg-v" aria-pressed="false">Mostrar</button></div></div>
    <div class="fmsg" id="lg-m" role="alert"></div><button class="btn primary big" type="submit" id="lg-b">Entrar</button>
    <p class="hint">¿Es proveedor y solo necesita registrar una solicitud? Use el enlace del formulario que le envió el club.</p></form></main>`;
    const $ = s => document.querySelector(s); const m = $('#lg-m');
    $('#lg-v').onclick = e => { const p = $('#lg-p'); const ver = p.type === 'password'; p.type = ver ? 'text' : 'password'; e.target.textContent = ver ? 'Ocultar' : 'Mostrar'; e.target.setAttribute('aria-pressed', String(ver)); };
    $('#lg').onsubmit = async e => {
      e.preventDefault(); m.textContent = '';
      const u = $('#lg-u').value.trim().toLowerCase(), p = $('#lg-p').value;
      if (!u || !p) { m.textContent = 'Escriba su usuario y su contraseña.'; (u ? $('#lg-p') : $('#lg-u')).focus(); return; }
      if (Date.now() < hasta) { m.textContent = 'Demasiados intentos. Espere unos segundos e intente de nuevo.'; return; }
      if (SUPA_MODO) {
        const b = $('#lg-b'); b.disabled = true; b.textContent = 'Entrando…';
        try { await Supa.iniciar(u, p); fallos = 0; alEntrar(); return; }
        catch (ex) { fallos++; if (fallos >= 3) hasta = Date.now() + 5000 * Math.min(fallos - 2, 6); m.textContent = ex instanceof TypeError ? 'No hay conexión. Revise su internet e intente de nuevo.' : ex.message; $('#lg-p').value = ''; $('#lg-p').focus(); b.disabled = false; b.textContent = 'Entrar'; return; }
      }
      if (!(window.crypto && crypto.subtle)) { m.textContent = 'Este navegador no permite validar el acceso. Abra el enlace en una conexión segura (https).'; return; }
      const h = await huella(u + ':' + p); let r = ACCESO_USUARIOS.find(x => x.usuario === u && x.huella === h);
      if (!r) { try { await Acceso.precarga(); } catch (e2) { } const x = (typeof db !== 'undefined' && db.usuarios || []).find(y => y.activo !== false && y.usuario === u && y.huella === h); if (x) r = { usuario: x.usuario, nombre: x.nombre }; }
      if (!r) { fallos++; if (fallos >= 3) { hasta = Date.now() + 5000 * Math.min(fallos - 2, 6); } m.textContent = 'Usuario o contraseña incorrectos.'; $('#lg-p').value = ''; $('#lg-p').focus(); return; }
      fallos = 0; guardar(JSON.stringify({ usuario: r.usuario, nombre: r.nombre })); alEntrar();
    };
    $('#lg-u').focus();
  }
  /* Cambio de contraseña propio (obligatorio en el primer acceso o cuando la administración la restablece). */
  function cambiarClave(obligatorio, alTerminar) {
    const d = document.createElement('div'); d.id = 'ab-clave';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(20,32,26,.78);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto');
    const f = 'width:100%;padding:9px 10px;margin:4px 0 12px;border:1px solid #d5ddd5;border-radius:8px;font:inherit;box-sizing:border-box';
    d.innerHTML = `<form style="background:#fff;color:#14201a;max-width:440px;width:100%;border-radius:12px;padding:24px;font-family:'Source Sans 3',system-ui,sans-serif;border-top:5px solid #1c4a36"><h2 style="margin:0 0 6px;font-family:Marcellus,serif;color:#1c4a36">${obligatorio ? 'Elija su nueva contraseña' : 'Cambiar mi contraseña'}</h2>
      <p style="margin:0 0 14px;color:#56645c;font-size:14px">${obligatorio ? 'La contraseña que recibió es temporal. Elija una propia para continuar.' : 'Escriba la nueva contraseña.'} Mínimo 8 caracteres.</p>
      <div id="cc-e" role="alert" style="display:none;background:#fbe9e7;color:#8a1c0e;padding:8px 10px;border-radius:8px;margin-bottom:10px;font-size:14px"></div>
      <label>Nueva contraseña<input id="cc-1" type="password" autocomplete="new-password" style="${f}"></label>
      <label>Repita la contraseña<input id="cc-2" type="password" autocomplete="new-password" style="${f}"></label>
      <button type="submit" id="cc-g" style="background:#1c4a36;color:#fff;border:0;border-radius:8px;padding:10px 18px;font:inherit;font-weight:600;cursor:pointer">Guardar contraseña</button>
      ${obligatorio ? '' : '<button type="button" id="cc-c" style="margin-left:8px;background:none;border:0;color:#1c4a36;text-decoration:underline;cursor:pointer;font:inherit">Cancelar</button>'}</form>`;
    document.body.appendChild(d);
    const e = m => { const x = d.querySelector('#cc-e'); x.textContent = m; x.style.display = 'block'; };
    const c = d.querySelector('#cc-c'); if (c) c.onclick = () => d.remove();
    d.querySelector('form').onsubmit = async ev => {
      ev.preventDefault(); const a = d.querySelector('#cc-1').value, b = d.querySelector('#cc-2').value;
      if (a.length < 8) return e('La contraseña debe tener al menos 8 caracteres.');
      if (a !== b) return e('Las dos contraseñas no coinciden.');
      const g = d.querySelector('#cc-g'); g.disabled = true; g.textContent = 'Guardando…';
      const usuario = Supa.meta().usuario;
      try { await Supa.funcion('usuarios', { accion: 'cambiar_mi_clave', password: a }); }
      catch (ex) { g.disabled = false; g.textContent = 'Guardar contraseña'; e(ex.message || 'No se pudo cambiar la contraseña.'); return; }
      /* Al cambiar la contraseña el servidor cierra la sesión anterior: se inicia una nueva con la contraseña recién elegida. */
      try { await Supa.iniciar(usuario, a); }
      catch (ex) { Supa.salir(); alert('Su contraseña se cambió. Inicie sesión con la nueva.'); location.reload(); return; }
      d.remove(); if (alTerminar) alTerminar(); else if (typeof toast === 'function') toast('Contraseña actualizada.');
    };
    d.querySelector('#cc-1').focus();
  }
  const salir = () => { if (SUPA_MODO) Supa.salir(); guardar(null); location.reload(); };
  return { ok: () => SUPA_MODO ? Supa.hay() : !!usuarioActual(), usuario: usuarioActual, pantalla, huella, cambiarClave, exigeCambio: () => SUPA_MODO && Supa.hay() && Supa.meta().cambiar_clave === true, precarga: () => carga || (carga = ABStore.ready({ overlay: false })), salir };
})();
