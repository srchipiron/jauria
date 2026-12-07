import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Textarea } from "@/components/ui/input";
import { avisarDeUnProblema } from "@/lib/acciones";
import { fechaCorta } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Avisar de un problema" };

type Aviso = { id: string; texto: string; estado: "abierta" | "resuelta"; respuesta: string | null; creada_en: string };

// Para que cualquiera avise de un fallo o pida ayuda a quien lleva Jauría, y vea lo que le contestan.
export default async function AvisarDeUnProblema({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const { data } = await supabase.from("incidencias").select("id, texto, estado, respuesta, creada_en").eq("usuario_id", usuario.id).order("creada_en", { ascending: false }).limit(20);
  const avisos = (data ?? []) as Aviso[];

  return (
    <>
      <Link href={`/c/${slug}/perfil`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Perfil
      </Link>
      <h1 className="titular text-3xl">Avisar de un problema</h1>
      <p className="-mt-4 text-muted-foreground">
        ¿Algo no funciona o no sabes cómo se hace? Cuéntalo aquí: le llega a quien lleva Jauría, no a {club.tipo === "grupo" ? "quien lleva" : "la junta de"} {club.nombre}. La respuesta te sale abajo.
      </p>

      <Card>
        <Formulario accion={avisarDeUnProblema.bind(null, club.id)} boton="Enviar aviso">
          <Campo etiqueta="¿Qué pasa?" htmlFor="texto" ayuda="Qué estabas haciendo, en qué pantalla y qué ha salido. Si puedes, di qué móvil tienes.">
            <Textarea id="texto" name="texto" required maxLength={4000} />
          </Campo>
        </Formulario>
      </Card>

      {avisos.length ? (
        <section>
          <TituloSeccion>Tus avisos</TituloSeccion>
          <ul className="flex flex-col gap-3">
            {avisos.map((a) => (
              <li key={a.id} className="rounded-xl border bg-card p-4">
                <p className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                  {a.estado === "abierta" ? <Badge variant="aviso">Pendiente</Badge> : <Badge variant="exito">Resuelto</Badge>}
                  {fechaCorta(a.creada_en)}
                </p>
                <p className="whitespace-pre-line">{a.texto}</p>
                {a.respuesta ? (
                  <p className="mt-3 border-l-4 border-primary py-1.5 pl-3 whitespace-pre-line">
                    <span className="block text-sm font-semibold text-primary">Respuesta</span>
                    {a.respuesta}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
