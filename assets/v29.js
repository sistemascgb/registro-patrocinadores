'use strict';
/* v29 · Incidencias con consecutivo y folio validado · foto de identificación en caseta · confirmación de entrega. */
(() => {
  const BUCKET = 'ine-proveedores';
  const enSb = () => ABStore.esSupabase();
  const pintar = () => { if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render(); };

  /* ---------- 1 · Incidencias: consecutivo INC-AA-0000 ---------- */
  const NUM = /^INC-\d{2}-(\d{4,})$/;
  function numerar() {
    if (typeof db === 'undefined' || !db || !db.incid) return;
    const orden = db.incid.slice().sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id)));
    let max = orden.reduce((n, i) => { const m = NUM.exec(i.num || ''); return m ? Math.max(n, +m[1]) : n; }, 0);
    const usados = new Set();
    orden.forEach(i => {
      const m = NUM.exec(i.num || ''); const n = m ? +m[1] : 0;
      if (!n || usados.has(n)) { i.num = 'INC-' + String(i.cuando).slice(2, 4) + '-' + String(++max).padStart(4, '0'); usados.add(max); } else usados.add(n);
    });
  }
  const guardarBase = saveDB;
  saveDB = function () { numerar(); return guardarBase.apply(this, arguments); };

  const buscarSol = t => db.solicitudes.find(s => String(s.folio).toUpperCase() === t || String(s.extFolio || '').toUpperCase() === t);
  const incBase = api.incidencia;
  api.incidencia = function (u, o) {
    const t = String(o.folio || '').trim().toUpperCase(); let folio = '';
    if (t && t !== '—') {
      const s = buscarSol(t);
      if (!s) throw new RuleError('No existe el folio «' + t + '». Revíselo, o deje el campo vacío si la incidencia no tiene folio.');
      folio = s.folio;
    }
    incBase.call(this, u, Object.assign({}, o, { folio }));
    return db.incid[0];
  };
  ACT.cinc = () => {
    if (!String(V('i-d') || '').trim()) { merr('Escriba la descripción.'); return; }
    tryM(() => api.incidencia(me(), { tipo: V('i-t'), folio: V('i-f'), desc: V('i-d') }), r => 'Incidencia ' + r.num + ' registrada.');
  };

  const histBase = vHistorial;
  vHistorial = function () {
    numerar();
    const caja = document.createElement('div'); caja.innerHTML = histBase.apply(this, arguments);
    const tabla = db.incid.length && caja.querySelector('table');
    if (tabla) {
      tabla.querySelector('thead tr').insertAdjacentHTML('afterbegin', '<th>No.</th>');
      tabla.querySelectorAll('tbody tr').forEach((tr, k) => tr.insertAdjacentHTML('afterbegin', `<td class="mono" style="white-space:nowrap">${esc((db.incid[k] || {}).num || '')}</td>`));
    }
    return caja.innerHTML;
  };

  /* ---------- 2 · Foto de la identificación al registrar la entrada ---------- */
  let foto = null; /* { blob, url, ruta } de la entrada que se está capturando */
  const limpiar = () => { if (foto) URL.revokeObjectURL(foto.url); foto = null; };

  async function reducir(file) {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)); if (!blob) throw new Error('sin imagen');
    return blob;
  }
  async function subir(folio) {
    if (foto.ruta) return foto.ruta;
    const ruta = `caseta/${folio}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
    const r = await fetch(`${Supa.URL}/storage/v1/object/${BUCKET}/${ruta}`, { method: 'POST', headers: { apikey: Supa.KEY, Authorization: 'Bearer ' + await Supa.token(), 'Content-Type': 'image/jpeg' }, body: foto.blob });
    if (!r.ok) throw new Error('código ' + r.status);
    foto.ruta = ruta; return ruta;
  }

  const modalBase = modal;
  modal = function (u) {
    let html = modalBase.apply(this, arguments); const m = ui.modal;
    if (!enSb() || !m || m.type !== 'mov' || m.t !== 'entrada') return html;
    const bloque = `<div class="field"><div class="lbl">Foto de la identificación oficial (obligatoria)</div>
      <label class="btn big" style="cursor:pointer;display:inline-block">${foto ? 'Tomar otra foto' : 'Tomar foto'}<input type="file" accept="image/*" capture="environment" id="v29-foto" hidden></label>
      <div id="v29-prev">${foto ? `<img alt="Identificación" src="${foto.url}" style="max-width:100%;max-height:180px;margin-top:8px;border-radius:8px">` : ''}</div>
      <label class="check"><input type="checkbox" id="v29-sin"><span>No se pudo tomar la foto (genera incidencia)</span></label>
      <input type="text" id="v29-porque" placeholder="Motivo por el que no hay foto" aria-label="Motivo por el que no hay foto"></div>`;
    return html.replace('<div class="field"><label for="mv-obs">', () => bloque + '<div class="field"><label for="mv-obs">');
  };
  document.addEventListener('change', async e => {
    if (e.target.id !== 'v29-foto') return;
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const blob = await reducir(f); limpiar(); foto = { blob, url: URL.createObjectURL(blob), ruta: '' };
      const p = $('#v29-prev'); if (p) p.innerHTML = `<img alt="Identificación" src="${foto.url}" style="max-width:100%;max-height:180px;margin-top:8px;border-radius:8px">`;
    } catch (x) { merr('No se pudo preparar la foto. Intente de nuevo.'); }
  });

  const movBase = api.registrarMov;
  api.registrarMov = function (u, o) {
    const m = movBase.apply(this, arguments);
    if (o.fotoRuta) {
      m.fotoRuta = o.fotoRuta; const per = persona(o.personaId); if (per) per.idEstado = 'recibida';
      log(u, 'Identificación fotografiada en caseta', m.folio, per ? per.nombre : ''); saveDB();
    }
    if (o.sinFoto) {
      db.incid.unshift({ id: nid('in'), folio: m.folio, nombre: persona(o.personaId).nombre, tipo: 'Entrada sin foto de identificación', desc: o.sinFoto, cuando: nowISO(), por: u.nombre, estado: 'abierta' }); saveDB();
    }
    return m;
  };

  const mmovBase = ACT.mmov;
  ACT.mmov = function () { limpiar(); return mmovBase.apply(this, arguments); };
  const cmovBase = ACT.cmov;
  let enviando = false;
  ACT.cmov = async function () {
    const md = ui.modal;
    if (!enSb() || !md || md.t !== 'entrada') return cmovBase.apply(this, arguments);
    if (enviando) return;
    /* Se revisa todo antes de subir la foto, para no dejar imágenes sueltas. */
    const idOk = V('mv-id') === true, motivo = V('mv-mot'), sin = V('v29-sin') === true, porque = String(V('v29-porque') || '').trim();
    if (!idOk) { merr('Confirme que verificó la identificación oficial contra el nombre autorizado.'); return; }
    if (motivo !== undefined && !motivo.trim()) { merr('Escriba el motivo del aviso para continuar.'); return; }
    if (!foto && !sin) { merr('Tome la foto de la identificación.'); return; }
    if (sin && !porque) { merr('Escriba por qué no hay foto.'); return; }
    const datos = { folio: md.folio, personaId: md.pid, tipo: 'entrada', idVerificado: true, materialOk: V('mv-mat'), motivo: motivo || '', obs: V('mv-obs') };
    enviando = true;
    try {
      if (sin) datos.sinFoto = porque;
      else { try { datos.fotoRuta = await subir(md.folio); } catch (x) { merr('No se pudo guardar la foto (' + x.message + '). Intente de nuevo o marque «No se pudo tomar la foto».'); return; } }
      if (ui.modal !== md) return;
      tryM(() => api.registrarMov(me(), datos), () => 'Entrada registrada · ' + nowHM());
      if (!ui.modal) { limpiar(); ui.qr = null; render(); }
    } finally { enviando = false; }
  };

  const puedeVer = u => ['rh', 'admin'].includes(u.perfil);
  ACT.v29ver = async d => {
    const u = me(); if (!puedeVer(u)) { toast('Solo Recursos Humanos y la administración pueden consultar la identificación.', true); return; }
    log(u, 'Identificación de caseta consultada', d.f, ''); saveDB();
    const o = capa(`<h2>Identificación · ${esc(d.f)}</h2><div id="v29-img" class="muted">Cargando…</div>`);
    let url = null; try { url = await Supa.imagenPrivada(BUCKET, d.r); } catch (e) { }
    const c = o.querySelector('#v29-img'); c.innerHTML = url ? `<img alt="Identificación" src="${url}" style="max-width:100%;border-radius:8px">` : 'No se pudo abrir la foto.';
  };

  /* ---------- 3 · Confirmar entrega de mercancía ---------- */
  const llevaMercancia = s => !!s && matDe(s.folio).some(m => m.clase === 'mercancia');
  const estadoEntrega = s => s.entregaConf
    ? `<span class="chip st-ok">Entrega confirmada</span>`
    : `<span class="chip st-pend">Entrega pendiente</span>`;
  api.confirmarEntrega = function (u, folio, obs) {
    need(u, 'caseta.registrar'); const s = solByFolio(folio);
    if (!llevaMercancia(s)) throw new RuleError('Este folio no tiene mercancía por entregar.');
    if (s.estado !== 'autorizado' || !cubreHoy(s)) throw new RuleError('La entrega no está autorizada para hoy.');
    if (s.entregaConf) throw new RuleError('Esta entrega ya estaba confirmada.');
    s.entregaConf = { por: u.nombre, cuando: nowISO(), puerta: u.puerta || '—', obs: String(obs || '').trim() };
    log(u, 'Entrega confirmada', folio, s.entregaConf.obs); saveDB(); return s;
  };
  function bloqueEntrega(u, s) {
    const c = s.entregaConf;
    const boton = !c && can(u, 'caseta.registrar') && s.estado === 'autorizado' && cubreHoy(s)
      ? `<div class="row-actions"><button class="btn ok big" data-act="v29ent" data-f="${esc(s.folio)}">Confirmar entrega</button></div>` : '';
    return `<div class="card"><div class="card-h"><h2>Entrega de mercancía</h2>${estadoEntrega(s)}</div><ul>${matDe(s.folio).filter(m => m.clase === 'mercancia').map(m => `<li>${esc(m.cant + ' × ' + m.desc)}</li>`).join('')}</ul>${c ? `<p>${esc(fmtDT(c.cuando))} · ${esc(c.puerta)} · ${esc(c.por)}${c.obs ? '<br>' + esc(c.obs) : ''}</p>` : ''}${boton}</div>`;
  }
  function capa(cuerpo) {
    const o = document.createElement('div'); o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = `<div class="modal">${cuerpo}<div class="row-actions"><button type="button" class="btn" data-x>Cerrar</button></div></div>`;
    o.querySelector('[data-x]').onclick = () => o.remove(); document.body.appendChild(o); return o;
  }
  ACT.v29ent = d => {
    const o = capa(`<h2>Confirmar entrega · ${esc(d.f)}</h2><div class="field"><label for="v29-obs">Observaciones</label><textarea id="v29-obs"></textarea></div><div class="note err" id="v29-err" hidden role="alert"></div><div class="row-actions"><button type="button" class="btn ok big" id="v29-si">Entrega confirmada</button></div>`);
    o.querySelector('#v29-si').onclick = () => {
      try { api.confirmarEntrega(me(), d.f, o.querySelector('#v29-obs').value); o.remove(); toast('Entrega confirmada · ' + nowHM()); render(); }
      catch (e) { if (!isAppErr(e)) throw e; const x = o.querySelector('#v29-err'); x.textContent = e.message; x.hidden = false; }
    };
  };

  const vistaBase = view;
  view = function (u) {
    let html = vistaBase.apply(this, arguments);
    let s = null;
    if (ui.view === 'registro' && (can(u, 'caseta.ver') || can(u, 'sol.verTodas'))) s = buscarSol(String(ui.p.codigo || '').toUpperCase());
    else if (ui.view === 'caseta' && ui.tab === 'qr' && ui.qr && ui.qr.folio) s = solByFolio(ui.qr.folio);
    else if (ui.view === 'ficha') {
      s = solByFolio(ui.p.folio);
      const fotos = s && puedeVer(u) ? movsDe(s.folio).filter(m => m.fotoRuta) : [];
      if (fotos.length) html += `<div class="card"><div class="card-h"><h2>Identificaciones tomadas en caseta</h2></div>${fotos.map(m => `<p>${esc(fmtDT(m.cuando))} · ${esc(persona(m.personaId).nombre)} <button class="btn sm" data-act="v29ver" data-f="${esc(s.folio)}" data-r="${esc(m.fotoRuta)}">Ver identificación…</button></p>`).join('')}</div>`;
    }
    if (llevaMercancia(s)) html += bloqueEntrega(u, s);
    return html;
  };

  const renderBase = render;
  render = function () {
    numerar();
    renderBase.apply(this, arguments);
    /* Estado de la entrega junto al folio en los listados. */
    document.querySelectorAll('td [data-act=ficha][data-f]').forEach(b => {
      const s = solByFolio(b.dataset.f);
      if (llevaMercancia(s) && !['cancelado', 'rechazado'].includes(s.estado)) b.insertAdjacentHTML('afterend', '<br>' + estadoEntrega(s));
    });
  };
  pintar();
})();
