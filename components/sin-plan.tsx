import Link from "next/link";
import { Lock } from "lucide-react";

/**
 * Lo que sale en una pantalla de pago cuando el club no tiene el plan al día (desde mayo de 2027). Sin culpas: qué
 * pasa y dónde se arregla. Quien lleva el club va directo a «Plan»; los demás, a decírselo.
 */
export function SinPlan({ titulo, que, slug, administra }: { titulo: string; que: string; slug: string; administra: boolean }) {
  return (
    <>
      <h1 className="titular text-3xl">{titulo}</h1>
      <p className="flex items-start gap-3 border-l-4 border-tono/20 py-2 pl-4 text-lg">
        <Lock className="mt-1 size-5 shrink-0 text-muted-foreground" />
        <span>
          {que} va con el plan de Jauría y ahora mismo está parado. No se ha borrado nada: en cuanto se pague, vuelve tal cual.
        </span>
      </p>
      {administra ? (
        <Link href={`/c/${slug}/junta/plan`} className="inline-flex h-12 items-center justify-center self-start rounded-xl bg-primary px-5 text-lg font-bold text-primary-foreground">
          Ver el plan y pagar
        </Link>
      ) : (
        <p className="text-muted-foreground">Avisa a quien lo lleva: lo tiene en «Plan».</p>
      )}
    </>
  );
}

/** En vez de un formulario de pago que fallaría: una línea con el candado y, a quien lleva el club, el enlace a «Plan». */
export function CandadoDePlan({ que, slug, administra }: { que: string; slug: string; administra: boolean }) {
  return (
    <p className="flex items-start gap-3 border-l-4 border-tono/20 py-2 pl-4">
      <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <span>
        {que} va con el plan de Jauría.{" "}
        {administra ? (
          <Link href={`/c/${slug}/junta/plan`} className="font-semibold text-primary underline-offset-4 hover:underline">
            Ver el plan
          </Link>
        ) : (
          "Quien lo lleva lo tiene en «Plan»."
        )}
      </span>
    </p>
  );
}
