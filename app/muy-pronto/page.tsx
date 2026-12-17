import type { Metadata } from "next";
import { ArrowRight, CalendarCheck, IdCard, Mail, MessagesSquare, Trophy } from "lucide-react";
import { EmblemaLobo, Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";

// Lo que se ve en jauria.club mientras no exista el sitio real (el middleware lo pone en la raíz de esa dirección):
// que Jauría está a punto de salir y que ya se puede probar en el sitio de pruebas. Cuando el sitio real esté montado,
// jauria.club pasa a ser la app y esta página deja de enseñarse sola (`NEXT_PUBLIC_ENTORNO=real`).

const PRUEBAS = "https://pruebas.jauria.club";
const INSTAGRAM = "https://www.instagram.com/jauriamoto/";
const FACEBOOK = "https://www.facebook.com/jauriamoto";
const CORREO = "hola@jauria.club";

export const metadata: Metadata = {
  title: { absolute: "Jauría · la app para rodar en grupo · Muy pronto" },
  description: "Salidas, chat, rangos y carné para tu motoclub, tu grupo o tus amigos moteros. Ya la puedes probar.",
};

const COSAS = [
  { icono: CalendarCheck, titulo: "Salidas", texto: "«Me apunto», plazas, punto de encuentro y ruta en el mapa." },
  { icono: MessagesSquare, titulo: "Chat del club", texto: "Todo lo del grupo de WhatsApp, pero ordenado." },
  { icono: Trophy, titulo: "Ranking", texto: "Puntos por rodar y rangos de Cachorro a Leyenda." },
  { icono: IdCard, titulo: "Carné digital", texto: "Con QR, en el móvil, y descuentos en comercios." },
];

/** El dibujo de Instagram (la cámara), con el mismo trazo que los demás iconos. */
function Instagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

/** La «f» de Facebook, con el mismo trazo que los demás iconos. */
function Facebook({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V21" />
      <path d="M6 11h8" />
    </svg>
  );
}

export default function MuyPronto() {
  return (
    <main className="relative min-h-dvh overflow-hidden">
      {/* Franja de carretera abajo. */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2 bg-[repeating-linear-gradient(90deg,#f97316_0_56px,transparent_56px_96px)] opacity-80" />

      <div className="relative mx-auto flex max-w-2xl flex-col items-center px-5 pt-8 pb-16 text-center">
        <Marca />

        <p className="rotulo mt-5 flex items-center gap-2 text-orange-700 dark:text-orange-300">
          Muy pronto · ya la puedes probar
        </p>

        <EmblemaLobo className="aparece mt-3 size-44 sm:size-80" />

        <h1 className="titular mt-2 text-[2.6rem] leading-[0.92] sm:text-7xl">
          Las salidas del grupo,
          <br />
          <span className="text-primary">en su sitio.</span>
        </h1>
        <p className="mt-4 max-w-lg text-muted-foreground sm:text-lg">
          La app para rodar en grupo: salidas, chat, rangos y carné para tu motoclub, tu grupo o tus amigos moteros. Sin instalar
          nada de las tiendas.
        </p>

        <div className="mt-6 flex w-full flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <a href={PRUEBAS}>
              Pruébala ya <ArrowRight className="size-5" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
            <a href={`${PRUEBAS}/crear`}>Pide tu club o grupo</a>
          </Button>
        </div>
        <p className="mt-4 max-w-md text-sm text-muted-foreground">
          Es la versión de pruebas: entra, cotillea y pide tu club. Lo que pongas ahí puede borrarse cuando estrenemos la versión
          definitiva. Gratis para todos hasta el 30 de abril de 2027.
        </p>

        <ul className="mt-12 grid w-full gap-3 text-left sm:grid-cols-2">
          {COSAS.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="flex gap-3 rounded-2xl border border-tono/[0.08] bg-card/70 p-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Icono className="size-6" />
              </span>
              <span>
                <span className="block font-bold">{titulo}</span>
                <span className="block text-sm text-muted-foreground">{texto}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-col items-center gap-3">
          <p className="titular text-2xl">Síguenos y escríbenos</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="outline">
              <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
                <Instagram className="size-5" /> @jauriamoto
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={FACEBOOK} target="_blank" rel="noopener noreferrer">
                <Facebook className="size-5" /> Facebook
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={`mailto:${CORREO}`}>
                <Mail className="size-5" /> {CORREO}
              </a>
            </Button>
          </div>
        </div>

        <p className="mt-14 text-xs text-muted-foreground">
          Jauría · la app para rodar en grupo ·{" "}
          <a href={`${PRUEBAS}/aviso-legal`} className="underline underline-offset-2">
            Aviso legal
          </a>{" "}
          ·{" "}
          <a href={`${PRUEBAS}/privacidad`} className="underline underline-offset-2">
            Privacidad
          </a>
        </p>
      </div>
    </main>
  );
}
