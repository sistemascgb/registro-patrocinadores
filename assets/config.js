/* Configuración de la plataforma publicada (GitHub Pages + Supabase). La llave es PÚBLICA: solo funciona con sesión iniciada. */
const AB_CONFIG = {
  modo: 'supabase',
  supabase: { url: 'https://bomtjgryqgglxnjxrxdt.supabase.co', key: 'sb_publishable_JbdqHS8aLw8AHGpSUYlSSw_wct5q2Wr', dominio: 'acceso.cgb.mx' },
  formularios: { base: 'https://sistemascgb.github.io/registro-patrocinadores' },
  datos: { repo: '', rama: '', ruta: '' },
  aviso: { url: 'https://www.bellavista.club/avisodeprivacidad', texto: '' },
  ine: { activa: true, clubConfirmaAmbasCaras: true }
};
