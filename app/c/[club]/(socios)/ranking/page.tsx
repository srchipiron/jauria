import { PideSerSocio } from "@/components/pide-ser-socio";
import { Medalla, Vitrina } from "@/components/medalla";
import { LOGROS, logrosConseguidos, logrosDe, vitrina } from "@/lib/logros";
import { cargarLogros } from "@/lib/logros-servidor";
import { Pestanas } from "@/components/pestanas";
import { CelebrarLogros } from "@/components/celebracion";
import { cuantos } from "@/lib/formato";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Camera, ChevronRight, Hourglass, MapPinCheck, Route, Target, Trophy, UserPlus, Users } from "lucide-react";
import { MovimientoEnLaLiga } from "@/components/manada-viva";
import { CaminoRangos } from "@/components/camino-rangos";
import { Clasificacion } from "@/components/clasificacion";
import { Compartir } from "@/components/compartir";
import { InsigniaRango } from "@/components/insignia-rango";
import { AnilloDeRango, RachaDeMeses } from "@/components/progreso-manada";
import { LigaDeClubes, Palmares, RetosDelMes, TuRival, UltimosPuntos, type Podio } from "@/components/manada-piezas";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import {
  nombreConEstrellas,
  puestoEn,
  puntosDeSalida,
  racha,
  rangoDe,
  rival,
  salidaDaPuntos,
  temporadaPorCerrar,
  type AjustesManada,
  type ClubDeLiga,
  type Movimiento,
  type Progreso,
  type Reto,
  retosParaCelebrar,
} from "@/lib/manada";
import { ajustesManada } from "@/lib/ajustes-manada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { palabras } from "@/lib/tipos";
import { tinta } from "@/lib/utils";

export const metadata: Metadata = { title: "Ranking" };

// Cómo se ganan los puntos, con los valores que tenga puestos la administración de Jauría.
const comoSeGanan = ({ puntos: p }: AjustesManada) => [
  { puntos: `+${p.salida}`, que: "por cada salida a la que vas" },
  { puntos: "+1", que: `por cada kilómetro de ruta (hasta ${p.km_tope} por salida)` },
  { puntos: `+${p.organizar}`, que: `por organizar una salida que se celebra, y +${p.por_asistente} por cada uno que va (hasta ${p.tope_asistentes} más)` },
  { puntos: `+${p.reto}`, que: "por cada reto del mes cumplido" },
  { puntos: `+${p.traer}`, que: "por traer a alguien («Trae a un amigo», en Perfil), cuando va a su primera salida" },
  { puntos: `+${p.moto_del_dia}`, que: "si tu moto es la moto del día" },
  { puntos: `+${p.puntual}`, que: "por llegar a la hora al punto de encuentro («Estoy aquí»)" },
  { puntos: `+${p.foto}`, que: `por foto en la galería (${p.fotos_por_salida} por salida)` },
  { puntos: `${p.tope_dia_libre ?? 200}`, que: "como mucho al día con rutas que no lleva quien organiza (las que se confirman con «Estoy aquí»)" },
];

const ZONA = "Europe/Madrid";
const anioDe = (d: Date) => Number(new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, year: "numeric" }).format(d));

