'use strict';
/* v32 · Menú reordenado y con grupos separados · Exportar a Excel y PDF en las tablas de consulta. */
(() => {
  /* ---------- 1 · Orden del menú: inicio, solicitudes, control, consultas, administración ---------- */
  const de = v => NAV.flatMap(g => g[1]).find(x => x[0] === v);
  const grupo = (g, vistas) => [g, vistas.map(de).filter(Boolean)];
  const orden = [
    grupo('Inicio', ['inicio']),
    grupo('Solicitudes', ['proveedores', 'patrocinios', 'staff']),
    grupo('Control', ['rh', 'pagos', 'caseta', 'historial']),
    grupo('Consultas y catálogos', ['datos', 'eventos', 'enlaces']),
    grupo('Administración', ['usuarios', 'correo']),
    grupo('Prototipo', ['guia', 'permisos'])
  ];
  /* En la versión publicada el grupo «Prototipo» queda vacío y no se muestra. */
  NAV.splice(0, NAV.length, ...orden);

  const css = document.createElement('style');
  css.textContent = `
    nav.menu{gap:3px}
    nav.menu .grp{margin-top:12px;padding:12px 10px 5px;border-top:1px solid var(--line);font-weight:700}
    nav.menu .grp:first-child{margin-top:0;padding-top:0;border-top:0}
    @media (min-width:861px){aside.side{gap:12px} nav.menu button{padding:7px 10px}}
    .xp-bar{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin:0 0 -6px}
    .xp-bar span{font-size:13px;color:var(--muted)}
    @media print{.xp-bar{display:none!important}}`;
  document.head.appendChild(css);

  /* ---------- 2 · Lectura de la tabla que está en pantalla ---------- */
  const SIN_EXPORTAR = ['formatoPago', 'permisos', 'guia'];
  const limpio = s => String(s || '').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, ' · ').trim();
  function texto(celda) {
    const c = celda.cloneNode(true);
    /* Los botones de acción no son datos; los folios (linkbtn) sí. */
    c.querySelectorAll('button:not(.linkbtn), .btn, input[type=file]').forEach(x => x.remove());
    const reales = celda.querySelectorAll('select, input:not([type=file])');
    c.querySelectorAll('select, input:not([type=file])').forEach((x, i) => { const r = reales[i]; x.replaceWith(r.type === 'checkbox' ? (r.checked ? 'Sí' : 'No') : r.tagName === 'SELECT' ? (r.value ? r.selectedOptions[0].textContent : '') : r.value); });
    c.querySelectorAll('br, div, p, li').forEach(x => x.before('\n'));
    c.querySelectorAll('.chip, .tag, .linkbtn, small').forEach(x => x.after(' '));
    return limpio(c.textContent);
  }
  function leer(tabla) {
    const cab = [...tabla.querySelectorAll('thead th')].map(texto);
    const filas = [...tabla.querySelectorAll('tbody tr')].filter(tr => !tr.querySelector('td[colspan]'))
      .map(tr => [...tr.children].map(td => ({ t: texto(td), n: td.classList.contains('num') })));
    const usar = cab.map((h, i) => i).filter(i => cab[i] && !/^(decisión|acciones?)$/i.test(cab[i]));
    return { cab: usar.map(i => cab[i]), filas: filas.map(f => usar.map(i => f[i] || { t: '' })) };
  }
  function titulo(tabla) {
    const main = document.getElementById('main'), partes = [];
    const h1 = main.querySelector('.page-h h1'); if (h1) partes.push(limpio(h1.textContent));
    const tab = main.querySelector('.tabs [aria-selected="true"]'); if (tab) partes.push(limpio(tab.textContent));
    /* Si hay varias tablas en la pantalla, se agrega el encabezado más cercano. */
    const h2 = [...main.querySelectorAll('h2')].filter(h => !h.closest('.printdoc') && (h.compareDocumentPosition(tabla) & Node.DOCUMENT_POSITION_FOLLOWING)).pop();
    if (h2) partes.push(limpio(h2.textContent));
    return partes.join(' · ') || 'Consulta';
  }
  const archivo = (t, ext) => 'Accesos Bellavista - ' + t.replace(/·/g, '-').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 90).trim() + ' - ' + fmtD(today()).replace(/\//g, '-') + (ext || '');

  /* ---------- 3 · Excel (.xlsx) sin librerías externas ---------- */
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [...u16(n & 65535), ...u16(n >>> 16)];
    for (const [nombre, cont] of files) {
      const n = enc.encode(nombre), d = enc.encode(cont);
      const comun = [...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(33), ...u32(crc32(d)), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
      partes.push(new Uint8Array([...u32(0x04034b50), ...comun]), n, d);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...comun, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), n);
      pos += 30 + n.length + d.length;
    }
    const tam = central.reduce((a, b) => a + b.length, 0);
    return new Blob([...partes, ...central, new Uint8Array([...u32(0x06054b50), ...u32(0), ...u16(files.length), ...u16(files.length), ...u32(tam), ...u32(pos), ...u16(0)])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  function xlsx(d) {
    /* Todo se guarda como texto (nunca como fórmula); solo las columnas numéricas van como número. */
    const celda = (v, r, c, s) => v.n && /^-?\d+(\.\d+)?$/.test(v.t) ? `<c r="${col(c)}${r}"><v>${v.t}</v></c>` : `<c r="${col(c)}${r}" t="inlineStr"${s ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v.t)}</t></is></c>`;
    const filas = [d.cab.map(t => ({ t }))].concat(d.filas);
    const anchos = d.cab.map((h, i) => Math.min(60, Math.max(10, ...filas.map(f => f[i].t.length + 2))));
    const hoja = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${filas.map((f, r) => `<row r="${r + 1}">${f.map((v, c) => celda(v, r + 1, c, r === 0)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${col(d.cab.length - 1)}${filas.length}"/></worksheet>`;
    const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    return zip([
      ['[Content_Types].xml', `${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/></Types>`],
      ['_rels/.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Consulta" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${cab}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/></cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml', hoja]
    ]);
  }

  /* ---------- 4 · PDF: hoja horizontal que se guarda desde el cuadro de impresión ---------- */
  function documento(d, t, quien) {
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(archivo(t))}</title><style>
      @page{size:letter landscape;margin:12mm} body{font:10px/1.35 Arial,sans-serif;color:#111;margin:0}
      header{display:flex;gap:12px;align-items:center;border-bottom:2px solid #1f4d36;padding-bottom:6px;margin-bottom:8px} header img{width:56px}
      h1{font-size:15px;margin:0} p{margin:2px 0 0;color:#444}
      table{width:100%;border-collapse:collapse} th,td{border:1px solid #bbb;padding:3px 5px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
      th{background:#e8efe9;-webkit-print-color-adjust:exact;print-color-adjust:exact} thead{display:table-header-group} tr{break-inside:avoid}
    </style></head><body><header><img src="${new URL('assets/logo.png', location.href).href}" alt=""><div><h1>Bellavista Golf &amp; Country Club · ${esc(t)}</h1><p>${d.filas.length} registro(s) · generado el ${fmtD(today())} a las ${nowHM()} por ${esc(quien)}</p></div></header>
    <table><thead><tr>${d.cab.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${d.filas.map(f => `<tr>${f.map(v => `<td>${esc(v.t)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  }
  function pdf(d, t, quien) {
    const previo = document.getElementById('xp-print'); if (previo) previo.remove();
    const f = document.createElement('iframe'); f.id = 'xp-print'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); };
    f.srcdoc = documento(d, t, quien); document.body.appendChild(f);
  }

  function exportar(tabla, formato) {
    const d = leer(tabla), t = titulo(tabla), u = me();
    if (!d.filas.length) { toast('No hay registros para exportar.', true); return; }
    if (formato === 'pdf') pdf(d, t, u.nombre);
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(xlsx(d)); a.download = archivo(t, '.xlsx'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    /* Queda constancia de quién descargó qué: los archivos pueden llevar datos personales. */
    log(u, 'Consulta exportada', '—', `${t} · ${formato === 'pdf' ? 'PDF' : 'Excel'} · ${d.filas.length} registro(s)`); saveDB();
  }

  /* ---------- 5 · Botones sobre cada tabla ---------- */
  function poner() {
    const main = document.getElementById('main'); if (!main || SIN_EXPORTAR.includes(ui.view)) return;
    main.querySelectorAll('.tablewrap').forEach(w => {
      const tabla = w.querySelector('table'); if (!tabla || w.closest('.printdoc, .modal, #pl') || (w.previousElementSibling && w.previousElementSibling.classList.contains('xp-bar'))) return;
      if (!tabla.querySelector('tbody tr td:not([colspan])')) return;
      const barra = document.createElement('div'); barra.className = 'xp-bar';
      barra.innerHTML = '<span>Exportar:</span><button type="button" class="btn sm" data-xp="xlsx">Excel</button><button type="button" class="btn sm" data-xp="pdf">PDF</button>';
      w.before(barra);
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-xp]'); if (!b) return;
    e.preventDefault(); const w = b.parentElement.nextElementSibling; if (w) exportar(w.querySelector('table'), b.dataset.xp);
  });

  const renderBase = render;
  render = function () { renderBase.apply(this, arguments); poner(); };
  window.ABExport = { leer, xlsx, documento, titulo };

  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
