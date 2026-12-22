import { PideSerSocio } from "@/components/pide-ser-socio";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { clubPorSlug, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombresDeRol, NOMBRE_TIPO_MOTO, nombreVisible, palabras, papelEnElClub, type Genero, type Rol, type TipoMoto } from "@/lib/tipos";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: palabras(club?.tipo).Socios };
}

type Miembro = { usuario_id: string; rol: Rol; cargo: string | null; perfiles: { nombre: string; mote: string | null; moto: string | null; moto_tipo: TipoMoto | null; localidad: string | null; foto_ruta: string | null; genero: Genero | null } | null };

// En un grupo de amigos los nombres son más sencillos (no hay junta ni socios).
const GRUPOS: { titulo: string; enGrupo: string; roles: Rol[] }[] = [
  { titulo: "Junta", enGrupo: "Lo llevan", roles: ["presidente", "junta"] },
  { titulo: "Jefes de ruta", enGrupo: "Guías de ruta", roles: ["jefe_ruta"] },
  { titulo: "Socios", enGrupo: "Miembros", roles: ["socio"] },
  { titulo: "Aspirantes", enGrupo: "Recién llegados", roles: ["aspirante"] },
  { titulo: "Simpatizantes", enGrupo: "Amigos", roles: ["simpatizante"] },
];

// Directorio del club: quién es quién, con su moto. Cada fila lleva a la ficha.
export default async function Socios({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub, usuario, puede } = await exigirSocio(slug);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const pal = palabras(club.tipo);

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">{pal.Socios}</h1>
        <Vacio>La lista de {pal.socios} solo la ven los {pal.socios} del {pal.club}.</Vacio>
        <PideSerSocio slug={slug} tipo={club.tipo} rol={miClub.rol} genero={miClub.genero} />
      </>
    );
  }

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("miembros")
    .select("usuario_id, rol, cargo, perfiles(nombre, mote, moto, moto_tipo, localidad, foto_ruta, genero)")
    .eq("club_id", club.id)
    .eq("activo", true);
  const miembros = ((data ?? []) as unknown as Miembro[]).sort((a, b) =>
    nombreVisible(a.perfiles).localeCompare(nombreVisible(b.perfiles), "es"),
  );

  return (
    <>
      {/* En el ordenador, el acceso al ranking se pone a la derecha del título y las listas pasan a rejilla. */}
      <div data-pantalla-ancha className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
      <div>
        <h1 className="titular text-3xl lg:text-4xl">{pal.Socios}</h1>
        <p className="mt-1 text-muted-foreground">{miembros.length} personas en el {pal.club}</p>
      </div>

      <Link href={`/c/${slug}/ranking`} className="flex items-center gap-3 border-y border-tono/10 py-3 hover:text-primary lg:max-w-md lg:flex-1">
        <Trophy className="size-6 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Ranking: rangos y liga de salidas</span>
          <span className="text-sm text-muted-foreground">Puntos por cada ruta, insignias y quién va más.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
      </div>

      {GRUPOS.map(({ titulo: tituloClub, enGrupo, roles }) => {
        const titulo = club.tipo === "grupo" ? enGrupo : tituloClub;
        // El presidente, el primero de su grupo.
        const grupo = miembros.filter((m) => roles.includes(m.rol)).sort((a, b) => roles.indexOf(a.rol) - roles.indexOf(b.rol));
        if (!grupo.length) return null;
        return (
          <section key={titulo}>
            <TituloSeccion>
              {titulo} ({grupo.length})
            </TituloSeccion>
            {/* En el móvil, una lista; en el ordenador, fichas sueltas en rejilla de 2 o 3 columnas. */}
            <ul className="divide-y rounded-xl border bg-card lg:grid lg:grid-cols-2 lg:gap-2 lg:divide-y-0 lg:border-0 lg:bg-transparent xl:grid-cols-3">
              {grupo.map((m) => (
                <li key={m.usuario_id}>
                  <Link href={`/c/${slug}/socios/${m.usuario_id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted lg:h-full lg:rounded-xl lg:border lg:bg-card lg:hover:border-primary/60">
                    <Avatar nombre={nombreVisible(m.perfiles)} foto={m.perfiles?.foto_ruta} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {nombreVisible(m.perfiles)}
                        {m.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                      </p>
                      {/* El cargo va debajo del nombre, no a la derecha: así no le come el sitio a la moto. */}
                      {(m.cargo && club.tipo !== "grupo") || roles.length > 1 ? <Badge className="mt-1 max-w-full whitespace-normal [overflow-wrap:anywhere]">{papelEnElClub(m, club.tipo, m.perfiles?.genero)}</Badge> : null}
                      {m.perfiles?.moto || m.perfiles?.moto_tipo ? (
                        <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted-foreground">
                          <IconoMoto tipo={m.perfiles.moto_tipo} className="size-5 shrink-0" />
                          <span className="min-w-0">{m.perfiles.moto ?? NOMBRE_TIPO_MOTO[m.perfiles.moto_tipo!]}</span>
                        </p>
                      ) : null}
                    </div>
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
