// El lobo de Jauría: cabeza geométrica en facetas, dibujada en un cuadro de 1080 (la misma de las redes y del icono
// de la app, `public/icono.svg` y `docs/redes/`). Solo se dibuja la mitad izquierda; la derecha es su espejo con
// menos luz. Si se cambia, regenerar también el icono y las imágenes de redes para que sigan siendo el mismo.

type Punto = readonly [number, number];
type Cara = { puntos: readonly Punto[]; izquierda: string; derecha: string };

const cara = (puntos: Punto[], izquierda: string, derecha: string): Cara => ({ puntos, izquierda, derecha });

export const CARAS_DEL_LOBO: readonly Cara[] = [
  cara([[290, 190], [455, 395], [345, 460]], "#f97316", "#ea580c"), // oreja
  cara([[318, 252], [430, 400], [364, 440]], "#431407", "#2a0e05"), // dentro de la oreja
  cara([[455, 395], [540, 368], [540, 520], [450, 500]], "#fb923c", "#f97316"), // frente
  cara([[345, 460], [455, 395], [450, 500], [400, 540]], "#ea580c", "#c2410c"), // ceja
  cara([[345, 460], [400, 540], [298, 602]], "#c2410c", "#9a3412"), // mejilla alta
  cara([[400, 540], [450, 500], [540, 520], [500, 602]], "#f97316", "#ea580c"), // ojo
  cara([[298, 602], [400, 540], [500, 602], [430, 682]], "#ea580c", "#c2410c"), // mejilla
  cara([[298, 602], [430, 682], [388, 738]], "#9a3412", "#7c2d12"), // mejilla baja
  cara([[500, 602], [540, 520], [540, 692]], "#fdba74", "#fb923c"), // hocico arriba
  cara([[430, 682], [500, 602], [540, 692], [490, 762]], "#fb923c", "#f97316"), // hocico
  cara([[388, 738], [430, 682], [490, 762], [540, 882]], "#c2410c", "#9a3412"), // mandíbula
  cara([[490, 762], [540, 742], [540, 882]], "#7c2d12", "#5c200c"), // barbilla
  cara([[540, 692], [490, 762], [540, 742]], "#ea580c", "#c2410c"), // bajo la nariz
  cara([[298, 602], [388, 738], [236, 700]], "#7c2d12", "#5c200c"), // pelo de la mejilla
  cara([[236, 700], [388, 738], [300, 770]], "#5c200c", "#431407"), // pelo bajo
];

export const OJO_DEL_LOBO: readonly Punto[] = [[418, 546], [494, 562], [468, 582]];
export const NARIZ_DEL_LOBO = "502,690 578,690 540,738";

export const puntosSvg = (p: readonly Punto[]) => p.map(([x, y]) => `${x},${y}`).join(" ");
export const espejo = (p: readonly Punto[]): Punto[] => p.map(([x, y]) => [1080 - x, y] as const);

/** Encaja el lobo (cuadro de 1080) en el icono (cuadro de 512), centrado y grande. */
export const LOBO_EN_ICONO = "translate(256 262) scale(0.6) translate(-540 -536)";

/**
 * El icono de Jauría como texto SVG (cuadro de 512, fondo oscuro con resplandor naranja y el lobo dentro). Sirve
 * donde no hay React: la vista previa al compartir enlaces (`data:` en un `<img>`) y `public/icono.svg`.
 */
export function iconoSvg({ redondeo = 112 } = {}) {
  let caras = "";
  for (const c of CARAS_DEL_LOBO) {
    caras += `<polygon points="${puntosSvg(c.puntos)}" fill="${c.izquierda}" stroke="${c.izquierda}" stroke-width="2"/>`;
    caras += `<polygon points="${puntosSvg(espejo(c.puntos))}" fill="${c.derecha}" stroke="${c.derecha}" stroke-width="2"/>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
    `<defs><radialGradient id="r" cx="50%" cy="46%" r="60%"><stop offset="0" stop-color="#f97316" stop-opacity="0.5"/>` +
    `<stop offset="0.5" stop-color="#9a3412" stop-opacity="0.2"/><stop offset="1" stop-color="#0c0a09" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="512" height="512" rx="${redondeo}" fill="#0c0a09"/><rect width="512" height="512" rx="${redondeo}" fill="url(#r)"/>` +
    `<g transform="${LOBO_EN_ICONO}" stroke-linejoin="round">${caras}` +
    `<g fill="#fff7d6"><polygon points="${puntosSvg(OJO_DEL_LOBO)}"/><polygon points="${puntosSvg(espejo(OJO_DEL_LOBO))}"/></g>` +
    `<polygon points="${NARIZ_DEL_LOBO}" fill="#0c0a09"/></g></svg>`
  );
}
