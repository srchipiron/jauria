import { cuantos } from "@/lib/formato";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Flame, Hourglass } from "lucide-react";
import { CaminoRangos } from "@/components/camino-rangos";
import { Clasificacion } from "@/components/clasificacion";
import { Compartir } from "@/components/compartir";
import { InsigniaRango } from "@/components/insignia-rango";
import { LigaDeClubes, Palmares, RetosDelMes, TuRival, UltimosPuntos, type Podio } from "@/components/manada-piezas";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import {
  insignias,
  nombreConEstrellas,
  puntosDeSalida,
  racha,
  rangoDe,
  rival,
  salidaDaPuntos,
  type AjustesManada,
  type ClubDeLiga,
  type Movimiento,
  type Progreso,
  type Reto,
} from "@/lib/manada";
import { ajustesManada } from "@/lib/ajustes-manada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { palabras } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "La Manada" };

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
];

const ZONA = "Europe/Madrid";
const anioDe = (d: Date) => Number(new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, year: "numeric" }).format(d));

// «La Manada»: tu rango (de por vida), tu rival y los retos del mes, la liga de la temporada (empieza a cero cada año),
// tus últimos puntos, el palmarés del club, los rangos y las insignias. Las cuentas las hace la base de datos.
export default async function LaManada({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, usuario, puede }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-4xl">La Manada</h1>
        <Vacio>La Manada es para la gente del {palabras(club.tipo).club}.</Vacio>
      </>
    );
  }

  const ahora = new Date();
  const anio = anioDe(ahora);
  const supabase = await crearCliente();
  // Todo a la vez: las dos clasificaciones, tus retos, tus puntos, la próxima salida, el palmarés (guardado al cerrar
  // cada temporada) y la Liga de clubes.
  const [{ data: siempre }, { data: temporada }, { data: retos }, { data: movimientos }, { data: proximas }, { data: palmares }, { data: ligaDeClubes }] =
    await Promise.all([
      supabase.rpc("manada_con_rango", { p_club: club.id }),
      supabase.rpc("manada", { p_club: club.id, p_anio: anio }),
      supabase.rpc("mis_retos", { p_club: club.id }),
      supabase.rpc("mis_puntos", { p_club: club.id, p_limite: 8 }),
      supabase
        .from("salidas")
        .select("titulo, ruta_km, fecha, oficial, con_organizador, fecha_puesta_en")
        .eq("club_id", club.id)
        .eq("estado", "programada")
        // Solo las oficiales dan km: la próxima que dé puntos de verdad.
        .eq("oficial", true)
        .gt("fecha", ahora.toISOString())
        .order("fecha")
        .limit(5),
      supabase.rpc("palmares_del_club", { p_club: club.id }),
      supabase.rpc("liga_clubes", { p_mes: null }),
    ]);
  const todos = (siempre ?? []) as Progreso[];
  const liga = (temporada ?? []) as Progreso[];
  const yo = todos.find((p) => p.usuario_id === usuario.id);
  // La próxima salida que dará puntos de verdad (en un grupo, la oficial de última hora de un miembro no los da).
  type SalidaProxima = { titulo: string; ruta_km: number | null; fecha: string; oficial: boolean; con_organizador: boolean; fecha_puesta_en: string };
  const proxima = ((proximas ?? []) as SalidaProxima[]).find((s) => salidaDaPuntos(s, club.tipo)) ?? null;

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
  const meses = yo ? racha(yo.meses) : 0;
  const misInsignias = yo ? insignias(yo) : [];
  const miRival = rival(liga, usuario.id);
  const porRango = new Map<number, number>();
  for (const p of todos) porRango.set(rangoDe(p.puntos, aj, p.rango_max).actual.nivel, (porRango.get(rangoDe(p.puntos, aj, p.rango_max).actual.nivel) ?? 0) + 1);
  const kmMedios = yo && yo.rutas ? Math.min(aj.puntos.km_tope, yo.km / yo.rutas) : 60;
  const nombreMes = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, month: "long" }).format(ahora);
  // Lo que queda de temporada: hasta el 31 de diciembre.
  // Días que quedan después de hoy (en hora peninsular): el 31 de diciembre es «último día».
  const [, mesHoy, diaHoy] = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(ahora).split("-").map(Number) as [number, number, number];
  const diasQuedan = Math.round((Date.UTC(anio, 11, 31) - Date.UTC(anio, mesHoy - 1, diaHoy)) / 86_400_000);

  return (
    <>
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        {palabras(club.tipo).Socios}
      </Link>

      <h1 className="titular text-4xl">La Manada</h1>

      {/* En el móvil, una columna. En un ordenador ancho, dos: a la izquierda lo tuyo y la liga; a la derecha tus
          puntos, el palmarés, los rangos, las insignias y las reglas (el orden de lectura es el mismo). */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start">
      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-8">
      {yo && progreso ? (
        <section
          className="aparece relative overflow-hidden rounded-3xl border border-white/10 p-5"
          style={{ background: `radial-gradient(120% 90% at 0% 0%, ${progreso.actual.color}33, transparent 60%), var(--card)` }}
        >
          <div className="flex items-center gap-4">
            <InsigniaRango rango={progreso.actual} className="size-24 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-widest text-muted-foreground uppercase">Tu rango · nivel {progreso.actual.nivel}</p>
              <p className="titular text-4xl" style={{ color: progreso.actual.color }}>
                {nombreConEstrellas(progreso.actual.nombre, progreso.estrellas)}
              </p>
              <p className="text-foreground/85">{progreso.actual.lema}</p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-black tabular-nums">
                {yo.puntos.toLocaleString("es-ES")} <span className="text-base font-semibold text-muted-foreground">{yo.puntos === 1 ? "punto" : "puntos"}</span>
              </p>
              {meses ? (
                <p className="flex items-center gap-1 font-bold text-primary">
                  <Flame className="size-5" />
                  {meses === 1 ? "1 mes seguido" : `${meses} meses seguidos`}
                </p>
              ) : null}
            </div>
            <div className="mt-2 h-4 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(progreso.avance * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="h-full rounded-full transition-[width] duration-1000"
                style={{ width: `${Math.max(4, progreso.avance * 100)}%`, background: `linear-gradient(90deg, ${progreso.actual.color}, ${progreso.siguiente?.color ?? progreso.actual.color})` }}
              />
            </div>
            <p className="mt-2 text-foreground/85">
              {progreso.siguiente ? (
                <>
                  {progreso.faltan === 1 ? "Te falta" : "Te faltan"} <strong>{cuantos(progreso.faltan, "punto", "puntos")}</strong> para ser{" "}
                  <strong style={{ color: progreso.siguiente.color }}>{progreso.siguiente.nombre}</strong>.
                </>
              ) : (
                <>
                  Eres Leyenda. {progreso.faltan === 1 ? "Te falta" : "Te faltan"} <strong>{cuantos(progreso.faltan, "punto", "puntos")}</strong> para tu{" "}
                  {progreso.estrellas ? "siguiente" : "primera"} estrella ★.
                </>
              )}
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[
              { valor: yo.rutas, texto: yo.rutas === 1 ? "salida" : "salidas" },
              { valor: yo.km.toLocaleString("es-ES"), texto: "km" },
              { valor: yo.retos, texto: yo.retos === 1 ? "reto" : "retos" },
            ].map((d) => (
              <div key={d.texto} className="rounded-xl bg-background/50 py-3">
                <dt className="sr-only">{d.texto}</dt>
                <dd className="text-2xl font-black">{d.valor}</dd>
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

      {miRival ? (
        <TuRival
          slug={slug}
          anio={anio}
          r={miRival}
          proxima={proxima ? { titulo: proxima.titulo as string, puntos: puntosDeSalida(proxima.ruta_km as number | null, aj) } : null}
        />
      ) : null}

      {(retos ?? []).length ? <RetosDelMes retos={retos as Reto[]} mes={nombreMes} puntosPorReto={aj.puntos.reto} /> : null}

      <section>
        <TituloSeccion>Liga {anio}</TituloSeccion>
        <p className="-mt-2 mb-3 flex items-center gap-2 text-muted-foreground">
          <Hourglass className="size-4 shrink-0" />
          {diasQuedan
            ? `Quedan ${diasQuedan} ${diasQuedan === 1 ? "día" : "días"}. El 1 de enero empieza otra a cero y el podio se queda en el palmarés.`
            : "Último día de la temporada."}
        </p>
        <Clasificacion slug={slug} yo={usuario.id} anio={anio} temporada={liga} siempre={todos} ajustes={aj} />
      </section>

      {(ligaDeClubes ?? []).length ? (
        <section>
          <TituloSeccion>{club.tipo === "grupo" ? "Liga de clubes y grupos" : "Liga de clubes"} de {nombreMes}</TituloSeccion>
          <p className="-mt-2 mb-3 text-muted-foreground">Los clubes de Jauría por kilómetros por cabeza este mes. Cada salida suma para el tuyo.</p>
          <LigaDeClubes clubes={ligaDeClubes as ClubDeLiga[]} mio={slug} />
        </section>
      ) : null}
      </div>

      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-8">

      {(movimientos ?? []).length ? (
        <section>
          <TituloSeccion>Tus últimos puntos</TituloSeccion>
          <UltimosPuntos movimientos={movimientos as Movimiento[]} />
          <Link href={`/c/${slug}/ranking/historial`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary">
            Ver todo tu historial de puntos
          </Link>
        </section>
      ) : null}

      {podios.length ? (
        <section>
          <TituloSeccion>Palmarés del {palabras(club.tipo).club}</TituloSeccion>
          <Palmares slug={slug} podios={podios} yo={usuario.id} />
        </section>
      ) : null}

      <section>
        <TituloSeccion>Los {aj.rangos.length} rangos de la manada</TituloSeccion>
        <p className="-mt-2 mb-3 text-muted-foreground">Tuyos para siempre: nunca se pierden. Pasado Leyenda, una estrella cada {aj.puntos.estrella.toLocaleString("es-ES")} puntos.</p>
        <CaminoRangos puntos={yo?.puntos ?? 0} porRango={porRango} kmMedios={kmMedios} ajustes={aj} />
      </section>

      {misInsignias.length ? (
        <section>
          <TituloSeccion>Tus insignias</TituloSeccion>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-2">
            {misInsignias.map((i) => (
              <li
                key={i.clave}
                className={cn("flex items-center gap-3 rounded-2xl border p-3", i.tiene ? "border-primary/50 bg-primary/10" : "border-dashed border-white/15 opacity-60")}
              >
                <span className={cn("text-3xl", !i.tiene && "grayscale")} aria-hidden="true">
                  {i.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block leading-tight font-bold">{i.nombre}</span>
                  <span className="text-sm text-muted-foreground">{i.tiene ? "¡Conseguida!" : i.como}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <TituloSeccion>Cómo se ganan puntos</TituloSeccion>
        <ul className="canto divide-y divide-white/5 rounded-2xl">
          {comoSeGanan(aj).map((c) => (
            <li key={c.que} className="flex items-center gap-4 px-4 py-3">
              <span className="w-16 shrink-0 text-xl font-black text-primary tabular-nums">{c.puntos}</span>
              <span>{c.que}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-muted-foreground">
          Cuentan las salidas oficiales ya celebradas (y las rutas libres que se hacen oficiales o donde 3 marcan «Estoy aquí»); si se pasa lista, solo quien fue de verdad. Aquí nunca se premia la velocidad: se premia salir.
        </p>
      </section>
      </div>
      </div>
    </>
  );
}
