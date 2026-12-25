import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ChevronRight, CircleCheck, Lock } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { guardarPasoDelTaller } from "@/lib/acciones-taller";
import { fechaConAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { diasHasta, hoyPeninsular, PASOS_DEL_TALLER, type PasoDelTaller } from "@/lib/taller";
import { COLUMNAS_MOTO, ES_UUID, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Pon al día tu moto" };

const NOMBRE: Record<PasoDelTaller, string> = { itv: "ITV", seguro: "Seguro", carne: "Carné de conducir" };

/** La pregunta de cada paso y dónde se mira esa fecha: lo que frena es no saberla de memoria. */
const PREGUNTA: Record<PasoDelTaller, { titulo: (moto: string) => string; donde: string }> = {
  itv: {
    titulo: (moto) => `¿Hasta cuándo vale la ITV de tu ${moto}?`,
    donde: "Mira la pegatina o la ficha técnica. Si solo sabes el mes, pon el día 1: así te avisamos con tiempo.",
  },
  seguro: { titulo: (moto) => `¿Cuándo vence el seguro de tu ${moto}?`, donde: "Viene en la póliza y en el último recibo." },
  carne: { titulo: () => "¿Cuándo caduca tu carné?", donde: "Lo pone delante, en el apartado 4b." },
};

/**
 * Mi taller, empezado con tres preguntas: ITV, seguro y carné, una por pantalla. Lo ya apuntado no se vuelve a
 * preguntar y todo se puede saltar. Cada paso es una dirección (`?paso=`): el botón de
 * atrás del móvil vuelve a lo saltado; lo ya guardado se cambia desde el resumen.
 */
export default async function EmpezarElTaller({ params, searchParams }: { params: Promise<{ club: string }>; searchParams: Promise<{ moto?: string | string[]; paso?: string | string[] }> }) {
  const [{ club: slug }, { moto: pedida, paso }] = await Promise.all([params, searchParams]);
  const { usuario } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const [{ data: m }, { data: f }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("usuario_id", usuario.id).order("principal", { ascending: false }).order("creado_en"),
    supabase.from("taller_fechas").select("moto_id, tipo, vence").eq("usuario_id", usuario.id),
  ]);
  const motos = (m ?? []) as Moto[];
  const fechas = (f ?? []) as { moto_id: string | null; tipo: string; vence: string }[];
  const moto = (typeof pedida === "string" && ES_UUID.test(pedida) ? motos.find((x) => x.id === pedida) : undefined) ?? motos[0];
  // Sin moto no hay de qué preguntar: Mi taller dice que lo primero es apuntarla.
  if (!moto) redirect(`/c/${slug}/taller`);

  const vence = (p: PasoDelTaller) => fechas.find((x) => x.tipo === p && (p === "carne" || x.moto_id === moto.id))?.vence ?? null;
  // Desde el paso pedido, el primero que falte por apuntar; si no queda ninguno, el resumen.
  const desde = paso === "listo" ? PASOS_DEL_TALLER.length : Math.max(0, PASOS_DEL_TALLER.indexOf(paso as PasoDelTaller));
  const actual = PASOS_DEL_TALLER.find((p, i) => i >= desde && !vence(p));
  const aqui = (p: PasoDelTaller | "listo") => `/c/${slug}/taller/empezar?moto=${moto.id}&paso=${p}`;
  const nombre = moto.nombre ?? "moto";

  if (!actual) {
    const hoy = hoyPeninsular();
    const puestas = PASOS_DEL_TALLER.map(vence).filter((d): d is string => d !== null);
    // De lo ya vencido no sale aviso: si es lo único que hay, no se promete.
    const [titulo, texto] = puestas.some((d) => diasHasta(d, hoy) >= 0)
      ? ["Ya no se te pasa", "Te lo recordamos un mes antes, en el inicio y por correo."]
      : puestas.length
        ? ["Ojo: ya ha vencido", "Cuando lo renueves, pon la fecha nueva en Mi taller y te avisaremos de la siguiente."]
        : ["Cuando las tengas a mano", "Con una sola fecha ya podemos avisarte. Vuelve cuando quieras."];
    const otra = motos.find((x) => x.id !== moto.id && !fechas.some((y) => y.moto_id === x.id));
    return (
      <>
        <header>
          <h1 className="titular text-3xl">{titulo}</h1>
          <p className="mt-1 text-muted-foreground">{texto}</p>
        </header>
        <ul className="canto divide-y divide-tono/10 rounded-xl">
          {PASOS_DEL_TALLER.map((p) => {
            const dia = vence(p);
            const vencida = dia !== null && diasHasta(dia, hoy) < 0;
            return (
              <li key={p} className="flex min-h-16 items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{NOMBRE[p]}</span>
                  <span className={vencida ? "text-destructive" : "text-muted-foreground"}>
                    {dia ? `${vencida ? "Venció el" : "Hasta el"} ${fechaConAnio(`${dia}T12:00:00Z`)}` : "Sin apuntar"}
                  </span>
                </span>
                {dia ? (
                  <Link href={p === "carne" ? `/c/${slug}/taller` : `/c/${slug}/taller/${moto.id}`} aria-label={`Cambiar: ${NOMBRE[p]}`} className="inline-flex min-h-11 items-center gap-2 text-muted-foreground hover:text-foreground">
                    Cambiar
                    {vencida ? null : <CircleCheck className="size-6 shrink-0 text-exito" />}
                  </Link>
                ) : (
                  <Link href={aqui(p)} aria-label={`Poner: ${NOMBRE[p]}`} className="inline-flex min-h-11 items-center font-semibold text-primary">
                    Poner
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {otra ? (
          <Link href={`/c/${slug}/taller/empezar?moto=${otra.id}`} className="canto flex min-h-16 items-center gap-3 rounded-xl p-4 font-semibold hover:bg-muted">
            <span className="min-w-0 flex-1">Ahora, tu {otra.nombre ?? "otra moto"}</span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        ) : null}
        <Button asChild size="lg">
          <Link href={`/c/${slug}/taller`}>Ir a Mi taller</Link>
        </Button>
      </>
    );
  }

  const numero = PASOS_DEL_TALLER.indexOf(actual);
  const pregunta = PREGUNTA[actual];
  return (
    <>
      <Link href={`/c/${slug}/taller`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Mi taller
      </Link>
      <header>
        <p className="text-sm font-semibold text-muted-foreground">
          {numero + 1} de {PASOS_DEL_TALLER.length}
        </p>
        <h1 className="titular mt-1 text-3xl">{pregunta.titulo(nombre)}</h1>
        <p className="mt-2 text-muted-foreground">{pregunta.donde}</p>
      </header>
      {/* La clave vacía los campos al pasar de pregunta: sin ella, la fecha de la ITV seguía puesta en el seguro. */}
      <Formulario key={`${moto.id}:${actual}`} accion={guardarPasoDelTaller.bind(null, slug, moto.id, actual)} boton="Guardar y seguir">
        <div className="flex flex-col gap-4">
          <Campo etiqueta={actual === "carne" ? "Caduca el" : "Vence el"} htmlFor="vence">
            <Input id="vence" name="vence" type="date" required />
          </Campo>
          {actual === "seguro" ? (
            <Campo etiqueta="Teléfono de la grúa (opcional)" htmlFor="telefono" ayuda="Lo tendrás a mano en la salida, en «Tengo un problema en ruta».">
              <Input id="telefono" name="telefono" type="tel" autoComplete="off" inputMode="tel" maxLength={24} placeholder="900 123 456" />
            </Campo>
          ) : null}
        </div>
      </Formulario>
      <Link href={aqui(PASOS_DEL_TALLER[numero + 1] ?? "listo")} className="-mt-3 inline-flex min-h-12 items-center justify-center font-semibold text-muted-foreground hover:text-foreground">
        Ahora no lo sé
      </Link>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="size-4 shrink-0" /> Solo lo ves tú.
      </p>
    </>
  );
}
