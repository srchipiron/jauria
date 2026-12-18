import { Formulario } from "@/components/formulario";
import { Campo, Input } from "@/components/ui/input";
import { borrarMiCuenta } from "@/lib/acciones";

/** «Borrar mi cuenta para siempre», con contraseña y casilla. En «Tu cuenta» de cada club y en «/mi-cuenta» (sin club). */
export function BorrarMiCuenta() {
  return (
    <Formulario accion={borrarMiCuenta} boton="Borrar mi cuenta para siempre" variante="peligro">
      <Campo etiqueta="Tu contraseña, para confirmar" htmlFor="contrasena-borrar">
        <Input id="contrasena-borrar" name="contrasena" type="password" autoComplete="current-password" required />
      </Campo>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-destructive has-checked:bg-destructive/10">
        <input type="checkbox" name="seguro" className="mt-1 size-5 accent-[var(--destructive)]" />
        <span>Sí, quiero borrar mi cuenta y todo lo mío</span>
      </label>
    </Formulario>
  );
}
