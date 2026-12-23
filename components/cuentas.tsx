"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, FileText, Paperclip, Pencil } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { apuntarMovimiento, corregirMovimiento, ponerJustificante, quitarJustificante, quitarMovimiento } from "@/lib/acciones-cuentas";
import { CATEGORIAS, nombreDeCategoria, totales, type Movimiento, type TipoMovimiento } from "@/lib/cuentas";
import { fechaCorta } from "@/lib/formato";
import { cn } from "@/lib/utils";

const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

const CASILLA =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-input px-2 py-2 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary";

/** Las cuentas del club: el año elegido (sin recargar), lo que entra y sale, y apuntar con su ticket. */
export function Cuentas({ slug, hoy, movimientos, usaCuotas }: { slug: string; hoy: string; movimientos: Movimiento[]; usaCuotas: boolean }) {
  const esteAnio = Number(hoy.slice(0, 4));
  const anios = useMemo(() => {
    const todos = new Set([esteAnio, ...movimientos.map((m) => Number(m.fecha.slice(0, 4)))]);
    return [...todos].sort((a, b) => b - a);
  }, [movimientos, esteAnio]);
  const [anio, setAnio] = useState(esteAnio);
  const [tipo, setTipo] = useState<TipoMovimiento>("gasto");
  const [vaciado, setVaciado] = useState(0);
  const [abierto, setAbierto] = useState<string | null>(null);

  const delAnio = movimientos.filter((m) => m.fecha.startsWith(String(anio)));
  const delAnioTotales = totales(delAnio);
  // Lo que queda en caja al terminar el año elegido (o hoy, si es este): todo lo de antes, más lo que ya había.
  const hastaFin = totales(movimientos.filter((m) => m.fecha <= `${anio}-12-31`));
  const enCaja = hastaFin.caja + hastaFin.ingresos - hastaFin.gastos;
  const porCategoria = (t: TipoMovimiento) => {
    const sumas = new Map<string, number>();
    for (const m of delAnio) if (m.tipo === t && m.categoria !== "caja") sumas.set(m.categoria, (sumas.get(m.categoria) ?? 0) + Number(m.importe));
    return [...sumas].sort((a, b) => b[1] - a[1]);
  };

  return (
    <>
      {anios.length > 1 ? (
        <div role="group" aria-label="Año" className="flex flex-wrap gap-2">
          {anios.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={a === anio}
              onClick={() => setAnio(a)}
              className={cn("min-h-11 rounded-lg border px-4 font-bold tabular-nums", a === anio ? "border-primary bg-primary/10 text-primary" : "border-input hover:bg-muted")}
            >
              {a}
            </button>
          ))}
        </div>
      ) : null}

      <section aria-label={`Resumen de ${anio}`}>
        <dl className="grid grid-cols-3 gap-2 border-y border-tono/10 py-3">
          <div>
            <dt className="text-sm text-muted-foreground">Entra</dt>
            <dd className="text-xl font-black tabular-nums text-exito sm:text-2xl">{euros.format(delAnioTotales.ingresos)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Sale</dt>
            <dd className="text-xl font-black tabular-nums sm:text-2xl">{euros.format(delAnioTotales.gastos)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">{anio === esteAnio ? "En caja" : `Caja a fin de ${anio}`}</dt>
            <dd className={cn("text-xl font-black tabular-nums sm:text-2xl", enCaja < 0 && "text-destructive")}>{euros.format(enCaja)}</dd>
          </div>
        </dl>
        {delAnio.length ? (
          <div className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {(["gasto", "ingreso"] as const).map((t) => {
              const lista = porCategoria(t);
              return lista.length ? (
                <div key={t}>
                  <p className="font-semibold">{t === "gasto" ? "En qué se ha ido" : "De dónde ha venido"}</p>
                  <ul className="mt-1">
                    {lista.map(([categoria, suma]) => (
                      <li key={categoria} className="flex justify-between gap-3 border-b border-tono/10 py-1.5">
                        <span>{nombreDeCategoria(categoria)}</span>
                        <span className="tabular-nums">{euros.format(suma)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null;
            })}
          </div>
        ) : null}
      </section>

      {/* En el ordenador, los apuntes a la izquierda y apuntar a la derecha; en el móvil, apuntar primero. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <section className="xl:col-start-2 xl:row-start-1">
          <TituloSeccion>Apuntar</TituloSeccion>
          <Card onReset={() => setVaciado((n) => n + 1)}>
            <Formulario accion={apuntarMovimiento.bind(null, slug)} boton={tipo === "gasto" ? "Apuntar el gasto" : "Apuntar el ingreso"} tamano="lg">
              <CamposDeApunte key={vaciado} tipo={tipo} alCambiarTipo={setTipo} hoy={hoy} />
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Justificante (opcional)</p>
                <SelectorDeFotos nombre="justificante" maximo={1} etiqueta="Foto del ticket o la factura" lado={1600} />
                <ElegirPdf />
              </div>
            </Formulario>
          </Card>
        </section>

        <section className="min-w-0 xl:col-start-1 xl:row-start-1">
          <TituloSeccion>Apuntes de {anio}</TituloSeccion>
          {delAnio.length ? (
            <ul className="border-t border-tono/10">
              {delAnio.map((m) => {
                const abiertoEste = abierto === m.id;
                return (
                  <li key={m.id} className="border-b border-tono/10">
                    <button
                      type="button"
                      aria-expanded={abiertoEste}
                      onClick={() => setAbierto(abiertoEste ? null : m.id)}
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-muted"
                    >
                      <span className="w-14 shrink-0 text-sm text-muted-foreground tabular-nums">{fechaCorta(`${m.fecha}T12:00:00Z`)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block font-semibold break-words">{m.concepto}</span>
                        <span className="block text-sm text-muted-foreground">
                          {nombreDeCategoria(m.categoria)}
                          {m.origen !== "a_mano" ? " · se apunta solo" : null}
                        </span>
                      </span>
                      {m.justificante_tipo ? <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-label="Con justificante" /> : null}
                      <span className={cn("shrink-0 font-bold tabular-nums", m.tipo === "ingreso" && "text-exito")}>
                        {m.tipo === "ingreso" ? "+" : "−"}
                        {euros.format(Number(m.importe))}
                      </span>
                    </button>
                    {abiertoEste ? <Detalle slug={slug} m={m} usaCuotas={usaCuotas} hoy={hoy} /> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vacio>{anio === esteAnio ? "Aún no hay nada apuntado este año. Empieza por «Lo que ya había» en la caja." : `No hay nada apuntado en ${anio}.`}</Vacio>
          )}
          {delAnio.length ? (
            <a
              href={`/c/${slug}/junta/exportar?que=cuentas&anio=${anio}`}
              download
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted"
            >
              <FileSpreadsheet className="size-5 text-primary" />
              Sacar {anio} a Excel
            </a>
          ) : null}
        </section>
      </div>
    </>
  );
}

/** Lo que se escribe de un apunte: qué es, cuánto, cuándo, en qué y de qué. Para apuntar y para corregir. */
function CamposDeApunte({ tipo, alCambiarTipo, hoy, m }: { tipo: TipoMovimiento; alCambiarTipo: (t: TipoMovimiento) => void; hoy: string; m?: Movimiento }) {
  const id = useId();
  return (
    <>
      {/* Lo que se manda sale de aquí y no del botón redondo: al vaciarse el formulario, ese vuelve a «Gasto» él solo
          y el segundo ingreso seguido se guardaba como un gasto. Al apuntar, una `key` lo repinta tras cada envío. */}
      <input type="hidden" name="tipo" value={tipo} />
      <fieldset>
        <legend className="sr-only">Qué es</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["gasto", "ingreso"] as const).map((t) => (
            <label key={t} className={cn(CASILLA, "min-h-12 text-base")}>
              <input type="radio" name="tipo_elegido" value={t} checked={tipo === t} onChange={() => alCambiarTipo(t)} className="sr-only" />
              {t === "gasto" ? "Gasto" : "Ingreso"}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Importe (€)" htmlFor={`${id}-importe`}>
          <Input
            id={`${id}-importe`}
            name="importe"
            inputMode="decimal"
            required
            maxLength={12}
            placeholder="312,50"
            defaultValue={m ? Number(m.importe).toFixed(2).replace(".", ",") : undefined}
          />
        </Campo>
        <Campo etiqueta="Día" htmlFor={`${id}-fecha`}>
          <Input id={`${id}-fecha`} name="fecha" type="date" required defaultValue={m?.fecha ?? hoy} />
        </Campo>
      </div>
      <Campo etiqueta={tipo === "gasto" ? "En qué" : "De dónde"} htmlFor={`${id}-concepto`}>
        <Input
          id={`${id}-concepto`}
          name="concepto"
          required
          maxLength={120}
          defaultValue={m?.concepto}
          placeholder={tipo === "gasto" ? "Comida de la salida de otoño" : "Patrocinio de Motos Paco"}
        />
      </Campo>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">De qué</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[...CATEGORIAS.filter((c) => c.tipo === tipo), { valor: "otros", nombre: "Otros" }].map((c) => (
            <label key={`${tipo}-${c.valor}`} className={CASILLA}>
              <input type="radio" name="categoria" value={c.valor} defaultChecked={c.valor === (m?.tipo === tipo ? m.categoria : "otros")} className="sr-only" />
              {c.nombre}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** Corregir un apunte sin borrarlo: se abre debajo de él con lo que ya tenía puesto. */
function CorregirApunte({ slug, m, hoy }: { slug: string; m: Movimiento; hoy: string }) {
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoMovimiento>(m.tipo);
  if (!abierto) {
    return (
      <Button type="button" variant="outline" className="self-start" onClick={() => setAbierto(true)}>
        <Pencil />
        Corregir este apunte
      </Button>
    );
  }
  return (
    <Card>
      <Formulario accion={corregirMovimiento.bind(null, slug, m.id)} boton="Guardar los cambios" vaciar={false}>
        <CamposDeApunte tipo={tipo} alCambiarTipo={setTipo} hoy={hoy} m={m} />
      </Formulario>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setTipo(m.tipo);
          setAbierto(false);
        }}
      >
        Cerrar
      </Button>
    </Card>
  );
}

/** Lo que se puede hacer con un apunte: corregirlo, ver o poner su justificante y quitarlo. Lo que entra solo se lleva desde su sitio. */
function Detalle({ slug, m, usaCuotas, hoy }: { slug: string; m: Movimiento; usaCuotas: boolean; hoy: string }) {
  if (m.origen !== "a_mano") {
    return (
      <p className="pb-3 text-muted-foreground">
        {m.origen === "cuota" ? "Sale de los pagos marcados en " : "Sale de las inscripciones marcadas como pagadas en la salida. "}
        {m.origen === "cuota" && usaCuotas ? (
          <Link href={`/c/${slug}/cuotas`} className="font-semibold text-primary underline underline-offset-4">Cuotas</Link>
        ) : m.origen === "cuota" ? "Cuotas" : null}
        {m.origen === "cuota" ? ". " : null}
        Para cambiarlo, marca o desmarca allí.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3 pb-4">
      <CorregirApunte slug={slug} m={m} hoy={hoy} />
      {m.justificante_tipo ? (
        <div className="flex flex-wrap items-center gap-3">
          <a href={`/c/${slug}/cuentas/${m.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
            <Paperclip className="size-4" />
            Ver el justificante
          </a>
          <Formulario accion={quitarJustificante.bind(null, slug, m.id)} boton="Quitar el justificante" variante="ghost" tamano="sm" confirmar="¿Quitar el justificante de este apunte?" />
        </div>
      ) : (
        <Formulario accion={ponerJustificante.bind(null, slug, m.id)} boton="Poner el justificante" variante="outline">
          <SelectorDeFotos nombre="justificante" maximo={1} etiqueta="Foto del ticket o la factura" lado={1600} />
          <ElegirPdf />
        </Formulario>
      )}
      <Formulario accion={quitarMovimiento.bind(null, slug, m.id)} boton="Quitar este apunte" variante="ghost" tamano="sm" confirmar={`¿Quitar «${m.concepto}»${m.justificante_tipo ? " con su justificante" : ""}?`} />
    </div>
  );
}

/** La factura en PDF, con un botón en español (el del navegador sale en inglés en muchos móviles). */
function ElegirPdf() {
  const [nombre, setNombre] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  // Tras apuntar, el formulario se vacía: el nombre también.
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario) return;
    const alVaciar = () => setNombre(null);
    formulario.addEventListener("reset", alVaciar);
    return () => formulario.removeEventListener("reset", alVaciar);
  }, []);
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input px-3 py-2 font-semibold hover:bg-muted">
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 truncate">{nombre ?? "O la factura en PDF"}</span>
      <input
        ref={campo}
        type="file"
        name="justificante_pdf"
        accept="application/pdf"
        className="sr-only"
        aria-label="La factura en PDF"
        onChange={(e) => setNombre(e.target.files?.[0]?.name ?? null)}
      />
    </label>
  );
}
