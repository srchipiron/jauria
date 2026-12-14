// Mira en una captura del emulador si las barras de Android (la de estado, arriba, y la de navegación, abajo) tienen
// el color de la página. Lo usa probar.sh con una captura en claro y otra en oscuro.
// Uso: node barras.mjs <captura.png> <#RRGGBB>
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const [archivo, esperado] = process.argv.slice(2);
const buf = readFileSync(archivo);
let pos = 8;
let ancho = 0, alto = 0, tipo = 0;
const datos = [];
while (pos < buf.length) {
  const largo = buf.readUInt32BE(pos);
  const nombre = buf.toString("ascii", pos + 4, pos + 8);
  const trozo = buf.subarray(pos + 8, pos + 8 + largo);
  if (nombre === "IHDR") {
    ancho = trozo.readUInt32BE(0);
    alto = trozo.readUInt32BE(4);
    tipo = trozo[9];
    if (trozo[8] !== 8) throw new Error("Captura con profundidad de color inesperada");
  } else if (nombre === "IDAT") datos.push(trozo);
  else if (nombre === "IEND") break;
  pos += 12 + largo;
}
const bpp = tipo === 6 ? 4 : tipo === 2 ? 3 : 0;
if (!bpp) throw new Error(`Captura PNG de tipo ${tipo}, no se sabe leer`);
const crudo = inflateSync(Buffer.concat(datos));
const fila = ancho * bpp;
const px = Buffer.alloc(fila * alto);
for (let y = 0; y < alto; y++) {
  const f = crudo[y * (fila + 1)];
  for (let x = 0; x < fila; x++) {
    const v = crudo[y * (fila + 1) + 1 + x];
    const a = x >= bpp ? px[y * fila + x - bpp] : 0;
    const b = y > 0 ? px[(y - 1) * fila + x] : 0;
    const c = x >= bpp && y > 0 ? px[(y - 1) * fila + x - bpp] : 0;
    let r;
    if (f === 0) r = v;
    else if (f === 1) r = v + a;
    else if (f === 2) r = v + b;
    else if (f === 3) r = v + ((a + b) >> 1);
    else {
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
    }
    px[y * fila + x] = r & 255;
  }
}
const color = (x, y) => [0, 1, 2].map((i) => px[y * fila + x * bpp + i]);
const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
const quiero = [1, 3, 5].map((i) => parseInt(esperado.slice(i, i + 2), 16));
const parecido = (c) => c.every((v, i) => Math.abs(v - quiero[i]) <= 10);
// Puntos lejos de la hora, los iconos y la rayita de los gestos.
const arriba = color(Math.round(ancho * 0.4), 4);
const abajo = color(8, alto - 3);
console.log(`${archivo}: arriba ${hex(arriba)}, abajo ${hex(abajo)}, debería ser ${esperado.toUpperCase()}`);
if (!parecido(arriba) || !parecido(abajo)) process.exit(1);
