import { Formulario } from "@/components/formulario";
import { Campo, Input } from "@/components/ui/input";
import { borrarMiCuenta } from "@/lib/acciones";
import { crearCliente } from "@/lib/supabase/server";

/**
 * «Borrar mi cuenta para siempre», con contraseña y casilla. En «Tu cuenta» de cada club y en «/mi-cuenta» (sin club).
 * Quien entró solo con Google no tiene contraseña: se le pide haber entrado hace poco (auditoría del 19/12/2026).
 */
export async function BorrarMiCuenta() {
  const supabase = await crearCliente();
  const { data: conContrasena } = await supabase.rpc("tengo_contrasena");
  return (
    <Formulario accion={borrarMiCuenta} boton="Borrar mi cuenta para siempre" variante="peligro">
      {conContrasena === false ? (
        <p className="text-muted-foreground">
          Entras con Google, así que no hace falta contraseña. Si hace más de 10 minutos que entraste, te pediremos que
          salgas y vuelvas a entrar antes.
        </p>
      ) : (
        <Campo etiqueta="Tu contraseña, para confirmar" htmlFor="contrasena-borrar">
          <Input id="contrasena-borrar" name="contrasena" type="password" autoComplete="current-password" required />
        </Campo>
      )}
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-destructive has-checked:bg-destructive/10">
        <input type="checkbox" name="seguro" className="mt-1 size-5 shrink-0 accent-[var(--destructive)]" />
        <span>Sí, quiero borrar mi cuenta y todo lo mío</span>
      </label>
    </Formulario>
  );
}
