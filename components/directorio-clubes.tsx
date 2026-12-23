"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { FondoGenerico } from "@/components/fondo-generico";
import { MapaPuntos } from "@/components/mapa-puntos";
import { Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { normalizar, provinciaDe } from "@/lib/provincias";
import { cn } from "@/lib/utils";

export type ClubDelDirectorio = {
  slug: string;
  nombre: string;
  lema: string | null;
  localidad: string | null;
  provincia: string | null;
  /** Dónde está su sede, si la ha marcado en «Web del club». */
  sede_lat?: number | null;
  sede_lon?: number | null;
  color: string;
  logo_ruta: string | null;
  portada_ruta: string | null;
  tipo: string;
};

/** Un desplazamiento pequeño y fijo para cada club, para que los de la misma provincia no queden uno encima de otro. */
function desplazamiento(slug: string) {
  let h = 0;
  for (const letra of slug) h = (h * 31 + letra.charCodeAt(0)) >>> 0;
  return [((h % 1000) / 1000 - 0.5) * 0.5, (((h >> 10) % 1000) / 1000 - 0.5) * 0.6] as const;
}

/** Todos los clubes y grupos de Jauría: mapa, filtro por provincia y buscador, aquí mismo, sin recargar. */
export function DirectorioClubes({ clubes, sinProvincias = false }: { clubes: ClubDelDirectorio[]; /** En la página de una provincia, sin los botones de provincia. */ sinProvincias?: boolean }) {
  const [provincia, setProvincia] = useState("");
  const [buscado, setBuscado] = useState("");

  const provincias = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const c of clubes) {
      const p = provinciaDe(c.provincia)?.nombre;
      if (p) cuenta.set(p, (cuenta.get(p) ?? 0) + 1);
    }
    return [...cuenta.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [clubes]);

  const q = normalizar(buscado);
  const filtrados = clubes.filter((c) => {
    if (provincia && provinciaDe(c.provincia)?.nombre !== provincia) return false;
    if (q && !normalizar(`${c.nombre} ${c.localidad ?? ""} ${c.provincia ?? ""}`).includes(q)) return false;
    return true;
  });

  const puntos = filtrados.flatMap((c) => {
    const p = provinciaDe(c.provincia);
    // Si el club ha marcado su sede, va en su sitio; si no, en el centro de su provincia, un poco apartado de los demás.
    const conSede = c.sede_lat != null && c.sede_lon != null;
    if (!p && !conSede) return [];
    const [dLat, dLon] = desplazamiento(c.slug);
    const lat = conSede ? c.sede_lat! : p!.lat + dLat;
    const lon = conSede ? c.sede_lon! : p!.lon + dLon;
    return [{ id: c.slug, lat, lon, color: c.color, titulo: c.nombre, detalle: [c.localidad, p?.nombre].filter(Boolean).join(" · "), href: `/c/${c.slug}`, logo: urlDeFoto(c.logo_ruta, "pequena"), club: c.nombre }];
  });

  return (
    <div className="flex flex-col gap-6">
      <label className="flex h-14 items-center gap-3 rounded-2xl border bg-card px-4 focus-within:border-primary">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input
          type="search"
          value={buscado}
          onChange={(e) => setBuscado(e.target.value)}
          placeholder="Busca por nombre o localidad"
          aria-label="Buscar club"
          className="h-full w-full bg-transparent text-lg outline-none"
        />
      </label>

      {provincias.length && !sinProvincias ? (
        <div role="group" aria-label="Provincia" className="flex flex-wrap gap-2">
          {[["", clubes.length] as [string, number], ...provincias].map(([p, n]) => (
            <button
              key={p || "todas"}
              type="button"
              aria-pressed={provincia === p}
              onClick={() => setProvincia(p)}
              className={cn(
                "inline-flex h-11 items-center gap-1.5 rounded-lg border px-4 text-base font-semibold transition-colors",
                provincia === p ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {p || "Toda España"}
              <span className="text-sm opacity-70">{n}</span>
            </button>
          ))}
        </div>
      ) : null}

      <MapaPuntos puntos={puntos} etiqueta="Mapa de los clubes de Jauría" />

      {filtrados.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((club) => {
            const portada = urlDeFoto(club.portada_ruta, "pequena");
            const logo = urlDeFoto(club.logo_ruta, "pequena");
            return (
              <li key={club.slug} style={{ "--primary": club.color } as React.CSSProperties}>
                <Link
                  href={`/c/${club.slug}`}
                  className="group relative isolate flex h-40 flex-col justify-end overflow-hidden rounded-2xl border border-tono/10 p-4 hover:border-primary/70"
                >
                  {portada ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={portada} alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <FondoGenerico className="absolute inset-0 -z-20" />
                  )}
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/60 to-transparent" />
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />
                  <span className="flex items-end gap-3">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="" loading="lazy" className="size-11 shrink-0 rounded-xl border border-tono/15 bg-background/70 object-contain p-0.5" />
                    ) : null}
                    <span className="min-w-0">
                      <span className="rotulo block text-foreground/85">{club.tipo === "grupo" ? "Grupo" : "Motoclub"}</span>
                      <span className="titular block truncate text-2xl">{club.nombre}</span>
                      {club.localidad || club.provincia ? (
                        <span className="mt-0.5 flex items-center gap-1 text-foreground/90">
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
        <Vacio>No hay ningún club ni grupo con esos filtros.</Vacio>
      )}
    </div>
  );
}
