"use client";

import { useEffect } from "react";
import { COOKIE_CLUB } from "@/lib/club-de-arranque";

/**
 * Apunta en este móvil el club en el que estás, para que la app se abra derecha en él sin preguntar antes cuál es
 * (lo lee `lib/supabase/middleware.ts` al abrir «/»). Sin `slug`, lo olvida: al irse del club o si ya no existe.
 */
export function ClubDeArranque({ slug }: { slug?: string }) {
  useEffect(() => {
    const seguro = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = slug ? `${COOKIE_CLUB}=${slug}; path=/; max-age=31536000; samesite=lax${seguro}` : `${COOKIE_CLUB}=; path=/; max-age=0; samesite=lax${seguro}`;
  }, [slug]);
  return null;
}
