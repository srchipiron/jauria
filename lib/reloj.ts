// La hora del servidor, para contar minutos «sin señal» y «lejos» en el directo. Con el reloj del móvil adelantado unos
// minutos, todo el grupo salía como rezagado; con el reloj atrasado, no saltaba el aviso nunca.
let desfase = 0;

/** Con cada respuesta del sitio se ajusta la diferencia entre el reloj del móvil y el del servidor. */
export function ponerEnHora(respuesta: Response) {
  const suya = Date.parse(respuesta.headers.get("date") ?? "");
  if (Number.isFinite(suya)) desfase = suya - Date.now();
}

/** Ahora mismo, según el servidor (o el móvil, si aún no se sabe). */
export const ahoraDelServidor = () => Date.now() + desfase;
