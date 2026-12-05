'use strict';
/* ==========================================================================
   SUPABASE · cliente mínimo (sesión, tablas, funciones y archivos privados)
   Sin librerías externas. La llave que usa esta página es la llave PÚBLICA (publishable):
   por sí sola no da acceso a nada; los datos se protegen con el inicio de sesión y las reglas de la base.
   ========================================================================== */
const Supa = (() => {
  const C = (typeof AB_CONFIG !== 'undefined' && AB_CONFIG.supabase) || {};
  const URL_ = String(C.url || '').replace(/\/$/, ''), KEY = C.key || '', DOMINIO = C.dominio || 'acceso.cgb.mx';
  const LS = 'ab-supa-sesion';
  let ses = null;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { } };
  const cargar = () => { if (ses) return ses; try { ses = JSON.parse(lsGet(LS) || 'null'); } catch (e) { ses = null; } return ses; };
  const guardar = s => { ses = s; if (s) lsSet(LS, JSON.stringify(s)); else lsDel(LS); };
  const decodificar = jwt => { try { return JSON.parse(decodeURIComponent(escape(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return {}; } };
  const correoDe = u => String(u || '').trim().toLowerCase() + '@' + DOMINIO;
  const err = (m, status) => { const e = new Error(m); e.status = status; return e; };

  function aSesion(j) {
    const p = decodificar(j.access_token);
    const meta = (j.user && j.user.app_metadata) || p.app_metadata || {};
    return { access: j.access_token, refresh: j.refresh_token, exp: (p.exp || 0) * 1000, id: (j.user && j.user.id) || p.sub, meta };
  }
  async function iniciar(usuario, password) {
    const r = await fetch(URL_ + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: correoDe(usuario), password }) });
    if (r.status === 400 || r.status === 401 || r.status === 422) throw err('Usuario o contraseña incorrectos.', 401);
    if (!r.ok) throw err('No se pudo iniciar sesión (código ' + r.status + ').', r.status);
    const s = aSesion(await r.json());
    if (s.meta.activo === false) throw err('Esta cuenta está desactivada. Consulte con la administración del sistema.', 403);
    guardar(s); return s;
  }
  async function renovar() {
    const s = cargar(); if (!s || !s.refresh) throw err('Sesión vencida.', 401);
    const r = await fetch(URL_ + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) });
    if (!r.ok) { guardar(null); throw err('Sesión vencida. Inicie sesión de nuevo.', 401); }
    const n = aSesion(await r.json()); guardar(n); return n;
  }
  /* Token vigente (se renueva solo cuando falta poco para vencer). */
  let renov = null;
  async function token() {
    let s = cargar(); if (!s) throw err('Sin sesión.', 401);
    if (s.exp - Date.now() < 90000) { renov = renov || renovar().finally(() => { renov = null; }); s = await renov; }
    return s.access;
  }
  const hay = () => !!cargar();
  const salir = () => { guardar(null); };
  const meta = () => (cargar() || {}).meta || {};

  async function pedir(metodo, ruta, cuerpo, extra, conSesion = true) {
    const h = Object.assign({ apikey: KEY }, extra || {});
    if (conSesion) h.Authorization = 'Bearer ' + await token(); else h.Authorization = 'Bearer ' + KEY;
    if (cuerpo !== undefined && !(cuerpo instanceof Blob) && !h['Content-Type']) h['Content-Type'] = 'application/json';
    const r = await fetch(URL_ + ruta, { method: metodo, headers: h, cache: 'no-store', body: cuerpo === undefined ? undefined : (cuerpo instanceof Blob ? cuerpo : JSON.stringify(cuerpo)) });
    if (r.status === 401 && conSesion) { try { await renovar(); } catch (e) { throw err('Sesión vencida. Inicie sesión de nuevo.', 401); } return pedir(metodo, ruta, cuerpo, extra, conSesion); }
    return r;
  }
  async function datos(r) {
    if (r.ok) { const t = await r.text(); return t ? JSON.parse(t) : null; }
    let m = 'Error ' + r.status; try { const j = await r.json(); m = j.message || j.msg || j.error || m; } catch (e) { }
    throw err(m, r.status);
  }
  const rest = async (metodo, ruta, cuerpo, extra) => datos(await pedir(metodo, '/rest/v1/' + ruta, cuerpo, extra));
  const rpc = async (nombre, args, conSesion) => datos(await pedir('POST', '/rest/v1/rpc/' + nombre, args || {}, undefined, conSesion !== false));
  const funcion = async (nombre, cuerpo) => datos(await pedir('POST', '/functions/v1/' + nombre, cuerpo || {}));

  /* Foto privada: se pide un enlace temporal (5 minutos) y se descarga como imagen. */
  async function imagenPrivada(bucket, ruta) {
    const r = await pedir('POST', '/storage/v1/object/sign/' + bucket + '/' + ruta.split('/').map(encodeURIComponent).join('/'), { expiresIn: 300 });
    if (r.status === 404 || r.status === 400) return null;
    const j = await datos(r); const u = j.signedURL || j.signedUrl; if (!u) return null;
    const rr = await fetch(URL_ + '/storage/v1' + (u.startsWith('/') ? u : '/' + u)); if (!rr.ok) return null;
    return URL.createObjectURL(await rr.blob());
  }
  return { URL: URL_, KEY, correoDe, iniciar, renovar, token, hay, salir, meta, rest, rpc, funcion, imagenPrivada, sesion: cargar };
})();
