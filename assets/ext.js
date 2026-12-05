/* ==========================================================================
   PÁGINAS CON ENLACE PROPIO (formularios y vistas del externo)
   No cargan la navegación administrativa ni enlazan a la matriz.
   ========================================================================== */
const PAGE = document.body.dataset.page;
const HASH = () => decodeURIComponent((location.hash || '').slice(1));
const extHead = (sub) => `<header class="ext-head"><div class="in"><div class="w">BELLAVISTA</div><div class="s">Golf &amp; Country Club · ${sub}</div></div></header>`;
/* ---------- Aviso de privacidad (casilla + consulta dentro de la plataforma) ---------- */
const PRIV_TXT = 'He leído el Aviso de Privacidad y acepto que Bellavista Golf & Country Club utilice mis datos personales para gestionar mi solicitud de acceso';
const priv = (punto) => `<div class="priv-box"><label class="check"><input type="checkbox" id="priv"><span class="req-m">${PRIV_TXT}${punto ? '.' : ''}</span></label><button type="button" class="linkbtn" id="aviso-ver">Consultar el Aviso de Privacidad</button></div>`;
function bindAviso(root) {
  const b = (root || document).querySelector('#aviso-ver'); if (!b) return;
  b.onclick = () => {
    const a = ABStore.avisoCfg(); const url = String(a.url || '').trim(); const texto = String(a.texto || '').trim();
    if (url && !texto) { window.open(url, '_blank', 'noopener'); return; }
    const cuerpo = texto ? texto.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('') + (url ? `<p><a href="${esc(url)}" target="_blank" rel="noopener">Abrir en la página del club</a></p>` : '') : '<p>El texto aprobado del Aviso de Privacidad aún no ha sido proporcionado por el club. [DATO]</p>';
    const o = document.createElement('div'); o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = `<div class="modal"><h2>Aviso de Privacidad</h2><div class="aviso-txt">${cuerpo}</div><div class="row-actions"><button class="btn primary" type="button" id="aviso-x">Cerrar</button></div></div>`;
    document.body.appendChild(o); $('#aviso-x').onclick = () => o.remove(); o.addEventListener('click', e => { if (e.target === o) o.remove(); });
  };
}
const hr = (a, b) => `${a} – ${b} h`;
const limTxt = iso => `${fmtD(iso.slice(0, 10))} · ${iso.slice(11, 16)} h`;
function mount(html) { $('#app').innerHTML = simBar('') + html; drawQR(); bindAviso(); }

const DEF_VEH = [['marca', 'Marca'], ['modelo', 'Modelo'], ['color', 'Color'], ['placas', 'Placas', 'text', 'style="text-transform:uppercase"']];
const DEF_MATC = [['desc', 'Descripción'], ['cant', 'Cantidad', 'number', 'min="1"'], ['medidas', 'Medidas (cuando aplique)'], ['marca', 'Marca (opcional)']];

