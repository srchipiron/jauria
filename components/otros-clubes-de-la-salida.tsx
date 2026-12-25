import Link from "next/link";
import { InvitarClubes } from "@/components/invitar-clubes";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { quitarInvitacion } from "@/lib/acciones-entre-clubes";
import { NOMBRE_ESTADO_INVITACION, type EstadoInvitacion } from "@/lib/entre-clubes";
import { crearCliente } from "@/lib/supabase/server";

type Invitado = { club_id: string | null; nombre: string | null; estado: EstadoInvitacion; vienen: string[] };

/** En una salida oficial, para quien la organiza: a qué clubes se ha invitado, qué han dicho y quién viene de visita. */
export async function OtrosClubesDeLaSalida({ slug, salidaId, puedeInvitar }: { slug: string; salidaId: string; puedeInvitar: boolean }) {
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("invitados_de_salida", { p_salida: salidaId });
  const todos = (data ?? []) as Invitado[];
  // Los de una salida abierta que vienen por su cuenta no son clubes invitados: solo salen en «Vienen de visita».
  const invitados = todos.filter((i): i is Invitado & { club_id: string; nombre: string } => i.estado !== "abierta" && i.club_id !== null);
  const visitas = todos.flatMap((i) => i.vienen.map((nombre) => ({ nombre, club: i.nombre })));

  return (
    <section id="otros-clubes" className="scroll-mt-24">
      <TituloSeccion>Con otros clubes</TituloSeccion>
      {invitados.length ? (
        <ul className="mb-4 border-t border-tono/10">
          {invitados.map((i) => (
            <li key={i.club_id} className="flex items-center gap-3 border-b border-tono/10 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{i.nombre}</span>
                <span className={i.estado === "acepta" ? "block text-sm font-semibold text-exito first-letter:uppercase" : "block text-sm text-muted-foreground first-letter:uppercase"}>
                  {NOMBRE_ESTADO_INVITACION[i.estado]}
                  {i.estado === "acepta" ? ` · ${i.vienen.length === 1 ? "1 apuntado" : `${i.vienen.length} apuntados`}` : ""}
                </span>
              </span>
              {puedeInvitar ? (
                <Formulario
                  accion={quitarInvitacion.bind(null, slug, salidaId, i.club_id)}
                  boton="Quitar"
                  variante="ghost"
                  tamano="sm"
                  confirmar={`¿Quitar la invitación a ${i.nombre}? Si alguien de allí se había apuntado, deja de ir.`}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-muted-foreground">
          Invita a otro club o grupo de Jauría: si dicen que sí, su gente la ve en su app y se apunta. Cuentan en las plazas y te salen aquí con su club.
        </p>
      )}
      {visitas.length ? (
        <p className="mb-4">
          <strong>Vienen de visita:</strong> {visitas.map((v) => (v.club ? `${v.nombre} (${v.club})` : v.nombre)).join(", ")}.{" "}
          <Link href={`/c/${slug}/salidas/${salidaId}/inscritos`} className="font-semibold text-primary">
            Ver la lista o quitar a alguien
          </Link>
        </p>
      ) : null}
      {puedeInvitar && invitados.length < 10 ? <InvitarClubes slug={slug} salidaId={salidaId} /> : null}
    </section>
  );
}
