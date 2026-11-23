import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ChevronRight } from "lucide-react";
import { TarjetaNoticia, TarjetaSalida, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Noticia, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Inicio" };

// Inicio del socio: la próxima salida y las últimas noticias. La base de datos ya filtra lo que puede ver.
export default async function Inicio({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, nombre, foto, fotoDeMoto, puede } = await exigirSocio(slug);

  const supabase = await crearCliente();
  const [{ data: proximas }, { data: noticias }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).eq("estado", "programada")
      .gte("fecha", new Date().toISOString()).order("fecha").limit(1),
    supabase.from("noticias").select("*").eq("club_id", club.id).order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(5),
  ]);
  const proxima = (proximas?.[0] as Salida | undefined) ?? null;
  const { data: mia } = proxima
    ? await supabase.from("asistencias").select("salida_id").eq("salida_id", proxima.id).eq("usuario_id", usuario.id).maybeSingle()
    : { data: null };
  // Cuáles de esas noticias he marcado ya como leídas, para señalar las que no.
  const { data: marcas } = noticias?.length
    ? await supabase.from("noticias_leidas").select("noticia_id").eq("usuario_id", usuario.id).in("noticia_id", noticias.map((n) => n.id as string))
    : { data: null };
  const leidas = new Set((marcas ?? []).map((m) => m.noticia_id as string));

  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Hola, {nombre.split(" ")[0]}</h1>

      {!foto || !fotoDeMoto ? (
        <Link href={`/c/${slug}/perfil`} className="-mt-3 flex items-center gap-3 rounded-xl border border-primary/50 bg-primary/10 p-4 hover:bg-primary/15">
          <Camera className="size-6 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{!foto && !fotoDeMoto ? "Pon tu foto y la de tu moto" : !foto ? "Te falta tu foto" : "Te falta la foto de tu moto"}</span>
            <span className="text-sm text-muted-foreground">Así en el club te ponen cara. Es un momento.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      <section>
        <TituloSeccion>Próxima salida</TituloSeccion>
        {proxima ? (
          <div className="flex flex-col gap-3">
            <TarjetaSalida salida={proxima} href={`/c/${slug}/salidas/${proxima.id}`} voy={Boolean(mia)} conAmbito />
            <Button asChild variant={mia ? "outline" : "default"}>
              <Link href={`/c/${slug}/salidas/${proxima.id}`}>{mia ? "Ver quién va" : puede("salidas.apuntarse") ? "Ver y apuntarme" : "Ver la salida"}</Link>
            </Button>
          </div>
        ) : (
          <Vacio>No hay ninguna salida a la vista.</Vacio>
        )}
      </section>

      <section>
        <TituloSeccion>Últimas noticias</TituloSeccion>
        <div className="flex flex-col gap-3">
          {noticias?.length ? (
            (noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} slug={slug} conAmbito sinLeer={!leidas.has(noticia.id)} />)
          ) : (
            <Vacio>Todavía no hay noticias.</Vacio>
          )}
        </div>
      </section>
    </>
  );
}
