import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { provinciaDe } from "@/lib/provincias";
import { slugDeProvincia } from "@/lib/seo";

/**
 * «Las rutas abiertas, en tu calendario»: suscribirse a las de toda España o a las de una provincia
 * (`/rutas/calendario.ics`). Google Calendar lo añade con un toque; el iPhone, el Mac y Outlook abren el enlace
 * `webcal://`. Las nuevas salen solas: para quien no tiene grupo y quiere enterarse sin entrar en la app.
 */
export function CalendarioDeRutas({ sitio, provincia = "" }: { sitio: string; provincia?: string }) {
  const p = provincia ? provinciaDe(provincia) : null;
  const webcal = `${sitio}/rutas/calendario.ics${p ? `?provincia=${slugDeProvincia(p)}` : ""}`.replace(/^https?:\/\//, "webcal://");
  return (
    <section aria-label="Las rutas abiertas, en tu calendario" className="border-t border-tono/10 pt-4">
      <p className="font-semibold">¿No quieres perderte ninguna{p ? ` en ${p.nombre}` : ""}?</p>
      <p className="mb-3 text-muted-foreground">
        Lleva las rutas abiertas {p ? `de ${p.nombre}` : "de toda España"} a tu calendario: las nuevas te salen solas, sin tener que entrar aquí.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button asChild variant="outline">
          <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noopener noreferrer">
            <CalendarPlus />
            Google Calendar
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={webcal}>
            <CalendarPlus />
            iPhone y otros calendarios
          </a>
        </Button>
      </div>
    </section>
  );
}
