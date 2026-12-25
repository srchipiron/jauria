import type { Metadata } from "next";
import Link from "next/link";
import { Formulario } from "@/components/formulario";
import { Mapa } from "@/components/mapa";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { irDeVisita, responderInvitacion } from "@/lib/acciones-entre-clubes";
import type { SalidaConjunta } from "@/lib/entre-clubes";
import { cuantoFalta, fechaLarga, hora } from "@/lib/formato";
import { enlacesParaLlegar, leerRuta, type Punto } from "@/lib/gpx";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Con otros clubes" };

const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

// Salidas de otros clubes a las que han invitado a este (migración 121). Quien organiza contesta a las invitaciones;
// si dice que sí, todos las ven aquí y se apuntan de visita.
export default async function ConOtrosClubes({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("salidas_conjuntas", { p_club: club.id });
  const todas = (data ?? []) as SalidaConjunta[];
  // Verlas aquí da por vistos sus avisos (si una a la que voy ha cambiado o se ha cancelado).
  await Promise.all(todas.filter((s) => s.voy).map((s) => supabase.rpc("marcar_visto", { p_canal: "salida", p_ref: s.id })));
  const pendientes = todas.filter((s) => s.invitacion === "invitado");
  const aceptadas = todas.filter((s) => s.invitacion === "acepta" || s.invitacion === "abierta");
  const p = palabras(club.tipo);
  const apuntarse = puede("salidas.apuntarse");

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Con otros clubes</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Salidas que organizan otros clubes y grupos de Jauría a las que os han invitado, y las abiertas a las que te has apuntado tú.
        </p>
      </div>

      {pendientes.length ? (
        <section>
          <TituloSeccion>Os invitan</TituloSeccion>
          <ul className="flex flex-col gap-4">
            {pendientes.map((s) => (
              <li key={s.id} className="border-l-4 border-primary bg-card py-3 pr-3 pl-4">
                <p className="text-sm text-muted-foreground">{s.anfitrion.nombre} os invita a</p>
                <p className="text-lg font-bold">{s.titulo}</p>
                <p>
                  {fechaLarga(s.fecha)}, {hora(s.fecha)} · {s.punto_encuentro}
                  {s.ruta_km ? ` · ${Math.round(s.ruta_km)} km` : ""}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">Si decís que sí, les saldrá a los {p.socios} del {p.club} para apuntarse.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Formulario accion={responderInvitacion.bind(null, slug, s.id, true)} boton="Vamos" />
                  <Formulario accion={responderInvitacion.bind(null, slug, s.id, false)} boton="Esta vez no" variante="outline" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {aceptadas.length ? (
        aceptadas.map((s) => {
          const punto: Punto | null = s.encuentro_lat !== null && s.encuentro_lon !== null ? [s.encuentro_lat, s.encuentro_lon] : null;
          const ruta = leerRuta(s.ruta);
          const llegar = punto ? enlacesParaLlegar(punto) : null;
          const llena = s.plazas !== null && s.ocupadas !== null && s.ocupadas >= s.plazas && !s.voy;
          return (
            <section key={s.id} id={`s-${s.id}`} className="flex scroll-mt-20 flex-col gap-3 border-t border-tono/10 pt-4">
              <div>
                <p className="rotulo text-primary">Organiza {s.anfitrion.nombre}</p>
                <h2 className="text-2xl font-bold">{s.titulo}</h2>
                {s.estado === "cancelada" ? (
                  <p role="status" className="my-2 border-l-4 border-destructive py-1.5 pl-3 text-lg font-bold">
                    Cancelada: no se hace.
                  </p>
                ) : null}
                <p className="text-lg">
                  {fechaLarga(s.fecha)}, {hora(s.fecha)} · {cuantoFalta(s.fecha)}
                </p>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="rotulo text-muted-foreground">Dónde</dt>
                <dd>{s.punto_encuentro}</dd>
                {s.ruta_km ? (
                  <>
                    <dt className="rotulo text-muted-foreground">Ruta</dt>
                    <dd>{Math.round(s.ruta_km)} km</dd>
                  </>
                ) : null}
                {s.invitacion === "abierta" ? null : (
                  <>
                    <dt className="rotulo text-muted-foreground">De aquí</dt>
                    <dd>{s.van === 1 ? "1 apuntado" : `${s.van} apuntados`}</dd>
                  </>
                )}
                {s.plazas !== null && s.ocupadas !== null ? (
                  <>
                    <dt className="rotulo text-muted-foreground">Plazas</dt>
                    <dd>{Math.max(0, s.plazas - s.ocupadas)} libres de {s.plazas}</dd>
                  </>
                ) : null}
                {s.precio ? (
                  <>
                    <dt className="rotulo text-muted-foreground">Precio</dt>
                    <dd>
                      {euros(Number(s.precio))}
                      {s.pago ? `. ${s.pago}` : ""}
                    </dd>
                  </>
                ) : null}
              </dl>
              {s.descripcion ? <p className="whitespace-pre-line text-foreground/90">{s.descripcion}</p> : null}
              {punto || ruta ? <Mapa punto={punto} ruta={ruta} /> : null}
              {llegar ? (
                <a href={llegar.google} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
                  Cómo llegar al punto de encuentro
                </a>
              ) : null}
              {s.estado === "cancelada" ? null : apuntarse || s.voy ? (
                s.voy ? (
                  <div className="flex flex-col gap-2">
                    <p className="font-semibold text-exito">Vas. {s.anfitrion.nombre} te tiene en su lista.</p>
                    <Formulario accion={irDeVisita.bind(null, slug, s.id, false)} boton="Ya no voy" variante="outline" confirmar="¿Te borras de esta salida?" />
                  </div>
                ) : llena ? (
                  <p className="font-semibold">Ya no quedan plazas.</p>
                ) : (
                  <Formulario accion={irDeVisita.bind(null, slug, s.id, true)} boton="Me apunto" tamano="lg" />
                )
              ) : null}
            </section>
          );
        })
      ) : pendientes.length ? null : (
        <Vacio>
          Ahora mismo no os ha invitado nadie. Cuando otro club o grupo de Jauría os invite a una salida, saldrá aquí.{" "}
          <Link href="/rutas" className="font-semibold text-primary underline">
            Mira las rutas abiertas
          </Link>
          .
        </Vacio>
      )}
    </>
  );
}
