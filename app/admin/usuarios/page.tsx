import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { borrarUsuarioAdmin, contrasenaTemporalAdmin, retirarPerfilAdmin, suspenderUsuarioAdmin } from "@/lib/acciones-admin";
import { fechaCorta } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

export const metadata: Metadata = { title: "Usuarios" };

type Usuario = { id: string; email: string; nombre: string | null; mote: string | null; creado_en: string; ultimo_acceso: string | null; clubes: string | null; es_admin: boolean };

// Buscar a cualquiera por email o nombre: en qué clubes está, cuándo entró por última vez, y contraseña temporal.
export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  let usuarios: Usuario[] = [];
  const suspendidos = new Set<string>();
  if (q) {
    const supabase = await crearCliente();
    const { data } = await supabase.rpc("admin_usuarios", { p_texto: q });
    usuarios = (data ?? []) as Usuario[];
    // Si están suspendidos (solo lo sabe el servicio de cuentas). `admin_usuarios` no devuelve nada a quien no administra.
    const servicio = crearClienteDeServicio();
    if (servicio) {
      const cuentas = await Promise.all(usuarios.slice(0, 30).map((u) => servicio.auth.admin.getUserById(u.id)));
      for (const { data: c } of cuentas) {
        const hasta = (c.user as { banned_until?: string | null } | null)?.banned_until;
        if (c.user && hasta && new Date(hasta) > new Date()) suspendidos.add(c.user.id);
      }
    }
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
                {suspendidos.has(u.id) ? <Badge variant="aviso">Suspendida</Badge> : null}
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
              {u.es_admin ? null : (
                <div className="mt-3 rounded-lg border p-3">
                  <p className="font-semibold">Moderar esta cuenta</p>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-2">
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "foto")} boton="Retirar su foto" variante="outline" tamano="sm" />
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "moto")} boton="Retirar la foto de su moto" variante="outline" tamano="sm" />
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "textos")} boton="Retirar mote y textos" variante="outline" tamano="sm" />
                    </div>
                    {suspendidos.has(u.id) ? (
                      <Formulario accion={suspenderUsuarioAdmin.bind(null, u.id, false)} boton="Levantar la suspensión" variante="outline" tamano="sm" />
                    ) : (
                      <Formulario accion={suspenderUsuarioAdmin.bind(null, u.id, true)} boton="Suspender (no podrá entrar)" variante="outline" tamano="sm">
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="seguro" className="size-4 accent-(--primary)" />
                          Sí, que no pueda entrar hasta que lo levante
                        </label>
                      </Formulario>
                    )}
                    <Formulario accion={borrarUsuarioAdmin.bind(null, u.id, u.email)} boton="Borrar la cuenta para siempre" variante="outline" tamano="sm">
                      <label className="flex flex-col gap-1 text-sm">
                        Para confirmar, escribe su email ({u.email}). Se borran su cuenta y sus fotos; no se puede deshacer.
                        <Input name="confirmar" autoComplete="off" autoCapitalize="none" />
                      </label>
                    </Formulario>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Vacio>No hay nadie con «{q}».</Vacio>
      )}
    </>
  );
}
