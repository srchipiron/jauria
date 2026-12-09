import type { Metadata } from "next";
import Link from "next/link";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Métricas" };

type Vista = { nombre: string; veces: number; usuarios: number; mediana_ms: number | null; p90_ms: number | null };
type Metricas = {
  dias: number;
  eventos: number;
  usuarios: number;
  usuarios_por_dia: { dia: string; usuarios: number; eventos: number }[];
  vistas: Vista[];
  rendimiento: Vista[];
  errores: { nombre: string; detalle: string | null; veces: number; usuarios: number; ultima: string }[];
  acciones: { nombre: string; veces: number; usuarios: number }[];
  dispositivos: { dispositivo: string; eventos: number; usuarios: number }[];
  versiones: { version: string; eventos: number; usuarios: number; primera: string; ultima: string }[];
};

type Llegadas = {
  por_origen: { origen: string; visitas: number; ultima: string }[];
  por_pagina: { origen: string; pagina: string; visitas: number }[];
  embudo: { dia: string; llegadas: number; portada: number; crear: number; clubes: number }[];
};

const PERIODOS = [1, 7, 30];

function segundos(ms: number | null) {
  return ms === null ? "—" : `${(ms / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} s`;
}

function Tabla({ cabeceras, filas }: { cabeceras: string[]; filas: (string | number)[][] }) {
  if (!filas.length) return <Vacio>Nada todavía.</Vacio>;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {cabeceras.map((c, i) => (
              <th key={c} className={`px-3 py-2 font-semibold ${i ? "text-right" : ""}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} className="border-b last:border-0 align-top">
              {fila.map((celda, j) => (
                <td key={j} className={`px-3 py-2 ${j ? "whitespace-nowrap text-right tabular-nums" : "break-words"}`}>
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// Cómo se usa la app: quién entra cada día, qué pantallas se abren y cuánto tardan, errores, usos y dispositivos.
export default async function MetricasAdmin({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { dias: pedido } = await searchParams;
  const dias = PERIODOS.includes(Number(pedido)) ? Number(pedido) : 7;
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("admin_metricas", { p_dias: dias });
  const m = data as Metricas | null;
  const { data: datosLlegadas } = await supabase.rpc("admin_llegadas", { p_dias: dias });
  const l = datosLlegadas as Llegadas | null;

  return (
    <>
      <h1 className="titular text-3xl">Métricas de uso</h1>
      <p className="text-sm text-muted-foreground">
        Lo que apunta la propia app (sin servicios de fuera) de quien no lo ha apagado en su Perfil. Se guarda 90 días.
      </p>

      <nav aria-label="Periodo" className="grid grid-cols-3 gap-2">
        {PERIODOS.map((d) => (
          <Link
            key={d}
            href={`/admin/metricas?dias=${d}`}
            aria-current={d === dias ? "page" : undefined}
            className={`flex h-11 items-center justify-center rounded-lg border text-sm font-semibold ${d === dias ? "border-primary bg-primary/15 text-primary" : ""}`}
          >
            {d === 1 ? "Últimas 24 h" : `${d} días`}
          </Link>
        ))}
      </nav>

      {!m ? (
        <Vacio>No se han podido leer las métricas.</Vacio>
      ) : (
        <>
          <section aria-label="Resumen" className="grid grid-cols-2 gap-3">
            <Card className="text-center">
              <p className="text-3xl font-extrabold">{m.usuarios}</p>
              <p className="text-sm text-muted-foreground">personas distintas</p>
            </Card>
            <Card className="text-center">
              <p className="text-3xl font-extrabold">{m.eventos}</p>
              <p className="text-sm text-muted-foreground">cosas apuntadas</p>
            </Card>
          </section>

          {l ? (
            <section>
              <TituloSeccion>De dónde llegan</TituloSeccion>
              <p className="mb-2 text-sm text-muted-foreground">
                Quien entra desde otra web (un foro, una red) o con un enlace marcado con <code>?de=nombre</code>. Algunas apps no dicen de dónde
                vienes, así que es un mínimo.
              </p>
              <Tabla
                cabeceras={["Web", "Visitas", "Última"]}
                filas={l.por_origen.map((o) => [o.origen, o.visitas, `${fechaCorta(o.ultima)} ${hora(o.ultima)}`])}
              />
              {l.por_pagina.length ? (
                <div className="mt-3">
                  <Tabla cabeceras={["Web → pantalla", "Visitas"]} filas={l.por_pagina.map((p) => [`${p.origen} → ${p.pagina}`, p.visitas])} />
                </div>
              ) : null}
              <h3 className="mt-4 mb-2 font-semibold">De la visita al club, cada día</h3>
              <Tabla
                cabeceras={["Día", "Llegadas", "Portada", "Crea tu club", "Creados"]}
                filas={l.embudo.map((e) => [e.dia, e.llegadas, e.portada, e.crear, e.clubes])}
              />
              <p className="mt-1 text-xs text-muted-foreground">Portada y «Crea tu club»: visitas de quien aún no tiene cuenta. Creados: clubes y grupos nuevos.</p>
            </section>
          ) : null}

          <section>
            <TituloSeccion>Gente cada día</TituloSeccion>
            <Tabla cabeceras={["Día", "Personas", "Cosas"]} filas={m.usuarios_por_dia.map((d) => [d.dia, d.usuarios, d.eventos])} />
          </section>

          <section>
            <TituloSeccion>Pantallas más vistas</TituloSeccion>
            <Tabla
              cabeceras={["Pantalla", "Veces", "Gente", "Tarda", "Lenta (p90)"]}
              filas={m.vistas.map((v) => [v.nombre, v.veces, v.usuarios, segundos(v.mediana_ms), segundos(v.p90_ms)])}
            />
          </section>

          <section>
            <TituloSeccion>Errores</TituloSeccion>
            <Tabla
              cabeceras={["Error", "Veces", "Gente", "Último"]}
              filas={m.errores.map((e) => [`${e.nombre}: ${e.detalle ?? "—"}`, e.veces, e.usuarios, `${fechaCorta(e.ultima)} ${hora(e.ultima)}`])}
            />
          </section>

          <section>
            <TituloSeccion>Lo que más se usa</TituloSeccion>
            <Tabla cabeceras={["Acción", "Veces", "Gente"]} filas={m.acciones.map((a) => [a.nombre, a.veces, a.usuarios])} />
          </section>

          {m.rendimiento.length ? (
            <section>
              <TituloSeccion>Rendimiento</TituloSeccion>
              <Tabla
                cabeceras={["Medida", "Veces", "Mediana", "p90"]}
                filas={m.rendimiento.map((v) => [v.nombre, v.veces, segundos(v.mediana_ms), segundos(v.p90_ms)])}
              />
            </section>
          ) : null}

          <section>
            <TituloSeccion>Dispositivos</TituloSeccion>
            <Tabla cabeceras={["Dispositivo", "Cosas", "Gente"]} filas={m.dispositivos.map((d) => [d.dispositivo, d.eventos, d.usuarios])} />
          </section>

          <section>
            <TituloSeccion>Versiones</TituloSeccion>
            <Tabla
              cabeceras={["Versión", "Cosas", "Gente", "Última vez"]}
              filas={m.versiones.map((v) => [v.version, v.eventos, v.usuarios, `${fechaCorta(v.ultima)} ${hora(v.ultima)}`])}
            />
          </section>
        </>
      )}
    </>
  );
}
