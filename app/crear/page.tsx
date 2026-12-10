import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { pedirAlta } from "@/lib/acciones";
import { Antirrobots } from "@/components/antirrobots";
import { ElegirLocalidad } from "@/components/elegir-localidad";
import { enAnioGratis, euros, importeAnual } from "@/lib/planes";
import { clubPorSlug } from "@/lib/sesion";

export const metadata: Metadata = {
  title: "Crea la app de tu motoclub o grupo motero",
  description: "Pide Jauría para tu motoclub o para tu grupo de amigos moteros: salidas, chat, web del club y ranking. Al momento y sin instalar nada.",
  alternates: { canonical: "/crear" },
};

// «Crea tu club o grupo»: cualquiera lo crea sin cuenta. Le llega un correo y, al tocar su botón, se crea y entra como
// presidente (migraciones 140 y 142). Nace privado hasta que la administración lo revisa.
export default async function CrearClub({ searchParams }: { searchParams: Promise<{ tipo?: string; padrino?: string }> }) {
  const parametros = await searchParams;
  const tipo = parametros.tipo === "grupo" ? "grupo" : "club";
  // Con el enlace de un club que ya está en Jauría («Traed a otro club y pagad menos»): ese club es el padrino.
  const padrino = parametros.padrino && /^[a-z0-9-]{1,60}$/.test(parametros.padrino) ? await clubPorSlug(parametros.padrino) : null;
  const opciones = [
    { valor: "club", titulo: "Un motoclub", detalle: "Con presidente, junta, socios y cuotas." },
    { valor: "grupo", titulo: "Un grupo de amigos", detalle: "Quedáis para rodar y tenéis nombre y logo, pero sin cargos ni cuotas." },
  ] as const;

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-5 py-8">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Volver a la portada" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
          <Marca />
        </Link>
      </header>

      <section className="aparece">
        <p className="rotulo mb-3 text-primary">En un minuto, sin esperar</p>
        <h1 className="titular text-5xl">
          Crea tu <span className="text-primary">club</span> o tu <span className="text-primary">grupo</span>
        </h1>
        <p className="mt-4 text-lg text-foreground/85">
          Dinos quiénes sois, confirma tu correo y entras al mando: pones el logo, la foto y los colores, e invitas a tu gente por WhatsApp.
        </p>
      </section>

      {/* Lo que cuesta, antes de pedirlo: el año gratis y el precio de fundador. */}
      <p className="border-l-4 border-primary py-1 pl-4">
        <span>
          {enAnioGratis() ? (
            <>
              <strong>Gratis hasta el 30 de abril de 2027.</strong> Si entráis antes, sois <strong>fundadores</strong>: después pagáis la mitad
              mientras sigáis ({euros(importeAnual("club", true) ?? 0)} al año un club de hasta 50 y {euros(importeAnual("grupo", true) ?? 0)} un grupo de hasta 50). Hasta 15 personas, gratis siempre.{" "}
            </>
          ) : (
            <>
              <strong>El primer mes, con todo y sin pagar.</strong> Después, {euros(importeAnual("club", false) ?? 0)} al año un club de hasta 50 y{" "}
              {euros(importeAnual("grupo", false) ?? 0)} un grupo de hasta 50. Hasta 15 personas, gratis siempre.{" "}
            </>
          )}
          <Link href="/#precios" className="font-semibold text-primary">
            Ver precios
          </Link>
        </span>
      </p>

      <Card className="p-5">
        <Formulario accion={pedirAlta} boton="Quiero Jauría para los míos" tamano="lg">
          {padrino ? (
            <>
              <input type="hidden" name="padrino" value={padrino.slug} />
              <p className="border-l-4 border-primary py-1 pl-3">
                Venís de parte de <strong>{padrino.nombre}</strong>.
              </p>
            </>
          ) : null}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-lg font-bold">¿Qué sois?</legend>
            {opciones.map(({ valor, titulo, detalle }) => (
              <label
                key={valor}
                className="flex cursor-pointer items-center gap-4 rounded-xl border-2 border-input p-4 transition-colors has-checked:border-primary has-checked:bg-primary/10"
              >
                <input type="radio" name="tipo" value={valor} defaultChecked={tipo === valor} className="sr-only" />
                <span>
                  <span className="block text-lg font-bold">{titulo}</span>
                  <span className="text-muted-foreground">{detalle}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <Campo
            etiqueta="Nombre del club o grupo"
            htmlFor="nombre_club"
            ayuda="El de la peña, no el tuyo. Si sois amigos y no tenéis nombre, uno cualquiera: «Los de los domingos». Se cambia cuando queráis."
          >
            <Input id="nombre_club" name="nombre_club" required maxLength={80} placeholder="Moteros del Cabo" />
          </Campo>
          {/* Solo pueblos y ciudades de verdad: así el club sale ya en el mapa de clubes (el punto lo afinan en «Web del club»). */}
          <Campo etiqueta="Pueblo o ciudad" htmlFor="localidad">
            <ElegirLocalidad ayuda="Donde soléis quedar. Sale en el mapa de clubes; el sitio exacto lo afináis luego." />
          </Campo>
          <Campo etiqueta="¿Cuántos sois, más o menos?" htmlFor="miembros">
            <Input id="miembros" name="miembros" inputMode="numeric" maxLength={40} placeholder="25" />
          </Campo>
          <Campo etiqueta="Tu nombre" htmlFor="contacto_nombre">
            <Input id="contacto_nombre" name="contacto_nombre" required maxLength={80} autoComplete="name" />
          </Campo>
          <Campo etiqueta="Tu teléfono (opcional)" htmlFor="contacto_telefono" ayuda="Por si necesitas ayuda para empezar: te escribimos por WhatsApp.">
            <Input id="contacto_telefono" name="contacto_telefono" type="tel" inputMode="tel" maxLength={30} autoComplete="tel" />
          </Campo>
          <Campo etiqueta="Tu email" htmlFor="contacto_email" ayuda="Te llega un correo con un botón: al tocarlo se crea y entras.">
            <Input id="contacto_email" name="contacto_email" type="email" required maxLength={160} autoComplete="email" />
          </Campo>
          <Campo etiqueta="¿Algo más? (opcional)" htmlFor="mensaje">
            <Textarea id="mensaje" name="mensaje" maxLength={1000} placeholder="Ahora nos organizamos por un grupo de WhatsApp de 40 personas…" />
          </Campo>
          {/* Campo trampa para programas que rellenan formularios solos: las personas no lo ven. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
            <label htmlFor="web">No rellenar</label>
            <input id="web" name="web" tabIndex={-1} autoComplete="off" />
          </div>
          <Antirrobots />
        </Formulario>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        Solo usamos estos datos para darte de alta y ayudarte. ¿Ya estáis dentro?{" "}
        <Link href="/entrar" className="font-semibold text-primary">
          Entrar
        </Link>
      </p>

      <footer className="mt-auto pt-4 text-center">
        <Pie />
      </footer>
    </main>
  );
}
