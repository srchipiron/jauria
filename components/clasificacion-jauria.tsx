import Link from "next/link";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { salirEnJauria } from "@/lib/acciones-logros";
import type { PuestoEnJauria } from "@/lib/logros-servidor";
import { palabras, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/**
 * La clasificación de toda Jauría: moteros de todos los clubes y grupos, solo con salidas que no se pueden falsear.
 * Solo salen quienes lo han activado (mote o nombre e inicial, y su club; sin foto). Tú te ves siempre, aunque no
 * salgas, para saber en qué puesto estarías.
 */
export function ClasificacionJauria({
  slug,
  anio,
  filas,
  salgo,
  tipo,
}: {
  slug: string;
  anio: number;
  filas: PuestoEnJauria[];
  salgo: boolean;
  tipo?: TipoClub | null;
}) {
  const tu = palabras(tipo).club;
  const yo = filas.find((f) => f.soy_yo);
  const lista = filas.filter((f) => f.visible || f.soy_yo);
  return (
    <section className="flex flex-col gap-4" aria-label="Clasificación de toda Jauría">
      <div>
        <TituloSeccion>Toda Jauría · {anio}</TituloSeccion>
        <p className="-mt-2 text-muted-foreground">
          Aquí compites con moteros de todos los clubes y grupos de España. Solo cuentan las salidas oficiales, con quien las
          organiza, avisadas con dos días y con 4 o más «Estoy aquí». Sumas si marcaste el tuyo: 100 puntos por cada una
          (una al día y 8 al mes como mucho) y 1 por km.
          {tipo === "grupo" &&
            " En un grupo, cuentan las que crea quien lo lleva, quien ayuda a llevarlo o el guía de ruta; las que propone un miembro suman en vuestro ranking, pero no aquí."}
        </p>
      </div>

      {yo ? (
        <p className="canto rounded-xl p-4 text-lg">
          {yo.visible ? "Vas " : "Estarías "}
          <strong className="text-primary">{yo.puesto}º</strong> de toda Jauría · {yo.puntos.toLocaleString("es-ES")} puntos ({yo.salidas}{" "}
          {yo.salidas === 1 ? "salida" : "salidas"}, {yo.km.toLocaleString("es-ES")} km)
        </p>
      ) : (
        <p className="canto rounded-xl p-4">
          Todavía no tienes salidas que cuenten este año en toda Jauría. Ve a una oficial y marca «Estoy aquí» al llegar.
        </p>
      )}

      <div className="rounded-xl border border-tono/10 p-4">
        <p className="font-semibold">{salgo ? "Sales en la clasificación de toda Jauría" : "No sales en la clasificación de toda Jauría"}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {salgo
            ? `Los demás ven tu mote (o tu nombre y la inicial del apellido) y tu ${tu}, salvo que sea privado. Nunca tu foto ni nada más.`
            : `Si lo activas, los moteros de otros clubes y grupos verán tu mote (o tu nombre y la inicial del apellido) y tu ${tu} (si es privado, no se nombra). Nada más. Puedes quitarlo cuando quieras.`}
        </p>
        <Formulario
          accion={salirEnJauria.bind(null, slug, !salgo)}
          boton={salgo ? "Dejar de salir" : "Quiero salir en la clasificación"}
          variante={salgo ? "outline" : "default"}
          tamano="sm"
          className="mt-3"
        />
      </div>

      {lista.length ? (
        <ol className="flex flex-col border-t border-tono/10">
          {lista.map((f) => (
            <li
              key={`${f.puesto}-${f.nombre}-${f.club_slug ?? "privado"}`}
              className={cn("flex items-center gap-3 border-b border-tono/10 px-1 py-3", f.soy_yo && "-ml-1 border-l-4 border-l-primary bg-card pl-2")}
            >
              <span className="w-8 shrink-0 text-center text-xl font-black">{f.puesto <= 3 ? ["🥇", "🥈", "🥉"][f.puesto - 1] : `${f.puesto}º`}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">
                  {f.nombre}
                  {f.soy_yo ? <span className="font-normal text-muted-foreground"> (tú{f.visible ? "" : ", no sales"})</span> : null}
                </span>
                {f.club_slug ? (
                  <Link href={`/c/${f.club_slug}`} className="block truncate text-sm text-muted-foreground hover:underline">
                    <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: f.color ?? undefined }} aria-hidden="true" />
                    {f.club}
                  </Link>
                ) : (
                  <span className="block truncate text-sm text-muted-foreground">Privado</span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xl leading-none font-black tabular-nums">{f.puntos.toLocaleString("es-ES")}</span>
                <span className="text-xs text-muted-foreground">{f.km.toLocaleString("es-ES")} km</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Vacio>Todavía no sale nadie en la clasificación de toda Jauría este año.</Vacio>
      )}

      <p className="text-sm text-muted-foreground">
        Pronto: logros que solo se ganan contra toda España, como ser el que más rueda de Jauría en la temporada.
      </p>
    </section>
  );
}
