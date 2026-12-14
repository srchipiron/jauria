import { Check, Gift } from "lucide-react";
import { DIAS_DE_PRUEBA, enAnioGratis, euros, importeAnual, ORDEN_PLANES, PLANES, type Plan } from "@/lib/planes";

/**
 * Los planes de Jauría, a la vista (sin desplegables): el año gratis arriba y una tarjeta por plan con su precio
 * al año (lo que se paga de verdad, por Bizum) y lo que pagan los fundadores. Sirve en la portada y en «Crea tu club».
 */
export function Precios({ destacado = "club" }: { destacado?: Plan }) {
  // Hasta el 30/04/2027, el año gratis y los fundadores; después, el mes de prueba (lo cambia solo, sin tocar nada).
  const gratis = enAnioGratis();
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-3 border-l-4 border-primary py-2 pl-4 text-lg">
        <Gift className="mt-0.5 size-7 shrink-0 text-primary" />
        <span>
          {gratis ? (
            <>
              <strong>Gratis para todos, y con todo, hasta el 30 de abril de 2027.</strong> Los clubes que entren antes son{" "}
              <strong>fundadores</strong> y pagan la mitad mientras sigan. Después, salidas, mapa, chat y ranking siguen gratis para siempre.
            </>
          ) : (
            <>
              <strong>Probadla {DIAS_DE_PRUEBA} días con todo, sin pagar.</strong> Y hasta 15 personas, salidas, mapa, chat y ranking gratis para siempre.
            </>
          )}
        </span>
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ORDEN_PLANES.map((id) => {
          const p = PLANES[id];
          const fundador = importeAnual(id, true);
          return (
            <li key={id} className={`canto flex flex-col rounded-2xl p-5 ${id === destacado ? "border-primary/70 ring-1 ring-primary/40" : ""}`}>
              <p className="text-sm font-bold tracking-widest text-primary uppercase">{p.nombre}</p>
              <p className="mt-1 text-muted-foreground">{p.para}</p>
              <p className="mt-3">
                {p.anio === null ? (
                  <span className="titular text-4xl not-italic">A medida</span>
                ) : p.anio === 0 ? (
                  <span className="titular text-4xl not-italic">0 €</span>
                ) : (
                  <>
                    <span className="titular text-4xl not-italic">{euros(p.anio)}</span>
                    <span className="text-muted-foreground"> al año</span>
                  </>
                )}
              </p>
              {p.anio ? (
                <p className="text-sm text-muted-foreground">
                  {gratis ? `Fundadores, ${euros(fundador ?? 0)} al año` : "Al año, todo el club"}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">{p.anio === 0 ? "Para siempre" : "Hablamos y os decimos precio"}</p>
              )}
              <ul className="mt-4 flex flex-col gap-1.5">
                {p.incluye.map((x) => (
                  <li key={x} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-5 shrink-0 text-primary" />
                    {x}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">
        Se paga al año, por Bizum o Revolut: nada de tarjetas ni cobros automáticos. Paga el club, no cada socio.
      </p>
    </div>
  );
}
