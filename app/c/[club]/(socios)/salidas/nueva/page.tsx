import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FormularioNuevaSalida } from "@/components/formulario-salida";
import { Card } from "@/components/ui/card";
import { exigirSocio } from "@/lib/sesion";

export const metadata: Metadata = { title: "Proponer una salida" };

// Proponer una salida desde «Salidas»: en un grupo, cualquiera; en un club, quien organiza salidas.
export default async function NuevaSalida({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { puede } = await exigirSocio(slug);
  if (!puede("salidas.organizar") && !puede("salidas.proponer")) redirect(`/c/${slug}/salidas`);

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Salidas
      </Link>
      <div>
        <h1 className="titular text-3xl">Proponer una salida</h1>
        <p className="mt-1 text-muted-foreground">Pon lo básico. Después podrás marcar el punto en el mapa, subir la ruta y el cartel.</p>
      </div>
      <Card>
        <FormularioNuevaSalida slug={slug} boton="Proponer la salida" />
      </Card>
    </>
  );
}
