import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { crearClubAdmin } from "@/lib/acciones-admin";

export const metadata: Metadata = { title: "Nuevo club" };

const COLORES = [
  { valor: "#f97316", nombre: "Naranja" },
  { valor: "#ef4444", nombre: "Rojo" },
  { valor: "#eab308", nombre: "Amarillo" },
  { valor: "#22c55e", nombre: "Verde" },
  { valor: "#14b8a6", nombre: "Turquesa" },
  { valor: "#38bdf8", nombre: "Azul" },
  { valor: "#a78bfa", nombre: "Morado" },
  { valor: "#f472b6", nombre: "Rosa" },
];

// Crear un club. Sale con la invitación de su presidente, que es quien luego lo pone a su gusto.
export default function NuevoClub() {
  return (
    <>
      <Link href="/admin" className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Clubes
      </Link>
      <h1 className="titular text-3xl">Nuevo club</h1>

      <Card>
        <Formulario accion={crearClubAdmin} boton="Crear el club y su invitación" tamano="lg" vaciar={false}>
          <Campo etiqueta="Nombre del club" htmlFor="nombre">
            <Input id="nombre" name="nombre" required maxLength={120} />
          </Campo>
          <Campo etiqueta="Dirección" htmlFor="direccion" ayuda="Lo que va tras /c/ en el enlace: minúsculas sin tildes, números y guiones. Por ejemplo, «pa-onde-vamos».">
            <Input id="direccion" name="direccion" required maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Localidad" htmlFor="localidad">
              <Input id="localidad" name="localidad" maxLength={80} />
            </Campo>
            <Campo etiqueta="Provincia" htmlFor="provincia">
              <Input id="provincia" name="provincia" maxLength={80} />
            </Campo>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Color</legend>
            <div className="grid grid-cols-4 gap-2">
              {COLORES.map(({ valor, nombre }, i) => (
                <label key={valor} className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-input px-2 text-sm has-checked:border-foreground has-checked:bg-muted">
                  <input type="radio" name="color" value={valor} defaultChecked={i === 0} className="sr-only" />
                  <span aria-hidden="true" className="size-5 shrink-0 rounded-full" style={{ background: valor }} />
                  {nombre}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo etiqueta="Nombre de quien lo preside" htmlFor="presidente" ayuda="Para la invitación. Al crearse la cuenta lo puede corregir.">
            <Input id="presidente" name="presidente" maxLength={120} />
          </Campo>
        </Formulario>
      </Card>
      <p className="text-sm text-muted-foreground">
        Al crearlo te sale el enlace para su presidente. Con él se crea la cuenta y entra ya como presidente; luego pone el logo, la portada y los textos e invita a su gente.
      </p>
    </>
  );
}
