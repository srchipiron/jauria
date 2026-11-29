import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CircleHelp } from "lucide-react";
import { BotonGuia } from "@/components/guia-paso-a-paso";
import { Card } from "@/components/ui/card";
import { guiaPara, guiasPara } from "@/lib/guias";
import { exigirSocio } from "@/lib/sesion";

export const metadata: Metadata = { title: "Guías paso a paso" };

// Las guías paso a paso que le tocan a cada uno, para repasarlas cuando quiera (las mismas del tutorial al abrir).
export default async function Guias({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub } = await exigirSocio(slug);
  const guias = guiasPara(miClub.permisos).map((g) => guiaPara(g, club.tipo));

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Guías paso a paso</h1>
        <p className="mt-1.5 text-muted-foreground">Cómo se usa Jauría, poco a poco y con letra grande. Repásalas cuando quieras.</p>
      </div>
      <ul className="flex flex-col gap-3">
        {guias.map((g) => (
          <li key={g.id}>
            <Card className="flex items-center gap-4">
              <span className="text-4xl" aria-hidden="true">{g.pasos[0]?.icono}</span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{g.titulo}</p>
                <p className="text-sm text-muted-foreground">{g.resumen}</p>
              </div>
              <BotonGuia guia={g} slug={slug} className="inline-flex h-11 shrink-0 items-center rounded-full bg-primary px-4 font-semibold text-primary-foreground" />
            </Card>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <Link href={`/c/${slug}/ayuda`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary">
          <CircleHelp className="size-5" /> Preguntas frecuentes (con buscador)
        </Link>
        <Link href="/guia" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary">
          <BookOpen className="size-5" /> La guía completa de Jauría, para leerla o pasarla a alguien
        </Link>
      </div>
    </>
  );
}
