/**
 * Carga Leaflet y, si no hay cobertura, lo vuelve a intentar al recuperarla (o cada pocos segundos). Antes, abrir una
 * salida en un sitio sin señal dejaba el hueco del mapa vacío hasta recargar la pantalla.
 */
export async function cargarLeaflet(sigue: () => boolean): Promise<typeof import("leaflet") | null> {
  for (let intento = 1; sigue(); intento++) {
    try {
      return await import("leaflet");
    } catch {
      await new Promise<void>((listo) => {
        const seguir = () => {
          clearTimeout(reloj);
          window.removeEventListener("online", seguir);
          listo();
        };
        const reloj = setTimeout(seguir, Math.min(30_000, 3_000 * intento));
        window.addEventListener("online", seguir);
      });
    }
  }
  return null;
}
