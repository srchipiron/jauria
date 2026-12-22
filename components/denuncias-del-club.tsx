import Link from "next/link";
import { Flag } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { atenderDenuncia, borrarFotoDenunciada, borrarMensajeDenunciado } from "@/lib/acciones";
import { quitarPeligro } from "@/lib/acciones-peligros";
import { NOMBRE_DE_PELIGRO, type TipoDePeligro } from "@/lib/peligros";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible } from "@/lib/tipos";

type Denuncia = {
  id: string;
  tipo: "mensaje" | "foto" | "perfil" | "salida" | "noticia" | "encuesta" | "peligro";
  ref: string;
  motivo: string | null;
  creada_en: string;
  denunciado: string | null;
  quien: { nombre: string; mote: string | null } | null;
  contra: { nombre: string; mote: string | null } | null;
  club: { nombre: string; slug: string } | null;
};

const QUE: Record<Denuncia["tipo"], string> = {
  mensaje: "Un mensaje",
  foto: "Una foto de una salida",
  perfil: "Un perfil",
  salida: "Una salida",
  noticia: "Una noticia",
  encuesta: "Una encuesta",
  peligro: "Un aviso de peligro",
};

/**
 * Las denuncias abiertas del club, para la junta: qué se ha denunciado (con el mensaje o la foto a la vista), quién lo
 * puso y por qué, y lo que se puede hacer: borrarlo (y darla por resuelta), resolverla o descartarla.
 */
export function DenunciasDelClub({ slug, clubId }: { slug: string; clubId: string }) {
  return <ListaDeDenuncias club={{ slug, id: clubId }} />;
}

/**
 * Las mismas, de todos los clubes a la vez, para la administración de Jauría: cada una dice de qué club es y quien
 * está denunciado lleva a su ficha (suspender, retirar fotos, borrar lo que ha escrito).
 */
export function DenunciasDeTodos() {
  return <ListaDeDenuncias club={null} />;
}

