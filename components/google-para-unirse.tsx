import { BotonGoogle } from "@/components/boton-google";
import type { DestinoGoogle } from "@/lib/acciones";
import { clienteDeGoogle, googleActivado } from "@/lib/google";

// En una invitación o en el enlace abierto de un club: «Continuar con Google» encima del formulario de «Crea tu
// cuenta». Un toque y dentro: si ya tiene cuenta con ese correo entra con ella, y si no, se le crea con su nombre y su
// correo de Google. Sin Google encendido en Supabase, no sale nada.
export async function GoogleParaUnirse({ destino }: { destino: Exclude<DestinoGoogle, { a: "entrar" }> }) {
  const cliente = (await googleActivado()) ? await clienteDeGoogle() : null;
  if (!cliente) return null;
  return (
    <>
      <BotonGoogle cliente={cliente} destino={destino} ayuda="Sin contraseña nueva: tu nombre y tu correo los pone Google. Si ya tienes cuenta con ese correo, entras con ella." />
      <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-tono/10" />o con tu email<span className="h-px flex-1 bg-tono/10" />
      </div>
    </>
  );
}
