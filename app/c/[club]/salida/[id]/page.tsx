import { Visor } from "@/components/visor-de-fotos";
import type { Metadata } from "next";
import Link from "next/link";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { BloqueInscripcion } from "@/components/inscripcion";
import { COLUMNAS_CONFIG_INSCRIPCION, type ConfigInscripcion, type EstadoInscripcion } from "@/lib/inscripciones";
import { ArrowLeft, Bike, CalendarDays, CalendarPlus, Clock, Euro, Gauge, MapPin, Route, Users, Utensils } from "lucide-react";
import { Compartir } from "@/components/compartir";
import { FondoGenerico } from "@/components/fondo-generico";
import { Mapa } from "@/components/mapa";
import { Pie } from "@/components/pie";
import { Texto } from "@/components/texto";
import { Button } from "@/components/ui/button";
import { Formulario } from "@/components/formulario";
import { irASalidaAbierta } from "@/lib/acciones-entre-clubes";
import { guardarRuta, quitarRutaGuardada } from "@/lib/acciones-rutas";
import { curvasDe } from "@/lib/curvas";
import { urlDeFoto } from "@/lib/fotos";
import { fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { enlacesParaLlegar, leerRuta, type Punto } from "@/lib/gpx";
import { clubPorSlug, direccionDelSitio, misClubes, misDatosParaRellenar, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { proximaVez } from "@/lib/rutas-guardadas";
import { DIFICULTADES, ES_UUID, listaDeTipos, type TipoMoto } from "@/lib/tipos";

type Props = { params: Promise<{ club: string; id: string }> };

type SalidaPublica = {
  id: string;
  titulo: string;
  descripcion: string | null;
  fecha: string;
  punto_encuentro: string;
  plazas: number | null;
  apuntados: number;
  estado: string;
  encuentro_lat: number | null;
  encuentro_lon: number | null;
  ruta: unknown;
  ruta_km: number | null;
  cartel_ruta: string | null;
  comida: string | null;
  precio: string | null;
  dificultad: string | null;
  tipos_moto: TipoMoto[];
  oficial: boolean;
} & ConfigInscripcion;

const COLUMNAS =
  "id, titulo, descripcion, fecha, punto_encuentro, plazas, apuntados, estado, encuentro_lat, encuentro_lon, ruta, ruta_km, cartel_ruta, comida, precio, dificultad, tipos_moto, oficial, " + COLUMNAS_CONFIG_INSCRIPCION;

// Solo las salidas abiertas tienen página pública (lo decide la base de datos: sin sesión no se lee ninguna otra).
// Con `cache`: la página y su título piden lo mismo una sola vez.
const cargar = cache(async function cargar(slug: string, id: string) {
  if (!ES_UUID.test(id)) return null;
  const club = await clubPorSlug(slug);
  if (!club) return null;
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").select(COLUMNAS).eq("id", id).eq("club_id", club.id).eq("abierta", true).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { club, salida: data as unknown as SalidaPublica } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { club: slug, id } = await params;
  const cargado = await cargar(slug, id);
  if (!cargado) return {};
  const { club, salida } = cargado;
  const descripcion = `${fechaLarga(salida.fecha)} · ${hora(salida.fecha)} h · ${salida.punto_encuentro}. Salida abierta de ${club.nombre}: ¡vente!`;
  // La imagen de la vista previa la pone `opengraph-image.tsx` de esta misma carpeta.
  return {
    title: `${salida.titulo} · ${club.nombre}`,
    description: descripcion,
    alternates: { canonical: `/c/${slug}/salida/${id}` },
    openGraph: { title: salida.titulo, description: descripcion, type: "website" },
  };
}

// Página pública de una salida abierta: la que se comparte en Facebook, en WhatsApp o donde sea. Quien no es del club
// ve todo lo que necesita para venir y cómo pedir unirse; quien es del club pasa a la salida de dentro.
export default async function SalidaAbierta({ params }: Props) {
  const { club: slug, id } = await params;
  const cargado = await cargar(slug, id);
  if (!cargado) {
    // No es una salida abierta (o no existe). Si quien mira es del club, pasa a la de dentro, que decide si la ve.
    const suClub = ES_UUID.test(id) ? await clubPorSlug(slug) : null;
    if (suClub && (await misClubes()).some((c) => c.club_id === suClub.id)) redirect(`/c/${slug}/salidas/${id}`);
    notFound();
  }
  const { club, salida } = cargado;
  const [mios, usuario] = await Promise.all([misClubes(), usuarioActual()]);
  if (mios.some((c) => c.club_id === club.id)) redirect(`/c/${slug}/salidas/${id}`);
  // Con cuenta en otro club o grupo donde puede crear o proponer salidas: «Hacerla con…» lleva esta ruta a una salida nueva suya.
  const paraHacerla = mios.filter((c) => c.permisos.includes("salidas.organizar") || c.permisos.includes("salidas.proponer"));
  const sinSesion = !usuario;
  // Quien ya está en otro club o grupo se apunta aquí mismo, de un toque (migración 175). Con inscripción, su formulario.
  const paraIr = salida.oficial && !salida.inscripcion ? mios.filter((c) => c.permisos.includes("salidas.apuntarse")) : [];

  const supabase = await crearCliente();
  const pasada = new Date(salida.fecha).getTime() < Date.now() - 12 * 60 * 60 * 1000;
  const cancelada = salida.estado === "cancelada";
  // A la vez: si la tengo guardada (migración 164; solo veo las mías), cómo va mi inscripción, la próxima con el mismo
  // nombre si esta ya se hizo, y mis datos para el formulario (sin sesión, vacío; con cuenta de otro club, relleno).
  const [{ data: guardada }, { data: estadoData }, otraVez, sitio, misDatos] = await Promise.all([
    sinSesion ? { data: null } : supabase.from("rutas_guardadas").select("salida_id").eq("salida_id", id).maybeSingle(),
    supabase.rpc("inscripcion_estado", { p_salida: id }).maybeSingle(),
    pasada || cancelada ? proximaVez(supabase, club.id, salida.titulo, id, true) : null,
    direccionDelSitio(),
    misDatosParaRellenar(),
  ]);
  const estadoInscripcion = estadoData as EstadoInscripcion | null;
  const voy = !sinSesion && !salida.inscripcion && Boolean(estadoInscripcion?.mia);
  // Cuentan también los de otros clubes, que van como inscripciones (con tope de plazas, `ocupadas` ya los suma a todos).
  const van = salida.inscripcion || !estadoInscripcion ? salida.apuntados : salida.plazas === null ? salida.apuntados + estadoInscripcion.ocupadas : estadoInscripcion.ocupadas;
  const llena = salida.plazas !== null && van >= salida.plazas;
  const cartel = urlDeFoto(salida.cartel_ruta);
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const punto: Punto | null = salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null;
  const ruta = leerRuta(salida.ruta);
  const curvas = ruta ? curvasDe(ruta) : null;
  const llegar = punto ? enlacesParaLlegar(punto) : null;
  const enlace = `${sitio}/c/${slug}/salida/${id}`;
  const dificultad = DIFICULTADES.find((d) => d.valor === salida.dificultad)?.nombre;
  const datos = [
    { Icono: CalendarDays, texto: fechaLarga(salida.fecha) },
    { Icono: Clock, texto: `${hora(salida.fecha)} h` },
    { Icono: MapPin, texto: salida.punto_encuentro },
    salida.ruta_km ? { Icono: Route, texto: `${Number(salida.ruta_km).toLocaleString("es-ES")} km de ruta${curvas ? `, con ${curvas.nombre}` : ""}` } : null,
    { Icono: Users, texto: textoPlazas(van, salida.plazas) },
    dificultad ? { Icono: Gauge, texto: `Dificultad: ${dificultad}` } : null,
    // Quien mira desde fuera ve antes de apuntarse si su moto vale (antes solo lo decía la página de dentro).
    salida.tipos_moto.length > 0 ? { Icono: Bike, texto: `Solo ${listaDeTipos(salida.tipos_moto)}` } : null,
    salida.comida ? { Icono: Utensils, texto: salida.comida } : null,
    salida.precio ? { Icono: Euro, texto: salida.precio } : null,
  ].filter(Boolean) as { Icono: typeof Clock; texto: string }[];

  // Tras entrar, de vuelta aquí: a quien es del club esta misma página le lleva a la salida por dentro, y a quien no, le
  // deja el formulario relleno.
  const entrarYVolver = `/entrar?club=${slug}&siguiente=${encodeURIComponent(`/c/${slug}/salida/${id}`)}`;

  return (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="siempre-oscuro relative isolate overflow-hidden bg-background">
        {cartel ? (
          // De fondo y difuminado basta la pequeña (720 px): la grande (hasta 2048 px) llega con el cartel de abajo.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={urlDeFoto(salida.cartel_ruta, "pequena")!} alt="" className="absolute inset-0 -z-20 size-full scale-110 object-cover blur-md" />
        ) : (
          <FondoGenerico className="absolute inset-0 -z-20" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/70 to-background/10" />
        <div className="mx-auto max-w-2xl px-5 pt-6 pb-8 lg:max-w-6xl">
          <Link href={`/c/${slug}`} className="inline-flex items-center gap-2 rounded-full bg-background/60 px-3 py-1.5 font-semibold backdrop-blur">
            <ArrowLeft className="size-5" />
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-6 rounded object-contain" />
            ) : null}
            {club.nombre}
          </Link>
          <p className="rotulo mt-28 border-l-4 border-primary pl-2 text-foreground">
            {cancelada ? "Cancelada" : pasada ? "Ya se celebró" : "Salida abierta · puede venir quien quiera"}
          </p>
          <h1 className="titular mt-3 text-5xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]">{salida.titulo}</h1>
        </div>
      </header>
      <div aria-hidden="true" className="franjas h-2 opacity-90" />

      {/* En el ordenador, dos columnas: a la izquierda los datos y apuntarse; a la derecha el mapa grande, quieto al bajar.
          En el móvil, el orden de siempre (el mapa, tras la descripción). */}
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10">
        <div className="flex flex-col gap-8 lg:col-start-1">
          {cartel ? (
            // El cartel entero y a la vista: de fondo de la cabecera apenas se ve (va tapado y recortado).
            <Visor>
              <a data-foto href={cartel} target="_blank" rel="noreferrer" className="aparece block overflow-hidden rounded-2xl border border-primary/40 bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cartel} alt={`Cartel de ${salida.titulo}`} className="mx-auto max-h-[85vh] w-full object-contain" />
                <span className="block py-2 text-center text-sm text-muted-foreground">Toca el cartel para verlo en grande</span>
              </a>
            </Visor>
          ) : null}
          {otraVez ? (
            <Link
              href={`/c/${slug}/salida/${otraVez.id}`}
              className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-primary p-4 text-lg font-semibold"
            >
              <CalendarDays className="size-6 shrink-0 text-primary" />
              <span>
                ¡La vuelven a hacer! El {fechaLarga(otraVez.fecha)} a las {hora(otraVez.fecha)} h. <span className="text-primary underline underline-offset-2">Apúntate a esa</span>
              </span>
            </Link>
          ) : null}
          {salida.oficial ? null : (
            <p className="border-l-4 border-amber-400 py-2 pl-4 text-lg">
              <strong className="text-amber-300">Ruta libre, no oficial.</strong> La propone un {club.tipo === "grupo" ? "miembro" : "socio"} por su cuenta: {club.nombre} no la organiza ni se hace
              responsable. Cada uno va bajo su propia responsabilidad.
            </p>
          )}
          <ul className="canto grid gap-3 rounded-2xl p-5 text-lg">
            {datos.map(({ Icono, texto }) => (
              <li key={texto} className="flex items-start gap-3">
                <Icono className="mt-0.5 size-6 shrink-0 text-primary" />
                <span className="first-letter:uppercase">{texto}</span>
              </li>
            ))}
          </ul>

          {salida.inscripcion && estadoInscripcion && !cancelada && !pasada ? (
            <section id="inscripcion">
              <h2 className="mb-3 text-xl font-bold">Inscripción</h2>
              {misDatos ? null : (
                // Quien abre el enlace desde WhatsApp lo ve en el navegador de WhatsApp, sin su sesión: que no crea que tiene
                // que volver a escribir sus datos si ya tiene cuenta.
                <p className="mb-4 text-muted-foreground">
                  ¿Ya tienes cuenta en Jauría?{" "}
                  <Link href={entrarYVolver} className="font-semibold text-primary">
                    Entra con ella
                  </Link>{" "}
                  y no tendrás que escribir tus datos.
                </p>
              )}
              <BloqueInscripcion slug={slug} salidaId={id} config={salida} estado={estadoInscripcion} deFuera datos={misDatos} />
            </section>
          ) : null}

          {!cancelada && !pasada ? (
            <section className="flex flex-col gap-3">
              {voy ? (
                <>
                  <p role="status" className="border-l-4 border-exito py-1 pl-4 text-lg">
                    <strong>Vas.</strong> {club.nombre} te tiene en su lista. Quedáis en el punto de encuentro.
                  </p>
                  <Formulario accion={irASalidaAbierta.bind(null, slug, id, null)} boton="Ya no voy" variante="outline" confirmar="¿Te borras de esta salida?" />
                </>
              ) : paraIr.length ? (
                llena ? (
                  <p className="text-lg font-semibold">Ya no quedan plazas.</p>
                ) : (
                  <>
                    {paraIr.map((c) => (
                      <Formulario
                        key={c.club_id}
                        accion={irASalidaAbierta.bind(null, slug, id, c.club_id)}
                        boton={paraIr.length === 1 ? "Voy" : `Voy con ${c.nombre}`}
                        tamano="lg"
                      />
                    ))}
                    <p className="text-muted-foreground">Quien la organiza verá tu nombre, tu moto y de qué club o grupo vienes. Te puedes borrar cuando quieras.</p>
                    <Link href={`/c/${slug}#unirme`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary">
                      Quiero entrar en {club.nombre}
                    </Link>
                  </>
                )
              ) : salida.inscripcion ? null : (
                <Button asChild size="lg" className="h-16 text-xl">
                  <Link href={`/c/${slug}?vengo=${encodeURIComponent(salida.titulo)}#unirme`}>Quiero ir</Link>
                </Button>
              )}
              {/* Con sesión ya se sabe que no es de aquí (a los de dentro se les pasa a la salida de dentro): sin este botón,
                  que le llevaba al inicio de su propio club (auditoría completa del 17/12/2026). */}
              {sinSesion ? (
                <Button asChild variant="outline" size="lg">
                  <Link href={entrarYVolver}>Ya tengo cuenta: entrar y apuntarme</Link>
                </Button>
              ) : null}
            </section>
          ) : null}

          {salida.descripcion ? <Texto className="text-lg">{salida.descripcion}</Texto> : null}

          {ruta && paraHacerla.length ? (
            <section className="flex flex-col gap-3" aria-labelledby="hacerla">
              <div>
                <h2 id="hacerla" className="text-xl font-bold">
                  ¿Os gusta esta ruta?
                </h2>
                <p className="text-muted-foreground">Prepara una salida con este mismo trazado: va puesto en el mapa y tú eliges el día y dónde quedáis.</p>
              </div>
              {paraHacerla.map((c) => (
                <Button key={c.club_id} asChild variant="outline" size="lg" className="h-auto min-h-12 whitespace-normal py-2">
                  <Link href={`/c/${c.slug}/salidas/nueva?ruta=${id}`}>
                    <Route />
                    Hacerla con {c.nombre}
                  </Link>
                </Button>
              ))}
            </section>
          ) : null}

          {/* Con cuenta: guardarla para otro día. Sale en «Rutas abiertas», arriba, en «Tus rutas guardadas». */}
          {ruta && !sinSesion ? (
            guardada ? (
              <div className="flex flex-wrap items-center gap-3 border-l-4 border-primary py-1 pl-3">
                <p className="flex-1 basis-48">La tienes guardada: sale arriba en «Rutas abiertas».</p>
                <Formulario accion={quitarRutaGuardada.bind(null, slug, id)} boton="Quitar de guardadas" variante="ghost" tamano="sm" />
              </div>
            ) : (
              <Formulario accion={guardarRuta.bind(null, slug, id)} boton="Guardar para hacerla otro día" variante="outline" tamano="lg" vaciar={false} />
            )
          ) : null}

          {/* Sin cuenta y ya pasada (a la que viene se apunta arriba): quien tiene club en Jauría entra y vuelve aquí, donde ya
              le sale «Hacerla con…»; quien no, puede montar el suyo. */}
          {ruta && pasada && sinSesion ? (
            <section className="flex flex-col gap-3" aria-labelledby="hacerla">
              <div>
                <h2 id="hacerla" className="text-xl font-bold">
                  ¿Os gusta esta ruta?
                </h2>
                <p className="text-muted-foreground">Si tenéis club o grupo en Jauría, entra y prepara con el tuyo una salida con este mismo trazado, ya puesto en el mapa.</p>
              </div>
              <Button asChild variant="outline" size="lg" className="h-auto min-h-14 py-2 text-center whitespace-normal">
                <Link href={`/entrar?siguiente=${encodeURIComponent(`/c/${slug}/salida/${id}`)}`}>Entrar para hacerla con mi club o grupo</Link>
              </Button>
              <p className="text-muted-foreground">
                ¿Aún no tenéis?{" "}
                <Link href="/crear" className="font-semibold text-primary">
                  Crea vuestro club o grupo
                </Link>
                , es gratis.
              </p>
            </section>
          ) : null}
        </div>

        {punto || ruta ? (
          <section className="flex flex-col gap-3 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Mapa perezoso punto={punto} ruta={ruta} className="lg:h-[min(calc(100dvh-8rem),40rem)]" />
            {llegar ? (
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
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-col gap-8 empty:hidden lg:col-start-1">
          {!cancelada && !pasada ? (
            <Button asChild variant="outline" size="lg">
              <a href={`/c/${club.slug}/salida/${salida.id}/salida.ics`} download>
                <CalendarPlus />
                Añadir a mi calendario
              </a>
            </Button>
          ) : null}

          {!cancelada && !pasada ? <Compartir url={enlace} texto={`🏍️ ${salida.titulo} · ${fechaLarga(salida.fecha)}, ${hora(salida.fecha)} h`} titulo="Avisa a tus amigos" /> : null}
        </div>
      </main>

      <footer className="border-t">
        <HechoConJauria />
        <Pie className="pb-6" />
      </footer>
    </div>
  );
}

/** La próxima salida abierta del mismo club con el mismo nombre (sin contar mayúsculas), si la vuelven a hacer. */
