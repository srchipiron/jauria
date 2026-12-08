// El icono y la pantalla de arranque de la app de Android (movil/android) desde los de la web (public/iconos, que salen
// de `npm run iconos`). Lo lanza el montaje de la APK (.github/workflows/apk.yml) antes de montar, así la app lleva
// siempre el lobo de ahora. Uso a mano: node scripts/iconos-android.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origen = path.join(raiz, "public", "iconos", "icono-512.png");
const res = path.join(raiz, "movil", "android", "app", "src", "main", "res");

await sharp(origen).resize(192, 192).png().toFile(path.join(res, "mipmap-xxxhdpi", "ic_launcher.png"));
await sharp(origen).resize(144, 144).png().toFile(path.join(res, "mipmap-xxhdpi", "ic_launcher.png"));
await sharp(origen).png().toFile(path.join(res, "drawable-nodpi", "splash.png"));
console.log("Icono y arranque de la app de Android al día (movil/android/app/src/main/res)");
