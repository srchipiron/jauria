"use client";

import { useEffect, useState } from "react";
import { anotar, esRedireccionDeNext, limpiarTexto, vaciarCola } from "@/lib/medir";

const CLAVE = "jauria:recargada";
/** Si ya se recargó sola hace menos de esto, no se insiste: que decida la persona. */
const NO_REPETIR_EN = 5 * 60_000;
const MIRAR_CADA = 4_000;

/** La página, o un trozo de la app, no ha llegado entera (se va la cobertura a medias): basta con volver a pedirla. */
const PAGINA_A_MEDIAS = /connection closed|loading (css )?chunk/i;
/** No hubo respuesta a algo que se había tocado: puede no haberse hecho, así que no se recarga por su cuenta. */
const SIN_RESPUESTA = /failed to fetch|load failed|networkerror|network error/i;

/** ¿Se llega a Jauría? `navigator.onLine` dice que sí con antena y sin datos. */
async function hayConexion() {
  try {
    return (await fetch("/icono.svg", { cache: "no-store", signal: AbortSignal.timeout(MIRAR_CADA) })).ok;
  } catch {
    return false;
  }
}

/**
 * Para las dos pantallas de error: qué decir y qué hace «Reintentar». Una página que llega a medias no es un fallo de
 * Jauría: se vuelve a pedir sola, una vez, en cuanto se llega al servidor. «Reintentar» también la pide de nuevo: el
 * `reset` de Next repinta con lo mismo que llegó roto. Y se apunta en las métricas, que no se enteraban (26/12/2026).
 */
export function useFalloDePantalla(error: Error & { digest?: string }) {
  const [volviendo, setVolviendo] = useState(false);
  const aMedias = error.name === "ChunkLoadError" || PAGINA_A_MEDIAS.test(error.message);

  useEffect(() => {
    if (esRedireccionDeNext(error.message)) return;
    // Un instante después: si falla al abrir la app, el medidor aún no sabe la versión.
    const t = setTimeout(() => {
      anotar({ tipo: "error", nombre: "pantalla", detalle: limpiarTexto(`${error.message || "sin mensaje"}${error.digest ? ` · ${error.digest}` : ""}`) });
      vaciarCola();
    }, 0);
    return () => clearTimeout(t);
  }, [error]);

  useEffect(() => {
    if (!aMedias) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(CLAVE) ?? 0) < NO_REPETIR_EN) return;
      // Se prueba a guardar ya: sin dónde apuntarlo no se recarga sola, que podría no parar.
      sessionStorage.setItem(CLAVE, "0");
    } catch {
      return;
    }
    setVolviendo(true);
    let sigue = true;
    let otra: ReturnType<typeof setTimeout> | undefined;
    const probar = async () => {
      const llega = await hayConexion();
      if (!sigue) return;
      if (!llega) {
        otra = setTimeout(probar, MIRAR_CADA);
        return;
      }
      sessionStorage.setItem(CLAVE, String(Date.now()));
      window.location.reload();
    };
    void probar();
    return () => {
      sigue = false;
      clearTimeout(otra);
    };
  }, [aMedias]);

  const reintentar = () => window.location.reload();
  if (aMedias) {
    return {
      titulo: "Se ha cortado la conexión",
      texto: volviendo ? "La página ha llegado a medias. La vuelvo a pedir en cuanto haya cobertura…" : "La página ha llegado a medias. Prueba otra vez cuando tengas cobertura.",
      reintentar,
    };
  }
  if (SIN_RESPUESTA.test(error.message)) {
    return { titulo: "Sin respuesta", texto: "Parece que no hay cobertura. Lo último que has tocado puede no haberse hecho: prueba otra vez y compruébalo.", reintentar };
  }
  return { titulo: null, texto: null, reintentar };
}
