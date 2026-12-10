import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { confirmarAlta } from "@/lib/acciones";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

export const metadata: Metadata = { title: "Confirma tu correo", robots: { index: false, follow: false } };

// El enlace del correo «Confirma tu correo para crear…» (migración 142). La pantalla solo enseña el botón: se crea al
// tocarlo (no al abrir el enlace), para que los programas de correo que abren los enlaces solos no creen nada.
export default async function ConfirmarAlta({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const servicio = crearClienteDeServicio();
  const { data: pet } = /^[0-9a-f]{48}$/.test(clave) && servicio
    ? await servicio.from("peticiones_alta").select("nombre_club, tipo, estado").eq("clave", clave).maybeSingle()
    : { data: null };
  const grupo = pet?.tipo === "grupo";

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-5 py-8">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Volver a la portada" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
          <Marca />
        </Link>
      </header>
      {!pet || pet.estado === "descartada" ? (
        <Card className="flex flex-col gap-4">
          <h1 className="titular text-3xl">Este enlace ya no vale</h1>
          <p>Si quieres crear tu club o grupo, vuelve a pedirlo: es un minuto.</p>
          <Link href="/crear" className="font-semibold text-primary underline underline-offset-4">
            Crear mi club o grupo
          </Link>
        </Card>
      ) : (
        <section className="flex flex-col gap-6">
          <div>
            <p className="rotulo mb-3 text-primary">Correo confirmado</p>
            <h1 className="titular text-4xl">{pet.nombre_club as string}</h1>
            <p className="mt-4 text-lg text-foreground/85">
              {pet.estado === "hecha"
                ? `Ya está creado. Toca para entrar a llevar tu ${grupo ? "grupo" : "club"}.`
                : `Un toque, pones tu contraseña y dentro. Podréis usarlo todo desde el primer día; la web pública se abre cuando el equipo de Jauría le eche un vistazo (suele ser en el día) y te avisamos.`}
            </p>
          </div>
          <Formulario accion={confirmarAlta.bind(null, clave)} boton={pet.estado === "hecha" ? "Entrar" : grupo ? "Crear mi grupo y entrar" : "Crear mi club y entrar"} tamano="lg" vaciar={false}>
            {null}
          </Formulario>
        </section>
      )}
    </main>
  );
}
