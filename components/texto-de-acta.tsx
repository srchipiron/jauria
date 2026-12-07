import { nombreDeOrgano, type Acta } from "@/lib/actas";
import { fechaConAnio } from "@/lib/formato";

/** Un acta como en el papel: para leer en el móvil y para imprimir o guardar en PDF. */
export function TextoDeActa({ club, acta }: { club: string; acta: Acta }) {
  return (
    <article className="flex flex-col gap-4 break-inside-avoid-page">
      <header className="border-b border-tono/10 pb-3">
        <p className="text-sm text-muted-foreground">{club} · Acta n.º {acta.numero}</p>
        <h1 className="titular text-3xl">{nombreDeOrgano(acta.organo)}</h1>
        <p className="mt-1 text-lg">
          {fechaConAnio(`${acta.fecha}T12:00:00Z`)}
          {acta.lugar ? `, en ${acta.lugar}` : ""}
        </p>
      </header>
      {acta.asistentes ? (
        <section>
          <h2 className="font-bold">Asistentes</h2>
          <p className="whitespace-pre-line">{acta.asistentes}</p>
        </section>
      ) : null}
      {acta.orden_del_dia ? (
        <section>
          <h2 className="font-bold">Orden del día</h2>
          <p className="whitespace-pre-line">{acta.orden_del_dia}</p>
        </section>
      ) : null}
      <section>
        <h2 className="font-bold">Lo tratado y los acuerdos</h2>
        <p className="text-lg leading-relaxed whitespace-pre-line">{acta.acuerdos}</p>
      </section>
      {acta.aprobada && acta.aprobada_en ? (
        <p className="text-sm text-muted-foreground">Aprobada el {fechaConAnio(acta.aprobada_en)}.</p>
      ) : null}
    </article>
  );
}
