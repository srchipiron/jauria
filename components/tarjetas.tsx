import Link from "next/link";
import { ChevronRight, Clock, Globe, Images, Lock, MapPin, Navigation, Pin, Route, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { Simbolo } from "@/components/marca";
import { resumen } from "@/components/texto";
import { urlDeFoto } from "@/lib/fotos";
import { enlacesParaLlegar } from "@/lib/gpx";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { fechaCorta, hora, textoPlazas, trozosFecha } from "@/lib/formato";
import { listaDeTipos, palabras, type Noticia, type Salida, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Recuadro con el día de la salida: «dom / 29 / nov». */
export function RecuadroFecha({ iso, className }: { iso: string; className?: string }) {
  const { semana, dia, mes } = trozosFecha(iso);
  return (
    <div className={cn("brillo flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-xl bg-primary py-2 text-primary-foreground", className)}>
      <span className="text-[0.65rem] font-bold tracking-widest uppercase opacity-80">{semana}</span>
      <span className="titular text-3xl">{dia}</span>
      <span className="text-[0.65rem] font-bold tracking-widest uppercase">{mes}</span>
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
  /** Club o grupo de amigos: en un grupo se dice «Solo miembros». */
  tipo?: TipoClub;
  /** Las caras de quién va (las primeras), si se tienen: ver a los amigos anima más que un número. */
  gente?: { id: string; nombre: string; foto: string | null }[];
};

export function TarjetaSalida({ salida, href, voy, conAmbito, tipo, gente }: PropsSalida) {
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const contenido = (
    <Card className={cn("aparece flex gap-3.5", href && "transition-colors hover:border-primary/60")}>
      <RecuadroFecha iso={salida.fecha} />
      {/* Los iconos de los datos (hora, sitio, plazas…) en el color del club: se leen de un vistazo. */}
      <div className="min-w-0 flex-1 [&>p>svg]:text-primary/85">
        <div className="mb-1 flex flex-wrap gap-1.5 empty:hidden">
          {salida.oficial === false ? <Badge variant="neutro">Libre · no oficial</Badge> : null}
          {salida.inscripcion && salida.estado !== "cancelada" ? <Badge variant="neutro">Con inscripción</Badge> : null}
          {voy ? <Badge variant="exito">Vas</Badge> : null}
          {salida.estado === "cancelada" ? <Badge variant="aviso">Cancelada</Badge> : null}
          {completa && !voy ? <Badge variant="aviso">Completa</Badge> : null}
          {conAmbito && !salida.abierta ? <Badge variant="neutro"><Lock className="size-3" />Solo {palabras(tipo).socios}</Badge> : null}
        </div>
        <CardTitle className="text-xl font-extrabold tracking-tight">{salida.titulo}</CardTitle>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-foreground/75">
          <Clock className="size-4 shrink-0" />
          {hora(salida.fecha)} h
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-foreground/75">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          {salida.punto_encuentro}
        </p>
        {gente?.length ? (
          <p className="mt-1.5 flex items-center gap-2 text-sm text-foreground/75">
            <span className="flex -space-x-2">
              {gente.slice(0, 4).map((g) => (
                <Avatar key={g.id} nombre={g.nombre} foto={g.foto} className="size-7 border-2 border-card text-xs" />
              ))}
            </span>
            {textoPlazas(salida.apuntados, salida.plazas)}
          </p>
        ) : (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground/75">
            <Users className="size-4 shrink-0" />
            {textoPlazas(salida.apuntados, salida.plazas)}
          </p>
        )}
        {salida.tipos_moto?.length ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground/75">
            <IconoMoto tipo={salida.tipos_moto[0]} className="size-4" />
            Solo {listaDeTipos(salida.tipos_moto)}
          </p>
        ) : null}
        {salida.ruta_km ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground/75">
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

/** Tarjeta de noticia: foto (si tiene), título y el principio del texto. Toda ella lleva a la noticia completa. */
export function TarjetaNoticia({ noticia, slug, conAmbito, sinLeer, tipo }: { noticia: Noticia; slug: string; conAmbito?: boolean; sinLeer?: boolean; tipo?: TipoClub }) {
  const portada = urlDeFoto(noticia.fotos[0], "pequena");
  return (
    <Link href={`/c/${slug}/noticias/${noticia.id}`} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="aparece overflow-hidden p-0 transition-colors hover:border-primary/60">
        {portada ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portada} alt="" loading="lazy" className="aspect-video w-full object-cover" />
        ) : null}
        <div className="p-4">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <time dateTime={noticia.publicada_en}>{fechaCorta(noticia.publicada_en)}</time>
            {sinLeer ? <Badge>Sin leer</Badge> : null}
            {noticia.fijada ? <Badge><Pin className="size-3" />Fijada</Badge> : null}
            {conAmbito ? (
              noticia.visibilidad === "publica" ? (
                <Badge variant="neutro"><Globe className="size-3" />Pública</Badge>
              ) : (
                <Badge variant="neutro"><Lock className="size-3" />Solo {palabras(tipo).socios}</Badge>
              )
            ) : null}
            {noticia.fotos.length > 1 ? <Badge variant="neutro"><Images className="size-3" />{noticia.fotos.length} fotos</Badge> : null}
          </div>
          <CardTitle className="text-xl font-extrabold tracking-tight">{noticia.titulo}</CardTitle>
          <p className="mt-2 leading-relaxed text-foreground/85">{resumen(noticia.cuerpo)}</p>
          <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary">
            Leer la noticia
            <ChevronRight className="size-4" />
          </p>
        </div>
      </Card>
    </Link>
  );
}

/** Estado vacío: el lobo apagado encima y el texto, para que no parezca que algo ha fallado. */
export function Vacio({ children }: { children: React.ReactNode }) {
  return (
    <div className="asfalto flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 px-6 py-7 text-center text-muted-foreground">
      <Simbolo className="size-10 opacity-40 grayscale" />
      <p className="max-w-xs leading-relaxed">{children}</p>
    </div>
  );
}

export function TituloSeccion({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="titular mb-3 flex scroll-mt-24 items-center gap-2.5 text-2xl not-italic tracking-wide text-foreground">
      <span aria-hidden="true" className="h-6 w-2 -skew-x-12 rounded-sm bg-primary" />
      {children}
    </h2>
  );
}
