'use strict';
/* Envía por correo (función "avisos" de Supabase) los avisos que genera ESTA sesión.
   Solo viajan tipo, folios y destinatario: el texto lo arma el servidor, sin datos personales.
   La confirmación de "solicitud recibida" de los formularios públicos la manda la base de datos. */
(() => {
  const base = notify; const cola = []; let reloj = null;
  const EQUIPOS = ['rh', 'logistica', 'vigilancia'];
  const DECISION = { autorizado: 'autorizacion', correccion: 'correccion', rechazado: 'rechazo' };
  const programar = id => { cola.push(id); clearTimeout(reloj); reloj = setTimeout(enviar, 1500); };
  notify = function (n) { base(n); programar(db.notifs[0].id); };

  /* Correo de quien llenó el formulario público. */
  function registrante(s) {
    let c = '';
    if (s.tipo === 'staff') c = String(s.extResponsable || '').split(' · ').pop();
    else if (s.contacto && s.contacto.correo) c = s.contacto.correo;
    else { const p = partsDe(s.folio).find(x => x.rol === 'responsable'); if (p) c = p.correoPase || persona(p.personaId).correo; }
    c = String(c || '').trim();
    return emailOk(c) ? c : '';
  }
  const decidirBase = api.decidir;
  api.decidir = function (u, folio, o) {
    const s = decidirBase.apply(this, arguments);
    const tipo = DECISION[o.decision];
    const correo = tipo && s && s.extId ? registrante(s) : '';
    if (correo) { base({ tipo, para: correo, folio, ext: true, texto: `Respuesta de RH sobre ${folio} para quien llenó el formulario.` }); programar(db.notifs[0].id); saveDB(); }
    return s;
  };
  /* Quien llenó el formulario público también se entera de la cancelación. */
  const cancelarBase = api.cancelar;
  api.cancelar = function (u, folio) {
    const r = cancelarBase.apply(this, arguments);
    const s = solByFolio(folio);
    const correo = s && s.extId ? registrante(s) : '';
    if (correo) { base({ tipo: 'cancelacion', para: correo, folio, ext: true, texto: `Cancelación de ${folio} para quien llenó el formulario.` }); programar(db.notifs[0].id); saveDB(); }
    return r;
  };

  function destino(n, s) {
    if (n.ext) return { para: n.para };
    if (EQUIPOS.includes(n.paraPerfil)) return n.tipo === 'recibida' && s && s.extId ? null : { grupo: n.paraPerfil };
    if (n.tipo === 'pase_enviado') return null;   /* el pase todavía no se puede abrir desde fuera */
    if (s && s.extId) {
      if (n.tipo === 'recibida') return null;
      /* La respuesta a quien llenó el formulario sale una sola vez, desde api.decidir. */
      if (Object.values(DECISION).includes(n.tipo) && !n.paraUserId) return null;
    }
    const u = n.paraUserId ? U(n.paraUserId) : null;
    const correo = String((u && u.correo) || n.para || '').trim();
    if (!emailOk(correo)) return null;
    if (s && s.extId && Object.values(DECISION).includes(n.tipo) && correo.toLowerCase() === registrante(s).toLowerCase()) return null;
    return { para: correo };
  }
  async function enviar() {
    if (!ABStore.esSupabase() || !correoCfg().activo) { cola.length = 0; return; }
    const ids = cola.splice(0); let cambios = false;
    try { await ABStore.guardarAhora(); } catch (e) { return; }
    for (const id of ids) {
      const n = db.notifs.find(x => x.id === id);
      if (!n || !correoCfg().avisos[n.tipo]) continue;
      const s = solByFolio(n.folio);
      const d = destino(n, s); if (!d) continue;
      if (s && s.extFolio) d.ref = s.extFolio;
      try { const r = await Supa.funcion('avisos', Object.assign({ tipo: n.tipo, folio: n.folio }, d)); if (r && r.enviado) { n.estado = 'enviado'; cambios = true; } }
      catch (e) { n.estado = 'fallido'; cambios = true; }
    }
    if (cambios) saveDB();
  }
})();
