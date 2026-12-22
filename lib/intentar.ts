import { unstable_rethrow } from "next/navigation";
import type { EstadoAccion } from "@/lib/tipos";

export const SIN_ENVIAR = "No se ha podido enviar. Mira si tienes cobertura y prueba otra vez.";

/**
 * Llama a una acción del servidor sin que un corte de red se lleve la pantalla por delante: dentro de `useActionState` o
 * `useTransition`, una acción que falla cambia todo por «Algo ha fallado» (y se pierde lo escrito, o los botones de
 * llamar al 112). `unstable_rethrow` deja pasar los `redirect()` de Next, que también viajan como un error.
 */
export async function intentar(accion: () => Promise<EstadoAccion>): Promise<EstadoAccion> {
  try {
    return await accion();
  } catch (e) {
    unstable_rethrow(e);
    return { error: SIN_ENVIAR };
  }
}
