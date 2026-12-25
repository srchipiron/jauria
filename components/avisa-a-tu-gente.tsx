import { MessageCircle } from "lucide-react";
import { CopiarEnlace } from "@/components/copiar-enlace";
import { Formulario } from "@/components/formulario";
import { TraerALaVista } from "@/components/traer-a-la-vista";
import { Button } from "@/components/ui/button";
import { abrirEntrada } from "@/lib/acciones-entrada";

// En un club o grupo recién creado, la salida se enseña a quien lo lleva con lo que toca ahora: avisar a los suyos. El
// enlace es el de entrada con la salida dentro: quien ya está va directo a ella y quien no, dice «Voy» con su
// nombre o se crea la cuenta y llega también a ella. El de la salida a secas pedía una cuenta que nadie tenía aún (23/12/2026).
export function AvisaATuGente({ slug, enlace, mensaje, aspirantes, recienCreada }: { slug: string; enlace: string | null; mensaje: string; aspirantes: boolean; recienCreada: boolean }) {
  return (
    <section aria-labelledby="avisa-a-tu-gente" className="flex scroll-mt-24 flex-col gap-3 rounded-xl border border-tono/15 p-4">
      {recienCreada ? <TraerALaVista /> : null}
      <div>
        <h2 id="avisa-a-tu-gente" className="titular text-2xl">
          Avisa a tu gente
        </h2>
        <p className="mt-1 text-muted-foreground">
          {enlace
            ? `Un mensaje para vuestro grupo de WhatsApp, con el día, el sitio y el enlace. Dicen «Voy» con solo su nombre, sin crear cuenta; quien quiera se la crea ahí mismo${aspirantes ? " y entra como aspirante" : ""}.`
            : "Saca el enlace para vuestro grupo de WhatsApp: quien lo abra dice «Voy» con solo su nombre, o se crea la cuenta y entra."}
        </p>
      </div>
      {enlace ? (
        <>
          <Button asChild size="lg">
            <a href={`https://wa.me/?text=${encodeURIComponent(`${mensaje} ${enlace}`)}`} target="_blank" rel="noreferrer">
              <MessageCircle />
              Enviar por WhatsApp
            </a>
          </Button>
          <CopiarEnlace enlace={enlace} texto={mensaje} secundario />
        </>
      ) : (
        <Formulario accion={abrirEntrada.bind(null, slug, false)} boton="Sacar el enlace" tamano="lg" />
      )}
    </section>
  );
}
