import { CalendarDays, CalendarPlus, CircleCheck } from "lucide-react";
import { Antirrobots } from "@/components/antirrobots";
import { Formulario } from "@/components/formulario";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { decirQueVoy, yaNoVoySinCuenta } from "@/lib/acciones-entrada";
import { fechaLarga, hora } from "@/lib/formato";
import { palabras, type TipoClub } from "@/lib/tipos";

export type SalidaDelEnlace = { titulo: string; fecha: string; estado: string; van: number; admite: boolean; mi_nombre: string | null };

// La salida que le han pasado por WhatsApp, a quien no tiene cuenta: qué es, cuándo y «Voy» con solo su nombre
// (25/12/2026: casi todos los grupos se quedaban en una persona porque para contestar había que darse de alta).
export function VoySinCuenta({ slug, tipo, token, salidaId, salida }: { slug: string; tipo: TipoClub | null | undefined; token: string; salidaId: string; salida: SalidaDelEnlace }) {
  const cancelada = salida.estado === "cancelada";
  const pasada = Date.parse(salida.fecha) < Date.now();
  const voy = !!salida.mi_nombre && !cancelada && !pasada;
  return (
    <section aria-label="La salida" className="canto flex flex-col gap-4 rounded-xl p-4">
      <div>
        <h2 className="text-2xl leading-tight font-bold break-words">{salida.titulo}</h2>
        <p className={`mt-1 flex items-center gap-2 ${cancelada ? "text-muted-foreground line-through" : ""}`}>
          <CalendarDays className="size-5 shrink-0 text-primary" />
          {fechaLarga(salida.fecha)}, {hora(salida.fecha)}
        </p>
        {/* Uno solo no anima: es quien la ha puesto. */}
        {!cancelada && !pasada && salida.van > 1 ? <p className="mt-1 text-muted-foreground">Ya van {salida.van}</p> : null}
      </div>
      {cancelada ? (
        <p className="font-bold text-destructive">Se ha cancelado: ya no se hace.</p>
      ) : pasada ? (
        <p className="text-muted-foreground">Esta salida ya ha empezado o ya se hizo.</p>
      ) : voy ? (
        <>
          <p role="status" className="flex items-start gap-2 font-bold text-exito">
            <CircleCheck className="mt-0.5 size-5 shrink-0" />
            <span className="min-w-0 break-words">Vas, {salida.mi_nombre}. Quien organiza ya te ve en la lista.</span>
          </p>
          {/* Le han puesto plazas, inscripción o tipos de moto después (o han cerrado el enlace): que no dé el sitio por seguro. */}
          {salida.admite ? null : <p className="font-semibold">Algo ha cambiado en esta salida y ya no basta con el nombre: confirma con quien organiza que tienes sitio.</p>}
          <p className="text-sm text-muted-foreground">Sin cuenta no te podemos avisar si cambia algo: vuelve a abrir este enlace la víspera. En tu calendario te lo recuerda el móvil.</p>
          <Button asChild variant="outline">
            <a href={`/c/${slug}/entra/${token}/salida.ics?salida=${salidaId}`} download>
              <CalendarPlus />
              Añadir a mi calendario
            </a>
          </Button>
          <Formulario accion={yaNoVoySinCuenta.bind(null, slug, salidaId)} boton="Ya no voy" variante="outline" />
        </>
      ) : salida.admite ? (
        <Formulario accion={decirQueVoy.bind(null, slug, token, salidaId)} boton="Voy" tamano="lg" vaciar={false}>
          <Campo etiqueta="¿Cómo te llaman?" htmlFor="voy_nombre" ayuda={`Sin cuenta ni contraseña. Lo ve la gente del ${palabras(tipo).club} y se borra una semana después de la salida.`}>
            <Input id="voy_nombre" name="voy_nombre" autoComplete="nickname" required minLength={2} maxLength={60} />
          </Campo>
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
            <label htmlFor="web">No rellenar</label>
            <input id="web" name="web" tabIndex={-1} autoComplete="off" />
          </div>
          <Antirrobots />
        </Formulario>
      ) : (
        <p className="text-muted-foreground">Para apuntarte a esta hace falta la cuenta: créala aquí abajo.</p>
      )}
    </section>
  );
}
