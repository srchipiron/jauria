import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileSpreadsheet, MessageCircle, Phone } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { marcarInscripcionPagada, quitarInscripcion } from "@/lib/acciones-inscripciones";
import { enlaceWhatsApp, telefonoWhatsApp } from "@/lib/formato";
import { COLUMNAS_INSCRIPCION, TALLAS, eurosInscripcion, type Inscripcion } from "@/lib/inscripciones";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Inscritos" };

// Inscritos de una salida con inscripción: la lista para la organización, con pagos, camisetas, comidas y Excel.
export default async function Inscritos({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!ES_UUID.test(id) || !(puede("salidas.organizar") || puede("socios.gestionar"))) notFound();

  const supabase = await crearCliente();
  const [{ data: salidaData }, { data: lista }] = await Promise.all([
    supabase.from("salidas").select("id, titulo, inscripcion_precio").eq("id", id).eq("club_id", club.id).maybeSingle(),
    supabase.from("inscripciones").select(COLUMNAS_INSCRIPCION).eq("salida_id", id).order("creada_en"),
  ]);
  if (!salidaData) notFound();
  const salida = salidaData as { id: string; titulo: string; inscripcion_precio: number | null };
  const inscritos = (lista ?? []) as Inscripcion[];
  const precio = Number(salida.inscripcion_precio ?? 0);

  const personas = inscritos.reduce((n, i) => n + 1 + i.acompanantes, 0);
  const pagadas = inscritos.filter((i) => i.pagada);
  const personasPagadas = pagadas.reduce((n, i) => n + 1 + i.acompanantes, 0);
  const comen = inscritos.filter((i) => i.comida).reduce((n, i) => n + 1 + i.acompanantes, 0);
  const tallas = TALLAS.map((t) => ({ talla: t, cuantas: inscritos.filter((i) => i.talla === t).length })).filter((t) => t.cuantas);

  return (
    <>
      <Link href={`/c/${slug}/salidas/${id}`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver a la salida
      </Link>
      <div>
        <h1 className="titular text-3xl">Inscritos</h1>
        <p className="mt-1 text-lg text-muted-foreground">{salida.titulo}</p>
      </div>

      <ul className="grid grid-cols-2 gap-3">
        <li className="rounded-2xl border bg-card p-4">
          <p className="text-3xl font-black text-primary">{personas}</p>
          <p className="text-muted-foreground">
            personas ({inscritos.length} {inscritos.length === 1 ? "inscripción" : "inscripciones"})
          </p>
        </li>
        <li className="rounded-2xl border bg-card p-4">
          <p className="text-3xl font-black text-primary">
            {pagadas.length}/{inscritos.length}
          </p>
          <p className="text-muted-foreground">pagadas{precio ? ` · ${eurosInscripcion(personasPagadas * precio)} de ${eurosInscripcion(personas * precio)}` : ""}</p>
        </li>
        {comen ? (
          <li className="rounded-2xl border bg-card p-4">
            <p className="text-3xl font-black text-primary">{comen}</p>
            <p className="text-muted-foreground">se quedan a comer</p>
          </li>
        ) : null}
        {tallas.length ? (
          <li className="rounded-2xl border bg-card p-4">
            <p className="font-bold">Camisetas</p>
            <p className="text-muted-foreground">{tallas.map((t) => `${t.talla}: ${t.cuantas}`).join(" · ")}</p>
          </li>
        ) : null}
      </ul>

      {inscritos.length ? (
        <a
          href={`/c/${slug}/junta/exportar?que=inscritos&salida=${id}`}
          download
          className="inline-flex h-11 items-center gap-2 self-start rounded-full border px-4 font-semibold hover:bg-muted"
        >
          <FileSpreadsheet className="size-5 text-primary" />
          Sacar la lista a Excel
        </a>
      ) : null}

      <section>
        <TituloSeccion>Lista</TituloSeccion>
        {inscritos.length ? (
          <ul className="flex flex-col gap-3">
            {inscritos.map((i) => {
              const tel = telefonoWhatsApp(i.telefono);
              return (
                <li key={i.id} className={`flex flex-col gap-2 rounded-2xl border p-4 ${i.pagada ? "border-exito/40 bg-exito/5" : "bg-card"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-lg leading-tight font-bold">
                        {i.nombre}
                        {i.acompanantes ? <span className="font-semibold text-muted-foreground"> +{i.acompanantes}</span> : null}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {[i.usuario_id ? (club.tipo === "grupo" ? "Miembro" : "Socio") : i.club_de_origen || "De fuera", i.moto, i.talla ? `Talla ${i.talla}` : null, i.comida ? "Come" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {i.email ? <p className="text-sm break-all text-muted-foreground">{i.email}</p> : null}
                      {i.nota ? <p className="mt-1 text-sm">«{i.nota}»</p> : null}
                    </div>
                    <Formulario
                      accion={marcarInscripcionPagada.bind(null, slug, id, i.id, !i.pagada)}
                      boton={i.pagada ? "✓ Pagada" : "Marcar pagada"}
                      confirmar={i.pagada ? `¿Quitar el pago de ${i.nombre}? Volverá a salir sin pagar y dejará de contar en las cuentas.` : undefined}
                      variante={i.pagada ? "default" : "outline"}
                      tamano="sm"
                      vaciar={false}
                      className="min-w-38 shrink-0 gap-1"
                    />
                  </div>
                  {tel ? (
                    <div className="flex gap-2">
                      <a href={`tel:+${tel}`} className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted">
                        <Phone className="size-4" />
                        Llamar
                      </a>
                      <a
                        href={enlaceWhatsApp(i.telefono, `Hola, ${i.nombre}. Te escribo por tu inscripción en «${salida.titulo}».`)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold text-exito hover:bg-muted"
                      >
                        <MessageCircle className="size-4" />
                        WhatsApp
                      </a>
                    </div>
                  ) : null}
                  <Formulario accion={quitarInscripcion.bind(null, slug, id, i.id)} boton="Quitar" variante="ghost" tamano="sm" className="gap-2">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                      Sí, quitar esta inscripción
                    </label>
                  </Formulario>
                </li>
              );
            })}
          </ul>
        ) : (
          <Vacio>Todavía no se ha inscrito nadie.</Vacio>
        )}
      </section>
    </>
  );
}
