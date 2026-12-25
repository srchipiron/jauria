import { clubPorSlug, misAvisos, usuarioActual } from "@/lib/sesion";
import { enlaceDeAviso, textoDeAviso, tituloDeAviso } from "@/lib/avisos";
import { ES_UUID } from "@/lib/tipos";

// De aquí pide cada pantalla del socio, cada poco, lo que hay sin ver (para la campana y los números del menú).
// La pantalla manda el id del club (`?club=`) para ahorrarse buscarlo por su dirección en cada vuelta; qué avisos
// salen lo decide la base de datos (solo los de los clubes de uno).
// Con `?para=movil` lo pide el móvil al recibir un aviso con la app cerrada (public/sw.js, v0.65.0): devuelve ya
// escrito lo que sale en la pantalla, o nada si no hay nada sin ver.
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const pedido = new URL(peticion.url).searchParams;
  const deClub = pedido.get("club") ?? "";
  const paraMovil = pedido.get("para") === "movil";
  const [club, usuario] = await Promise.all([
    ES_UUID.test(deClub) && !paraMovil ? { id: deClub, nombre: "", tipo: null } : clubPorSlug(slug),
    usuarioActual(),
  ]);
  const sinCache = { headers: { "Cache-Control": "private, no-store" } };
  if (!club || !usuario) return Response.json(paraMovil ? { movil: null } : { avisos: [], icono: false, pantalla: false }, sinCache);
  const { avisos, preferencias, error } = await misAvisos(club.id);
  // La campana no hace caso de un 503 y se queda como estaba (con una lista vacía se pondría a cero).
  if (error) return Response.json({ error: true }, { status: 503, ...sinCache });
  if (paraMovil) {
    if (!preferencias.en_pantalla || !avisos.length) return Response.json({ movil: null }, sinCache);
    // Abrir la ruta va lo primero aunque haya llegado algo después: tiene hora, y lo demás espera.
    const corre = (a: (typeof avisos)[number]) => a.tipo === "abrir" || a.tipo === "llegar";
    const ordenados = [...avisos].sort((a, b) => Number(corre(b)) - Number(corre(a)) || b.ultimo.localeCompare(a.ultimo));
    const ultimo = ordenados[0]!;
    const resto = ordenados.length - 1;
    return Response.json(
      {
        movil: {
          titulo: club.nombre || "Jauría",
          cuerpo: `${tituloDeAviso(ultimo, club.tipo)}: ${textoDeAviso(ultimo)}${resto ? ` (y ${resto === 1 ? "1 cosa más" : `${resto} cosas más`})` : ""}`,
          url: resto ? `/c/${slug}/avisos` : enlaceDeAviso(slug, ultimo),
          // Suena otra vez aunque el primer aviso siga en la pantalla.
          insiste: corre(ultimo),
          cuantos: avisos.reduce((suma, a) => suma + a.cuantos, 0),
        },
      },
      sinCache,
    );
  }
  return Response.json({ avisos, icono: preferencias.en_el_icono, pantalla: preferencias.en_pantalla }, sinCache);
}
