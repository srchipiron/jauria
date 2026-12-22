/**
 * Volver a pedir los datos de la pantalla solo si hay red. Sin ella, `router.refresh()` no falla: Next recarga la página
 * entera, sale «Sin conexión» y se pierden el mapa, el directo y la radio en mitad de la ruta.
 */
export async function refrescarConRed(router: { refresh: () => void }) {
  if (document.visibilityState !== "visible") return;
  try {
    const r = await fetch("/icono.svg", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!r.ok) return;
  } catch {
    return;
  }
  router.refresh();
}
