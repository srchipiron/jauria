import type { Metadata } from "next";
import Link from "next/link";
import { Simbolo } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hasta pronto", robots: { index: false } };

// Después de «Dejar el club / grupo»: una despedida clara en vez de caer sin más en la portada de Jauría.
export default async function HastaPronto({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const { club: slug } = await searchParams;
  const supabase = await crearCliente();
  const [{ data: club }, { data: sesion }] = await Promise.all([
    slug && /^[a-z0-9-]{1,80}$/.test(slug) ? supabase.from("clubes").select("nombre, tipo").eq("slug", slug).maybeSingle() : Promise.resolve({ data: null }),
    supabase.auth.getClaims(),
  ]);
  const nombre = (club?.nombre as string | undefined) ?? null;
  const esGrupo = club?.tipo === "grupo";
  const conSesion = Boolean(sesion?.claims.sub);
  // «Ir a mis otros clubes» solo si le queda alguno: si no, la portada de Jauría le dejaría igual de perdido.
  const { data: otros } = conSesion ? await supabase.rpc("mis_clubes") : { data: null };
  const conOtros = Array.isArray(otros) && otros.length > 0;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Simbolo className="size-14" />
      <h1 className="titular text-4xl">Hasta pronto</h1>
      <Card className="flex flex-col gap-3">
        <p className="text-lg">
          {nombre ? (
            <>
              Has dejado <strong>{nombre}</strong>.
            </>
          ) : (
            "Has salido."
          )}{" "}
          Ya no verás lo interno y sales de la lista de las salidas que venían.
        </p>
        <p className="text-muted-foreground">
          Si quieres volver, pide a {esGrupo ? "quien lleva el grupo" : "la junta del club"} una invitación: con tu misma cuenta entras en un momento.
        </p>
      </Card>
      <div className="flex flex-col gap-3">
        {conOtros ? (
          <Button asChild size="lg">
            <Link href="/">Ir a mis otros clubes o grupos</Link>
          </Button>
        ) : null}
        <Button asChild size="lg" variant={conOtros ? "outline" : "default"}>
          <Link href="/clubes">Ver clubes y grupos de Jauría</Link>
        </Button>
      </div>
    </main>
  );
}
