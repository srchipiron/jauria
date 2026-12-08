import { Visor } from "@/components/visor-de-fotos";
import { COLUMNAS_MENSAJE } from "@/lib/tipos";
import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Globe, Lock, Pencil, Pin } from "lucide-react";
import { ProveedorDeAvisos } from "@/components/avisos";
import { BarraInferior } from "@/components/barra-inferior";
import { Chat, type Mensaje } from "@/components/chat";
import { Formulario } from "@/components/formulario";
import { Pie } from "@/components/pie";
import { marcarLeida } from "@/lib/acciones";
import { Texto } from "@/components/texto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, fechaLarga } from "@/lib/formato";
import { clubPorSlug, direccionDelSitio, entraEnElPanel, miClubEn, misAvisos, misBloqueados, misClubes, usuarioActual } from "@/lib/sesion";
import { Denunciar } from "@/components/denunciar";
import { Compartir } from "@/components/compartir";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_NOTICIA, ES_UUID, nombreVisible, palabras, type Noticia } from "@/lib/tipos";

type Props = { params: Promise<{ club: string; id: string }> };
type Lectura = { usuario_id: string; leida_en: string; perfiles: { nombre: string; mote: string | null } | null };
type Firmas = { autor: string | null; editor: string | null; editada_en: string | null };

