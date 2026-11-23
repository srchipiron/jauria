// Genera los iconos de la app (PNG) a partir de public/icono.svg. Uso: npm run iconos
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public", "iconos");
const svg = await readFile(path.join(raiz, "public", "icono.svg"), "utf8");

// Para iPhone y para el icono «adaptable» de Android: cuadrado entero de color (el sistema recorta las
// esquinas) y el dibujo más pequeño, dentro de la zona segura.
const cuadrado = svg.replace('rx="112"', 'rx="0"');
const naranja = "#f97316";

async function normal(nombre, lado) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(lado, lado).png().toFile(path.join(destino, nombre));
}

async function conMargen(nombre, lado, proporcion) {
  const dentro = Math.round(lado * proporcion);
  const dibujo = await sharp(Buffer.from(cuadrado), { density: 300 }).resize(dentro, dentro).png().toBuffer();
  await sharp({ create: { width: lado, height: lado, channels: 4, background: naranja } })
    .composite([{ input: dibujo, gravity: "centre" }])
    .png()
    .toFile(path.join(destino, nombre));
}

await mkdir(destino, { recursive: true });
await normal("icono-192.png", 192);
await normal("icono-512.png", 512);
await conMargen("icono-adaptable-512.png", 512, 0.74);
await conMargen("apple-touch-icon.png", 180, 0.9);
console.log("Iconos generados en public/iconos");
