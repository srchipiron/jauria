import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { CampoCodigo } from "@/components/escaner";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Campo, Input } from "@/components/ui/input";
import { guardarProducto, quitarProducto } from "@/lib/acciones-nevera";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Productos de la nevera" };

type Producto = { id: string; nombre: string; precio_centimos: number; quedan: number | null; foto: string | null; codigo: string | null };

const precioEscrito = (c: number) => (c / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Campos({ p }: { p?: Producto }) {
  const sufijo = p?.id ?? "nuevo";
  const foto = urlDeFoto(p?.foto, "pequena");
  return (
    <>
      <Campo etiqueta="Nombre" htmlFor={`nombre-${sufijo}`}>
        <Input id={`nombre-${sufijo}`} name="nombre" required maxLength={60} defaultValue={p?.nombre} placeholder="Cerveza" />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Precio (€)" htmlFor={`precio-${sufijo}`}>
          <Input id={`precio-${sufijo}`} name="precio" required inputMode="decimal" defaultValue={p ? precioEscrito(p.precio_centimos) : ""} placeholder="1,50" />
        </Campo>
        <Campo etiqueta="Cuántos hay" htmlFor={`quedan-${sufijo}`}>
          <Input id={`quedan-${sufijo}`} name="quedan" inputMode="numeric" pattern="[0-9]*" defaultValue={p?.quedan ?? ""} placeholder="Sin contar" />
        </Campo>
      </div>
      <CampoCodigo id={`codigo-${sufijo}`} valor={p?.codigo} />
      <SelectorDeFotos
        key={`foto-${p?.foto ?? sufijo}`}
        nombre="foto"
        maximo={1}
        etiqueta={p?.foto ? "Cambiar la foto" : "Hacer o subir una foto"}
        lado={800}
        actuales={p?.foto && foto ? [{ ruta: p.foto, url: foto }] : []}
      />
    </>
  );
}

// Los productos de la nevera (migración 145), solo para la junta: nombre, precio, cuántos hay y una foto (la que se
// toca en la nevera). Al reponer, se cambia «Cuántos hay»; si se deja vacío, no se cuentan.
export default async function ProductosDeNevera({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !club.nevera_activa || !puede("socios.gestionar")) redirect(`/c/${slug}/nevera`);
  const supabase = await crearCliente();
  const { data } = await supabase.from("nevera_productos").select("id, nombre, precio_centimos, quedan, foto, codigo").eq("club_id", club.id).order("nombre");
  const productos = (data ?? []) as Producto[];

  return (
    <>
      <div>
        <Link href={`/c/${slug}/nevera`} className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-muted-foreground">
          <ArrowLeft className="size-5" /> Volver a la nevera
        </Link>
        <h1 className="titular text-3xl">Productos de la nevera</h1>
        <p className="mt-1 text-lg text-muted-foreground">Lo que se ve en la nevera. Al reponer, cambia «Cuántos hay»; si lo dejas vacío, no se cuentan.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <section aria-labelledby="nuevo" className="canto rounded-xl p-5">
          <TituloSeccion id="nuevo">Añadir uno</TituloSeccion>
          <Formulario accion={guardarProducto.bind(null, slug, null)} boton="Añadir a la nevera">
            <Campos />
          </Formulario>
        </section>

        <section aria-labelledby="hay">
          <TituloSeccion id="hay">Los que hay ({productos.length})</TituloSeccion>
          <ul className="flex flex-col gap-4">
            {productos.map((p) => (
              <li key={p.id} className="rounded-xl border border-tono/10 bg-card p-4">
                <Formulario accion={guardarProducto.bind(null, slug, p.id)} boton="Guardar cambios" variante="outline" vaciar={false}>
                  <Campos p={p} />
                </Formulario>
                <Formulario
                  accion={quitarProducto.bind(null, slug, p.id)}
                  boton="Quitar de la nevera"
                  variante="ghost"
                  className="mt-2"
                  confirmar={`¿Quitar «${p.nombre}»? Lo que se debía de él sigue apuntado.`}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
