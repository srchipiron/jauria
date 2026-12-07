import Link from "next/link";
import { Marca } from "@/components/marca";
import { ReaplicarTema } from "@/components/reaplicar-tema";
import { Button } from "@/components/ui/button";

export default function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 p-6 text-center">
      <ReaplicarTema />
      <Marca />
      <div>
        <h1 className="text-2xl font-bold">Por aquí no hay carretera</h1>
        <p className="mt-2 text-muted-foreground">Esa página no existe o ya no está disponible.</p>
      </div>
      <Button asChild>
        <Link href="/">Volver al principio</Link>
      </Button>
    </main>
  );
}
