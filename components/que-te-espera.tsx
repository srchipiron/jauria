import { cache } from "react";
import { CalendarDays, Users } from "lucide-react";
import { crearCliente } from "@/lib/supabase/server";
import { fechaLarga, hora } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { palabras, type TipoClub } from "@/lib/tipos";

type Espera = { logo_ruta: string | null; gente: number | null; salida: string | null; salida_fecha: string | null };

/** Lo que hay dentro, para quien trae un enlace o una invitación que valen (migración 172). Si falla, la puerta sigue abierta. */
export const loQueTeEspera = cache(async (token: string): Promise<Espera | null> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("que_te_espera", { p_token: token });
  if (error) console.error(`[que te espera] ${error.message}`);
  return ((data as Espera[] | null) ?? [])[0] ?? null;
});

export function LogoDeQuienInvita({ espera }: { espera: Espera | null }) {
  const logo = urlDeFoto(espera?.logo_ruta, "pequena");
  // eslint-disable-next-line @next/next/no-img-element
  return logo ? <img src={logo} alt="" className="mb-4 size-16 rounded-2xl object-cover" /> : null;
}

// A quien le pasan un enlace por WhatsApp no sabe qué es Jauría: qué es, para qué sirve y qué hay ya dentro, antes de
// pedirle nada (22/12/2026: un enlace se abrió tres ratos distintos y no entró nadie).
export function QueTeEspera({ espera, tipo }: { espera: Espera | null; tipo: TipoClub | null | undefined }) {
  const pal = palabras(tipo);
  return (
    <section aria-label="Qué te espera dentro" className="flex flex-col gap-3">
      <p className="text-lg">
        Jauría es la app con la que el {pal.club} organiza sus salidas en moto: quién viene, dónde quedáis, la ruta en el mapa y el chat.
      </p>
      {espera?.salida && espera.salida_fecha ? (
        <p className="flex items-start gap-3">
          <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">
            <span className="block text-sm text-muted-foreground">Próxima salida</span>
            <strong>{espera.salida}</strong> · {fechaLarga(espera.salida_fecha).toLowerCase()}, {hora(espera.salida_fecha)}
          </span>
        </p>
      ) : null}
      {espera?.gente ? (
        <p className="flex items-center gap-3">
          <Users className="size-5 shrink-0 text-primary" />
          <span>
            Ya son <strong>{espera.gente}</strong> dentro
          </span>
        </p>
      ) : null}
      <p className="text-muted-foreground">Se abre en el navegador: no hay que instalar nada.</p>
    </section>
  );
}
