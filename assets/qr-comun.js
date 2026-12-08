'use strict';
/* Utilidades de códigos QR (enlaces de formularios y folio de registro). Requiere qrcode.min.js. */
const QRBV = (() => {
  /* Devuelve un PNG (data URL) con título, código y pie. '' si no se pudo generar. */
  function png(texto, titulo, pie) {
    if (!window.QRCode) return '';
    try {
      const tmp = document.createElement('div');
      new QRCode(tmp, { text: texto, width: 480, height: 480, colorDark: '#14201a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
      const origen = tmp.querySelector('canvas'); if (!origen) return '';
      const c = document.createElement('canvas'); c.width = 600; c.height = 700; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 700); g.drawImage(origen, 60, 100);
      g.fillStyle = '#14201a'; g.textAlign = 'center';
      const linea = (t, y, tam, peso) => { do { g.font = peso + ' ' + tam + 'px system-ui, sans-serif'; tam--; } while (g.measureText(t).width > 560 && tam > 12); g.fillText(t, 300, y); };
      linea('Bellavista Golf & Country Club', 42, 26, '600'); linea(titulo, 78, 24, '400'); linea(pie, 640, 30, '700');
      return c.toDataURL('image/png');
    } catch (e) { return ''; }
  }
  const archivo = (dataUrl, nombre) => { const [meta, b64] = dataUrl.split(','); const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new File([a], nombre, { type: 'image/png' }); };
  const puedeCompartir = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } };
  async function compartir(dataUrl, nombre, texto) { try { await navigator.share({ files: [archivo(dataUrl, nombre)], text: texto }); } catch (e) { } }
  const whatsapp = texto => 'https://wa.me/?text=' + encodeURIComponent(texto);
  const correo = (asunto, cuerpo) => 'mailto:?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo);
  const nombreArchivo = t => 'qr-' + String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.png';
  return { png, compartir, puedeCompartir, whatsapp, correo, nombreArchivo };
})();
