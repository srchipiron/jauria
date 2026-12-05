import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Formulario } from "@/components/formulario";
import { BotonConHoja } from "@/components/hoja";
import { repartirPapeles } from "@/lib/acciones";
import { nombreVisible } from "@/lib/tipos";

export type PapelEnRuta = "guia" | "escoba" | "botiquin" | "mecanico";
export type Papel = { papel: PapelEnRuta; usuario_id: string };
type Persona = { usuario_id: string; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null };

/** Cada papel: cómo se dice en la hoja de la salida y qué hace (lo que aconseja el RACE para rodar en grupo). */
export const PAPELES: { papel: PapelEnRuta; corto: string; largo: string; ayuda: string }[] = [
  { papel: "guia", corto: "Abre", largo: "Abre la ruta", ayuda: "Va delante, marca el camino y el ritmo." },
  { papel: "escoba", corto: "Cierra", largo: "Cierra (escoba)", ayuda: "Va el último: nadie se queda atrás sin que lo sepa." },
  { papel: "botiquin", corto: "Botiquín", largo: "Lleva el botiquín", ayuda: "A quien buscar si hay una caída." },
  { papel: "mecanico", corto: "Mecánica", largo: "Sabe de mecánica", ayuda: "Echa una mano con un pinchazo o una avería." },
];

/** Las filas de los papeles para la hoja de datos de la salida (dentro de su `<dl>`): solo los repartidos. */
export function FilasDePapeles({ papeles, asistentes, slug }: { papeles: Papel[]; asistentes: Persona[]; slug: string }) {
  return (
    <>
      {PAPELES.map(({ papel, corto }) => {
        const p = papeles.find((x) => x.papel === papel);
        const quien = p ? asistentes.find((a) => a.usuario_id === p.usuario_id) : undefined;
        if (!p || !quien) return null;
        return (
          <div key={papel} className="contents">
            <dt className="rotulo border-b border-tono/10 py-3 pr-3">{corto}</dt>
            <dd className="flex items-center gap-2.5 border-b border-tono/10 py-3">
              <Avatar nombre={nombreVisible(quien.perfiles)} foto={quien.perfiles?.foto_ruta} className="size-8 shrink-0 text-xs" />
              <Link href={`/c/${slug}/socios/${p.usuario_id}`} className="font-semibold underline-offset-2 hover:underline">
                {nombreVisible(quien.perfiles)}
              </Link>
            </dd>
          </div>
        );
      })}
    </>
  );
}

/**
 * Para quien lleva la salida: un botón que abre una hoja con un desplegable por papel, con los que van. Antes de que
 * haya nadie apuntado no sale (no hay a quién dárselos).
 */
export function RepartirPapeles({ papeles, asistentes, slug, salidaId }: { papeles: Papel[]; asistentes: Persona[]; slug: string; salidaId: string }) {
  if (!asistentes.length) return null;
  const hay = papeles.length > 0;
  return (
    <BotonConHoja texto={hay ? "Cambiar quién abre, cierra…" : "Repartir quién abre, quién cierra…"} titulo="Quién hace qué en ruta" className="w-full">
      <p className="text-sm text-muted-foreground">Entre los que van. Sale en la salida para que todos sepan a quién buscar. Si alguien se borra, su papel queda libre.</p>
      <Formulario accion={repartirPapeles.bind(null, slug, salidaId)} boton="Guardar" vaciar={false}>
        {PAPELES.map(({ papel, largo, ayuda }) => (
          <label key={papel} className="flex flex-col gap-1.5">
            <span className="font-semibold">{largo}</span>
            <select
              name={papel}
              defaultValue={papeles.find((p) => p.papel === papel)?.usuario_id ?? ""}
              className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base"
            >
              <option value="">Nadie</option>
              {asistentes.map((a) => (
                <option key={a.usuario_id} value={a.usuario_id}>
                  {nombreVisible(a.perfiles)}
                </option>
              ))}
            </select>
            <span className="text-sm text-muted-foreground">{ayuda}</span>
          </label>
        ))}
      </Formulario>
    </BotonConHoja>
  );
}
