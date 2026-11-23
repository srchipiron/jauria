import Link from "next/link";
import { ChevronRight, Clock, Globe, Lock, MapPin, Navigation, Route, Users } from "lucide-react";
import { enlacesParaLlegar } from "@/lib/gpx";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { fechaCorta, hora, textoPlazas, trozosFecha } from "@/lib/formato";
import type { Noticia, Salida } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Recuadro con el día de la salida: «dom / 29 / nov». */
export function RecuadroFecha({ iso, className }: { iso: string; className?: string }) {
  const { semana, dia, mes } = trozosFecha(iso);
  return (
    <div className={cn("flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-lg bg-primary/15 py-2.5 text-primary", className)}>
      <span className="text-xs font-semibold uppercase">{semana}</span>
      <span className="text-2xl leading-none font-extrabold">{dia}</span>
      <span className="text-xs font-semibold uppercase">{mes}</span>
    </div>
  );
}

type PropsSalida = {
  salida: Salida;
  /** Si se da, toda la tarjeta lleva al detalle. */
  href?: string;
  /** El socio que mira ya está apuntado. */
  voy?: boolean;
  /** Enseñar si es abierta o solo para socios (pantallas privadas). */
  conAmbito?: boolean;
};

export function TarjetaSalida({ salida, href, voy, conAmbito }: PropsSalida) {
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const contenido = (
    <Card className={cn("flex gap-4", href && "transition-colors hover:border-primary/60 active:bg-muted")}>
      <RecuadroFecha iso={salida.fecha} />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1.5 empty:hidden">
          {voy ? <Badge variant="exito">Vas</Badge> : null}
          {salida.estado === "cancelada" ? <Badge variant="aviso">Cancelada</Badge> : null}
          {completa && !voy ? <Badge variant="aviso">Completa</Badge> : null}
          {conAmbito && !salida.abierta ? <Badge variant="neutro"><Lock className="size-3" />Solo socios</Badge> : null}
        </div>
        <CardTitle>{salida.titulo}</CardTitle>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="size-4 shrink-0" />
          {hora(salida.fecha)} h
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          {salida.punto_encuentro}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Users className="size-4 shrink-0" />
          {textoPlazas(salida.apuntados, salida.plazas)}
        </p>
        {salida.ruta_km ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Route className="size-4 shrink-0" />
            Ruta de {Number(salida.ruta_km).toLocaleString("es-ES")} km
          </p>
        ) : null}
        {/* Sin detalle al que ir (web pública): el enlace para llegar va en la propia tarjeta. */}
        {!href && salida.encuentro_lat !== null && salida.encuentro_lon !== null ? (
          <a
            href={enlacesParaLlegar([salida.encuentro_lat, salida.encuentro_lon]).google}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <Navigation className="size-4" />
            Cómo llegar
          </a>
        ) : null}
      </div>
      {href ? <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" /> : null}
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {contenido}
    </Link>
  ) : (
    contenido
  );
}

export function TarjetaNoticia({ noticia, conAmbito }: { noticia: Noticia; conAmbito?: boolean }) {
  return (
    <Card>
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <time dateTime={noticia.publicada_en}>{fechaCorta(noticia.publicada_en)}</time>
        {conAmbito ? (
          noticia.visibilidad === "publica" ? (
            <Badge variant="neutro"><Globe className="size-3" />Pública</Badge>
          ) : (
            <Badge variant="neutro"><Lock className="size-3" />Solo socios</Badge>
          )
        ) : null}
      </div>
      <CardTitle>{noticia.titulo}</CardTitle>
      <p className="mt-2 leading-relaxed whitespace-pre-line text-foreground/85">{noticia.cuerpo}</p>
    </Card>
  );
}

export function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">{children}</p>;
}

export function TituloSeccion({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-3 scroll-mt-20 text-sm font-bold tracking-wider text-muted-foreground uppercase">
      {children}
    </h2>
  );
}
