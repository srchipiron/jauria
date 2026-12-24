"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import type { Punto } from "@/lib/gpx";
import { provinciaDe } from "@/lib/provincias";
import { DIFICULTADES, type Dificultad } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { TrazadoRuta } from "@/components/trazado-ruta";

export type RutaHecha = {
  id: string;
  titulo: string;
  fecha: string;
  km: number;
  dificultad: Dificultad | null;
  /** «bastantes curvas», o nada si es muy corta. */
  curvas: string | null;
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
const conCurvas = (r: RutaHecha) => r.curvas !== null && /^(bastantes|much)/.test(r.curvas);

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


const mesYAno = (iso: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long", year: "numeric" }).format(new Date(iso));

/**
 * Las rutas abiertas que los clubes ya hicieron, para sacar ideas aunque no haya ninguna salida a la vista. Filtros por
 * provincia, distancia y dificultad aquí mismo, sin recargar.
 */
export function RutasHechas({ rutas }: { rutas: RutaHecha[] }) {
  const [provincia, setProvincia] = useState("");
  const [distancia, setDistancia] = useState<(typeof DISTANCIAS)[number]["valor"]>("todas");
  const [dificultad, setDificultad] = useState<Dificultad | "">("");
  const [soloCurvas, setSoloCurvas] = useState(false);
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);

  const provincias = useMemo(
    () => [...new Set(rutas.map((r) => provinciaDe(r.club.provincia)?.nombre).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "es")),
    [rutas],
  );
  // Solo las dificultades que tienen alguna ruta; si no hay al menos dos, el filtro no sirve de nada y no sale.
  const dificultades = useMemo(() => DIFICULTADES.filter((d) => rutas.some((r) => r.dificultad === d.valor)), [rutas]);

  if (!rutas.length) return null;

  const cabe = DISTANCIAS.find((d) => d.valor === distancia)!.cabe;
  const filtradas = rutas.filter((r) => (!provincia || provinciaDe(r.club.provincia)?.nombre === provincia) && cabe(r.km) && (!dificultad || r.dificultad === dificultad) && (!soloCurvas || conCurvas(r)));
  // Si todas son iguales, no hay nada que elegir.
  const hayDeTodo = rutas.some(conCurvas) && !rutas.every(conCurvas);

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
          {hayDeTodo ? (
            <Chip activo={soloCurvas} onClick={() => (setSoloCurvas((v) => !v), setCuantas(DE_UNA_VEZ))}>
              Con curvas
            </Chip>
          ) : null}
        </div>
        {dificultades.length > 1 ? (
          <div role="group" aria-label="Dificultad" className="flex flex-wrap gap-2">
            <Chip activo={!dificultad} onClick={() => (setDificultad(""), setCuantas(DE_UNA_VEZ))}>
              Cualquier dificultad
            </Chip>
            {dificultades.map((d) => (
              <Chip key={d.valor} activo={dificultad === d.valor} onClick={() => (setDificultad(d.valor), setCuantas(DE_UNA_VEZ))}>
                {d.nombre}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      <p className="font-semibold text-muted-foreground" aria-live="polite">
        {filtradas.length === 1 ? "1 ruta hecha" : `${filtradas.length} rutas hechas`}
        {provincia ? ` en ${provincia}` : ""}
      </p>

      {filtradas.length ? (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {filtradas.slice(0, cuantas).map((r) => {
            const nivel = DIFICULTADES.find((d) => d.valor === r.dificultad)?.nombre;
            return (
              <li key={r.id} style={{ "--primary": r.club.color } as React.CSSProperties}>
                <Link
                  href={`/c/${r.club.slug}/salida/${r.id}`}
                  className="flex h-full flex-col gap-2 rounded-xl border border-tono/10 p-3 transition-colors hover:border-primary/60"
                >
                  <TrazadoRuta puntos={r.trazado} className="rounded-lg bg-muted/60 text-primary" />
                  <span className="leading-tight font-bold">{r.titulo}</span>
                  <span className="text-sm text-muted-foreground">
                    {Math.round(r.km)} km{r.curvas ? ` · ${r.curvas}` : ""}{nivel ? ` · ${nivel}` : ""}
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
        <Vacio>No hay rutas hechas con esos filtros. Prueba con otra provincia, distancia o dificultad.</Vacio>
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
