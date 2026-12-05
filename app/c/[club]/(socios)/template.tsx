import { TirarParaRefrescar } from "@/components/tirar-para-refrescar";

/**
 * Cada pantalla del club entra con un deslizado corto en vez de saltar de golpe (nueva cara, 5/12/2026). Una plantilla
 * (a diferencia del marco) se vuelve a montar en cada cambio de pantalla, y eso es lo que dispara la animación. Quien
 * pide menos movimiento en su móvil no la ve (`globals.css`). La caja repite el reparto de `main` (columna con aire)
 * para que las pantallas se vean igual que antes.
 */
export default function Plantilla({ children }: { children: React.ReactNode }) {
  return (
    <div className="entra-pantalla flex flex-col gap-8">
      <TirarParaRefrescar />
      {children}
    </div>
  );
}
