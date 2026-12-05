import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronRight, Lock, Wrench } from "lucide-react";
import { IconoMoto } from "@/components/icono-moto";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_APUNTE, COLUMNAS_FECHA, diaCorto, diasHasta, euros, hoyPeninsular, kmDeLaMoto, kmHasta, KM_DE_AVISO, nombreDeFecha, type Apunte, type FechaDelTaller } from "@/lib/taller";
import { cn } from "@/lib/utils";
import { COLUMNAS_MOTO, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi taller" };

// La cuenta atrás de cada fecha: rojo si quedan menos de 15 días (o ya venció), naranja si menos de 60 (o está cerca
// por km), verde el resto. Los colores de texto llegan a 4,5:1 en claro y en oscuro.
type Nivel = "rojo" | "naranja" | "verde";
const ORDEN: Record<Nivel, number> = { rojo: 0, naranja: 1, verde: 2 };
const RAYA: Record<Nivel, string> = { rojo: "bg-destructive", naranja: "bg-primary", verde: "bg-exito" };
const TEXTO: Record<Nivel, string> = { rojo: "text-destructive", naranja: "text-primary", verde: "text-exito" };

function comoVa(f: FechaDelTaller, km: number | null, hoy: string): { nivel: Nivel; falta: string; dias: number } {
  const dias = diasHasta(f.vence, hoy);
  const faltanKm = kmHasta(f.vence_km, km);
  if (dias < 0) return { nivel: "rojo", falta: dias === -1 ? "Vencida ayer" : `Vencida hace ${-dias} días`, dias };
  if (faltanKm !== null && faltanKm < 0) return { nivel: "rojo", falta: `Pasada ${(-faltanKm).toLocaleString("es-ES")} km`, dias: -1 };
  const nivel: Nivel = dias < 15 ? "rojo" : dias < 60 || (faltanKm !== null && faltanKm <= KM_DE_AVISO) ? "naranja" : "verde";
  // Si los km llegan antes que la fecha, se dicen los km.
  if (faltanKm !== null && faltanKm <= KM_DE_AVISO && dias >= 15) return { nivel, falta: `Faltan ${faltanKm.toLocaleString("es-ES")} km`, dias };
  const falta = dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : dias < 60 ? `${dias} días` : `${Math.round(dias / 30)} meses`;
  return { nivel, falta, dias };
}

const F_DIA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
/** «28 de diciembre»; con el año si no es este. */
const diaLargo = (dia: string, anio: string) => `${F_DIA.format(new Date(`${dia}T00:00:00Z`))}${dia.startsWith(anio) ? "" : ` de ${dia.slice(0, 4)}`}`;

// Mi taller: el mantenimiento y las fechas que vencen de cada una de mis motos. Solo lo veo yo.
export default async function MiTaller({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { usuario } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const [{ data: m }, { data: f }, { data: a }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("usuario_id", usuario.id).order("principal", { ascending: false }).order("creado_en"),
    supabase.from("taller_fechas").select(COLUMNAS_FECHA).eq("usuario_id", usuario.id).order("vence"),
    supabase.from("taller_apuntes").select(COLUMNAS_APUNTE).eq("usuario_id", usuario.id).order("fecha", { ascending: false }).limit(1000),
  ]);
  const motos = (m ?? []) as Moto[];
  const fechas = (f ?? []) as FechaDelTaller[];
  const apuntes = (a ?? []) as Apunte[];
  const hoy = hoyPeninsular();
  const anio = hoy.slice(0, 4);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Mi taller</h1>
        <p className="mt-1.5 text-muted-foreground">El mantenimiento de tus motos y las fechas que no se te pueden pasar: ITV, seguro, revisiones.</p>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" /> Solo lo ves tú. Nadie más: ni tus compañeros ni quien lleva esto.
        </p>
      </div>

      {motos.length ? (
        <ul className="flex flex-col gap-5">
          {motos.map((moto) => {
            // A lo ancho de la tarjeta: la grande (la pequeña se ve borrosa a este tamaño).
            const foto = urlDeFoto(moto.foto_ruta);
            const suCuaderno = apuntes.filter((x) => x.moto_id === moto.id);
            const km = kmDeLaMoto(suCuaderno);
            // Lo que vence, de lo más urgente a lo que tiene tiempo (por días o por km, lo que llegue antes).
            const suyas = fechas
              .filter((x) => x.moto_id === moto.id)
              .map((x) => ({ x, ...comoVa(x, km, hoy) }))
              .sort((p, q) => ORDEN[p.nivel] - ORDEN[q.nivel] || p.dias - q.dias);
            const gastado = suCuaderno.filter((x) => x.fecha.startsWith(anio)).reduce((s, x) => s + Number(x.coste ?? 0), 0);
            const detalle = [km !== null ? `${km.toLocaleString("es-ES")} km` : null, gastado > 0 ? `${euros(gastado)} este año` : null].filter(Boolean).join(" · ");
            return (
              <li key={moto.id} className="canto overflow-hidden rounded-xl">
                <Link href={`/c/${slug}/taller/${moto.id}`} className="group block">
                  {foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto} alt="" className="aspect-[16/7] w-full object-cover" />
                  ) : (
                    <span className="flex aspect-[16/5] w-full items-center justify-center bg-muted">
                      <IconoMoto tipo={moto.tipo} className="size-12 text-muted-foreground" />
                    </span>
                  )}
                  <span className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-titular text-xl leading-tight font-bold group-hover:text-primary">{moto.nombre ?? "Moto sin nombre"}</span>
                      <span className="block text-muted-foreground">{detalle || (suCuaderno.length ? `Último apunte: ${diaCorto(suCuaderno[0]!.fecha)}` : "Cuaderno vacío")}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </span>
                </Link>

                <div className="border-t border-tono/10">
                  {suyas.length ? (
                    <>
                      <h2 className="px-4 pt-3 text-lg font-bold">Lo que vence</h2>
                      <ul className="divide-y divide-tono/10">
                        {suyas.map(({ x, nivel, falta }) => (
                          <li key={x.id}>
                            <Link href={`/c/${slug}/taller/${moto.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/50">
                              <span aria-hidden="true" className={cn("w-1 self-stretch rounded-full", RAYA[nivel])} />
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold">{nombreDeFecha(x)}</span>
                                <span className="block text-sm text-muted-foreground">
                                  {diaLargo(x.vence, anio)}
                                  {x.vence_km !== null ? ` · o a los ${x.vence_km.toLocaleString("es-ES")} km` : ""}
                                </span>
                              </span>
                              <span className={cn("shrink-0 text-right font-bold tabular-nums", TEXTO[nivel])}>
                                {falta}
                                <span className="sr-only">{nivel === "rojo" ? " (urgente)" : nivel === "naranja" ? " (pronto)" : " (con tiempo)"}</span>
                              </span>
                                            </Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    // Sin fechas: un toque lleva al formulario de la primera.
                    <Link href={`/c/${slug}/taller/${moto.id}#poner-fecha`} className="flex min-h-14 items-center gap-3 px-4 py-3 font-semibold text-primary hover:bg-muted/50">
                      <CalendarPlus className="size-5 shrink-0" />
                      <span className="flex-1">Pon cuándo vence la ITV o el seguro y te avisamos un mes antes</span>
                      <ChevronRight className="size-5 shrink-0" />
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card className="flex flex-col items-start gap-3">
          <Wrench className="size-8 text-primary" />
          <p className="text-muted-foreground">Primero apunta tu moto: el taller va moto por moto.</p>
          <Button asChild>
            <Link href={`/c/${slug}/perfil/motos`}>Añadir mi moto</Link>
          </Button>
        </Card>
      )}

      {motos.length ? (
        <Link href={`/c/${slug}/perfil/motos`} className="inline-flex h-12 items-center justify-center rounded-xl border font-semibold hover:bg-muted">
          Añadir o cambiar mis motos
        </Link>
      ) : null}
    </>
  );
}
