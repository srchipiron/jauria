/**
 * Una vibración corta al tocar algo que cuenta (apuntarse, «Estoy aquí», mandar un mensaje): la respuesta que hace que
 * una app se sienta de verdad (nueva cara, 5/12/2026). Solo en los móviles que lo permiten (Android; el iPhone no deja
 * a las webs), y nunca si la persona ha pedido menos movimiento en su móvil.
 */
export function vibrar(como: "toque" | "hecho" | "error" = "toque") {
  try {
    if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate(como === "hecho" ? [12, 40, 18] : como === "error" ? [30, 60, 30] : 10);
  } catch {
    // Sin vibración no pasa nada.
  }
}
