"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { isoAFechaLocal } from "@/lib/formato";
import { cn } from "@/lib/utils";

/**
 * Elegir día y hora con un calendario a la vista, en vez de la rueda del móvil (en la que no se ve qué día de la
 * semana es). Atajos para el fin de semana («Este domingo»), un mes entero con los días tocables y la hora con botones
 * para las más corrientes. Manda lo mismo que un campo de fecha y hora: «2026-12-06T09:00», en hora peninsular.
 */

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const CABECERA = ["L", "M", "X", "J", "V", "S", "D"];
const HORAS = ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "16:00"];

// Los días se manejan como texto «AAAA-MM-DD» y se cuentan en UTC: así no hay sustos con el cambio de hora.
const aFecha = (d: string) => new Date(`${d}T12:00:00Z`);
const aTexto = (f: Date) => f.toISOString().slice(0, 10);
const sumarDias = (d: string, n: number) => {
  const f = aFecha(d);
  f.setUTCDate(f.getUTCDate() + n);
  return aTexto(f);
};
const diaSemana = (d: string) => aFecha(d).getUTCDay();
const nombreLargo = (d: string) => {
  const f = aFecha(d);
  return `${DIAS[f.getUTCDay()]} ${f.getUTCDate()} de ${MESES[f.getUTCMonth()]}`;
};
const nombreCorto = (d: string) => {
  const f = aFecha(d);
  return `${f.getUTCDate()} ${MESES[f.getUTCMonth()]!.slice(0, 3)}`;
};
const horaBonita = (h: string) => h.replace(/^0/, "");

/** El primer día `dia` de la semana (0 = domingo) a partir de hoy, hoy incluido. */
const proximo = (hoy: string, dia: number) => sumarDias(hoy, (dia - diaSemana(hoy) + 7) % 7);

