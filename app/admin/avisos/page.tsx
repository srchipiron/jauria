import type { Metadata } from "next";
import { DenunciasDeTodos } from "@/components/denuncias-del-club";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { responderAvisoAdmin } from "@/lib/acciones-admin";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Avisos" };

type Aviso = {
  id: string;
  texto: string;
  pagina: string | null;
  estado: "abierta" | "resuelta";
  respuesta: string | null;
  creada_en: string;
  respondida_en: string | null;
  nombre: string;
  email: string;
  club: string | null;
};

// Lo que avisan los usuarios desde «Avisar de un problema» (se contesta y se da por resuelto) y los reportes de
// contenido de todos los clubes, para atenderlos aquí mismo.
export default async function Avisos() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_incidencias");
  if (error) throw new Error(error.message);
  const avisos = (data ?? []) as Aviso[];
  const abiertos = avisos.filter((a) => a.estado === "abierta");
  const resueltos = avisos.filter((a) => a.estado === "resuelta");

  const tarjeta = (a: Aviso) => (
    <li key={a.id} className="rounded-xl border bg-card p-4">
      <p className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {a.estado === "abierta" ? <Badge variant="aviso">Abierto</Badge> : <Badge variant="exito">Resuelto</Badge>}
        <span>
          {fechaCorta(a.creada_en)}, {hora(a.creada_en)} h
        </span>
      </p>
      <p className="font-semibold">
        {a.nombre}
        {a.club ? <span className="font-normal text-muted-foreground"> · {a.club}</span> : null}
      </p>
      <p className="text-sm break-all text-muted-foreground">
        {a.email}
        {a.pagina ? ` · desde ${a.pagina}` : ""}
      </p>
      <p className="my-3 rounded-lg bg-muted/60 p-3 whitespace-pre-line">{a.texto}</p>
      <Formulario accion={responderAvisoAdmin.bind(null, a.id)} boton="Guardar respuesta" variante="outline" tamano="sm" vaciar={false}>
        <Textarea name="respuesta" aria-label="Respuesta" placeholder="Lo que le contestas (lo verá en la app)" defaultValue={a.respuesta ?? undefined} maxLength={4000} className="min-h-20" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="resuelta" defaultChecked={a.estado === "resuelta"} className="size-5 shrink-0 accent-(--primary)" />
          Dar por resuelto
        </label>
      </Formulario>
    </li>
  );

  return (
    <>
      <h1 className="titular text-3xl">Avisos</h1>
      <section>
        <TituloSeccion>Sin resolver ({abiertos.length})</TituloSeccion>
        {abiertos.length ? <ul className="flex flex-col gap-3">{abiertos.map(tarjeta)}</ul> : <Vacio>No hay avisos pendientes.</Vacio>}
      </section>
      <DenunciasDeTodos />
      <p className="-mt-2 text-sm text-muted-foreground">
        Los atiende la junta de cada club, pero tú puedes resolverlos desde aquí sin entrar en el club. Lo que hagas lo ve la junta como hecho.
      </p>
      {resueltos.length ? (
        <section>
          <TituloSeccion>Resueltos</TituloSeccion>
          <ul className="flex flex-col gap-3">{resueltos.map(tarjeta)}</ul>
        </section>
      ) : null}
    </>
  );
}
