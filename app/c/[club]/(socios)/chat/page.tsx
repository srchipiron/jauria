import type { Metadata } from "next";
import { type Mensaje } from "@/components/chat";
import { ChatConCanales } from "@/components/chat-con-canales";
import { Vacio } from "@/components/tarjetas";
import { CUBO } from "@/lib/fotos";
import { exigirSocio, misBloqueados } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chat" };

// Chat del club: el general, para los socios, y el de la junta, solo para quien gestiona socios. Se cargan los dos a
// la vez y se cambia de uno a otro sin recargar (`ChatConCanales`).
export default async function PantallaDeChat({
  params,
  searchParams,
}: {
  params: Promise<{ club: string }>;
  searchParams: Promise<{ canal?: string }>;
}) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const esDeJunta = puede("socios.gestionar");
  const canal = (await searchParams).canal === "junta" && esDeJunta ? "junta" : "general";

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Chat</h1>
        <Vacio>El chat del club es solo para los socios.</Vacio>
      </>
    );
  }

  const supabase = await crearCliente();
  const mensajesDe = (c: "general" | "junta") =>
    supabase
      .from("chat_mensajes")
      .select("id, texto, creado_en, autor_id, perfiles(nombre, mote, foto_ruta)")
      .eq("club_id", club.id)
      .eq("canal", c)
      .order("creado_en", { ascending: false })
      .limit(60);
  const [{ data: general }, { data: junta }, , ocultos] = await Promise.all([
    mensajesDe("general"),
    esDeJunta ? mensajesDe("junta") : Promise.resolve({ data: null }),
    // Abrir el chat lo da por visto (deja de avisar).
    supabase.rpc("marcar_visto", { p_canal: canal, p_ref: club.id }),
    misBloqueados(),
  ]);

  return (
    <ChatConCanales
      slug={slug}
      inicial={canal}
      ocultos={ocultos}
      general={((general ?? []) as unknown as Mensaje[]).reverse()}
      junta={esDeJunta ? ((junta ?? []) as unknown as Mensaje[]).reverse() : null}
      yo={usuario.id}
      modero={esDeJunta}
      baseDeFotos={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${CUBO}`}
    />
  );
}
