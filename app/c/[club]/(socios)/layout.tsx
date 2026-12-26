import { Volver } from "@/components/volver";
import type { Metadata } from "next";
import Link from "next/link";
import { ActualizarApp } from "@/components/actualizar-app";
import { Campana, ProveedorDeAvisos } from "@/components/avisos";
import { Festejos } from "@/components/celebracion";
import { BarraInferior, BarraLateral } from "@/components/barra-inferior";
import { Pie } from "@/components/pie";
import { Simbolo } from "@/components/marca";
import { salir } from "@/lib/acciones";
import { dejarDeArreglar } from "@/lib/acciones-admin";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { clubPorSlug, entraEnElPanel, exigirSocio, misAvisos, clubesParaCambiar, misClubes, usuarioActual } from "@/lib/sesion";
import { ClubDeArranque } from "@/components/club-de-arranque";
import { CambiarDeClub } from "@/components/cambiar-de-club";
import { esClub, papelEnElClub } from "@/lib/tipos";
import { TutorialAlAbrir } from "@/components/guia-paso-a-paso";
import { guiaPara, guiasPendientes } from "@/lib/guias";
import { crearCliente } from "@/lib/supabase/server";

type Props = { children: React.ReactNode; params: Promise<{ club: string }> };

// Marco de las pantallas privadas del club: exige sesión y pertenecer al club.