/* ---------- Proveedores: filas, imagen, cámara ---------- */
const PV_PER = [['nombre', 'Nombre de la persona que ingresa', 'text', '', true], ['tel', 'Teléfono (opcional)', 'tel', 'placeholder="10 dígitos" inputmode="tel"'], ['correo', 'Correo (opcional)', 'email', 'inputmode="email"']];
const PV_MAT = [['desc', 'Descripción', 'text', '', true], ['cant', 'Cantidad', 'number', 'min="1"', true], ['marca', 'Marca']];
const PV_VEH = [['marca', 'Marca', 'text', '', true], ['modelo', 'Modelo', 'text', '', true], ['color', 'Color'], ['placas', 'Placas', 'text', 'style="text-transform:uppercase"', true]];
let PV_FOTO = null; /* { blob, url, nombre } de la identificación elegida */
function pvQuitarFoto() { if (PV_FOTO && PV_FOTO.url) URL.revokeObjectURL(PV_FOTO.url); PV_FOTO = null; }
const pvEsMovil = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const pvDataUrl = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error('No se pudo leer la imagen.')); r.readAsDataURL(blob); });
function pvCargarImg(file) { return new Promise((ok, mal) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); mal(new Error('img')); }; im.src = u; }); }
/* Valida (JPG, PNG o HEIC; 5 MB si viene del dispositivo), corrige la orientación y comprime en el navegador (lado mayor ≤ 1600 px). */
async function pvPrepararImagen(file, desdeCamara) {
  const nombre = file.name || 'identificacion.jpg'; const ext = (nombre.split('.').pop() || '').toLowerCase();
  const tipoOk = /^image\/(jpeg|png|heic|heif)$/.test(file.type) || ['jpg', 'jpeg', 'png', 'heic', 'heif'].includes(ext);
  if (!desdeCamara && !tipoOk) throw new Error('Formato no admitido. Use una imagen JPG, PNG o HEIC.');
  if (!desdeCamara && file.size > 5 * 1024 * 1024) throw new Error('La imagen pesa más de 5 MB. Elija una más ligera.');
  if (file.size > 40 * 1024 * 1024) throw new Error('La imagen es demasiado pesada.');
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e1) { try { src = await pvCargarImg(file); } catch (e2) { throw new Error(/heic|heif/i.test(file.type + ' ' + ext) ? 'Este navegador no puede abrir imágenes HEIC. Use «Tomar foto» o una imagen JPG o PNG.' : 'No se pudo abrir la imagen. Pruebe con otra foto.'); } }
  const w0 = src.width, h0 = src.height; if (!w0 || !h0) throw new Error('No se pudo abrir la imagen. Pruebe con otra foto.');
  const k = Math.min(1, 1600 / Math.max(w0, h0)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); if (src.close) src.close();
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)); if (!blob) throw new Error('No se pudo preparar la imagen.');
  return { blob, url: URL.createObjectURL(blob), nombre: nombre.replace(/\.[^.]+$/, '') + '.jpg' };
}
/* Escritorio: cámara web con vista previa y "Repetir". Si el navegador o el visor la bloquea, se usa "Cargar desde el dispositivo". */
async function pvAbrirCamara(root, alUsar) {
  const msg = root.querySelector('#ine-m'); msg.textContent = '';
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) { msg.innerHTML = 'Esta ventana no permite usar la cámara directamente. <button type="button" class="btn t44 cam-alt" id="ine-cam2">Abrir la cámara del dispositivo</button>'; const b = msg.querySelector('#ine-cam2'); if (b) b.onclick = () => { const i = root.querySelector('#ine-in-cam'); if (i) i.click(); }; const i = root.querySelector('#ine-in-cam'); if (i) { try { i.click(); } catch (_) { } } return; }
  let stream;
  const alterna = () => { msg.innerHTML = 'No se pudo abrir la cámara de esta ventana. <button type="button" class="btn t44 cam-alt" id="ine-cam2">Abrir la cámara del dispositivo</button>'; const b = msg.querySelector('#ine-cam2'); if (b) b.onclick = () => { const i = root.querySelector('#ine-in-cam'); if (i) i.click(); }; };
  try { stream = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false }); }
  catch (e1) { try { stream = await md.getUserMedia({ video: true, audio: false }); } catch (e2) { alterna(); const i = root.querySelector('#ine-in-cam'); if (i) { try { i.click(); } catch (_) { } } return; } }
  const o = document.createElement('div'); o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Tomar foto de la identificación');
  o.innerHTML = `<div class="modal cam"><h2>Tomar foto</h2><div class="cam-box"><video id="cam-v" autoplay playsinline muted></video><img id="cam-img" alt="Foto tomada" hidden></div><p class="hint">Encuadre la identificación completa, sin reflejos y con el texto legible.</p><div class="row-actions"><button type="button" class="btn primary t44" id="cam-shot">Capturar</button><button type="button" class="btn t44" id="cam-redo" hidden>Repetir</button><button type="button" class="btn primary t44" id="cam-use" hidden>Usar esta foto</button><button type="button" class="btn t44" id="cam-x">Cancelar</button></div><div class="fmsg" id="cam-m" role="alert"></div></div>`;
  document.body.appendChild(o);
  const $o = s => o.querySelector(s); const v = $o('#cam-v'), im = $o('#cam-img'), m = $o('#cam-m'), shot = $o('#cam-shot'), redo = $o('#cam-redo'), use = $o('#cam-use');
  let tomada = null, prev = null;
  const alEsc = e => { if (e.key === 'Escape') cerrar(); };
  function cerrar() { stream.getTracks().forEach(t => t.stop()); document.removeEventListener('keydown', alEsc); if (prev) URL.revokeObjectURL(prev); o.remove(); const b = root.querySelector('#ine-cam'); if (b) b.focus(); }
  document.addEventListener('keydown', alEsc);
  v.srcObject = stream; v.play().catch(() => { });
  $o('#cam-x').onclick = cerrar; o.addEventListener('click', e => { if (e.target === o) cerrar(); });
  shot.onclick = () => {
    if (!v.videoWidth) { m.textContent = 'La cámara aún no está lista. Espere un momento.'; return; }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(b => { if (!b) { m.textContent = 'No se pudo tomar la foto. Intente de nuevo.'; return; } m.textContent = ''; tomada = b; if (prev) URL.revokeObjectURL(prev); prev = URL.createObjectURL(b); im.src = prev; im.hidden = false; v.hidden = true; shot.hidden = true; redo.hidden = false; use.hidden = false; use.focus(); }, 'image/jpeg', 0.92);
  };
  redo.onclick = () => { tomada = null; im.hidden = true; v.hidden = false; shot.hidden = false; redo.hidden = true; use.hidden = true; shot.focus(); };
  use.onclick = async () => { try { const r = await pvPrepararImagen(new File([tomada], 'identificacion.jpg', { type: 'image/jpeg' }), true); cerrar(); alUsar(r); } catch (e) { m.textContent = e.message; } };
  shot.focus();
}
function ineBlock() {
  const prueba = ABStore.ineModo() === 'prueba';
  return `${prueba ? '<div class="note warn">Modo de pruebas: use imágenes ficticias, no una identificación real.</div>' : ''}<p class="hint">Foto de la identificación oficial vigente del responsable. Tómela con la cámara o cárguela desde su dispositivo (JPG, PNG o HEIC, máximo 5 MB). Se guarda en un archivo privado vinculado a esta solicitud; no aparece en el pase, en confirmaciones ni en vistas públicas.</p>
  <div class="ine-lado"><div class="ine-prev" id="ine-prev" aria-live="polite"><span class="muted">Sin imagen</span></div>
  <div class="row-actions"><button type="button" class="btn t44" id="ine-cam">Tomar foto</button><button type="button" class="btn t44" id="ine-file">Cargar desde el dispositivo</button><button type="button" class="btn t44" id="ine-q" hidden>Quitar</button></div>
  <input type="file" id="ine-in-cam" accept="image/*" capture="environment" hidden><input type="file" id="ine-in-file" accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif" hidden>
  <div class="fmsg" id="ine-m" role="alert"></div><p class="hint" id="ine-note" hidden></p></div>`;
}

/* ---------- Proveedores: secciones con interruptor "No aplica" ---------- */
const pvHdr = (id, n, titulo, sw) => `<div class="fs-h"><h2 class="fs-t" id="t-${id}"><span class="n">${n}</span>${titulo}</h2>${sw ? `<button type="button" class="sw" role="switch" aria-checked="false" data-sw="${id}" aria-labelledby="swl-${id} t-${id}"><span class="sw-l" id="swl-${id}">No aplica</span><span class="sw-track" aria-hidden="true"><span class="sw-knob"></span></span></button>` : ''}</div>`;
const pvSec = (id, n, titulo, cuerpo, sw) => sw
  ? `<section class="fs has-sw" id="fs-${id}" role="group" aria-labelledby="t-${id}">${pvHdr(id, n, titulo, true)}<div class="fmsg" id="m-sw-${id}" role="alert"></div><div class="fs-w"><div class="fs-i"><fieldset class="fs-b" id="b-${id}">${cuerpo}</fieldset></div></div></section>`
  : `<section class="fs" id="fs-${id}" role="group" aria-labelledby="t-${id}">${pvHdr(id, n, titulo, false)}${cuerpo}</section>`;
/* Encendido = "No aplica": la sección se colapsa y atenúa, sus campos se deshabilitan (conservan lo escrito) y no se validan ni se envían. */
function pvNA(root, id, on) {
  const fs = root.querySelector('#fs-' + id); if (!fs) return;
  fs.classList.toggle('na', on);
  const sw = fs.querySelector('[data-sw]'); if (sw) sw.setAttribute('aria-checked', on ? 'true' : 'false');
  const b = fs.querySelector('.fs-b'); if (b) b.disabled = on;
  const w = fs.querySelector('.fs-w'); if (w) { if (on) w.setAttribute('inert', ''); else w.removeAttribute('inert'); }
  fs.querySelectorAll('[aria-invalid="true"]').forEach(el => { el.setAttribute('aria-invalid', 'false'); el.removeAttribute('aria-describedby'); });
  fs.querySelectorAll('.fmsg').forEach(m => { m.textContent = ''; });
}
function pvFilas(root, kind) {
  return Array.from(root.querySelectorAll(`#dyn-${kind} .dynrow`)).map(row => { const o = {}; row.querySelectorAll('[data-f]').forEach(i => { o[i.dataset.f] = i.value.trim(); o['_el_' + i.dataset.f] = i; }); return o; })
    .filter(o => Object.keys(o).some(k => !k.startsWith('_el_') && o[k]));
}
let pvUid = 0;
function pvMarcar(el, msg) {
  if (!el) return !msg;
  const f = el.closest('.field') || el.closest('.priv-box') || el.parentElement; let m = f.querySelector(':scope > .fmsg');
  if (!m) { m = document.createElement('div'); m.className = 'fmsg'; m.setAttribute('role', 'alert'); m.id = 'fm-' + (el.id || ++pvUid); f.appendChild(m); }
  m.textContent = msg || ''; el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) el.setAttribute('aria-describedby', m.id); else el.removeAttribute('aria-describedby');
  return !msg;
}

