import Link from "next/link";
import { LogOut } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BarraInferior } from "@/components/barra-inferior";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { salir } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { entraEnElPanel, exigirSocio } from "@/lib/sesion";
import { NOMBRE_ROL } from "@/lib/tipos";

type Props = { children: React.ReactNode; params: Promise<{ club: string }> };

// Marco de las pantallas privadas del club: exige sesión y pertenecer al club.
export default async function MarcoDelSocio({ children, params }: Props) {
  const { club: slug } = await params;
  const { club, miClub, nombre, foto } = await exigirSocio(slug);
  const logo = urlDeFoto(club.logo_ruta);

  return (
    <div className="fondo-club" style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="sticky top-0 z-20 border-b border-white/[0.07] bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-5 py-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-11 shrink-0 rounded-xl border border-white/10 bg-background/60 object-contain p-0.5" />
          ) : null}
          <div className="min-w-0 flex-1">
            <Link href={`/c/${club.slug}/inicio`} className="titular block truncate text-xl">
              {club.nombre}
            </Link>
            <Link href={`/c/${club.slug}/perfil`} className="mt-1 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <Avatar nombre={nombre} foto={foto} className="size-6 text-xs" />
              <span className="truncate">{nombre}</span>
              <Badge>{miClub.cargo ?? NOMBRE_ROL[miClub.rol]}</Badge>
            </Link>
          </div>
          <form action={salir}>
            <Button type="submit" variant="ghost" size="sm" className="h-11">
              <LogOut />
              Salir
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6 pb-28">
        {children}
        <Pie className="pt-4" />
      </main>

      <BarraInferior slug={club.slug} conPanel={entraEnElPanel(miClub)} />
    </div>
  );
}
