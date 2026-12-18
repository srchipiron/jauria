import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ClasificacionJauria } from "@/components/clasificacion-jauria";
import { Pestanas } from "@/components/pestanas";
import { CelebrarLogros } from "@/components/celebracion";
import { Formulario } from "@/components/formulario";
import { Medalla, Vitrina } from "@/components/medalla";
import { TituloSeccion } from "@/components/tarjetas";
import { destacarLogro } from "@/lib/acciones-logros";
import { COLOR_NIVEL, FAMILIAS, LOGROS, NOMBRE_NIVEL, logrosConseguidos, logrosDe, textoRareza, textoRarezaJauria, vitrina } from "@/lib/logros";
import { cargarLogros, clasificacionJauria, rarezaEnJauria } from "@/lib/logros-servidor";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras, type Club } from "@/lib/tipos";
import { cn, tinta } from "@/lib/utils";

/**
 * La pantalla de logros de una persona del club, como en un videojuego: cuántos tiene, su vitrina y todos los logros
 * por familias (los conseguidos a color, los que faltan con su barra, los secretos como «???»). Si son los tuyos,
 * eliges qué 3 enseñar en tu perfil.
 */
export async function PantallaLogros({ club, slug, usuarioId, soyYo }: { club: Club; slug: string; usuarioId: string; soyYo: boolean }) {
  const anio = Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));
  const [{ todos, rz, elegidos }, rzJauria, enJauria, salgo] = await Promise.all([
    cargarLogros(club.id),
    rarezaEnJauria(),
    soyYo ? clasificacionJauria(anio) : Promise.resolve([]),
    soyYo
      ? crearCliente().then(async (sb) => (await sb.from("perfiles").select("en_jauria").eq("id", usuarioId).maybeSingle()).data?.en_jauria === true)
      : Promise.resolve(false),
  ]);
  const suyo = todos.find((d) => d.usuario_id === usuarioId);
  if (!suyo) notFound();
  const lista = logrosDe(suyo);
  const tiene = lista.filter((l) => l.tiene).length;
  const susElegidos = (elegidos.get(usuarioId) ?? []).filter((c) => lista.some((l) => l.clave === c && l.tiene));
  const nombre = nombreVisible(suyo);
  const pal = palabras(club.tipo);

  const delClub = (
    <>
      <section className="border-y border-tono/10 py-4">
        <h2 className="mb-3 text-sm font-bold tracking-widest text-muted-foreground uppercase">Vitrina</h2>
        <Vitrina
          logros={vitrina(lista, susElegidos, rz)}
          vacio={soyYo ? "Todavía no tienes logros: ve a tu primera salida y estrenarás el primero." : "Todavía no tiene logros."}
        />
        {soyYo ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {susElegidos.length ? "Es lo que ven los demás en tu ficha. Los huecos que no elijas se llenan con los más difíciles que tienes." : "Elige hasta 3 con «Poner en mi vitrina»; si no eliges, salen los más difíciles que tienes."}
          </p>
        ) : null}
      </section>

      {FAMILIAS.map((f) => {
        const deFamilia = lista.filter((l) => l.familia === f.clave);
        if (!deFamilia.length) return null;
        return (
          <section key={f.clave}>
            <TituloSeccion>{f.nombre}</TituloSeccion>
            {/* En el ordenador, de dos en dos: son 54 y en una columna eran casi 8.000 px de bajar. */}
            <ul className="grid gap-2 xl:grid-cols-2">
              {deFamilia.map((l) => {
                const escondida = l.oculta && !l.tiene;
                const enClub = textoRareza(l, rz.get(l.clave));
                const enJauria = textoRarezaJauria(l, rzJauria.get(l.clave));
                // Si en Jauría sale el mismo porcentaje que en el club (pasa mientras hay pocos clubes), se dice una vez.
                const repetido = enClub && enJauria && enClub.match(/el \d+ %$/)?.[0] === enJauria.match(/el \d+ %$/)?.[0];
                const rareza = [enClub, repetido ? null : enJauria].filter(Boolean).join(" · ");
                const enVitrina = susElegidos.includes(l.clave);
                return (
                  <li
                    key={l.clave}
                    data-logro={l.clave}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border p-3",
                      l.tiene ? "border-tono/15 bg-card" : "border-dashed border-tono/10",
                    )}
                    style={l.tiene ? { boxShadow: `inset 3px 0 0 ${COLOR_NIVEL[l.nivel].aro}` } : undefined}
                  >
                    <Medalla nivel={l.nivel} emoji={l.emoji} tiene={l.tiene} oculta={l.oculta} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2 leading-tight">
                        <span className="font-bold">{escondida ? "Logro secreto" : l.nombre}</span>
                        <span className="text-xs font-bold tracking-wide uppercase" style={tinta(COLOR_NIVEL[l.nivel].brillo)}>
                          {NOMBRE_NIVEL[l.nivel]}
                        </span>
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {escondida ? `Pista: ${l.pista}` : l.texto ? `${l.como} · ${l.texto}` : l.como}
                      </p>
                      {!l.tiene && !escondida && soyYo && l.meta > 1 ? (
                        <span className="mt-1.5 flex items-center gap-2">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round((l.n / l.meta) * 100))}%` }} />
                          </span>
                          <span className="text-xs font-bold tabular-nums">
                            {Math.min(l.n, l.meta).toLocaleString("es-ES")}/{l.meta.toLocaleString("es-ES")}
                          </span>
                        </span>
                      ) : null}
                      {rareza ? <p className="mt-1 text-xs text-muted-foreground">{rareza}</p> : null}
                      {soyYo && l.tiene ? (
                        <Formulario
                          accion={destacarLogro.bind(null, slug, l.clave)}
                          boton={enVitrina ? "Quitar de mi vitrina" : "Poner en mi vitrina"}
                          variante={enVitrina ? "outline" : "secondary"}
                          tamano="sm"
                          className="mt-2"
                        />
                      ) : null}
                    </div>
                    {!l.tiene && !escondida ? <Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Sin conseguir" /> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <p className="text-sm text-muted-foreground">
        Los logros salen solos de lo que haces con el {pal.club}: las mismas reglas que los puntos (solo cuentan las salidas
        celebradas a las que fuiste de verdad). No dan puntos: son para presumir.
      </p>
    </>
  );

  return (
    <>
      {soyYo ? <CelebrarLogros clave={`logros2:${club.id}:${usuarioId}`} logros={logrosConseguidos(suyo)} /> : null}
      <Link
        href={soyYo ? `/c/${slug}/ranking` : `/c/${slug}/socios/${usuarioId}`}
        className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" />
        {soyYo ? "Ranking" : `Ficha de ${nombre}`}
      </Link>

      <header className="flex items-center gap-4">
        <Avatar nombre={nombre} foto={suyo.foto_ruta} className="size-16 text-2xl" />
        <div className="min-w-0">
          <h1 className="titular text-3xl leading-tight">{soyYo ? "Mis logros" : `Logros de ${nombre}`}</h1>
          <p className="font-semibold">
            {tiene} de {LOGROS.length} <span className="font-normal text-muted-foreground">· {Math.round((tiene / LOGROS.length) * 100)} % completado</span>
          </p>
        </div>
      </header>
      <div className="-mt-4 h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Logros conseguidos" aria-valuemin={0} aria-valuemax={LOGROS.length} aria-valuenow={tiene}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (tiene / LOGROS.length) * 100)}%` }} />
      </div>

      {soyYo ? (
        <Pestanas
          etiqueta="Logros"
          pestanas={[
            { id: "club", titulo: `En mi ${pal.club}`, contenido: <div className="flex flex-col gap-8">{delClub}</div> },
            { id: "jauria", titulo: "En Jauría", contenido: <ClasificacionJauria slug={slug} anio={anio} filas={enJauria} salgo={salgo} tipo={club.tipo} /> },
          ]}
        />
      ) : (
        delClub
      )}
    </>
  );
}