export function ElegirFecha({
  id,
  name,
  defaultValue = "",
  requerido = false,
  horaPorDefecto = "09:00",
  sinPasado = true,
  horas = HORAS,
  compacto = false,
}: {
  /** Va en el campo de la hora: es a donde lleva la etiqueta. */
  id: string;
  name: string;
  /** «2026-12-06T09:00» o vacío. */
  defaultValue?: string;
  requerido?: boolean;
  horaPorDefecto?: string;
  /** No deja elegir días ya pasados (salvo el que ya tenía puesto). */
  sinPasado?: boolean;
  /** Las horas que salen como botones. */
  horas?: string[];
  /** Solo los atajos («Este domingo»…); el mes entero, con «Otro día». */
  compacto?: boolean;
}) {
  const inicialDia = defaultValue.slice(0, 10);
  const inicialHora = defaultValue.slice(11, 16) || horaPorDefecto;
  const hoy = useMemo(() => isoAFechaLocal(new Date().toISOString()).slice(0, 10), []);
  const [dia, setDia] = useState(inicialDia);
  const [hora, setHora] = useState(inicialHora);
  const [mes, setMes] = useState((inicialDia || hoy).slice(0, 7));
  const [conMes, setConMes] = useState(!compacto);
  // Se ha querido enviar sin día: el campo que lo lleva no se ve, así que se dice aquí (auditoría del 24/12/2026).
  const [falta, setFalta] = useState(false);
  const oculto = useRef<HTMLInputElement>(null);

  // Si el formulario se vacía tras guardar, vuelve a como empezó.
  useEffect(() => {
    const form = oculto.current?.form;
    if (!form) return;
    const alVaciar = () => {
      setDia(inicialDia);
      setHora(inicialHora);
      setMes((inicialDia || hoy).slice(0, 7));
      setFalta(false);
    };
    form.addEventListener("reset", alVaciar);
    return () => form.removeEventListener("reset", alVaciar);
  }, [inicialDia, inicialHora, hoy]);

  const valor = dia ? `${dia}T${hora || horaPorDefecto}` : "";
  useEffect(() => {
    oculto.current?.setCustomValidity(requerido && !dia ? "Elige el día." : "");
  }, [requerido, dia]);

  const elegir = (d: string) => {
    setDia(d);
    setMes(d.slice(0, 7));
    setFalta(false);
  };

  // Atajos del fin de semana: los que vienen y los de la semana siguiente.
  // El domingo es siempre el que sigue al sábado: un domingo, «este domingo» es el de la semana que viene.
  const sabado = proximo(hoy, 6);
  const domingo = sumarDias(sabado, 1);
  const cuando = (d: string) => (d === hoy ? "hoy" : d === sumarDias(hoy, 1) ? "mañana" : nombreCorto(d));
  const atajos = [
    { d: hoy, texto: "Hoy" },
    { d: sumarDias(hoy, 1), texto: "Mañana" },
    { d: sabado, texto: "Este sábado" },
    { d: domingo, texto: "Este domingo" },
    { d: sumarDias(sabado, 7), texto: "El otro sábado" },
    { d: sumarDias(domingo, 7), texto: "El otro domingo" },
  ].filter((a, i, todos) => todos.findIndex((b) => b.d === a.d) === i); // Un sábado, «Hoy» ya es «Este sábado».

  // La rejilla del mes: empieza en lunes.
  const primero = `${mes}-01`;
  const huecos = (diaSemana(primero) + 6) % 7;
  const f = aFecha(primero);
  const diasDelMes = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  const celdas: (string | null)[] = [
    ...Array.from({ length: huecos }, () => null),
    ...Array.from({ length: diasDelMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`),
  ];
  const moverMes = (n: number) => {
    const g = aFecha(primero);
    g.setUTCMonth(g.getUTCMonth() + n);
    setMes(aTexto(g).slice(0, 7));
  };
  const mesAnteriorPasado = sinPasado && mes <= hoy.slice(0, 7);

  const faltan = dia ? Math.round((aFecha(dia).getTime() - aFecha(hoy).getTime()) / 86400000) : null;
  const textoFaltan =
    faltan === null ? "" : faltan === 0 ? "Es hoy" : faltan === 1 ? "Es mañana" : faltan > 1 ? `Faltan ${faltan} días` : "Ya ha pasado";

  return (
    <div className="space-y-4 rounded-xl border border-input p-3">
      <input
        ref={oculto}
        name={name}
        value={valor}
        onChange={() => {}}
        required={requerido}
        onInvalid={() => setFalta(true)}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {/* Lo elegido, bien grande. */}
      <div aria-live="polite" className={cn("rounded-lg p-3 text-center", dia ? "bg-primary/15" : falta ? "border-2 border-destructive" : "bg-muted/50")}>
        {dia ? (
          <>
            <p className="text-xl font-black first-letter:uppercase">{nombreLargo(dia)}</p>
            <p className="font-semibold">
              a las {horaBonita(hora || horaPorDefecto)} <span className="font-normal text-muted-foreground">· {textoFaltan}</span>
            </p>
          </>
        ) : (
          <p className={cn("font-semibold", falta ? "text-destructive" : "text-muted-foreground")}>{falta ? "Falta el día: tócalo aquí debajo" : conMes ? "Toca un día del calendario" : "Toca un día"}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {atajos.map((a) => (
          <button
            key={a.texto}
            type="button"
            onClick={() => elegir(a.d)}
            aria-pressed={dia === a.d}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center rounded-lg border px-2 py-1 leading-tight",
              dia === a.d ? "border-primary bg-primary text-primary-foreground" : "border-input",
            )}
          >
            <span className="font-semibold">{a.texto}</span>
            <span className={cn("text-xs", dia === a.d ? "" : "text-muted-foreground")}>{a.texto === "Hoy" || a.texto === "Mañana" ? `${DIAS[diaSemana(a.d)]} ${nombreCorto(a.d)}` : cuando(a.d)}</span>
          </button>
        ))}
      </div>

      {conMes ? null : (
        <button type="button" onClick={() => setConMes(true)} className="min-h-12 w-full rounded-lg border border-input px-2 font-semibold">
          Otro día
        </button>
      )}

      <div hidden={!conMes}>
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => moverMes(-1)}
            disabled={mesAnteriorPasado}
            aria-label="Mes anterior"
            className="flex size-11 items-center justify-center rounded-lg border border-input disabled:opacity-30"
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-bold capitalize">
            {MESES[f.getUTCMonth()]} {f.getUTCFullYear()}
          </p>
          <button
            type="button"
            onClick={() => moverMes(1)}
            aria-label="Mes siguiente"
            className="flex size-11 items-center justify-center rounded-lg border border-input"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {CABECERA.map((c, i) => (
            <span key={c} className={cn("py-1 text-xs font-semibold text-muted-foreground", i >= 5 && "text-primary")}>
              {c}
            </span>
          ))}
          {celdas.map((d, i) => {
            if (!d) return <span key={`h${i}`} />;
            const pasado = sinPasado && d < hoy && d !== inicialDia;
            const elegido = d === dia;
            const finde = [0, 6].includes(diaSemana(d));
            return (
              <button
                key={d}
                type="button"
                data-dia={d}
                disabled={pasado}
                onClick={() => elegir(d)}
                aria-pressed={elegido}
                aria-label={nombreLargo(d)}
                className={cn(
                  "flex h-11 items-center justify-center rounded-lg text-base font-semibold tabular-nums",
                  elegido ? "bg-primary text-primary-foreground" : finde ? "bg-primary/10 text-primary" : "hover:bg-muted",
                  d === hoy && !elegido && "ring-2 ring-inset ring-foreground/40",
                  pasado && "opacity-25",
                )}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
          Hora
        </label>
        <div className="grid grid-cols-4 gap-2">
          {horas.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHora(h)}
              aria-pressed={hora === h}
              className={cn(
                "min-h-11 rounded-lg border font-semibold tabular-nums",
                hora === h ? "border-primary bg-primary text-primary-foreground" : "border-input",
              )}
            >
              {horaBonita(h)}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Otra hora:</span>
          <input
            id={id}
            type="time"
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className="h-11 rounded-lg border border-input bg-background px-3 text-base"
          />
        </div>
      </div>

      {!requerido && dia ? (
        <button type="button" onClick={() => setDia("")} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground">
          <X className="size-4" /> Quitar la fecha
        </button>
      ) : null}
    </div>
  );
}