// Una vez por petición: la piden los datos de la vista previa y la pantalla.
const cargar = cache(async (slug: string, id: string) => {
  if (!ES_UUID.test(id)) return null;
  const club = await clubPorSlug(slug);
  if (!club) return null;
  const supabase = await crearCliente();
  const { data } = await supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("id", id).eq("club_id", club.id).maybeSingle();
  return data ? { club, noticia: data as Noticia } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { club, id } = await params;
  const cargado = await cargar(club, id);
  if (!cargado) return {};
  // Las noticias de socios no se anuncian fuera ni se dejan a los buscadores.
  return cargado.noticia.visibilidad === "publica"
    ? { title: `${cargado.noticia.titulo} · ${cargado.club.nombre}`, description: (cargado.noticia.cuerpo ?? "").replace(/\s+/g, " ").trim().slice(0, 155) || undefined, alternates: { canonical: `/c/${club}/noticias/${id}` }, openGraph: { title: cargado.noticia.titulo, images: cargado.noticia.fotos[0] ? [urlDeFoto(cargado.noticia.fotos[0])!] : undefined } }
    : { title: cargado.noticia.titulo, robots: { index: false, follow: false } };
}

// La noticia entera, con sus fotos. Vale para la web pública y para los socios: la base de datos decide si quien
// la pide puede verla (las de socios, solo con sesión de un socio del club).
export default async function NoticiaCompleta({ params }: Props) {
  const { club: slug, id } = await params;
  const [cargado, clubes] = await Promise.all([cargar(slug, id), misClubes()]);
  if (!cargado) notFound();
  const { club, noticia } = cargado;

  // La administración de Jauría la ve como quien está dentro (comentarios incluidos) aunque no sea de este club.
  const esDelClub = clubes.some((c) => c.club_id === club.id);
  const miClub = await miClubEn(club, clubes);
  const [portada, ...resto] = noticia.fotos.map((ruta) => urlDeFoto(ruta)!);

  // «Lo he leído»: cada socio ve la suya; quien publica noticias ve las de todos (lo decide la base de datos).
  const publico = Boolean(miClub?.permisos.includes("noticias.publicar"));
  let lecturas: Lectura[] = [];
  let yaLeida = false;
  let esMia = false;
  let totalDeSocios = 0;
  let firmas: Firmas | null = null;
  // Comentarios: un chat de la noticia, para quien ve lo privado del club.
  const conComentarios = Boolean(miClub?.permisos.includes("privado.ver"));
  let comentarios: Mensaje[] = [];
  let yo = "";
  let avisos: Awaited<ReturnType<typeof misAvisos>> | null = null;
  let ocultos: string[] = [];
  if (miClub) {
    const supabase = await crearCliente();
    const usuario = await usuarioActual();
    yo = usuario?.id ?? "";
    // Todo a la vez. Abrirla la da por vista (deja de avisar, ella y sus comentarios): por eso los avisos se cuentan
    // después de marcarla. Quién la publicó y quién la tocó por última vez lo ven los miembros, no quien entra de fuera.
    const [cargados, { data: firmado }, { data: mensajes }, bloqueados, { data: marcas }, { count }, { data: autoria }] = await Promise.all([
      supabase.rpc("marcar_visto", { p_canal: "noticia", p_ref: noticia.id }).then(() => misAvisos(club.id)),
      supabase.rpc("noticia_firmas", { p_noticia: noticia.id }),
      conComentarios
        ? supabase
            .from("chat_mensajes")
            .select(COLUMNAS_MENSAJE)
            .eq("noticia_id", noticia.id)
            .order("creado_en", { ascending: false })
            .limit(60)
        : Promise.resolve({ data: null }),
      misBloqueados(),
      supabase.from("noticias_leidas").select("usuario_id, leida_en, perfiles(nombre, mote)").eq("noticia_id", noticia.id).order("leida_en"),
      publico
        ? // Quienes pueden leerla y marcarla: no cuentan los simpatizantes.
          supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", club.id).eq("activo", true).neq("rol", "simpatizante")
        : Promise.resolve({ count: 0 }),
      // Quién la escribió (quien entra de fuera no lo lee): a su autor no se le pide «Lo he leído».
      supabase.from("noticias").select("autor_id").eq("id", noticia.id).maybeSingle(),
    ]);
    esMia = Boolean(usuario?.id) && (autoria as { autor_id: string | null } | null)?.autor_id === usuario?.id;
    ocultos = bloqueados;
    firmas = ((firmado as Firmas[] | null) ?? [])[0] ?? null;
    comentarios = ((mensajes ?? []) as unknown as Mensaje[]).reverse();
    avisos = cargados;
    lecturas = (marcas ?? []) as unknown as Lectura[];
    yaLeida = lecturas.some((l) => l.usuario_id === usuario?.id);
    totalDeSocios = count ?? 0;
    // Quien la escribió no la «lee»: no cuenta en «La han leído N de M».
    const autor = (autoria as { autor_id: string | null } | null)?.autor_id;
    if (publico && autor && totalDeSocios > 0) {
      const { count: autorCuenta } = await supabase
        .from("miembros")
        .select("usuario_id", { count: "exact", head: true })
        .eq("club_id", club.id)
        .eq("usuario_id", autor)
        .eq("activo", true)
        .neq("rol", "simpatizante");
      totalDeSocios -= autorCuenta ?? 0;
    }
  }

  const pagina = (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3">
          <Link href={miClub ? `/c/${slug}/inicio` : `/c/${slug}`} className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-5 shrink-0" />
            <span className="truncate">{club.nombre}</span>
          </Link>
        </div>
      </header>

      <main>
        <Visor className={`mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6 ${miClub ? "pb-28" : ""}`}>
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <time dateTime={noticia.publicada_en}>{fechaLarga(noticia.publicada_en)}</time>
            {noticia.fijada ? <Badge><Pin className="size-3" />Fijada</Badge> : null}
            {miClub ? (
              noticia.visibilidad === "publica" ? (
                <Badge variant="neutro"><Globe className="size-3" />Pública</Badge>
              ) : (
                <Badge variant="neutro"><Lock className="size-3" />Solo {palabras(club.tipo).socios}</Badge>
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
          <a data-foto href={portada} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={portada} alt="" className="max-h-[70vh] w-full object-cover" />
          </a>
        ) : null}

        <Texto className="text-lg">{noticia.cuerpo}</Texto>

        {resto.length ? (
          <ul className="grid grid-cols-2 gap-2">
            {resto.map((url) => (
              <li key={url}>
                <a data-foto href={url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-xl border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" loading="lazy" className="size-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}

        {noticia.visibilidad === "publica" ? (
          <Compartir url={`${await direccionDelSitio()}/c/${slug}/noticias/${noticia.id}`} texto={`${club.nombre}: ${noticia.titulo}`} titulo="Compártela" />
        ) : null}

        {miClub && esDelClub && !esMia ? (
          <section aria-label="Lectura">
            {yaLeida ? (
              <p className="flex items-center gap-2 border-l-4 border-exito py-2 pl-4 font-semibold text-exito">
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
            <p className="mt-2 text-sm text-muted-foreground">Solo lo ve quien publica noticias en el {palabras(club.tipo).club}.</p>
          </section>
        ) : null}

        {conComentarios ? (
          <section id="comentarios" className="scroll-mt-20">
            <h2 className="mb-1 text-sm font-bold tracking-wider text-muted-foreground uppercase">Comentarios</h2>
            <p className="mb-3 text-sm text-muted-foreground">Lo ven los {palabras(club.tipo).socios} del {palabras(club.tipo).club}, no quien entra desde fuera.</p>
            <Chat
              slug={slug}
              tipo={club.tipo}
              canal="noticia"
              noticiaId={noticia.id}
              invitacion="Escribe un comentario"
              vacio="Todavía no hay comentarios. ¡Estrénalos tú!"
              bajarAlAbrir={false}
              iniciales={comentarios}
              yo={yo}
              modero={Boolean(miClub?.permisos.includes("socios.gestionar")) || publico}
              ocultos={ocultos}
            />
          </section>
        ) : null}

        {conComentarios ? <Denunciar slug={slug} tipo="noticia" referencia={noticia.id} que="esta noticia" className="self-start" /> : null}

        {publico ? (
          <Button asChild variant="outline">
            <Link href={`/c/${slug}/junta/noticia/${noticia.id}`}>
              <Pencil />
              Editar o borrar la noticia
            </Link>
          </Button>
        ) : null}
        </Visor>
      </main>

      <footer className="border-t">
        <HechoConJauria />
        <Pie className={miClub ? "pb-28" : "pb-6"} />
      </footer>
      {miClub ? <BarraInferior slug={slug} conPanel={entraEnElPanel(miClub)} tipo={club.tipo} veoLoPrivado={miClub.permisos.includes("privado.ver")} /> : null}
    </div>
  );

  // Los socios ven aquí también los números de lo que tienen sin ver en el menú de abajo.
  return avisos ? (
    <ProveedorDeAvisos slug={slug} clubId={club.id} iniciales={avisos.avisos} icono={avisos.preferencias.en_el_icono} pantalla={avisos.preferencias.en_pantalla}>
      {pagina}
    </ProveedorDeAvisos>
  ) : (
    pagina
  );
}
