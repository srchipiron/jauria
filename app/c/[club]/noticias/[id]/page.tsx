import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Globe, Lock, Pencil, Pin } from "lucide-react";
import { BarraInferior } from "@/components/barra-inferior";
import { Formulario } from "@/components/formulario";
import { Simbolo } from "@/components/marca";
import { Pie } from "@/components/pie";
import { marcarLeida } from "@/lib/acciones";
import { Texto } from "@/components/texto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, fechaLarga } from "@/lib/formato";
import { clubPorSlug, entraEnElPanel, misClubes, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, type Noticia } from "@/lib/tipos";
import { COLUMNAS_NOTICIA } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

type Props = { params: Promise<{ club: string; id: string }> };
type Lectura = { usuario_id: string; leida_en: string; perfiles: { nombre: string; mote: string | null } | null };
type Firmas = { autor: string | null; editor: string | null; editada_en: string | null };


async function cargar(slug: string, id: string) {
  if (!ES_UUID.test(id)) return null;
  const club = await clubPorSlug(slug);
  if (!club) return null;
  const supabase = await crearCliente();
  const { data } = await supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("id", id).eq("club_id", club.id).maybeSingle();
  return data ? { club, noticia: data as Noticia } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { club, id } = await params;
  const cargado = await cargar(club, id);
  if (!cargado) return {};
  // Las noticias de socios no se anuncian fuera ni se dejan a los buscadores.
  return cargado.noticia.visibilidad === "publica"
    ? { title: cargado.noticia.titulo, openGraph: { title: cargado.noticia.titulo, images: cargado.noticia.fotos[0] ? [urlDeFoto(cargado.noticia.fotos[0])!] : undefined } }
    : { title: cargado.noticia.titulo, robots: { index: false, follow: false } };
}

// La noticia entera, con sus fotos. Vale para la web pública y para los socios: la base de datos decide si quien
// la pide puede verla (las de socios, solo con sesión de un socio del club).
export default async function NoticiaCompleta({ params }: Props) {
  const { club: slug, id } = await params;
  const cargado = await cargar(slug, id);
  if (!cargado) notFound();
  const { club, noticia } = cargado;

  const miClub = (await misClubes()).find((c) => c.club_id === club.id);
  const [portada, ...resto] = noticia.fotos.map((ruta) => urlDeFoto(ruta)!);

  // «Lo he leído»: cada socio ve la suya; quien publica noticias ve las de todos (lo decide la base de datos).
  const publico = Boolean(miClub?.permisos.includes("noticias.publicar"));
  let lecturas: Lectura[] = [];
  let yaLeida = false;
  let totalDeSocios = 0;
  let firmas: Firmas | null = null;
  if (miClub) {
    const supabase = await crearCliente();
    // Quién la publicó y quién la tocó por última vez: lo ven los miembros del club, no quien entra desde fuera.
    const { data: firmado } = await supabase.rpc("noticia_firmas", { p_noticia: noticia.id });
    firmas = ((firmado as Firmas[] | null) ?? [])[0] ?? null;
    const usuario = await usuarioActual();
    const [{ data: marcas }, { count }] = await Promise.all([
      supabase.from("noticias_leidas").select("usuario_id, leida_en, perfiles(nombre, mote)").eq("noticia_id", noticia.id).order("leida_en"),
      publico
        ? supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", club.id).eq("activo", true)
        : Promise.resolve({ count: 0 }),
    ]);
    lecturas = (marcas ?? []) as unknown as Lectura[];
    yaLeida = lecturas.some((l) => l.usuario_id === usuario?.id);
    totalDeSocios = count ?? 0;
  }

  return (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3">
          <Link href={miClub ? `/c/${slug}/inicio` : `/c/${slug}`} className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-5 shrink-0" />
            <span className="truncate">{club.nombre}</span>
          </Link>
        </div>
      </header>

      <main className={`mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6 ${miClub ? "pb-28" : ""}`}>
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <time dateTime={noticia.publicada_en}>{fechaLarga(noticia.publicada_en)}</time>
            {noticia.fijada ? <Badge><Pin className="size-3" />Fijada</Badge> : null}
            {miClub ? (
              noticia.visibilidad === "publica" ? (
                <Badge variant="neutro"><Globe className="size-3" />Pública</Badge>
              ) : (
                <Badge variant="neutro"><Lock className="size-3" />Solo socios</Badge>
              )
            ) : null}
          </p>
          <h1 className="mt-2 text-4xl leading-[1.05] font-black tracking-tight">{noticia.titulo}</h1>
          {firmas?.autor || firmas?.editor ? (
            <p data-testid="firmas" className="mt-2 text-sm text-muted-foreground">
              {firmas.autor ? <>Publicada por <strong className="text-foreground">{firmas.autor}</strong></> : null}
              {firmas.autor && firmas.editor ? " · " : null}
              {firmas.editor && firmas.editada_en ? <>Modificada por <strong className="text-foreground">{firmas.editor}</strong> el {fechaCorta(firmas.editada_en)}</> : null}
            </p>
          ) : null}
        </div>

        {portada ? (
          <a href={portada} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={portada} alt="" className="max-h-[70vh] w-full object-cover" />
          </a>
        ) : null}

        <Texto className="text-lg">{noticia.cuerpo}</Texto>

        {resto.length ? (
          <ul className="grid grid-cols-2 gap-2">
            {resto.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-xl border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" loading="lazy" className="size-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}

        {miClub ? (
          <section aria-label="Lectura">
            {yaLeida ? (
              <p className="flex items-center gap-2 rounded-lg bg-exito/10 p-4 font-semibold text-exito">
                <CircleCheck className="size-6 shrink-0" />
                Ya la has leído
              </p>
            ) : (
              <Formulario accion={marcarLeida.bind(null, slug, noticia.id)} boton="Lo he leído" tamano="lg" />
            )}
          </section>
        ) : null}

        {publico ? (
          <section>
            <h2 className="mb-3 text-sm font-bold tracking-wider text-muted-foreground uppercase">
              La {lecturas.length === 1 ? "ha" : "han"} leído {lecturas.length} de {totalDeSocios}
            </h2>
            {lecturas.length ? (
              <ul className="divide-y rounded-xl border bg-card">
                {lecturas.map((l) => (
                  <li key={l.usuario_id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="truncate font-semibold">{nombreVisible(l.perfiles)}</span>
                    <time dateTime={l.leida_en} className="shrink-0 text-sm text-muted-foreground">{fechaCorta(l.leida_en)}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Todavía no la ha marcado nadie.</p>
            )}
            <p className="mt-2 text-sm text-muted-foreground">Solo lo ve quien publica noticias en el club.</p>
          </section>
        ) : null}

        {publico ? (
          <Button asChild variant="outline">
            <Link href={`/c/${slug}/junta/noticia/${noticia.id}`}>
              <Pencil />
              Editar o borrar la noticia
            </Link>
          </Button>
        ) : null}
      </main>

      <footer className="border-t">
        <Link href="/" className="mx-auto flex max-w-2xl items-center justify-center gap-2 px-5 py-6 text-sm text-muted-foreground hover:text-foreground">
          <Simbolo className="size-5" />
          Hecho con Jauría · la app de tu motoclub
        </Link>
        <Pie className={miClub ? "pb-28" : "pb-6"} />
      </footer>
      {miClub ? <BarraInferior slug={slug} conPanel={entraEnElPanel(miClub)} /> : null}
    </div>
  );
}
