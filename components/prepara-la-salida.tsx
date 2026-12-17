import { InscripcionPorPasos } from "@/components/inscripcion-por-pasos";
import { PasosParaPreparar } from "@/components/prepara-la-salida-pasos";
import { CandadoDePlan } from "@/components/sin-plan";
import { clubConPlan } from "@/lib/cobro";
import type { ConfigInscripcion } from "@/lib/inscripciones";
import type { TipoClub } from "@/lib/tipos";
import type { Punto } from "@/lib/gpx";
import { crearCliente } from "@/lib/supabase/server";
import { zonaDelClubParaElMapa } from "@/lib/zona-del-club";

/**
 * «Prepara la salida»: a quien lleva una salida le sale arriba, al crearla y mientras falte algo, la lista de lo que
 * queda por poner, en orden: el punto en el mapa, la ruta, quién abre y quién cierra, las paradas, el cartel y la
 * inscripción. Cada cosa se hace ahí mismo (el punto y la ruta) o lleva a su sitio, y se puede saltar. Con «Ahora no» se
 * esconde y queda la pantalla de siempre. Pedido por el dueño el 7/12/2026 («paso a paso… a modo de tutorial si quieres»).
 *
 * Este es el lado del servidor (lo que hace falta saber de la salida y dónde empieza el mapa); la lista está en
 * `prepara-la-salida-pasos.tsx`.
 */
export async function PreparaLaSalida({
  slug,
  clubId,
  salida,
  punto,
  ruta,
  puedeCartel,
  conInscripcion,
  repartir,
  abrir,
  recienCreada,
  tipo,
  administra,
}: {
  slug: string;
  clubId: string;
  salida: {
    id: string;
    ruta_nombre: string | null;
    ruta_enlace: string | null;
    cartel_ruta: string | null;
    paradas: unknown;
    inscripcion?: boolean;
  } & Partial<ConfigInscripcion>;
  punto: Punto | null;
  ruta: Punto[] | null;
  /** El cartel solo lo sube quien organiza salidas. */
  puedeCartel: boolean;
  /** La inscripción (precio, plazas, camiseta): solo en salidas oficiales y para quien las lleva. */
  conInscripcion: boolean;
  /** Si ya hay gente apuntada con quien repartir los papeles (si no, el paso no sale). El botón es el de la salida. */
  repartir: { hecho: boolean } | null;
  /** Abrirla a todo el mundo: `null` si no se puede (una ruta libre de un club). */
  abrir: { hecho: boolean; club: string } | null;
  recienCreada: boolean;
  /** Para los textos de la inscripción (socios o miembros). */
  tipo: TipoClub;
  /** Quien administra el club: el aviso del plan le lleva a contratarlo. */
  administra: boolean;
}) {
  const [inicio, conPlan] = await Promise.all([
    punto ? null : zonaDelClubParaElMapa(await crearCliente(), clubId),
    conInscripcion && !salida.inscripcion ? clubConPlan(clubId) : true,
  ]);
  return (
    <PasosParaPreparar
      slug={slug}
      salidaId={salida.id}
      inicio={inicio}
      punto={punto}
      ruta={ruta}
      rutaNombre={salida.ruta_nombre}
      rutaEnlace={salida.ruta_enlace}
      cartel={puedeCartel ? Boolean(salida.cartel_ruta) : null}
      paradas={Array.isArray(salida.paradas) && salida.paradas.length > 0}
      inscripcion={
        conInscripcion
          ? {
              hecho: Boolean(salida.inscripcion),
              // Ahí mismo, paso a paso; sin el plan de Jauría, el mismo aviso que en «Editar la salida».
              contenido: conPlan ? (
                <InscripcionPorPasos slug={slug} salidaId={salida.id} config={salida as unknown as ConfigInscripcion} grupo={tipo === "grupo"} />
              ) : (
                <CandadoDePlan que="Abrir inscripciones" slug={slug} administra={administra} />
              ),
            }
          : null
      }
      repartir={repartir}
      abrir={abrir}
      recienCreada={recienCreada}
    />
  );
}