// «Ranking»: tu rango (de por vida), tu rival y los retos del mes, la liga de la temporada (empieza a cero cada año),
// tus últimos puntos, el palmarés del club, los rangos y las insignias. Las cuentas las hace la base de datos.
export default async function LaManada({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, miClub, usuario, puede }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-4xl">Ranking</h1>
        <Vacio>El ranking es para la gente del {palabras(club.tipo).club}.</Vacio>
        <PideSerSocio slug={slug} tipo={club.tipo} rol={miClub.rol} genero={miClub.genero} />
      </>
    );
  }

  const ahora = new Date();
  const anio = anioDe(ahora);
  // Del 1 al 14 de enero, cómo ha quedado el año que acaba de terminar: el palmarés no lo tiene hasta el 15 y la liga nueva
  // está a cero, así que no se veía en ningún sitio (auditoría del 25/12/2026).
  const anioPorCerrar = temporadaPorCerrar(ahora);
  const supabase = await crearCliente();
  // Todo a la vez: las dos clasificaciones, tus retos, tus puntos, la próxima salida, el palmarés (guardado al cerrar
  // cada temporada) y la Liga de clubes.
  const [{ data: siempre }, { data: temporada }, { data: retos }, { data: movimientos }, { data: proximas }, { data: palmares }, { data: ligaDeClubes }, logros, { data: porCerrar }] =
    await Promise.all([
      supabase.rpc("manada_con_rango", { p_club: club.id }),
      supabase.rpc("manada", { p_club: club.id, p_anio: anio }),
      supabase.rpc("mis_retos", { p_club: club.id }),
      supabase.rpc("mis_puntos", { p_club: club.id, p_limite: 8 }),
      supabase
        .from("salidas")
        .select("id, titulo, ruta_km, fecha, oficial, con_organizador, fecha_puesta_en")
        .eq("club_id", club.id)
        .eq("estado", "programada")
        // Solo las oficiales dan km: la próxima que dé puntos de verdad.
        .eq("oficial", true)
        .gt("fecha", ahora.toISOString())
        .order("fecha")
        .limit(5),
      supabase.rpc("palmares_del_club", { p_club: club.id }),
      supabase.rpc("liga_clubes", { p_mes: null, p_tipo: club.tipo === "grupo" ? "grupo" : "club" }),
      cargarLogros(club.id),
      anioPorCerrar ? supabase.rpc("manada", { p_club: club.id, p_anio: anioPorCerrar }) : Promise.resolve({ data: null }),
    ]);
  const proximasIds = proximas;
  // Para «Gana puntos ahora»: a cuáles de las próximas voy, y mi última salida (para sus fotos y la moto del día).
  const hace14 = new Date(ahora.getTime() - 14 * 86_400_000).toISOString();
  const [{ data: misApuntes }, { data: ultimas }, { data: miAlta }] = await Promise.all([
    supabase.from("asistencias").select("salida_id").eq("usuario_id", usuario.id).in("salida_id", ((proximasIds ?? []) as { id: string }[]).map((x) => x.id)),
    supabase
      .from("asistencias")
      .select("salida_id, fue, salidas!inner(id, titulo, fecha, estado)")
      .eq("usuario_id", usuario.id)
      .eq("club_id", club.id)
      .gte("salidas.fecha", hace14)
      .lt("salidas.fecha", ahora.toISOString())
      .eq("salidas.estado", "programada")
      // Las que se cancelaron solas y se guardaron después no dan puntos.
      .is("salidas.recuperada_en", null)
      .order("salidas(fecha)", { ascending: false })
      .limit(3),
    // Desde cuándo está en el club: la racha no cuenta como «no saliste» los meses de antes.
    supabase.from("miembros").select("alta_en").eq("club_id", club.id).eq("usuario_id", usuario.id).maybeSingle(),
  ]);
  type Ultima = { salida_id: string; fue: boolean | null; salidas: { id: string; titulo: string; fecha: string } };
  const ultima = ((ultimas ?? []) as unknown as Ultima[]).filter((u) => u.fue !== false).sort((a, b) => b.salidas.fecha.localeCompare(a.salidas.fecha))[0] ?? null;
  const [{ count: misFotos }, { count: miVoto }] = ultima
    ? await Promise.all([
        supabase.from("salida_fotos").select("id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("autor_id", usuario.id),
        supabase.from("votos_moto_del_dia").select("salida_id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("votante_id", usuario.id),
      ])
    : [{ count: 0 }, { count: 0 }];
  const voyA = new Set(((misApuntes ?? []) as { salida_id: string }[]).map((a) => a.salida_id));

  const todos = (siempre ?? []) as Progreso[];
  const liga = (temporada ?? []) as Progreso[];
  const yo = todos.find((p) => p.usuario_id === usuario.id);
  // La próxima salida que dará puntos de verdad (en un grupo, la oficial de última hora de un miembro no los da).
  type SalidaProxima = { id: string; titulo: string; ruta_km: number | null; fecha: string; oficial: boolean; con_organizador: boolean; fecha_puesta_en: string };
  const conPuntos = ((proximas ?? []) as SalidaProxima[]).filter((s) => salidaDaPuntos(s, club.tipo));
  const proxima = conPuntos[0] ?? null;

  // El palmarés: el podio de cada temporada ya cerrada (las 5 últimas) y el fichaje del año. Lo guarda la base de datos
  // al cerrar cada temporada, con los puntos de entonces: no cambia aunque luego cambien los puntos.
  type FilaPalmares = { anio: number; puesto: number; usuario_id: string | null; nombre: string | null; mote: string | null; foto_ruta: string | null; puntos: number };
  const podios: Podio[] = [];
  for (const f of (palmares ?? []) as FilaPalmares[]) {
    let podio = podios.find((p) => p.anio === f.anio);
    if (!podio) podios.push((podio = { anio: f.anio, puestos: [], fichaje: null }));
    const quien = { usuario_id: f.usuario_id ?? "", nombre: f.nombre ?? "Antiguo miembro", mote: f.nombre ? f.mote : null, foto_ruta: f.foto_ruta, puntos: f.puntos };
    if (f.puesto === 0) podio.fichaje = quien;
    else podio.puestos.push(quien);
  }

  const progreso = yo ? rangoDe(yo.puntos, aj, yo.rango_max) : null;
  const meses = yo ? racha(yo.meses, ahora) : 0;
  // Tu puesto entre todos (empatados, el mismo puesto).
  const miPuestoSiempre = yo ? 1 + todos.filter((p) => p.puntos > yo.puntos).length : 0;
  // Primero las conseguidas; después las que faltan, de la más cerca a la más lejos (la meta a la vista engancha).
  // Mis logros: la vitrina y los que tengo más cerca de conseguir (la meta a la vista engancha).
  const misDatos = logros.todos.find((d) => d.usuario_id === usuario.id) ?? null;
  const misLogros = misDatos ? logrosDe(misDatos) : [];
  const miVitrina = vitrina(misLogros, logros.elegidos.get(usuario.id), logros.rz);
  const casiLos = misLogros
    .filter((l) => !l.tiene && !l.oculta && l.n > 0 && l.nivel !== "unica")
    .sort((a, b) => b.n / b.meta - a.n / a.meta)
    .slice(0, 3);
  const miRival = rival(liga, usuario.id);
  const porRango = new Map<number, number>();
  for (const p of todos) porRango.set(rangoDe(p.puntos, aj, p.rango_max).actual.nivel, (porRango.get(rangoDe(p.puntos, aj, p.rango_max).actual.nivel) ?? 0) + 1);
  const kmMedios = yo && yo.rutas ? Math.min(aj.puntos.km_tope, yo.km / yo.rutas) : 60;
  const nombreMes = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, month: "long" }).format(ahora);
  // Lo que queda de temporada: hasta el 31 de diciembre.
  // Días que quedan después de hoy (en hora peninsular): el 31 de diciembre es «último día».
  const [, mesHoy, diaHoy] = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(ahora).split("-").map(Number) as [number, number, number];
  const diasQuedan = Math.round((Date.UTC(anio, 11, 31) - Date.UTC(anio, mesHoy - 1, diaHoy)) / 86_400_000);

  // «Gana puntos ahora»: lo que puedes hacer ya, con lo que da cada cosa y el botón para hacerlo.
  const dia = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, weekday: "short", day: "numeric" });
  const retosPendientes = ((retos ?? []) as Reto[]).filter((r) => r.n < r.meta).length;
  const acciones: { Icono: typeof Route; texto: string; puntos: string; href: string }[] = [];
  for (const s of conPuntos.filter((x) => !voyA.has(x.id)).slice(0, 2)) {
    acciones.push({ Icono: Route, texto: `Apúntate a «${s.titulo}» (${dia.format(new Date(s.fecha))})`, puntos: `+${puntosDeSalida(s.ruta_km, aj, !s.con_organizador)}`, href: `/c/${slug}/salidas/${s.id}` });
  }
  const voyALaProxima = conPuntos.find((x) => voyA.has(x.id));
  if (voyALaProxima) {
    acciones.push({ Icono: MapPinCheck, texto: `Llega antes de la hora a «${voyALaProxima.titulo}» y pulsa «Estoy aquí»`, puntos: `+${aj.puntos.puntual}`, href: `/c/${slug}/salidas/${voyALaProxima.id}` });
  }
  if (ultima && (misFotos ?? 0) < aj.puntos.fotos_por_salida) {
    acciones.push({ Icono: Camera, texto: `Sube tus fotos de «${ultima.salidas.titulo}»`, puntos: `+${aj.puntos.foto} c/u`, href: `/c/${slug}/salidas/${ultima.salida_id}` });
  }
  if (ultima && !miVoto) {
    acciones.push({ Icono: Trophy, texto: `Vota la moto del día de «${ultima.salidas.titulo}»`, puntos: "reto", href: `/c/${slug}/salidas/${ultima.salida_id}` });
  }
  if (retosPendientes) {
    acciones.push({ Icono: Target, texto: retosPendientes === 1 ? "Te queda 1 reto del mes" : `Te quedan ${retosPendientes} retos del mes`, puntos: `+${aj.puntos.reto} c/u`, href: "#retos" });
  }
  if (puede("salidas.organizar") || puede("salidas.proponer")) {
    acciones.push({ Icono: Users, texto: "Organiza una salida y que vaya gente", puntos: `+${aj.puntos.organizar}`, href: `/c/${slug}/salidas/nueva` });
  }
  acciones.push({ Icono: UserPlus, texto: "Trae a un amigo: cuando vaya a su primera salida", puntos: `+${aj.puntos.traer}`, href: `/c/${slug}/perfil#trae` });
  // Quienes te llevan ventaja en la liga de este año (para «te ha adelantado…»).
  const conPuntosLiga = liga.filter((p) => p.puntos > 0 || p.usuario_id === usuario.id);
  const miSitio = conPuntosLiga.findIndex((p) => p.usuario_id === usuario.id);
  const miPuesto = miSitio < 0 ? 0 : puestoEn(conPuntosLiga, miSitio);
  const misPuntosLiga = conPuntosLiga[miSitio]?.puntos ?? 0;
  const delanteEnLiga = conPuntosLiga.slice(0, Math.max(0, miPuesto - 1)).map((p) => ({ id: p.usuario_id, nombre: p.mote?.trim() || p.nombre, puntos: p.puntos }));

  return (
    <>
      {yo ? <CelebrarLogros clave={`retos:${club.id}:${usuario.id}`} logros={retosParaCelebrar((retos ?? []) as Reto[], new Date().toISOString().slice(0, 7))} /> : null}
      {misDatos ? <CelebrarLogros clave={`logros2:${club.id}:${usuario.id}`} logros={logrosConseguidos(misDatos)} /> : null}
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        {palabras(club.tipo).Socios}
      </Link>

      <h1 className="titular text-4xl">Ranking</h1>

      {miPuesto > 0 ? <MovimientoEnLaLiga clave={`${club.id}:${anio}`} puesto={miPuesto} delante={delanteEnLiga} misPuntos={misPuntosLiga} /> : null}

      {/* Tres pestañas para no tener que bajar tanto: lo tuyo, la clasificación y las reglas (se cambia en el propio
          móvil, sin recargar). El ancla #retos abre «Tú» y baja hasta los retos. */}
      <Pestanas
        etiqueta="Ranking"
        pestanas={[
          {
            id: "tu",
            titulo: "Tú",
            anclas: ["retos"],
            contenido: (
              <>
      {/* En el ordenador, tu rango y cómo ganar puntos a la izquierda; retos, últimos puntos y logros a la derecha. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          {yo && progreso ? (
            // Tu rango: el anillo que se llena hasta el siguiente con tus puntos en medio, el escudo y el rango al lado, tu
            // racha en cuadritos y tres cifras. Todo sale de la clasificación que ya calcula la base de datos.
            <section className="aparece canto relative overflow-hidden rounded-xl border-t-4 p-5" style={{ borderTopColor: progreso.actual.color }}>
              <div className="flex items-center gap-4">
                <AnilloDeRango puntos={yo.puntos} hasta={yo.puntos + progreso.faltan} avance={progreso.avance} color={progreso.actual.color} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <InsigniaRango rango={progreso.actual} className="size-10 shrink-0 drop-shadow-none" />
                    <p className="text-muted-foreground">Nivel {progreso.actual.nivel}</p>
                  </div>
                  <p className="titular mt-1 text-[1.65rem] leading-none sm:text-4xl" style={tinta(progreso.actual.color)}>
                    {nombreConEstrellas(progreso.actual.nombre, progreso.estrellas)}
                  </p>
                  <p className="mt-1 leading-snug">
                    {progreso.siguiente ? (
                      <>
                        {cuantos(progreso.faltan, "punto", "puntos")} para <strong style={tinta(progreso.siguiente.color)}>{progreso.siguiente.nombre}</strong>
                      </>
                    ) : (
                      <>
                        {cuantos(progreso.faltan, "punto", "puntos")} para tu {progreso.estrellas ? "siguiente" : "primera"} estrella ★
                      </>
                    )}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-foreground/85">{progreso.actual.lema}</p>

              <RachaDeMeses meses={yo.meses} seguidos={meses} hoy={ahora} desde={(miAlta as { alta_en: string } | null)?.alta_en ?? null} />

              {/* Las cifras en fila, separadas por rayas finas: sin tres cajitas iguales. */}
              <dl className="mt-5 grid grid-cols-3 divide-x divide-tono/10 border-y border-tono/10 text-center">
                {[
                  { valor: yo.rutas.toLocaleString("es-ES"), texto: yo.rutas === 1 ? "salida" : "salidas" },
                  { valor: yo.km.toLocaleString("es-ES"), texto: "km" },
                  // El puesto en la clasificación de siempre (la misma de los puntos y el rango); sin puntos, los retos.
                  yo.puntos > 0
                    ? { valor: `${miPuestoSiempre}.º`, texto: `del ${palabras(club.tipo).club}` }
                    : { valor: String(yo.retos), texto: yo.retos === 1 ? "reto" : "retos" },
                ].map((d) => (
                  <div key={d.texto} className="py-3">
                    <dt className="sr-only">{d.texto}</dt>
                    <dd className="font-titular text-2xl font-black tabular-nums">{d.valor}</dd>
                    <dd className="text-sm text-muted-foreground">{d.texto}</dd>
                  </div>
                ))}
              </dl>

              {/* Presumir de rango: una página pública con el rango y el club (sin tu nombre) que invita a unirse. */}
              <div className="mt-5">
                <Compartir
                  url={`${await direccionDelSitio()}/c/${slug}/rango/${progreso.actual.nivel}`}
                  texto={`🐺 Ya soy ${progreso.actual.nombre} en la manada de ${club.nombre}. ¿Te vienes a rodar?`}
                  titulo="Presume de rango"
                />
              </div>
            </section>
          ) : null}

          <section>
            <TituloSeccion>Gana puntos ahora</TituloSeccion>
            {/* Lista con rayas: qué hacer a la izquierda y lo que da a la derecha, grande. Sin cajas, iconos ni pastillas. */}
            <ul className="flex flex-col border-t border-tono/10">
              {acciones.slice(0, 5).map((a) => (
                <li key={a.texto} className="border-b border-tono/10">
                  <Link href={a.href} className="group flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1 leading-snug font-semibold group-hover:text-primary">{a.texto}</span>
                    <span className="shrink-0 font-titular text-xl font-black whitespace-nowrap text-primary tabular-nums">{a.puntos}</span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {miRival ? (
            <TuRival
              slug={slug}
              anio={anio}
              r={miRival}
              proxima={proxima ? { titulo: proxima.titulo as string, puntos: puntosDeSalida(proxima.ruta_km as number | null, aj, proxima.con_organizador === false) } : null}
            />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {(retos ?? []).length ? (
            <div id="retos" className="scroll-mt-20">
              <RetosDelMes retos={retos as Reto[]} mes={nombreMes} puntosPorReto={aj.puntos.reto} />
            </div>
          ) : null}
          {(movimientos ?? []).length ? (
            <section>
              <TituloSeccion>Tus últimos puntos</TituloSeccion>
              <UltimosPuntos movimientos={movimientos as Movimiento[]} />
              <Link href={`/c/${slug}/ranking/historial`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary">
                Ver todo tu historial de puntos
              </Link>
            </section>
          ) : null}
          {misDatos ? (
            <section>
              <TituloSeccion>Tus logros</TituloSeccion>
              <div className="flex flex-col gap-4">
                <Vitrina logros={miVitrina} vacio="Todavía no tienes logros: ve a tu primera salida y estrenarás el primero." />
                {casiLos.length ? (
                  <div>
                    <p className="rotulo mb-2">Te falta poco</p>
                    <ul className="flex flex-col gap-2">
                      {casiLos.map((l) => (
                        <li key={l.clave} className="flex items-center gap-3">
                          <Medalla nivel={l.nivel} emoji={l.emoji} tiene={false} className="size-11 text-sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block leading-tight font-semibold">{l.nombre}</span>
                            <span className="mt-1 flex items-center gap-2">
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round((l.n / l.meta) * 100))}%` }} />
                              </span>
                              <span className="text-xs font-bold tabular-nums">
                                {Math.min(l.n, l.meta).toLocaleString("es-ES")}/{l.meta.toLocaleString("es-ES")}
                              </span>
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <Link href={`/c/${slug}/logros`} className="flex min-h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">
                  Ver todos mis logros ({misLogros.filter((l) => l.tiene).length} de {LOGROS.length})
                </Link>
              </div>
            </section>
          ) : null}
        </div>
      </div>
              </>
            ),
          },
          {
            id: "clasificacion",
            titulo: "Clasificación",
            contenido: (
              <>
      <section>
        <TituloSeccion>Liga {anio}</TituloSeccion>
        <p className="-mt-2 mb-3 flex items-center gap-2 text-muted-foreground">
          <Hourglass className="size-4 shrink-0" />
          {diasQuedan
            ? `Quedan ${diasQuedan} ${diasQuedan === 1 ? "día" : "días"}. El 1 de enero empieza otra a cero, y el podio de esta sale en el palmarés el 15 de enero.`
            : "Último día de la temporada. Mañana verás aquí cómo ha quedado, y el podio sale en el palmarés el 15 de enero."}
        </p>
        <Clasificacion slug={slug} yo={usuario.id} anio={anio} temporada={liga} siempre={todos} ajustes={aj} />
      </section>

      {anioPorCerrar && ((porCerrar ?? []) as Progreso[]).some((p) => p.puntos > 0) ? (
        <section>
          <TituloSeccion>Así ha quedado {anioPorCerrar}</TituloSeccion>
          <p className="-mt-2 mb-3 text-muted-foreground">
            Aún puede cambiar algo: hasta el 14 de enero se puede pasar la lista de las últimas salidas de diciembre. El 15 el podio pasa al palmarés.
          </p>
          <Clasificacion slug={slug} yo={usuario.id} anio={anioPorCerrar} temporada={porCerrar as Progreso[]} siempre={todos} ajustes={aj} soloTemporada />
          <Link href={`/c/${slug}/resumen/${anioPorCerrar}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary">
            Ver el resumen de {anioPorCerrar}
          </Link>
        </section>
      ) : null}

      {/* Clubes contra clubes y grupos contra grupos. Con uno solo no hay liga: se invita a traer a otro. */}
      <section>
        <TituloSeccion>{club.tipo === "grupo" ? "Liga de Grupos" : "Liga de Clubes"} de {nombreMes}</TituloSeccion>
        {(ligaDeClubes ?? []).length >= 2 ? (
          <>
            <p className="-mt-2 mb-3 text-muted-foreground">
              {club.tipo === "grupo" ? "Los grupos" : "Los clubes"} de Jauría por kilómetros por cabeza este mes. Cada salida oficial suma para el tuyo.
            </p>
            <LigaDeClubes clubes={ligaDeClubes as ClubDeLiga[]} mio={slug} />
          </>
        ) : (
          <p className="-mt-2 text-muted-foreground">
            La {club.tipo === "grupo" ? "Liga de Grupos" : "Liga de Clubes"} arranca cuando haya al menos dos {club.tipo === "grupo" ? "grupos" : "clubes"} rodando
            este mes. ¿Conoces {club.tipo === "grupo" ? "otro grupo" : "otro club"}? Que se apunte en{" "}
            <Link href="/crear" className="font-semibold underline">jauria.club/crear</Link>.
          </p>
        )}
      </section>
      {podios.length ? (
        <section>
          <TituloSeccion>Palmarés del {palabras(club.tipo).club}</TituloSeccion>
          <Palmares slug={slug} podios={podios} yo={usuario.id} />
        </section>
      ) : null}
              </>
            ),
          },
          {
            id: "reglas",
            titulo: "Reglas",
            contenido: (
              <>
      <section>
        <TituloSeccion>Los {aj.rangos.length} rangos de la manada</TituloSeccion>
        <p className="-mt-2 mb-3 text-muted-foreground">Tuyos para siempre: nunca se pierden. Pasado Leyenda, una estrella cada {aj.puntos.estrella.toLocaleString("es-ES")} puntos.</p>
        <CaminoRangos puntos={yo?.puntos ?? 0} porRango={porRango} kmMedios={kmMedios} ajustes={aj} />
      </section>
      <section>
        <TituloSeccion>Cómo se ganan puntos</TituloSeccion>
        <ul className="divide-y divide-tono/10 border-y border-tono/10">
          {comoSeGanan(aj).map((c) => (
            <li key={c.que} className="flex items-center gap-4 px-1 py-3">
              <span className="w-16 shrink-0 font-titular text-2xl font-black text-primary tabular-nums">{c.puntos}</span>
              <span>{c.que}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-muted-foreground">
          Cuentan las salidas oficiales ya celebradas (y las rutas libres que se hacen oficiales o donde 3 marcan «Estoy aquí»); si se pasa lista, solo quien fue de verdad. Aquí nunca se premia la velocidad: se premia salir.
        </p>
      </section>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
