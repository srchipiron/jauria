"use client";

import { CalendarioDeRutas } from "@/components/calendario-de-rutas";
import { useMemo, useState } from "react";
import Link from "next/link";
import { MapaPuntos } from "@/components/mapa-puntos";
import { IconoMoto } from "@/components/icono-moto";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { provinciaDe } from "@/lib/provincias";
import { TIPOS_DE_MOTO, type Salida, type TipoMoto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export type RutaDeClub = {
  salida: Salida;
  club: { slug: string; nombre: string; color: string; logo_ruta: string | null; provincia: string | null; localidad: string | null };
  /** La forma de su ruta, ya aligerada en el servidor, si la tiene. */
  forma?: [number, number][] | null;
};

const CUANDO = [
  { valor: "todas", texto: "Cuando sea" },
  { valor: "semana", texto: "Próximos 7 días" },
  { valor: "mes", texto: "Próximos 30 días" },
] as const;

/** Un botón de filtro, grande y a la vista (sin desplegables). */
function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 items-center gap-1.5 rounded-lg border px-4 text-base font-semibold transition-colors",
        activo ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Las rutas abiertas de todos los clubes de Jauría: mapa y lista, con filtros por provincia, tipo de moto y fecha. Los
 * filtros se aplican aquí mismo, sin recargar.
 */
export function RutasAbiertas({ rutas, sitio }: { rutas: RutaDeClub[]; sitio: string }) {
  const [provincia, setProvincia] = useState("");
  const [tipo, setTipo] = useState<TipoMoto | "">("");
  const [cuando, setCuando] = useState<(typeof CUANDO)[number]["valor"]>("todas");

  const provincias = useMemo(
    () => [...new Set(rutas.map((r) => provinciaDe(r.club.provincia)?.nombre).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "es")),
    [rutas],
  );

  // Solo los tipos que cambian algo: si todas valen para cualquier moto, elegir la tuya no quita ninguna.
  const deQueMoto = rutas.some((r) => r.salida.tipos_moto.length) ? TIPOS_DE_MOTO.filter((t) => t.tipo !== "otra") : [];

  const ahora = Date.now();
  const filtradas = rutas.filter(({ salida, club }) => {
    if (provincia && provinciaDe(club.provincia)?.nombre !== provincia) return false;
    if (tipo && salida.tipos_moto.length && !salida.tipos_moto.includes(tipo)) return false;
    const falta = new Date(salida.fecha).getTime() - ahora;
    if (cuando === "semana" && falta > 7 * 86_400_000) return false;
    if (cuando === "mes" && falta > 30 * 86_400_000) return false;
    return true;
  });

  const puntos = filtradas
    .filter(({ salida }) => salida.encuentro_lat !== null && salida.encuentro_lon !== null)
    .map(({ salida, club }) => ({
      id: salida.id,
      lat: salida.encuentro_lat!,
      lon: salida.encuentro_lon!,
      color: club.color,
      titulo: salida.titulo,
      detalle: `${club.nombre} · ${new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" }).format(new Date(salida.fecha))}`,
      href: `/c/${club.slug}/salida/${salida.id}`,
      logo: urlDeFoto(club.logo_ruta, "pequena"),
      club: club.nombre,
      fecha: salida.fecha,
    }));

  // Sin ninguna por venir, nada de filtros ni mapa vacío: decirlo y dar por dónde seguir.
  if (!rutas.length) {
    return (
      <section aria-labelledby="sin-rutas" className="flex flex-col gap-3 border-l-4 border-primary py-1 pl-4">
        <h2 id="sin-rutas" className="text-xl font-bold">Ahora mismo no hay ninguna abierta</h2>
        <p className="text-foreground/85">En cuanto un club o grupo abra la suya, saldrá aquí. Mientras, busca quien ruede cerca de ti y escríbeles, o llévate las próximas al calendario.</p>
        <Link href="/clubes" className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline underline-offset-4">
          Ver clubes y grupos
        </Link>
        <CalendarioDeRutas sitio={sitio} provincia="" />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {provincias.length > 1 ? (
          <div role="group" aria-label="Provincia" className="flex flex-wrap gap-2">
            <Chip activo={!provincia} onClick={() => setProvincia("")}>
              Toda España
            </Chip>
            {provincias.map((p) => (
              <Chip key={p} activo={provincia === p} onClick={() => setProvincia(p)}>
                {p}
              </Chip>
            ))}
          </div>
        ) : null}
        {deQueMoto.length ? (
        <div role="group" aria-label="Tipo de moto" className="flex flex-wrap gap-2">
          <Chip activo={!tipo} onClick={() => setTipo("")}>
            Cualquier moto
          </Chip>
          {deQueMoto.map((t) => (
            <Chip key={t.tipo} activo={tipo === t.tipo} onClick={() => setTipo(t.tipo)}>
              <IconoMoto tipo={t.tipo} className="size-5" />
              {t.nombre}
            </Chip>
          ))}
        </div>
        ) : null}
        <div role="group" aria-label="Cuándo" className="flex flex-wrap gap-2">
          {CUANDO.map((c) => (
            <Chip key={c.valor} activo={cuando === c.valor} onClick={() => setCuando(c.valor)}>
              {c.texto}
            </Chip>
          ))}
        </div>
      </div>

      <MapaPuntos puntos={puntos} etiqueta="Mapa de las rutas abiertas" />

      <p className="font-semibold text-muted-foreground" aria-live="polite">
        {filtradas.length === 1 ? "1 ruta" : `${filtradas.length} rutas`}
        {provincia ? ` en ${provincia}` : ""}
      </p>

      {filtradas.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtradas.map(({ salida, club, forma }) => {
            const logo = urlDeFoto(club.logo_ruta, "pequena");
            return (
              <li key={salida.id} className="flex flex-col gap-1.5" style={{ "--primary": club.color } as React.CSSProperties}>
                <Link href={`/c/${club.slug}`} className="flex min-h-11 items-center gap-2 self-start font-semibold text-foreground/85 hover:text-foreground">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" loading="lazy" className="size-7 rounded-md object-contain" />
                  ) : (
                    <span aria-hidden="true" className="size-3 rounded-full bg-primary" />
                  )}
                  {club.nombre}
                  {club.localidad || club.provincia ? <span className="font-normal text-muted-foreground">· {club.localidad ?? club.provincia}</span> : null}
                </Link>
                <TarjetaSalida salida={salida} href={`/c/${club.slug}/salida/${salida.id}`} forma={forma} />
              </li>
            );
          })}
        </ul>
      ) : (
        <Vacio>No hay rutas abiertas con esos filtros. Prueba a quitar alguno.</Vacio>
      )}
      {/* Con la provincia elegida arriba, el calendario es el de esa provincia. */}
      <CalendarioDeRutas sitio={sitio} provincia={provincia} />
    </div>
  );
}
