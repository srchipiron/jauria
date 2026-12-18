import type { Metadata } from "next";
import Link from "next/link";
import { Simbolo } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hasta pronto", robots: { index: false } };

// Después de «Dejar el club / grupo» o de «Borrar mi cuenta»: una despedida clara en vez de caer sin más en la portada.
export default async function HastaPronto({ searchParams }: { searchParams: Promise<{ club?: string; cuenta?: string }> }) {
  const { club: slug, cuenta } = await searchParams;
  if (cuenta === "borrada") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
        <Simbolo className="size-14" />
        <h1 className="titular text-4xl">Hasta pronto</h1>
        <Card className="flex flex-col gap-3">
          <p className="text-lg">Tu cuenta se ha borrado, con tus fotos y tus datos.</p>
          <p className="text-muted-foreground">
            Si algún día quieres volver, pide una invitación a quien lleve tu club o grupo y te creas una cuenta nueva en un momento.
          </p>
        </Card>
        <Button asChild size="lg">
          <Link href="/">Ir a la portada de Jauría</Link>
        </Button>
      </main>
    );
  }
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
          Si quieres volver, pide una invitación a {nombre ? (esGrupo ? "quien lleva el grupo" : "la junta del club") : "quien lleve el club o grupo"}: con tu misma cuenta entras en un momento.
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
        {/* Sin otro club, «Tu cuenta» del club ya no se abre: llevarse los datos o borrar la cuenta, desde aquí. */}
        {conSesion && !conOtros ? (
          <Button asChild size="lg" variant="ghost">
            <Link href="/mi-cuenta">Llevarme mis datos o borrar mi cuenta</Link>
          </Button>
        ) : null}
      </div>
    </main>
  );
}
