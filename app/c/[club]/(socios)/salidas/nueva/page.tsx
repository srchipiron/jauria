import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Route } from "lucide-react";
import { CrearSalida } from "@/components/crear-salida";
import type { Punto } from "@/lib/gpx";
import { provinciaDe } from "@/lib/provincias";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nueva salida" };

// Crear una salida desde «Salidas». Quien organiza salidas (jefes de ruta, junta) crea salidas oficiales; cualquier otro
// socio propone rutas libres: no oficiales, sin responsabilidad del club y sin puntos hasta que se hagan oficiales.
export default async function NuevaSalida({ params, searchParams }: { params: Promise<{ club: string }>; searchParams: Promise<{ modo?: string }> }) {
  const { club: slug } = await params;
  const { modo } = await searchParams;
  const { club, usuario, puede } = await exigirSocio(slug);
  const oficial = puede("salidas.organizar");
  const grupo = club.tipo === "grupo";
  // En un grupo de amigos lo que propone un miembro nace oficial (lo pone la base de datos): no es una ruta libre.
  const libre = !oficial && !grupo;
  const quien = grupo ? "el grupo" : "el club";
  if (!puede("salidas.organizar") && !puede("salidas.proponer")) redirect(`/c/${slug}/salidas`);

  // Quien nunca ha creado una salida empieza en «Paso a paso». Y el mapa empieza en la zona del club: su sede, si no el
  // punto de su última salida y, si tampoco, el centro de su provincia (como al editar una salida).
  const supabase = await crearCliente();
  const [{ count: creadas }, { data: zona }, { data: ultima }] = await Promise.all([
    supabase.from("salidas").select("id", { count: "exact", head: true }).eq("creado_por", usuario.id),
    supabase.from("clubes").select("sede_lat, sede_lon, provincia").eq("id", club.id).maybeSingle(),
    supabase
      .from("salidas")
      .select("encuentro_lat, encuentro_lon")
      .eq("club_id", club.id)
      .not("encuentro_lat", "is", null)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const z = zona as { sede_lat: number | null; sede_lon: number | null; provincia: string | null } | null;
  const u = ultima as { encuentro_lat: number; encuentro_lon: number } | null;
  const provincia = provinciaDe(z?.provincia);
  let inicio: { punto: Punto; zoom: number } | null = null;
  if (z?.sede_lat != null && z.sede_lon != null) inicio = { punto: [z.sede_lat, z.sede_lon], zoom: 12 };
  else if (u) inicio = { punto: [u.encuentro_lat, u.encuentro_lon], zoom: 11 };
  else if (provincia) inicio = { punto: [provincia.lat, provincia.lon], zoom: 9 };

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
          Hazlo paso a paso, con una pregunta cada vez, o todo en una pantalla. Lo que no tengas ahora{oficial ? " (la ruta, el cartel…)" : " (la ruta…)"} lo pones después.
        </p>
      </div>
      {grupo && !oficial ? (
        <p className="rounded-xl border p-3 text-sm text-muted-foreground">
          Para que dé puntos en el ranking, proponla con al menos <strong className="text-foreground">un día de antelación</strong>. Las de última hora se
          pueden hacer igual, pero no puntúan (salvo las que crea quien organiza).
        </p>
      ) : null}
      {!libre ? null : (
        <section className="flex gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4">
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
      <CrearSalida
        slug={slug}
        boton={libre ? "Proponer la ruta libre" : grupo && !oficial ? "Proponer la salida" : "Crear la salida"}
        sinAbierta={libre}
        primeraVez={!creadas}
        modoPedido={modo === "pasos" || modo === "todo" ? modo : null}
        inicio={inicio}
      />
    </>
  );
}
