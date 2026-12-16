import Link from "next/link";
import { ChevronRight, Globe, Images, Lock, Navigation, Pin } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { resumen } from "@/components/texto";
import { urlDeFoto } from "@/lib/fotos";
import { TrazadoRuta } from "@/components/trazado-ruta";
import { enlacesParaLlegar, type Punto } from "@/lib/gpx";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { fechaCorta, hora, textoPlazas, trozosFecha } from "@/lib/formato";
import { listaDeTipos, palabras, type Noticia, type Salida, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Recuadro con el día de la salida: «dom / 29 / nov». */
export function RecuadroFecha({ iso, className }: { iso: string; className?: string }) {
  const { semana, dia, mes } = trozosFecha(iso);
  return (
    <div className={cn("flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-lg bg-primary py-2 text-primary-foreground", className)}>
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
  /** La forma de la ruta, ya aligerada, si se tiene: en «Rutas abiertas» se ve de un vistazo si es una vuelta o una ida. */
  forma?: Punto[] | null;
};

export function TarjetaSalida({ salida, href, voy, conAmbito, tipo, gente, forma }: PropsSalida) {
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const contenido = (
    <Card className={cn("aparece flex gap-4", href && "transition-colors hover:border-primary/60")}>
      <RecuadroFecha iso={salida.fecha} />
      {/* Los iconos de los datos (hora, sitio, plazas…) en el color del club: se leen de un vistazo. */}
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1.5 empty:hidden">
          {salida.oficial === false ? <Badge variant="neutro">Libre · no oficial</Badge> : null}
          {salida.inscripcion && salida.estado !== "cancelada" ? <Badge variant="neutro">Con inscripción</Badge> : null}
          {voy ? <Badge variant="exito">Vas</Badge> : null}
          {salida.estado === "cancelada" ? <Badge variant="aviso">Cancelada</Badge> : null}
          {completa && !voy ? <Badge variant="aviso">Completa</Badge> : null}
          {conAmbito && !salida.abierta ? <Badge variant="neutro"><Lock className="size-3" />Solo {palabras(tipo).socios}</Badge> : null}
        </div>
        <CardTitle className="text-xl leading-tight font-extrabold tracking-tight">{salida.titulo}</CardTitle>
        {/* Sin un icono delante de cada línea: la hora y el sitio juntos, como se diría en voz alta. */}
        <p className="mt-1.5 leading-snug text-foreground/85">
          <span className="font-semibold text-foreground">{hora(salida.fecha)} h</span> · {salida.punto_encuentro}
        </p>
        {/* Las caras de quién va (si se tienen) y, debajo, las cifras en una sola línea. */}
        {gente?.length ? (
          <span className="mt-2 flex -space-x-2" aria-hidden="true">
            {gente.slice(0, 4).map((g) => (
              <Avatar key={g.id} nombre={g.nombre} foto={g.foto} className="size-7 border-2 border-card text-xs" />
            ))}
          </span>
        ) : null}
        <p className="mt-1 text-sm text-muted-foreground">
          {[textoPlazas(salida.apuntados, salida.plazas), salida.ruta_km ? `${Number(salida.ruta_km).toLocaleString("es-ES")} km` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {/* Debajo de las cifras y no al lado: en un móvil de 375 px, al lado deja el texto en una columna estrecha. */}
        {forma && forma.length > 1 ? <TrazadoRuta puntos={forma} className="mt-2 h-20 w-32 rounded-lg bg-muted/60 text-primary" /> : null}
        {salida.tipos_moto?.length ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <IconoMoto tipo={salida.tipos_moto[0]} className="size-4" />
            Solo {listaDeTipos(salida.tipos_moto)}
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
          <CardTitle className="text-xl leading-tight font-extrabold tracking-tight">{noticia.titulo}</CardTitle>
          <p className="mt-2 leading-relaxed text-foreground/80">{resumen(noticia.cuerpo)}</p>
        </div>
      </Card>
    </Link>
  );
}

/** Estado vacío: una línea tranquila al margen, sin dibujo de relleno, para que no parezca que algo ha fallado. */
export function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="border-l-2 border-tono/15 py-1 pl-4 leading-relaxed text-muted-foreground">{children}</p>;
}

/**
 * Título de un apartado: en la letra de leer, gruesa y en frase normal («Próxima salida»), sin raya. La letra de marca
 * (estrecha, cursiva y en mayúsculas) se queda para el título de cada pantalla y los números grandes: si todo grita, no
 * se oye nada (nueva cara, 5/12/2026).
 */
export function TituloSeccion({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-3 scroll-mt-24 text-xl leading-tight font-bold tracking-tight text-foreground">
      {children}
    </h2>
  );
}
