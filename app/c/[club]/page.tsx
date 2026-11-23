import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Simbolo } from "@/components/marca";
import { TarjetaNoticia, TarjetaSalida, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { pedirUnirse } from "@/lib/acciones";
import { clubPorSlug, misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Noticia, type Salida } from "@/lib/tipos";

type Props = { params: Promise<{ club: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return club ? { title: club.nombre, description: club.lema ?? undefined } : {};
}

// Web pública del club: se ve sin sesión. Aquí solo se piden noticias públicas y salidas abiertas
// (y aunque se pidiera más, la base de datos no lo daría).
export default async function WebDelClub({ params }: Props) {
  const { club: slug } = await params;
  const club = await clubPorSlug(slug);
  if (!club) notFound();

  const supabase = await crearCliente();
  const [{ data: salidas }, { data: noticias }, mios] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).eq("abierta", true).eq("estado", "programada")
      .gte("fecha", new Date().toISOString()).order("fecha").limit(6),
    supabase.from("noticias").select("*").eq("club_id", club.id).eq("visibilidad", "publica")
      .order("publicada_en", { ascending: false }).limit(6),
    misClubes(),
  ]);
  const soySocio = mios.some((c) => c.club_id === club.id);
  const lugar = [club.localidad, club.provincia].filter(Boolean).join(", ");

  return (
    <div style={{ "--primary": club.color } as React.CSSProperties}>
      <header className="border-b bg-gradient-to-b from-primary/20 to-transparent">
        <div className="mx-auto max-w-2xl px-5 pt-8 pb-10">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted-foreground">
            {lugar ? <span className="inline-flex items-center gap-1"><MapPin className="size-4" />{lugar}</span> : null}
            {club.fundado_en ? <span>Desde {club.fundado_en}</span> : null}
          </p>
          <h1 className="mt-3 text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">{club.nombre}</h1>
          {club.lema ? <p className="mt-2 text-xl font-medium text-primary">{club.lema}</p> : null}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="sm:flex-1">
              <a href="#unirme">Quiero unirme</a>
            </Button>
            <Button asChild size="lg" variant="outline" className="sm:flex-1">
              {soySocio ? <Link href={`/c/${club.slug}/inicio`}>Ir a mi club</Link> : <Link href={`/entrar?club=${club.slug}`}>Soy socio: entrar</Link>}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-5 py-8">
        <section>
          <TituloSeccion>Próximas salidas abiertas</TituloSeccion>
          <div className="flex flex-col gap-3">
            {salidas?.length ? (
              (salidas as Salida[]).map((salida) => <TarjetaSalida key={salida.id} salida={salida} />)
            ) : (
              <Vacio>Ahora mismo no hay salidas abiertas anunciadas.</Vacio>
            )}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            A las salidas abiertas puede venir quien quiera conocernos. Para apuntarte, escríbenos más abajo.
          </p>
        </section>

        <section>
          <TituloSeccion>Noticias</TituloSeccion>
          <div className="flex flex-col gap-3">
            {noticias?.length ? (
              (noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} />)
            ) : (
              <Vacio>Todavía no hay noticias publicadas.</Vacio>
            )}
          </div>
        </section>

        {club.descripcion ? (
          <section>
            <TituloSeccion>Quiénes somos</TituloSeccion>
            <p className="text-lg leading-relaxed text-foreground/90">{club.descripcion}</p>
          </section>
        ) : null}

        <section>
          <TituloSeccion id="unirme">Quiero unirme</TituloSeccion>
          <div className="rounded-xl border bg-card p-4">
            <p className="mb-4 text-muted-foreground">Déjanos tus datos y la junta te escribe. Sin compromiso.</p>
            <Formulario accion={pedirUnirse.bind(null, club.slug)} boton="Enviar a la junta">
              <Campo etiqueta="Nombre" htmlFor="nombre">
                <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} />
              </Campo>
              <Campo etiqueta="Email" htmlFor="email">
                <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={200} />
              </Campo>
              <Campo etiqueta="Teléfono (opcional)" htmlFor="telefono">
                <Input id="telefono" name="telefono" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} />
              </Campo>
              <Campo etiqueta="Tu moto (opcional)" htmlFor="moto">
                <Input id="moto" name="moto" maxLength={120} />
              </Campo>
              <Campo etiqueta="¿Algo que quieras contarnos? (opcional)" htmlFor="mensaje">
                <Textarea id="mensaje" name="mensaje" maxLength={2000} />
              </Campo>
            </Formulario>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <Link href="/" className="mx-auto flex max-w-2xl items-center justify-center gap-2 px-5 py-6 text-sm text-muted-foreground hover:text-foreground">
          <Simbolo className="size-5" />
          Hecho con Jauría · la app de tu motoclub
        </Link>
      </footer>
    </div>
  );
}
