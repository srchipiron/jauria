import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { fechaLarga, hora, mesYAnio } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Concentraciones y eventos moteros",
  alternates: { canonical: "/concentraciones" },
  description: "El calendario de concentraciones, rutas con inscripción y eventos que organizan los motoclubes y grupos de Jauría, mes a mes.",
};

type Evento = {
  id: string;
  titulo: string;
  fecha: string;
  punto_encuentro: string;
  inscripcion_precio: number | null;
  clubes: { slug: string; nombre: string; provincia: string | null; localidad: string | null };
};

const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

// Calendario de concentraciones (compendio, punto 14): las salidas abiertas y oficiales con inscripción de todos los
// clubes, de aquí a un año, por meses. Público. No hace falta marcar nada: un club que abre una salida con inscripción
// y la pone abierta, sale aquí.
export default async function Concentraciones() {
  const supabase = await crearCliente();
  const ahora = new Date();
  const { data } = await supabase
    .from("salidas")
    .select("id, titulo, fecha, punto_encuentro, inscripcion_precio, clubes!inner(slug, nombre, provincia, localidad)")
    .eq("abierta", true)
    .eq("oficial", true)
    .eq("inscripcion", true)
    .eq("estado", "programada")
    .gte("fecha", ahora.toISOString())
    .lte("fecha", new Date(ahora.getTime() + 366 * 24 * 3600 * 1000).toISOString())
    .order("fecha")
    .limit(300);
  const eventos = (data ?? []) as unknown as Evento[];
  const meses = new Map<string, Evento[]>();
  for (const e of eventos) {
    const mes = mesYAnio(e.fecha);
    meses.set(mes, [...(meses.get(mes) ?? []), e]);
  }

  return (
    <div className="fondo-club min-h-dvh">
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-4xl lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <Marca />
          <Button asChild size="sm" variant="outline">
            <Link href="/rutas">Rutas abiertas</Link>
          </Button>
        </header>

        <section>
          <p className="rotulo text-primary">Calendario</p>
          <h1 className="titular text-4xl sm:text-5xl">Concentraciones y eventos</h1>
          <p className="mt-3 text-xl text-foreground/90">
            Lo que organizan los motoclubes y grupos de Jauría con inscripción y abierto a todo el mundo, mes a mes. Toca uno para ver el día, el sitio y
            cómo apuntarte.
          </p>
        </section>

        {eventos.length ? (
          [...meses].map(([mes, lista]) => (
            <section key={mes}>
              <h2 className="mb-2 border-b border-tono/10 pb-2 text-2xl font-bold first-letter:uppercase">{mes}</h2>
              <ul>
                {lista.map((e) => (
                  <li key={e.id} className="border-b border-tono/10">
                    <Link href={`/c/${e.clubes.slug}/salida/${e.id}`} className="flex min-h-16 items-center gap-3 py-3 hover:bg-muted">
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-bold">{e.titulo}</span>
                        <span className="block text-muted-foreground">
                          {fechaLarga(e.fecha)}, {hora(e.fecha)} · {[e.clubes.localidad, e.clubes.provincia].filter(Boolean).join(", ") || e.punto_encuentro}
                        </span>
                        <span className="block text-sm">
                          {e.clubes.nombre}
                          {e.inscripcion_precio ? ` · ${euros(Number(e.inscripcion_precio))}` : " · gratis"}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className="flex flex-col gap-2 border-l-4 border-primary py-2 pl-4">
            <p className="text-lg">Aún no hay concentraciones anunciadas. En cuanto un club abra la inscripción de la suya, saldrá aquí.</p>
            <Link href="/rutas" className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline underline-offset-4">
              Mientras, mira las rutas abiertas
            </Link>
          </div>
        )}

        <section className="border-t border-tono/10 pt-6">
          <h2 className="titular text-3xl">¿Tu club organiza una?</h2>
          <p className="mt-2 text-lg text-foreground/85">
            Crea la salida en Jauría, ábrela a todo el mundo y ponle inscripción: sale aquí sola, y la gente se apunta y paga como le digas.
          </p>
          <Button asChild size="lg" className="mt-4">
            <Link href="/crear">Crea tu club o grupo</Link>
          </Button>
        </section>
      </main>
      <HechoConJauria />
    </div>
  );
}
