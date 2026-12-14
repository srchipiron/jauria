import { ChevronRight, DoorClosed, DoorOpen, LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { Formulario } from "@/components/formulario";
import { abrirSede, entrarEnSede, salirDeSede } from "@/lib/acciones-sede";
import { hora } from "@/lib/formato";

export type SedeDeInicio = { abierta: boolean; hasta: string | null; tengoLlave: boolean; dentro: number; estoyDentro: boolean; aforo: number | null };

/**
 * La sede, arriba del todo en «Inicio» (10/12/2026, Javi: «si está abierta que se vea verde»). Abierta: en verde, hasta
 * qué hora, cuántos hay y «Estoy en la sede» o «Me voy» de un toque. Cerrada: solo la ve quien tiene llave, en una línea con
 * «Abrir»; a los demás no les ocupa sitio (en «Lo demás» pone «Cerrada»). Lo de más (lista, registro, llaves) está en
 * la pantalla de la sede.
 */
export function SedeAhora({ slug, sede }: { slug: string; sede: SedeDeInicio }) {
  if (!sede.abierta && !sede.tengoLlave) return null;
  if (!sede.abierta) {
    // Cerrada y con llave: una línea discreta, para abrirla al llegar sin buscar la pantalla.
    return (
      <section aria-label="Sede" className="flex items-center gap-3 border-y border-tono/10 py-2">
        <Link href={`/c/${slug}/sede`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 font-bold hover:text-primary">
          <DoorClosed className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            Sede <span className="font-semibold text-muted-foreground">· cerrada</span>
          </span>
        </Link>
        <Formulario accion={abrirSede.bind(null, slug)} boton="Abrir" variante="outline" icono={<DoorOpen />} />
      </section>
    );
  }
  const llena = sede.aforo !== null && sede.dentro >= sede.aforo && !sede.estoyDentro;
  const dentro = sede.dentro ? `${sede.dentro}${sede.aforo ? ` de ${sede.aforo}` : ""} dentro` : "Aún no hay nadie dentro";
  return (
    <section aria-labelledby="sede-ahora" className="canto rounded-xl border-l-4 border-l-exito p-4">
      <Link href={`/c/${slug}/sede`} className="flex items-center gap-3 hover:text-primary">
        <DoorOpen className="size-8 shrink-0 text-exito" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span id="sede-ahora" className="block text-xl font-extrabold text-exito">
            Sede abierta
          </span>
          <span className="block text-muted-foreground">
            {dentro}
            {sede.hasta ? ` · hasta las ${hora(sede.hasta)}` : ""}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
      <div className="mt-3">
        {sede.estoyDentro ? (
          <Formulario accion={salirDeSede.bind(null, slug, null)} boton="Me voy" variante="outline" tamano="lg" className="[&_button]:w-full" icono={<LogOut />} />
        ) : llena ? (
          <p className="font-semibold text-destructive">Está llena. Cuando salga alguien, podrás entrar.</p>
        ) : (
          <Formulario accion={entrarEnSede.bind(null, slug)} boton="Estoy en la sede" tamano="lg" className="[&_button]:w-full" icono={<LogIn />} />
        )}
      </div>
    </section>
  );
}
