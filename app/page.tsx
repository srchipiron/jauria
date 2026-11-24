import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Globe, MapPin, Megaphone, Search, Smartphone } from "lucide-react";
import { FondoGenerico } from "@/components/fondo-generico";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { urlDeFoto } from "@/lib/fotos";
import { estadoAdmin, misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { Club } from "@/lib/tipos";

type ClubDeLista = Pick<Club, "id" | "slug" | "nombre" | "lema" | "localidad" | "provincia" | "color" | "logo_ruta" | "portada_ruta">;

// Cuántos clubes se enseñan de una vez. A partir de unos pocos aparece el buscador.
const TOPE = 24;
const CON_BUSCADOR_DESDE = 7;

// Portada de Jauría. Quien ya ha entrado va directo a su club (es la pantalla que abre la app instalada).
export default async function Portada({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const mios = await misClubes();
  if (mios[0]) redirect(`/c/${mios[0].slug}/inicio`);
  if ((await estadoAdmin()) !== null) redirect("/admin");

  // Lo que se busca, sin signos que puedan romper el filtro.
  const q = ((await searchParams).q ?? "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40);

  const supabase = await crearCliente();
  let consulta = supabase
    .from("clubes")
    .select("id, slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta", { count: "exact" })
    .order("nombre")
    .limit(TOPE);
  if (q) consulta = consulta.or(`nombre.ilike.%${q}%,localidad.ilike.%${q}%,provincia.ilike.%${q}%`);
  const { data, count } = await consulta;
  const clubes = (data ?? []) as ClubDeLista[];
  const total = count ?? clubes.length;

  const ventajas = [
    { Icono: Globe, titulo: "La web del club", texto: "Portada, noticias y salidas abiertas, sin montar nada." },
    { Icono: Megaphone, titulo: "Noticias para los socios", texto: "Lo que es de puertas adentro, solo lo ven los socios." },
    { Icono: CalendarDays, titulo: "Salidas con «me apunto»", texto: "Día, hora, punto de encuentro y quién va, de un vistazo." },
  ];

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-10 px-5 py-8">
      <header className="flex items-center justify-between">
        <Marca />
        <Button asChild size="sm" variant="outline">
          <Link href="/entrar">Entrar</Link>
        </Button>
      </header>

      <section className="aparece">
        <h1 className="titular text-5xl">
          La app de tu <span className="text-primary">motoclub</span>
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          La web del club, las noticias y las salidas en un solo sitio. Cada club lo lleva por su cuenta.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Button asChild size="lg">
            <Link href="/entrar">Soy socio: entrar</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/instalar">
              <Smartphone />
              Cómo instalarla en el móvil
            </Link>
          </Button>
        </div>
      </section>

      <section>
        <TituloSeccion id="clubes">Clubes</TituloSeccion>

        {total >= CON_BUSCADOR_DESDE || q ? (
          <form action="/#clubes" className="mb-3 flex gap-2">
            <Input name="q" type="search" defaultValue={q} placeholder="Busca por nombre o localidad" aria-label="Buscar club" />
            <Button type="submit" variant="outline" aria-label="Buscar">
              <Search />
            </Button>
          </form>
        ) : null}

        {clubes.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {clubes.map((club) => {
              const portada = urlDeFoto(club.portada_ruta);
              const logo = urlDeFoto(club.logo_ruta);
              return (
                // Cada tarjeta lleva el color y la imagen de su club.
                <li key={club.id} style={{ "--primary": club.color } as React.CSSProperties}>
                  <Link
                    href={`/c/${club.slug}`}
                    className="aparece group relative isolate flex h-40 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 p-4 outline-none transition-transform hover:border-primary/70 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]"
                  >
                    {portada ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={portada} alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : (
                      <FondoGenerico className="absolute inset-0 -z-20 transition-transform duration-500 group-hover:scale-105" />
                    )}
                    <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/60 to-transparent" />
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />
                    <span className="flex items-end gap-3">
                      {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl border border-white/15 bg-background/70 object-contain p-0.5" />
                      ) : null}
                      <span className="min-w-0">
                        <span className="titular block text-2xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">{club.nombre}</span>
                        {club.localidad || club.provincia ? (
                          <span className="mt-1 flex items-center gap-1 text-sm font-medium text-foreground/85">
                            <MapPin className="size-4 shrink-0 text-primary" />
                            <span className="truncate">{[club.localidad, club.provincia].filter(Boolean).join(" · ")}</span>
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Vacio>{q ? `No hay ningún club que coincida con «${q}».` : "Todavía no hay clubes."}</Vacio>
        )}

        {total > clubes.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Se enseñan {clubes.length} de {total} clubes. Usa el buscador para encontrar el tuyo.
          </p>
        ) : null}
        {q ? (
          <Link href="/#clubes" className="mt-3 inline-block text-sm font-semibold text-primary">
            Ver todos los clubes
          </Link>
        ) : null}
      </section>

      <section>
        <TituloSeccion>Qué tiene</TituloSeccion>
        <ul className="flex flex-col gap-3">
          {ventajas.map(({ Icono, titulo, texto }) => (
            <li key={titulo} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Icono className="size-5" />
              </span>
              <div>
                <p className="font-semibold">{titulo}</p>
                <p className="text-sm text-muted-foreground">{texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-auto flex flex-col gap-2 pt-4 text-center text-sm text-muted-foreground">
        <span>Jauría · la app de tu motoclub</span>
        <Pie />
      </footer>
    </main>
  );
}
