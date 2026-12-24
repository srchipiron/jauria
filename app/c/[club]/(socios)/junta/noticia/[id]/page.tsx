import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { borrarNoticia, guardarNoticia } from "@/lib/acciones";
import { MAXIMO_DE_FOTOS, urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { Noticia } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Editar noticia" };


// Corregir, cambiar las fotos o retirar una noticia ya publicada. Solo quien publica noticias en el club.
export default async function EditarNoticia({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("noticias.publicar")) redirect(`/c/${slug}/inicio`);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const { data } = await supabase.from("noticias").select("*").eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data) notFound();
  const noticia = data as Noticia;

  return (
    <>
      <Link href={`/c/${slug}/junta#noticias`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <h1 className="text-2xl font-extrabold tracking-tight">Editar noticia</h1>

      <Card>
        <Formulario accion={guardarNoticia.bind(null, slug, id)} boton="Guardar cambios" guardarALaVista vaciar={false}>
          <Campo etiqueta="Título" htmlFor="titulo">
            <Input id="titulo" name="titulo" required maxLength={140} defaultValue={noticia.titulo} />
          </Campo>
          <Campo etiqueta="Texto" htmlFor="cuerpo" ayuda="Deja una línea en blanco para separar párrafos. Los enlaces que pegues se podrán tocar.">
            <Textarea id="cuerpo" name="cuerpo" required maxLength={10000} className="min-h-48" defaultValue={noticia.cuerpo} />
          </Campo>
          <div>
            <p className="mb-1.5 text-sm font-medium">Fotos</p>
            <SelectorDeFotos
              nombre="fotos"
              maximo={MAXIMO_DE_FOTOS}
              etiqueta="Añadir fotos"
              actuales={noticia.fotos.map((ruta) => ({ ruta, url: urlDeFoto(ruta, "pequena")! }))}
            />
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">¿Quién la ve?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                <input type="radio" name="visibilidad" value="socios" defaultChecked={noticia.visibilidad === "socios"} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">Solo {club.tipo === "grupo" ? "miembros" : "socios"}</span>
                  <span className="text-sm text-muted-foreground">Se ve al entrar en el {club.tipo === "grupo" ? "grupo" : "club"}.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                <input type="radio" name="visibilidad" value="publica" defaultChecked={noticia.visibilidad === "publica"} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">Pública</span>
                  <span className="text-sm text-muted-foreground">Sale también en la web del {club.tipo === "grupo" ? "grupo" : "club"}.</span>
                </span>
              </label>
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
            <input type="checkbox" name="fijada" defaultChecked={noticia.fijada} className="mt-1 size-5 shrink-0 accent-(--primary)" />
            <span>
              <span className="block font-semibold">Fijarla arriba</span>
              <span className="text-sm text-muted-foreground">Sale la primera aunque haya noticias más nuevas.</span>
            </span>
          </label>
        </Formulario>
      </Card>

      <section>
        <TituloSeccion>Retirar la noticia</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">Se borra del todo, con sus fotos. No se puede deshacer.</p>
        <Formulario accion={borrarNoticia.bind(null, slug, id)} boton="Borrar esta noticia" variante="peligro">
              <label className="mb-1 flex items-center gap-2 text-sm">
                <input type="checkbox" name="seguro" className="size-5 accent-(--primary)" />
                Sí, quiero borrarla para siempre
              </label>
        </Formulario>
      </section>
    </>
  );
}
