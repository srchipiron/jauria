import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Route } from "lucide-react";
import { FormularioNuevaSalida } from "@/components/formulario-salida";
import { Card } from "@/components/ui/card";
import { mapaDelClub } from "@/lib/inicio-mapa";
import { exigirSocio } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nueva salida" };

// Crear una salida desde «Salidas». Quien organiza salidas (jefes de ruta, junta) crea salidas oficiales; cualquier otro
// socio propone rutas libres: no oficiales, sin responsabilidad del club y sin puntos hasta que se hagan oficiales.
export default async function NuevaSalida({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  const oficial = puede("salidas.organizar");
  const grupo = club.tipo === "grupo";
  // En un grupo de amigos lo que propone un miembro nace oficial (lo pone la base de datos): no es una ruta libre.
  const libre = !oficial && !grupo;
  const quien = grupo ? "el grupo" : "el club";
  if (!puede("salidas.organizar") && !puede("salidas.proponer")) redirect(`/c/${slug}/salidas`);
  const { inicio, habituales, rutas, paradas } = await mapaDelClub(club.id);

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Salidas
      </Link>
      <div>
        <h1 className="titular text-3xl">{grupo ? (oficial ? "Crear una salida" : "Proponer una salida") : oficial ? "Crear una salida oficial" : "Proponer una ruta libre"}</h1>
        {/* El cartel solo lo sube quien organiza salidas: a quien propone no se le promete. */}
        <p className="mt-1 text-muted-foreground">
          Cuándo, dónde quedáis y, si las tienes, la ruta en GPX y las paradas. {oficial ? "El cartel y los datos prácticos (dónde se come, qué cuesta…), luego en «Editar»." : "Lo demás se puede añadir luego en «Editar»."}
        </p>
      </div>
      {grupo && !oficial ? (
        <p className="rounded-xl border p-3 text-sm text-muted-foreground">
          Para que dé puntos en el ranking, proponla con al menos <strong className="text-foreground">un día de antelación</strong>. Las de última hora se
          pueden hacer igual, pero no puntúan (salvo las que crea quien organiza).
        </p>
      ) : null}
      {!libre ? null : (
        <section className="flex gap-3 border-l-4 border-primary py-2 pl-4">
          <Route className="mt-0.5 size-6 shrink-0 text-primary" />
          <div className="flex flex-col gap-1.5">
            <p className="font-black text-primary">Una ruta libre: la organizas tú</p>
            <p>Si vais 3 o más y marcáis «Estoy aquí» en el punto de encuentro, da puntos para el ranking.</p>
            <details className="text-sm text-muted-foreground">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">Más información</summary>
              <p>
                No es una salida oficial: {quien} no la organiza ni se hace responsable, y así se verá en la salida. Quien organiza salidas la puede revisar, cambiar o cancelar. También da puntos si va {club.tipo === "grupo" ? "un guía de ruta" : "un jefe de ruta"}, pasa lista y la hace oficial.
              </p>
            </details>
          </div>
        </section>
      )}
      {/* A lo ancho en el ordenador (`data-pantalla-ancha`): el formulario se abre en dos columnas, con el mapa grande. */}
      <Card data-pantalla-ancha>
        <FormularioNuevaSalida slug={slug} boton={libre ? "Proponer la ruta libre" : grupo && !oficial ? "Proponer la salida" : "Crear la salida"} sinAbierta={libre} inicio={inicio} habituales={habituales} rutas={rutas} paradas={paradas} />
      </Card>
    </>
  );
}
