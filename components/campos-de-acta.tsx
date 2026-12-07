import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { ORGANOS, type Acta } from "@/lib/actas";

const CASILLA =
  "flex min-h-12 cursor-pointer items-center rounded-lg border border-input px-3 py-2 font-semibold has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary";

/** Los campos de un acta: vacíos para una nueva, o con lo que tenía el borrador. */
export function CamposDeActa({ hoy, acta }: { hoy: string; acta?: Acta }) {
  return (
    <Card className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Qué reunión fue</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ORGANOS.map((o) => (
            <label key={o.valor} className={CASILLA}>
              <input type="radio" name="organo" value={o.valor} defaultChecked={o.valor === (acta?.organo ?? "asamblea_ordinaria")} className="sr-only" />
              {o.nombre}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Día" htmlFor="acta-fecha">
          <Input id="acta-fecha" name="fecha" type="date" required defaultValue={acta?.fecha ?? hoy} />
        </Campo>
        <Campo etiqueta="Dónde (opcional)" htmlFor="acta-lugar">
          <Input id="acta-lugar" name="lugar" maxLength={160} placeholder="Sede del club, Bar El Cruce…" defaultValue={acta?.lugar ?? ""} />
        </Campo>
      </div>
      <Campo etiqueta="Quiénes estaban (opcional)" htmlFor="acta-asistentes" ayuda="Los nombres, o cuántos socios vinieron y quién presidió.">
        <Textarea id="acta-asistentes" name="asistentes" maxLength={3000} placeholder="Presidió Ramón Cortés. Asistieron 23 socios." defaultValue={acta?.asistentes ?? ""} />
      </Campo>
      <Campo etiqueta="Orden del día (opcional)" htmlFor="acta-orden">
        <Textarea id="acta-orden" name="orden_del_dia" maxLength={4000} placeholder={"1. Cuentas del año.\n2. Calendario de salidas.\n3. Ruegos y preguntas."} defaultValue={acta?.orden_del_dia ?? ""} />
      </Campo>
      <Campo etiqueta="Qué se trató y se acordó" htmlFor="acta-acuerdos">
        <Textarea id="acta-acuerdos" name="acuerdos" required maxLength={30000} className="min-h-48" placeholder="1. Se aprueban las cuentas por unanimidad…" defaultValue={acta?.acuerdos ?? ""} />
      </Campo>
    </Card>
  );
}
