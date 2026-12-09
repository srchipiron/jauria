// El icono y la pantalla de arranque de la app de Android (movil/android) desde el lobo de la web (lib/lobo.ts y
// public/iconos, que salen de `npm run iconos`). Lo lanza el montaje de la APK (.github/workflows/apk.yml) antes de
// montar, así la app lleva siempre el lobo de ahora. Uso a mano: node scripts/iconos-android.mjs
//
// Icono «adaptable» (Android 8 y después): fondo oscuro a sangre y el lobo encima, dentro de la zona segura. Sin él,
// los móviles que recortan los iconos en círculo (Pixel, Samsung…) metían el cuadro oscuro dentro de un círculo blanco.
// Lleva también la versión de un color para los «iconos temáticos» de Android 13.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { iconoSvg } from "../lib/lobo.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origen = path.join(raiz, "public", "iconos", "icono-512.png");
const res = path.join(raiz, "movil", "android", "app", "src", "main", "res");

// El icono de siempre, para Android 7 y antes.
await sharp(origen).resize(192, 192).png().toFile(path.join(res, "mipmap-xxxhdpi", "ic_launcher.png"));
await sharp(origen).resize(144, 144).png().toFile(path.join(res, "mipmap-xxhdpi", "ic_launcher.png"));
await sharp(origen).png().toFile(path.join(res, "drawable-nodpi", "splash.png"));

// El lobo solo, sin su cuadro, en el mismo sitio que en el icono de 512.
const entero = iconoSvg({ redondeo: 0 });
const soloLobo = entero.replace(/<rect [^>]*\/>/, "");
// De un color: la silueta blanca con los ojos y la nariz huecos (Android la tiñe con el color del tema).
const g = soloLobo.slice(soloLobo.indexOf("<g transform="), soloLobo.lastIndexOf("</svg>"));
const silueta = g.replace(/fill="#[0-9a-fA-F]{6}"/g, 'fill="#fff"').replace(/stroke="#[0-9a-fA-F]{6}"/g, 'stroke="#fff"');
const huecos = g.replace(/fill="#[0-9a-fA-F]{6}"/g, 'fill="#000"').replace(/stroke="#[0-9a-fA-F]{6}"/g, 'stroke="#000"');
// En la máscara: todo lo del lobo blanco, y encima los ojos y la nariz en negro (las caras se tapan con blanco).
const ojosYNariz = huecos.replace(/<polygon points="[^"]*" fill="#000" stroke="#000" stroke-width="2"\/>/g, "");
const unColor =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><mask id="m">` +
  `<rect width="512" height="512" fill="#fff"/>${ojosYNariz}</mask></defs><g mask="url(#m)">${silueta}</g></svg>`;

// Lienzo de 108 dp; el móvil enseña como mucho el círculo de 72 dp del centro y garantiza los 66 dp de dentro.
// El lobo ocupa algo menos de la mitad del ancho (unos 50 dp), centrado: grande, sin que se corten orejas ni barbilla.
const DENSIDADES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const PROPORCION = 0.62; // del icono de 512 (el lobo ocupa ahí el 75 % del ancho)
const BAJO = 19 / 512; // en el icono de 512 el lobo está 19 px por debajo del centro: se sube eso
async function capa(svg, lado) {
  const dentro = Math.round(lado * PROPORCION);
  const dibujo = await sharp(Buffer.from(svg), { density: 300 }).resize(dentro, dentro).png().toBuffer();
  return sharp({ create: { width: lado, height: lado, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: dibujo, left: Math.round((lado - dentro) / 2), top: Math.round((lado - dentro) / 2 - BAJO * dentro) }])
    .png();
}
for (const [nombre, escala] of Object.entries(DENSIDADES)) {
  const carpeta = path.join(res, `mipmap-${nombre}`);
  await mkdir(carpeta, { recursive: true });
  const lado = Math.round(108 * escala);
  await (await capa(soloLobo, lado)).toFile(path.join(carpeta, "ic_launcher_foreground.png"));
  await (await capa(unColor, lado)).toFile(path.join(carpeta, "ic_launcher_monochrome.png"));
}

const xml = `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo genera scripts/iconos-android.mjs: no tocar a mano. -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/fondo_icono" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
await mkdir(path.join(res, "mipmap-anydpi-v26"), { recursive: true });
await writeFile(path.join(res, "mipmap-anydpi-v26", "ic_launcher.xml"), xml);
console.log("Icono y arranque de la app de Android al día (movil/android/app/src/main/res)");
