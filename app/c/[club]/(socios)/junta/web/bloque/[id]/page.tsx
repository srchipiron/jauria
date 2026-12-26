import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { borrarBloque, guardarBloque } from "@/lib/acciones-web";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Editar apartado" };

// Corregir o borrar un apartado propio de la web del club. Solo quien administra el club.
export default async function EditarApartado({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("club.administrar")) redirect(`/c/${slug}/inicio`);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const { data } = await supabase.from("web_bloques").select("id, titulo, texto, foto_ruta").eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data) notFound();
  const bloque = data as { id: string; titulo: string; texto: string | null; foto_ruta: string | null };
  const foto = urlDeFoto(bloque.foto_ruta, "pequena");

  return (
    <>
      <Link href={`/c/${slug}/junta/web#apartados`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Web del {palabras(club.tipo).club}
      </Link>

      <h1 className="titular text-3xl">Editar apartado</h1>

      <Card>
        <Formulario accion={guardarBloque.bind(null, slug, id)} boton="Guardar el apartado" vaciar={false}>
          <Campo etiqueta="Título del apartado" htmlFor="titulo">
            <Input id="titulo" name="titulo" required maxLength={80} defaultValue={bloque.titulo} />
          </Campo>
          <Campo etiqueta="Texto del apartado" htmlFor="texto" ayuda="Deja una línea en blanco para empezar otro párrafo. Los enlaces se pueden tocar.">
            <Textarea id="texto" name="texto" maxLength={4000} className="min-h-48" defaultValue={bloque.texto ?? undefined} />
          </Campo>
          <div>
            <p className="mb-1.5 text-sm font-medium">Foto (opcional)</p>
            <SelectorDeFotos
              nombre="foto"
              maximo={1}
              etiqueta="Subir foto del apartado"
              forma="apaisada"
              actuales={bloque.foto_ruta && foto ? [{ ruta: bloque.foto_ruta, url: foto }] : []}
            />
          </div>
        </Formulario>
      </Card>

      <section>
        <TituloSeccion>Borrar el apartado</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">Se quita de la web, con su foto. No se puede deshacer.</p>
        <Formulario accion={borrarBloque.bind(null, slug, id)} boton="Borrar este apartado" variante="peligro">
          <label className="mb-1 flex items-center gap-2 text-sm">
            <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
            Sí, quiero borrarlo para siempre
          </label>
        </Formulario>
      </section>
    </>
  );
}
