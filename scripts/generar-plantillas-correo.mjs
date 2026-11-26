// Genera las plantillas de los correos de la cuenta (las que manda Supabase: recuperar la contraseña, cambiar el email,
// confirmar el email y el código) con el mismo diseño que los correos de la app (lib/correo/diseno.ts).
// Uso: npm run correos. Después, para la nube: npx supabase config push --project-ref <ref>.
// Lo que va entre llaves dobles ({{ .SiteURL }}, {{ .Email }}…) lo rellena Supabase al mandarlo.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { correoHtml } from "../lib/correo/diseno.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = "{{ .SiteURL }}";
const comun = { sitio: S, sinEscapar: true };

const PLANTILLAS = {
  "recuperar.html": {
    ...comun,
    previo: "Toca el botón para poner una contraseña nueva en Jauría. El enlace caduca en una hora.",
    etiqueta: "Tu cuenta",
    titulo: "¿Se te ha olvidado la contraseña?",
    parrafos: ["No pasa nada, nos pasa a todos. Toca el botón y pon una nueva para la cuenta **{{ .Email }}**."],
    boton: { texto: "Poner una contraseña nueva", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery&siguiente=/nueva-contrasena` },
    nota: "El enlace vale **una hora** y una sola vez. Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual.",
    motivo: "Te escribimos porque alguien pidió cambiar la contraseña de esta cuenta de Jauría.",
  },
  "cambio-email.html": {
    ...comun,
    previo: "Confirma tu nuevo email para entrar en Jauría.",
    etiqueta: "Tu cuenta",
    titulo: "Confirma tu nuevo email",
    parrafos: ["Has pedido entrar en Jauría con **{{ .NewEmail }}**. Toca el botón para confirmarlo y listo."],
    boton: { texto: "Confirmar el email", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=email_change&siguiente=/` },
    nota: "Si no lo has pedido tú, no toques nada: tu cuenta sigue con el email de siempre.",
    motivo: "Te escribimos porque alguien pidió cambiar el email de esta cuenta de Jauría.",
  },
  "confirmar.html": {
    ...comun,
    previo: "Un toque y entras en tu club o grupo de Jauría.",
    etiqueta: "Bienvenida",
    titulo: "Ya casi estás dentro",
    parrafos: ["Confirma que **{{ .Email }}** es tu email y entra en tu club o grupo: salidas, rutas, la radio y La Manada te esperan."],
    boton: { texto: "Confirmar y entrar", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=email&siguiente=/` },
    nota: "Si no te has apuntado a Jauría, olvida este correo.",
    motivo: "Te escribimos porque alguien creó una cuenta de Jauría con este email.",
  },
  "codigo.html": {
    ...comun,
    previo: "Tu código para confirmar que eres tú: {{ .Token }}",
    etiqueta: "Tu cuenta",
    titulo: "Tu código",
    parrafos: ["Escribe este código en la app para confirmar que eres tú:"],
    codigo: "{{ .Token }}",
    enlace: { texto: "Abrir Jauría", url: S },
    nota: "Si no lo has pedido tú, no se lo des a nadie y no hagas nada.",
    motivo: "Te escribimos porque alguien pidió un código para esta cuenta de Jauría.",
  },
};

for (const [fichero, correo] of Object.entries(PLANTILLAS)) {
  const html = correoHtml(correo).replace(
    "<body",
    `<!-- Plantilla de Supabase Auth generada por scripts/generar-plantillas-correo.mjs: no tocar a mano. -->\n  <body`,
  );
  await writeFile(path.join(raiz, "supabase", "templates", fichero), html);
  console.log("escrita", fichero);
}
