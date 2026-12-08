import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { pedirRecuperacion } from "@/lib/acciones";

export const metadata: Metadata = { title: "He olvidado mi contraseña", robots: { index: false, follow: false } };

// «He olvidado mi contraseña»: se escribe el email y llega un correo con un enlace para poner una nueva.
export default async function Recuperar({ searchParams }: { searchParams: Promise<{ caducado?: string }> }) {
  const { caducado } = await searchParams;
  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <Link href="/entrar" className="inline-flex items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Volver a entrar
      </Link>
      <Marca />
      <div>
        <h1 className="titular text-4xl">¿Se te ha olvidado la contraseña?</h1>
        <p className="mt-3 text-lg text-foreground/85">Escribe el email con el que entras y te mandamos un enlace para poner una nueva. Tarda un minuto.</p>
      </div>
      {caducado ? (
        <p role="alert" className="border-l-4 border-destructive py-2 pl-4 text-destructive">
          Ese enlace ya no vale: ha caducado o ya se usó. Pide otro aquí abajo.
        </p>
      ) : null}
      <Card className="p-5">
        <Formulario accion={pedirRecuperacion} boton="Mandarme el enlace" tamano="lg">
          <Campo etiqueta="Tu email" htmlFor="email">
            <Input id="email" name="email" type="email" required autoComplete="email" inputMode="email" maxLength={160} />
          </Campo>
        </Formulario>
      </Card>
      <p className="flex items-start gap-2 text-muted-foreground">
        <Mail className="mt-0.5 size-5 shrink-0" />
        ¿No te llega? Mira en «Correo no deseado» o avisa a quien lleva tu club o grupo: puede pedir a la administración de Jauría que te ponga una contraseña temporal.
      </p>
    </main>
  );
}
