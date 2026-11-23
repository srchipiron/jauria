import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronRight, Globe, Megaphone, Smartphone } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { TituloSeccion } from "@/components/tarjetas";
import { crearCliente } from "@/lib/supabase/server";
import { misClubes } from "@/lib/sesion";
import type { Club } from "@/lib/tipos";

// Portada de Jauría. Quien ya ha entrado va directo a su club (es la pantalla que abre la app instalada).
export default async function Portada() {
  const mios = await misClubes();
  if (mios[0]) redirect(`/c/${mios[0].slug}/inicio`);

  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id, slug, nombre, lema, localidad, provincia, color").order("nombre");
  const clubes = (data ?? []) as Pick<Club, "id" | "slug" | "nombre" | "lema" | "localidad" | "provincia" | "color">[];

  const ventajas = [
    { Icono: Globe, titulo: "La web del club", texto: "Portada, noticias y salidas abiertas, sin montar nada." },
    { Icono: Megaphone, titulo: "Noticias para los socios", texto: "Lo que es de puertas adentro, solo lo ven los socios." },
    { Icono: CalendarDays, titulo: "Salidas con «me apunto»", texto: "Día, hora, punto de encuentro y quién va, de un vistazo." },
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-10 px-5 py-8">
      <header className="flex items-center justify-between">
        <Marca />
        <Button asChild size="sm" variant="outline">
          <Link href="/entrar">Entrar</Link>
        </Button>
      </header>

      <section>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight">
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
        <TituloSeccion>Clubes</TituloSeccion>
        <ul className="flex flex-col gap-3">
          {clubes.map((club) => (
            <li key={club.id}>
              <Link href={`/c/${club.slug}`} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="flex items-center gap-4 transition-colors hover:border-primary/60 active:bg-muted">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: club.color }} />
                  <div className="min-w-0 flex-1">
                    <CardTitle>{club.nombre}</CardTitle>
                    <CardDescription>{[club.localidad, club.provincia].filter(Boolean).join(" · ")}</CardDescription>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <TituloSeccion>Qué tiene</TituloSeccion>
        <ul className="flex flex-col gap-3">
          {ventajas.map(({ Icono, titulo, texto }) => (
            <li key={titulo} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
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
