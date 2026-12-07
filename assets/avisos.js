'use strict';
/* Envía por correo (función "avisos" de Supabase) los avisos que genera ESTA sesión.
   Solo viajan tipo, folio y destinatario: el texto lo arma el servidor, sin datos personales. */
(() => {
  const base = notify; const cola = []; let reloj = null;
  const EQUIPOS = ['rh', 'logistica', 'vigilancia'];
  notify = function (n) {
    base(n);
    cola.push(db.notifs[0].id);
    clearTimeout(reloj); reloj = setTimeout(enviar, 1500);
  };
  function destino(n) {
    if (EQUIPOS.includes(n.paraPerfil)) return { grupo: n.paraPerfil };
    if (n.tipo === 'pase_enviado') return null;   /* el pase todavía no se puede abrir desde fuera */
    const u = n.paraUserId ? U(n.paraUserId) : null;
    const correo = String((u && u.correo) || n.para || '').trim();
    return emailOk(correo) ? { para: correo } : null;
  }
  async function enviar() {
    if (!ABStore.esSupabase() || !correoCfg().activo) { cola.length = 0; return; }
    const ids = cola.splice(0); let cambios = false;
    try { await ABStore.guardarAhora(); } catch (e) { return; }
    for (const id of ids) {
      const n = db.notifs.find(x => x.id === id);
      if (!n || !correoCfg().avisos[n.tipo]) continue;
      const d = destino(n); if (!d) continue;
      const s = solByFolio(n.folio);
      /* Los registros de formularios públicos ya avisan al equipo desde la base de datos. */
      if (d.grupo && n.tipo === 'recibida' && s && s.extId) continue;
      try { const r = await Supa.funcion('avisos', Object.assign({ tipo: n.tipo, folio: n.folio }, d)); if (r && r.enviado) { n.estado = 'enviado'; cambios = true; } }
      catch (e) { n.estado = 'fallido'; cambios = true; }
    }
    if (cambios) saveDB();
  }
})();
