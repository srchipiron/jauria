import Link from "next/link";
import { CalendarCheck, Camera, Check, Crown, Flag, Medal, Route, Swords, Target, Trophy, Vote } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { cuantos, fechaCorta } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { puestoEn, type ClubDeLiga, type Movimiento, type Progreso, type Reto } from "@/lib/manada";
import { nombreVisible, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

// Piezas de «Ranking» (y del inicio): tu rival, los retos del mes, tus últimos puntos y el palmarés del club.

const ICONO_RETO: Record<string, typeof Target> = { dos_salidas: Route, madrugar: CalendarCheck, fotos: Camera, larga: Flag, votar: Vote };

/** «Te faltan 120 puntos para adelantar a Paco»: no compites con el primero, compites con el de arriba. */
export function TuRival({
  slug,
  anio,
  r,
  proxima,
  compacto = false,
}: {
  slug: string;
  anio: number;
  r: { puesto: number; delante: Progreso | null; detras: Progreso | null; distancia: number };
  /** La próxima salida y lo que da, para decir cómo alcanzarle. */
  proxima?: { titulo: string; puntos: number } | null;
  compacto?: boolean;
}) {
  const otro = r.delante ?? r.detras;
  // Con los mismos puntos: a distancia 1 del de arriba (hay que pasarle) o a 0 del de abajo.
  const empate = r.delante ? (r.distancia === 1 ? r.delante : null) : r.detras && r.distancia === 0 ? r.detras : null;
  const alcanza = r.delante && proxima && proxima.puntos >= r.distancia;
  return (
    <section
      aria-label="Tu rival en la liga"
      className={cn("canto flex items-center gap-4 rounded-xl border-l-4 border-l-primary", compacto ? "p-3" : "p-4")}
    >
      <span className="relative shrink-0">
        {otro ? (
          <Avatar nombre={nombreVisible(otro)} foto={otro.foto_ruta} className={compacto ? "size-12 text-lg" : "size-14 text-xl"} />
        ) : (
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/20 text-primary">
            <Crown className="size-7" />
          </span>
        )}
        <span className="absolute -right-1.5 -bottom-1.5 flex size-7 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
          {r.delante ? <Swords className="size-3.5" /> : <Crown className="size-3.5" />}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold tracking-widest text-primary uppercase">
          Liga {anio} · vas {r.puesto}º
        </p>
        {empate ? (
          <p className="text-lg leading-snug">
            Empate con <strong>{nombreVisible(empate)}</strong>: un punto más y te pones delante.
          </p>
        ) : r.delante ? (
          <p className="text-lg leading-snug">
            {r.distancia === 1 ? "Te falta" : "Te faltan"} <strong>{cuantos(r.distancia, "punto", "puntos")}</strong> para adelantar a <strong>{nombreVisible(r.delante)}</strong>.
            {proxima ? (
              <span className="block text-base text-foreground/80">
                «{proxima.titulo}» da {proxima.puntos}
                {alcanza ? ": con esa le pasas." : "."}
              </span>
            ) : null}
          </p>
        ) : r.detras ? (
          <p className="text-lg leading-snug">
            <strong>Vas primero.</strong> {nombreVisible(r.detras)} te sigue a {r.distancia.toLocaleString("es-ES")} puntos: no te duermas.
          </p>
        ) : (
          <p className="text-lg leading-snug">
            <strong>Vas primero.</strong> Nadie más ha sumado puntos esta temporada todavía.
          </p>
        )}
      </div>
      {compacto ? (
        <Link href={`/c/${slug}/ranking`} className="inline-flex min-h-11 shrink-0 items-center self-center px-1 text-sm font-bold text-primary">
          Ver liga
        </Link>
      ) : null}
    </section>
  );
}

/** Los tres retos del mes con su barra. */
export function RetosDelMes({ retos, mes, puntosPorReto, compacto = false }: { retos: Reto[]; mes: string; puntosPorReto: number; compacto?: boolean }) {
  const hechos = retos.filter((r) => r.n >= r.meta).length;
  return (
    <section aria-label={`Retos de ${mes}`} className="canto rounded-xl p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="titular text-2xl first-letter:uppercase">Retos de {mes}</h3>
        <span className={cn("font-black tabular-nums", hechos === retos.length ? "text-exito" : "text-primary")}>
          {hechos} de {retos.length}
        </span>
      </div>
      {!compacto ? <p className="text-muted-foreground">+{puntosPorReto} puntos cada uno. Cambian cada mes.</p> : null}
      <ul className="mt-3 flex flex-col gap-3">
        {retos.map((r) => {
          const hecho = r.n >= r.meta;
          const Icono = ICONO_RETO[r.codigo] ?? Target;
          return (
            <li key={r.codigo} className="flex items-center gap-3">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", hecho ? "bg-exito text-background" : "bg-muted text-foreground/80")}>
                {hecho ? <Check className="size-5" strokeWidth={3} /> : <Icono className="size-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block leading-tight font-semibold", hecho && "text-foreground/70 line-through decoration-exito/60")}>{r.titulo}</span>
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className={cn("block h-full rounded-full", hecho ? "bg-exito" : "bg-primary")} style={{ width: `${Math.min(100, (r.n / r.meta) * 100)}%` }} />
                  </span>
                  <span className="w-10 text-right text-sm font-bold tabular-nums text-muted-foreground">
                    {Math.min(r.n, r.meta)}/{r.meta}
                  </span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const CONCEPTO: Record<Movimiento["concepto"], string> = {
  salida: "Fuiste a",
  organizar: "Organizaste",
  fotos: "Fotos de",
  moto: "Moto del día en",
  reto: "Reto cumplido:",
  puntual: "Llegaste puntual a",
  traido: "Trajiste a",
  ajuste: "Puntos de la administración:",
  tope: "Tope del día:",
};

/** Lo mismo, contado de otra persona (la administración mirando el historial de alguien). */
const CONCEPTO_DE_OTRO: Record<Movimiento["concepto"], string> = {
  ...CONCEPTO,
  salida: "Fue a",
  organizar: "Organizó",
  puntual: "Llegó puntual a",
  traido: "Trajo a",
};

/** El mes de un reto cumplido («noviembre»): su línea lleva la fecha del último minuto de ese mes, o la de hoy. */
const mesDelReto = (fecha: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long" }).format(new Date(fecha));

/** De dónde salen tus puntos: lo último que has ganado, con su porqué. */
export function UltimosPuntos({ movimientos, deOtro = false }: { movimientos: Movimiento[]; deOtro?: boolean }) {
  const conceptos = deOtro ? CONCEPTO_DE_OTRO : CONCEPTO;
  if (!movimientos.length) return null;
  return (
    <ul className="divide-y divide-tono/10 border-y border-tono/10">
      {movimientos.map((m, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <span className={`w-16 shrink-0 text-lg font-black tabular-nums ${m.puntos < 0 ? "text-destructive" : "text-exito"}`}>
            {m.puntos < 0 ? m.puntos : `+${m.puntos}`}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-3">
              <span className="text-muted-foreground">{m.concepto === "reto" ? `Reto de ${mesDelReto(m.fecha)}:` : conceptos[m.concepto]} </span>
              <strong>{m.detalle}</strong>
            </span>
          </span>
          <span className="shrink-0 text-sm text-muted-foreground">{fechaCorta(m.fecha)}</span>
        </li>
      ))}
    </ul>
  );
}

const RESUMEN_CONCEPTO: Record<Movimiento["concepto"], string> = {
  salida: "Salidas",
  organizar: "Organizar",
  fotos: "Fotos",
  moto: "Moto del día",
  reto: "Retos",
  puntual: "Puntual",
  traido: "Traer gente",
  ajuste: "Ajustes",
  tope: "Tope diario",
};

const anioDeMovimiento = (fecha: string) => Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date(fecha)));

/** El historial entero: total, de dónde sale (por tipo) y cada línea, por temporadas. Suma lo mismo que el ranking. */
export function HistorialDePuntos({ movimientos, deOtro = false }: { movimientos: Movimiento[]; deOtro?: boolean }) {
  if (!movimientos.length) return <p className="text-muted-foreground">Todavía no hay puntos.</p>;
  const total = movimientos.reduce((s, m) => s + m.puntos, 0);
  const porConcepto = new Map<Movimiento["concepto"], number>();
  for (const m of movimientos) porConcepto.set(m.concepto, (porConcepto.get(m.concepto) ?? 0) + m.puntos);
  const porAnio = new Map<number, Movimiento[]>();
  for (const m of movimientos) {
    const a = anioDeMovimiento(m.fecha);
    porAnio.set(a, [...(porAnio.get(a) ?? []), m]);
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="canto rounded-xl p-4">
        <p className="text-sm text-muted-foreground">Desde siempre</p>
        <p className="titular text-4xl not-italic tabular-nums">{cuantos(total, "punto", "puntos")}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {[...porConcepto].map(([c, n]) => (
            <li key={c} className="rounded-md border border-tono/15 px-2.5 py-1 text-sm">
              {RESUMEN_CONCEPTO[c]} <strong className={n < 0 ? "text-destructive" : undefined}>{n > 0 ? `+${n}` : n}</strong>
            </li>
          ))}
        </ul>
      </div>
      {[...porAnio].map(([anio, lista]) => (
        <section key={anio}>
          <h3 className="mb-2 flex items-baseline justify-between font-bold">
            Temporada {anio}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">{cuantos(lista.reduce((s, m) => s + m.puntos, 0), "punto", "puntos")}</span>
          </h3>
          <UltimosPuntos movimientos={lista} deOtro={deOtro} />
        </section>
      ))}
    </div>
  );
}

/** Alguien del palmarés, con los puntos que tenía al cerrar la temporada. */
export type Puesto = Pick<Progreso, "usuario_id" | "nombre" | "mote" | "foto_ruta" | "puntos">;
export type Podio = { anio: number; puestos: Puesto[]; fichaje: Puesto | null };

const MEDALLA = ["🥇", "🥈", "🥉"];

/** El palmarés: el podio de cada temporada cerrada y el mejor fichaje del año. Se queda para siempre. */
export function Palmares({ slug, podios, yo }: { slug: string; podios: Podio[]; yo: string }) {
  if (!podios.length) return null;
  return (
    <ul className="flex flex-col gap-3">
      {podios.map((p) => (
        <li key={p.anio} className="canto rounded-xl p-4">
          <p className="flex items-center gap-2 font-black">
            <Trophy className="size-5 text-primary" />
            Temporada {p.anio}
          </p>
          <ol className="mt-3 flex flex-col gap-2">
            {p.puestos.map((q, i) => (
              <li key={q.usuario_id}>
                <Link href={`/c/${slug}/socios/${q.usuario_id}`} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-tono/5", q.usuario_id === yo && "bg-primary/10")}>
                  <span className="text-2xl" aria-label={`${puestoEn(p.puestos, i)}º`}>
                    {MEDALLA[puestoEn(p.puestos, i) - 1]}
                  </span>
                  <Avatar nombre={nombreVisible(q)} foto={q.foto_ruta} className="size-9 text-sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{nombreVisible(q)}</span>
                  <span className="font-bold tabular-nums">{q.puntos.toLocaleString("es-ES")}</span>
                </Link>
              </li>
            ))}
          </ol>
          {p.fichaje ? (
            <p className="mt-3 flex items-center gap-2 border-t border-tono/5 pt-3 text-foreground/85">
              <Medal className="size-5 shrink-0 text-primary" />
              <span>
                Fichaje del año: <strong>{nombreVisible(p.fichaje)}</strong> ({p.fichaje.puntos.toLocaleString("es-ES")} puntos)
              </span>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** La Liga de clubes: los clubes de Jauría por km por miembro este mes. Solo datos de clubes, nunca de personas. */
export function LigaDeClubes({ clubes, mio }: { clubes: ClubDeLiga[]; mio?: string }) {
  if (!clubes.length) return null;
  return (
    <ol className="flex flex-col border-t border-tono/10">
      {clubes.map((c, i) => {
        const logo = urlDeFoto(c.logo_ruta, "pequena");
        return (
          <li key={c.slug} style={{ "--primary": c.color } as React.CSSProperties}>
            <Link
              href={`/c/${c.slug}`}
              className={cn("flex items-center gap-3 border-b border-tono/10 px-1 py-3 hover:bg-muted", c.slug === mio && "-ml-1 border-l-4 border-l-primary bg-card pl-2")}
            >
              <span className="w-8 shrink-0 text-center text-xl font-black">{i < 3 ? ["🥇", "🥈", "🥉"][i] : `${i + 1}º`}</span>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" loading="lazy" className="size-11 shrink-0 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5" />
              ) : (
                <span className="size-11 shrink-0 rounded-xl bg-primary" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{c.nombre}</span>
                <span className="block text-sm text-muted-foreground">
                  {c.km.toLocaleString("es-ES")} km entre {c.miembros} {c.tipo === "grupo" ? "miembros" : "socios"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xl leading-none font-black text-primary tabular-nums">{Number(c.km_por_miembro).toLocaleString("es-ES")}</span>
                <span className="text-xs text-muted-foreground">km por cabeza</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** «Entre todos, 12.000 de 20.000 km»: la meta del club para la temporada. */
export function MetaDelClub({ km, meta, anio, tipo }: { km: number; meta: number; anio: number; tipo?: TipoClub }) {
  const avance = Math.min(1, km / meta);
  const titulo = tipo === "grupo" ? "Meta del grupo" : "Meta del club";
  return (
    <section aria-label={titulo} className="canto rounded-xl p-4">
      <p className="text-xs font-bold tracking-widest text-primary uppercase">{titulo} · {anio}</p>
      <p className="mt-1 text-lg">
        Entre todos, <strong>{km.toLocaleString("es-ES")}</strong> de {meta.toLocaleString("es-ES")} km
        {avance >= 1 ? " · ¡conseguida! 🎉" : ""}
      </p>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Kilómetros de la meta" aria-valuenow={Math.round(avance * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, avance * 100)}%` }} />
      </div>
    </section>
  );
}
