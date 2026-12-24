import { ElegirFecha } from "@/components/elegir-fecha";
import { Formulario } from "@/components/formulario";
import { Campo, Input } from "@/components/ui/input";
import { quedarConMiGente } from "@/lib/acciones";

// Lo primero en un club o grupo sin estrenar: poner día y sitio, y el mensaje para el WhatsApp sale hecho. Lo demás (el
// punto en el mapa, la ruta, las paradas) se pone luego en la salida, con «Prepara la salida».
export function QuedaConTuGente({ slug, aspirantes }: { slug: string; aspirantes: boolean }) {
  return (
    <div className="mt-4 rounded-xl border border-tono/15 bg-card p-4">
      <h3 className="titular text-2xl">¿Cuándo salís?</h3>
      <p className="mt-1 mb-4 text-muted-foreground">
        Pon el día y el sitio, y te doy el mensaje para vuestro grupo de WhatsApp: con él entran{aspirantes ? " como aspirantes" : ""} y se apuntan.
      </p>
      <Formulario accion={quedarConMiGente.bind(null, slug)} boton="Crear la salida y avisar" tamano="lg" vaciar={false}>
        <Campo etiqueta="Día y hora" htmlFor="quedar-fecha">
          <ElegirFecha id="quedar-fecha" name="fecha" requerido compacto />
        </Campo>
        <Campo etiqueta="Dónde quedáis" htmlFor="quedar-sitio">
          <Input id="quedar-sitio" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" />
        </Campo>
      </Formulario>
    </div>
  );
}
