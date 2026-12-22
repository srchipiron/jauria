import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { OpcionesDeTipoDeMoto } from "@/components/icono-moto";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { guardarMoto } from "@/lib/acciones-motos";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_MOTO, ES_UUID, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Cambiar la moto" };

// Cambiar el nombre, el tipo o la foto de una de mis motos.
export default async function CambiarMoto({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { usuario } = await exigirSocio(slug);
  if (!ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const [{ data, error }, { data: reservado, error: sinReservado }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("id", id).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("motos_reservado").select("matricula").eq("moto_id", id).maybeSingle(),
  ]);
  // Si no se ha podido leer, no se pinta: al guardar con el hueco vacío se borraría la matrícula.
  if (error || sinReservado) throw error ?? sinReservado;
  if (!data) notFound();
  const m = data as Moto;
  const matricula = (reservado?.matricula as string | undefined) ?? null;

  return (
    <>
      <div>
        <Link href={`/c/${slug}/perfil/motos`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Mis motos
        </Link>
        <h1 className="titular text-3xl">{m.nombre ?? "Tu moto"}</h1>
        {m.principal ? <p className="mt-1.5 text-muted-foreground">Es tu moto principal: lo que cambies aquí sale junto a tu nombre.</p> : null}
      </div>
      <Formulario accion={guardarMoto.bind(null, slug, m.id)} boton="Guardar la moto" vaciar={false}>
        <Card className="flex flex-col gap-4">
          <Campo etiqueta="Marca y modelo" htmlFor="nombre">
            <Input id="nombre" name="nombre" required maxLength={120} defaultValue={m.nombre ?? undefined} />
          </Campo>
          <OpcionesDeTipoDeMoto elegido={m.tipo} />
          <Campo etiqueta="Matrícula (opcional)" htmlFor="matricula" ayuda="Solo la ves tú y quien organiza las salidas a las que te apuntas. Nadie más.">
            <Input id="matricula" name="matricula" maxLength={40} autoCapitalize="characters" autoComplete="off" placeholder="1234 BCD" defaultValue={matricula ?? undefined} />
          </Campo>
          <div>
            <p className="mb-1.5 text-sm font-medium">Su foto</p>
            <SelectorDeFotos
              key={`moto-${m.foto_ruta}`}
              nombre="moto_foto"
              maximo={1}
              etiqueta="Subir foto de la moto"
              lado={1920}
              forma="apaisada"
              actuales={m.foto_ruta ? [{ ruta: m.foto_ruta, url: urlDeFoto(m.foto_ruta, "pequena")! }] : []}
            />
          </div>
        </Card>
      </Formulario>
    </>
  );
}
