import { Portada } from "@/components/portada";
import { METADATOS_DE_LA_PORTADA } from "@/lib/portada";

export const metadata = METADATOS_DE_LA_PORTADA;

// La portada ya hecha: se rehace como mucho cada 5 minutos y se sirve desde el servidor más cercano, sin despertar
// nada. Antes se montaba en cada visita y la primera tardaba de 1,6 a 3 s en empezar a verse (23/12/2026). El
// middleware la enseña en `/` a quien no tiene sesión. Al cambiar algo que sale en ella: `revalidatePath("/portada")`.
export const revalidate = 300;

export default function PortadaGuardada() {
  return <Portada />;
}
