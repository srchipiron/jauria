import { Eye } from "lucide-react";
import type { Metadata } from "next";
import { Denunciar } from "@/components/denunciar";
import { Formulario } from "@/components/formulario";
import { MapaDePeligros } from "@/components/mapa-de-peligros";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Visor } from "@/components/visor-de-fotos";
import { quitarPeligro, votarPeligro } from "@/lib/acciones-peligros";
import { urlDeFoto } from "@/lib/fotos";
import type { Punto } from "@/lib/gpx";
import { COLUMNAS_PELIGRO, haceCuanto, NOMBRE_DE_PELIGRO, quedaPara, type Peligro } from "@/lib/peligros";
import { provinciaDe } from "@/lib/provincias";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Peligros en la carretera" };

// Peligros en la carretera (migración 122): el mapa con los avisos vivos del club, cómo poner uno y la lista para
// decir «Sigue ahí» o «Ya no está», reportarlo o quitarlo.
export default async function Peligros({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Peligros en la carretera</h1>
        <Vacio>Los avisos de peligro son para la gente del {palabras(club.tipo).club}.</Vacio>
      </>
    );
  }
  const supabase = await crearCliente();
  const ahora = new Date().toISOString();
  const [{ data }, { data: votos }, { data: zona }] = await Promise.all([
    supabase.from("peligros").select(COLUMNAS_PELIGRO).eq("club_id", club.id).gt("caduca_en", ahora).order("creado_en", { ascending: false }).limit(200),
    supabase.from("peligro_votos").select("peligro_id, sigue").eq("club_id", club.id).eq("usuario_id", usuario.id),
    supabase.from("clubes").select("sede_lat, sede_lon, provincia").eq("id", club.id).maybeSingle(),
  ]);
  const peligros = (data ?? []) as unknown as Peligro[];
  const miVoto = new Map((votos ?? []).map((v) => [v.peligro_id as string, v.sigue as boolean]));
  const z = zona as { sede_lat: number | null; sede_lon: number | null; provincia: string | null } | null;
  const provincia = provinciaDe(z?.provincia);
  const inicio: { punto: Punto; zoom: number } | null =
    z?.sede_lat != null && z.sede_lon != null ? { punto: [z.sede_lat, z.sede_lon], zoom: 10 } : provincia ? { punto: [provincia.lat, provincia.lon], zoom: 9 } : null;
  const retira = puede("socios.gestionar");
  const nombre = (p: Peligro) => (p.usuario_id === usuario.id ? "ti" : p.autor ? nombreVisible(p.autor) : "alguien que ya no está");

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Peligros en la carretera</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Gravilla, obras, aceite, animales… Lo que os encontréis rodando, en el mapa para los demás. Se quita solo pasado el tiempo que elijas.
        </p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10 xl:gap-y-8">
        <MapaDePeligros slug={slug} avisos={peligros.map(({ id, tipo, nota, lat, lon }) => ({ id, tipo, nota, lat, lon }))} inicio={inicio} />

        <section aria-labelledby="avisos-vivos" className="xl:col-start-2 xl:row-start-2">
          <TituloSeccion id="avisos-vivos">Avisos ahora ({peligros.length})</TituloSeccion>
          {peligros.length ? (
            <Visor>
              <ul className="flex flex-col divide-y divide-tono/10 border-y border-tono/10">
                {peligros.map((p) => {
                  const mio = p.usuario_id === usuario.id;
                  const voto = miVoto.get(p.id);
                  return (
                    <li key={p.id} id={`peligro-${p.id}`} className="flex scroll-mt-24 flex-col gap-2 py-4">
                      <div className="flex gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">{NOMBRE_DE_PELIGRO[p.tipo]}</p>
                          {p.nota ? <p className="texto-libre">{p.nota}</p> : null}
                          <p className="mt-1 text-sm text-muted-foreground">
                            {p.usuario_id === usuario.id ? "Lo pusiste tú" : `Lo puso ${nombre(p)}`} · {haceCuanto(p.creado_en).toLowerCase()} · {quedaPara(p.caduca_en).toLowerCase()}
                            {p.sigue_en ? ` · confirmado ${haceCuanto(p.sigue_en).toLowerCase()}` : ""}
                            {p.no_esta ? ` · ${p.no_esta === 1 ? "una persona dice" : `${p.no_esta} dicen`} que ya no está` : ""}
                          </p>
                        </div>
                        {p.foto ? (
                          <a data-foto href={urlDeFoto(p.foto)!} className="shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={urlDeFoto(p.foto, "pequena")!} alt={`Foto del aviso: ${NOMBRE_DE_PELIGRO[p.tipo]}`} className="size-16 rounded-lg object-cover" />
                          </a>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Formulario accion={votarPeligro.bind(null, slug, p.id, true)} boton={voto === true ? "Sigue ahí ✓" : "Sigue ahí"} variante="outline" icono={<Eye />} />
                        {mio ? (
                          <Formulario accion={quitarPeligro.bind(null, slug, p.id, null)} boton="Ya no está: quitarlo" variante="ghost" confirmar="¿Quitar tu aviso del mapa?" />
                        ) : (
                          <Formulario accion={votarPeligro.bind(null, slug, p.id, false)} boton={voto === false ? "Ya no está ✓" : "Ya no está"} variante="ghost" />
                        )}
                        {retira && !mio ? (
                          <Formulario accion={quitarPeligro.bind(null, slug, p.id, null)} boton="Retirar" variante="ghost" confirmar="¿Retirar este aviso del mapa?" />
                        ) : null}
                        {!mio ? <Denunciar slug={slug} tipo="peligro" referencia={p.id} denunciado={p.usuario_id} que="este aviso" className="ml-auto" /> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Visor>
          ) : (
            <Vacio>No hay ningún peligro avisado ahora mismo. Si ves algo rodando, márcalo en el mapa.</Vacio>
          )}
        </section>
      </div>
    </>
  );
}
