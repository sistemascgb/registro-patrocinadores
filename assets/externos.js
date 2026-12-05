'use strict';
/* ==========================================================================
   REGISTROS EXTERNOS · importación desde Supabase (patrocinadores, proveedores y staff externo)
   Lo que se captura en los formularios públicos queda en Supabase como "pendiente". Aquí se pegan
   (los trae Claude con una consulta de solo lectura), se revisan y se importan como solicitudes
   normales que Recursos Humanos autoriza. También genera el script SQL con el catálogo de eventos
   que alimenta la lista del formulario de staff.
   Esta página no se conecta a Supabase ni guarda llaves: solo procesa el texto pegado.
   ========================================================================== */
const Externos = (() => {
  const S = { filas: null };
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const TABLAS = { patrocinio: 'Patrocinador', proveedor: 'Proveedor', staff: 'Staff externo' };
  const nz = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  /* El parámetro ?evento= del formulario de patrocinadores debe ser el enlace del torneo o el nombre del evento. */
  const torneoDe = nombre => {
    const k = nz(nombre); if (!k) return null;
    return db.torneos.find(t => t.publicado && nz(t.enlace) === k)
      || db.torneos.find(t => { const e = evento(t.eventoId); return t.publicado && e && nz(e.nombre) === k; }) || null;
  };
  const yaImportado = id => db.solicitudes.some(s => s.extId === id);
  const aLocal = iso => { const d = new Date(iso); return isNaN(d) ? nowISO() : dstr(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const clon = o => JSON.parse(JSON.stringify(o));
  /* Quien recibe la programación de staff: el responsable interno de ese departamento. */
  const responsables = () => db.usuarios.filter(x => x.perfil === 'responsable' && x.activo !== false);
  const actorStaff = depto => { const k = nz(depto); const r = responsables(); return r.find(x => nz(x.area) === k) || r.find(x => k && (nz(x.area).includes(k) || k.includes(nz(x.area)))) || null; };
  const tipoDe = r => {
    const t = nz(r && r.tabla), d = r && r.datos;
    if (TABLAS[t]) return t;
    if (r && r.evento) return 'patrocinio';
    if (d && d.tipo === 'proveedor') return 'proveedor';
    if (d && d.tipo === 'staff') return 'staff';
    return 'patrocinio';
  };

  /* Acepta la lista JSON tal como la entrega la consulta, con o sin texto alrededor. */
  function leer(txt) {
    const t = String(txt || ''); const a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a < 0 || b < a) throw new RuleError('No encontré la lista de registros. Pegue el bloque completo que le entregó Claude.');
    let arr; try { arr = JSON.parse(t.slice(a, b + 1)); } catch (e) { throw new RuleError('El bloque pegado está incompleto o tiene un formato distinto al esperado.'); }
    if (!Array.isArray(arr)) throw new RuleError('El bloque pegado no es una lista de registros.');
    if (arr.length > 200) throw new RuleError('Son demasiados registros a la vez (máximo 200). Importe por partes.');
    return arr;
  }
  function clasificar(r, vistos, tabla) {
    const f = { id: String((r && r.id) || ''), tabla: tabla || tipoDe(r), creado: r && r.creado, evento: String((r && r.evento) || ''), datos: r && r.datos && typeof r.datos === 'object' ? r.datos : null, estado: 'nuevo', nota: '' };
    if (!UUID.test(f.id) || !f.datos) { f.estado = 'invalido'; f.nota = 'Registro con formato no válido.'; }
    else if (yaImportado(f.id) || vistos.has(f.id)) { f.estado = 'duplicado'; f.nota = 'Ya se importó antes.'; }
    else if (f.tabla === 'patrocinio' && !torneoDe(f.evento)) { f.estado = 'sin_torneo'; f.nota = 'El evento «' + f.evento + '» no coincide con un torneo con enlace publicado.'; }
    else if (f.tabla === 'staff' && !actorStaff(f.datos.departamento)) {
      f.estado = 'sin_responsable'; f.nota = 'No hay un usuario responsable para el departamento «' + String(f.datos.departamento || '—').slice(0, 60) + '». Cree o ajuste el usuario en Administración.';
    }
    vistos.add(f.id); return f;
  }
  function revisar(txt) {
    const vistos = new Set();
    S.filas = leer(txt).map(r => clasificar(r, vistos));
    return S.filas.length;
  }

  function importarPatrocinio(f) {
    const tc = torneoDe(f.evento); const d = clon(f.datos);
    const extFolio = String(d.folio || '').slice(0, 40); delete d.folio; delete d.origen;
    d.enlace = tc.enlace; d._forzarFecha = aLocal(f.creado);
    const r = api.recibirFormulario('patrocinadores', d);
    return { r, extFolio, resumen: 'Registro externo' + (extFolio ? ' ' + extFolio : '') + ' importado como ' + r.folio + '.' };
  }
  function importarProveedor(f) {
    const d = clon(f.datos); const extFolio = String(d.folio || '').slice(0, 40); delete d.folio; delete d.origen;
    d.tipo = 'proveedor'; d._forzarFecha = aLocal(f.creado);
    /* La foto vive en el almacenamiento privado de Supabase; aquí solo se guarda su referencia. */
    const idn = d.secciones && d.secciones.identificacion; let foto = null;
    if (idn && idn.aplica === true) {
      const fr = idn.frente || {}; const ruta = String(fr.path || '');
      if (!/^[0-9a-f-]{36}\/frente\.jpg$/i.test(ruta)) throw new RuleError('El registro marca identificación pero no trae una foto válida.');
      foto = { ruta: 'supabase:ine-proveedores/' + ruta, nombre: String(fr.nombre || 'frente.jpg').slice(0, 80) };
      idn.frente = { assetId: 'externo-supabase', nombre: foto.nombre };   /* solo para pasar la validación */
    }
    const r = api.recibirFormulario('proveedores', d);
    const s = solByFolio(r.folio);
    if (foto) { s.ine = { acceso: 'privado', cargado: nowISO(), frente: foto }; if (s.secciones && s.secciones.identificacion) s.secciones.identificacion.frente = foto; }
    return { r, extFolio, resumen: 'Registro externo' + (extFolio ? ' ' + extFolio : '') + ' importado como ' + r.folio + '.' };
  }
  function importarStaff(f, u) {
    const d = clon(f.datos); const extFolio = String(d.folio || '').slice(0, 40);
    const actor = actorStaff(d.departamento);
    const resp = d.responsable || {};
    const quien = [String(resp.nombre || '').slice(0, 80), String(resp.correo || '').slice(0, 80)].filter(Boolean).join(' · ');
    const payload = { departamento: String(d.departamento || ''), mes: String(d.mes || ''), motivo: (String(d.motivo || '').trim() + (quien ? ' · Programó: ' + quien : '')).slice(0, 300), aceptarTraslapes: false, personas: (d.personas || []).map(p => ({
      nueva: { nombre: String(p.nueva && p.nueva.nombre || '').trim(), tel: String(p.nueva && p.nueva.tel || ''), correo: String(p.nueva && p.nueva.correo || ''), puesto: String(p.nueva && p.nueva.puesto || ''), idNomina: '', tipoNomina: '' },
      correoPase: String(p.correoPase || ''),
      jornadas: (p.jornadas || []).map(j => ({ eventoId: j.eventoId || null, actividad: String(j.actividad || ''), funcion: String(j.funcion || ''), fecha: j.fecha, hini: j.hini, hfin: j.hfin, obs: String(j.obs || '') })) })) };
    const r = api.enviarProgramacion(actor, payload);
    const s = solByFolio(r.folio); s.extFolio = extFolio; s.extResponsable = quien; s.origen = 'formulario-externo';
    return { r, extFolio, resumen: 'Programación externa' + (extFolio ? ' ' + extFolio : '') + ' importada como ' + r.folio + (quien ? ' (programó ' + quien + ')' : '') + '.' };
  }
  function procesarFila(f, u) {
    const x = f.tabla === 'proveedor' ? importarProveedor(f) : f.tabla === 'staff' ? importarStaff(f, u) : importarPatrocinio(f);
    const s = solByFolio(x.r.folio); s.extId = f.id; s.extFolio = x.extFolio; s.origen = 'formulario-externo';
    notify({ tipo: 'recibida', para: 'Logística de patrocinios', paraPerfil: 'logistica', folio: x.r.folio, texto: x.resumen });
    f.estado = 'importado'; f.nota = x.r.folio; return x.r.folio;
  }
  function importar(u) {
    need(u, 'torneo.configurar');
    if (!S.filas) throw new RuleError('Pegue y revise los registros primero.');
    const out = { ok: [], fallo: [] };
    S.filas.filter(f => f.estado === 'nuevo').forEach(f => {
      try {
        out.ok.push(procesarFila(f, u));
      } catch (e) {
        if (!isAppErr(e)) throw e;
        f.estado = 'error'; f.nota = e.message; out.fallo.push(nombreDe(f).slice(0, 60) + ': ' + e.message);
      }
    });
    log(u, 'Registros externos importados', '—', out.ok.length + ' importado(s), ' + out.fallo.length + ' con error');
    saveDB(); S.filas = null; return out;
  }
  const limpiar = () => { S.filas = null; };

  /* ---------- Con Supabase: los registros llegan solos ---------- */
  const TABLA_SB = { patrocinio: 'registros_patrocinio', proveedor: 'registros_proveedor', staff: 'registros_staff' };
  const PERFILES_IMPORTAN = ['logistica', 'rh', 'admin'];
  let corriendo = false;
  S.espera = []; S.ultima = '';
  async function sincronizar(u, manual) {
    if (!ABStore.esSupabase() || corriendo || !u) return null;
    if (!PERFILES_IMPORTAN.includes(u.perfil)) return null;
    corriendo = true;
    try {
      const tablas = Object.keys(TABLA_SB); const vistos = new Set(); const nuevos = []; const espera = [];
      for (const t of tablas) {
        const rows = await Supa.rest('GET', TABLA_SB[t] + '?estado=eq.pendiente&select=id,creado,' + (t === 'patrocinio' ? 'evento,' : '') + 'datos&order=creado.asc&limit=100');
        for (const r of rows || []) {
          const f = clasificar(r, vistos, t);
          if (f.estado === 'nuevo') nuevos.push(f);
          else if (f.estado === 'duplicado') { try { await Supa.rest('PATCH', TABLA_SB[t] + '?id=eq.' + f.id + '&estado=eq.pendiente', { estado: 'importado' }, { Prefer: 'return=minimal' }); } catch (e) { } }
          else espera.push(f);
        }
      }
      const ok = [], mal = [];
      for (const f of nuevos) {
        /* Se reclama el registro antes de importarlo: si dos personas tienen la plataforma abierta, solo una lo importa. */
        const rc = await Supa.rest('PATCH', TABLA_SB[f.tabla] + '?id=eq.' + f.id + '&estado=eq.pendiente', { estado: 'importado' }, { Prefer: 'return=representation' });
        if (!rc || !rc.length) continue;
        try { ok.push(procesarFila(f, u)); await ABStore.guardarAhora(); }
        catch (e) {
          if (!isAppErr(e)) { try { await Supa.rest('PATCH', TABLA_SB[f.tabla] + '?id=eq.' + f.id, { estado: 'pendiente' }, { Prefer: 'return=minimal' }); } catch (x) { } throw e; }
          try { await Supa.rest('PATCH', TABLA_SB[f.tabla] + '?id=eq.' + f.id, { estado: 'error' }, { Prefer: 'return=minimal' }); } catch (x) { }
          const quien = nombreDe(f).slice(0, 60); mal.push(quien + ': ' + e.message);
          notify({ tipo: 'recibida', para: 'Logística de patrocinios', paraPerfil: 'logistica', folio: '—', texto: 'No se pudo importar un registro externo (' + quien + ', ref. ' + String((f.datos && f.datos.folio) || '—').slice(0, 30) + '): ' + e.message });
        }
      }
      S.espera = espera; S.ultima = nowHM();
      if (ok.length || mal.length) { log(u, 'Registros externos importados', '—', ok.length + ' importado(s), ' + mal.length + ' con error'); saveDB(); }
      if (ok.length && typeof toast === 'function') toast(ok.length + ' registro(s) nuevo(s) de los formularios.');
      if (mal.length && typeof toast === 'function') toast(mal.length + ' registro(s) no se pudieron importar; revise los avisos.', true);
      if ((ok.length || mal.length || manual) && typeof render === 'function' && !(typeof ui !== 'undefined' && ui.modal)) render();
      return { ok, mal, espera: espera.length };
    } catch (e) { if (manual && typeof toast === 'function') toast('No se pudieron traer los registros: ' + (e.message || 'error'), true); return null; }
    finally { corriendo = false; }
  }
  const nombreDe = f => { const d = f.datos || {}; return String((d.empresa && d.empresa.razon) || (d.responsable && d.responsable.nombre) || (d.personas && d.personas[0] && d.personas[0].nueva && d.personas[0].nueva.nombre) || f.id); };

  /* ---------- Catálogo de eventos para el formulario de staff (script SQL) ---------- */
  const q = s => "'" + String(s == null ? '' : s).replace(/'/g, "''") + "'";
  const fechaSql = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? q(s) : 'null';
  function sqlCatalogo() {
    const evs = db.eventos.filter(e => e && e.id && e.nombre && !/^ejemplo ficticio/i.test(String(e.fuente || ''))).sort((a, b) => String(a.fini || '').localeCompare(String(b.fini || '')));
    if (!evs.length) return '-- No hay eventos reales en el catálogo todavía.';
    return '-- Catálogo de eventos para el formulario de staff · generado ' + dstr(new Date()) + '\n-- Ejecutar en Supabase > SQL Editor.\ninsert into public.eventos_publicos (id, nombre, area, fini, ffin) values\n  '
      + evs.map(e => '(' + [q(e.id), q(e.nombre), q(e.area || ''), fechaSql(e.fini), fechaSql(e.ffin || e.fini)].join(', ') + ')').join(',\n  ')
      + '\non conflict (id) do update\n  set nombre = excluded.nombre, area = excluded.area, fini = excluded.fini, ffin = excluded.ffin, actualizado = now();\n\n'
      + '-- Opcional: quitar de la lista los eventos que ya no están en el catálogo\n-- delete from public.eventos_publicos where id not in (' + evs.map(e => q(e.id)).join(', ') + ');\n';
  }

  const ETQ = { nuevo: ['st-ok', 'Listo para importar'], duplicado: ['st-info', 'Ya importado'], sin_torneo: ['st-rej', 'Sin torneo'], sin_responsable: ['st-rej', 'Sin responsable'], invalido: ['st-rej', 'No válido'], importado: ['st-ok', 'Importado'], error: ['st-rej', 'Con error'] };
  function vistaSupabase() {
    const n = db.solicitudes.filter(s => s.extId).length;
    const filas = (S.espera || []).map(f => { const d = f.datos || {}; const e = ETQ[f.estado] || ETQ.invalido;
      return `<tr><td>${esc(TABLAS[f.tabla] || '—')}</td><td class="mono">${esc(String(d.folio || '—'))}</td><td>${esc(nombreDe(f))}</td><td>${esc(String(f.creado || '').slice(0, 16).replace('T', ' '))}</td><td><span class="chip ${e[0]}">${e[1]}</span><div class="cell-sub">${esc(f.nota)}</div></td></tr>`; }).join('');
    return `<div class="card"><h2>Registros externos</h2>
      <p class="hint">Los registros de los formularios públicos llegan aquí solos: al abrir la plataforma y cada 30 segundos se importan como solicitudes pendientes de Recursos Humanos. Registros importados hasta ahora: <b>${n}</b>${S.ultima ? ' · última revisión ' + esc(S.ultima) : ''}.</p>
      <div class="row-actions"><button class="btn primary" data-act="extSync">Revisar ahora</button></div></div>
      ${filas ? `<div class="card"><h2>Esperando una acción</h2><p class="hint">Estos registros no se importan todavía. Cuando se resuelva el motivo se importarán solos.</p><div class="tablewrap"><table><thead><tr><th>Tipo</th><th>Referencia</th><th>Nombre</th><th>Recibido</th><th>Motivo</th></tr></thead><tbody>${filas}</tbody></table></div></div>` : '<div class="note">No hay registros esperando una acción.</div>'}`;
  }
  function vista() {
    if (typeof ABStore !== 'undefined' && ABStore.esSupabase()) return vistaSupabase();
    const n = db.solicitudes.filter(s => s.extId).length;
    const nuevos = (S.filas || []).filter(f => f.estado === 'nuevo').length;
    const pegar = `<div class="card"><h2>Registros externos</h2>
      <p class="hint">Los patrocinadores, proveedores y staff externo se registran en los formularios públicos y sus registros esperan en Supabase como «pendiente». Para traerlos, pida a Claude: <b>«trae los pendientes de Supabase»</b>, copie el bloque que le entregue y péguelo aquí. Antes de importar verá una revisión; nada se guarda hasta que pulse «Importar».</p>
      <div class="field"><label for="ext-json">Bloque de registros</label><textarea id="ext-json" rows="6" autocomplete="off" spellcheck="false"></textarea></div>
      <div class="row-actions" style="margin-top:10px"><button class="btn primary" data-act="extRevisar">Revisar registros</button></div>
      <p class="hint" style="margin-top:8px">Registros ya importados desde formularios externos: <b>${n}</b>. En patrocinadores, el torneo se identifica con el parámetro «evento» del enlace; debe coincidir con el enlace publicado del torneo o con el nombre del evento. Las programaciones de staff se asignan al usuario responsable de su departamento.</p></div>
      <div class="card"><h2>Lista de eventos para el formulario de staff</h2>
      <p class="hint">El formulario de staff muestra los eventos que estén publicados en Supabase. Cuando agregue o cambie eventos en el catálogo, copie este script y ejecútelo en Supabase (SQL Editor). Solo incluye nombre y fechas de los eventos reales; no incluye los de ejemplo.</p>
      <div class="field"><label for="ext-sql">Script SQL del catálogo</label><textarea id="ext-sql" rows="8" readonly spellcheck="false" onfocus="this.select()">${esc(sqlCatalogo())}</textarea></div></div>`;
    if (!S.filas) return pegar;
    const filas = S.filas.map(f => { const e = ETQ[f.estado] || ETQ.invalido; const d = f.datos || {};
      const ref = String(d.folio || '—'); const ctx = f.tabla === 'patrocinio' ? (f.evento || '—') : f.tabla === 'proveedor' ? (MODALIDADES[d.modalidad] || '—') : (String(d.departamento || '—') + ' · ' + ((d.personas || []).length) + ' persona(s)');
      return `<tr><td>${esc(TABLAS[f.tabla] || '—')}</td><td class="mono">${esc(ref)}</td><td>${esc(nombreDe(f))}</td><td>${esc(ctx)}</td><td>${esc(String(f.creado || '').slice(0, 16).replace('T', ' '))}</td><td><span class="chip ${e[0]}">${e[1]}</span>${f.nota ? `<div class="cell-sub">${esc(f.nota)}</div>` : ''}</td></tr>`; }).join('');
    return `<div class="card"><h2>Revisión de registros</h2><p class="hint">${S.filas.length} registro(s) leído(s) · <b>${nuevos}</b> listo(s) para importar. Se crean como solicitudes pendientes de revisión de Recursos Humanos; importar no autoriza ningún acceso.</p>
      <div class="tablewrap"><table><thead><tr><th>Tipo</th><th>Referencia externa</th><th>Nombre</th><th>Detalle</th><th>Recibido</th><th>Estado</th></tr></thead><tbody>${filas || '<tr><td colspan="6">La lista está vacía: no hay registros pendientes.</td></tr>'}</tbody></table></div>
      <div class="row-actions" style="margin-top:12px">${nuevos ? `<button class="btn primary" data-act="extImportar">Importar ${nuevos} registro(s)</button>` : ''}<button class="btn" data-act="extLimpiar">Pegar otro bloque</button></div></div>`;
  }
  return { vista, revisar, importar, limpiar, sqlCatalogo, sincronizar };
})();
