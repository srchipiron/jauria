"use client";

import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { intentar } from "@/lib/intentar";
import { buscarClubesParaInvitar, invitarClub } from "@/lib/acciones-entre-clubes";
import type { ClubParaInvitar } from "@/lib/entre-clubes";

/** Buscar un club de Jauría e invitarlo a la salida (quien organiza). */
export function InvitarClubes({ slug, salidaId }: { slug: string; salidaId: string }) {
  const [texto, setTexto] = useState("");
  const [lista, setLista] = useState<ClubParaInvitar[]>([]);
  const [aviso, setAviso] = useState<{ ok?: string; error?: string }>({});
  const [ocupado, empezar] = useTransition();
  const [busca, setBusca] = useState<"buscando" | "lista" | "fallo">("lista");

  useEffect(() => {
    const t = texto.trim();
    if (t.length < 2) {
      setLista([]);
      setBusca("lista");
      return;
    }
    // Lo que llegue de una búsqueda anterior ya no pinta nada.
    let vale = true;
    setBusca("buscando");
    const espera = setTimeout(() => {
      buscarClubesParaInvitar(salidaId, t)
        .then((r) => {
          if (!vale) return;
          setLista(r.filter((c) => !c.estado));
          setBusca("lista");
        })
        .catch(() => vale && setBusca("fallo"));
    }, 250);
    return () => {
      vale = false;
      clearTimeout(espera);
    };
  }, [texto, salidaId]);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="buscar-club" className="text-sm font-medium">
        Invitar a otro club o grupo
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="buscar-club"
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Nombre, pueblo o provincia"
          className="pl-10"
          autoComplete="off"
        />
      </div>
      {lista.length ? (
        <ul className="border-t border-tono/10">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center gap-3 border-b border-tono/10 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.nombre}</span>
                <span className="block text-sm text-muted-foreground">{[c.localidad, c.provincia].filter(Boolean).join(", ") || (c.tipo === "grupo" ? "Grupo" : "Club")}</span>
              </span>
              <Button
                type="button"
                size="sm"
                disabled={ocupado}
                onClick={() =>
                  empezar(async () => {
                    const r = await intentar(() => invitarClub(slug, salidaId, c.id));
                    setAviso(r);
                    if (r.ok) {
                      setTexto("");
                      setLista([]);
                    }
                  })
                }
              >
                Invitar
              </Button>
            </li>
          ))}
        </ul>
      ) : texto.trim().length >= 2 ? (
        <p className="text-sm text-muted-foreground">{busca === "buscando" ? "Buscando…" : busca === "fallo" ? "No se ha podido buscar. Mira si tienes cobertura." : "No sale ningún club con eso. Los clubes privados no se pueden buscar."}</p>
      ) : null}
      {aviso.ok ? <p role="status" className="font-semibold text-exito">{aviso.ok}</p> : null}
      {aviso.error ? <p role="alert" className="font-semibold text-destructive">{aviso.error}</p> : null}
    </div>
  );
}