/* ---------- Proveedores ---------- */
/* host: contenedor dentro del menú lateral (index.html). Sin host, es la página propia formularios/proveedores.html. */
const LOGO_SRC = (() => { const e = document.querySelector('script[src*="assets/ext.js"]'); const b = e ? e.getAttribute('src').replace(/assets\/ext\.js.*$/, '') : ''; return b + 'assets/logo.png'; })();
function pageProveedores(done, host) {
  pvQuitarFoto();
  const cab = host ? '' : extHead('Proveedores');
  const puesto = html => { if (host) { host.innerHTML = html; bindAviso(host); } else mount(html); };
  const root = host || $('#app');
  const q = s => root.querySelector(s), qa = s => Array.from(root.querySelectorAll(s));
  if (done) {
    puesto(cab + `<div class="ext-wrap"><h1>Solicitud recibida</h1><div class="note ok"><b>Folio ${esc(done)}.</b> Su solicitud llegó al club y está pendiente de revisión de Recursos Humanos. Enviarla no autoriza el acceso: recibirá la confirmación y el pase por correo.</div><div class="row-actions"><button class="btn t44" id="otra" type="button">Registrar otra solicitud</button></div></div>`);
    q('#otra').onclick = () => pageProveedores(null, host); return;
  }
  const radios = Object.entries(MODALIDADES).map(([k, l]) => `<label class="radio"><input type="radio" name="mod" value="${k}"><span>${l}</span></label>`).join('');
  const s01 = pvSec('tipo', '01', 'Tipo de visita', `<div class="radios" role="radiogroup" aria-label="Tipo de visita" aria-required="true">${radios}</div><div class="fmsg" id="m-mod" role="alert"></div><p class="hint" id="paqnote" hidden>La guía identifica la entrega; <b>no autoriza el ingreso de ninguna persona</b>. El repartidor entrega en caseta conforme al procedimiento aprobado por RH [DATO: procedimiento].</p>`);
  const s02 = pvSec('emp', '02', 'Empresa del proveedor', `<div class="fgrid"><div class="field"><label class="req-m" for="razon">Razón social</label><input type="text" id="razon"></div><div class="field"><label class="req-m" for="cnom">Nombre del solicitante</label><input type="text" id="cnom"></div><div class="field"><label class="req-m" for="cmail">Correo de contacto</label><input type="email" id="cmail" inputmode="email"></div><div class="field"><label class="req-m" for="ctel">Teléfono</label><input type="tel" id="ctel" inputmode="tel" placeholder="10 dígitos"></div></div>`);
  const s03 = pvSec('rec', '03', '¿Quién recibe en el club?', `<div class="fgrid"><div class="field"><label class="req-m" for="rarea">Área que recibe</label><select id="rarea"><option value="">Elija…</option>${CFG.areas.map(a => `<option>${a}</option>`).join('')}</select></div><div class="field"><label class="req-m" for="rper">Persona que recibe</label><input type="text" id="rper"></div></div>`);
  const s04 = pvSec('fec', '04', 'Fechas y horario', `<div class="fgrid"><div class="field"><label class="req-m" for="fini">Fecha de inicio</label><input type="text" data-fecha inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" id="fini"></div><div class="field"><label class="req-m" for="ffin">Fecha de término</label><input type="text" data-fecha inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" id="ffin"><div class="fmsg" id="m-ffin" role="alert"></div></div><div class="field"><label class="req-m" for="hini">Hora de ingreso</label><input type="time" id="hini"></div><div class="field"><label class="req-m" for="hfin">Hora de salida</label><input type="time" id="hfin"><div class="fmsg" id="m-hfin" role="alert"></div></div></div><p class="hint">La fecha de término y la hora de salida se sugieren al elegir inicio e ingreso; puedes cambiarlas. La puerta la asigna el club al autorizar.</p>`);
  const s05 = pvSec('per', '05', 'Personas que ingresarán', `<p class="hint">Quien efectivamente entra al club. Solo el responsable necesita teléfono y correo; los demás campos son opcionales. El responsable presenta identificación oficial.</p><div class="resp-box"><div class="lbl">Responsable</div><div class="fgrid"><div class="field"><label class="req-m" for="rnom">Nombre del responsable</label><input type="text" id="rnom"></div><div class="field"><label class="req-m" for="rtel">Teléfono</label><input type="tel" id="rtel" inputmode="tel" placeholder="10 dígitos"></div><div class="field"><label class="req-m" for="rmail">Correo</label><input type="email" id="rmail" inputmode="email"></div></div></div><div class="lbl">Personas adicionales</div>${dynBlock('per', PV_PER, [], '+ Agregar persona', 15)}`);
  const s06 = pvSec('paq', '06', 'Entrega por paquetería', `<p class="hint">Se llena si la visita es por paquetería.</p><div class="fgrid"><div class="field"><label class="req-m" for="guia">Guía o referencia</label><input type="text" id="guia"></div><div class="field"><label class="req-m" for="paqueteria">Empresa de paquetería</label><input type="text" id="paqueteria"></div><div class="field"><label class="req-m" for="bultos">Cantidad de paquetes</label><input type="number" id="bultos" min="1" step="1" inputmode="numeric" value="1"></div></div>`, true);
  const s07 = pvSec('merc', '07', 'Mercancía que se entrega', `<p class="hint">Lo que se queda en el club.</p>${dynBlock('merc', PV_MAT, [{}], '+ Agregar mercancía')}<div class="fmsg" id="m-merc" role="alert"></div>`, true);
  const s08 = pvSec('eq', '08', 'Equipo o instalaciones que se retiran después', `<p class="hint">Lo que se llevará de regreso al término del trabajo.</p>${dynBlock('eq', PV_MAT, [{}], '+ Agregar equipo o instalación')}<div class="fmsg" id="m-eq" role="alert"></div>`, true);
  const s09 = pvSec('veh', '09', 'Vehículos', `${dynBlock('veh', PV_VEH, [{}], '+ Agregar vehículo', 10)}<div class="fmsg" id="m-veh" role="alert"></div>`, true);
  const s10 = pvSec('ine', '10', 'Identificación oficial del responsable', ineBlock(), true);
  const s11 = pvSec('obs', '11', 'Observaciones', `<textarea id="obs" aria-label="Observaciones" maxlength="1000"></textarea>${priv(true)}`);
  puesto(cab + `<div class="ext-wrap"><div><img class="logo logo-form" src="${LOGO_SRC}" alt="Bellavista Golf &amp; Country Club"><div class="eyebrow">Formulario de proveedores</div><h1>Solicitud de acceso de proveedores</h1><p class="muted">Para entregas, servicios, instalaciones y paquetería. Los campos con * son obligatorios. Enviar la solicitud no autoriza el acceso.</p></div>
  <form class="req" id="f" novalidate>${s01}${s02}${s03}${s04}${s05}${s06}${s07}${s08}${s09}${s10}${s11}
   <div id="err" class="note err" hidden role="alert"></div>
   <button class="btn primary big" type="submit" id="enviar">Enviar solicitud</button></form></div>`);

  const fi = q('#fini'), ff = q('#ffin'), hi = q('#hini'), hf = q('#hfin');
  const orden = () => {
    pvMarcar(ff, ''); pvMarcar(hf, ''); if (!fi.value || !ff.value) return true;
    if (ff.value < fi.value) return pvMarcar(ff, 'La fecha de término no puede ser anterior a la de inicio.');
    if (hi.value && hf.value && ff.value === fi.value && hf.value <= hi.value) return pvMarcar(hf, 'La hora de salida debe ser posterior a la de ingreso.');
    return true;
  };
  function sugerirSalida() { if (!hi.value) return; const m = toMin(hi.value) + 15; if (!hf.dataset.manual) hf.value = fromMin(m % 1440); if (!ff.dataset.manual && fi.value) ff.value = (!hf.dataset.manual && m >= 1440) ? addD(fi.value, 1) : fi.value; }
  ff.addEventListener('input', () => { ff.dataset.manual = '1'; orden(); }); hf.addEventListener('input', () => { hf.dataset.manual = '1'; orden(); });
  fi.addEventListener('change', () => { if (fi.value && !ff.dataset.manual) ff.value = (hi.value && !hf.dataset.manual && toMin(hi.value) + 15 >= 1440) ? addD(fi.value, 1) : fi.value; orden(); });
  hi.addEventListener('change', () => { sugerirSalida(); orden(); });
  /* El tipo de visita ordena las secciones que dependen de él: con paquetería no hay personas ni vehículos y la sección 06 aplica; con otro tipo, 06 pasa a "No aplica" (se puede cambiar). */
  qa('input[name=mod]').forEach(r => r.onchange = () => { if (!r.checked) return; const p = r.value === 'paqueteria'; const g = q('#m-mod'); g.textContent = ''; q('#fs-per').hidden = p; q('#fs-veh').hidden = p; q('#paqnote').hidden = !p; pvNA(root, 'paq', !p); });
  root.onclick = ev => { const sw = ev.target.closest && ev.target.closest('[data-sw]'); if (sw && root.contains(sw)) pvNA(root, sw.dataset.sw, sw.getAttribute('aria-checked') !== 'true'); };
  const limpiar = ev => { const t = ev.target; if (t && t.getAttribute && t.getAttribute('aria-invalid') === 'true') pvMarcar(t, ''); };
  root.oninput = limpiar; root.onchange = limpiar;

  /* Foto de identificación: cámara (móvil) o cámara web (escritorio) y archivo; se comprime antes de guardarse. */
  const setFoto = f => {
    pvQuitarFoto(); PV_FOTO = f; const p = q('#ine-prev'); p.textContent = '';
    if (f) { const im = document.createElement('img'); im.alt = 'Vista previa de la identificación'; im.src = f.url; p.appendChild(im); q('#ine-m').textContent = ''; } else { const s = document.createElement('span'); s.className = 'muted'; s.textContent = 'Sin imagen'; p.appendChild(s); }
    q('#ine-q').hidden = !f; q('#ine-cam').textContent = f ? 'Tomar otra foto' : 'Tomar foto'; q('#ine-file').textContent = f ? 'Cargar otra desde el dispositivo' : 'Cargar desde el dispositivo';
  };
  const alElegir = (inp, camara) => { inp.onchange = async () => { const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return; const m = q('#ine-m'); m.textContent = ''; try { setFoto(await pvPrepararImagen(f, camara)); } catch (e) { m.textContent = e.message; } }; };
  alElegir(q('#ine-in-cam'), true); alElegir(q('#ine-in-file'), false);
  q('#ine-file').onclick = () => q('#ine-in-file').click();
  q('#ine-cam').onclick = () => { if (pvEsMovil()) q('#ine-in-cam').click(); else pvAbrirCamara(root, setFoto); };
  q('#ine-q').onclick = () => setFoto(null);
  if (ABStore.esArtefacto()) ABStore.subidaDisponible().then(ok => { if (ok) return; ['#ine-cam', '#ine-file'].forEach(s => { const b = q(s); if (b) b.disabled = true; }); const n = q('#ine-note'); if (n) { n.hidden = false; n.textContent = 'Esta sesión no puede guardar archivos, por eso no se puede cargar la foto. Si no puede cargarla, active «No aplica» y presente su identificación oficial vigente al ingresar.'; } });
  bindAviso(root);
  /* Personas ya registradas en solicitudes de proveedores: se sugieren al escribir el nombre y completan teléfono y correo. */
  (() => {
    const folios = new Set(db.solicitudes.filter(x => x.tipo === 'proveedor').map(x => x.folio)); const ids = new Set(db.participantes.filter(x => folios.has(x.folio)).map(x => x.personaId));
    const lista = db.personas.filter(p => ids.has(p.id) && p.nombre).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const dl = document.createElement('datalist'); dl.id = 'dl-personas-' + (host ? 'h' : 'p');
    lista.forEach(p => { const o = document.createElement('option'); o.value = p.nombre; o.label = [p.tel, p.correo].filter(Boolean).join(' · '); dl.appendChild(o); });
    root.appendChild(dl);
    const ligar = i => { if (i && !i.getAttribute('list')) i.setAttribute('list', dl.id); };
    ligar(q('#rnom')); root.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('#dyn-per [data-f=nombre]')) ligar(e.target); });
    root.addEventListener('change', e => {
      const t = e.target; const esResp = t.id === 'rnom'; if (!esResp && !(t.matches && t.matches('#dyn-per [data-f=nombre]'))) return;
      const p = lista.find(x => norm(x.nombre) === norm(t.value)); if (!p) return;
      const caja = esResp ? [q('#rtel'), q('#rmail')] : [t.closest('.dynrow').querySelector('[data-f=tel]'), t.closest('.dynrow').querySelector('[data-f=correo]')];
      if (caja[0] && !caja[0].value && p.tel) caja[0].value = p.tel; if (caja[1] && !caja[1].value && p.correo) caja[1].value = p.correo;
    });
  })();

  const noAp = id => q('#fs-' + id).classList.contains('na');
  function validar() {
    const E = []; const mal = (el, msg) => { pvMarcar(el, msg); E.push(el); return false; }; const bien = el => pvMarcar(el, '');
    const exige = (id, msg) => { const el = q('#' + id); if (el.hasAttribute('data-fecha') && !el.value && fechaRaw(el)) return mal(el, 'Escriba una fecha válida con formato dd/mm/aaaa.'); return el.value.trim() ? (bien(el), true) : mal(el, msg); };
    const correo = (el, vacio) => { const v = el.value.trim(); if (!v) return mal(el, vacio); if (!emailOk(v)) return mal(el, 'Escriba un correo válido, por ejemplo nombre@empresa.com.'); return bien(el); };
    const tel = (el, vacio) => { const v = el.value.trim(); if (!v) return mal(el, vacio); if (!telOk(v)) return mal(el, 'El teléfono debe tener 10 dígitos.'); return bien(el); };
    qa('.fmsg[id^="m-sw-"]').forEach(m => { m.textContent = ''; });
    const sel = q('input[name=mod]:checked'); const modo = sel ? sel.value : '';
    const g = q('#m-mod'); if (!sel) { g.textContent = 'Elija el tipo de visita.'; E.push(g); } else g.textContent = '';
    exige('razon', 'Escriba la razón social.'); exige('cnom', 'Escriba el nombre del solicitante.'); correo(q('#cmail'), 'Escriba el correo de contacto.'); tel(q('#ctel'), 'Escriba el teléfono de contacto.');
    exige('rarea', 'Elija el área que recibe.'); exige('rper', 'Escriba la persona que recibe.');
    exige('fini', 'Indique la fecha de inicio (dd/mm/aaaa).'); exige('ffin', 'Indique la fecha de término (dd/mm/aaaa).'); exige('hini', 'Indique la hora de ingreso.'); exige('hfin', 'Indique la hora de salida.');
    if (fi.value && ff.value) { if (ff.value < fi.value) mal(ff, 'La fecha de término no puede ser anterior a la de inicio.'); else if (hi.value && hf.value && ff.value === fi.value && hf.value <= hi.value) mal(hf, 'La hora de salida debe ser posterior a la de ingreso.'); }
    if (!q('#fs-per').hidden) {
      const vistos = new Set(); if (exige('rnom', 'Escriba el nombre del responsable.')) vistos.add(norm(q('#rnom').value));
      tel(q('#rtel'), 'Escriba el teléfono del responsable.'); correo(q('#rmail'), 'Escriba el correo del responsable.');
      pvFilas(root, 'per').forEach(f => {
        if (!f.nombre) mal(f._el_nombre, 'Escriba el nombre de la persona.'); else if (vistos.has(norm(f.nombre))) mal(f._el_nombre, 'Este nombre está repetido.'); else { vistos.add(norm(f.nombre)); bien(f._el_nombre); }
        if (f.tel && !telOk(f.tel)) mal(f._el_tel, 'El teléfono debe tener 10 dígitos, o déjelo vacío.'); else bien(f._el_tel);
        if (f.correo && !emailOk(f.correo)) mal(f._el_correo, 'Escriba un correo válido, o déjelo vacío.'); else bien(f._el_correo);
      });
    }
    if (!noAp('paq')) {
      exige('guia', 'Escriba la guía o referencia de la entrega.'); exige('paqueteria', 'Escriba la empresa de paquetería.');
      const b = q('#bultos'); const v = b.value.trim(); if (!v) mal(b, 'Escriba la cantidad de paquetes.'); else if (!/^\d+$/.test(v) || +v < 1) mal(b, 'La cantidad debe ser un número entero de 1 o más.'); else bien(b);
    } else if (modo === 'paqueteria') { q('#m-sw-paq').textContent = 'Si la visita es por paquetería, llene esta sección: apague «No aplica».'; E.push(q('#fs-paq .sw')); }
    const mats = (id, kind, msgSec) => {
      if (noAp(id)) { if (id === 'merc' && modo === 'entrega') { q('#m-sw-merc').textContent = 'Una entrega debe describir la mercancía: apague «No aplica».'; E.push(q('#fs-merc .sw')); } return; }
      const fs = pvFilas(root, kind); const m = q('#m-' + kind); m.textContent = '';
      if (!fs.length) { m.textContent = msgSec; E.push(m); return; }
      fs.forEach(f => { if (!f.desc) mal(f._el_desc, 'Escriba la descripción.'); else bien(f._el_desc); if (!f.cant) mal(f._el_cant, 'Escriba la cantidad.'); else if (!(+f.cant > 0)) mal(f._el_cant, 'La cantidad debe ser mayor a 0.'); else bien(f._el_cant); });
    };
    mats('merc', 'merc', 'Agregue al menos un renglón o active «No aplica».'); mats('eq', 'eq', 'Agregue al menos un renglón o active «No aplica».');
    if (!q('#fs-veh').hidden && !noAp('veh')) {
      const fs = pvFilas(root, 'veh'); const m = q('#m-veh'); m.textContent = '';
      if (!fs.length) { m.textContent = 'Agregue al menos un vehículo o active «No aplica».'; E.push(m); }
      fs.forEach(f => { if (!f.marca) mal(f._el_marca, 'Escriba la marca.'); else bien(f._el_marca); if (!f.modelo) mal(f._el_modelo, 'Escriba el modelo.'); else bien(f._el_modelo); if (!f.placas) mal(f._el_placas, 'Escriba las placas.'); else bien(f._el_placas); });
    }
    if (!noAp('ine')) { const m = q('#ine-m'); if (!PV_FOTO) { m.textContent = 'Tome o cargue la foto de la identificación del responsable.'; E.push(q('#ine-prev')); } else m.textContent = ''; }
    const pv = q('#priv'); if (!pv.checked) mal(pv, 'Acepte el Aviso de Privacidad para enviar la solicitud.'); else bien(pv);
    return { E, modo };
  }
  q('#f').onsubmit = async e => {
    e.preventDefault(); const eb = q('#err'); const r = validar();
    if (r.E.length) { eb.innerHTML = `<b>Revise los campos marcados.</b> Hay ${r.E.length} dato(s) por completar o corregir.`; eb.hidden = false; const p = r.E[0]; p.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (typeof p.focus === 'function') p.focus({ preventScroll: true }); return; }
    eb.hidden = true; const v = id => q('#' + id).value.trim(); const modo = r.modo; const paq = modo === 'paqueteria';
    const mat = kind => pvFilas(root, kind).map(f => ({ desc: f.desc, cant: +f.cant, marca: f.marca || '' }));
    const secciones = {
      paqueteria: noAp('paq') ? { aplica: false } : { aplica: true, guia: v('guia'), paqueteria: v('paqueteria'), paquetes: +v('bultos') },
      mercancia: noAp('merc') ? { aplica: false } : { aplica: true, items: mat('merc') },
      retira: noAp('eq') ? { aplica: false } : { aplica: true, items: mat('eq') },
      vehiculos: (paq || noAp('veh')) ? { aplica: false } : { aplica: true, items: pvFilas(root, 'veh').map(f => ({ marca: f.marca, modelo: f.modelo, color: f.color || '', placas: f.placas })) },
      identificacion: noAp('ine') ? { aplica: false } : { aplica: true, frente: null }
    };
    const personas = paq ? [] : [{ nombre: v('rnom'), tel: v('rtel').replace(/\D/g, ''), correo: v('rmail'), responsable: true }].concat(pvFilas(root, 'per').map(f => ({ nombre: f.nombre, tel: (f.tel || '').replace(/\D/g, ''), correo: f.correo || '', responsable: false })));
    const d = { modalidad: modo, empresa: { razon: v('razon') }, contacto: { nombre: v('cnom'), correo: v('cmail'), tel: v('ctel').replace(/\D/g, '') }, recibe: { area: v('rarea'), persona: v('rper') }, fini: v('fini'), ffin: v('ffin'), hini: v('hini'), hfin: v('hfin'), personas, secciones, obs: v('obs') };
    const btn = q('#enviar'); const txt0 = btn.textContent; btn.disabled = true; btn.textContent = 'Enviando…'; let idSubida = null, registrada = false, paso = 'inicio';
    try {
      paso = 'foto';
      if (secciones.identificacion.aplica) {
        if (ABStore.esArtefacto()) { const up = await ABStore.subirImagen(PV_FOTO.blob); idSubida = up.id; secciones.identificacion.frente = { assetId: up.id, nombre: PV_FOTO.nombre }; }
        else secciones.identificacion.frente = { dataUrl: await pvDataUrl(PV_FOTO.blob), nombre: PV_FOTO.nombre };
      }
      paso = 'actualizar'; await ABStore.actualizar(); paso = 'registrar'; const res = api.recibirFormulario('proveedores', d); registrada = true; paso = 'guardar'; await ABStore.guardarAhora();
      pageProveedores(res.folio, host); window.scrollTo({ top: 0 });
    } catch (ex) {
      if (idSubida && !registrada) ABStore.borrarImagen(idSubida);
      btn.disabled = false; btn.textContent = txt0;
      if (ex && ex.code === 'sin_assets') errBox(eb, 'Esta sesión no puede guardar la foto. Active «No aplica» en la identificación o abra el formulario con una cuenta autorizada.');
      else if (isAppErr(ex)) errBox(eb, ex.message);
      else if (registrada) errBox(eb, 'La solicitud quedó registrada, pero no se pudo confirmar el guardado. No la envíe de nuevo: use «Sincronizar» y revise el indicador.');
      else { console.error('Envío de solicitud, paso ' + paso, ex); errBox(eb, 'No se pudo guardar la solicitud. Revise su conexión e intente de nuevo. [Detalle técnico: paso «' + paso + '» · ' + String((ex && (ex.code || ex.name)) || 'error') + ' · ' + String((ex && ex.message) || ex).slice(0, 160) + ']'); }
    }
  };
}

