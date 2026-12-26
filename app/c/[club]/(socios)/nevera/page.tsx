import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { ProductoDeNevera } from "@/components/nevera";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { deshacer, saldar, tomar, tomarPorCodigo } from "@/lib/acciones-nevera";
import { EscanerDeNevera } from "@/components/escaner";
import { centimosEnEuros as enEuros, fechaCorta, hora, mismoDia } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { todas } from "@/lib/supabase/todas";
import { esClub, nombreVisible } from "@/lib/tipos";

export const metadata: Metadata = { title: "Nevera" };

type Producto = { id: string; nombre: string; precio_centimos: number; quedan: number | null; foto: string | null };
type Consumo = { id: string; usuario_id: string; nombre: string; precio_centimos: number; cantidad: number; creado_en: string };
type Persona = { id: string; nombre: string | null; mote: string | null };


// La nevera de la sede (migración 145). Arriba, las fotos de lo que hay: se toca lo que coges y queda apuntado.
// Debajo, lo que llevas sin pagar (con «Deshacer» los primeros 10 minutos). La junta ve además quién debe y lo marca
// como pagado; los productos se cambian en «Cambiar productos».
export default async function Nevera({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  // Un grupo de amigos no tiene esto: como cuotas o documentos, la dirección a mano lleva al inicio (auditoría 10/12/2026).
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  if (!esClub(club.tipo) || !club.nevera_activa || !puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Nevera</h1>
        <Vacio>
          {puede("club.administrar") && esClub(club.tipo)
            ? "Si tenéis nevera en el local, enciende «Nevera» en «Lo que usa el club»: cada uno apuntará lo que coge de un toque."
            : puede("socios.gestionar")
              // De la junta pero sin administrar el club: que sepa a quién pedírselo (auditoría 16/12/2026).
              ? "Este club no usa la nevera en Jauría. Si os hace falta, pídeselo a quien administra el club: se enciende en «Lo que usa el club»."
              : "Este club no usa la nevera en Jauría."}
        </Vacio>
        {puede("club.administrar") && esClub(club.tipo) ? (
          <Link href={`/c/${slug}/junta/funciones`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline underline-offset-4">
            Ir a «Lo que usa el club»
          </Link>
        ) : null}
      </>
    );
  }
  const supabase = await crearCliente();
  const junta = puede("socios.gestionar");
  const [{ data: productos }, consumos] = await Promise.all([
    supabase.from("nevera_productos").select("id, nombre, precio_centimos, quedan, foto").eq("club_id", club.id).eq("activo", true).order("nombre"),
    // La junta ve lo de todos; cada uno, lo suyo (la base de datos no deja ver más).
    // Entera: «Ya ha pagado» salda todo lo de esa persona, así que la suma no puede quedarse a medias.
    todas<Consumo>((desde, hasta) =>
      supabase.from("nevera_consumos").select("id, usuario_id, nombre, precio_centimos, cantidad, creado_en").eq("club_id", club.id).is("pagado_en", null)
        .order("creado_en", { ascending: false }).order("id").range(desde, hasta),
    ),
  ]);
  const lista = (productos ?? []) as Producto[];
  const mios = consumos.filter((c) => c.usuario_id === usuario.id);
  const loMio = mios.reduce((s, c) => s + c.precio_centimos * c.cantidad, 0);
  const hace10 = Date.now() - 10 * 60 * 1000;
  const cuando = (iso: string) => (mismoDia(iso, new Date().toISOString()) ? `hoy, ${hora(iso)}` : `${fechaCorta(iso)}, ${hora(iso)}`);

  // Quién debe (solo la junta): por persona, de más a menos.
  const deudas = new Map<string, number>();
  // Lo último que se ve de cada uno (vienen de más nuevo a más viejo): «Ya ha pagado» llega hasta ahí.
  const ultimo = new Map<string, string>();
  if (junta)
    for (const c of consumos) {
      deudas.set(c.usuario_id, (deudas.get(c.usuario_id) ?? 0) + c.precio_centimos * c.cantidad);
      if (!ultimo.has(c.usuario_id)) ultimo.set(c.usuario_id, c.creado_en);
    }
  const ids = [...deudas.keys()];
  const { data: perfiles } = ids.length ? await supabase.from("perfiles").select("id, nombre, mote").in("id", ids) : { data: [] };
  const porId = new Map(((perfiles ?? []) as Persona[]).map((p) => [p.id, p]));
  const deben = [...deudas.entries()].sort((a, b) => b[1] - a[1]);
  const pocos = lista.filter((p) => p.quedan !== null && p.quedan <= 3);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Nevera</h1>
        <p className="mt-1 text-lg text-muted-foreground">Toca lo que coges y queda apuntado. Luego se lo pagas a la junta.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <section aria-labelledby="hay">
          <h2 id="hay" className="sr-only">Lo que hay</h2>
          {lista.length ? <div className="mb-4"><EscanerDeNevera accion={tomarPorCodigo.bind(null, slug)} /></div> : null}
          {lista.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {lista.map((p) => (
                <li key={p.id}>
                  <ProductoDeNevera
                    accion={tomar.bind(null, slug, p.id, p.nombre)}
                    nombre={p.nombre}
                    precio={enEuros(p.precio_centimos)}
                    foto={urlDeFoto(p.foto, "pequena")}
                    quedan={p.quedan}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>{junta ? "Aún no hay nada. Pon lo que tenéis en «Cambiar productos»: nombre, precio y una foto." : "La junta aún no ha puesto lo que hay en la nevera."}</Vacio>
          )}
          {junta ? (
            <Link href={`/c/${slug}/nevera/productos`} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl border border-tono/10 px-4 font-semibold">
              <Pencil className="size-5" aria-hidden="true" /> Cambiar productos y precios
            </Link>
          ) : null}
        </section>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="llevas">
            <TituloSeccion id="llevas">Lo que llevas</TituloSeccion>
            <p className="text-3xl font-extrabold">{enEuros(loMio)}</p>
            <p className="mb-3 text-muted-foreground">{loMio ? "Sin pagar. Págaselo a la junta (en mano o por Bizum) y lo marcarán como pagado." : "No debes nada."}</p>
            {mios.length ? (
              <ul className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                {mios.slice(0, 20).map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {c.cantidad > 1 ? `${c.cantidad} × ` : ""}
                        {c.nombre} · {enEuros(c.precio_centimos * c.cantidad)}
                      </span>
                      <span className="text-sm text-muted-foreground">{cuando(c.creado_en)}</span>
                    </span>
                    {new Date(c.creado_en).getTime() > hace10 ? <Formulario accion={deshacer.bind(null, slug, c.id)} boton="Deshacer" variante="ghost" /> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {junta ? (
            <section aria-labelledby="deben">
              <TituloSeccion id="deben">Quién debe</TituloSeccion>
              {deben.length ? (
                <ul className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                  {deben.map(([id, total]) => {
                    const nombre = id === usuario.id ? "Tú" : nombreVisible(porId.get(id), "Alguien");
                    return (
                      <li key={id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                        <span className="min-w-0 flex-1 font-semibold">
                          {nombre} · {enEuros(total)}
                        </span>
                        <Formulario
                          accion={saldar.bind(null, slug, id, ultimo.get(id)!)}
                          boton="Ya ha pagado"
                          variante="outline"
                          confirmar={`¿${nombre} ha pagado los ${enEuros(total)}? Se marca todo lo suyo como pagado.`}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Vacio>Nadie debe nada.</Vacio>
              )}
              {pocos.length ? (
                <p className="mt-3 text-muted-foreground">
                  <strong className="text-foreground">Hay que reponer:</strong> {pocos.map((p) => `${p.nombre} (${p.quedan})`).join(", ")}.
                </p>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
