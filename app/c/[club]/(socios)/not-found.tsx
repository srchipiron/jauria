"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ReaplicarTema } from "@/components/reaplicar-tema";
import { Button } from "@/components/ui/button";

// Dentro del club, con su menú: las actas, las cuentas o el libro de socios dan «no existe» según el papel, y sin decir
// nada parecía que la app fallaba (auditoría del 17/12/2026).
export default function NoEncontradaEnElClub() {
  const { club } = useParams<{ club: string }>();
  return (
    <div className="flex flex-col items-center gap-6 py-10 text-center">
      <ReaplicarTema />
      <div>
        <h1 className="text-2xl font-bold">Por aquí no hay carretera</h1>
        <p className="mt-2 text-muted-foreground">Puede que ya no exista, o que sea solo para quien lleva esa parte.</p>
      </div>
      <Button asChild>
        <Link href={`/c/${club}/inicio`}>Ir al inicio</Link>
      </Button>
    </div>
  );
}
