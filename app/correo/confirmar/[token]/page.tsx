import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Simbolo } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { confirmarMiCorreo } from "@/lib/acciones-correo";

export const metadata: Metadata = { title: "Confirmar tu correo", robots: { index: false } };

// El enlace del correo «Confirma tu correo». Se confirma al pulsar el botón (no solo con abrir el enlace: algunos
// programas de correo abren los enlaces solos para revisarlos). No dice de quién es la cuenta.
export default async function ConfirmarCorreo({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Simbolo className="size-14" />
      <h1 className="titular text-4xl">Confirma tu correo</h1>
      <Card className="flex flex-col gap-4">
        <p className="flex items-start gap-3 text-lg">
          <MailCheck className="mt-1 size-6 shrink-0 text-primary" />
          Un toque y listo: así sabemos que este correo es tuyo y te llegarán los avisos de las salidas.
        </p>
        <Formulario accion={confirmarMiCorreo.bind(null, token)} boton="Confirmar mi correo" tamano="lg" />
      </Card>
      <Button asChild variant="outline" size="lg">
        <Link href="/">Ir a Jauría</Link>
      </Button>
    </main>
  );
}
