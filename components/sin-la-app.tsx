"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dondeEstoy } from "@/lib/apk";

type Props = {
  /** Dónde sale: junto a «Compartir mi ubicación» o en los avisos. Cambia lo que se dice en el iPhone. */
  para: "ubicacion" | "avisos";
  /** El club, para que /instalar vuelva a él y salga con su color. */
  slug?: string;
};

/**
 * Lo que se pierde sin la app de Android (pedido por el dueño el 8/12/2026: «pon que si no instalas el apk no va a poder
 * funcionar bien… da confianza»). En un Android sin ella (navegador o web instalada): una línea y «Instalar la app de
 * Android», con «Por qué es segura». En el iPhone no hay APK: lo que vale allí. Dentro de la app o en un ordenador, nada.
 */
export function SinLaApp({ para, slug }: Props) {
  const [donde, setDonde] = useState<ReturnType<typeof dondeEstoy> | null>(null);
  const [instalada, setInstalada] = useState(false);

  useEffect(() => {
    setDonde(dondeEstoy());
    try {
      setInstalada(window.matchMedia("(display-mode: standalone)").matches);
    } catch {
      // Sin matchMedia: como si no estuviera instalada.
    }
  }, []);

  const instalar = `/instalar${slug ? `?club=${encodeURIComponent(slug)}` : ""}`;

  if (donde === "android") {
    return (
      <div className="flex flex-col gap-2 border-t border-tono/10 pt-3">
        <p className="text-sm">
          Sin la app de Android, con el móvil bloqueado no se comparte tu ubicación, y los avisos pueden llegar tarde o no llegar (el ahorro de batería los
          calla).
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button asChild variant="outline" className="h-11">
            <Link href={`${instalar}#apk`}>
              <Download />
              Instalar la app de Android
            </Link>
          </Button>
          <Link href={`${instalar}#segura`} className="text-sm font-semibold text-primary underline">
            Por qué es segura
          </Link>
        </div>
      </div>
    );
  }

  if (donde === "iphone" && para === "ubicacion") {
    return (
      <p className="border-t border-tono/10 pt-3 text-sm text-muted-foreground">
        En el iPhone, con el móvil bloqueado no se comparte tu ubicación: el iPhone no se lo deja a ninguna web. «Pantalla negra para el bolsillo», en «Modo
        en ruta», la sigue mandando gastando poca batería.
      </p>
    );
  }

  if (donde === "iphone" && para === "avisos" && !instalada) {
    return (
      <p className="border-t border-tono/10 pt-3 text-sm">
        En el iPhone, los avisos solo llegan con Jauría instalada desde Safari («Añadir a pantalla de inicio»).{" "}
        <Link href={instalar} className="font-semibold text-primary underline">
          Cómo instalarla
        </Link>
      </p>
    );
  }

  return null;
}
