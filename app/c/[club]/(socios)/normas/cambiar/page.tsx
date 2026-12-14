import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarNorma, guardarPuntosDelCarne, quitarNorma } from "@/lib/acciones-normas";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Cambiar las normas" };

type Norma = { id: string; numero: number; texto: string; puntos: number };

function Campos({ n, siguiente }: { n?: Norma; siguiente?: number }) {
  const s = n?.id ?? "nueva";
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Número" htmlFor={`numero-${s}`}>
          <Input id={`numero-${s}`} name="numero" required inputMode="numeric" pattern="[0-9]*" defaultValue={n?.numero ?? siguiente} />
        </Campo>
        <Campo etiqueta="Puntos que quita" htmlFor={`puntos-${s}`}>
          <Input id={`puntos-${s}`} name="puntos" inputMode="numeric" pattern="[0-9]*" defaultValue={n?.puntos ?? 0} />
        </Campo>
      </div>
      <Campo etiqueta="La norma" htmlFor={`texto-${s}`}>
        <Textarea id={`texto-${s}`} name="texto" required maxLength={1000} defaultValue={n?.texto} placeholder="En ruta, nadie adelanta al jefe de ruta." />
      </Campo>
    </>
  );
}

// Escribir y cambiar las normas (la junta) y con cuántos puntos empieza cada uno (quien administra el club).
export default async function CambiarNormas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !club.normas_activas || !puede("socios.gestionar")) redirect(`/c/${slug}/normas`);
  const supabase = await crearCliente();
  const { data } = await supabase.from("normas").select("id, numero, texto, puntos").eq("club_id", club.id).order("numero");
  const normas = (data ?? []) as Norma[];
  const siguiente = (normas.at(-1)?.numero ?? 0) + 1;

  return (
    <>
      <div>
        <Link href={`/c/${slug}/normas`} className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-muted-foreground">
          <ArrowLeft className="size-5" /> Volver a las normas
        </Link>
        <h1 className="titular text-3xl">Cambiar las normas</h1>
        <p className="mt-1 text-lg text-muted-foreground">Una norma por apartado. Si saltársela no quita puntos, deja 0.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="nueva" className="canto rounded-xl p-5">
            <TituloSeccion id="nueva">Añadir una norma</TituloSeccion>
            <Formulario accion={guardarNorma.bind(null, slug, null)} boton="Añadir la norma" vaciar={false}>
              <Campos key={siguiente} siguiente={siguiente} />
            </Formulario>
          </section>
          {puede("club.administrar") ? (
            <section aria-labelledby="carne" className="rounded-xl border border-tono/10 bg-card p-5">
              <TituloSeccion id="carne">Puntos al empezar</TituloSeccion>
              <Formulario accion={guardarPuntosDelCarne.bind(null, slug)} boton="Guardar" variante="outline" vaciar={false}>
                <Campo etiqueta="Con cuántos puntos empieza cada uno" htmlFor="puntos_carne">
                  <Input id="puntos_carne" name="puntos_carne" required inputMode="numeric" pattern="[0-9]*" defaultValue={club.puntos_carne} />
                </Campo>
              </Formulario>
            </section>
          ) : null}
        </div>

        <section aria-labelledby="hay">
          <TituloSeccion id="hay">Las que hay ({normas.length})</TituloSeccion>
          <ul className="flex flex-col gap-4">
            {normas.map((n) => (
              <li key={n.id} className="rounded-xl border border-tono/10 bg-card p-4">
                <Formulario accion={guardarNorma.bind(null, slug, n.id)} boton="Guardar cambios" variante="outline" vaciar={false}>
                  <Campos n={n} />
                </Formulario>
                <Formulario accion={quitarNorma.bind(null, slug, n.id)} boton="Quitar la norma" variante="ghost" className="mt-2" confirmar={`¿Quitar la norma ${n.numero}?`} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
