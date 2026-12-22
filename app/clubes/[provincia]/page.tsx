import { CalendarioDeRutas } from "@/components/calendario-de-rutas";
import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { DirectorioClubes, type ClubDelDirectorio } from "@/components/directorio-clubes";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { TarjetaSalida, TituloSeccion } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { DIAS_DE_PRUEBA, enAnioGratis } from "@/lib/planes";
import { provinciaDe } from "@/lib/provincias";
import { provinciaPorSlug, sitioPublico, slugDeProvincia } from "@/lib/seo";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

type Props = { params: Promise<{ provincia: string }> };

const COLUMNAS_CLUB = "id, slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta, tipo, sede_lat, sede_lon";

// Los clubes y grupos de una provincia y sus rutas abiertas: la página que sale al buscar «motoclub en Almería» o
// «rutas en moto por Almería». Pública. Una provincia sin clubes no se deja a los buscadores (página vacía).
// Con `cache`: la página y su título la piden una sola vez.
const cargar = cache(async function cargar(slug: string) {
  const provincia = provinciaPorSlug(slug);
  if (!provincia) return null;
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("clubes").select(COLUMNAS_CLUB).eq("activo", true).order("nombre").limit(500);
  // Sin esto, un fallo dejaba la provincia «sin clubes» y le decía a Google que no la guardara.
  if (error) throw new Error(error.message);
  const clubes = ((data ?? []) as (ClubDelDirectorio & { id: string })[]).filter((c) => provinciaDe(c.provincia)?.nombre === provincia.nombre);
  const { data: salidas } = clubes.length
    ? await supabase
        .from("salidas")
        .select(COLUMNAS_SALIDA)
        .in("club_id", clubes.map((c) => c.id))
        .eq("abierta", true)
        .eq("oficial", true)
        .eq("estado", "programada")
        .gte("fecha", new Date().toISOString())
        .order("fecha")
        .limit(12)
    : { data: [] };
  return { provincia, clubes, salidas: (salidas ?? []) as Salida[] };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cargado = await cargar((await params).provincia);
  if (!cargado) return {};
  const { provincia, clubes, salidas } = cargado;
  const titulo = `Motoclubs y grupos moteros en ${provincia.nombre}`;
  const descripcion = clubes.length
    ? `${clubes.length === 1 ? "Un motoclub o grupo" : `${clubes.length} motoclubs y grupos`} de ${provincia.nombre} en Jauría${salidas.length ? ` y ${salidas.length} rutas en moto abiertas a quien quiera venir` : ""}. Conócelos y sal a rodar.`
    : `Motoclubs y grupos moteros de ${provincia.nombre} en Jauría. ¿Tienes club o grupo? Créalo gratis.`;
  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: `/clubes/${slugDeProvincia(provincia)}` },
    openGraph: { title: titulo, description: descripcion },
    ...(clubes.length ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function ClubesDeLaProvincia({ params }: Props) {
  const cargado = await cargar((await params).provincia);
  if (!cargado) notFound();
  const { provincia, clubes, salidas } = cargado;
  const slugs = new Map(clubes.map((c) => [c.id, c.slug]));
  const sitio = sitioPublico();
  // Para Google: la lista de clubes de la provincia.
  const datos = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Motoclubs y grupos moteros en ${provincia.nombre}`,
    itemListElement: clubes.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${sitio}/c/${c.slug}`, name: c.nombre })),
  };

  return (
    <div className="fondo-club min-h-dvh">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-6xl lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <Marca />
          <Button asChild size="sm" variant="outline">
            <Link href="/clubes">Toda España</Link>
          </Button>
        </header>

        <section className="aparece">
          <p className="mb-3 rotulo flex items-center gap-2 text-primary">
            <MapPin className="size-4" />
            {provincia.nombre}
          </p>
          <h1 className="titular text-5xl">Motoclubs y grupos moteros en {provincia.nombre}</h1>
          <p className="mt-3 text-xl text-foreground/90">
            {clubes.length
              ? `Los clubes y grupos de ${provincia.nombre} que ruedan con Jauría: su web, sus salidas abiertas y cómo unirte.`
              : `Todavía no hay ningún club ni grupo de ${provincia.nombre} en Jauría. ¿Tienes uno? Sé el primero.`}
          </p>
        </section>

        {clubes.length ? <DirectorioClubes clubes={clubes} sinProvincias /> : null}

        {salidas.length ? (
          <section>
            <TituloSeccion>Rutas en moto abiertas en {provincia.nombre}</TituloSeccion>
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
              {salidas.map((s) => (
                <TarjetaSalida key={s.id} salida={s} href={`/c/${slugs.get(s.club_id)}/salida/${s.id}`} />
              ))}
            </div>
            <p className="mt-3 text-muted-foreground">A las salidas abiertas puede ir quien quiera conocer al club, con cualquier moto.</p>
          </section>
        ) : null}

        {clubes.length ? <CalendarioDeRutas sitio={sitioPublico()} provincia={provincia.nombre} /> : null}

        <section className="border-t border-tono/10 pt-6">
          <h2 className="text-2xl font-bold">¿Tienes club o grupo en {provincia.nombre}?</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            Salidas con mapa y «Me apunto», chat, avisos, la web del club y el ranking.{" "}
            {enAnioGratis() ? "Gratis hasta el 30 de abril de 2027." : `Probadla ${DIAS_DE_PRUEBA} días gratis.`}
          </p>
          <Button asChild size="lg" className="mt-4">
            <Link href="/crear">Pide Jauría para el tuyo</Link>
          </Button>
        </section>
      </main>
      <HechoConJauria />
    </div>
  );
}
