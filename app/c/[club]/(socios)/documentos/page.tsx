import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, ChevronRight, FileText, Lock } from "lucide-react";
import { esClub } from "@/lib/tipos";
import { AdivinarCategoria } from "@/components/adivinar-categoria";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { quitarDocumento, subirDocumento } from "@/lib/acciones-documentos";
import { ACEPTA, CATEGORIAS_DOCUMENTO, COLUMNAS_DOCUMENTO, tamano, type Documento } from "@/lib/documentos";
import { fechaConAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { CandadoDePlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Documentos" };

// Documentos del club: estatutos, actas, seguro… Los ven los socios (o solo la junta, si se marca así) y los sube la
// junta. Se abren a través de la app, nunca con un enlace público.
export default async function Documentos({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  // Estatutos, actas y seguro son de clubes: un grupo de amigos no los tiene.
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  const lleva = puede("socios.gestionar") || puede("club.administrar");
  // Quien no ve lo privado (simpatizante) no puede abrir los documentos: se le explica en vez de decir que no hay.
  const veLosDocumentos = puede("privado.ver");

  const supabase = await crearCliente();
  const [conPlan, { data }] = await Promise.all([
    clubConPlan(club.id),
    supabase.from("documentos").select(COLUMNAS_DOCUMENTO).eq("club_id", club.id).order("subido_en", { ascending: false }),
  ]);
  const documentos = (data ?? []) as Documento[];
  const grupos = CATEGORIAS_DOCUMENTO.map((c) => ({ ...c, lista: documentos.filter((d) => d.categoria === c.valor) })).filter((g) => g.lista.length);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Documentos</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Estatutos, actas, el seguro y lo que el club quiera tener a mano. Solo se abren desde la app.
        </p>
      </div>

      {veLosDocumentos || lleva ? (
        <Link href={`/c/${slug}/actas`} className="flex min-h-16 items-center gap-3 border-y border-tono/10 py-2 hover:bg-muted">
          <BookOpen className="size-8 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-tight font-bold">Libro de actas</span>
            <span className="text-sm text-muted-foreground">Lo acordado en las asambleas y en la junta, escrito en la app.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {grupos.length ? (
        grupos.map((g) => (
          <section key={g.valor}>
            <TituloSeccion>{g.nombre}</TituloSeccion>
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {g.lista.map((d) => (
                <li key={d.id} className="flex flex-col gap-2 px-4 py-3">
                  <a href={`/c/${slug}/documentos/${d.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                    <FileText className="size-8 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg leading-tight font-bold underline-offset-2 hover:underline">{d.titulo}</span>
                      <span className="text-sm text-muted-foreground">
                        {fechaConAnio(d.subido_en)} · {tamano(d.bytes)}
                      </span>
                    </span>
                    {d.visibilidad === "junta" ? (
                      <span className="rotulo inline-flex shrink-0 items-center gap-1">
                        <Lock className="size-3.5" />
                        Junta
                      </span>
                    ) : null}
                  </a>
                  {lleva ? (
                    <Formulario accion={quitarDocumento.bind(null, slug, d.id)} boton="Quitar" variante="ghost" tamano="sm" className="flex-row items-center gap-3">
                      <label className="flex flex-1 items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
                        <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                        Sí, quitarlo
                      </label>
                    </Formulario>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <Vacio>
          {!veLosDocumentos
            ? "Los documentos del club (estatutos, actas, seguro…) son para los socios. Si quieres verlos, pide ser socio desde el inicio."
            : lleva ? "Todavía no hay documentos. Sube los estatutos o la póliza del seguro y dejaréis de buscarlos por WhatsApp." : "Todavía no hay documentos del club."}
        </Vacio>
      )}

      {lleva ? (
        <section>
          {conPlan ? null : <CandadoDePlan que="Subir documentos" slug={slug} administra={puede("club.administrar")} />}
          <TituloSeccion id="subir">Subir un documento</TituloSeccion>
          <Card hidden={!conPlan}>
            <Formulario accion={subirDocumento.bind(null, slug)} boton="Subir el documento" tamano="lg">
              <Campo etiqueta="Fichero" htmlFor="doc-fichero" ayuda="PDF, foto (JPG o PNG), Word o Excel. Hasta 4 MB.">
                <Input id="doc-fichero" name="fichero" type="file" accept={ACEPTA} required className="h-auto py-3" />
              </Campo>
              <Campo etiqueta="Título (si no, el nombre del fichero)" htmlFor="doc-titulo">
                <Input id="doc-titulo" name="titulo" maxLength={120} placeholder="Acta de la asamblea de 2026" />
              </Campo>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Qué es (elige uno)</legend>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIAS_DOCUMENTO.map((c) => (
                    <label key={c.valor} className="flex min-h-12 items-center gap-2 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
                      <input type="radio" name="categoria" value={c.valor} required className="size-5 shrink-0 accent-(--primary)" />
                      <span className="font-semibold">{c.nombre}</span>
                    </label>
                  ))}
                </div>
                <AdivinarCategoria fichero="doc-fichero" />
              </fieldset>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Quién lo ve</legend>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex min-h-12 items-center gap-2 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="socios" defaultChecked className="size-5 shrink-0 accent-(--primary)" />
                    <span className="font-semibold">Todos los socios</span>
                  </label>
                  <label className="flex min-h-12 items-center gap-2 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="junta" className="size-5 shrink-0 accent-(--primary)" />
                    <span className="font-semibold">Solo la junta</span>
                  </label>
                </div>
              </fieldset>
            </Formulario>
          </Card>
        </section>
      ) : null}
    </>
  );
}
