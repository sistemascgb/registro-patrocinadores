'use strict';
/* Caseta: leer con la cámara el QR de un registro o de un pase.
   Del código solo se toma el folio o la referencia: nunca se abre la dirección que traiga.
   La vigencia se sigue calculando en la plataforma, con la sesión iniciada. */
(() => {
  const BASE = new URL('.', document.currentScript.src).href;
  let flujo = null, caja = null, turno = 0;

  /* Lector: el del navegador si existe; si no (iPhone, Windows), la librería jsQR. */
  let lectorListo = null;
  function lector() {
    return lectorListo || (lectorListo = (async () => {
      if ('BarcodeDetector' in window) {
        try {
          if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
            const d = new BarcodeDetector({ formats: ['qr_code'] });
            return async fuente => { const r = await d.detect(fuente); return r.length ? r[0].rawValue : ''; };
          }
        } catch (e) { }
      }
      if (!window.jsQR) await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = BASE + 'jsqr.js?v=26'; s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('sin lector')); }; document.head.appendChild(s); });
      const lienzo = document.createElement('canvas'); const g = lienzo.getContext('2d', { willReadFrequently: true });
      return async fuente => {
        const w = fuente.videoWidth || fuente.width, h = fuente.videoHeight || fuente.height; if (!w || !h) return '';
        const k = Math.min(1, 1000 / Math.max(w, h)); lienzo.width = Math.round(w * k); lienzo.height = Math.round(h * k);
        g.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
        const r = window.jsQR(g.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height);
        return r ? r.data : '';
      };
    })().catch(e => { lectorListo = null; throw e; }));
  }

  /* Solo se aceptan códigos de Accesos Bellavista. */
  const esNuestro = t => /#qr=[A-Za-z0-9-]{3,40}$/.test(t) || /^(EXT|PRV|PAT|STF)-[A-Z0-9-]{3,36}$/i.test(t) || /^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/i.test(t);
  const aviso = t => { const a = caja && caja.querySelector('[data-estado]'); if (a) a.textContent = t; };

  function cerrar() {
    turno++;
    if (flujo) { flujo.getTracks().forEach(t => t.stop()); flujo = null; }
    if (caja) { caja.remove(); caja = null; }
  }
  function leido(texto) {
    const t = String(texto || '').trim().replace(/^ACCESOS-BV:/i, ''); /* el QR del pase trae este prefijo */
    if (!esNuestro(t)) { aviso('Ese código no es de Accesos Bellavista. Acerque el QR del registro.'); return false; }
    cerrar(); if (navigator.vibrate) navigator.vibrate(120);
    if (!/#qr=|^(EXT|PRV|PAT|STF)-/i.test(t)) { ui.view = 'caseta'; ui.tab = 'qr'; } /* una referencia de pase se muestra en «Validar QR» */
    verificarQR(t); return true;
  }

  async function abrir() {
    cerrar(); const mio = turno;
    caja = document.createElement('div'); caja.id = 'escaner'; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-label', 'Escanear código QR');
    caja.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0d1511;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;overflow:auto';
    caja.innerHTML = '<b style="font-size:20px">Escanear código QR</b>' +
      '<video playsinline muted autoplay style="width:100%;max-width:460px;max-height:60vh;border-radius:12px;background:#000;object-fit:cover"></video>' +
      '<div data-estado role="status" style="text-align:center;max-width:460px">Abriendo la cámara…</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><label class="btn big" style="cursor:pointer">Usar una foto<input type="file" accept="image/*" capture="environment" hidden></label><button type="button" class="btn big" data-cerrar>Cerrar</button></div>';
    document.body.appendChild(caja);
    caja.querySelector('[data-cerrar]').onclick = cerrar;
    caja.querySelector('input').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const img = await createImageBitmap(f); const leer = await lector(); const t = await leer(img);
        if (mio !== turno) return;
        if (t) leido(t); else aviso('No se encontró un QR en la foto. Tómela más de cerca y con buena luz.');
      } catch (x) { aviso('No se pudo leer la foto. Escriba el folio en «Validar QR».'); }
    };
    const video = caja.querySelector('video');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error(), { name: 'SinCamara' });
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
      if (mio !== turno) { s.getTracks().forEach(t => t.stop()); return; }
      flujo = s; video.srcObject = s; await video.play();
      const leer = await lector(); if (mio !== turno) return;
      aviso('Apunte la cámara al código QR.');
      const ciclo = async () => {
        if (mio !== turno) return;
        try { const t = await leer(video); if (mio !== turno) return; if (t && leido(t)) return; } catch (x) { }
        setTimeout(ciclo, 200);
      };
      ciclo();
    } catch (x) {
      if (mio !== turno) return;
      video.hidden = true;
      aviso(x.name === 'NotAllowedError' ? 'El navegador no tiene permiso para usar la cámara. Actívelo en los permisos del sitio, o use «Usar una foto».'
        : x.name === 'NotFoundError' || x.name === 'SinCamara' ? 'No se encontró una cámara en este equipo. Use «Usar una foto» o escriba el folio.'
          : 'No se pudo abrir la cámara. Use «Usar una foto» o escriba el folio.');
    }
  }

  const boton = '<button type="button" class="btn ok big" data-escanear>Escanear QR</button>';
  const casetaBase = vCaseta;
  const conEscaner = function (u) {
    const caja = document.createElement('div'); caja.innerHTML = casetaBase.apply(this, arguments);
    if (!ABStore.esSupabase()) return caja.innerHTML;
    const tabs = caja.querySelector('.tabs, [role=tablist]');
    const barra = `<div class="row-actions" style="margin:0 0 12px">${boton}</div>`;
    if (tabs) tabs.insertAdjacentHTML('beforebegin', barra); else caja.insertAdjacentHTML('afterbegin', barra);
    /* Fuera los textos de simulación del prototipo. */
    const form = caja.querySelector('#qrform');
    if (form) {
      caja.querySelectorAll('.note.warn').forEach(n => { if (/Simulación/.test(n.textContent)) n.remove(); });
      caja.querySelectorAll('[data-ch=fallo]').forEach(n => n.closest('label').remove());
      caja.querySelectorAll('details').forEach(d => { if (d.querySelector('[data-act=qrej]')) d.remove(); });
      const campo = form.querySelector('#qrref'); campo.placeholder = 'O escriba el folio'; campo.setAttribute('aria-label', 'Folio o referencia');
    }
    return caja.innerHTML;
  };
  vCaseta = conEscaner;
  /* En la pantalla de un registro escaneado: leer el siguiente. */
  const vistaBase = view;
  view = function (u) {
    const html = vistaBase.apply(this, arguments);
    return ui.view === 'registro' && ABStore.esSupabase() && can(u, 'caseta.ver') ? html + `<div class="row-actions" style="margin-top:14px">${boton}</div>` : html;
  };

  document.addEventListener('click', e => { if (e.target.closest('[data-escanear]')) { e.preventDefault(); abrir(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && flujo) cerrar(); });
  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
