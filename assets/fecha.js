/* Calendario para los campos de fecha de los formularios públicos (mismo calendario de la plataforma). */
(() => { const s = document.createElement('style'); s.textContent = `.fecha-w{position:relative;display:block}
.fecha-w>input{padding-right:46px;width:100%}
.fecha-b{position:absolute;right:2px;top:50%;transform:translateY(-50%);width:42px;height:42px;display:flex;align-items:center;justify-content:center;border:0;background:transparent;color:var(--green,#1f5a3a);cursor:pointer;border-radius:8px}
.fecha-b:hover{background:rgba(0,0,0,.06)}.fecha-b:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
.cal{position:fixed;z-index:10000;width:288px;background:#fff;border:1px solid #cfd6d1;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.22);padding:12px;font-size:14px;color:#1c2a22}
.cal-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.cal-h strong{text-transform:capitalize}
.cal-n{width:40px;height:40px;border:0;background:#f1f4f2;border-radius:8px;font-size:22px;cursor:pointer;color:inherit}
.cal-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}
.cal-g em{font-style:normal;font-size:12px;color:#6b7a71;padding:4px 0;text-transform:uppercase}
.cal-d{height:36px;border:0;background:transparent;border-radius:8px;cursor:pointer;font-size:14px;color:inherit}
.cal-d:hover:not([disabled]){background:#e8efe9}.cal-d.hoy{box-shadow:inset 0 0 0 1px #1f5a3a}
.cal-d.sel{background:#1f5a3a;color:#fff}.cal-d[disabled]{opacity:.3;cursor:not-allowed}
.cal-d:focus-visible,.cal-n:focus-visible,.cal-t:focus-visible{outline:2px solid #1f5a3a;outline-offset:1px}
.cal-f{display:flex;justify-content:space-between;margin-top:8px}
.cal-t{min-height:40px;padding:0 12px;border:0;background:transparent;color:#1f5a3a;font-weight:600;cursor:pointer;border-radius:8px}
.cal-t:hover{background:#f1f4f2}
.cam-alt{margin-top:8px}

/* Títulos con la misma letra que el resto del texto */
.page-h h1,.ext-wrap h1,.modal h2,.printdoc h1,.module .ttl,.verdict .vtitle,.login h1{font-weight:600}
/* Logotipo en documentos impresos */
.printdoc .logo-doc{display:block;width:110px;height:auto;margin:0 auto 8px}
/* En modo oscuro el logotipo conserva fondo claro para que se lea */
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .brand .logo,:root:not([data-theme="light"]) .login .logo,:root:not([data-theme="light"]) .logo-form{background:#fff;border-radius:10px;padding:8px}}
:root[data-theme="dark"] .brand .logo,:root[data-theme="dark"] .login .logo,:root[data-theme="dark"] .logo-form{background:#fff;border-radius:10px;padding:8px}
.cal *{box-sizing:border-box}.cal button{padding:0;min-width:0}.cal .cal-t{padding:6px 10px}.cal .cal-g{grid-template-columns:repeat(7,minmax(0,1fr))}`; document.head.appendChild(s); })();
(() => {
  const D = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const aIso = r => {
    r = String(r || '').trim(); let y, m, d, x;
    if ((x = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(r))) { d = +x[1]; m = +x[2]; y = +x[3]; }
    else if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else return '';
    const t = new Date(y, m - 1, d); if (t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d) return '';
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };
  const aVista = iso => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return x ? `${x[3]}/${x[2]}/${x[1]}` : iso; };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
  const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let cal = null;
  const cerrarCal = () => { if (cal) { cal.el.remove(); document.removeEventListener('mousedown', cal.fuera, true); document.removeEventListener('keydown', cal.tecla, true); window.removeEventListener('resize', cerrarCal); const b = cal.btn; cal = null; if (b) b.focus(); } };
  const abrirCal = (el, btn) => {
    if (cal && cal.input === el) { cerrarCal(); return; } cerrarCal();
    const sel = aIso(D.get.call(el)); const hoy = new Date(); const hoyIso = iso(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const min = el.getAttribute('min') || '', max = el.getAttribute('max') || '';
    const base = sel ? new Date(+sel.slice(0, 4), +sel.slice(5, 7) - 1, 1) : new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    let y = base.getFullYear(), m = base.getMonth();
    const box = document.createElement('div'); box.className = 'cal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Calendario');
    const pintar = () => {
      const primero = (new Date(y, m, 1).getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate(); let h = '';
      for (let i = 0; i < primero; i++) h += '<span></span>';
      for (let d = 1; d <= dias; d++) { const f = iso(y, m, d), off = (min && f < min) || (max && f > max); h += `<button type="button" class="cal-d${f === sel ? ' sel' : ''}${f === hoyIso ? ' hoy' : ''}" data-f="${f}"${off ? ' disabled' : ''}>${d}</button>`; }
      box.innerHTML = `<div class="cal-h"><button type="button" class="cal-n" data-n="-1" aria-label="Mes anterior">‹</button><strong>${MESES[m]} ${y}</strong><button type="button" class="cal-n" data-n="1" aria-label="Mes siguiente">›</button></div><div class="cal-g">${DIAS.map(x => `<em>${x}</em>`).join('')}${h}</div><div class="cal-f"><button type="button" class="cal-t" data-hoy="1">Hoy</button><button type="button" class="cal-t" data-x="1">Cerrar</button></div>`;
    };
    pintar(); document.body.appendChild(box);
    const r = el.getBoundingClientRect(); const w = 288; let x = Math.min(Math.max(8, r.left), window.innerWidth - w - 8); let yy = r.bottom + 4;
    if (yy + 330 > window.innerHeight && r.top > 340) yy = r.top - 334; box.style.left = x + 'px'; box.style.top = Math.max(8, yy) + 'px';
    const poner = f => { D.set.call(el, aVista(f)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); cerrarCal(); };
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) { m += +b.dataset.n; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } pintar(); const n = box.querySelector(`[data-n="${b.dataset.n}"]`); if (n) n.focus(); }
      else if (b.dataset.f) poner(b.dataset.f);
      else if (b.dataset.hoy) { if ((min && hoyIso < min) || (max && hoyIso > max)) return; poner(hoyIso); }
      else if (b.dataset.x) cerrarCal();
    });
    cal = { el: box, input: el, btn, fuera: e => { if (!box.contains(e.target) && e.target !== btn && !btn.contains(e.target)) cerrarCal(); }, tecla: e => { if (e.key === 'Escape') { e.stopPropagation(); cerrarCal(); } } };
    document.addEventListener('mousedown', cal.fuera, true); document.addEventListener('keydown', cal.tecla, true); window.addEventListener('resize', cerrarCal);
    const f0 = box.querySelector('.cal-d.sel') || box.querySelector('.cal-d.hoy:not([disabled])') || box.querySelector('.cal-d:not([disabled])'); if (f0) f0.focus();
  };
  const preparar = el => {
    if (el.dataset.fechaOk) return; el.dataset.fechaOk = '1'; const v = D.get.call(el); if (/^\d{4}-\d{2}-\d{2}$/.test(v)) D.set.call(el, aVista(v));
    if (!el.parentNode || el.closest('.fecha-w')) return;
    const w = document.createElement('span'); w.className = 'fecha-w'; el.parentNode.insertBefore(w, el); w.appendChild(el);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fecha-b'; b.setAttribute('aria-label', 'Abrir calendario');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
    w.appendChild(b); b.onclick = () => { if (!el.disabled) abrirCal(el, b); };
    el.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); b.click(); } });
  };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches && n.matches('input[data-fecha]')) preparar(n); if (n.querySelectorAll) n.querySelectorAll('input[data-fecha]').forEach(preparar); })))
    .observe(document.documentElement, { childList: true, subtree: true });
  document.querySelectorAll('input[data-fecha]').forEach(preparar);
})();
