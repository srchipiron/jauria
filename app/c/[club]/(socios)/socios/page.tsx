import type { Metadata } from "next";
import Link from "next/link";
import { Bike, ChevronRight } from "lucide-react";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { NOMBRE_ROL, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Socios" };

type Miembro = { usuario_id: string; rol: Rol; cargo: string | null; perfiles: { nombre: string; moto: string | null; localidad: string | null } | null };

const GRUPOS: { titulo: string; roles: Rol[] }[] = [
  { titulo: "Junta", roles: ["presidente", "junta"] },
  { titulo: "Jefes de ruta", roles: ["jefe_ruta"] },
  { titulo: "Socios", roles: ["socio"] },
  { titulo: "Aspirantes", roles: ["aspirante"] },
  { titulo: "Simpatizantes", roles: ["simpatizante"] },
];

// Directorio del club: quién es quién, con su moto. Cada fila lleva a la ficha.
export default async function Socios({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="text-2xl font-extrabold tracking-tight">Socios</h1>
        <Vacio>La lista de socios solo la ven los socios del club.</Vacio>
      </>
    );
  }

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("miembros")
    .select("usuario_id, rol, cargo, perfiles(nombre, moto, localidad)")
    .eq("club_id", club.id)
    .eq("activo", true);
  const miembros = ((data ?? []) as unknown as Miembro[]).sort((a, b) =>
    (a.perfiles?.nombre ?? "").localeCompare(b.perfiles?.nombre ?? "", "es"),
  );

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Socios</h1>
        <p className="mt-1 text-muted-foreground">{miembros.length} personas en el club</p>
      </div>

      {GRUPOS.map(({ titulo, roles }) => {
        // El presidente, el primero de su grupo.
        const grupo = miembros.filter((m) => roles.includes(m.rol)).sort((a, b) => roles.indexOf(a.rol) - roles.indexOf(b.rol));
        if (!grupo.length) return null;
        return (
          <section key={titulo}>
            <TituloSeccion>
              {titulo} ({grupo.length})
            </TituloSeccion>
            <ul className="divide-y rounded-xl border bg-card">
              {grupo.map((m) => (
                <li key={m.usuario_id}>
                  <Link href={`/c/${slug}/socios/${m.usuario_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-bold text-primary">
                      {(m.perfiles?.nombre ?? "?").charAt(0)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {m.perfiles?.nombre ?? "Socio"}
                        {m.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                      </p>
                      {m.perfiles?.moto ? (
                        <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                          <Bike className="size-4 shrink-0" />
                          {m.perfiles.moto}
                        </p>
                      ) : null}
                    </div>
                    {m.cargo || roles.length > 1 ? <Badge>{m.cargo ?? NOMBRE_ROL[m.rol]}</Badge> : null}
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
