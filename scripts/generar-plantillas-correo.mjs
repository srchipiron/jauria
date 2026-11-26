// Genera las plantillas de los correos de la cuenta (las que manda Supabase: recuperar la contraseña, cambiar el email,
// confirmar el email y el código) con el mismo diseño que los correos de la app. Los textos están en lib/correo/cuenta.ts.
// Uso: npm run correos. Después, para la nube: npx supabase config push --project-ref <ref>.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLANTILLAS_CUENTA } from "../lib/correo/cuenta.ts";
import { correoHtml } from "../lib/correo/diseno.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

for (const { fichero, correo } of PLANTILLAS_CUENTA) {
  const html = correoHtml(correo).replace(
    "<body",
    `<!-- Plantilla de Supabase Auth generada por scripts/generar-plantillas-correo.mjs: no tocar a mano. -->\n  <body`,
  );
  await writeFile(path.join(raiz, "supabase", "templates", fichero), html);
  console.log("escrita", fichero);
}
