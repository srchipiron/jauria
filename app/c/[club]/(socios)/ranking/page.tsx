import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Flame } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { InsigniaRango } from "@/components/insignia-rango";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { insignias, racha, rangoDe, RANGOS, type Progreso } from "@/lib/manada";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "La Manada" };

const COLOR_DEL_PUESTO = ["bg-primary text-primary-foreground", "bg-foreground/80 text-background", "bg-primary/40 text-foreground"];

const COMO_SE_GANAN = [
  { puntos: "+100", que: "por cada salida a la que vas" },
  { puntos: "+1", que: "por cada kilómetro de ruta" },
  { puntos: "+150", que: "por organizar una salida que se celebra" },
  { puntos: "+10", que: "por foto en la galería (5 por salida)" },
  { puntos: "+50", que: "si tu moto es la moto del día" },
];

// «La Manada»: tu rango, tus insignias y la clasificación del club. Las cuentas las hace la base de datos (`manada`).
export default async function LaManada({
  params,
  searchParams,
}: {
  params: Promise<{ club: string }>;
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const desdeSiempre = (await searchParams).periodo === "siempre";
  const anio = Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));

  const supabase = await crearCliente();
  // El rango es de toda la vida; la clasificación, de la temporada o de siempre.
  const [{ data: siempre }, { data: temporada }] = puede("privado.ver")
    ? await Promise.all([
        supabase.rpc("manada", { p_club: club.id, p_anio: null }),
        desdeSiempre ? Promise.resolve({ data: null }) : supabase.rpc("manada", { p_club: club.id, p_anio: anio }),
      ])
    : [{ data: null }, { data: null }];
  const todos = (siempre ?? []) as Progreso[];
  const filas = ((desdeSiempre ? siempre : temporada) ?? []) as Progreso[];
  const yo = todos.find((p) => p.usuario_id === usuario.id);
  const rangoDeCada = new Map(todos.map((p) => [p.usuario_id, rangoDe(p.puntos).actual]));

  const periodos = [
    { href: `/c/${slug}/ranking`, texto: `Temporada ${anio}`, activo: !desdeSiempre },
    { href: `/c/${slug}/ranking?periodo=siempre`, texto: "Desde siempre", activo: desdeSiempre },
  ];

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
        </section>
      ) : null}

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
        <ul className="mb-3 grid grid-cols-2 gap-2">
          {periodos.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                aria-current={p.activo ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center rounded-full border font-semibold",
                  p.activo ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {p.texto}
              </Link>
            </li>
          ))}
        </ul>
        {filas.some((f) => f.puntos > 0) ? (
          <ol className="flex flex-col gap-2">
            {filas
              .filter((f) => f.puntos > 0)
              .map((f, i) => {
                const soyYo = f.usuario_id === usuario.id;
                const rango = rangoDeCada.get(f.usuario_id) ?? RANGOS[0]!;
                return (
                  <li key={f.usuario_id}>
                    <Link
                      href={`/c/${slug}/socios/${f.usuario_id}`}
                      className={cn("flex items-center gap-3 rounded-xl border bg-card px-3 py-3 hover:bg-muted", soyYo && "border-primary/70 bg-primary/10")}
                    >
                      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold", COLOR_DEL_PUESTO[i] ?? "bg-muted text-muted-foreground")}>
                        {i + 1}
                      </span>
                      <Avatar nombre={nombreVisible(f)} foto={f.foto_ruta} className={i === 0 ? "size-12 text-xl" : undefined} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {nombreVisible(f)}
                          {soyYo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          <span style={{ color: rango.color }} className="font-bold">
                            {rango.nombre}
                          </span>
                          {" · "}
                          {f.rutas === 1 ? "1 salida" : `${f.rutas} salidas`}
                          {f.km > 0 ? ` · ${f.km.toLocaleString("es-ES")} km` : ""}
                        </span>
                      </span>
                      <InsigniaRango rango={rango} className="size-9 shrink-0" />
                      <span className="w-14 shrink-0 text-right">
                        <span className={cn("block leading-none font-extrabold", i === 0 ? "text-2xl text-primary" : "text-xl")}>{f.puntos.toLocaleString("es-ES")}</span>
                        <span className="text-xs text-muted-foreground">puntos</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ol>
        ) : (
          <Vacio>{desdeSiempre ? "Todavía no se ha celebrado ninguna salida con gente apuntada." : "Esta temporada todavía no se ha celebrado ninguna salida. ¡Apúntate a la próxima y estrena la clasificación!"}</Vacio>
        )}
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
          Rangos: {RANGOS.map((r) => `${r.nombre} (${r.desde.toLocaleString("es-ES")})`).join(" · ")}. Cuentan las salidas ya celebradas; si quien organiza
          pasa lista, solo quien fue de verdad.
        </p>
      </section>
    </>
  );
}
