"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import type { Punto } from "@/lib/gpx";
import { provinciaDe } from "@/lib/provincias";
import { DIFICULTADES, type Dificultad } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export type RutaHecha = {
  id: string;
  titulo: string;
  fecha: string;
  km: number;
  dificultad: Dificultad | null;
  /** El trazado, ya aligerado en el servidor: solo para dibujarlo pequeño. */
  trazado: Punto[];
  club: { slug: string; nombre: string; color: string; provincia: string | null };
};

const DISTANCIAS = [
  { valor: "todas", texto: "Cualquier distancia", cabe: () => true },
  { valor: "corta", texto: "Hasta 150 km", cabe: (km: number) => km <= 150 },
  { valor: "media", texto: "De 150 a 300 km", cabe: (km: number) => km > 150 && km <= 300 },
  { valor: "larga", texto: "Más de 300 km", cabe: (km: number) => km > 300 },
] as const;

const DE_UNA_VEZ = 12;

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 items-center rounded-lg border px-4 text-base font-semibold transition-colors",
        activo ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/**
 * El trazado dibujado en pequeño, sin mapa debajo: se ve la forma de la ruta de un vistazo sin cargar un mapa por
 * tarjeta. A propósito no lleva el punto de encuentro marcado.
 */
export function TrazadoRuta({ puntos, className }: { puntos: Punto[]; className?: string }) {
  const ANCHO = 160;
  const ALTO = 100;
  const MARGEN = 8;
  // Los grados de longitud miden menos cuanto más al norte: se corrigen para que la ruta no salga estirada.
  const latMedia = puntos.reduce((s, p) => s + p[0], 0) / puntos.length;
  const k = Math.cos((latMedia * Math.PI) / 180);
  const xs = puntos.map((p) => p[1] * k);
  const ys = puntos.map((p) => -p[0]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min((ANCHO - 2 * MARGEN) / (maxX - minX || 1), (ALTO - 2 * MARGEN) / (maxY - minY || 1));
  const dx = (ANCHO - (maxX - minX) * escala) / 2;
  const dy = (ALTO - (maxY - minY) * escala) / 2;
  const d = xs.map((x, i) => `${i ? "L" : "M"}${((x - minX) * escala + dx).toFixed(1)} ${((ys[i]! - minY) * escala + dy).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Forma de la ruta" className={cn("w-full", className)}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Por dónde empieza, para leer el sentido. */}
      <circle cx={((xs[0]! - minX) * escala + dx).toFixed(1)} cy={((ys[0]! - minY) * escala + dy).toFixed(1)} r="4" fill="currentColor" />
    </svg>
  );
}

const mesYAno = (iso: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long", year: "numeric" }).format(new Date(iso));

/**
 * Las rutas abiertas que los clubes ya hicieron, para sacar ideas aunque no haya ninguna salida a la vista. Filtros por
 * provincia y distancia aquí mismo, sin recargar.
 */
export function RutasHechas({ rutas }: { rutas: RutaHecha[] }) {
  const [provincia, setProvincia] = useState("");
  const [distancia, setDistancia] = useState<(typeof DISTANCIAS)[number]["valor"]>("todas");
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);

  const provincias = useMemo(
    () => [...new Set(rutas.map((r) => provinciaDe(r.club.provincia)?.nombre).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "es")),
    [rutas],
  );

  if (!rutas.length) return null;

  const cabe = DISTANCIAS.find((d) => d.valor === distancia)!.cabe;
  const filtradas = rutas.filter((r) => (!provincia || provinciaDe(r.club.provincia)?.nombre === provincia) && cabe(r.km));

  return (
    <section aria-labelledby="rutas-hechas" className="flex flex-col gap-4" data-testid="rutas-hechas">
      <div>
        <TituloSeccion id="rutas-hechas">Rutas que ya se hicieron</TituloSeccion>
        <p className="-mt-1 text-lg text-foreground/85">Rutas abiertas que los clubes ya rodaron. Mira la forma y los km, y sácate ideas.</p>
      </div>

      <div className="flex flex-col gap-3">
        {provincias.length > 1 ? (
          <div role="group" aria-label="Provincia de las rutas hechas" className="flex flex-wrap gap-2">
            <Chip activo={!provincia} onClick={() => (setProvincia(""), setCuantas(DE_UNA_VEZ))}>
              Toda España
            </Chip>
            {provincias.map((p) => (
              <Chip key={p} activo={provincia === p} onClick={() => (setProvincia(p), setCuantas(DE_UNA_VEZ))}>
                {p}
              </Chip>
            ))}
          </div>
        ) : null}
        <div role="group" aria-label="Distancia" className="flex flex-wrap gap-2">
          {DISTANCIAS.map((d) => (
            <Chip key={d.valor} activo={distancia === d.valor} onClick={() => (setDistancia(d.valor), setCuantas(DE_UNA_VEZ))}>
              {d.texto}
            </Chip>
          ))}
        </div>
      </div>

      <p className="font-semibold text-muted-foreground" aria-live="polite">
        {filtradas.length === 1 ? "1 ruta hecha" : `${filtradas.length} rutas hechas`}
        {provincia ? ` en ${provincia}` : ""}
      </p>

      {filtradas.length ? (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {filtradas.slice(0, cuantas).map((r) => {
            const dificultad = DIFICULTADES.find((d) => d.valor === r.dificultad)?.nombre;
            return (
              <li key={r.id} style={{ "--primary": r.club.color } as React.CSSProperties}>
                <Link
                  href={`/c/${r.club.slug}/salida/${r.id}`}
                  className="flex h-full flex-col gap-2 rounded-xl border border-tono/10 p-3 transition-colors hover:border-primary/60"
                >
                  <TrazadoRuta puntos={r.trazado} className="rounded-lg bg-muted/60 text-primary" />
                  <span className="leading-tight font-bold">{r.titulo}</span>
                  <span className="text-sm text-muted-foreground">
                    {Math.round(r.km)} km{dificultad ? ` · ${dificultad}` : ""}
                  </span>
                  <span className="mt-auto text-sm text-foreground/80">
                    {r.club.nombre} · {mesYAno(r.fecha)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Vacio>No hay rutas hechas con esos filtros. Prueba con otra provincia u otra distancia.</Vacio>
      )}

      {filtradas.length > cuantas ? (
        <button
          type="button"
          onClick={() => setCuantas((n) => n + DE_UNA_VEZ)}
          className="h-12 self-center rounded-lg border px-6 text-base font-semibold hover:bg-muted"
        >
          Ver más rutas
        </button>
      ) : null}
    </section>
  );
}
