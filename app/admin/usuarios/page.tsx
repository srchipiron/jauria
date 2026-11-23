import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { contrasenaTemporalAdmin } from "@/lib/acciones-admin";
import { fechaCorta } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Usuarios" };

type Usuario = { id: string; email: string; nombre: string | null; mote: string | null; creado_en: string; ultimo_acceso: string | null; clubes: string | null; es_admin: boolean };

// Buscar a cualquiera por email o nombre: en qué clubes está, cuándo entró por última vez, y contraseña temporal.
export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  let usuarios: Usuario[] = [];
  if (q) {
    const supabase = await crearCliente();
    const { data } = await supabase.rpc("admin_usuarios", { p_texto: q });
    usuarios = (data ?? []) as Usuario[];
  }

  return (
    <>
      <h1 className="titular text-3xl">Usuarios</h1>

      <form role="search" className="flex gap-2">
        <Input name="q" type="search" defaultValue={q} placeholder="Email o nombre" aria-label="Buscar por email o nombre" autoCapitalize="none" />
        <Button type="submit" className="shrink-0">
          <Search />
          Buscar
        </Button>
      </form>

      {!q ? (
        <Vacio>Escribe un email, un nombre o un mote. Sirve para ver en qué club está alguien o ponerle una contraseña temporal si la ha olvidado.</Vacio>
      ) : usuarios.length ? (
        <ul className="flex flex-col gap-3">
          {usuarios.map((u) => (
            <li key={u.id} className="rounded-xl border bg-card p-4">
              <p className="flex flex-wrap items-center gap-2 font-bold">
                {u.mote ? `${u.mote} (${u.nombre})` : (u.nombre ?? "Sin nombre")}
                {u.es_admin ? <Badge>Administración</Badge> : null}
              </p>
              <p className="text-sm break-all text-muted-foreground">{u.email}</p>
              <p className="mt-1 text-sm">{u.clubes ?? "No está en ningún club"}</p>
              <p className="mb-3 text-sm text-muted-foreground">
                Cuenta desde el {fechaCorta(u.creado_en)} · último acceso: {u.ultimo_acceso ? fechaCorta(u.ultimo_acceso) : "nunca"}
              </p>
              <Formulario accion={contrasenaTemporalAdmin.bind(null, u.id)} boton="Ponerle una contraseña temporal" variante="outline" tamano="sm">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="seguro" className="size-4 accent-(--primary)" />
                  Sí, ha olvidado su contraseña y me lo ha pedido
                </label>
              </Formulario>
            </li>
          ))}
        </ul>
      ) : (
        <Vacio>No hay nadie con «{q}».</Vacio>
      )}
    </>
  );
}
