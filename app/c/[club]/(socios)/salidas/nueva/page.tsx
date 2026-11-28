import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { FormularioNuevaSalida } from "@/components/formulario-salida";
import { Card } from "@/components/ui/card";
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

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Salidas
      </Link>
      <div>
        <h1 className="titular text-3xl">{grupo ? (oficial ? "Crear una salida" : "Proponer una salida") : oficial ? "Crear una salida oficial" : "Proponer una ruta libre"}</h1>
        <p className="mt-1 text-muted-foreground">Pon lo básico. Después podrás marcar el punto en el mapa, subir la ruta y el cartel.</p>
      </div>
      {grupo && !oficial ? (
        <p className="rounded-xl border p-3 text-sm text-muted-foreground">
          Para que dé puntos en La Manada, proponla con al menos <strong className="text-foreground">un día de antelación</strong>. Las de última hora se
          pueden hacer igual, pero no puntúan (salvo las que crea quien organiza).
        </p>
      ) : null}
      {!libre ? null : (
        <section className="flex gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
          <TriangleAlert className="mt-0.5 size-6 shrink-0 text-amber-300" />
          <div className="flex flex-col gap-1.5">
            <p className="font-black text-amber-300">Será una ruta libre, no oficial</p>
            <p>La organizas tú por tu cuenta: {quien} no la organiza ni se hace responsable, y así se verá en la salida.</p>
            <p className="text-muted-foreground">
              Quien organiza salidas la puede revisar, cambiar o cancelar. No da puntos para La Manada, salvo que vaya {club.tipo === "grupo" ? "un guía de ruta" : "un jefe de ruta"}, pase lista y la
              haga oficial, o que al menos 3 marquéis «Estoy aquí» en el punto de encuentro.
            </p>
          </div>
        </section>
      )}
      <Card>
        <FormularioNuevaSalida slug={slug} boton={libre ? "Proponer la ruta libre" : "Crear la salida"} sinAbierta={libre} />
      </Card>
    </>
  );
}