/* ---------- Patrocinadores (enlace por torneo) ---------- */
function infoTorneo(t, p) {
  p = p || {}; const puerta = p.puerta || t.puerta; const ing = p.ingresoParticular;
  return `<div class="fixed-info"><div><span>Fecha</span>${rango(t.fini, t.ffin)}</div><div><span>Zona de montaje</span>${esc(t.zona)}</div>
  <div><span>Horario general de montaje</span>${fmtD(t.fechaMontaje)} · ${hr(t.montaje[0], t.montaje[1])}<small class="hint">El montaje debe quedar terminado antes de que cierre este horario</small></div>
  <div><span>${ing ? 'Tu horario de ingreso para montaje' : 'Horario general de ingreso para montaje'}</span>${hr(ing ? ing[0] : t.ingresoIni, ing ? ing[1] : t.ingresoFin)}</div>
  <div><span>Puerta de ingreso</span>${esc(puerta)}</div>
  <div><span>Horario de desmontaje</span>${fmtD(t.desmontaje[0])} · ${hr(t.desmontaje[1], t.desmontaje[2])}</div>
  <div class="lim"><span>Fecha y hora límite de registro</span><b>${limTxt(t.cierreRegistro)}</b><small class="hint">Envía tu solicitud completa antes de esta fecha y hora</small></div></div>`;
}
function pagePatrocinadores(done) {
  const tk = HASH(); const t = api.torneoPorEnlace(tk);
  if (!t) return mount(extHead('Patrocinadores') + `<div class="ext-wrap">${empty('Enlace no válido', 'Pida a Logística de patrocinios el enlace vigente de su torneo.')}</div>`);
  if (done) {
    const tr = done.turno; let bloque = '';
    if (tr && tr.turno) bloque = `<div class="turno-box"><span>Tu turno de descarga</span><b>${hr(tr.turno, tr.fin)}</b><p>Tienes un máximo de ${tr.max} minutos para descargar.</p>${tr.puerta ? `<p>Puerta de ingreso: <b>${esc(tr.puerta)}</b></p>` : ''}</div>`;
    else if (tr && tr.estado === 'espera') bloque = `<div class="turno-box pend"><span>Turno de descarga</span><b>Turno de descarga pendiente de confirmación</b><p>El club te confirmará el horario.</p>${tr.puerta ? `<p>Puerta de ingreso: <b>${esc(tr.puerta)}</b></p>` : ''}</div>`;
    return mount(extHead('Patrocinadores') + `<div class="ext-wrap"><h1>Registro recibido</h1><div class="note ok"><b>Folio ${esc(done.folio)}.</b> Enviarla no autoriza el acceso. El pase se envía cuando Recursos Humanos autorice${tr && tr.turno ? ' y Logística confirme tu turno' : ''}.</div>${bloque}${infoTorneo(t, tr || {})}</div>`);
  }
  if (!t.abierto) return mount(extHead('Patrocinadores') + `<div class="ext-wrap"><h1>${esc(t.nombre)}</h1><div class="note warn"><b>El registro para este torneo ha cerrado.</b> Comuníquese con Logística de patrocinios.</div>${infoTorneo(t)}</div>`);
  const q = (id, titulo, ayuda, extra) => `<div class="q" id="q-${id}"><div class="q-t req-m">${titulo}</div>${ayuda ? `<p class="hint">${ayuda}</p>` : ''}<div class="radios" role="radiogroup" aria-label="${titulo}"><label class="radio"><input type="radio" name="q-${id}" value="si"><span>Sí</span></label><label class="radio"><input type="radio" name="q-${id}" value="no"><span>No</span></label></div><div class="fmsg" id="m-q-${id}" role="alert"></div>${extra}</div>`;
  mount(extHead('Patrocinadores') + `<div class="ext-wrap"><div><div class="eyebrow">Registro de patrocinadores</div><h1>${esc(t.nombre)}</h1><p class="muted">Las reglas logísticas las define el club y no se modifican desde este formulario.</p></div>${infoTorneo(t)}
  <form class="req" id="f" novalidate>
   <fieldset><legend><span class="n">01</span>Empresa registrada</legend><div class="field"><label class="req-m" for="razon">Razón social</label><input type="text" id="razon"></div></fieldset>
   <fieldset><legend><span class="n">02</span>Responsable y contacto</legend><p class="hint">Teléfono de 10 dígitos y correo. Cada responsable recibe su propio pase.</p>${dynBlock('resp', [['nombre', 'Nombre completo'], ['tel', 'Teléfono', 'tel'], ['correo', 'Correo', 'email']], [{}], '+ Agregar responsable', 4)}</fieldset>
   <fieldset><legend><span class="n">03</span>Participantes</legend><p class="hint">Si un participante no tiene correo, su pase llega al responsable.</p>${dynBlock('part', [['nombre', 'Nombre completo'], ['correo', 'Correo (opcional)', 'email']], [], '+ Agregar participante', 16)}
     <label class="check"><input type="checkbox" id="idok"><span class="req-m">Cada persona presentará identificación oficial vigente en caseta.</span></label></fieldset>
   <fieldset><legend><span class="n">04</span>Vehículos</legend><p class="hint">Cada vehículo ocupa capacidad del turno.</p>${dynBlock('veh', DEF_VEH, [], '+ Agregar vehículo', 6)}</fieldset>
   <fieldset><legend><span class="n">05</span>Materiales y equipo que ingresarán al campo</legend><p class="hint">Agrega cada artículo por separado. Ejemplo: Carpa de 3 × 3 m, 2 piezas. Esta lista sirve de referencia para el montaje: no hace falta volver a capturarla en las siguientes secciones.</p>${dynBlock('obj', DEF_MATC, [], '+ Agregar artículo')}</fieldset>
   <fieldset><legend><span class="n">06</span>Montaje, descarga y desmontaje</legend>
     ${q('mont', '¿Vas a realizar algún montaje?', '', `<div class="field" id="mont-d" hidden><label class="req-m" for="mont-desc">Describe qué vas a instalar</label><textarea id="mont-desc"></textarea><p class="hint">Indica cómo será el montaje o agrega detalles que ayuden al club a prepararlo. Considera los artículos y medidas capturados en la sección anterior.</p></div>`)}
     ${q('desc', '¿Necesitas un turno para descargar materiales?', 'Si solo ingresará personal o llevarás material que puedes trasladar sin usar la zona de descarga, selecciona No.', '')}
     ${q('apoyo', '¿Necesitas apoyo para el desmontaje o retiro de tus materiales?', '', `<div class="field" id="apoyo-d" hidden><label class="req-m" for="apoyo-txt">¿Qué apoyo requieres y para cuántas personas o materiales?</label><input type="text" id="apoyo-txt" placeholder="Ej. Montacargas, carrito para cuatro personas o camioneta"></div>`)}</fieldset>
   <fieldset><legend><span class="n">07</span>Observaciones</legend><textarea id="obs" aria-label="Observaciones"></textarea>${priv(false)}</fieldset>
   <div id="err" class="note err" hidden role="alert"></div><button class="btn primary big" type="submit">Enviar registro</button></form></div>`);
  const radio = n => { const r = document.querySelector(`input[name=q-${n}]:checked`); return r ? r.value === 'si' : null; };
  [['mont', 'mont-d'], ['apoyo', 'apoyo-d']].forEach(([n, id]) => document.querySelectorAll(`input[name=q-${n}]`).forEach(r => r.onchange = () => { $('#' + id).hidden = radio(n) !== true; $('#m-q-' + n).textContent = ''; }));
  document.querySelectorAll('input[name=q-desc]').forEach(r => r.onchange = () => { $('#m-q-desc').textContent = ''; });
  bindAviso();
  $('#f').onsubmit = async e => { e.preventDefault();
    const rm = radio('mont'), rd = radio('desc'), ra = radio('apoyo'); const fallos = [];
    [['mont', rm, 'Responde si vas a realizar algún montaje.'], ['desc', rd, 'Responde si necesitas un turno para descargar materiales.'], ['apoyo', ra, 'Responde si necesitas apoyo para el desmontaje o retiro.']].forEach(([n, val, msg]) => { $('#m-q-' + n).textContent = val === null ? msg : ''; if (val === null) fallos.push(msg); });
    if (fallos.length) { errBox($('#err'), fallos[0]); return; }
    if (!$('#priv').checked) { errBox($('#err'), 'Acepte el aviso de privacidad.'); return; }
    const d = { enlace: tk, empresa: { razon: $('#razon').value.trim() }, personas: readDyn('resp').map(p => ({ ...p, tel: (p.tel || '').replace(/\D/g, ''), responsable: true })).concat(readDyn('part').map(p => ({ ...p, tel: '', responsable: false }))), idConfirmada: $('#idok').checked, vehiculos: readDyn('veh'), objetosCampo: readDyn('obj').map(m => ({ ...m, cant: +m.cant })), montaje: { v: 2, realiza: rm, descripcion: rm ? $('#mont-desc').value.trim() : '', descarga: rd, apoyo: ra, apoyoDetalle: ra ? $('#apoyo-txt').value.trim() : '' }, obs: $('#obs').value.trim() };
    let paso = 'inicio', rec = null;
    try { paso = 'actualizar'; await ABStore.actualizar(); paso = 'registrar'; rec = api.recibirFormulario('patrocinadores', d); paso = 'guardar'; await ABStore.guardarAhora(); pagePatrocinadores(rec); window.scrollTo({ top: 0 }); }
    catch (ex) {
      if (isAppErr(ex)) { errBox($('#err'), ex.message); return; }
      console.error(ex);
      if (rec && paso === 'guardar') { pagePatrocinadores(rec); window.scrollTo({ top: 0 }); return; }
      errBox($('#err'), 'No se pudo guardar el registro. Revise su conexión e intente de nuevo. [Detalle técnico: paso «' + paso + '» · ' + (ex && ex.name || 'Error') + ' · ' + (ex && ex.message || ex) + ']');
    } };
}

