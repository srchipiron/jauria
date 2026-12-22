import type { Metadata } from "next";
import Link from "next/link";
import { MailX } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Simbolo } from "@/components/marca";
import { Card } from "@/components/ui/card";
import { darmeDeBaja } from "@/lib/acciones-correo";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dejar de recibir correos", robots: { index: false } };

const QUE: Record<string, { titulo: string; texto: string }> = {
  salidas: { titulo: "salidas nuevas y canceladas", texto: "Dejarás de recibir los correos de salidas nuevas y canceladas." },
  recordatorios: { titulo: "recordatorios", texto: "Dejarás de recibir el recordatorio del día antes de cada salida." },
  club: { titulo: "correos de tu club o grupo", texto: "Dejarás de recibir la bienvenida y las respuestas a tus avisos." },
  todo: { titulo: "todos los correos de avisos", texto: "No te mandaremos ningún correo de avisos. Los de tu cuenta (recuperar la contraseña) seguirán llegando." },
};

// Darse de baja desde el enlace de un correo, sin entrar en la app. No dice de quién es la cuenta.
export default async function BajaDeCorreo({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ tipo?: string }> }) {
  const [{ token }, { tipo: pedido }] = await Promise.all([params, searchParams]);
  const tipo = pedido && QUE[pedido] ? pedido : "todo";
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("correo_baja_ver", { p_token: token });
  if (error) throw new Error(error.message);
  const estado = (data as { salidas: boolean; recordatorios: boolean; club: boolean; todo: boolean }[] | null)?.[0] ?? null;
  const yaFuera = estado ? !estado.todo || (tipo !== "todo" && !estado[tipo as "salidas" | "recordatorios" | "club"]) : false;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6">
      <Link href="/" className="inline-flex items-center gap-2 self-start text-xl font-extrabold">
        <Simbolo className="size-9" />
        Jaur<span className="text-primary">ía</span>
      </Link>
      <header>
        <h1 className="titular text-3xl">Dejar de recibir correos</h1>
      </header>
      {!estado ? (
        <Card>
          <p>Este enlace ya no sirve. Puedes elegir qué correos recibes desde la app, en «Avisos» → «Por correo».</p>
        </Card>
      ) : yaFuera ? (
        <Card className="flex items-start gap-3">
          <MailX className="size-6 shrink-0 text-exito" />
          <p>Ya no recibes {QUE[tipo]!.titulo}. Si cambias de idea, lo vuelves a encender en la app, en «Avisos» → «Por correo».</p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <p className="text-lg">{QUE[tipo]!.texto}</p>
          <Formulario accion={darmeDeBaja.bind(null, token, tipo)} boton={`No quiero ${QUE[tipo]!.titulo}`} tamano="lg" />
          {tipo !== "todo" ? (
            <Formulario accion={darmeDeBaja.bind(null, token, "todo")} boton="No quiero ningún correo de avisos" variante="outline" />
          ) : null}
        </Card>
      )}
      <p className="text-sm text-muted-foreground">Todo lo demás sigue igual: tu cuenta, tu club o grupo y los avisos dentro de la app.</p>
    </main>
  );
}
