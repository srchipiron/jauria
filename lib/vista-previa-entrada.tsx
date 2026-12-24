import type { Metadata } from "next";
import { fechaLarga, hora } from "@/lib/formato";
import { palabras, type TipoClub } from "@/lib/tipos";
import { clienteAnonimo, tarjetaVistaPrevia } from "@/lib/vista-previa";

// Lo que enseña WhatsApp (o Telegram…) al pegar un enlace de entrada o una invitación: el nombre del club o grupo y la
// próxima salida. Salía «Únete» y la publicidad de Jauría, que parece un enlace de los que no se tocan (23/12/2026).
// Solo lo que ya ve quien abre el enlace; nunca el nombre ni el correo de la persona invitada.

type Puerta = { club_nombre: string; club_color: string; valida: boolean; tipo: TipoClub | null | undefined };
type Espera = { salida: string | null; salida_fecha: string | null } | null;

const cuando = (fecha: string) => `${fechaLarga(fecha).toLowerCase()}, ${hora(fecha)}`;

export function metadatosDeEntrada(puerta: Puerta | null, espera: Espera, verbo: "Únete a" | "Te invitan a"): Metadata {
  // Que los buscadores no guarden estos enlaces.
  const robots = { index: false, follow: false };
  if (!puerta?.valida) return { title: "Este enlace ya no sirve", description: "Pide el nuevo a quien te lo pasó.", robots };
  const title = `${verbo} ${puerta.club_nombre}`;
  const description =
    espera?.salida && espera.salida_fecha
      ? `Próxima salida: ${espera.salida}, ${cuando(espera.salida_fecha)}. Ábrelo, entra y apúntate. Sin instalar nada.`
      : `Aquí organiza el ${palabras(puerta.tipo).club} sus salidas en moto: quién viene, dónde quedáis y la ruta. Sin instalar nada.`;
  return { title, description, robots, openGraph: { title, description, siteName: "Jauría", locale: "es_ES", type: "website" } };
}

/** La imagen de esa vista previa. `ver`: la función que dice de qué club es el enlace. */
export async function imagenDeEntrada(ver: "enlace_entrada_ver" | "invitacion_ver", slug: string, token: string) {
  const supabase = clienteAnonimo();
  const [{ data: puertas }, { data: esperas }] = await Promise.all([supabase.rpc(ver, { p_token: token }), supabase.rpc("que_te_espera", { p_token: token })]);
  const puerta = ((puertas ?? []) as { club_slug: string; club_nombre: string; club_color: string; valida: boolean }[]).find((p) => p.club_slug === slug && p.valida);
  if (!puerta) return tarjetaVistaPrevia({ arriba: "Jauría", titulo: "La app para rodar en grupo", lineas: [], sello: "Jauría" });
  const espera = ((esperas ?? []) as { salida: string | null; salida_fecha: string | null }[])[0];
  const fecha = espera?.salida_fecha ? cuando(espera.salida_fecha) : null;
  return tarjetaVistaPrevia({
    color: puerta.club_color,
    arriba: fecha ? "Próxima salida" : "Salidas en moto",
    titulo: puerta.club_nombre,
    lineas: fecha ? [espera!.salida!, `${fecha.charAt(0).toUpperCase()}${fecha.slice(1)} h`] : ["Quién viene, dónde quedáis y la ruta"],
    sello: "Ábrelo y entra",
  });
}
