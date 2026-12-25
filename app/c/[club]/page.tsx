import { ClubDeArranque } from "@/components/club-de-arranque";
import { Visor } from "@/components/visor-de-fotos";
import type { Metadata } from "next";
import Link from "next/link";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Mapa } from "@/components/mapa";
import { enlacesParaLlegar, type Punto } from "@/lib/gpx";
import { notFound } from "next/navigation";
import { CalendarPlus, Camera, DoorOpen, Globe, Mail, MapPin, Phone, ThumbsUp } from "lucide-react";
import { hora } from "@/lib/formato";
import { Texto } from "@/components/texto";
import { urlDeFoto } from "@/lib/fotos";
import { FondoGenerico } from "@/components/fondo-generico";
import { Formulario } from "@/components/formulario";
import { Pie } from "@/components/pie";
import { Simbolo } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { TarjetaComercio } from "@/components/comercios";
import { COLUMNAS_COMERCIO, type Comercio } from "@/lib/comercios";
import { TarjetaNoticia, TarjetaSalida, TituloSeccion } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { pedirUnirse } from "@/lib/acciones";
import { Antirrobots } from "@/components/antirrobots";
import { clubPorSlug, direccionDelSitio, misClubes, misDatosParaRellenar } from "@/lib/sesion";
import { Compartir } from "@/components/compartir";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Noticia, type Salida } from "@/lib/tipos";
import { COLUMNAS_NOTICIA, esClub, palabras, seccionesDeLaWeb, type SeccionWeb } from "@/lib/tipos";
import { provinciaDe } from "@/lib/provincias";
import { slugDeProvincia } from "@/lib/seo";

