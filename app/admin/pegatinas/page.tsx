import type { Metadata } from "next";
import Link from "next/link";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Campo, Input } from "@/components/ui/input";
import { revisarPegatinaAdmin } from "@/lib/acciones-pegatinas";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pegatinas" };

type Pegatina = {
  club_id: string;
  slug: string;
  nombre: string;
  tipo: string;
  ruta: string;
  estado: "pendiente" | "aceptada" | "rechazada";
  enviada_en: string;
  motivo: string | null;
};

const ESTADO = { aceptada: "En el muro", rechazada: "Rechazada", pendiente: "Pendiente" } as const;

// Las pegatinas que mandan los clubes para el muro de la portada (migración 161): ninguna sale hasta que la aceptas.
export default async function Pegatinas() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_pegatinas");
  if (error) throw new Error(error.message);
  const todas = (data ?? []) as Pegatina[];
  const pendientes = todas.filter((p) => p.estado === "pendiente");
  const revisadas = todas.filter((p) => p.estado !== "pendiente");

  return (
    <div data-ancho className="flex flex-col gap-8">
      <header>
        <h1 className="titular text-4xl">Pegatinas</h1>
        <p className="mt-1 text-muted-foreground">
          Las que suben los clubes y grupos para el muro de la portada de Jauría. No sale ninguna hasta que la aceptas. Al
          aceptarla, se lo decimos por su chat; si la rechazas, ven el motivo en «Web del club».
        </p>
      </header>

      <section>
        <TituloSeccion>Por revisar ({pendientes.length})</TituloSeccion>
        {pendientes.length ? (
          <ul className="flex flex-col border-t border-tono/10">
            {pendientes.map((p) => (
              <li key={p.club_id} className="flex flex-col gap-3 border-b border-tono/10 py-4 sm:flex-row sm:items-start">
                <a href={urlDeFoto(p.ruta) ?? "#"} target="_blank" rel="noreferrer" className="shrink-0 self-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urlDeFoto(p.ruta, "pequena") ?? ""} alt={`Pegatina de ${p.nombre}`} className="size-32 rounded-lg bg-muted object-contain p-1" />
                </a>
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <p>
                    <Link href={`/admin/clubes/${p.club_id}`} className="font-bold hover:text-primary">
                      {p.nombre}
                    </Link>
                    <span className="block text-sm text-muted-foreground">
                      {p.tipo === "grupo" ? "Grupo" : "Club"} · enviada el {fechaCorta(p.enviada_en)}
                    </span>
                  </p>
                  <Formulario accion={revisarPegatinaAdmin.bind(null, p.club_id, true)} boton="Aceptar: que salga en el muro" />
                  <Formulario accion={revisarPegatinaAdmin.bind(null, p.club_id, false)} boton="Rechazar" variante="outline">
                    <Campo etiqueta="Motivo (lo ve el club)" htmlFor={`motivo-${p.club_id}`}>
                      <Input id={`motivo-${p.club_id}`} name="motivo" maxLength={200} placeholder="Se ve borrosa: subid otra de frente" />
                    </Campo>
                  </Formulario>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>No hay ninguna esperando.</Vacio>
        )}
      </section>

      {revisadas.length ? (
        <section>
          <TituloSeccion>Ya revisadas</TituloSeccion>
          <ul className="flex flex-col border-t border-tono/10">
            {revisadas.map((p) => (
              <li key={p.club_id} className="flex items-center gap-3 border-b border-tono/10 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urlDeFoto(p.ruta, "pequena") ?? ""} alt="" className="size-14 shrink-0 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.nombre}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {ESTADO[p.estado]}
                    {p.motivo ? ` · ${p.motivo}` : ""}
                  </span>
                </span>
                {p.estado === "aceptada" ? (
                  <Formulario accion={revisarPegatinaAdmin.bind(null, p.club_id, false)} boton="Quitar del muro" variante="outline" confirmar={`¿Quitar del muro la pegatina de ${p.nombre}?`} />
                ) : (
                  <Formulario accion={revisarPegatinaAdmin.bind(null, p.club_id, true)} boton="Aceptar" variante="outline" />
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
