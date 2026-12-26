import { EditorDeRuta } from "@/components/editor-de-ruta";
import { CasillasDeTiposDeMoto } from "@/components/icono-moto";
import { ElegirFecha } from "@/components/elegir-fecha";
import { EnviarYa, Formulario } from "@/components/formulario";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { crearSalida } from "@/lib/acciones";
import type { Punto } from "@/lib/gpx";
import type { ParadaDeSiempre, PuntoHabitual, RutaDeAntes } from "@/lib/inicio-mapa";
import type { Parada } from "@/lib/tiempo-ruta";
import type { TipoMoto } from "@/lib/tipos";

/** Lo que llega ya puesto: la ruta de otro club («Hacerla con…») o una salida del club que se repite («Repetirla»). */
export type SalidaDeBase = {
  titulo: string;
  ruta: Punto[] | null;
  rutaNombre: string | null;
  rutaEnlace?: string | null;
  lugar?: string;
  punto?: Punto | null;
  plazas?: number | null;
  descripcion?: string | null;
  tiposMoto?: TipoMoto[];
  abierta?: boolean;
  paradas?: Parada[];
};

/**
 * Crear una salida en un solo paso: lo de quedar, el punto en el mapa y, si la hay, la ruta (GPX o enlace). Antes el
 * mapa iba en «Editar» y había que volver a entrar para ponerlo (8/12/2026). Los datos prácticos siguen en «Editar».
 * `sinAbierta`: para una ruta libre de un club, que nunca es abierta (lo decide la base): no se ofrece la casilla.
 * `inicio` y `habituales`: dónde empieza el mapa y los sitios donde suele quedar el club (`mapaDelClub`).
 */
export function FormularioNuevaSalida({
  slug,
  boton = "Crear salida",
  sinAbierta = false,
  inicio = null,
  habituales = [],
  rutas = [],
  paradas = [],
  base = null,
}: {
  slug: string;
  boton?: string;
  sinAbierta?: boolean;
  inicio?: { punto: Punto; zoom: number } | null;
  habituales?: PuntoHabitual[];
  /** Rutas que el club ya hizo, para repetir una. */
  rutas?: RutaDeAntes[];
  /** Los sitios donde el club ya ha parado. */
  paradas?: ParadaDeSiempre[];
  /** Lo que llega ya puesto (ver `SalidaDeBase`). */
  base?: SalidaDeBase | null;
}) {
  return (
    <Formulario accion={crearSalida.bind(null, slug)} boton={boton} tamano="lg">
      {/* Si cabe (en el ordenador), dos columnas: lo de quedar a la izquierda y el mapa y la ruta a
          la derecha, más grandes. En el móvil y en sitios estrechos, una sola en el orden de siempre (los `order-*`). */}
      <div className="@container">
        <div className="flex flex-col gap-4 @[52rem]:grid @[52rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] @[52rem]:items-start @[52rem]:gap-x-10">
          <div className="contents @[52rem]:flex @[52rem]:flex-col @[52rem]:gap-4">
            <div className="order-1 @[52rem]:order-none">
              <Campo etiqueta="Nombre de la salida" htmlFor="salida-titulo">
                <Input id="salida-titulo" name="titulo" required maxLength={140} placeholder="Ruta de los pueblos blancos" defaultValue={base?.titulo} />
              </Campo>
            </div>
            <div className="order-2 @[52rem]:order-none">
              <Campo etiqueta="Día y hora" htmlFor="salida-fecha">
                <ElegirFecha id="salida-fecha" name="fecha" requerido />
              </Campo>
            </div>
            <div className="order-4 flex flex-col gap-4 @[52rem]:order-none">
              <Campo etiqueta="Plazas" htmlFor="salida-plazas" ayuda="Déjalo vacío si no hay límite.">
                <Input id="salida-plazas" name="plazas" type="number" inputMode="numeric" min={1} step={1} defaultValue={base?.plazas ?? undefined} />
              </Campo>
              <CasillasDeTiposDeMoto marcados={base?.tiposMoto} />
              <p className="border-l-4 border-primary py-1.5 pl-3 text-sm">
                <strong>Tú abres la ruta:</strong> vas en la lista desde el principio y, el día de la salida, en el punto de encuentro, pulsas «Estoy aquí».
                Si no la abres, o si solo vas tú, se cancela sola.
              </p>
              <Campo etiqueta="Detalles (opcional)" htmlFor="salida-descripcion">
                <Textarea id="salida-descripcion" name="descripcion" maxLength={10000} defaultValue={base?.descripcion ?? undefined} />
              </Campo>
              {sinAbierta ? (
                <p className="text-sm text-muted-foreground">Una ruta libre solo la ve la gente del club: no sale en la web pública.</p>
              ) : (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="checkbox" name="abierta" defaultChecked={base?.abierta} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                  <span>
                    <span className="block font-semibold">Salida abierta</span>
                    <span className="text-sm text-muted-foreground">La ve cualquiera: sale en la web y, si es oficial, en «Rutas abiertas» de Jauría para que los moteros de fuera puedan pediros venir. Si no la marcas, solo la ve vuestra gente.</span>
                  </span>
                </label>
              )}
            </div>
          </div>
          <div className="order-3 min-w-0 @[52rem]:order-none">
            <EditorDeRuta
              lugar={base?.lugar ?? ""}
              habituales={habituales}
              rutasDeAntes={rutas}
              slug={slug}
              punto={base?.punto ?? base?.ruta?.[0] ?? null}
              ruta={base?.ruta ?? null}
              rutaNombre={base?.rutaNombre ?? null}
              rutaEnlace={base?.rutaEnlace ?? null}
              inicio={inicio}
              trasElPunto={<EnviarYa boton="Crearla así" texto="Con esto ya vale. La ruta, las paradas y lo demás puedes ponerlo aquí debajo o más tarde, en «Editar»." className="@[52rem]:hidden" />}
              paradas={{ inicial: base?.paradas ?? [], salidaIso: null, vuelta: null, deSiempre: paradas }}
            />
          </div>
        </div>
      </div>
    </Formulario>
  );
}
