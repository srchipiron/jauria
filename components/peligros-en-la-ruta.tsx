import Link from "next/link";
import { NOMBRE_DE_PELIGRO, type AvisoEnMapa } from "@/lib/peligros";

/**
 * Debajo del mapa de una salida: los avisos de peligro que han puesto los socios cerca de la ruta (a menos de 1 km),
 * para leerlos sin tener que tocar cada triángulo. Sin avisos, no sale nada.
 */
export function PeligrosEnLaRuta({ slug, avisos }: { slug: string; avisos: AvisoEnMapa[] }) {
  if (!avisos.length) return null;
  return (
    <section aria-labelledby="peligros-ruta" className="flex flex-col gap-1.5 border-l-2 border-amber-500 py-1 pl-4">
      <h2 id="peligros-ruta" className="font-bold">
        {avisos.length === 1 ? "Un peligro avisado cerca de la ruta" : `${avisos.length} peligros avisados cerca de la ruta`}
      </h2>
      <ul className="flex flex-col gap-0.5">
        {avisos.slice(0, 5).map((a) => (
          <li key={a.id}>
            <Link href={`/c/${slug}/peligros#peligro-${a.id}`} className="underline-offset-4 hover:underline">
              <span className="font-semibold">{NOMBRE_DE_PELIGRO[a.tipo]}</span>
              {a.nota ? <span className="text-muted-foreground">: {a.nota}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {avisos.length > 5 ? (
        <Link href={`/c/${slug}/peligros`} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Ver los {avisos.length}
        </Link>
      ) : null}
    </section>
  );
}
