import type { Metadata } from "next";
import { Formulario } from "@/components/formulario";
import { InsigniaRango } from "@/components/insignia-rango";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { guardarManadaAdmin } from "@/lib/acciones-admin";
import { ajustesManada } from "@/lib/ajustes-manada";
import type { PuntosManada } from "@/lib/manada";

export const metadata: Metadata = { title: "La Manada" };

// Lo que vale cada cosa, con su explicación para quien lo cambia.
const PUNTOS: { clave: keyof PuntosManada; etiqueta: string; ayuda: string }[] = [
  { clave: "salida", etiqueta: "Ir a una salida", ayuda: "Por cada salida que cuenta a la que se va." },
  { clave: "km_tope", etiqueta: "Tope de km por salida", ayuda: "Cada km da 1 punto, hasta este tope por salida." },
  { clave: "organizar", etiqueta: "Organizar una salida", ayuda: "Cuando se celebra con 2 o más." },
  { clave: "por_asistente", etiqueta: "Extra por cada uno que va", ayuda: "A quien organiza, por cada persona que va." },
  { clave: "tope_asistentes", etiqueta: "Tope de ese extra", ayuda: "Lo más que suma el extra por asistentes." },
  { clave: "reto", etiqueta: "Reto del mes cumplido", ayuda: "Cada uno de los 3 retos del mes." },
  { clave: "traer", etiqueta: "Traer a alguien", ayuda: "Cuando la persona traída va a su primera salida." },
  { clave: "moto_del_dia", etiqueta: "Moto del día", ayuda: "Cuando votan tu moto como la del día." },
  { clave: "puntual", etiqueta: "Llegar puntual", ayuda: "«Estoy aquí» antes de la hora de la salida." },
  { clave: "foto", etiqueta: "Foto en la galería", ayuda: "Por cada foto, con el tope de abajo por salida." },
  { clave: "fotos_por_salida", etiqueta: "Fotos que cuentan por salida", ayuda: "Más fotos que estas en una salida no suman." },
  { clave: "tope_dia_libre", etiqueta: "Tope al día en rutas sin quien organiza", ayuda: "Lo más que gana una persona en un día con salidas que se confirman solas con «Estoy aquí» (desde una web la posición no se puede comprobar)." },
  { clave: "estrella", etiqueta: "Puntos por estrella", ayuda: "Pasado el último rango, una estrella cada tantos puntos." },
];

// «La Manada» en la administración: los 7 rangos (nombre, desde cuántos puntos, lema y color) y lo que vale cada cosa.
// Vale para todos los clubes a la vez y queda anotado en el registro.
export default async function ManadaAdmin() {
  const { rangos, puntos } = await ajustesManada();

  return (
    <>
      <div>
        <h1 className="titular text-3xl">La Manada</h1>
        <p className="mt-1 text-muted-foreground">
          Rangos y puntos para todos los clubes. Los puntos se calculan al momento: al guardar, la clasificación de todos se recalcula con los valores
          nuevos (también lo ya hecho).
        </p>
      </div>

      <Formulario accion={guardarManadaAdmin} boton="Guardar rangos y puntos" tamano="lg" vaciar={false} className="gap-8">
        <section>
          <TituloSeccion>Los 7 rangos</TituloSeccion>
          <p className="-mt-2 mb-3 text-sm text-muted-foreground">De menos a más puntos. El primero empieza en 0.</p>
          <ol className="flex flex-col gap-3">
            {rangos.map((r, i) => (
              <li key={r.nivel}>
                <Card className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <InsigniaRango rango={r} className="size-12 shrink-0" />
                    <p className="font-bold">Nivel {i + 1}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_8rem_5rem]">
                    <Campo etiqueta="Nombre" htmlFor={`rango_nombre_${i + 1}`}>
                      <Input id={`rango_nombre_${i + 1}`} name={`rango_nombre_${i + 1}`} required maxLength={30} defaultValue={r.nombre} />
                    </Campo>
                    <Campo etiqueta="Desde (puntos)" htmlFor={`rango_desde_${i + 1}`}>
                      <Input
                        id={`rango_desde_${i + 1}`}
                        name={`rango_desde_${i + 1}`}
                        inputMode="numeric"
                        required
                        defaultValue={r.desde}
                        readOnly={i === 0}
                      />
                    </Campo>
                    <Campo etiqueta="Color" htmlFor={`rango_color_${i + 1}`}>
                      <Input id={`rango_color_${i + 1}`} name={`rango_color_${i + 1}`} type="color" defaultValue={r.color} className="h-12 p-1" />
                    </Campo>
                  </div>
                  <Campo etiqueta="Lema" htmlFor={`rango_lema_${i + 1}`}>
                    <Input id={`rango_lema_${i + 1}`} name={`rango_lema_${i + 1}`} maxLength={80} defaultValue={r.lema} />
                  </Campo>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <TituloSeccion>Lo que vale cada cosa</TituloSeccion>
          <Card className="grid gap-4 sm:grid-cols-2">
            {PUNTOS.map((p) => (
              <Campo key={p.clave} etiqueta={p.etiqueta} htmlFor={`puntos_${p.clave}`} ayuda={p.ayuda}>
                <Input id={`puntos_${p.clave}`} name={`puntos_${p.clave}`} inputMode="numeric" required defaultValue={puntos[p.clave]} />
              </Campo>
            ))}
          </Card>
        </section>
      </Formulario>
    </>
  );
}
