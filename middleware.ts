import type { NextRequest } from "next/server";
import { actualizarSesion } from "@/lib/supabase/middleware";

export async function middleware(peticion: NextRequest) {
  return actualizarSesion(peticion);
}

export const config = {
  // Fuera: estáticos, iconos y el manifest.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|iconos/|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
};
