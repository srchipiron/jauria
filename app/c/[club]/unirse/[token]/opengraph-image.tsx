import { TAMANO_VISTA_PREVIA } from "@/lib/vista-previa";
import { imagenDeEntrada } from "@/lib/vista-previa-entrada";

// La imagen que sale en WhatsApp al pegar este enlace.
export const size = TAMANO_VISTA_PREVIA;
export const contentType = "image/png";
export const alt = "Entra en este club o grupo de Jauría";

export default async function Imagen({ params }: { params: Promise<{ club: string; token: string }> }) {
  const { club, token } = await params;
  return imagenDeEntrada("invitacion_ver", club, token);
}