type Props = { params: Promise<{ club: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  if (!club) return {};
  // «Motoclub Viento Sur · Motoclub en Berja (Almería)»: lo que se busca es el tipo y el sitio.
  const donde = [club.localidad, club.provincia && club.provincia !== club.localidad ? `(${club.provincia})` : null].filter(Boolean).join(" ");
  const que = club.tipo === "grupo" ? "Grupo motero" : "Motoclub";
  const descripcion =
    (club.descripcion ?? "").replace(/\s+/g, " ").trim().slice(0, 155) ||
    `${club.lema ? `${club.lema}. ` : ""}${que}${donde ? ` de ${donde}` : ""}: salidas en moto abiertas, noticias y cómo unirte.`;
  return {
    title: donde ? `${club.nombre} · ${que} en ${donde}` : club.nombre,
    description: descripcion,
    alternates: { canonical: `/c/${club.slug}` },
    openGraph: { title: club.nombre, description: club.lema ?? descripcion },
  };
}

const DIAS_EN_PLURAL = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"];

// Web pública del club: se ve sin sesión. Aquí solo se piden noticias públicas y salidas abiertas
// (y aunque se pidiera más, la base de datos no lo daría).
export default async function WebDelClub({ params, searchParams }: Props & { searchParams: Promise<{ vengo?: string; de?: string; fuera?: string }> }) {
  const { club: slug } = await params;
  // Viene de «Quiero ir» en una salida abierta: el mensaje ya lleva cuál.
  const pedido = await searchParams;
  const vengo = (pedido.vengo ?? "").slice(0, 140);
  // «Trae a un amigo»: quién del club pasó el enlace (la base de datos lo comprueba). No se enseña su nombre aquí.
  const traidoPor = /^[0-9a-f-]{36}$/i.test(pedido.de ?? "") ? pedido.de! : "";
  // Quien ya tiene cuenta en Jauría no vuelve a escribir sus datos para pedir unirse.
  const [datos, club] = await Promise.all([misDatosParaRellenar(), clubPorSlug(slug)]);
  if (!club) {
    // Si existe pero está desactivado, se dice (antes daba «no existe» sin más, también a quien era de él).
    const { data: apagado } = await (await crearCliente()).rpc("club_desactivado", { p_slug: slug });
    const fila = ((apagado ?? []) as { nombre: string; tipo: string }[])[0];
    if (!fila) {
      // Un club privado: se dice que lo es, sin nada más (ni formulario para pedir entrar).
      const { data: priv } = await (await crearCliente()).rpc("club_privado", { p_slug: slug });
      const privado = ((priv ?? []) as { nombre: string; tipo: string }[])[0];
      if (!privado) notFound();
      return <ClubPrivado nombre={privado.nombre} esGrupo={privado.tipo === "grupo"} />;
    }
    return <ClubDesactivado nombre={fila.nombre} esGrupo={fila.tipo === "grupo"} />;
  }

  // Qué apartados salen y en qué orden: lo decide quien administra el club en «Web del club».
  const secciones = seccionesDeLaWeb(club);
  // En un club privado no hay «Quiero unirme»: quien ve la página ya es de dentro.
  const sale = (s: SeccionWeb) => secciones.includes(s) && !(club.privado && s === "unirme");

  const supabase = await crearCliente();
  // «Abierto ahora»: solo si el club tiene sede y quiere enseñarlo (lo decide la base de datos).
  const abiertaHasta = club.sede_activa && club.sede_en_la_web
    ? supabase.rpc("sede_abierta_hasta", { p_club: club.id }).then(({ data }) => (data as string | null) ?? null)
    : Promise.resolve(null);
  const [{ data: salidas }, { data: noticias }, mios, { data: comerciosData }, { data: bloquesData }, { data: costumbre }, { data: completa }, { data: cifrasData }, { data: hechasData }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).eq("abierta", true).eq("estado", "programada")
      .gte("fecha", new Date().toISOString()).order("fecha").limit(6),
    sale("noticias")
      ? supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("club_id", club.id).eq("visibilidad", "publica")
          .order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(6)
      : { data: [] },
    misClubes(),
    // Descuentos marcados como públicos (los demás, solo para los socios).
    sale("comercios")
      ? supabase.from("comercios").select(COLUMNAS_COMERCIO).eq("club_id", club.id).eq("publico", true).order("nombre").limit(40)
      : { data: [] },
    sale("bloques")
      ? supabase.from("web_bloques").select("id, titulo, texto, foto_ruta").eq("club_id", club.id).order("orden").order("creado_en")
      : { data: [] },
    // Si no hay salidas abiertas a la vista, al menos cuándo suelen salir (un resumen sin datos de nadie).
    sale("salidas") ? supabase.rpc("cuando_salimos", { p_slug: club.slug }).maybeSingle() : { data: null },
    // Desde mayo de 2027, sin plan al día la web se queda en lo básico: quiénes son y el contacto.
    supabase.rpc("web_completa", { p_club: club.id }),
    // Gente, salidas y kilómetros del último año (solo si ya tiene 3 salidas: nada de lucir ceros).
    supabase.rpc("club_en_cifras", { p_slug: club.slug }).maybeSingle(),
    // Las últimas rutas hechas: lo que más luce para quien piensa en venir.
    sale("salidas") ? supabase.rpc("rutas_hechas", { p_slug: club.slug }) : { data: [] },
  ]);
  // El calendario de las salidas abiertas, para suscribirse desde el móvil.
  const calendario = `${await direccionDelSitio()}/c/${club.slug}/calendario.ics`;
  const hechas = (hechasData ?? []) as { id: string; titulo: string; fecha: string; km: number; ruta_nombre: string | null; cartel_ruta: string | null; motos: number }[];
  const cifras = completa === false ? null : (cifrasData as { gente: number; salidas: number; km: number; motos: number } | null);
  const enLaWeb = completa === false ? secciones.filter((s) => s === "quienes" || s === "contacto") : secciones;
  const solemos = costumbre as { salidas: number; dia: number; hora: number; km: number | null } | null;
  const comercios = (comerciosData ?? []) as Comercio[];
  const bloques = (bloquesData ?? []) as { id: string; titulo: string; texto: string | null; foto_ruta: string | null }[];
  const soySocio = mios.some((c) => c.club_id === club.id);
  const sedeAbiertaHasta = await abiertaHasta;
  const sede: Punto | null = club.sede_lat !== null && club.sede_lon !== null ? [club.sede_lat, club.sede_lon] : null;
  const llegar = sede ? enlacesParaLlegar(sede) : null;
  // «Almería, Almería» no: si la provincia se llama como el pueblo, una vez.
  const lugar = [club.localidad, club.provincia && club.provincia !== club.localidad ? club.provincia : null].filter(Boolean).join(", ");
  const portada = urlDeFoto(club.portada_ruta);
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const contactos = [
    club.enlace_instagram && { href: club.enlace_instagram, texto: "Instagram", Icono: Camera },
    club.enlace_facebook && { href: club.enlace_facebook, texto: "Facebook", Icono: ThumbsUp },
    club.enlace_web && { href: club.enlace_web, texto: "Web", Icono: Globe },
    club.email_contacto && { href: `mailto:${club.email_contacto}`, texto: club.email_contacto, Icono: Mail },
    club.telefono_contacto && { href: `tel:${club.telefono_contacto.replace(/\s/g, "")}`, texto: club.telefono_contacto, Icono: Phone },
  ].filter(Boolean) as { href: string; texto: string; Icono: typeof Mail }[];
  // El botón grande lleva a «Quiero unirme»; si está escondido, al contacto; si tampoco hay, no sale.
  const destinoDelBoton = sale("unirme") ? "#unirme" : sale("contacto") && contactos.length ? "#contacto" : null;

  // Cada apartado de la web, listo para ponerlo donde toque. Los vacíos no salen.
  const apartados: Record<SeccionWeb, React.ReactNode> = {
    salidas: (
      <>
      {salidas?.length ? (
      <section>
        <TituloSeccion>Próximas salidas abiertas</TituloSeccion>
        <div className="flex flex-col gap-3">
          {(salidas as Salida[]).map((salida) => <TarjetaSalida key={salida.id} salida={salida} href={`/c/${club.slug}/salida/${salida.id}`} />)}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          A las salidas abiertas puede venir quien quiera conocernos.{sale("unirme") ? " Para apuntarte, escríbenos en «Quiero unirme»." : ""}
        </p>
        {club.privado ? null : <CalendarioDelClub calendario={calendario} />}
      </section>
    ) : solemos ? (
      <section>
        <TituloSeccion>Cuándo salimos</TituloSeccion>
        <p className="text-lg">
          Solemos salir los <strong>{DIAS_EN_PLURAL[solemos.dia]}</strong> sobre las <strong>{solemos.hora}:00</strong>
          {club.localidad ? ` desde ${club.localidad}` : ""}.
        </p>
        <p className="mt-1 text-muted-foreground">
          En los últimos seis meses, {solemos.salidas} salidas{solemos.km ? `, de unos ${solemos.km.toLocaleString("es-ES")} km` : ""}.
          {sale("unirme") ? " Ahora no hay ninguna abierta a la vista: si quieres venir a la próxima, escríbenos en «Quiero unirme»." : ""}
        </p>
        {club.privado ? null : <CalendarioDelClub calendario={calendario} />}
      </section>
    ) : !club.privado ? (
      // Recién empezados: sin salidas abiertas ni costumbre todavía. Al menos, que quien mira pueda enterarse de la
      // próxima sin volver a entrar.
      <section>
        <TituloSeccion>Salidas</TituloSeccion>
        <p className="text-muted-foreground">
          Ahora no hay ninguna salida abierta a la vista.{sale("unirme") ? " Si quieres venir a la próxima, escríbenos en «Quiero unirme»." : ""}
        </p>
        <CalendarioDelClub calendario={calendario} />
      </section>
    ) : null}
      {hechas.length ? <RutasHechas rutas={hechas} /> : null}
      </>
    ),
    noticias: noticias?.length ? (
      <section>
        <TituloSeccion>Noticias</TituloSeccion>
        <div className="flex flex-col gap-3">
          {(noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} slug={club.slug} />)}
        </div>
      </section>
    ) : null,
    comercios:
      club.tipo !== "grupo" && comercios.length ? (
        <section>
          <TituloSeccion>Descuentos</TituloSeccion>
          <p className="mb-3 text-muted-foreground">Colaboran con el club. Los descuentos son para los socios, enseñando el carné.</p>
          <ul className="flex flex-col gap-3">
            {comercios.map((c) => (
              <TarjetaComercio key={c.id} comercio={c} />
            ))}
          </ul>
        </section>
      ) : null,
    quienes: club.descripcion ? (
      <section>
        <TituloSeccion>Quiénes somos</TituloSeccion>
        <Texto className="text-lg">{club.descripcion}</Texto>
      </section>
    ) : null,
    bloques: bloques.length ? (
      <>
        {bloques.map((b) => {
          const foto = urlDeFoto(b.foto_ruta);
          return (
            <section key={b.id} data-testid="apartado-propio">
              <TituloSeccion>{b.titulo}</TituloSeccion>
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" loading="lazy" className="mb-4 aspect-video w-full rounded-lg object-cover" />
              ) : null}
              {b.texto ? <Texto className="text-lg">{b.texto}</Texto> : null}
            </section>
          );
        })}
      </>
    ) : null,
    galeria: club.web_galeria?.length ? (
      <section>
        <TituloSeccion>Fotos</TituloSeccion>
        <Visor>
        <ul className="grid grid-cols-3 gap-2">
          {club.web_galeria.map((ruta, i) => (
            <li key={ruta}>
              <a data-foto href={urlDeFoto(ruta) ?? undefined} target="_blank" rel="noreferrer" aria-label={`Ver la foto ${i + 1} en grande`} className="block overflow-hidden rounded-lg border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urlDeFoto(ruta, "pequena") ?? undefined} alt="" loading="lazy" className="aspect-square w-full object-cover transition-transform hover:scale-105" />
              </a>
            </li>
          ))}
        </ul>
        </Visor>
      </section>
    ) : null,
    sede:
      sede || club.sede_nombre ? (
        <section className="flex flex-col gap-3">
          <TituloSeccion>{palabras(club.tipo).dondeEstamos}</TituloSeccion>
          {sedeAbiertaHasta ? (
            <p className="flex items-center gap-2 border-l-4 border-primary pl-3 text-lg font-bold">
              <DoorOpen className="size-5 shrink-0 text-primary" aria-hidden="true" />
              Abierto ahora
              <span className="font-normal text-muted-foreground">· hasta las {hora(sedeAbiertaHasta)} como mucho</span>
            </p>
          ) : null}
          {club.sede_nombre ? (
            <p className="flex items-start gap-2 text-lg font-semibold">
              <MapPin className="mt-1 size-5 shrink-0 text-primary" />
              {club.sede_nombre}
            </p>
          ) : null}
          {sede ? <Mapa perezoso punto={sede} rotulo={esClub(club.tipo) ? "Sede" : "Aquí quedamos"} /> : null}
          {llegar ? (
            <>
              <p className="text-sm font-medium text-muted-foreground">Cómo llegar:</p>
              <div className="grid grid-cols-3 gap-2">
                <Button asChild variant="outline" className="h-12">
                  <a href={llegar.google} target="_blank" rel="noreferrer">Google Maps</a>
                </Button>
                <Button asChild variant="outline" className="h-12">
                  <a href={llegar.waze} target="_blank" rel="noreferrer">Waze</a>
                </Button>
                <Button asChild variant="outline" className="h-12">
                  <a href={llegar.apple} target="_blank" rel="noreferrer">Apple Maps</a>
                </Button>
              </div>
            </>
          ) : null}
        </section>
      ) : null,
    contacto: contactos.length ? (
      <section>
        <TituloSeccion id="contacto">Contacto</TituloSeccion>
        <ul className="flex flex-wrap gap-2">
          {contactos.map(({ href, texto, Icono }) => (
            <li key={href} className="max-w-full">
              <a
                href={href}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-tono/15 px-4 py-2 font-semibold break-all hover:bg-muted"
              >
                <Icono className="size-5 shrink-0 text-primary" />
                {texto}
              </a>
            </li>
          ))}
        </ul>
      </section>
    ) : null,
    unirme: (
      <section>
        <TituloSeccion id="unirme">Quiero unirme</TituloSeccion>
        <div className="canto rounded-xl p-4">
          <p className="mb-4 text-muted-foreground">
            {datos
              ? `Lo hemos rellenado con tu cuenta de Jauría: revísalo y envíalo. ${club.tipo === "grupo" ? "Quien lo lleva" : "La junta"} te escribe. Sin compromiso.`
              : `Déjanos tus datos y ${club.tipo === "grupo" ? "quien lo lleva" : "la junta"} te escribe. Sin compromiso.`}
          </p>
          <Formulario accion={pedirUnirse.bind(null, club.slug)} boton={club.tipo === "grupo" ? "Enviar" : "Enviar a la junta"}>
            {traidoPor ? <input type="hidden" name="traido_por" value={traidoPor} /> : null}
            <Campo etiqueta="Nombre" htmlFor="nombre">
              <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} defaultValue={datos?.nombre} />
            </Campo>
            <Campo etiqueta="Email" htmlFor="email">
              <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={200} defaultValue={datos?.email} />
            </Campo>
            <Campo etiqueta="Teléfono (opcional)" htmlFor="telefono">
              <Input id="telefono" name="telefono" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} defaultValue={datos?.telefono} />
            </Campo>
            <Campo etiqueta="Tu moto (opcional)" htmlFor="moto">
              <Input id="moto" name="moto" maxLength={120} defaultValue={datos?.moto} />
            </Campo>
            <Campo etiqueta="¿Algo que quieras contarnos? (opcional)" htmlFor="mensaje">
              <Textarea id="mensaje" name="mensaje" maxLength={2000} defaultValue={vengo ? `Me gustaría ir a la salida «${vengo}».` : undefined} />
            </Campo>
            <Antirrobots />
          </Formulario>
        </div>
      </section>
    ),
  };

  // En el ordenador van a la derecha: lo de actuar.
  const lateral = enLaWeb.filter((s) => LATERAL.includes(s) && apartados[s]);

  return (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="siempre-oscuro relative isolate overflow-hidden bg-background">
        {portada ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portada} alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
        ) : (
          // Sin foto propia: la portada genérica, con el color del club.
          <FondoGenerico className="absolute inset-0 -z-20" />
        )}
        {/* Velo oscuro para que el nombre se lea sobre cualquier fondo. */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/55 to-transparent" />
        <div className="aparece mx-auto max-w-2xl px-5 pt-44 pb-9 sm:pt-60 lg:max-w-6xl lg:pb-14">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={`Logo de ${club.nombre}`} className="mb-4 size-24 rounded-xl bg-background/80 object-contain p-1.5" />
          ) : null}
          <p className="rotulo text-foreground/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {[lugar, club.fundado_en ? `desde ${club.fundado_en}` : null].filter(Boolean).join(" · ")}
          </p>
          <h1 className="titular mt-3 text-5xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)] sm:text-7xl lg:max-w-4xl lg:text-8xl">{club.nombre}</h1>
          {club.lema ? <p className="mt-3 text-xl font-semibold text-foreground/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">«{club.lema}»</p> : null}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:max-w-xl">
            {destinoDelBoton ? (
              <Button asChild size="lg" className="sm:flex-1">
                <a href={destinoDelBoton}>{club.web_boton ?? "Quiero unirme"}</a>
              </Button>
            ) : null}
            {/* Con ?fuera=1 ya ha entrado con su cuenta y no es de aquí: «entrar» no le sirve de nada. */}
            {!soySocio && pedido.fuera ? null : (
            <Button asChild size="lg" variant="outline" className="sm:flex-1">
              {soySocio ? (
                <Link href={`/c/${club.slug}/inicio`}>Ir a mi {palabras(club.tipo).club}</Link>
              ) : (
                <Link href={`/entrar?club=${club.slug}`}>{club.tipo === "grupo" ? "Soy del grupo: entrar" : "Soy socio: entrar"}</Link>
              )}
            </Button>
            )}
          </div>
        </div>
      </header>
      <div aria-hidden="true" className="franjas h-2 opacity-90" />
      {cifras ? <EnCifras cifras={cifras} gente={palabras(club.tipo).Socios} /> : null}
      {completa === false || club.privado ? null : <DatosParaBuscadores club={club} logo={logo} portada={portada} salidas={((salidas ?? []) as Salida[]).filter((s) => s.oficial)} url={`${await direccionDelSitio()}/c/${club.slug}`} redes={contactos.filter((c) => c.href.startsWith("http")).map((c) => c.href)} />}

      <main
        className={
          lateral.length
            ? "mx-auto flex max-w-2xl flex-col gap-10 px-5 py-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-x-14 lg:py-12"
            : "mx-auto flex max-w-2xl flex-col gap-10 px-5 py-8 lg:max-w-3xl lg:py-12"
        }
      >
        {/*
          En el móvil, una columna en el orden que eligió el club (`order`; las dos cajas son `contents`). En el ordenador,
          dos columnas: lo que se lee a la izquierda y, a la derecha, lo de actuar (unirse, contacto, dónde estamos).
        */}
        <div className="contents lg:col-start-1 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-12">
        {/* Quien tenía la app abierta y ya no es de aquí (se fue o le dieron de baja) llega con ?fuera=1: se le explica. */}
        {pedido.fuera ? <ClubDeArranque /> : null}
        {pedido.fuera ? (
          <p role="status" style={{ order: -1 }} className="rounded-xl border border-dashed p-4 text-muted-foreground">
            Con tu cuenta no estás dentro de {club.nombre}. Para entrar (o volver, si lo dejaste), pide a{" "}
            {club.tipo === "grupo" ? "quien lleva el grupo" : "la junta"} una invitación: con tu misma cuenta entras en un momento.
          </p>
        ) : null}
        {club.privado ? (
          <p role="status" style={{ order: -1 }} className="rounded-xl border border-dashed p-4 text-muted-foreground">
            {club.tipo === "grupo" ? "Este grupo es privado" : "Este club es privado"}: esta página solo la veis quienes sois de dentro.
            Quien no lo es solo ve el nombre y que hace falta una invitación.
          </p>
        ) : null}
          {enLaWeb.map((s, i) =>
            apartados[s] && !lateral.includes(s) ? (
              <div key={s} style={{ order: i }} className="flex min-w-0 flex-col gap-10">
                {apartados[s]}
              </div>
            ) : null,
          )}
          {club.privado ? null : (
            <div style={{ order: enLaWeb.length }}>
              <Compartir url={`${await direccionDelSitio()}/c/${club.slug}`} texto={`🏍️ ${club.nombre}${club.lema ? ` · ${club.lema}` : ""}`} titulo={`Comparte ${club.nombre}`} />
            </div>
          )}
        </div>
        {lateral.length ? (
          <aside aria-label="Únete y contacto" className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-10">
            {lateral.map((s) => (
              <div key={s} style={{ order: enLaWeb.indexOf(s) }} className="flex min-w-0 flex-col gap-10">
                {apartados[s]}
              </div>
            ))}
          </aside>
        ) : null}
      </main>

      <footer className="border-t">
        <HechoConJauria />
        <Pie className="pb-6" />
      </footer>
    </div>
  );
}

