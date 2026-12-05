// Los correos de la cuenta, los que manda Supabase (recuperar la contraseña, cambiar el email, confirmar el email y el
// código), con el diseño de diseno.ts. Lo que va entre llaves dobles ({{ .SiteURL }}, {{ .Email }}…) lo rellena Supabase.
// De aquí salen las plantillas (`npm run correos`, que las escribe en supabase/templates) y sus muestras de la galería.
// Sin importaciones con «@/»: lo lee también Node directamente.

import type { Correo } from "./diseno";

const S = "{{ .SiteURL }}";
const comun = { sitio: S, sinEscapar: true };

/** El asunto tiene que ser el mismo que el de supabase/config.toml ([auth.email.template.*]). */
export const PLANTILLAS_CUENTA: { fichero: string; nombre: string; asunto: string; correo: Correo }[] = [
  {
    fichero: "recuperar.html",
    nombre: "Cuenta: recuperar la contraseña",
    asunto: "Pon una contraseña nueva en Jauría",
    correo: {
      ...comun,
      previo: "Toca el botón para poner una contraseña nueva en Jauría. El enlace caduca en una hora.",
      etiqueta: "Tu cuenta",
      titulo: "¿Se te ha olvidado la contraseña?",
      parrafos: ["No pasa nada, nos pasa a todos. Toca el botón y pon una nueva para la cuenta **{{ .Email }}**."],
      boton: { texto: "Poner una contraseña nueva", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery&siguiente=/nueva-contrasena` },
      nota: "El enlace vale **una hora** y una sola vez. Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual.",
      motivo: "Te escribimos porque alguien pidió cambiar la contraseña de esta cuenta de Jauría.",
    },
  },
  {
    fichero: "cambio-email.html",
    nombre: "Cuenta: cambiar el email",
    asunto: "Confirma tu nuevo email en Jauría",
    correo: {
      ...comun,
      previo: "Confirma tu nuevo email para entrar en Jauría.",
      etiqueta: "Tu cuenta",
      titulo: "Confirma tu nuevo email",
      parrafos: ["Has pedido entrar en Jauría con **{{ .NewEmail }}**. Toca el botón para confirmarlo y listo."],
      boton: { texto: "Confirmar el email", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=email_change&siguiente=/` },
      nota: "Si no lo has pedido tú, no toques nada: tu cuenta sigue con el email de siempre.",
      motivo: "Te escribimos porque alguien pidió cambiar el email de esta cuenta de Jauría.",
    },
  },
  {
    fichero: "confirmar.html",
    nombre: "Cuenta: confirmar el email",
    asunto: "Confirma tu email en Jauría",
    correo: {
      ...comun,
      previo: "Un toque y entras en tu club o grupo de Jauría.",
      etiqueta: "Bienvenida",
      titulo: "Ya casi estás dentro",
      parrafos: ["Confirma que **{{ .Email }}** es tu email y entra en tu club o grupo: salidas, rutas, la radio y el ranking te esperan."],
      boton: { texto: "Confirmar y entrar", url: `${S}/auth/confirmar?token_hash={{ .TokenHash }}&type=email&siguiente=/` },
      nota: "Si no te has apuntado a Jauría, olvida este correo.",
      motivo: "Te escribimos porque alguien creó una cuenta de Jauría con este email.",
    },
  },
  {
    fichero: "codigo.html",
    nombre: "Cuenta: código de verificación",
    asunto: "Tu código de Jauría",
    correo: {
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
  },
];
