import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Search } from "lucide-react";
import { Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fechaCorta } from "@/lib/formato";
import { nombresDeRol, type Rol, type TipoClub } from "@/lib/tipos";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { unValor } from "@/lib/utils";

export const metadata: Metadata = { title: "Usuarios" };

type Usuario = {
  id: string;
  email: string;
  nombre: string | null;
  mote: string | null;
  creado_en: string;
  ultimo_acceso: string | null;
  clubes: string | null;
  es_admin: boolean;
};

/** `admin_usuarios` busca con `like`: los comodines que escriba quien busca se escapan (un «%» o un «_» no valen por todo). */
const sinComodines = (t: string) => t.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * `admin_usuarios` da los clubes como «Nombre (rol)» con el rol en crudo («jefe_ruta»). Aquí se cambia por su nombre
 * según sea club o grupo («Jefe de ruta», «Miembro»…).
 */
function clubesLegibles(texto: string | null, tipos: Map<string, TipoClub>) {
  if (!texto) return texto;
  return texto
    .split(" · ")
    .map((trozo) => {
      const m = /^(.*) \(([a-z_]+)(, de baja)?\)$/.exec(trozo);
      if (!m) return trozo;
      const nombre = nombresDeRol(tipos.get(m[1] ?? "") ?? "club")[m[2] as Rol];
      return nombre ? `${m[1]} (${nombre}${m[3] ?? ""})` : trozo;
    })
    .join(" · ");
}

// Buscar a cualquiera por email, nombre o mote. Cada persona lleva a su ficha, donde se le arregla todo; si la
// búsqueda da con una sola, se va directo a su ficha.
export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string | string[]; borrada?: string }> }) {
  const { q: crudo, borrada } = await searchParams;
  const q = unValor(crudo).trim().slice(0, 100);
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("admin_usuarios", {
    p_texto: q ? sinComodines(q) : "",
  });
  const usuarios = (data ?? []) as Usuario[];
  if (q && usuarios.length === 1) redirect(`/admin/usuarios/${usuarios[0]!.id}`);

  // Club o grupo de cada nombre, para enseñar el rol con su nombre (con el servicio: también los desactivados).
  const tipos = new Map<string, TipoClub>();
  if (usuarios.length) {
    const lector = crearClienteDeServicio() ?? supabase;
    const { data: clubes } = await lector.from("clubes").select("nombre, tipo");
    for (const c of (clubes ?? []) as { nombre: string; tipo: TipoClub }[]) tipos.set(c.nombre, c.tipo);
  }

  return (
    <>
      <h1 className="titular text-3xl">Usuarios</h1>

      <form role="search" className="flex gap-2">
        <Input name="q" type="search" defaultValue={q} placeholder="Email, nombre o mote" aria-label="Buscar por email o nombre" autoCapitalize="none" />
        <Button type="submit" className="shrink-0">
          <Search />
          Buscar
        </Button>
      </form>

      {borrada ? <p className="rounded-xl border border-tono/10 bg-card px-4 py-3 font-semibold">Cuenta borrada, con sus fotos.</p> : null}

      {!q ? (
        <p className="text-sm text-muted-foreground">
          Toca a alguien para abrir su ficha: ahí le cambias los datos o el email, le pones una contraseña, la apuntas o la cambias de salida, la metes en un
          club, borras lo que ha escrito o ajustas sus puntos.
        </p>
      ) : null}

      {usuarios.length ? (
        <section>
          <h2 className="mb-2 font-bold">{q ? `${usuarios.length === 50 ? "Las 50 primeras" : usuarios.length} con «${q}»` : "Los últimos que han entrado"}</h2>
          <ul className="flex flex-col border-t border-tono/10">
            {usuarios.map((u) => (
              <li key={u.id}>
                <Link href={`/admin/usuarios/${u.id}`} className="flex items-center gap-3 border-b border-tono/10 px-1 py-3 hover:bg-tono/5">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 font-semibold">
                      <span className="truncate">
                        {u.nombre ?? u.email}
                        {u.mote ? <span className="font-normal text-muted-foreground"> · {u.mote}</span> : null}
                      </span>
                      {u.es_admin ? <Badge>Administración</Badge> : null}
                    </span>
                    {q ? <span className="block truncate text-sm text-muted-foreground">{u.email}</span> : null}
                    <span className="block truncate text-sm text-muted-foreground">{clubesLegibles(u.clubes, tipos) ?? "Sin club"}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">{u.ultimo_acceso ? fechaCorta(u.ultimo_acceso) : "Nunca"}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : q ? (
        <Vacio>No hay nadie con «{q}».</Vacio>
      ) : null}
    </>
  );
}
