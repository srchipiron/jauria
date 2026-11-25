import { TAMANO_VISTA_PREVIA, tarjetaVistaPrevia } from "@/lib/vista-previa";

// La imagen que sale al compartir la portada de Jauría por WhatsApp, Facebook o Telegram (y cualquier pantalla que no
// tenga la suya propia: rutas abiertas, mapa de clubes, «Crea tu club»…).
export const size = TAMANO_VISTA_PREVIA;
export const contentType = "image/png";
export const alt = "Jauría, la app para rodar en grupo";

export default function Imagen() {
  return tarjetaVistaPrevia({
    arriba: "La app para rodar en grupo",
    titulo: "Sal del grupo de WhatsApp. Rueda en Jauría.",
    lineas: ["Salidas con «me apunto», mapa y ruta, chat, cuotas y carné", "Para motoclubs y grupos de amigos"],
    sello: "Jauría",
  });
}
