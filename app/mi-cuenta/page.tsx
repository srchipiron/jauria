import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { BorrarMiCuenta } from "@/components/borrar-mi-cuenta";
import { Simbolo } from "@/components/marca";
import { TituloSeccion } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { salir } from "@/lib/acciones";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tu cuenta", robots: { index: false } };

// Tu cuenta sin club ni grupo (auditoría completa del 17/12/2026): quien dejaba su único club ya no llegaba a «Tu
// cuenta» (vive dentro del club) y no podía llevarse sus datos ni borrar la cuenta sin escribirnos. Aquí sí.
export default async function MiCuentaSinClub() {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims.sub) redirect("/entrar?siguiente=/mi-cuenta");
  const { data: clubes } = await supabase.rpc("mis_clubes");
  const conClub = Array.isArray(clubes) && clubes.length > 0;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6">
      <Simbolo className="size-14" />
      <h1 className="titular text-4xl">Tu cuenta</h1>
      <Card className="flex flex-col gap-3">
        {conClub ? (
          <p className="text-lg">
            Tu cuenta está en un club o grupo: lo tienes todo en <Link href="/" className="font-semibold text-primary underline">tu inicio</Link>, en «Perfil» → «Tu
            cuenta».
          </p>
        ) : (
          <>
            <p className="text-lg">Tu cuenta no está ahora en ningún club ni grupo.</p>
            <p className="text-muted-foreground">Si te invitan, abre el enlace que te pasen y entrarás con esta misma cuenta.</p>
          </>
        )}
        <Link href="/clubes" className="font-semibold text-primary underline">
          Ver clubes y grupos de Jauría
        </Link>
      </Card>

      <section>
        <TituloSeccion>Llévate tus datos</TituloSeccion>
        <p className="mb-3 text-muted-foreground">Todo lo tuyo en un archivo (Mi taller, tus salidas, tus puntos, tus motos, tus mensajes), en hojas que abre Excel.</p>
        <a href="/mis-datos" download className="inline-flex min-h-12 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
          <Download className="size-5 text-primary" />
          Descargar mis datos
        </a>
      </section>

      <section>
        <TituloSeccion>Borrar mi cuenta</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">
          Se borra todo lo tuyo en Jauría: tu perfil, tus fotos, tus puntos y tus apuntes. No se puede deshacer: si quieres guardarlo, antes usa «Descargar mis datos».
        </p>
        <BorrarMiCuenta />
      </section>

      <form data-salir action={salir}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          Salir
        </Button>
      </form>
    </main>
  );
}
