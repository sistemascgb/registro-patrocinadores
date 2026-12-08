'use strict';
/* Formularios públicos: al quedar registrada la solicitud muestra el QR del folio.
   Observa la pantalla de éxito; no cambia nada del envío. Requiere qrcode.min.js y qr-comun.js. */
(() => {
  const plataforma = new URL('../interno.html', document.currentScript.src).href;
  const listo = document.getElementById('listo'); if (!listo) return;
  function pintar() {
    if (listo.hidden || document.getElementById('qr-folio')) return;
    const folio = (document.getElementById('folio').textContent || '').trim(); if (!folio) return;
    const url = plataforma + '#qr=' + encodeURIComponent(folio);
    const img = QRBV.png(url, 'Código de registro para caseta', folio); if (!img) return;
    const nombre = QRBV.nombreArchivo(folio);
    const texto = `Mi registro en Bellavista Golf & Country Club. Folio: ${folio}. Presentar el código en caseta; el acceso depende de la autorización del club.`;
    const d = document.createElement('div'); d.id = 'qr-folio'; d.style.cssText = 'text-align:center;margin:14px 0';
    d.innerHTML = '<img alt="Código QR de su registro" style="width:260px;max-width:100%;border:1px solid #d5ddd5;border-radius:10px;background:#fff">' +
      '<p><b>Guarde este código y preséntelo en caseta.</b><br>No es un pase: solo podrá ingresar si el club autoriza su solicitud.</p><div class="qr-acc" style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"></div>';
    d.querySelector('img').src = img;
    const acc = d.querySelector('.qr-acc');
    const estilo = 'display:inline-block;padding:10px 16px;border:1px solid #1c4a36;border-radius:8px;background:#fff;color:#1c4a36;font:inherit;font-weight:600;text-decoration:none;cursor:pointer';
    const boton = (etiqueta, props) => { const el = document.createElement(props.href ? 'a' : 'button'); Object.assign(el, props); el.textContent = etiqueta; el.style.cssText = estilo; acc.appendChild(el); return el; };
    boton('Guardar QR', { href: img, download: nombre });
    if (QRBV.puedeCompartir()) boton('Compartir QR', { type: 'button', onclick: () => QRBV.compartir(img, nombre, texto) });
    boton('WhatsApp', { href: QRBV.whatsapp(texto), target: '_blank', rel: 'noopener' });
    boton('Correo', { href: QRBV.correo('Registro ' + folio + ' · Bellavista', texto) });
    const otro = listo.querySelector('button'); listo.insertBefore(d, otro && otro.parentNode === listo ? otro : null);
  }
  new MutationObserver(pintar).observe(listo, { attributes: true, attributeFilter: ['hidden'] });
})();
