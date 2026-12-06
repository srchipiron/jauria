import { ExternalLink, ShieldAlert } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { BotonConHoja } from "@/components/hoja";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarFichaAntirrobo, marcarRecuperada, marcarRobada } from "@/lib/acciones-antirrobo";
import type { Antirrobo } from "@/lib/antirrobo";
import { enlaceWhatsApp } from "@/lib/formato";
import { diaCorto } from "@/lib/taller";

/**
 * «Si te la roban»: la ficha que ayuda a encontrarla (bastidor, color, señas) y, si pasa, el cartel de «moto robada»
 * para compartir y el aviso en el chat de los clubes. Solo la ve su dueño.
 */
export function FichaAntirrobo({ slug, motoId, nombre, ficha, hoy, sitio }: {
  slug: string;
  motoId: string;
  nombre: string | null;
  ficha: Antirrobo | null;
  hoy: string;
  sitio: string;
}) {
  const enlace = ficha ? `${sitio}/robada/${ficha.cartel}` : "";
  return (
    <section id="antirrobo" className="scroll-mt-24">
      <TituloSeccion>Si te la roban</TituloSeccion>

      {ficha?.robada_en ? (
        <div className="mb-4 border-l-4 border-destructive bg-card py-3 pr-3 pl-4">
          <p className="flex items-center gap-2 font-bold text-destructive">
            <ShieldAlert className="size-5 shrink-0" /> Robada el {diaCorto(ficha.robada_en)}
            {ficha.robada_donde ? ` en ${ficha.robada_donde}` : ""}
          </p>
          <p className="mt-1 text-muted-foreground">
            El cartel se ve sin cuenta, con su foto, la matrícula, el bastidor y tu teléfono. Pásalo a todo el mundo.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={enlaceWhatsApp(null, `🚨 Me han robado la moto${nombre ? ` (${nombre})` : ""}. Si la ves, avísame. Comparte el cartel, por favor: ${enlace}`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-4 font-bold text-primary-foreground"
            >
              Pasar el cartel por WhatsApp
            </a>
            <a href={`/robada/${ficha.cartel}`} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
              <ExternalLink className="size-4" /> Ver el cartel
            </a>
          </div>
          <div className="mt-3">
            <Formulario
              accion={marcarRecuperada.bind(null, slug, motoId)}
              boton="La he recuperado"
              variante="outline"
              confirmar="¿Ya la tienes? El cartel dejará de verse."
            />
          </div>
        </div>
      ) : (
        <p className="mb-3 text-muted-foreground">
          Apunta ahora lo que la distingue. Si un día te la roban, con un toque sale un cartel para pasar por WhatsApp y un aviso en el chat de tus clubes.
        </p>
      )}

      <Formulario accion={guardarFichaAntirrobo.bind(null, slug, motoId)} boton="Guardar la ficha" vaciar={false}>
        <Card className="flex flex-col gap-4">
          <Campo etiqueta="Número de bastidor" htmlFor="bastidor" ayuda="Viene en el permiso de circulación (casilla E) y en la ficha técnica.">
            <Input id="bastidor" name="bastidor" maxLength={30} autoCapitalize="characters" placeholder="JYARM06E05A123456" defaultValue={ficha?.bastidor ?? ""} />
          </Campo>
          <Campo etiqueta="Color" htmlFor="color">
            <Input id="color" name="color" maxLength={40} placeholder="Azul y negro" defaultValue={ficha?.color ?? ""} />
          </Campo>
          <Campo etiqueta="Señas que la distinguen" htmlFor="senas" ayuda="Lo que no tiene otra igual: pegatinas, maletas, un arañazo, el escape…">
            <Textarea id="senas" name="senas" maxLength={300} placeholder="Escape Akrapovic, pegatina del club en el colín, roce en el depósito" defaultValue={ficha?.senas ?? ""} />
          </Campo>
        </Card>
      </Formulario>

      {ficha?.robada_en ? null : (
        <div className="mt-4">
          <BotonConHoja texto="Me la han robado" titulo="Me han robado la moto" className="h-12 border-destructive px-4 text-base text-destructive">
            <p className="text-sm text-muted-foreground">
              Sale un cartel con su foto, la matrícula, el bastidor y lo de la ficha, para pasar por WhatsApp. Lo primero, denúncialo en la Guardia Civil o la
              Policía (062 o 091).
            </p>
            <Formulario accion={marcarRobada.bind(null, slug, motoId)} boton="Sacar el cartel" vaciar={false}>
              <Campo etiqueta="Qué día" htmlFor="robada_en">
                <Input id="robada_en" name="robada_en" type="date" required defaultValue={hoy} max={hoy} />
              </Campo>
              <Campo etiqueta="Dónde estaba" htmlFor="robada_donde">
                <Input id="robada_donde" name="robada_donde" required maxLength={120} placeholder="Calle Real, Berja (Almería)" />
              </Campo>
              <Campo etiqueta="Teléfono para avisarte" htmlFor="contacto" ayuda="Sale en el cartel.">
                <Input id="contacto" name="contacto" type="tel" inputMode="tel" required maxLength={30} placeholder="600 123 456" defaultValue={ficha?.contacto ?? ""} />
              </Campo>
              <Campo etiqueta="Algo más (opcional)" htmlFor="aviso">
                <Textarea id="aviso" name="aviso" maxLength={300} placeholder="Llevaba el casco en el baúl. Hay recompensa." />
              </Campo>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" name="avisar" defaultChecked className="mt-0.5 size-5 shrink-0 accent-(--primary)" />
                Contarlo en el chat de mis clubes, con el enlace al cartel
              </label>
            </Formulario>
          </BotonConHoja>
        </div>
      )}
    </section>
  );
}
