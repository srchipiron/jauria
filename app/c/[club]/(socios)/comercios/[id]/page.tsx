import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CamposComercio } from "@/components/comercios";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { borrarComercio, guardarComercio } from "@/lib/acciones-comercios";
import { COLUMNAS_COMERCIO, type Comercio } from "@/lib/comercios";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Editar comercio" };

export default async function EditarComercio({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  if (!ES_UUID.test(id) || !(puede("noticias.publicar") || puede("club.administrar"))) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("comercios").select(COLUMNAS_COMERCIO).eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data) notFound();
  const comercio = data as Comercio;

  return (
    <>
      <Link href={`/c/${slug}/comercios`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Descuentos
      </Link>
      <h1 className="titular text-3xl">{comercio.nombre}</h1>
      <Card>
        <Formulario accion={guardarComercio.bind(null, slug, id)} boton="Guardar" tamano="lg" vaciar={false}>
          <CamposComercio comercio={comercio} />
        </Formulario>
      </Card>
      <section>
        <TituloSeccion>Quitar este comercio</TituloSeccion>
        <Formulario accion={borrarComercio.bind(null, slug, id)} boton="Quitar el comercio" variante="ghost">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
            Sí, quitarlo de la app y de la web del club
          </label>
        </Formulario>
      </section>
    </>
  );
}
