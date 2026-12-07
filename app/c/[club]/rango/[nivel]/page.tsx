import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowRight, Check, Lock } from "lucide-react";
import { InsigniaRango } from "@/components/insignia-rango";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { ajustesManada } from "@/lib/ajustes-manada";
import { crearCliente } from "@/lib/supabase/server";
import { tinta } from "@/lib/utils";

type Params = { params: Promise<{ club: string; nivel: string }> };

async function cargar({ params }: Params) {
  const { club: slug, nivel } = await params;
  return cargarDe(slug, nivel);
}

// Con `cache`: la página y su título piden lo mismo una sola vez.
const cargarDe = cache(async (slug: string, nivel: string) => {
  const { rangos } = await ajustesManada();
  const rango = rangos.find((r) => String(r.nivel) === nivel);
  if (!rango) notFound();
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("slug, nombre, color, logo_ruta, tipo").eq("slug", slug).maybeSingle();
  if (!club) notFound();
  return { club, rango, rangos };
});

export async function generateMetadata(p: Params): Promise<Metadata> {
  const { club, rango } = await cargar(p);
  return {
    title: `${rango.nombre} en ${club.nombre}`,
    description: `Rango ${rango.nombre} en la manada de ${club.nombre}: ${rango.lema}. Puntos por cada salida en moto, en Jauría.`,
  };
}

/**
 * «Soy Lobo de ruta en mi club»: la página que se comparte para presumir de rango. Pública y sin datos de nadie (solo
 * el rango y el club), con lo que hace falta para que quien la vea quiera rodar también: unirse a ese club o crear el suyo.
 */
export default async function RangoCompartido(p: Params) {
  const { club, rango, rangos } = await cargar(p);
  const logo = urlDeFoto(club.logo_ruta as string | null, "pequena");
  const grupo = club.tipo === "grupo";

  return (
    <div className="fondo-club min-h-dvh overflow-x-clip" style={{ "--primary": club.color } as React.CSSProperties}>
      <main className="mx-auto flex max-w-xl flex-col gap-10 px-5 py-6">
        <header className="flex items-center justify-between">
          <Marca />
          <Button asChild size="sm" variant="outline">
            <Link href="/entrar">Entrar</Link>
          </Button>
        </header>

        <section className="aparece relative flex flex-col items-center overflow-hidden text-center">
          <div
            aria-hidden="true"
            className="subida-rayos absolute top-0 size-[30rem] rounded-full opacity-40"
            style={{ background: `repeating-conic-gradient(${rango.color}55 0deg 8deg, transparent 8deg 20deg)` }}
          />
          <InsigniaRango rango={rango} className="relative size-44" />
          <p className="relative mt-5 font-bold tracking-[0.25em] text-muted-foreground uppercase">
            Rango {rango.nivel} de {rangos.length}
          </p>
          <h1 className="titular relative mt-1 text-6xl" style={tinta(rango.color)}>
            {rango.nombre}
          </h1>
          <p className="relative mt-3 text-xl text-foreground/90">{rango.lema}.</p>
          <p className="relative mt-6 flex items-center gap-3 rounded-2xl border border-tono/10 bg-card/70 px-4 py-3 text-lg">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-10 rounded-lg object-contain" />
            ) : null}
            <span>
              en la manada de <strong>{club.nombre as string}</strong>
            </span>
          </p>
        </section>

        <section className="canto rounded-3xl p-5">
          <h2 className="titular text-3xl">Así se sube de rango</h2>
          <p className="mt-2 text-lg text-foreground/85">
            Cada salida en moto suma 100 puntos y 1 más por kilómetro. Organizar, subir fotos y que voten tu moto también cuenta.
          </p>
          <ol className="mt-4 flex flex-col gap-2">
            {rangos.map((r) => {
              const hasta = r.nivel <= rango.nivel;
              return (
                <li key={r.nivel} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${r.nivel === rango.nivel ? "bg-tono/10" : ""}`}>
                  <InsigniaRango rango={r} className={`size-10 ${hasta ? "" : "opacity-40 grayscale"}`} />
                  <span className="flex-1 font-bold" style={tinta(hasta ? r.color : undefined)}>
                    {r.nombre}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{r.desde.toLocaleString("es-ES")} pts</span>
                  {hasta ? <Check className="size-5 text-exito" /> : <Lock className="size-4 text-muted-foreground" />}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="flex flex-col gap-3 text-center">
          <h2 className="titular text-4xl">¿Te vienes a rodar?</h2>
          <Button asChild size="lg" className="h-16 text-xl">
            <Link href={`/c/${club.slug as string}`}>
              Quiero unirme a {club.nombre as string}
              <ArrowRight className="size-6!" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/crear">{grupo ? "Crea tu grupo en Jauría" : "Crea tu club o grupo en Jauría"}</Link>
          </Button>
          <p className="text-muted-foreground">Sin instalar nada de tiendas: funciona en cualquier móvil.</p>
        </section>
      </main>
    </div>
  );
}
