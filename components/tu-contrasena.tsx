import { Formulario } from "@/components/formulario";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { cambiarContrasena, ponerMiContrasena } from "@/lib/acciones";
import { crearCliente } from "@/lib/supabase/server";

/**
 * «Tu contraseña» en «Tu cuenta»: cambiarla sabiendo la actual o, quien entró solo con Google y no tiene, ponerse una
 * (auditoría del 19/12/2026: antes le pedía una «contraseña actual» que no existe).
 */
export async function TuContrasena() {
  const supabase = await crearCliente();
  const { data: conContrasena } = await supabase.rpc("tengo_contrasena");

  if (conContrasena === false) {
    return (
      <>
        <p className="mb-3 text-muted-foreground">
          Entras con Google y no tienes contraseña de Jauría. Si quieres, ponte una para poder entrar también con tu email.
        </p>
        <Card>
          <Formulario accion={ponerMiContrasena} boton="Poner contraseña" variante="outline">
            <Campo etiqueta="Contraseña nueva" htmlFor="nueva" ayuda="Al menos 8 caracteres, y que no la uses en otra web.">
              <Input id="nueva" name="nueva" type="password" autoComplete="new-password" required />
            </Campo>
            <Campo etiqueta="Repítela" htmlFor="repetida">
              <Input id="repetida" name="repetida" type="password" autoComplete="new-password" required />
            </Campo>
          </Formulario>
        </Card>
        <p className="mt-2 text-sm text-muted-foreground">Si hace más de 10 minutos que entraste, te pediremos que salgas y vuelvas a entrar antes.</p>
      </>
    );
  }

  return (
    <>
      <Card>
        <Formulario accion={cambiarContrasena} boton="Cambiar contraseña" variante="outline">
          <Campo etiqueta="Contraseña actual" htmlFor="actual">
            <Input id="actual" name="actual" type="password" autoComplete="current-password" required />
          </Campo>
          <Campo etiqueta="Contraseña nueva" htmlFor="nueva" ayuda="Al menos 8 caracteres, y que no la uses en otra web.">
            <Input id="nueva" name="nueva" type="password" autoComplete="new-password" required />
          </Campo>
          <Campo etiqueta="Repítela" htmlFor="repetida">
            <Input id="repetida" name="repetida" type="password" autoComplete="new-password" required />
          </Campo>
        </Formulario>
      </Card>
      <p className="mt-2 text-sm text-muted-foreground">Al cambiarla se cierra la sesión en tus otros dispositivos; en este sigues dentro.</p>
    </>
  );
}
