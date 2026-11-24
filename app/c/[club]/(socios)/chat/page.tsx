import type { Metadata } from "next";
import Link from "next/link";
import { Lock, MessagesSquare } from "lucide-react";
import { Chat, type Mensaje } from "@/components/chat";
import { Vacio } from "@/components/tarjetas";
import { CUBO } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Chat" };

// Chat del club: el general, para los socios, y el de la junta, solo para quien gestiona socios.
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
  const [{ data }] = await Promise.all([
    supabase
      .from("chat_mensajes")
      .select("id, texto, creado_en, autor_id, perfiles(nombre, mote, foto_ruta)")
      .eq("club_id", club.id)
      .eq("canal", canal)
      .order("creado_en", { ascending: false })
      .limit(60),
    // Abrir el chat lo da por visto (deja de avisar).
    supabase.rpc("marcar_visto", { p_canal: canal, p_ref: club.id }),
  ]);
  const iniciales = ((data ?? []) as unknown as Mensaje[]).reverse();

  const canales = [
    { href: `/c/${slug}/chat`, texto: "General", Icono: MessagesSquare, activo: canal === "general" },
    ...(esDeJunta ? [{ href: `/c/${slug}/chat?canal=junta`, texto: "Junta", Icono: Lock, activo: canal === "junta" }] : []),
  ];

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Chat</h1>
        <p className="mt-1 text-muted-foreground">
          {canal === "junta" ? "Solo lo ven el presidente y la junta." : "Lo ven todos los socios del club."}
        </p>
      </div>

      {canales.length > 1 ? (
        <ul className="-mt-3 grid grid-cols-2 gap-2">
          {canales.map(({ href, texto, Icono, activo }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-full border text-sm font-bold",
                  activo ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <Icono className="size-4" />
                {texto}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {/* `key`: al cambiar de canal, la conversación empieza de cero. */}
      <Chat
        key={canal}
        slug={slug}
        canal={canal}
        iniciales={iniciales}
        yo={usuario.id}
        modero={esDeJunta}
        baseDeFotos={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${CUBO}`}
      />
    </>
  );
}
