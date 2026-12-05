import { letraDelNombre } from "@/lib/formato";
import { BotonTema } from "@/components/elegir-tema";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Campana, ProveedorDeAvisos } from "@/components/avisos";
import { Festejos } from "@/components/celebracion";
import { BarraInferior, BarraLateral } from "@/components/barra-inferior";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { salir } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { clubPorSlug, entraEnElPanel, exigirSocio, misAvisos, usuarioActual } from "@/lib/sesion";
import { nombresDeRol, papelEnElClub } from "@/lib/tipos";
import { TutorialAlAbrir } from "@/components/guia-paso-a-paso";
import { guiaPara, guiasPendientes } from "@/lib/guias";
import { crearCliente } from "@/lib/supabase/server";

type Props = { children: React.ReactNode; params: Promise<{ club: string }> };

// Marco de las pantallas privadas del club: exige sesión y pertenecer al club.
export default async function MarcoDelSocio({ children, params }: Props) {
  const { club: slug } = await params;
  // A la vez: comprobar que es del club y pedir lo que tiene sin ver (el club ya está en memoria de esta petición).
  const [{ club, miClub, nombre, foto }, avisosYPreferencias, yo, vistas] = await Promise.all([
    exigirSocio(slug),
    clubPorSlug(slug).then((c) => (c ? misAvisos(c.id) : null)),
    usuarioActual(),
    // Qué guías paso a paso ha visto (para enseñarle la bienvenida o lo nuevo al abrir).
    crearCliente().then((s) => s.from("guias_vistas").select("guia")),
  ]);
  const guiasAlAbrir = vistas.error ? [] : guiasPendientes(miClub.permisos, (vistas.data ?? []).map((v) => v.guia as string)).map((g) => guiaPara(g, club.tipo));
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const { avisos, preferencias } = avisosYPreferencias ?? (await misAvisos(club.id));

  return (
    <ProveedorDeAvisos slug={club.slug} clubId={club.id} iniciales={avisos} icono={preferencias.en_el_icono} pantalla={preferencias.en_pantalla} tipo={club.tipo}>
      <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
        {guiasAlAbrir.length ? <TutorialAlAbrir guias={guiasAlAbrir} slug={club.slug} /> : null}
        {yo?.laboratorio ? (
          <form action={salir} className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-amber-400 px-3 py-1.5 text-sm font-bold text-black">
            🧪 Usuario de prueba: {nombre}
            <button type="submit" className="rounded-md bg-black/80 px-2 py-1 text-xs text-amber-300">
              Salir y volver a la administración
            </button>
          </form>
        ) : null}
        <header className="sticky top-0 z-20 border-b lg:hidden border-tono/[0.07] bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-11 shrink-0 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5" />
            ) : null}
            <div className="min-w-0 flex-1">
              <Link href={`/c/${club.slug}/inicio`} title={club.nombre} className={`titular line-clamp-3 leading-tight text-balance [overflow-wrap:anywhere] ${letraDelNombre(club.nombre, "movil")}`}>
                {club.nombre}
              </Link>
              <Link href={`/c/${club.slug}/perfil`} className="mt-1 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <Avatar nombre={nombre} foto={foto} className="size-6 text-xs" />
                {/* Con la ayuda y los avisos a la derecha, si no caben, el nombre y el cargo se recortan los dos (ninguno desaparece). */}
                <span className="min-w-10 truncate">{nombre}</span>
                {/* El recorte con «…» va en el texto de dentro: en la etiqueta (una caja flexible) cortaba la palabra a pelo
                    («Simpatizant»). Si no cabe todo, cede el nombre: el papel no encoge (hasta el 60 %). */}
                <Badge className="max-w-[60%] min-w-0 shrink-0">
                  <span className="truncate">{papelEnElClub(miClub, club.tipo)}</span>
                </Badge>
              </Link>
            </div>
            {/* Claro u oscuro a un toque, como en casi todas las apps (pedido por el dueño el 2/12/2026). */}
            <BotonTema conTexto className="h-12 w-11" />
            {/* La ayuda siempre a un toque, junto a los avisos (pedido por el dueño: que invite a leerla). */}
            <Link
              href={`/c/${club.slug}/ayuda`}
              className="flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold text-muted-foreground hover:bg-tono/5 hover:text-foreground"
            >
              <CircleHelp className="size-5" />
              Ayuda
            </Link>
            <Campana slug={club.slug} />
            {/* «Salir» está en Perfil: aquí se pulsaba sin querer. */}
          </div>
        </header>

        {/* En el ordenador: menú a la izquierda y la pantalla con más aire. */}
        <BarraLateral
          slug={club.slug}
          conPanel={entraEnElPanel(miClub)}
          tipo={club.tipo}
          veoLoPrivado={miClub.permisos.includes("privado.ver")}
          sinCuotas={club.sin_cuotas}
          club={{ nombre: club.nombre, logo }}
          persona={{ nombre, foto, papel: papelEnElClub(miClub, club.tipo) }}
        />
        <div className="lg:pl-72">
          {/* Formularios y chat se leen mejor estrechos (max-w-3xl). Las pantallas de tarjetas y listas que marcan
              `data-pantalla-ancha` se abren a lo ancho en pantallas grandes, con rejillas de 2-3 columnas. */}
          <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6 pb-28 lg:max-w-3xl lg:px-10 lg:pt-10 lg:pb-12 xl:has-[[data-pantalla-ancha]]:max-w-5xl">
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
