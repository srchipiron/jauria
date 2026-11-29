import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Lock, Wrench } from "lucide-react";
import { IconoMoto } from "@/components/icono-moto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_APUNTE, COLUMNAS_FECHA, cuandoVence, cuandoVenceKm, diaCorto, diasHasta, DIAS_DE_AVISO, estaCerca, euros, hoyPeninsular, kmDeLaMoto, nombreDeFecha, type Apunte, type FechaDelTaller } from "@/lib/taller";
import { COLUMNAS_MOTO, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi taller" };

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
        <ul className="flex flex-col gap-3">
          {motos.map((moto) => {
            const foto = urlDeFoto(moto.foto_ruta, "pequena");
            const suyas = fechas.filter((x) => x.moto_id === moto.id);
            const suCuaderno = apuntes.filter((x) => x.moto_id === moto.id);
            const km = kmDeLaMoto(suCuaderno);
            // Cerca por días o por km, lo que llegue antes.
            const proximas = suyas.filter((x) => estaCerca(x, km, hoy));
            const siguiente = suyas.find((x) => !estaCerca(x, km, hoy));
            const gastado = suCuaderno.filter((x) => x.fecha.startsWith(anio)).reduce((s, x) => s + Number(x.coste ?? 0), 0);
            return (
              <li key={moto.id}>
                <Link href={`/c/${slug}/taller/${moto.id}`} className="block">
                  <Card className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      {foto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={foto} alt="" className="h-16 w-24 shrink-0 rounded-lg border object-cover" />
                      ) : (
                        <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border bg-muted">
                          <IconoMoto tipo={moto.tipo} className="size-8 text-primary" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{moto.nombre ?? "Moto sin nombre"}</p>
                        <p className="text-sm text-muted-foreground">
                          {suCuaderno.length ? `Último apunte: ${diaCorto(suCuaderno[0]!.fecha)}` : "Cuaderno vacío"}
                          {gastado > 0 ? ` · ${euros(gastado)} este año` : ""}
                          {km !== null ? ` · ${km.toLocaleString("es-ES")} km` : ""}
                        </p>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </div>
                    {proximas.length ? (
                      <ul className="flex flex-col gap-1.5">
                        {proximas.map((x) => (
                          <li key={x.id} className="flex flex-wrap items-center gap-2">
                            <Badge variant="aviso">{nombreDeFecha(x)}</Badge>
                            <span className="text-sm font-medium text-destructive">
                              {diasHasta(x.vence, hoy) > DIAS_DE_AVISO && x.vence_km !== null ? cuandoVenceKm(x.vence_km, km) : cuandoVence(x.vence, hoy)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : siguiente ? (
                      <p className="text-sm text-muted-foreground">
                        Lo próximo: {nombreDeFecha(siguiente)}, el {diaCorto(siguiente.vence)}.
                      </p>
                    ) : (
                      <p className="text-sm font-semibold text-primary">Sin fechas apuntadas: toca para poner la de la ITV y la del seguro, y te avisamos →</p>
                    )}
                  </Card>
                </Link>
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
