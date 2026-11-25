import type { Metadata } from "next";
import Link from "next/link";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { notFound } from "next/navigation";
import { Camera, Globe, Mail, MapPin, Phone, ThumbsUp } from "lucide-react";
import { Texto } from "@/components/texto";
import { urlDeFoto } from "@/lib/fotos";
import { FondoGenerico } from "@/components/fondo-generico";
import { Formulario } from "@/components/formulario";
import { Pie } from "@/components/pie";
import { TarjetaComercio } from "@/components/comercios";
import { COLUMNAS_COMERCIO, type Comercio } from "@/lib/comercios";
import { TarjetaNoticia, TarjetaSalida, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { pedirUnirse } from "@/lib/acciones";
import { clubPorSlug, direccionDelSitio, misClubes } from "@/lib/sesion";
import { Compartir } from "@/components/compartir";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Noticia, type Salida } from "@/lib/tipos";
import { COLUMNAS_NOTICIA, palabras } from "@/lib/tipos";

type Props = { params: Promise<{ club: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return club ? { title: club.nombre, description: club.lema ?? undefined } : {};
}

// Web pública del club: se ve sin sesión. Aquí solo se piden noticias públicas y salidas abiertas
// (y aunque se pidiera más, la base de datos no lo daría).
export default async function WebDelClub({ params, searchParams }: Props & { searchParams: Promise<{ vengo?: string; de?: string }> }) {
  const { club: slug } = await params;
  // Viene de «Quiero ir» en una salida abierta: el mensaje ya lleva cuál.
  const pedido = await searchParams;
  const vengo = (pedido.vengo ?? "").slice(0, 140);
  // «Trae a un amigo»: quién del club pasó el enlace (la base de datos lo comprueba). No se enseña su nombre aquí.
  const traidoPor = /^[0-9a-f-]{36}$/i.test(pedido.de ?? "") ? pedido.de! : "";
  const club = await clubPorSlug(slug);
  if (!club) notFound();

  const supabase = await crearCliente();
  const [{ data: salidas }, { data: noticias }, mios, { data: comerciosData }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).eq("abierta", true).eq("estado", "programada")
      .gte("fecha", new Date().toISOString()).order("fecha").limit(6),
    supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("club_id", club.id).eq("visibilidad", "publica")
      .order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(6),
    misClubes(),
    // Comercios amigos marcados como públicos (los demás, solo para los socios).
    supabase.from("comercios").select(COLUMNAS_COMERCIO).eq("club_id", club.id).eq("publico", true).order("nombre").limit(40),
  ]);
  const comercios = (comerciosData ?? []) as Comercio[];
  const soySocio = mios.some((c) => c.club_id === club.id);
  const lugar = [club.localidad, club.provincia].filter(Boolean).join(", ");
  const portada = urlDeFoto(club.portada_ruta);
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const contactos = [
    club.enlace_instagram && { href: club.enlace_instagram, texto: "Instagram", Icono: Camera },
    club.enlace_facebook && { href: club.enlace_facebook, texto: "Facebook", Icono: ThumbsUp },
    club.enlace_web && { href: club.enlace_web, texto: "Web", Icono: Globe },
    club.email_contacto && { href: `mailto:${club.email_contacto}`, texto: club.email_contacto, Icono: Mail },
    club.telefono_contacto && { href: `tel:${club.telefono_contacto.replace(/\s/g, "")}`, texto: club.telefono_contacto, Icono: Phone },
  ].filter(Boolean) as { href: string; texto: string; Icono: typeof Mail }[];

  return (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="relative isolate overflow-hidden">
        {portada ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portada} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
        ) : (
          // Sin foto propia: la portada genérica, con el color del club.
          <FondoGenerico className="absolute inset-0 -z-20" />
        )}
        {/* Velo oscuro para que el nombre se lea sobre cualquier fondo. */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/55 to-transparent" />
        <div className="aparece mx-auto max-w-2xl px-5 pt-44 pb-9 sm:pt-60">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={`Logo de ${club.nombre}`} className="mb-4 size-24 rounded-2xl border bg-background/80 object-contain p-1.5 shadow-lg" />
          ) : null}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted-foreground">
            {lugar ? <span className="inline-flex items-center gap-1"><MapPin className="size-4" />{lugar}</span> : null}
            {club.fundado_en ? <span>Desde {club.fundado_en}</span> : null}
          </p>
          <h1 className="titular mt-3 text-5xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)] sm:text-7xl">{club.nombre}</h1>
          {club.lema ? <p className="mt-3 text-xl font-semibold text-primary drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">{club.lema}</p> : null}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="sm:flex-1">
              <a href="#unirme">Quiero unirme</a>
            </Button>
            <Button asChild size="lg" variant="outline" className="sm:flex-1">
              {soySocio ? (
                <Link href={`/c/${club.slug}/inicio`}>Ir a mi {palabras(club.tipo).club}</Link>
              ) : (
                <Link href={`/entrar?club=${club.slug}`}>{club.tipo === "grupo" ? "Soy del grupo: entrar" : "Soy socio: entrar"}</Link>
              )}
            </Button>
          </div>
        </div>
      </header>
      <div aria-hidden="true" className="franjas h-2 opacity-90" />

      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-5 py-8">
        <section>
          <TituloSeccion>Próximas salidas abiertas</TituloSeccion>
          <div className="flex flex-col gap-3">
            {salidas?.length ? (
              (salidas as Salida[]).map((salida) => <TarjetaSalida key={salida.id} salida={salida} href={`/c/${club.slug}/salida/${salida.id}`} />)
            ) : (
              <Vacio>Ahora mismo no hay salidas abiertas anunciadas.</Vacio>
            )}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            A las salidas abiertas puede venir quien quiera conocernos. Para apuntarte, escríbenos más abajo.
          </p>
        </section>

        <Compartir url={`${await direccionDelSitio()}/c/${club.slug}`} texto={`🏍️ ${club.nombre}${club.lema ? ` · ${club.lema}` : ""}`} titulo={`Comparte ${club.nombre}`} />

        <section>
          <TituloSeccion>Noticias</TituloSeccion>
          <div className="flex flex-col gap-3">
            {noticias?.length ? (
              (noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} slug={club.slug} />)
            ) : (
              <Vacio>Todavía no hay noticias publicadas.</Vacio>
            )}
          </div>
        </section>

        {club.tipo !== "grupo" && comercios.length ? (
          <section>
            <TituloSeccion>Comercios amigos</TituloSeccion>
            <p className="mb-3 text-muted-foreground">Colaboran con el club. Los descuentos son para los socios, enseñando el carné.</p>
            <ul className="flex flex-col gap-3">
              {comercios.map((c) => (
                <TarjetaComercio key={c.id} comercio={c} />
              ))}
            </ul>
          </section>
        ) : null}

        {club.descripcion ? (
          <section>
            <TituloSeccion>Quiénes somos</TituloSeccion>
            <Texto className="text-lg">{club.descripcion}</Texto>
          </section>
        ) : null}

        {contactos.length ? (
          <section>
            <TituloSeccion>Contacto</TituloSeccion>
            <ul className="flex flex-wrap gap-2">
              {contactos.map(({ href, texto, Icono }) => (
                <li key={href}>
                  <a
                    href={href}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted"
                  >
                    <Icono className="size-5 text-primary" />
                    {texto}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <TituloSeccion id="unirme">Quiero unirme</TituloSeccion>
          <div className="rounded-xl border bg-card p-4">
            <p className="mb-4 text-muted-foreground">Déjanos tus datos y {club.tipo === "grupo" ? "quien lo lleva" : "la junta"} te escribe. Sin compromiso.</p>
            <Formulario accion={pedirUnirse.bind(null, club.slug)} boton={club.tipo === "grupo" ? "Enviar" : "Enviar a la junta"}>
              {traidoPor ? <input type="hidden" name="traido_por" value={traidoPor} /> : null}
              <Campo etiqueta="Nombre" htmlFor="nombre">
                <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} />
              </Campo>
              <Campo etiqueta="Email" htmlFor="email">
                <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={200} />
              </Campo>
              <Campo etiqueta="Teléfono (opcional)" htmlFor="telefono">
                <Input id="telefono" name="telefono" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} />
              </Campo>
              <Campo etiqueta="Tu moto (opcional)" htmlFor="moto">
                <Input id="moto" name="moto" maxLength={120} />
              </Campo>
              <Campo etiqueta="¿Algo que quieras contarnos? (opcional)" htmlFor="mensaje">
                <Textarea
                  id="mensaje"
                  name="mensaje"
                  maxLength={2000}
                  defaultValue={vengo ? `Me gustaría ir a la salida «${vengo}».` : undefined}
                />
              </Campo>
            </Formulario>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <HechoConJauria />
        <Pie className="pb-6" />
      </footer>
    </div>
  );
}