/* ---------- Staff (enlace para el responsable interno) ---------- */
function pageStaff() {
  const resp = db.usuarios.filter(u => u.perfil === 'responsable');
  const actorId = (() => { try { return localStorage.getItem('accesos-bellavista-v2-resp') || resp[0].id; } catch (e) { return resp[0].id; } })();
  mount(extHead('Programación de staff externo') + `<div class="ext-wrap" style="max-width:1200px"><div><div class="eyebrow">Para responsables internos</div><h1>Programación de staff externo</h1><p class="muted">Registre personas, eventos y jornadas. RH autoriza el acceso y el pase llega directo al trabajador.</p></div>
   <div class="card"><div class="field" style="max-width:420px"><label for="resp">Responsable que programa (sesión simulada)</label><select id="resp">${resp.map(u => `<option value="${u.id}" ${u.id === actorId ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select></div></div><div id="pl"></div></div>`);
  PL = null; plLoad(actorId); plBind($('#pl'), {});
  $('#resp').onchange = e => { try { localStorage.setItem('accesos-bellavista-v2-resp', e.target.value); } catch (x) { } PL = null; plLoad(e.target.value); plRender(); };
}

/* ---------- Vistas del externo ---------- */
function pagePase() {
  const x = api.expediente(HASH());
  if (!x) return mount(extHead('Pase de acceso') + `<div class="ext-wrap">${empty('Pase no encontrado', 'La referencia no es válida.')}</div>`);
  const valido = x.estado === 'autorizado' && ['enviado', 'generado', 'fallido'].includes(x.paseEstado);
  mount(extHead('Pase de acceso') + `<div class="ext-wrap"><div class="pass ${valido ? '' : 'void'}"><div class="ph"><div class="w">BELLAVISTA</div><div class="s">Golf &amp; Country Club · Pase de acceso</div></div><div class="pb">
   ${valido ? '' : `<div class="note err"><b>${x.estado === 'cancelado' ? 'Este pase fue cancelado.' : x.paseEstado === 'suspendido' ? 'Pase suspendido: hay un cambio en revisión.' : 'Este pase no está vigente.'}</b></div>`}
   <div><div style="font-size:22px;font-weight:700">${esc(x.nombre)}</div><div class="muted">${esc(x.empresa)} · ${TIPOS[x.tipo]}</div></div>
   ${valido ? `<div class="qrbox" data-tk="${x.token}" aria-label="Código QR del pase"></div><div class="ref">${x.token}</div>` : ''}
   <div><div class="lbl">Válido únicamente en:</div><ul style="margin:6px 0 0;padding-left:18px">${x.ventanas.map(v => `<li>${fmtD(v.fecha)} · ${v.hini}–${v.hfin} <span class="muted">· ${esc(v.etiqueta)}</span></li>`).join('') || '<li>Sin jornadas autorizadas</li>'}</ul></div>
   <dl class="kv"><dt>Folio</dt><dd class="mono">${x.folio}</dd><dt>Puerta</dt><dd>${esc(x.puerta)}</dd></dl>
   <p class="hint">Presente su identificación oficial. El código solo localiza su permiso; fuera de estos días y horarios no es válido.</p></div></div></div>`);
}
function pageExpediente() {
  const x = api.expediente(HASH());
  if (!x) return mount(extHead('Mi expediente') + `<div class="ext-wrap">${empty('Expediente no encontrado', 'La referencia no es válida o venció.')}</div>`);
  mount(extHead('Mi expediente') + `<div class="ext-wrap"><h1>Mi expediente de acceso</h1><p class="muted">Solo usted ve esta información. No necesita repetir la solicitud.</p>
   <div class="card"><dl class="kv"><dt>Nombre</dt><dd><b>${esc(x.nombre)}</b></dd><dt>Folio</dt><dd class="mono">${x.folio}</dd><dt>Estado</dt><dd>${chip(x.estado)} ${paseChip(x.paseEstado)}</dd><dt>Jornadas</dt><dd>${x.ventanas.map(v => `${fmtD(v.fecha)} ${v.hini}–${v.hfin}`).join('<br>') || '—'}</dd></dl></div>
   <div class="card"><div class="card-h"><h2>Identificación</h2>${x.idEstado === 'recibida' ? '<span class="chip st-ok">Recibida</span>' : '<span class="chip st-pend">Falta</span>'}</div>
   ${x.idEstado === 'recibida' ? '<p class="muted">RH ya tiene su identificación.</p>' : ABStore.esSupabase() ? '<p class="muted">Presente su identificación oficial vigente al ingresar al club.</p>' : `<div class="field"><label for="doc">Copia legible de su credencial para votar</label><input type="file" id="doc" accept="image/*,application/pdf"></div><div class="note warn" style="margin-top:10px">Prototipo: el archivo no se guarda ni se envía; solo se marca como recibido.</div><div class="row-actions" style="margin-top:10px"><button class="btn primary" id="sub">Enviar identificación</button></div>`}</div></div>`);
  const b = $('#sub'); if (b) b.onclick = async () => { if (!$('#doc').files.length) { toast('Elija el archivo.', true); return; } try { await ABStore.actualizar(); api.subirDocumento(x.token, $('#doc').files[0].name); toast('Identificación recibida.'); pageExpediente(); } catch (ex) { if (isAppErr(ex)) toast(ex.message, true); else throw ex; } };
}

/* Con Supabase, los formularios públicos viven aparte y esta página solo muestra el pase de cada trabajador. */
async function arrancarSupabase() {
  const B = ((AB_CONFIG.formularios && AB_CONFIG.formularios.base) || '').replace(/\/$/, '');
  if (PAGE === 'proveedores') return location.replace(B + '/proveedores/');
  if (PAGE === 'staff') return location.replace(B + '/staff/');
  if (PAGE === 'patrocinadores') return location.replace(B + '/?evento=' + encodeURIComponent(HASH()));
  let r = null; try { r = await Supa.rpc('pase_publico', { tk: HASH() }, false); } catch (e) { r = null; }
  db = r || { v: 2, pases: [], solicitudes: [], personas: [], empresas: [], jornadas: [], eventos: [], torneos: [], participantes: [], turnos: [], usuarios: [], hist: [], notifs: [], vehiculos: [], materiales: [], movs: [], pagos: [], lineasPago: [], incid: [], seq: {}, correo: {} };
  saveDB = () => { }; ({ pase: pagePase, expediente: pageExpediente })[PAGE]();
}
if (PAGE !== 'portada') { if (ABStore.esSupabase()) arrancarSupabase(); else ABStore.ready({ overlay: false }).then(() => { ({ proveedores: pageProveedores, patrocinadores: pagePatrocinadores, staff: pageStaff, pase: pagePase, expediente: pageExpediente })[PAGE](); }); }
window.addEventListener('hashchange', () => { if (PAGE !== 'proveedores' && PAGE !== 'staff' && PAGE !== 'portada') ({ patrocinadores: pagePatrocinadores, pase: pagePase, expediente: pageExpediente })[PAGE](); });
