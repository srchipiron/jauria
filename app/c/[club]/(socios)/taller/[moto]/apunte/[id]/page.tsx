import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Lock } from "lucide-react";
import { CamposDeApunte } from "@/components/campos-de-apunte";
import { Formulario } from "@/components/formulario";
import { corregirApunte } from "@/lib/acciones-taller";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_APUNTE, hoyPeninsular, type Apunte } from "@/lib/taller";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Corregir apunte" };

// Corregir un apunte del cuaderno de una de mis motos. Solo lo veo yo (la base de datos solo me da los míos).
export default async function CorregirApunte({ params }: { params: Promise<{ club: string; moto: string; id: string }> }) {
  const { club: slug, moto: motoId, id } = await params;
  const { usuario } = await exigirSocio(slug);
  if (!ES_UUID.test(motoId) || !ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const [{ data: moto }, { data: fila }] = await Promise.all([
    supabase.from("motos").select("nombre").eq("id", motoId).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("taller_apuntes").select(COLUMNAS_APUNTE).eq("id", id).eq("moto_id", motoId).maybeSingle(),
  ]);
  if (!moto || !fila) notFound();

  return (
    <>
      <div>
        <Link href={`/c/${slug}/taller/${motoId}`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> {(moto.nombre as string | null) ?? "Mi moto"}
        </Link>
        <h1 className="titular text-3xl">Corregir apunte</h1>
        <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" /> Solo lo ves tú.
        </p>
      </div>
      <Formulario accion={corregirApunte.bind(null, slug, motoId, id)} boton="Guardar los cambios" vaciar={false}>
        <CamposDeApunte hoy={hoyPeninsular()} apunte={fila as Apunte} />
      </Formulario>
    </>
  );
}
