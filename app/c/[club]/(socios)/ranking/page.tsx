import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Flame } from "lucide-react";
import { CaminoRangos } from "@/components/camino-rangos";
import { Clasificacion } from "@/components/clasificacion";
import { Compartir } from "@/components/compartir";
import { InsigniaRango } from "@/components/insignia-rango";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { insignias, racha, rangoDe, RANGOS, type Progreso } from "@/lib/manada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "La Manada" };


const COMO_SE_GANAN = [
  { puntos: "+100", que: "por cada salida a la que vas" },
  { puntos: "+1", que: "por cada kilómetro de ruta" },
  { puntos: "+150", que: "por organizar una salida que se celebra" },
  { puntos: "+10", que: "por foto en la galería (5 por salida)" },
  { puntos: "+50", que: "si tu moto es la moto del día" },
];

// «La Manada»: tu rango, tus insignias y la clasificación del club. Las cuentas las hace la base de datos (`manada`).
export default async function LaManada({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const anio = Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));

  const supabase = await crearCliente();
  // Las dos clasificaciones a la vez (la de siempre da también el rango): luego se cambia de una a otra sin recargar.
  const [{ data: siempre }, { data: temporada }] = puede("privado.ver")
    ? await Promise.all([supabase.rpc("manada", { p_club: club.id, p_anio: null }), supabase.rpc("manada", { p_club: club.id, p_anio: anio })])
    : [{ data: null }, { data: null }];
  const todos = (siempre ?? []) as Progreso[];
  const yo = todos.find((p) => p.usuario_id === usuario.id);

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-4xl">La Manada</h1>
        <Vacio>La Manada es para la gente del {palabras(club.tipo).club}.</Vacio>
      </>
    );
  }

  const progreso = yo ? rangoDe(yo.puntos) : null;
  const meses = yo ? racha(yo.meses) : 0;
  const misInsignias = yo ? insignias(yo) : [];
  // Cuánta gente hay en cada rango y cuántos km tiene de media una salida (para decir «unas N salidas»).
  const porRango = new Map<number, number>();
  for (const p of todos) porRango.set(rangoDe(p.puntos).actual.nivel, (porRango.get(rangoDe(p.puntos).actual.nivel) ?? 0) + 1);
  const kmMedios = yo && yo.rutas ? yo.km / yo.rutas : 60;

  return (
    <>
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        {palabras(club.tipo).Socios}
      </Link>

      <h1 className="titular text-4xl">La Manada</h1>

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
                {progreso.actual.nombre}
              </p>
              <p className="text-foreground/85">{progreso.actual.lema}</p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-black tabular-nums">
                {yo.puntos.toLocaleString("es-ES")} <span className="text-base font-semibold text-muted-foreground">puntos</span>
              </p>
              {meses ? (
                <p className="flex items-center gap-1 font-bold text-primary">
                  <Flame className="size-5" />
                  {meses === 1 ? "1 mes" : `${meses} meses`} seguidos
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
                  Te faltan <strong>{progreso.faltan.toLocaleString("es-ES")} puntos</strong> para ser <strong style={{ color: progreso.siguiente.color }}>{progreso.siguiente.nombre}</strong>.
                  Una salida da 100 más sus kilómetros.
                </>
              ) : (
                "Has llegado a lo más alto de la manada. Leyenda."
              )}
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[
              { valor: yo.rutas, texto: yo.rutas === 1 ? "salida" : "salidas" },
              { valor: yo.km.toLocaleString("es-ES"), texto: "km" },
              { valor: misInsignias.filter((i) => i.tiene).length, texto: "insignias" },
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

      <section>
        <TituloSeccion>Los {RANGOS.length} rangos de la manada</TituloSeccion>
        <p className="-mt-2 mb-3 text-muted-foreground">Ve subiendo de nivel con cada salida. Tu escudo sale en tu carné.</p>
        <CaminoRangos puntos={yo?.puntos ?? 0} porRango={porRango} kmMedios={kmMedios} />
      </section>

      {misInsignias.length ? (
        <section>
          <TituloSeccion>Tus insignias</TituloSeccion>
          <ul className="grid grid-cols-2 gap-2">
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
        <TituloSeccion>Clasificación</TituloSeccion>
        <Clasificacion slug={slug} yo={usuario.id} anio={anio} temporada={(temporada ?? []) as Progreso[]} siempre={todos} />
      </section>

      <section>
        <TituloSeccion>Cómo se ganan puntos</TituloSeccion>
        <ul className="canto divide-y divide-white/5 rounded-2xl">
          {COMO_SE_GANAN.map((c) => (
            <li key={c.que} className="flex items-center gap-4 px-4 py-3">
              <span className="w-16 shrink-0 text-xl font-black text-primary tabular-nums">{c.puntos}</span>
              <span>{c.que}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-muted-foreground">
          Cuentan las salidas ya celebradas; si quien organiza pasa lista, solo quien fue de verdad.
        </p>
      </section>
    </>
  );
}
