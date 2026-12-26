import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { guardarFunciones } from "@/lib/acciones-funciones";
import { funcionesPara } from "@/lib/funciones";
import { exigirSocio } from "@/lib/sesion";
import { esClub, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Lo que usa el club" };

// «Lo que usa vuestro club»: cada club enciende solo lo que le sirve (sede, cuotas…). Lo apagado no sale en ningún
// menú ni pantalla. Lo cambia quien administra el club.
export default async function Funciones({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  // En un grupo de amigos todo esto es de clubes: la pantalla saldría vacía, con solo «Guardar» (auditoría 10/12/2026).
  if (!puede("club.administrar") || !esClub(club.tipo)) redirect(`/c/${slug}/junta`);
  const pal = palabras(club.tipo);
  const valor = (columna: string) => Boolean((club as unknown as Record<string, unknown>)[columna]);

  return (
    <>
      <div>
        <Link href={`/c/${slug}/junta`} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Panel de la junta
        </Link>
        <h1 className="titular text-3xl">Lo que usa vuestro {pal.club}</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Enciende solo lo que os sirve. Lo apagado no sale en ningún menú ni pantalla, y lo podéis encender cuando queráis sin perder nada.
        </p>
      </div>
      <Formulario accion={guardarFunciones.bind(null, slug)} boton="Guardar" guardarALaVista vaciar={false}>
        {funcionesPara(club.tipo).map((g) => (
          <fieldset key={g.grupo} className="flex flex-col gap-3">
            <legend className="rotulo mb-2 text-muted-foreground">{g.grupo}</legend>
            {g.funciones.map((f) => (
              <label
                key={f.columna}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4 has-checked:border-primary has-checked:bg-primary/10 ${f.depende ? "ml-6" : ""}`}
              >
                <input
                  type="checkbox"
                  name={f.columna}
                  defaultChecked={f.alReves ? !valor(f.columna) : valor(f.columna)}
                  className="mt-1 size-5 shrink-0 accent-(--primary)"
                />
                <span>
                  <span className="block font-bold">{f.titulo}</span>
                  <span className="text-sm text-muted-foreground">{f.detalle}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ))}
      </Formulario>
    </>
  );
}
