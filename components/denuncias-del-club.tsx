import Link from "next/link";
import { Flag } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { atenderDenuncia, borrarFotoDenunciada, borrarMensajeDenunciado } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible } from "@/lib/tipos";

type Denuncia = {
  id: string;
  tipo: "mensaje" | "foto" | "perfil" | "salida" | "noticia" | "encuesta";
  ref: string;
  motivo: string | null;
  creada_en: string;
  denunciado: string | null;
  quien: { nombre: string; mote: string | null } | null;
  contra: { nombre: string; mote: string | null } | null;
};

const QUE: Record<Denuncia["tipo"], string> = {
  mensaje: "Un mensaje",
  foto: "Una foto de una salida",
  perfil: "Un perfil",
  salida: "Una salida",
  noticia: "Una noticia",
  encuesta: "Una encuesta",
};

/**
 * Las denuncias abiertas del club, para la junta: qué se ha denunciado (con el mensaje o la foto a la vista), quién lo
 * puso y por qué, y lo que se puede hacer: borrarlo (y darla por resuelta), resolverla o descartarla.
 */
export async function DenunciasDelClub({ slug, clubId }: { slug: string; clubId: string }) {
  const supabase = await crearCliente();
  const { data } = await supabase
    .from("denuncias")
    .select("id, tipo, ref, motivo, creada_en, denunciado, quien:perfiles!denuncias_denunciante_fkey(nombre, mote), contra:perfiles!denuncias_denunciado_fkey(nombre, mote)")
    .eq("club_id", clubId)
    .eq("estado", "abierta")
    .order("creada_en", { ascending: false })
    .limit(50);
  const denuncias = (data ?? []) as unknown as Denuncia[];

  // Lo denunciado, para verlo aquí mismo: el texto de los mensajes y las fotos.
  const idsMensajes = denuncias.filter((d) => d.tipo === "mensaje").map((d) => d.ref);
  const idsFotos = denuncias.filter((d) => d.tipo === "foto").map((d) => d.ref);
  const [{ data: mensajes }, { data: fotos }] = await Promise.all([
    idsMensajes.length ? supabase.from("chat_mensajes").select("id, texto, canal, salida_id, noticia_id").in("id", idsMensajes) : Promise.resolve({ data: [] }),
    idsFotos.length ? supabase.from("salida_fotos").select("id, ruta, salida_id").in("id", idsFotos) : Promise.resolve({ data: [] }),
  ]);
  const mensajeDe = new Map((mensajes ?? []).map((m) => [m.id as string, m as { texto: string; canal: string; salida_id: string | null; noticia_id: string | null }]));
  const fotoDe = new Map((fotos ?? []).map((f) => [f.id as string, f as { ruta: string; salida_id: string }]));

  const enlace = (d: Denuncia) => {
    const base = `/c/${slug}`;
    if (d.tipo === "perfil") return `${base}/socios/${d.ref}`;
    if (d.tipo === "salida") return `${base}/salidas/${d.ref}`;
    if (d.tipo === "noticia") return `${base}/noticias/${d.ref}`;
    if (d.tipo === "encuesta") return `${base}/encuestas`;
    if (d.tipo === "foto") return fotoDe.get(d.ref) ? `${base}/salidas/${fotoDe.get(d.ref)!.salida_id}` : null;
    const m = mensajeDe.get(d.ref);
    if (!m) return null;
    if (m.canal === "salida") return `${base}/salidas/${m.salida_id}#dudas`;
    if (m.canal === "noticia") return `${base}/noticias/${m.noticia_id}#comentarios`;
    return m.canal === "junta" ? `${base}/chat?canal=junta` : `${base}/chat`;
  };

  return (
    <section>
      <TituloSeccion id="denuncias">Denuncias ({denuncias.length})</TituloSeccion>
      {denuncias.length ? (
        <ul className="flex flex-col gap-3">
          {denuncias.map((d) => {
            const mensaje = d.tipo === "mensaje" ? mensajeDe.get(d.ref) : undefined;
            const foto = d.tipo === "foto" ? fotoDe.get(d.ref) : undefined;
            const ir = enlace(d);
            return (
              <li key={d.id} className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
                <p className="flex items-center gap-2 font-bold">
                  <Flag className="size-4 shrink-0 text-destructive" />
                  {QUE[d.tipo]}
                  {d.contra ? <span className="font-normal text-muted-foreground">de {nombreVisible(d.contra)}</span> : null}
                </p>
                {mensaje ? <p className="rounded-lg bg-card p-3 whitespace-pre-line">«{mensaje.texto}»</p> : null}
                {foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlDeFoto(foto.ruta)!} alt="Foto denunciada" className="max-h-48 w-auto self-start rounded-lg border object-cover" />
                ) : null}
                {(d.tipo === "mensaje" && !mensaje) || (d.tipo === "foto" && !foto) ? <p className="text-sm text-muted-foreground">Ya se ha borrado.</p> : null}
                <p className="text-sm text-muted-foreground">
                  Lo denunció {d.quien ? nombreVisible(d.quien) : "alguien"} el {fechaCorta(d.creada_en)} a las {hora(d.creada_en)}
                  {d.motivo ? `: «${d.motivo}»` : "."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ir ? (
                    <Link href={ir} className="inline-flex h-11 items-center rounded-lg border px-4 font-semibold hover:bg-muted">
                      Ver dónde está
                    </Link>
                  ) : null}
                  {mensaje ? <Formulario accion={borrarMensajeDenunciado.bind(null, slug, d.ref, d.id)} boton="Borrar el mensaje" variante="outline" /> : null}
                  {foto ? <Formulario accion={borrarFotoDenunciada.bind(null, slug, d.ref, d.id)} boton="Borrar la foto" variante="outline" /> : null}
                  <Formulario accion={atenderDenuncia.bind(null, slug, d.id, "resuelta")} boton="Ya está resuelta" variante="outline" />
                  <Formulario accion={atenderDenuncia.bind(null, slug, d.id, "descartada")} boton="Descartar" variante="ghost" />
                </div>
                {d.tipo === "perfil" ? (
                  <p className="text-sm text-muted-foreground">En su ficha puedes retirar su foto o sus textos, o darle de baja.</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <Vacio>No hay denuncias. Cuando alguien denuncie un mensaje, una foto o un perfil, saldrá aquí.</Vacio>
      )}
    </section>
  );
}
