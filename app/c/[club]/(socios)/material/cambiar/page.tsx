import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Campo, Input } from "@/components/ui/input";
import { guardarMaterial, quitarMaterial } from "@/lib/acciones-material";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Cambiar el material" };

type Material = { id: string; nombre: string; cantidad: number; donde: string | null; foto: string | null };

function Campos({ m }: { m?: Material }) {
  const sufijo = m?.id ?? "nuevo";
  const foto = urlDeFoto(m?.foto, "pequena");
  return (
    <>
      <Campo etiqueta="Qué es" htmlFor={`nombre-${sufijo}`}>
        <Input id={`nombre-${sufijo}`} name="nombre" required maxLength={60} defaultValue={m?.nombre} placeholder="Banderola" />
      </Campo>
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <Campo etiqueta="Cuántos" htmlFor={`cantidad-${sufijo}`}>
          <Input id={`cantidad-${sufijo}`} name="cantidad" inputMode="numeric" pattern="[0-9]*" defaultValue={m?.cantidad ?? 1} />
        </Campo>
        <Campo etiqueta="Dónde se guarda" htmlFor={`donde-${sufijo}`}>
          <Input id={`donde-${sufijo}`} name="donde" maxLength={80} defaultValue={m?.donde ?? ""} placeholder="Armario de la sede" />
        </Campo>
      </div>
      <SelectorDeFotos
        key={`foto-${m?.foto ?? sufijo}`}
        nombre="foto"
        maximo={1}
        etiqueta={m?.foto ? "Cambiar la foto" : "Hacer o subir una foto"}
        lado={800}
        actuales={m?.foto && foto ? [{ ruta: m.foto, url: foto }] : []}
      />
    </>
  );
}

// La lista del material (migración 150), solo para la junta: qué es, cuántos hay, dónde se guarda y una foto.
export default async function CambiarMaterial({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !club.material_activo || !puede("socios.gestionar")) redirect(`/c/${slug}/material`);
  const supabase = await crearCliente();
  const { data } = await supabase.from("material").select("id, nombre, cantidad, donde, foto").eq("club_id", club.id).order("nombre");
  const material = (data ?? []) as Material[];

  return (
    <>
      <div>
        <Link href={`/c/${slug}/material`} className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-muted-foreground">
          <ArrowLeft className="size-5" /> Volver al material
        </Link>
        <h1 className="titular text-3xl">Cambiar el material</h1>
        <p className="mt-1 text-lg text-muted-foreground">Lo que tiene el club. Con una foto, todos saben de qué se habla.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <section aria-labelledby="nuevo" className="canto rounded-xl p-5">
          <TituloSeccion id="nuevo">Apuntar algo</TituloSeccion>
          <Formulario accion={guardarMaterial.bind(null, slug, null)} boton="Apuntar">
            <Campos />
          </Formulario>
        </section>

        <section aria-labelledby="hay">
          <TituloSeccion id="hay">Lo que hay ({material.length})</TituloSeccion>
          <ul className="flex flex-col gap-4">
            {material.map((m) => (
              <li key={m.id} className="rounded-xl border border-tono/10 bg-card p-4">
                <Formulario accion={guardarMaterial.bind(null, slug, m.id)} boton="Guardar cambios" variante="outline" vaciar={false}>
                  <Campos m={m} />
                </Formulario>
                <Formulario
                  accion={quitarMaterial.bind(null, slug, m.id)}
                  boton="Quitar de la lista"
                  variante="ghost"
                  className="mt-2"
                  confirmar={`¿Quitar «${m.nombre}» de la lista? Se borra también quién lo tenía.`}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