async function ListaDeDenuncias({ club }: { club: { slug: string; id: string } | null }) {
  const supabase = await crearCliente();
  let consulta = supabase
    .from("denuncias")
    .select(
      "id, tipo, ref, motivo, creada_en, denunciado, quien:perfiles!denuncias_denunciante_fkey(nombre, mote), contra:perfiles!denuncias_denunciado_fkey(nombre, mote), club:clubes(nombre, slug)",
    )
    .eq("estado", "abierta")
    .order("creada_en", { ascending: false })
    .limit(club ? 50 : 200);
  if (club) consulta = consulta.eq("club_id", club.id);
  const { data } = await consulta;
  const denuncias = ((data ?? []) as unknown as Denuncia[]).filter((d) => club || d.club);
  const slugDe = (d: Denuncia) => club?.slug ?? d.club!.slug;

  // Lo denunciado, para verlo aquí mismo: el texto de los mensajes y las fotos.
  const idsMensajes = denuncias.filter((d) => d.tipo === "mensaje").map((d) => d.ref);
  const idsFotos = denuncias.filter((d) => d.tipo === "foto").map((d) => d.ref);
  const idsPeligros = denuncias.filter((d) => d.tipo === "peligro").map((d) => d.ref);
  const [{ data: mensajes }, { data: fotos }, { data: peligros }] = await Promise.all([
    idsMensajes.length ? supabase.from("chat_mensajes").select("id, texto, canal, salida_id, noticia_id").in("id", idsMensajes) : Promise.resolve({ data: [] }),
    idsFotos.length ? supabase.from("salida_fotos").select("id, ruta, salida_id").in("id", idsFotos) : Promise.resolve({ data: [] }),
    idsPeligros.length ? supabase.from("peligros").select("id, tipo, nota, foto").in("id", idsPeligros) : Promise.resolve({ data: [] }),
  ]);
  const mensajeDe = new Map((mensajes ?? []).map((m) => [m.id as string, m as { texto: string; canal: string; salida_id: string | null; noticia_id: string | null }]));
  const fotoDe = new Map((fotos ?? []).map((f) => [f.id as string, f as { ruta: string; salida_id: string }]));
  const peligroDe = new Map((peligros ?? []).map((p) => [p.id as string, p as { tipo: TipoDePeligro; nota: string | null; foto: string | null }]));

  const enlace = (d: Denuncia) => {
    const base = `/c/${slugDe(d)}`;
    if (d.tipo === "perfil") return club ? `${base}/socios/${d.ref}` : `/admin/usuarios/${d.ref}`;
    if (d.tipo === "salida") return `${base}/salidas/${d.ref}`;
    if (d.tipo === "noticia") return `${base}/noticias/${d.ref}`;
    if (d.tipo === "encuesta") return `${base}/encuestas`;
    if (d.tipo === "peligro") return peligroDe.get(d.ref) ? `${base}/peligros#peligro-${d.ref}` : null;
    if (d.tipo === "foto") return fotoDe.get(d.ref) ? `${base}/salidas/${fotoDe.get(d.ref)!.salida_id}` : null;
    const m = mensajeDe.get(d.ref);
    if (!m) return null;
    if (m.canal === "salida") return `${base}/salidas/${m.salida_id}#dudas`;
    if (m.canal === "noticia") return `${base}/noticias/${m.noticia_id}#comentarios`;
    return m.canal === "junta" ? `${base}/chat?canal=junta` : `${base}/chat`;
  };

  return (
    <section>
      <TituloSeccion id="denuncias">{club ? "Reportes" : "Reportes de los clubes"} ({denuncias.length})</TituloSeccion>
      {denuncias.length ? (
        <ul className="flex flex-col gap-3">
          {denuncias.map((d) => {
            const mensaje = d.tipo === "mensaje" ? mensajeDe.get(d.ref) : undefined;
            const foto = d.tipo === "foto" ? fotoDe.get(d.ref) : undefined;
            const peligro = d.tipo === "peligro" ? peligroDe.get(d.ref) : undefined;
            const ir = enlace(d);
            const slug = slugDe(d);
            return (
              <li key={d.id} className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
                <p className="flex items-center gap-2 font-bold">
                  <Flag className="size-4 shrink-0 text-destructive" />
                  {QUE[d.tipo]}
                  {d.contra ? <span className="font-normal text-muted-foreground">de {nombreVisible(d.contra)}</span> : null}
                </p>
                {club ? null : <p className="-mt-1 text-sm font-semibold text-muted-foreground">En {d.club!.nombre}</p>}
                {mensaje ? <p className="rounded-lg bg-card p-3 whitespace-pre-line">«{mensaje.texto}»</p> : null}
                {foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlDeFoto(foto.ruta, "pequena")!} alt="Foto reportada" loading="lazy" className="max-h-48 w-auto self-start rounded-lg border object-cover" />
                ) : null}
                {peligro ? (
                  <div className="flex gap-3 rounded-lg bg-card p-3">
                    <p className="min-w-0 flex-1">
                      <span className="font-semibold">{NOMBRE_DE_PELIGRO[peligro.tipo]}</span>
                      {peligro.nota ? `: «${peligro.nota}»` : null}
                    </p>
                    {peligro.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={urlDeFoto(peligro.foto, "pequena")!} alt="Foto del aviso reportado" className="size-16 shrink-0 rounded-lg object-cover" />
                    ) : null}
                  </div>
                ) : null}
                {(d.tipo === "mensaje" && !mensaje) || (d.tipo === "foto" && !foto) || (d.tipo === "peligro" && !peligro) ? <p className="text-sm text-muted-foreground">Ya se ha borrado.</p> : null}
                <p className="text-sm text-muted-foreground">
                  Lo reportó {d.quien ? nombreVisible(d.quien) : "alguien"} el {fechaCorta(d.creada_en)} a las {hora(d.creada_en)}
                  {d.motivo ? `: «${d.motivo}»` : "."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ir ? (
                    <Link href={ir} className="inline-flex h-11 items-center rounded-lg border px-4 font-semibold hover:bg-muted">
                      Ver dónde está
                    </Link>
                  ) : null}
                  {!club && d.denunciado && d.tipo !== "perfil" ? (
                    <Link href={`/admin/usuarios/${d.denunciado}`} className="inline-flex h-11 items-center rounded-lg border px-4 font-semibold hover:bg-muted">
                      Su ficha
                    </Link>
                  ) : null}
                  {mensaje ? <Formulario accion={borrarMensajeDenunciado.bind(null, slug, d.ref, d.id)} boton="Borrar el mensaje" variante="outline" /> : null}
                  {peligro ? <Formulario accion={quitarPeligro.bind(null, slug, d.ref, d.id)} boton="Quitar el aviso" variante="outline" /> : null}
                  {foto ? <Formulario accion={borrarFotoDenunciada.bind(null, slug, d.ref, d.id)} boton="Borrar la foto" variante="outline" /> : null}
                  <Formulario accion={atenderDenuncia.bind(null, slug, d.id, "resuelta")} boton="Ya está resuelta" variante="outline" />
                  <Formulario accion={atenderDenuncia.bind(null, slug, d.id, "descartada")} boton="Descartar" variante="ghost" />
                </div>
                {d.tipo === "perfil" ? (
                  <p className="text-sm text-muted-foreground">
                    {club ? "En su ficha puedes retirar su foto o sus textos, o darle de baja." : "En su ficha puedes retirar su foto o sus textos, suspender la cuenta o sacarla del club."}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <Vacio>{club ? "No hay reportes. Cuando alguien reporte un mensaje, una foto o un perfil, saldrá aquí." : "Ningún club tiene reportes sin atender."}</Vacio>
      )}
    </section>
  );
}
