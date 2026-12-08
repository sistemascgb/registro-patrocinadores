'use strict';
/* Plataforma interna: QR y botones para compartir los enlaces, y consulta en caseta del QR de un registro.
   El QR de un registro solo lleva el folio. No autoriza nada: la vigencia se calcula aquí, con sesión iniciada. */
(() => {
  const LS = 'ab-qr-pendiente';
  const CODIGO = /^[A-Z0-9-]{3,40}$/;
  const extraer = t => { const m = /[#?&]qr=([A-Za-z0-9-]+)/.exec(String(t || '')); const c = (m ? m[1] : String(t || '')).trim().toUpperCase(); return CODIGO.test(c) ? c : ''; };

  /* ---------- Llegada desde la cámara del teléfono: interno.html#qr=FOLIO ---------- */
  function capturar() {
    if (!/^#qr=/.test(location.hash)) return false;
    const c = extraer(location.hash); try { if (c) sessionStorage.setItem(LS, c); } catch (e) { }
    history.replaceState(null, '', location.pathname + location.search); return true;
  }
  const pendiente = () => { try { return sessionStorage.getItem(LS) || ''; } catch (e) { return ''; } };
  const olvidar = () => { try { sessionStorage.removeItem(LS); } catch (e) { } };
  capturar();

  const puedeConsultar = u => !!u && (can(u, 'caseta.ver') || can(u, 'sol.verTodas'));
  const buscar = c => db.solicitudes.find(s => String(s.extFolio || '').toUpperCase() === c || String(s.folio).toUpperCase() === c);
  function abrir(codigo) {
    const u = me(); const s = puedeConsultar(u) && buscar(codigo);
    ui.modal = null; go('registro', { codigo });
    if (s) { log(u, 'Consulta de registro por QR', s.folio, codigo); saveDB(); }
  }

  function vRegistro(u) {
    const codigo = ui.p.codigo || '';
    const volver = `<button class="btn" data-act="go" data-v="${(VISTAS[u.perfil] || ['inicio'])[0]}">Volver</button>`;
    const cab = pageH('Control', 'Registro escaneado', `Código <span class="mono">${esc(codigo)}</span> · ${fmtD(today())} ${nowHM()}`, volver);
    const aviso = (clase, titulo, texto) => `<div class="verdict ${clase}" role="status"><div class="vtitle">${titulo}</div><div><b>${texto}</b></div></div>`;
    if (!puedeConsultar(u)) return cab + aviso('v-err', 'Sin permiso', 'Su perfil no puede consultar registros por QR.');
    const s = buscar(codigo);
    if (!s) return cab + aviso('v-no', 'No encontrado', 'No permita el ingreso con este código. Puede que el registro todavía no llegue a la plataforma: pulse Sincronizar o consulte a Recursos Humanos.');
    const gente = partsDe(s.folio).map(p => {
      const dentro = dentroAhora(s.folio, p.personaId); const v = vigencia(s, p.personaId, today(), nowHM(), u.puerta);
      return { p, per: persona(p.personaId), dentro, v };
    });
    /* Paquetería sin personas: no se autoriza un ingreso, se recibe la entrega en caseta. */
    if (s.paq && !gente.length) {
      const r = s.paq.recibido; const esperada = !r && s.estado === 'autorizado' && cubreHoy(s);
      const dic = r ? aviso('v-warn', 'Entrega ya recibida', esc(`Registrada por ${r.por} · ${fmtDT(r.cuando)}`))
        : esperada ? `<div class="verdict v-ok" role="status"><div class="vtitle">Entrega esperada hoy</div><div>Reciba el paquete en caseta. <b>El código no autoriza el ingreso del repartidor.</b></div></div>`
          : aviso('v-no', s.estado === 'cancelado' ? 'Cancelado' : 'Entrega no autorizada hoy', esc(s.estado === 'autorizado' ? 'La fecha de hoy está fuera de las fechas autorizadas.' : 'Estado: ' + ESTADOS[s.estado][0]));
      return cab + dic + `<div class="card"><dl class="kv"><dt>Folio del club</dt><dd>${folioTxt(u, s.folio)}</dd><dt>Empresa</dt><dd>${esc(nombreSol(s))}</dd><dt>Paquetería</dt><dd>${esc(s.paqueteriaEmpresa || '—')}</dd><dt>Guía o referencia</dt><dd class="mono">${esc(s.paq.guia)}</dd><dt>Paquetes</dt><dd>${esc(String(s.paq.bultos || '—'))}</dd><dt>Recibe</dt><dd>${esc(s.recibe.area + ' · ' + s.recibe.persona)}</dd></dl></div>` +
        (esperada && can(u, 'paq.recibir') ? `<div class="row-actions"><button class="btn ok big" data-act="paq" data-f="${esc(s.folio)}">Registrar recepción</button></div>` : '');
    }
    const alguno = gente.some(x => x.v.ok);
    const motivo = s.estado === 'autorizado' ? (gente[0] ? gente[0].v.motivo : 'Sin personas registradas') : 'Estado: ' + ESTADOS[s.estado][0];
    const dictamen = alguno ? `<div class="verdict ${gente.some(x => x.v.avisos.length) ? 'v-warn' : 'v-ok'}" role="status"><div class="vtitle">Permiso vigente hoy</div><div>Compare cada nombre con su <b>identificación oficial</b>.</div></div>`
      : aviso('v-no', s.estado === 'cancelado' ? 'Cancelado' : 'No permitir el ingreso', esc(motivo));
    const filas = gente.map(({ p, per, dentro, v }) => {
      const mov = (t, l) => can(u, 'caseta.registrar') ? `<button class="btn ${t === 'entrada' ? 'ok' : 'primary'} big" data-act="mmov" data-t="${t}" data-f="${esc(s.folio)}" data-p="${esc(per.id)}">${l}</button>` : '';
      const chipP = dentro ? '<span class="chip st-ok">Dentro del club</span>' : v.ok ? '<span class="chip st-ok">Autorizado hoy</span>' : '<span class="chip st-rej">Sin acceso ahora</span>';
      return `<div class="gate s-${dentro ? 'dentro' : v.ok ? 'esperado' : 'no_autorizado'}"><div><div class="name">${esc(per.nombre)} ${chipP}</div><div class="sub"><span>${esc(p.rol || '')}</span></div>${v.ok ? v.avisos.map(a => `<div class="sub overdue">${esc(a)}</div>`).join('') : `<div class="sub overdue">${esc(v.motivo)}</div>`}</div><div class="acts">${dentro ? mov('salida', 'Registrar salida') : v.ok ? mov('entrada', 'Registrar entrada') : ''}</div></div>`;
    }).join('');
    const veh = db.vehiculos.filter(x => x.folio === s.folio);
    const mat = matDe(s.folio);
    return cab + dictamen +
      `<div class="card"><dl class="kv"><dt>Folio del club</dt><dd>${folioTxt(u, s.folio)}</dd><dt>Tipo</dt><dd>${esc(TIPOS[s.tipo])}</dd><dt>Empresa o departamento</dt><dd>${esc(nombreSol(s))}</dd>${veh.length ? `<dt>Vehículos</dt><dd>${veh.map(x => esc([x.marca, x.modelo, x.placas].filter(Boolean).join(' ')) + (x.aut === false ? ' (no autorizado)' : '')).join('<br>')}</dd>` : ''}${mat.length ? `<dt>Materiales</dt><dd>${mat.map(m => esc(m.cant + ' × ' + m.desc)).join('<br>')}</dd>` : ''}</dl></div>` +
      `<div class="gate-list">${filas || '<div class="card">Sin personas registradas.</div>'}</div>`;
  }
  const folioTxt = (u, f) => can(u, 'sol.verTodas') ? folioBtn(f) : `<span class="mono">${esc(f)}</span>`;

  const vistaBase = view;
  view = function (u) { return ui.view === 'registro' ? vRegistro(u) : vistaBase(u); };

  const renderBase = render;
  render = function () {
    renderBase.apply(this, arguments);
    const c = pendiente(); if (c && me() && !(typeof Acceso !== 'undefined' && Acceso.exigeCambio())) { olvidar(); abrir(c); }
  };

  /* La pestaña "Validar QR" de caseta también acepta el folio del formulario o el enlace leído. */
  const verificarBase = verificarQR;
  verificarQR = function (ref) {
    const c = extraer(ref);
    if (c && (/[#?&]qr=/.test(ref) || /^(EXT|PRV|PAT|STF)-/.test(c))) { abrir(c); return; }
    return verificarBase.apply(this, arguments);
  };
  window.addEventListener('hashchange', () => { if (capturar() && typeof db !== 'undefined' && db && me()) render(); });

  /* ---------- Enlaces de formularios: QR y botones para compartir ---------- */
  const enlacesBase = vEnlaces;
  vEnlaces = function () {
    const caja = document.createElement('div'); caja.innerHTML = enlacesBase.apply(this, arguments);
    if (!ABStore.esSupabase()) return caja.innerHTML;
    caja.querySelectorAll('.module').forEach(mod => {
      const cod = mod.querySelector('.linkbox code'); if (!cod) return;
      const url = cod.textContent; const titulo = mod.querySelector('.ttl').textContent;
      const img = QRBV.png(url, titulo, 'Escanee para registrarse'); const nombre = QRBV.nombreArchivo(titulo);
      const texto = `${titulo} · Bellavista Golf & Country Club\nRegístrese aquí: ${url}`;
      mod.insertAdjacentHTML('beforeend', `<div class="row-actions" style="margin-top:10px"><a class="btn sm" target="_blank" rel="noopener" href="${esc(QRBV.whatsapp(texto))}">WhatsApp</a><a class="btn sm" href="${esc(QRBV.correo(titulo + ' · Bellavista', texto))}">Correo</a>${img ? `<a class="btn sm" download="${esc(nombre)}" href="${img}">Descargar QR</a>` : ''}${img && QRBV.puedeCompartir() ? `<button type="button" class="btn sm" data-qr-share="${esc(nombre)}" data-texto="${esc(texto)}">Compartir QR</button>` : ''}</div>${img ? `<img alt="Código QR: ${esc(titulo)}" src="${img}" style="display:block;width:200px;max-width:100%;margin:10px auto 0;border:1px solid var(--line);border-radius:10px">` : '<p>El código QR no cargó.</p>'}`);
    });
    return caja.innerHTML;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-qr-share]'); if (!b) return;
    const img = b.closest('.module').querySelector('img'); if (img) QRBV.compartir(img.src, b.dataset.qrShare, b.dataset.texto);
  });

  /* Por si la plataforma ya había pintado antes de cargar este archivo. */
  if (pendiente() && typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
