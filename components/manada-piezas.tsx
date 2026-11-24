import Link from "next/link";
import { CalendarCheck, Camera, Check, Crown, Flag, Medal, Route, Swords, Target, Trophy, Vote } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { fechaCorta } from "@/lib/formato";
import { PUNTOS_POR_RETO, type Movimiento, type Progreso, type Reto } from "@/lib/manada";
import { nombreVisible } from "@/lib/tipos";
import { cn } from "@/lib/utils";

// Piezas de «La Manada» (y del inicio): tu rival, los retos del mes, tus últimos puntos y el palmarés del club.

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
  const alcanza = r.delante && proxima && proxima.puntos >= r.distancia;
  return (
    <section
      aria-label="Tu rival en la liga"
      className={cn("flex items-center gap-4 rounded-2xl border border-primary/40 bg-primary/10", compacto ? "p-3" : "p-4")}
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
        {r.delante ? (
          <p className="text-lg leading-snug">
            Te faltan <strong>{r.distancia.toLocaleString("es-ES")} puntos</strong> para adelantar a <strong>{nombreVisible(r.delante)}</strong>.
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
        <Link href={`/c/${slug}/ranking`} className="shrink-0 self-center text-sm font-bold text-primary">
          Ver liga
        </Link>
      ) : null}
    </section>
  );
}

/** Los tres retos del mes con su barra. */
export function RetosDelMes({ retos, mes, compacto = false }: { retos: Reto[]; mes: string; compacto?: boolean }) {
  const hechos = retos.filter((r) => r.n >= r.meta).length;
  return (
    <section aria-label={`Retos de ${mes}`} className="canto rounded-2xl p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="titular text-2xl first-letter:uppercase">Retos de {mes}</h3>
        <span className={cn("font-black tabular-nums", hechos === retos.length ? "text-exito" : "text-primary")}>
          {hechos} de {retos.length}
        </span>
      </div>
      {!compacto ? <p className="text-muted-foreground">+{PUNTOS_POR_RETO} puntos cada uno. Cambian cada mes.</p> : null}
      <ul className="mt-3 flex flex-col gap-3">
        {retos.map((r) => {
          const hecho = r.n >= r.meta;
          const Icono = ICONO_RETO[r.codigo] ?? Target;
          return (
            <li key={r.codigo} className="flex items-center gap-3">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", hecho ? "bg-exito text-black" : "bg-muted text-foreground/80")}>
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
};

/** De dónde salen tus puntos: lo último que has ganado, con su porqué. */
export function UltimosPuntos({ movimientos }: { movimientos: Movimiento[] }) {
  if (!movimientos.length) return null;
  return (
    <ul className="canto divide-y divide-white/5 rounded-2xl">
      {movimientos.map((m, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="w-16 shrink-0 text-lg font-black text-exito tabular-nums">+{m.puntos}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">
              <span className="text-muted-foreground">{CONCEPTO[m.concepto]} </span>
              <strong>{m.detalle}</strong>
            </span>
          </span>
          <span className="shrink-0 text-sm text-muted-foreground">{fechaCorta(m.fecha)}</span>
        </li>
      ))}
    </ul>
  );
}

export type Podio = { anio: number; puestos: Progreso[]; fichaje: Progreso | null };

const MEDALLA = ["🥇", "🥈", "🥉"];

/** El palmarés: el podio de cada temporada cerrada y el mejor fichaje del año. Se queda para siempre. */
export function Palmares({ slug, podios, yo }: { slug: string; podios: Podio[]; yo: string }) {
  if (!podios.length) return null;
  return (
    <ul className="flex flex-col gap-3">
      {podios.map((p) => (
        <li key={p.anio} className="canto rounded-2xl p-4">
          <p className="flex items-center gap-2 font-black">
            <Trophy className="size-5 text-primary" />
            Temporada {p.anio}
          </p>
          <ol className="mt-3 flex flex-col gap-2">
            {p.puestos.map((q, i) => (
              <li key={q.usuario_id}>
                <Link href={`/c/${slug}/socios/${q.usuario_id}`} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/5", q.usuario_id === yo && "bg-primary/10")}>
                  <span className="text-2xl" aria-label={`${i + 1}º`}>
                    {MEDALLA[i]}
                  </span>
                  <Avatar nombre={nombreVisible(q)} foto={q.foto_ruta} className="size-9 text-sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{nombreVisible(q)}</span>
                  <span className="font-bold tabular-nums">{q.puntos.toLocaleString("es-ES")}</span>
                </Link>
              </li>
            ))}
          </ol>
          {p.fichaje ? (
            <p className="mt-3 flex items-center gap-2 border-t border-white/5 pt-3 text-foreground/85">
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
