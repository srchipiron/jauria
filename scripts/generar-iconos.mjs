// Genera el icono de la app (public/icono.svg y los PNG de public/iconos) a partir del lobo de lib/lobo.ts.
// Uso: npm run iconos (Node lee el .ts directamente).
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { iconoSencilloSvg, iconoSvg } from "../lib/lobo.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public", "iconos");
const svg = iconoSvg();
await writeFile(path.join(raiz, "public", "icono.svg"), svg + "\n");
// El de la pestaña del navegador (16 a 32 píxeles): el lobo sencillo, que a ese tamaño se lee mejor.
await writeFile(path.join(raiz, "public", "icono-pequeno.svg"), iconoSencilloSvg() + "\n");

// Para iPhone y para el icono «adaptable» de Android: cuadrado entero (el sistema recorta las esquinas) y el
// dibujo más pequeño, dentro de la zona segura.
const cuadrado = iconoSvg({ redondeo: 0 });
const fondo = "#0c0a09";

async function normal(nombre, lado) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(lado, lado).png().toFile(path.join(destino, nombre));
}

async function conMargen(nombre, lado, proporcion) {
  const dentro = Math.round(lado * proporcion);
  const dibujo = await sharp(Buffer.from(cuadrado), { density: 300 }).resize(dentro, dentro).png().toBuffer();
  await sharp({ create: { width: lado, height: lado, channels: 4, background: fondo } })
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
