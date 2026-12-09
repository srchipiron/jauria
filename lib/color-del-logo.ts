// El color del club, sacado de su logo: al subirlo, la app mira qué color manda y lo deja elegido (se puede cambiar).
// Se hace en el móvil, con la imagen ya cargada: no sale nada a ningún sitio.

import { COLORES_DE_CLUB } from "@/lib/tipos";

/** Rojo, verde y azul (0-255) a tono (0-360), saturación y luz (0-1). */
function aHsl(r: number, g: number, b: number): [number, number, number] {
  const R = r / 255,
    G = g / 255,
    B = b / 255;
  const max = Math.max(R, G, B),
    min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? ((G - B) / d + (G < B ? 6 : 0)) * 60 : max === G ? ((B - R) / d + 2) * 60 : ((R - G) / d + 4) * 60;
  return [h, s, l];
}

function aHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

/** Luminancia relativa (WCAG) de un color #rrggbb. */
function luminancia(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

function distancia(a: string, b: string): number {
  const n = (x: string, i: number) => parseInt(x.slice(1 + i * 2, 3 + i * 2), 16);
  return Math.hypot(n(a, 0) - n(b, 0), n(a, 1) - n(b, 1), n(a, 2) - n(b, 2));
}

/**
 * El color que manda en unos píxeles (RGBA seguidos, como los da un canvas). Se quedan fuera lo transparente, el blanco,
 * el negro y los grises: casi todos los escudos llevan fondo y letras así, y no dicen de qué color es el club. Los
 * colores se agrupan por tono (24 grupos de 15°) y gana el grupo que más ocupa. Si casi no hay color (un logo en blanco
 * y negro), devuelve null y se deja el que había.
 *
 * El resultado se aviva y se lleva a una luz media: el color del club va en botones y textos sobre fondo claro y oscuro,
 * y un azul marino o un amarillo pálido tal cual no se leerían. Si queda cerca de uno de los colores de siempre, se
 * devuelve ese.
 */
export function colorQueManda(pixeles: Uint8ClampedArray | number[]): string | null {
  const grupos = Array.from({ length: 24 }, () => ({ peso: 0, r: 0, g: 0, b: 0, n: 0 }));
  let opacos = 0;
  let deColor = 0;
  for (let i = 0; i + 3 < pixeles.length; i += 4) {
    const [r, g, b, a] = [pixeles[i]!, pixeles[i + 1]!, pixeles[i + 2]!, pixeles[i + 3]!];
    if (a < 128) continue;
    opacos++;
    const [h, s, l] = aHsl(r, g, b);
    if (s < 0.25 || l < 0.12 || l > 0.92) continue;
    deColor++;
    const grupo = grupos[Math.floor(h / 15) % 24]!;
    // Lo más vivo pesa algo más: en un escudo, el color «de verdad» suele ser el más saturado.
    grupo.peso += 0.5 + s;
    grupo.r += r;
    grupo.g += g;
    grupo.b += b;
    grupo.n++;
  }
  if (!opacos || deColor / opacos < 0.03) return null;
  const ganador = grupos.reduce((a, b) => (b.peso > a.peso ? b : a));
  const [h, s, l] = aHsl(ganador.r / ganador.n, ganador.g / ganador.n, ganador.b / ganador.n);
  // En el tema oscuro el color va como letra sobre casi negro: se aclara hasta que se lea (4,5:1). En el claro ya lo
  // oscurecen solas `text-primary` y `.tinta`.
  let luz = Math.min(0.62, Math.max(0.45, l));
  while (luz < 0.8 && luminancia(aHex(h, Math.max(s, 0.6), luz)) < 0.2) luz += 0.01;
  const color = aHex(h, Math.max(s, 0.6), luz);
  const parecido = COLORES_DE_CLUB.find((c) => distancia(c.valor, color) < 48);
  return parecido ? parecido.valor : color;
}

/** El color que manda en el logo (un fichero de imagen), o null si no se puede saber. */
export async function colorDelLogo(fichero: Blob): Promise<string | null> {
  try {
    const imagen = await createImageBitmap(fichero);
    const lado = 64;
    const lienzo = document.createElement("canvas");
    lienzo.width = lado;
    lienzo.height = lado;
    const contexto = lienzo.getContext("2d", { willReadFrequently: true });
    if (!contexto) return null;
    contexto.drawImage(imagen, 0, 0, lado, lado);
    imagen.close();
    return colorQueManda(contexto.getImageData(0, 0, lado, lado).data);
  } catch {
    return null;
  }
}
