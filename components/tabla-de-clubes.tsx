"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PLANES, type Plan } from "@/lib/planes";

export type FilaTablaClubes = {
  id: string;
  slug: string;
  nombre: string;
  tipo: "club" | "grupo";
  activo: boolean;
  provincia: string | null;
  logo: string | null;
  color: string;
  miembros: number;
  presidencia: string | null;
  avisos: number;
  plan: string | null;
  fundador: boolean;
  estado: "activo" | "arrancando" | "parado" | null;
  personas7: number;
  salidas30: number;
  ultima: string | null;
  creado: string;
};

type Orden = "nombre" | "miembros" | "personas7" | "salidas30" | "ultima" | "creado";
const ESTADO = { activo: "Activo", arrancando: "Arrancando", parado: "Parado" } as const;
const VARIANTE = { activo: "exito", arrancando: "neutro", parado: "aviso" } as const;
const dia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });

/** Todos los clubes y grupos de un vistazo: buscar, filtrar y ordenar en la propia pantalla (sin recargar). */
export function TablaDeClubes({ filas }: { filas: FilaTablaClubes[] }) {
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<"todos" | "club" | "grupo">("todos");
  const [estado, setEstado] = useState<"todos" | "activo" | "arrancando" | "parado" | "desactivado" | "avisos">("todos");
  const [orden, setOrden] = useState<Orden>("ultima");
  const [subiendo, setSubiendo] = useState(false);

  const vistas = useMemo(() => {
    const t = texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
    const limpio = (s: string | null) => (s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const lista = filas.filter((f) => {
      if (t && !`${limpio(f.nombre)} ${limpio(f.slug)} ${limpio(f.provincia)} ${limpio(f.presidencia)}`.includes(t)) return false;
      if (tipo !== "todos" && f.tipo !== tipo) return false;
      if (estado === "desactivado") return !f.activo;
      if (estado === "avisos") return f.avisos > 0;
      if (estado !== "todos") return f.activo && f.estado === estado;
      return true;
    });
    const valor = (f: FilaTablaClubes) =>
      orden === "nombre" ? f.nombre.toLowerCase() : orden === "ultima" ? (f.ultima ?? "") : orden === "creado" ? f.creado : f[orden];
    return lista.sort((a, b) => {
      const [x, y] = [valor(a), valor(b)];
      const r = x < y ? -1 : x > y ? 1 : 0;
      return subiendo ? r : -r;
    });
  }, [filas, texto, tipo, estado, orden, subiendo]);

  const ordenarPor = (o: Orden) => {
    if (o === orden) setSubiendo(!subiendo);
    else {
      setOrden(o);
      setSubiendo(o === "nombre");
    }
  };
  const Cabecera = ({ o, children, className }: { o: Orden; children: React.ReactNode; className?: string }) => (
    <th scope="col" className={cn("p-2 font-semibold", className)} aria-sort={orden === o ? (subiendo ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => ordenarPor(o)} className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        {orden === o ? subiendo ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" /> : null}
      </button>
    </th>
  );
  const Filtro = <T extends string>({ valor, actual, poner, children }: { valor: T; actual: T; poner: (v: T) => void; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={() => poner(valor)}
      aria-pressed={actual === valor}
      // Segmentos dentro de una barra (sin pastillas sueltas): el elegido, en el color de Jauría sobre fondo tenue.
      className={cn(
        "h-10 shrink-0 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors",
        actual === valor ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-tono/5 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <label className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <span className="sr-only">Buscar club o grupo</span>
        <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, dirección, provincia o presidencia" className="pl-9" />
      </label>
      <div role="group" aria-label="Qué enseñar" className="grid grid-cols-3 gap-1 rounded-xl border border-tono/10 bg-card p-1 sm:inline-grid sm:w-fit [&>button]:shrink">
        <Filtro valor="todos" actual={tipo} poner={setTipo}>Clubes y grupos</Filtro>
        <Filtro valor="club" actual={tipo} poner={setTipo}>Solo clubes</Filtro>
        <Filtro valor="grupo" actual={tipo} poner={setTipo}>Solo grupos</Filtro>
      </div>
      {/* Los estados, en una fila que se desliza de lado en el móvil (en el ordenador caben todos). */}
      <div role="group" aria-label="Estado" className="-mx-5 flex gap-1 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        <Filtro valor="todos" actual={estado} poner={setEstado}>Todos</Filtro>
        <Filtro valor="activo" actual={estado} poner={setEstado}>Activos</Filtro>
        <Filtro valor="arrancando" actual={estado} poner={setEstado}>Arrancando</Filtro>
        <Filtro valor="parado" actual={estado} poner={setEstado}>Parados</Filtro>
        <Filtro valor="avisos" actual={estado} poner={setEstado}>Con avisos</Filtro>
        <Filtro valor="desactivado" actual={estado} poner={setEstado}>Desactivados</Filtro>
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {vistas.length === filas.length ? `${filas.length} en total` : `${vistas.length} de ${filas.length}`}
      </p>

      {/* En el ordenador, una tabla; en el móvil, tarjetas. */}
      <div className="hidden overflow-x-auto rounded-xl border md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <Cabecera o="nombre">Nombre</Cabecera>
              <th scope="col" className="p-2 font-semibold">Estado</th>
              <Cabecera o="miembros" className="text-right">Gente</Cabecera>
              <Cabecera o="personas7" className="text-right">En la app (7 d)</Cabecera>
              <Cabecera o="salidas30" className="text-right">Salidas (30 d)</Cabecera>
              <Cabecera o="ultima">Último movimiento</Cabecera>
              <th scope="col" className="p-2 font-semibold">Plan</th>
              <Cabecera o="creado">Alta</Cabecera>
            </tr>
          </thead>
          <tbody>
            {vistas.map((f) => (
              <tr key={f.id} className="border-t hover:bg-muted/40">
                <td className="p-2">
                  <Link href={`/admin/clubes/${f.id}`} className="flex items-center gap-2 font-semibold">
                    {f.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.logo} alt="" className="size-8 shrink-0 rounded-md border bg-background object-contain" />
                    ) : (
                      <span aria-hidden="true" className="size-8 shrink-0 rounded-md border" style={{ background: f.color }} />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate">{f.nombre}</span>
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {f.tipo === "grupo" ? "Grupo" : "Club"} · /c/{f.slug}
                        {f.provincia ? ` · ${f.provincia}` : ""}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="p-2">
                  <span className="flex flex-wrap gap-1">
                    {!f.activo ? <Badge variant="aviso">Desactivado</Badge> : f.estado ? <Badge variant={VARIANTE[f.estado]}>{ESTADO[f.estado]}</Badge> : null}
                    {f.avisos ? <Badge variant="aviso">{f.avisos} avisos</Badge> : null}
                  </span>
                </td>
                <td className="p-2 text-right tabular-nums">{f.miembros}</td>
                <td className="p-2 text-right tabular-nums">{f.personas7}</td>
                <td className="p-2 text-right tabular-nums">{f.salidas30}</td>
                <td className="p-2 text-muted-foreground">{f.ultima ? dia.format(new Date(f.ultima)) : "—"}</td>
                <td className="p-2">
                  {f.plan ? (PLANES[f.plan as Plan]?.nombre ?? f.plan) : "—"}
                  {f.fundador ? <span className="text-muted-foreground"> · fundador</span> : null}
                </td>
                <td className="p-2 text-muted-foreground">{dia.format(new Date(f.creado))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {vistas.map((f) => (
          <li key={f.id}>
            <Link href={`/admin/clubes/${f.id}`} className="flex items-center gap-3 rounded-xl border bg-card p-3 hover:bg-muted">
              {f.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.logo} alt="" className="size-11 shrink-0 rounded-lg border bg-background object-contain" />
              ) : (
                <span aria-hidden="true" className="size-11 shrink-0 rounded-lg border" style={{ background: f.color }} />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-bold">{f.nombre}</span>
                  {!f.activo ? <Badge variant="aviso">Desactivado</Badge> : f.estado ? <Badge variant={VARIANTE[f.estado]}>{ESTADO[f.estado]}</Badge> : null}
                  {f.avisos ? <Badge variant="aviso">{f.avisos} avisos</Badge> : null}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {f.tipo === "grupo" ? "Grupo" : "Club"} · {f.miembros} personas · {f.personas7} en la app esta semana
                  {f.ultima ? ` · último: ${dia.format(new Date(f.ultima))}` : ""}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
