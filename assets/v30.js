'use strict';
/* v30 · Recuperar registros externos que quedaron sin guardar · Confirmar entrega visible tras la entrada · RH elige la puerta. */
(() => {
  /* ---------- 1 · Recuperación de registros marcados «importado» que no tienen solicitud ---------- */
  const TABLAS_EXT = ['registros_proveedor', 'registros_staff', 'registros_patrocinio'];
  const ESPERA = 120000; /* margen para que el equipo que lo tomó termine de guardar */
  const vistos = new Map(); /* id -> primera vez que se vio sin solicitud */
  let revisando = false;
  async function recuperar(u) {
    if (revisando || !ABStore.esSupabase() || !u || !['logistica', 'rh', 'admin'].includes(u.perfil)) return 0;
    revisando = true; let n = 0;
    try {
      const filas = [];
      for (const t of TABLAS_EXT) (await Supa.rest('GET', t + '?estado=eq.importado&select=id,folio:datos->>folio&order=creado.desc&limit=200') || []).forEach(r => filas.push(Object.assign({ t }, r)));
      /* Se compara contra lo guardado en el servidor, no contra la copia de este equipo. */
      const doc = await Supa.rest('GET', 'app_docs?k=eq.solicitudes&select=v');
      if (!doc || !doc[0]) return 0;
      const sols = doc[0].v.concat(db.solicitudes);
      const ids = new Set(sols.map(s => s.extId).filter(Boolean)), folios = new Set(sols.map(s => s.extFolio).filter(Boolean));
      for (const f of filas) {
        if (ids.has(f.id) || (f.folio && folios.has(f.folio))) { vistos.delete(f.id); continue; }
        if (!vistos.has(f.id)) { vistos.set(f.id, Date.now()); continue; }
        if (Date.now() - vistos.get(f.id) < ESPERA) continue;
        const r = await Supa.rest('PATCH', f.t + '?id=eq.' + f.id + '&estado=eq.importado', { estado: 'pendiente' }, { Prefer: 'return=representation' });
        if (r && r.length) { n++; vistos.delete(f.id); log(u, 'Registro externo recuperado', '—', f.folio || f.id); }
      }
      if (n) { saveDB(); toast(n + ' registro(s) sin guardar se recuperaron.'); }
    } catch (e) { console.warn('recuperar', e); }
    finally { revisando = false; }
    return n;
  }
  if (typeof Externos !== 'undefined') {
    const sinc = Externos.sincronizar;
    Externos.sincronizar = async function (u, manual) {
      /* Con la pantalla oculta o bloqueada no se importa: el teléfono puede congelar la pestaña antes de guardar. */
      if (document.hidden) return null;
      await recuperar(u);
      return sinc.call(this, u, manual);
    };
  }

  /* ---------- 2 · Tras registrar la entrada, seguir en el registro para confirmar la entrega ---------- */
  const cmovBase = ACT.cmov;
  ACT.cmov = async function () {
    const md = ui.modal, antes = db.movs.length, desdeQR = ui.view === 'caseta' && ui.tab === 'qr';
    await cmovBase.apply(this, arguments);
    if (!md || !desdeQR || md.t !== 'entrada' || db.movs.length === antes) return;
    const s = solByFolio(md.folio);
    if (s && !s.entregaConf && matDe(s.folio).some(m => m.clase === 'mercancia')) go('registro', { codigo: s.folio });
  };

  /* ---------- 3 · La puerta se elige a propósito al autorizar ---------- */
  const modalBase = modal;
  modal = function () {
    const html = modalBase.apply(this, arguments);
    return html.replace(/<select id="c-pu">([\s\S]*?)<\/select>/, (t, ops) => '<select id="c-pu"><option value="" selected>Elija la puerta…</option>' + ops.replace(/ selected(?=>)/g, '') + '</select>');
  };
  const decidirBase = ACT.cdecidir;
  ACT.cdecidir = function () {
    if (ui.modal && ui.modal.d === 'autorizado' && $('#c-pu') && !V('c-pu')) { merr('Elija la puerta de ingreso.'); return; }
    return decidirBase.apply(this, arguments);
  };

  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
