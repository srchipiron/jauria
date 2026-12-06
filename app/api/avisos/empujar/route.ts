import { empujarPendientes } from "@/lib/avisos-push";

// La llama la base de datos (pg_net) cuando hay avisos con la app cerrada por mandar (migración 115). No hace falta
// clave: solo vacía la cola, y lo que se manda y a quién lo decide la base de datos.
export const dynamic = "force-dynamic";

export async function POST() {
  const mandados = await empujarPendientes();
  return Response.json({ mandados }, { headers: { "Cache-Control": "no-store" } });
}
