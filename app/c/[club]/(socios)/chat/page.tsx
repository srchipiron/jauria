import { PideSerSocio } from "@/components/pide-ser-socio";
import type { Metadata } from "next";
import { COLUMNAS_MENSAJE } from "@/lib/tipos";
import { type Mensaje } from "@/components/chat";
import { ChatConCanales } from "@/components/chat-con-canales";
import { Vacio } from "@/components/tarjetas";
import { exigirSocio, misBloqueados } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { palabras } from "@/lib/tipos";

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
  const { club, miClub, usuario, puede, nombre } = await exigirSocio(slug);
  const esDeJunta = puede("socios.gestionar");
  const canal = (await searchParams).canal === "junta" && esDeJunta ? "junta" : "general";

  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Chat</h1>
        <Vacio>El chat del {palabras(club.tipo).club} es solo para los {palabras(club.tipo).socios}.</Vacio>
        <PideSerSocio slug={slug} tipo={club.tipo} rol={miClub.rol} genero={miClub.genero} />
      </>
    );
  }

  const supabase = await crearCliente();
  const mensajesDe = (c: "general" | "junta") =>
    supabase
      .from("chat_mensajes")
      .select(COLUMNAS_MENSAJE)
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

  // Quien administra Jauría y ha escrito aquí sin ser del club: se le marca como «Equipo de Jauría».
  const autores = [...new Set([...(general ?? []), ...(junta ?? [])].map((m) => (m as unknown as Mensaje).autor_id))];
  const { data: deJauria } = autores.length
    ? await supabase.rpc("de_jauria", { p_club: club.id, p_ids: autores })
    : { data: [] };

  return (
    <ChatConCanales
      deJauria={(deJauria as { id: string; nombre: string; foto_ruta: string | null }[] | null) ?? []}
      tipo={club.tipo}
      slug={slug}
      inicial={canal}
      ocultos={ocultos}
      general={((general ?? []) as unknown as Mensaje[]).reverse()}
      junta={esDeJunta ? ((junta ?? []) as unknown as Mensaje[]).reverse() : null}
      yo={usuario.id}
      modero={esDeJunta}
      clubId={club.id}
      miNombre={nombre}
    />
  );
}
