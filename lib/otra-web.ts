// Freno a las peticiones que cambian algo mandadas desde otra web (CSRF): si el navegador dice que vienen de otro sitio
// (o de uno «null», como un marco encerrado de otra web), no pasan. Sin cabecera `Origin` sí pasan: así llaman la app
// de Android, la base de datos (avisos) y los programas de correo (darse de baja), que no son un navegador. Compartir
// una ruta desde otra app del móvil llega como un envío del propio sistema: se deja pasar (solo enseña la ruta).
const METODOS_QUE_CAMBIAN = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SIN_MIRAR_ORIGEN = /^\/compartir-ruta\/recibir$/;

export function vieneDeOtraWeb(metodo: string, origen: string | null, anfitrion: string, ruta: string) {
  if (!METODOS_QUE_CAMBIAN.has(metodo.toUpperCase()) || origen === null || SIN_MIRAR_ORIGEN.test(ruta)) return false;
  try {
    return new URL(origen).host.toLowerCase() !== anfitrion.toLowerCase();
  } catch {
    // «null» o algo que no es una dirección: de fuera.
    return true;
  }
}
