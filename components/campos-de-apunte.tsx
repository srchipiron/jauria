import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { CLASES_DE_APUNTE, type Apunte } from "@/lib/taller";

const CASILLA =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-input px-2 py-2 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary";

/** Los campos de un apunte del cuaderno de «Mi taller»: vacíos para apuntar uno nuevo, o con lo que tenía para corregirlo. */
export function CamposDeApunte({ hoy, apunte, kmMoto }: { hoy: string; apunte?: Apunte; kmMoto?: number | null }) {
  const coste = apunte?.coste !== null && apunte?.coste !== undefined ? String(apunte.coste).replace(".", ",") : undefined;
  return (
    <Card className="flex flex-col gap-4">
      <Campo etiqueta="¿Qué se le hizo?" htmlFor="que">
        <Input id="que" name="que" required maxLength={160} placeholder="Por ejemplo, cambio de aceite y filtro" defaultValue={apunte?.que} />
      </Campo>
      {/* Un apunte rápido de «Kilómetros de hoy» se queda como tal al corregirlo. */}
      {apunte?.clase === "km" ? (
        <input type="hidden" name="clase" value="km" />
      ) : (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Tipo</legend>
          <div className="grid grid-cols-2 gap-2">
            {CLASES_DE_APUNTE.map(({ clase, nombre }) => (
              <label key={clase} className={CASILLA}>
                <input type="radio" name="clase" value={clase} defaultChecked={clase === (apunte?.clase ?? "otro")} className="sr-only" />
                {nombre}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Campo etiqueta="Día" htmlFor="fecha">
        <Input id="fecha" name="fecha" type="date" required defaultValue={apunte?.fecha ?? hoy} max={hoy} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Kilómetros" htmlFor="km">
          <Input id="km" name="km" inputMode="numeric" maxLength={14} placeholder="23000" defaultValue={apunte?.km ?? undefined} />
        </Campo>
        <Campo etiqueta="Costó (€)" htmlFor="coste">
          <Input id="coste" name="coste" inputMode="decimal" maxLength={12} placeholder="89,50" defaultValue={coste} />
        </Campo>
      </div>
      {/* Solo si ya hay km apuntados (al corregir, siempre): sin ellos no hay «menor» que confirmar. */}
      {kmMoto !== null ? (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="km_seguro" value="si" className="size-5 shrink-0 accent-(--primary)" />
          {kmMoto === undefined
            ? "La cifra está bien aunque sea menor que en otro apunte"
            : `La cifra está bien aunque sea menos de ${kmMoto.toLocaleString("es-ES")} km`}
        </label>
      ) : null}
      <Campo etiqueta="Taller (opcional)" htmlFor="taller">
        <Input id="taller" name="taller" maxLength={120} placeholder="Dónde se hizo, o «en casa»" defaultValue={apunte?.taller ?? undefined} />
      </Campo>
      <Campo etiqueta="Nota (opcional)" htmlFor="nota">
        <Textarea id="nota" name="nota" maxLength={500} placeholder="Marca del aceite, medida de las ruedas…" defaultValue={apunte?.nota ?? undefined} />
      </Campo>
    </Card>
  );
}
