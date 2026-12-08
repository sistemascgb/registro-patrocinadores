'use strict';
/* v31 · Administrador con acceso a todos los módulos · Logística de patrocinios crea eventos y torneos. */
(() => {
  /* Administrador: todos los módulos y sus acciones («inicio» se queda primero: es la pantalla de entrada). */
  VISTAS.admin = ['inicio', 'eventos', 'datos', 'proveedores', 'patrocinios', 'staff', 'rh', 'pagos', 'caseta', 'historial', 'usuarios', 'correo', 'enlaces'];
  PERM.admin = Array.from(new Set(Object.values(PERM).flat()));

  /* Logística de patrocinios: catálogo de eventos (alta, edición y carga masiva). */
  if (!VISTAS.logistica.includes('eventos')) VISTAS.logistica.splice(1, 0, 'eventos');
  if (!PERM.logistica.includes('eventos.editar')) PERM.logistica.push('eventos.editar');

  /* Con cuentas reales no existe el selector «Actuando como»: se ajustan los avisos que lo mencionaban. */
  const renderBase = render;
  render = function () {
    renderBase.apply(this, arguments);
    if (!ABStore.esSupabase()) return;
    document.querySelectorAll('#app .page-h p, #app .modal dd').forEach(el => {
      if (!el.textContent.includes('Actuando como"')) return;
      el.innerHTML = el.innerHTML
        .replace(/ \(elija un responsable en (?:"|&quot;)Actuando como(?:"|&quot;) para programar a su nombre\)/, '')
        .replace(/Sin puerta: elija un oficial en (?:"|&quot;)Actuando como(?:"|&quot;)/, 'Sin puerta asignada a su usuario');
    });
  };

  if (typeof db !== 'undefined' && db && document.querySelector('.shell')) render();
})();