// Lo de dentro de un club no es para los buscadores (además, pide entrar).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MarcoDelSocio({ children, params }: Props) {
  const { club: slug } = await params;
  // A la vez: comprobar que es del club y pedir lo que tiene sin ver (el club ya está en memoria de esta petición).
  const [{ club, miClub, nombre, foto }, avisosYPreferencias, yo, vistas, paraCambiar] = await Promise.all([
    exigirSocio(slug),
    clubPorSlug(slug).then((c) => (c ? misAvisos(c.id) : null)),
    usuarioActual(),
    // Qué guías paso a paso ha visto (para enseñarle la bienvenida o lo nuevo al abrir).
    crearCliente().then((s) => s.from("guias_vistas").select("guia")),
    // Sus clubes y grupos, si tiene más de uno: el nombre de arriba deja cambiar de uno a otro.
    clubesParaCambiar(),
  ]);
  const guiasAlAbrir = vistas.error
    ? []
    : guiasPendientes(
        miClub.permisos,
        (vistas.data ?? []).map((v) => v.guia as string),
      ).map((g) => guiaPara(g, club.tipo));
  // Solo los suyos: la administración de Jauría también entra a arreglar los de los demás.
  const esMio = (await misClubes()).some((c) => c.club_id === club.id);
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const { avisos, preferencias } = avisosYPreferencias ?? (await misAvisos(club.id));

  return (
    <ProveedorDeAvisos
      slug={club.slug}
      clubId={club.id}
      iniciales={avisos}
      icono={preferencias.en_el_icono}
      pantalla={preferencias.en_pantalla}
      tipo={club.tipo}
    >
      {esMio ? <ClubDeArranque slug={club.slug} /> : null}
      <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
        {guiasAlAbrir.length ? <TutorialAlAbrir guias={guiasAlAbrir} slug={club.slug} /> : null}
        {yo?.laboratorio ? (
          <form data-salir action={salir} className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-amber-400 px-3 py-1.5 text-sm font-bold text-black">
            🧪 Usuario de prueba: {nombre}
            <button type="submit" className="rounded-md bg-black/80 px-2 py-1 text-xs text-amber-300">
              Salir y volver a la administración
            </button>
          </form>
        ) : null}
        {/* Cabecera de una línea (nueva cara, 5/12/2026, aprobada por el dueño): el escudo, el nombre y la campana. Lo
            demás que había aquí (quién eres, claro u oscuro y la ayuda) está en Perfil, a un toque desde el menú de
            abajo: arriba solo lo justo, y el sitio para lo que se viene a ver. */}
        <header className="sticky top-0 z-20 border-b border-tono/[0.07] bg-background/80 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
            {paraCambiar ? (
              <CambiarDeClub
                actual={club.slug}
                clubes={paraCambiar}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="size-10 shrink-0 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5" />
                ) : (
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/15">
                    <Simbolo className="size-7" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg leading-tight font-bold">{club.nombre}</span>
                  {/* Quien administra Jauría y entra en un club que no es el suyo lo ve siempre: está tocando lo de otros. */}
                  {miClub.cargo === "Administración de Jauría" ? (
                    <span className="block truncate text-sm font-semibold text-primary">Administración de Jauría</span>
                  ) : null}
                </span>
              </CambiarDeClub>
            ) : (
              <Link
                href={`/c/${club.slug}/inicio`}
                title={club.nombre}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="size-10 shrink-0 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5" />
                ) : (
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/15">
                    <Simbolo className="size-7" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-lg leading-tight font-bold">{club.nombre}</span>
                  {/* Quien administra Jauría y entra en un club que no es el suyo lo ve siempre: está tocando lo de otros. */}
                  {miClub.cargo === "Administración de Jauría" ? (
                    <span className="block truncate text-sm font-semibold text-primary">Administración de Jauría</span>
                  ) : null}
                </span>
              </Link>
            )}
            <Campana slug={club.slug} />
          </div>
        </header>
        {/* Ha entrado a arreglar desde su panel en un club donde es un miembro más: un toque y vuelve a verlo como es. */}
        {"esMiembro" in miClub && miClub.esMiembro ? (
          <form action={dejarDeArreglar.bind(null, club.slug)} className="border-b border-tono/10 bg-card">
            <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2 text-sm">
              <span className="flex-1">Estás arreglándolo como administración: lo ves y lo tocas todo.</span>
              <Button type="submit" size="sm" variant="outline">
                Verlo como soy
              </Button>
            </div>
          </form>
        ) : null}

        {/* En el ordenador: menú a la izquierda y la pantalla con más aire. */}
        <BarraLateral
          slug={club.slug}
          conPanel={entraEnElPanel(miClub)}
          tipo={club.tipo}
          veoLoPrivado={miClub.permisos.includes("privado.ver")}
          sinCuotas={club.sin_cuotas}
          conSede={esClub(club.tipo) && club.sede_activa}
          conNevera={esClub(club.tipo) && club.nevera_activa}
          conMaterial={esClub(club.tipo) && club.material_activo}
          conNormas={esClub(club.tipo) && club.normas_activas}
          conBuzon={esClub(club.tipo) && club.buzon_activo}
          club={{ nombre: club.nombre, logo }}
          paraCambiar={paraCambiar}
          persona={{ nombre, foto, papel: papelEnElClub(miClub, club.tipo) }}
        />
        <div className="lg:pl-72">
          {/* Formularios y chat se leen mejor estrechos (max-w-3xl). Las pantallas de tarjetas y listas que marcan
              `data-pantalla-ancha` se abren a lo ancho en pantallas grandes, con rejillas de 2-3 columnas. En `xl` la
              caja es siempre la ancha y lo estrecho se queda a la izquierda: así el título y «Volver» no bailan de sitio
              al pasar de una pantalla a otra (antes cada una se centraba a su ancho). */}
          <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6 pb-28 lg:max-w-3xl lg:px-10 lg:pt-10 lg:pb-12 xl:max-w-5xl xl:[&:not(:has([data-pantalla-ancha]))>*]:max-w-3xl">
            <ActualizarApp />
            <Volver slug={club.slug} />
            {children}
            {/* En el chat (que marca `data-sin-pie`) el pie sobra: quedaba entre la caja de escribir y el menú. */}
            <Pie className="pt-4 [main:has([data-sin-pie])_&]:hidden" />
          </main>
        </div>

        {/* Las pequeñas celebraciones (insignia nueva, «Estoy aquí»…): aquí siguen vivas aunque la pantalla se recargue. */}
        <Festejos />
        <BarraInferior slug={club.slug} conPanel={entraEnElPanel(miClub)} tipo={club.tipo} veoLoPrivado={miClub.permisos.includes("privado.ver")} />
      </div>
    </ProveedorDeAvisos>
  );
}
