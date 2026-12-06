import { clavesDeAvisos } from "@/lib/avisos-push";

// La clave pública del servicio de avisos, para que el móvil se suscriba (no es secreta).
export const dynamic = "force-dynamic";

export async function GET() {
  const claves = await clavesDeAvisos();
  if (!claves) return Response.json({ clave: null }, { status: 503 });
  return Response.json({ clave: claves.publica }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
