import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Route } from "lucide-react";
import { FormularioNuevaSalida, type SalidaDeBase } from "@/components/formulario-salida";
import { Card } from "@/components/ui/card";
import { mapaDelClub } from "@/lib/inicio-mapa";
import { leerRuta } from "@/lib/gpx";
import { leerParadas } from "@/lib/tiempo-ruta";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type TipoMoto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Nueva salida" };

// Crear una salida desde «Salidas». Quien organiza salidas (jefes de ruta, junta) crea salidas oficiales; cualquier otro
// socio propone rutas libres: no oficiales, sin responsabilidad del club y sin puntos hasta que se hagan oficiales.
export default async function NuevaSalida({ params, searchParams }: { params: Promise<{ club: string }>; searchParams: Promise<{ ruta?: string; repetir?: string }> }) {
  const { club: slug } = await params;
  const { ruta: rutaDe, repetir } = await searchParams;
  const { club, puede } = await exigirSocio(slug);
  const oficial = puede("salidas.organizar");
  const grupo = club.tipo === "grupo";
  // En un grupo de amigos lo que propone un miembro nace oficial (lo pone la base de datos): no es una ruta libre.
  const libre = !oficial && !grupo;
  const quien = grupo ? "el grupo" : "el club";
  if (!puede("salidas.organizar") && !puede("salidas.proponer")) redirect(`/c/${slug}/salidas`);
  const [{ inicio, habituales, rutas, paradas }, deOtroClub] = await Promise.all([mapaDelClub(club.id), rutaDe && ES_UUID.test(rutaDe) ? rutaDeOtroClub(rutaDe) : null]);
  // «Repetirla otro día» desde una salida ya hecha o cancelada del club: todo igual menos el día.
  const repetida = !deOtroClub && repetir && ES_UUID.test(repetir) ? await salidaParaRepetir(club.id, repetir, !libre) : null;
  const base: SalidaDeBase | null = deOtroClub
    ? { titulo: deOtroClub.titulo, ruta: deOtroClub.ruta, rutaNombre: deOtroClub.nombre }
    : repetida;

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Salidas
      </Link>
      <div>
        <h1 className="titular text-3xl">{grupo ? (oficial ? "Crear una salida" : "Proponer una salida") : oficial ? "Crear una salida oficial" : "Proponer una ruta libre"}</h1>
        {/* El cartel solo lo sube quien organiza salidas: a quien propone no se le promete. */}
        <p className="mt-1 text-muted-foreground">
          Cuándo, dónde quedáis y, si las tienes, la ruta en GPX y las paradas. {oficial ? "El cartel y los datos prácticos (dónde se come, qué cuesta…), luego en «Editar»." : "Lo demás se puede añadir luego en «Editar»."}
        </p>
      </div>
      {deOtroClub ? (
        <p className="border-l-4 border-primary py-1.5 pl-3">
          Con la ruta de «{deOtroClub.original}», de {deOtroClub.club}: ya va puesta en el mapa. Elige el día y dónde quedáis.
        </p>
      ) : null}
      {repetida ? (
        <p className="border-l-4 border-primary py-1.5 pl-3">
          Repites «{repetida.titulo}»: el punto de encuentro, la ruta, las paradas y lo demás ya van puestos. Solo falta el día y la hora.
        </p>
      ) : null}
      {grupo && !oficial ? (
        <p className="rounded-xl border p-3 text-sm text-muted-foreground">
          Para que dé puntos en el ranking, proponla con al menos <strong className="text-foreground">un día de antelación</strong>. Las de última hora se
          pueden hacer igual, pero no puntúan (salvo las que crea quien organiza).
        </p>
      ) : null}
      {!libre ? null : (
        <section className="flex gap-3 border-l-4 border-primary py-2 pl-4">
          <Route className="mt-0.5 size-6 shrink-0 text-primary" />
          <div className="flex flex-col gap-1.5">
            <p className="font-black text-primary">Una ruta libre: la organizas tú</p>
            <p>Si vais 3 o más y marcáis «Estoy aquí» en el punto de encuentro, da puntos para el ranking.</p>
            <details className="text-sm text-muted-foreground">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">Más información</summary>
              <p>
                No es una salida oficial: {quien} no la organiza ni se hace responsable, y así se verá en la salida. Quien organiza salidas la puede revisar, cambiar o cancelar. También da puntos si va {club.tipo === "grupo" ? "un guía de ruta" : "un jefe de ruta"}, pasa lista y la hace oficial.
              </p>
            </details>
          </div>
        </section>
      )}
      {/* A lo ancho en el ordenador (`data-pantalla-ancha`): el formulario se abre en dos columnas, con el mapa grande. */}
      <Card data-pantalla-ancha>
        <FormularioNuevaSalida slug={slug} boton={libre ? "Proponer la ruta libre" : grupo && !oficial ? "Proponer la salida" : "Crear la salida"} sinAbierta={libre} inicio={inicio} habituales={habituales} rutas={rutas} paradas={paradas} base={base} />
      </Card>
    </>
  );
}

/**
 * La ruta de una salida abierta (de cualquier club) para hacerla con el tuyo: solo las abiertas, que son las que se ven
 * desde fuera; la base de datos decide. Sin punto de encuentro ni nada más: solo el trazado y de quién es.
 */
async function rutaDeOtroClub(id: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("salidas").select("titulo, ruta, club:clubes(nombre)").eq("id", id).eq("abierta", true).maybeSingle();
  const ruta = leerRuta(data?.ruta);
  if (!data || !ruta) return null;
  const club = (data.club as unknown as { nombre: string } | null)?.nombre ?? "otro club";
  return { titulo: data.titulo, original: data.titulo, club, nombre: `${data.titulo} (${club})`.slice(0, 120), ruta };
}

/**
 * Una salida de este club para repetirla (la RLS decide si la ves). Va todo lo que se escribe al crearla menos el día:
 * el sitio y el punto en el mapa, la ruta, las paradas, las plazas, los detalles y las motos. «Abierta» solo si quien la
 * crea puede abrirla (una ruta libre nunca lo es).
 */
async function salidaParaRepetir(clubId: string, id: string, puedeAbrir: boolean): Promise<SalidaDeBase | null> {
  const supabase = await crearCliente();
  const { data } = await supabase
    .from("salidas")
    .select("titulo, punto_encuentro, encuentro_lat, encuentro_lon, plazas, descripcion, tipos_moto, abierta, ruta, ruta_nombre, ruta_enlace, paradas")
    .eq("id", id)
    .eq("club_id", clubId)
    .maybeSingle();
  if (!data) return null;
  const s = data as {
    titulo: string;
    punto_encuentro: string;
    encuentro_lat: number | null;
    encuentro_lon: number | null;
    plazas: number | null;
    descripcion: string | null;
    tipos_moto: TipoMoto[] | null;
    abierta: boolean;
    ruta: unknown;
    ruta_nombre: string | null;
    ruta_enlace: string | null;
    paradas: unknown;
  };
  return {
    titulo: s.titulo,
    lugar: s.punto_encuentro,
    punto: s.encuentro_lat !== null && s.encuentro_lon !== null ? [s.encuentro_lat, s.encuentro_lon] : null,
    ruta: leerRuta(s.ruta),
    rutaNombre: s.ruta_nombre,
    rutaEnlace: s.ruta_enlace,
    plazas: s.plazas,
    descripcion: s.descripcion,
    tiposMoto: s.tipos_moto ?? [],
    abierta: puedeAbrir && s.abierta,
    paradas: leerParadas(s.paradas),
  };
}
