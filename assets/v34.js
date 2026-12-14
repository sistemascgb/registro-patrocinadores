'use strict';
/* v34 · Caseta: «Historial de permisos» (solo consulta) y etiqueta correcta para permisos vencidos o próximos. */
(() => {
  EST_P.vencido = ['Vencido', 'can'];
  EST_P.proximo = ['Próximo', 'corr'];
  const ESTADO_HP = { vigente: ['Vigente hoy', 'ok'], proximo: ['Próximo', 'corr'], vencido: ['Vencido', 'can'], cancelado: ['Cancelado', 'rej'], revision: ['Cambio en revisión', 'corr'], sinfecha: ['Sin horario confirmado', 'corr'] };

  /* Fechas autorizadas de una persona (o de la solicitud, si no lleva personas, como la paquetería). */
  function fechas(s, pid) {
    let f = pid ? ventanasPersona(s, pid).map(v => v.fecha) : [];
    if (!pid) { const r = s.aut || s.sol; if (r && r.fini) f = [r.fini, r.ffin || r.fini]; }
    return [...new Set(f.filter(Boolean))].sort();
  }
  function estado(s, f) {
    const t = today();
    if (s.estado === 'cancelado') return 'cancelado';
    if (s.estado !== 'autorizado') return 'revision';
    if (!f.length) return 'sinfecha';
    if (f.includes(t)) return 'vigente';
    return f.some(d => d > t) ? 'proximo' : 'vencido';
  }
  const autorizacion = s => s.aut && s.aut.por ? s.aut : [...(s.decisiones || [])].reverse().find(d => d.estado === 'autorizado');

  function permisos() {
    const out = [];
    db.solicitudes.forEach(s => {
      const a = autorizacion(s); if (!a) return; /* solo lo que Recursos Humanos llegó a autorizar */
      const partes = partsDe(s.folio).filter(p => p.aut === true);
      (partes.length ? partes : partsDe(s.folio).length ? [] : [null]).forEach(p => {
        const pid = p ? p.personaId : null, f = fechas(s, pid), e = estado(s, f);
        const movs = (pid ? movsDe(s.folio, pid) : []).map(m => `${m.tipo === 'entrada' ? 'Entrada' : 'Salida'} ${fmtDT(m.cuando)}`);
        const ev = s.eventoId ? evento(s.eventoId) : null;
        out.push({ folio: s.folio, persona: pid ? persona(pid).nombre : '—', empresa: nombreSol(s), evento: ev ? ev.nombre : '—', f, e, por: a.por || '—', cuando: a.cuando || '', movs });
      });
    });
    return out.sort((x, y) => (y.f.at(-1) || '').localeCompare(x.f.at(-1) || '') || y.folio.localeCompare(x.folio));
  }

  function lista() {
    const q = norm(ui.q);
    const l = permisos().filter(r => !q || [r.folio, r.persona, r.empresa, r.evento].some(x => norm(x).includes(q)));
    const rango = f => !f.length ? '—' : f.length === 1 ? fmtD(f[0]) : `${fmtD(f[0])} al ${fmtD(f.at(-1))}`;
    return `<div class="note"><b>Solo consulta.</b> Esta lista no autoriza el ingreso: verifique que el permiso diga <b>Vigente hoy</b>.</div>
      <div class="toolbar"><input type="search" id="qhp" placeholder="Buscar folio, persona, empresa o evento" value="${esc(ui.q)}" data-in="q" aria-label="Buscar en el historial de permisos"></div>` +
      (l.length ? `<div class="tablewrap"><table><thead><tr><th>Folio</th><th>Persona</th><th>Empresa o departamento</th><th>Evento</th><th>Fecha autorizada</th><th>Estado</th><th>Autorizó</th><th>Entradas y salidas</th></tr></thead><tbody>${l.map(r => `<tr><td class="mono" style="white-space:nowrap">${esc(r.folio)}</td><td><b>${esc(r.persona)}</b></td><td>${esc(r.empresa)}</td><td>${esc(r.evento)}</td><td>${rango(r.f)}</td><td><span class="chip st-${ESTADO_HP[r.e][1]}">${ESTADO_HP[r.e][0]}</span></td><td>${esc(r.por)}${r.cuando ? '<br><small>' + fmtDT(r.cuando) + '</small>' : ''}</td><td>${r.movs.length ? r.movs.map(esc).join('<br>') : r.e === 'vencido' ? 'Sin registro' : '—'}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="card">${empty('Sin resultados', 'No hay permisos autorizados con esa búsqueda.')}</div>`);
  }

  /* Pestaña nueva en «Llegadas y salidas». */
  const casetaBase = vCaseta;
  vCaseta = function (u) {
    const activa = ui.tab === 'hp';
    const html = casetaBase.apply(this, arguments);
    return html.replace('Paquetería</button></div>', `Paquetería</button><button role="tab" data-act="tab" data-t="hp" aria-selected="${activa}">Historial de permisos</button></div>`) + (activa ? lista() : '');
  };

  /* «Buscar sin QR»: un permiso fuera de fecha ya no se muestra como «Esperado» ni ofrece registrar entrada. */
  const filaBase = gateRow;
  gateRow = function (r) {
    if (r && r.s && r.s.estado === 'autorizado' && r.est === 'esperado' && !r.ventanas.length) {
      const e = estado(r.s, fechas(r.s, r.per.id));
      if (e === 'vencido' || e === 'proximo') {
        const aviso = e === 'vencido' ? 'Permiso vencido: no permitir el ingreso.' : 'El permiso todavía no inicia: no permitir el ingreso hoy.';
        return filaBase(Object.assign({}, r, { est: e })).replace('<div class="acts">', `<div class="sub overdue">${aviso}</div><div class="acts">`);
      }
    }
    return filaBase.apply(this, arguments);
  };

  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
