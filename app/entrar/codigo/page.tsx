import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";
import { VerificacionEnDosPasos } from "@/components/verificacion-en-dos-pasos";
import { salir } from "@/lib/acciones";

export const metadata: Metadata = { title: "Código del móvil", robots: { index: false, follow: false } };

// Quien activó la verificación en dos pasos en «Tu cuenta» y acaba de entrar con la contraseña. Hasta escribir el código
// la base de datos no le deja ver nada (JAU157): esta pantalla no pregunta nada a la base.
export default async function CodigoDelMovil({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  const { siguiente } = await searchParams;

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-8">
      <div>
        <Marca />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Falta el código del móvil</h1>
        <p className="mt-2 text-muted-foreground">Tienes activada la verificación en dos pasos: con la contraseña sola no se entra.</p>
      </div>

      <VerificacionEnDosPasos para="entrar" siguiente={typeof siguiente === "string" ? siguiente : ""} />

      <div className="flex flex-col gap-3 text-sm text-muted-foreground">
        <p>
          ¿Has perdido el móvil o borrado la app de códigos? Escribe a <a href="mailto:hola@jauria.club" className="font-semibold text-primary">hola@jauria.club</a> desde
          el correo de tu cuenta y te la quitamos para que vuelvas a entrar.
        </p>
        <form data-salir action={salir}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut />
            Salir
          </Button>
        </form>
      </div>

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
