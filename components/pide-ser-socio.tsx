import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Genero, Rol, TipoClub } from "@/lib/tipos";

/**
 * Debajo de un «esto es solo para los socios»: al simpatizante de un club, cómo pedir ser socio (el botón de verdad está
 * en su inicio, `#ser-socio`). En un grupo no hay simpatizantes, y a los demás no se les enseña nada.
 */
export function PideSerSocio({
  slug,
  tipo,
  rol,
  genero,
}: {
  slug: string;
  tipo: TipoClub | null | undefined;
  rol: Rol | null | undefined;
  genero?: Genero | null;
}) {
  if (tipo === "grupo" || rol !== "simpatizante") return null;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-foreground/85">Si quieres entrar, pídeselo a la junta con un toque.</p>
      <Button asChild size="lg" className="self-start">
        <Link href={`/c/${slug}/inicio#ser-socio`}>{genero === "f" ? "Quiero ser socia" : "Quiero ser socio"}</Link>
      </Button>
    </div>
  );
}
