"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, X } from "lucide-react";
import { normalizar, parecido, TEMAS_DE_AYUDA, type Pregunta } from "@/lib/ayuda";

/**
 * Preguntas frecuentes con buscador: filtra mientras se escribe, sin importar tildes ni mayúsculas. Las preguntas
 * llegan ya con los puntos del ranking rellenos (`preguntasConAjustes`). Sin buscar, salen por temas
 * (`TEMAS_DE_AYUDA`); al buscar, todas juntas, las que más se parecen primero.
 */
/** `grupo`: la ayuda de un grupo de amigos, con sus nombres de tema. */
export function BuscadorAyuda({ slug, preguntas, grupo = false }: { slug: string; preguntas: Pregunta[]; grupo?: boolean }) {
  const [busqueda, setBusqueda] = useState("");

  const indice = useMemo(
    () =>
      preguntas.map((p) => {
        const texto = normalizar(`${p.pregunta} ${p.respuesta} ${p.palabras ?? ""}`);
        return { ...p, texto, titulo: normalizar(p.pregunta), claves: normalizar(p.palabras ?? "").split(/\s+/), palabras: [...new Set(texto.split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3))] };
      }),
    [preguntas],
  );
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  // Todas las palabras tienen que salir (tal cual o con alguna falta); primero las que salen tal cual.
  const encontradas = palabras.length
    ? indice
        .map((p) => ({ p, notas: palabras.map((w) => parecido(p.texto, p.palabras, w)) }))
        .filter((x) => x.notas.every((n) => n > 0))
        // Si la palabra sale en la propia pregunta, va antes (buscando «borrar cuenta», primero «¿Cómo… borro mi cuenta?»,
        // no otra que lo nombra de pasada; auditoría completa del 17/12/2026). Y algo más si es una de sus palabras clave.
        .map((x) => ({ ...x, notas: x.notas.map((n, i) => (n > 0 && palabras[i]!.length >= 4 && x.p.titulo.includes(palabras[i]!.slice(0, 4)) ? n + 2 : n) + (n > 0 && x.p.claves.includes(palabras[i]!) ? 1 : 0)) }))
        .sort((a, b) => b.notas.reduce((s, n) => s + n, 0) - a.notas.reduce((s, n) => s + n, 0))
        .map((x) => x.p)
    : indice;

  const temas = porTemas(encontradas, grupo);

  return (
    // En el ordenador, a la derecha, los temas: con 120 preguntas, saltar al tuyo sin bajar a ciegas.
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_14rem] xl:items-start xl:gap-10">
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Buscar en la ayuda</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Busca: contraseña, apuntarme…"
          className="h-12 w-full rounded-xl border border-input bg-card pr-11 pl-10 text-base outline-none focus-visible:border-primary [&::-webkit-search-cancel-button]:appearance-none"
        />
        {busqueda ? (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            aria-label="Borrar la búsqueda"
            className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        ) : null}
      </label>

      <p aria-live="polite" className="text-sm text-muted-foreground">
        {palabras.length ? (encontradas.length === 1 ? "1 respuesta" : `${encontradas.length} respuestas`) : `${preguntas.length} preguntas, por temas`}
      </p>

      {encontradas.length ? (
        palabras.length ? (
          <Lista preguntas={encontradas} slug={slug} abiertas={encontradas.length <= 3} />
        ) : (
          temas.map(({ tema, preguntas: lista }, i) => (
            // Plegados: con 150 preguntas seguidas, la ayuda eran 19 pantallas de móvil.
            <details key={tema} id={`tema-${i}`} className="group/tema scroll-mt-6 border-b border-tono/10">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
                <h2 className="flex-1 text-lg leading-tight font-bold">{tema}</h2>
                <span className="text-sm text-muted-foreground tabular-nums">{lista.length}</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-open/tema:rotate-90" />
              </summary>
              <div className="pb-4">
                <Lista preguntas={lista} slug={slug} abiertas={false} />
              </div>
            </details>
          ))
        )
      ) : (
        <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
          <p>No hay nada con esas palabras. Prueba con otras más sencillas o pregúntanos directamente.</p>
          <Link href={`/c/${slug}/avisar`} className="mt-2 inline-block font-semibold text-primary">
            Pedir ayuda
          </Link>
        </div>
      )}
    </div>
    <nav aria-label="Temas de la ayuda" className="hidden xl:sticky xl:top-6 xl:block">
      <h2 className="mb-2 text-sm font-bold tracking-wider text-muted-foreground uppercase">Temas</h2>
      {palabras.length ? (
        <button type="button" onClick={() => setBusqueda("")} className="min-h-10 font-semibold text-primary">
          Ver todas por temas
        </button>
      ) : (
        <ul className="flex flex-col border-l border-tono/10">
          {temas.map(({ tema, preguntas: lista }, i) => (
            <li key={tema}>
              <a href={`#tema-${i}`} onClick={() => document.getElementById(`tema-${i}`)?.setAttribute("open", "")} className="-ml-px flex min-h-10 items-center justify-between gap-2 border-l border-transparent py-1.5 pl-3 text-sm hover:border-primary hover:text-primary">
                <span className="first-letter:uppercase">{tema.toLowerCase()}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{lista.length}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
    </div>
  );
}

function porTemas<T extends { pregunta: string; clave?: string }>(preguntas: T[], grupo: boolean) {
  const sitio = new Map<string, number>();
  TEMAS_DE_AYUDA.forEach((t, i) => t.preguntas.forEach((p) => sitio.set(p, i)));
  const grupos = [
    ...TEMAS_DE_AYUDA.map((t) => ({ tema: (grupo && t.enGrupo) || t.tema, preguntas: [] as T[] })),
    { tema: "Otras preguntas", preguntas: [] as T[] },
  ];
  // En un grupo, la pregunta se enseña con otras palabras: su tema se busca por cómo está escrita para un club.
  for (const p of preguntas) grupos[sitio.get(p.clave ?? p.pregunta) ?? grupos.length - 1]!.preguntas.push(p);
  return grupos.filter((g) => g.preguntas.length);
}

// Una lista de preguntas en una sola tarjeta, con rayas entre ellas. Cerradas, para ver de un vistazo todas; se abren
// al tocarlas (y solas si al buscar quedan pocas).
function Lista({ preguntas, slug, abiertas }: { preguntas: Omit<Pregunta, "palabras">[]; slug: string; abiertas: boolean }) {
  return (
    <ul className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
      {preguntas.map((p) => (
        <li key={p.pregunta}>
          <details open={abiertas} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
              <span className="flex-1">{p.pregunta}</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
            </summary>
            <div className="px-4 pb-4">
              <p className="text-foreground/85">{p.respuesta}</p>
              {p.donde ? (
                <Link
                  href={p.donde.fuera ? p.donde.ruta : `/c/${slug}${p.donde.ruta}`}
                  className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-primary"
                >
                  {p.donde.texto}
                  <ChevronRight className="size-4" />
                </Link>
              ) : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