/** Apartados que en el ordenador van en la columna de la derecha. */
const LATERAL: SeccionWeb[] = ["unirme", "contacto", "sede"];

/**
 * «A tu calendario»: suscribirse a las salidas abiertas del club. Google Calendar lo añade con un toque; el iPhone, el Mac
 * y Outlook abren el enlace `webcal://`. Las salidas nuevas salen solas en el calendario de quien se suscribe.
 */
function CalendarioDelClub({ calendario }: { calendario: string }) {
  const webcal = calendario.replace(/^https?:\/\//, "webcal://");
  return (
    <div className="mt-5 border-t border-tono/10 pt-4">
      <p className="font-semibold">¿No quieres perderte ninguna?</p>
      <p className="mb-3 text-muted-foreground">Lleva nuestras salidas abiertas a tu calendario: las nuevas te salen solas.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button asChild variant="outline">
          <a href={`https://calendar.google.com/calendar/render?cid=${webcal}`} target="_blank" rel="noopener noreferrer">
            <CalendarPlus />
            Google Calendar
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={webcal}>
            <CalendarPlus />
            iPhone y otros calendarios
          </a>
        </Button>
      </div>
    </div>
  );
}

/** «Rutas que hemos hecho»: las últimas rutas oficiales ya hechas, con su fecha, sus km y cuántas motos fueron. */
function RutasHechas({ rutas }: { rutas: { id: string; titulo: string; fecha: string; km: number; ruta_nombre: string | null; cartel_ruta: string | null; motos: number }[] }) {
  const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" });
  return (
    <section aria-labelledby="rutas-hechas">
      <TituloSeccion id="rutas-hechas">Rutas que hemos hecho</TituloSeccion>
      <ul className="flex flex-col divide-y divide-tono/10 border-y border-tono/10">
        {rutas.map((r) => {
          const cartel = urlDeFoto(r.cartel_ruta, "pequena");
          return (
            <li key={r.id} className="flex items-center gap-4 py-3">
              {cartel ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cartel} alt="" loading="lazy" className="size-16 shrink-0 rounded-lg object-cover" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">{mes.format(new Date(r.fecha))}</p>
                <p className="text-lg leading-snug font-bold">{r.titulo}</p>
                {r.ruta_nombre && r.ruta_nombre !== r.titulo ? <p className="truncate text-muted-foreground">{r.ruta_nombre}</p> : null}
              </div>
              <p className="shrink-0 text-right tabular-nums">
                <span className="block text-lg font-bold">{r.km.toLocaleString("es-ES")} km</span>
                <span className="text-sm text-muted-foreground">{r.motos} motos</span>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** «En cifras»: tres números grandes del último año, para que quien llega vea que el club se mueve. */
function EnCifras({ cifras, gente }: { cifras: { gente: number; salidas: number; km: number; motos: number }; gente: string }) {
  const numero = (n: number) => n.toLocaleString("es-ES");
  const datos = [
    { valor: numero(cifras.gente), texto: gente },
    { valor: numero(cifras.salidas), texto: "Salidas en un año" },
    cifras.km > 0 ? { valor: numero(cifras.km), texto: "Km en grupo" } : { valor: numero(cifras.motos), texto: "Motos rodando" },
  ];
  return (
    <section aria-label="En cifras" className="border-b border-tono/10">
      <dl className="mx-auto grid max-w-2xl grid-cols-3 divide-x divide-tono/10 px-2 py-5 lg:max-w-6xl lg:py-7">
        {datos.map((d) => (
          <div key={d.texto} className="flex flex-col-reverse items-center gap-1 px-2 text-center">
            <dt className="text-sm leading-tight text-muted-foreground">{d.texto}</dt>
            <dd className="titular text-3xl text-primary tabular-nums sm:text-4xl">{d.valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Lo que leen Google y compañía (schema.org): quién es el club, dónde está y sus salidas abiertas como eventos. Así
 * la web sale mejor al buscar «motoclub en …» y las salidas pueden salir como eventos. Solo con la web completa.
 */
function DatosParaBuscadores({ club, logo, portada, salidas, url, redes }: {
  club: NonNullable<Awaited<ReturnType<typeof clubPorSlug>>>;
  logo: string | null;
  portada: string | null;
  salidas: Salida[];
  url: string;
  redes: string[];
}) {
  // Con el sitio detrás del nombre también («Ruteros Sabinal Almería»): es como lo escribe quien lo busca.
  const otrosNombres = club.localidad && !club.nombre.toLowerCase().includes(club.localidad.toLowerCase()) ? [`${club.nombre} ${club.localidad}`] : [];
  const provincia = provinciaDe(club.provincia);
  const organizacion = {
    "@type": "SportsOrganization",
    "@id": `${url}#club`,
    name: club.nombre,
    ...(otrosNombres.length ? { alternateName: otrosNombres } : {}),
    url,
    sport: "Motociclismo",
    ...(club.descripcion || club.lema ? { description: (club.descripcion ?? club.lema ?? "").replace(/\s+/g, " ").trim().slice(0, 300) } : {}),
    ...(club.email_contacto ? { email: club.email_contacto } : {}),
    ...(club.telefono_contacto ? { telephone: club.telefono_contacto } : {}),
    ...(club.sede_lat !== null && club.sede_lon !== null
      ? { location: { "@type": "Place", ...(club.sede_nombre ? { name: club.sede_nombre } : {}), geo: { "@type": "GeoCoordinates", latitude: club.sede_lat, longitude: club.sede_lon } } }
      : {}),
    ...(club.localidad ? { areaServed: club.provincia ?? club.localidad } : {}),
    ...(logo ? { logo } : {}),
    ...(portada ? { image: portada } : {}),
    ...(club.fundado_en ? { foundingDate: String(club.fundado_en) } : {}),
    ...(club.localidad ? { address: { "@type": "PostalAddress", addressLocality: club.localidad, ...(club.provincia ? { addressRegion: club.provincia } : {}), addressCountry: "ES" } } : {}),
    ...(redes.length ? { sameAs: redes } : {}),
  };
  const eventos = salidas.map((s) => ({
    "@type": "Event",
    name: s.titulo,
    startDate: s.fecha,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: `${url}/salida/${s.id}`,
    location: {
      "@type": "Place",
      name: s.punto_encuentro || club.localidad || club.nombre,
      address: { "@type": "PostalAddress", addressLocality: club.localidad ?? undefined, addressCountry: "ES" },
      ...(s.encuentro_lat !== null && s.encuentro_lon !== null ? { geo: { "@type": "GeoCoordinates", latitude: s.encuentro_lat, longitude: s.encuentro_lon } } : {}),
    },
    organizer: { "@type": "SportsOrganization", "@id": `${url}#club`, name: club.nombre, url },
    ...(s.descripcion ? { description: s.descripcion.slice(0, 300) } : {}),
  }));
  // Las migas («Jauría › Clubes › Almería › Ruteros Sabinal»): Google las enseña en lugar de la dirección.
  const sitio = new URL(url).origin;
  const migas = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { name: "Jauría", item: `${sitio}/` },
      { name: "Clubes y grupos", item: `${sitio}/clubes` },
      ...(provincia ? [{ name: provincia.nombre, item: `${sitio}/clubes/${slugDeProvincia(provincia)}` }] : []),
      { name: club.nombre, item: url },
    ].map((m, i) => ({ "@type": "ListItem", position: i + 1, ...m })),
  };
  const datos = { "@context": "https://schema.org", "@graph": [organizacion, migas, ...eventos] };
  // Dentro de <script>: cada «<» como \u003c para que ningún texto pueda cerrarlo.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />;
}

/** Un club o grupo que la administración de Jauría ha desactivado: ni su web ni sus pantallas están, y se dice. */
function ClubPrivado({ nombre, esGrupo }: { nombre: string; esGrupo: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Simbolo className="size-14" />
      <h1 className="titular text-3xl">{nombre}</h1>
      <Card className="flex flex-col gap-3">
        <p className="text-lg">{esGrupo ? "Este grupo es privado" : "Este club es privado"}: solo lo ven quienes son de él.</p>
        <p className="text-muted-foreground">
          Para entrar hace falta una invitación de quien lo lleva. Si ya eres {esGrupo ? "del grupo" : "socio"}, entra con tu cuenta.
        </p>
      </Card>
      <Button asChild size="lg">
        <Link href="/entrar">Entrar</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <Link href="/clubes">Ver clubes y grupos de Jauría</Link>
      </Button>
    </main>
  );
}

function ClubDesactivado({ nombre, esGrupo }: { nombre: string; esGrupo: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Simbolo className="size-14" />
      <h1 className="titular text-3xl">{nombre}</h1>
      <Card className="flex flex-col gap-3">
        <p className="text-lg">
          {esGrupo ? "Este grupo" : "Este club"} no está activo ahora mismo en Jauría: su web y sus pantallas no se ven.
        </p>
        <p className="text-muted-foreground">
          Si eres {esGrupo ? "del grupo" : "socio"}, lo que tenías no se ha borrado. Si crees que es un error, escribe a{" "}
          <a href="mailto:hola@jauria.club" className="font-semibold text-foreground underline">hola@jauria.club</a>.
        </p>
      </Card>
      <Button asChild size="lg" variant="outline">
        <Link href="/clubes">Ver clubes y grupos de Jauría</Link>
      </Button>
    </main>
  );
}
