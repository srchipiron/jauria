import type { Metadata } from "next";
import Link from "next/link";
import { PantallaLogros } from "@/components/pantalla-logros";
import { exigirSocio } from "@/lib/sesion";
import { palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mis logros" };

export default async function MisLogros({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub, usuario, puede } = await exigirSocio(slug);
  // Los logros son de la gente del club (el simpatizante no tiene ranking): se dice, en vez de mandarle al inicio sin más.
  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Mis logros</h1>
        <p className="text-muted-foreground">
          Los logros y el ranking son de los {palabras(club.tipo).socios}.
        </p>
        <Link href={`/c/${slug}/inicio`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline-offset-4 hover:underline">
          Ir al inicio
        </Link>
      </>
    );
  }
  // La administración de Jauría entra a arreglar en clubes que no son suyos: ahí no tiene logros (no sale en el ranking).
  if (miClub.cargo === "Administración de Jauría") {
    return (
      <>
        <h1 className="titular text-3xl">Mis logros</h1>
        <p className="text-muted-foreground">
          Estás aquí como administración de Jauría, no como parte del {palabras(club.tipo).club}: aquí no tienes logros. Los de cada persona se ven en su ficha.
        </p>
        <Link href={`/c/${slug}/socios`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline-offset-4 hover:underline">
          Ver a la gente del {palabras(club.tipo).club}
        </Link>
      </>
    );
  }
  return <PantallaLogros club={club} slug={slug} usuarioId={usuario.id} soyYo />;
}
