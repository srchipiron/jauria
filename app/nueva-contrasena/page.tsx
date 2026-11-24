import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { ponerContrasenaNueva } from "@/lib/acciones";
import { usuarioActual } from "@/lib/sesion";

export const metadata: Metadata = { title: "Contraseña nueva", robots: { index: false, follow: false } };

// Después de abrir el enlace del correo: la sesión ya está abierta y aquí se pone la contraseña nueva.
export default async function NuevaContrasena() {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/recuperar?caducado=1");

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <Marca />
      <div>
        <KeyRound className="mb-3 size-12 text-primary" />
        <h1 className="titular text-4xl">Pon tu contraseña nueva</h1>
        <p className="mt-3 text-lg text-foreground/85">
          Para <strong>{usuario.email}</strong>. Al menos 8 letras o números; mejor una frase corta que puedas recordar.
        </p>
      </div>
      <Card className="p-5">
        <Formulario accion={ponerContrasenaNueva} boton="Guardar y entrar" tamano="lg">
          <Campo etiqueta="Contraseña nueva" htmlFor="nueva">
            <Input id="nueva" name="nueva" type="password" required minLength={8} autoComplete="new-password" />
          </Campo>
          <Campo etiqueta="Repítela" htmlFor="repetida">
            <Input id="repetida" name="repetida" type="password" required minLength={8} autoComplete="new-password" />
          </Campo>
        </Formulario>
      </Card>
    </main>
  );
}
