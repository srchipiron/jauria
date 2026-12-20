import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, EllipsisVertical, MonitorSmartphone, PlusSquare, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APK } from "@/lib/apk";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { PorQueEsSegura } from "@/app/instalar/segura";
import { Card, CardTitle } from "@/components/ui/card";
import { clubPorSlug } from "@/lib/sesion";

export const metadata: Metadata = {
  title: "Cómo instalarla",
  description: "Cómo poner Jauría en el móvil como una app, en Android o iPhone, sin pasar por las tiendas y en unos pocos toques desde el navegador.",
  alternates: { canonical: "/instalar" },
};

type Paso = { texto: React.ReactNode; Icono?: React.ComponentType<{ className?: string }> };

const IPHONE: Paso[] = [
  { texto: <>Abre esta página con <strong>Safari</strong> (con otros navegadores del iPhone puede no salir la opción).</> },
  { texto: <>Toca el botón <strong>Compartir</strong>: el cuadrado con la flecha hacia arriba.</>, Icono: Share },
  { texto: <>Baja en la lista y elige <strong>«Añadir a pantalla de inicio»</strong>.</>, Icono: PlusSquare },
  { texto: <>Toca <strong>«Añadir»</strong>. Jauría aparece con su icono, como una app más.</> },
];

const ANDROID: Paso[] = [
  { texto: <>Abre esta página con <strong>Chrome</strong>.</> },
  { texto: <>Toca los <strong>tres puntos</strong> de arriba a la derecha.</>, Icono: EllipsisVertical },
  { texto: <>Elige <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.</>, Icono: MonitorSmartphone },
  { texto: <>Confirma con <strong>«Instalar»</strong>. Jauría aparece con su icono, como una app más.</> },
];

const APK_PASOS: Paso[] = [
  { texto: <>Toca <strong>«Descargar para Android»</strong> y espera a que baje (pesa muy poco).</>, Icono: Download },
  { texto: <>Abre el archivo <strong>jauria.apk</strong> desde el aviso de descarga o desde «Descargas».</> },
  {
    texto: (
      <>
        Si el móvil dice que no deja instalar apps de este origen, toca <strong>«Ajustes»</strong>, activa <strong>«Permitir de esta fuente»</strong> y vuelve atrás.
      </>
    ),
  },
  {
    texto: (
      <>
        Toca <strong>«Instalar»</strong>. Si sale el aviso de Google Play Protect de «app no reconocida», es porque no viene de la tienda: toca{" "}
        <strong>«Más detalles»</strong> y <strong>«Instalar de todas formas»</strong>.
      </>
    ),
  },
];

function Pasos({ titulo, pasos }: { titulo: string; pasos: Paso[] }) {
  return (
    <Card>
      <CardTitle className="text-xl">{titulo}</CardTitle>
      <ol className="mt-4 flex flex-col gap-4">
        {pasos.map(({ texto, Icono }, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</span>
            <p className="flex-1 pt-1 leading-relaxed">{texto}</p>
            {Icono ? <Icono className="mt-1 size-6 shrink-0 text-primary" /> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}

export default async function Instalar({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const { club: slug } = await searchParams;
  const club = slug ? await clubPorSlug(slug) : null;

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-5 py-8" style={club ? ({ "--primary": club.color } as React.CSSProperties) : undefined}>
      <Link href={club ? `/c/${club.slug}/inicio` : "/"} className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club ? club.nombre : "Volver"}
      </Link>

      <div>
        <Marca />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Cómo instalarla</h1>
        <p className="mt-2 text-muted-foreground">
          Jauría se instala desde el navegador, sin pasar por la tienda. Tarda medio minuto y se queda en la pantalla de inicio.
        </p>
      </div>

      <Pasos titulo="En iPhone" pasos={IPHONE} />
      <Pasos titulo="En Android" pasos={ANDROID} />

      <section id="apk" className="flex scroll-mt-6 flex-col gap-3">
        <h2 className="text-xl font-bold">En Android, también como app para descargar</h2>
        <p className="text-muted-foreground">
          Si prefieres una app de las de siempre, o se la quieres pasar a alguien por WhatsApp, aquí tienes el archivo de instalación. No es de Google Play: lo
          ponemos nosotros. Por dentro es la misma Jauría, así que <strong className="text-foreground">se actualiza sola</strong>, sin volver a descargar nada.
        </p>
        <p className="text-muted-foreground">
          Y hace lo que la web sola no puede: <strong className="text-foreground">seguir compartiendo tu ubicación con el móvil bloqueado</strong> durante una
          salida, y que los avisos lleguen mejor. <a href="#segura" className="font-semibold text-primary underline">Por qué es segura</a>.
        </p>
        <Button asChild size="lg" className="h-14 text-lg">
          <a href={APK} download="jauria.apk">
            <Download className="size-5!" />
            Descargar para Android
          </a>
        </Button>
        <Pasos titulo="Cómo se instala el archivo" pasos={APK_PASOS} />
        <p className="text-sm text-muted-foreground">Necesita Chrome instalado (viene en casi todos los Android). En iPhone no hay archivo: usa los pasos de Safari.</p>
      </section>

      <PorQueEsSegura />

      <p className="text-sm text-muted-foreground">
        ¿No te sale la opción? Comprueba que has abierto la página en Safari (iPhone) o Chrome (Android) y no dentro de WhatsApp u otra app.
      </p>

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
