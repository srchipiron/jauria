"use client";

import { useState } from "react";
import { Lock, MessagesSquare } from "lucide-react";
import { Chat, type Mensaje } from "@/components/chat";
import { palabras, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Canal = "general" | "junta";

/**
 * El chat del club con sus canales (General y, para la junta, Junta). Llegan los dos de una vez y se cambia de uno a
 * otro aquí mismo, al momento, sin recargar la página.
 */
export function ChatConCanales({
  slug,
  inicial,
  general,
  junta,
  yo,
  modero,
  ocultos = [],
  tipo,
  clubId,
  miNombre,
  deJauria,
}: {
  slug: string;
  /** Club o grupo de amigos: cambia cómo se llaman el canal de junta y la gente. */
  tipo?: TipoClub;
  inicial: Canal;
  general: Mensaje[];
  /** Solo para quien gestiona socios; si no, no hay canal de junta. */
  junta: Mensaje[] | null;
  yo: string;
  modero: boolean;
  /** Gente que he bloqueado. */
  ocultos?: string[];
  /** Para «Fulano está escribiendo…». */
  clubId?: string;
  miNombre?: string;
  /** Quien escribe desde el equipo de Jauría sin ser del club. */
  deJauria?: { id: string; nombre: string; foto_ruta: string | null }[];
}) {
  const [canal, setCanal] = useState<Canal>(junta ? inicial : "general");
  const canales = [
    { clave: "general" as const, texto: "General", Icono: MessagesSquare },
    ...(junta ? [{ clave: "junta" as const, texto: tipo === "grupo" ? "Organizan" : "Junta", Icono: Lock }] : []),
  ];
  const pal = palabras(tipo);

  return (
    <>
      <div data-sin-pie>
        <h1 className="titular text-3xl">Chat</h1>
        <p className="mt-1 text-muted-foreground">{canal === "junta"
            ? tipo === "grupo"
              ? "Solo lo ven quienes llevan el grupo."
              : "Solo lo ve la junta, con la presidencia."
            : `Lo ven todos los ${pal.socios} del ${pal.club}.`}</p>
      </div>

      {canales.length > 1 ? (
        <div role="tablist" aria-label="Canales del chat" className="-mt-3 grid grid-cols-2 gap-2">
          {canales.map(({ clave, texto, Icono }) => (
            <button
              key={clave}
              type="button"
              role="tab"
              aria-selected={canal === clave}
              onClick={() => {
                setCanal(clave);
                // La dirección lo recuerda (para volver o compartirla), sin recargar.
                window.history.replaceState(null, "", clave === "junta" ? `/c/${slug}/chat?canal=junta` : `/c/${slug}/chat`);
              }}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-full border text-base font-bold",
                canal === clave ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icono className="size-4" />
              {texto}
            </button>
          ))}
        </div>
      ) : null}

      {/* `key`: al cambiar de canal, la conversación empieza de cero (y pide lo nuevo de ese canal). */}
      <Chat
        key={canal}
        slug={slug}
        canal={canal}
        iniciales={canal === "junta" ? (junta ?? []) : general}
        yo={yo}
        modero={modero}
        ocultos={ocultos}
        tipo={tipo}
        clubId={clubId}
        miNombre={miNombre}
        deJauria={deJauria}
      />
    </>
  );
}
