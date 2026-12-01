import { CasillasDeTiposDeMoto } from "@/components/icono-moto";
import { ElegirFecha } from "@/components/elegir-fecha";
import { Formulario } from "@/components/formulario";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { crearSalida } from "@/lib/acciones";

/** Crear una salida: lo justo para quedar. El mapa, la ruta y los datos prácticos se ponen después, al editarla. */
/** `sinAbierta`: para una ruta libre de un club, que nunca es abierta (lo decide la base): no se ofrece la casilla. */
export function FormularioNuevaSalida({ slug, boton = "Crear salida", sinAbierta = false }: { slug: string; boton?: string; sinAbierta?: boolean }) {
  return (
    <Formulario accion={crearSalida.bind(null, slug)} boton={boton} tamano="lg">
      <Campo etiqueta="Nombre de la salida" htmlFor="salida-titulo">
        <Input id="salida-titulo" name="titulo" required maxLength={140} placeholder="Ruta de los pueblos blancos" />
      </Campo>
      <Campo etiqueta="Día y hora" htmlFor="salida-fecha">
        <ElegirFecha id="salida-fecha" name="fecha" requerido />
      </Campo>
      <Campo etiqueta="Punto de encuentro" htmlFor="salida-punto">
        <Input id="salida-punto" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" />
      </Campo>
      <Campo etiqueta="Plazas" htmlFor="salida-plazas" ayuda="Déjalo vacío si no hay límite.">
        <Input id="salida-plazas" name="plazas" type="number" inputMode="numeric" min={1} step={1} />
      </Campo>
      <CasillasDeTiposDeMoto />
      <p className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">
        <strong>Tú abres la ruta:</strong> vas en la lista desde el principio y, el día de la salida, en el punto de encuentro, pulsas «Estoy aquí».
        Si no la abres, o si solo vas tú, se cancela sola. Después de crearla, marca el punto en el mapa.
      </p>
      <Campo etiqueta="Detalles (opcional)" htmlFor="salida-descripcion">
        <Textarea id="salida-descripcion" name="descripcion" maxLength={10000} />
      </Campo>
      {sinAbierta ? (
        <p className="text-sm text-muted-foreground">Una ruta libre solo la ve la gente del club: no sale en la web pública.</p>
      ) : (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
          <input type="checkbox" name="abierta" className="mt-1 size-5 accent-(--primary)" />
          <span>
            <span className="block font-semibold">Salida abierta</span>
            <span className="text-sm text-muted-foreground">La ve cualquiera: sale en la web y, si es oficial, en «Rutas abiertas» de Jauría para que se apunten moteros de otros clubes y grupos. Si no la marcas, solo la ve vuestra gente.</span>
          </span>
        </label>
      )}
    </Formulario>
  );
}
