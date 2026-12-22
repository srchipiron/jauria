import { NextResponse } from "next/server";
import { APK_CON_UBICACION } from "@/lib/apk";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

// La app de Android manda aquí tu posición con el móvil bloqueado (UbicacionService, movil/android), sin sesión: lleva
// el pase que le dio la web para esa salida (migración 123). Contesta {"sigue": true} o {"sigue": false}; con false, la
// app para el servicio y quita su aviso. Cualquier otra cosa (sin cobertura, «Al ralentí», un fallo) la app la reintenta.
// Con {"parar": true} es el botón «Parar» de la notificación. Con {"ver": true}, antes de empezar, la app pregunta para
// qué salida, de qué club y a nombre de quién es el pase, y lo enseña para que digas que sí (migración 126).
const PASE = /^[0-9a-f]{64}$/;
const SIN_CACHE = { "Cache-Control": "no-store" };

export async function POST(peticion: Request) {
  let datos: { pase?: unknown; lat?: unknown; lon?: unknown; parar?: unknown; ver?: unknown; app?: unknown };
  try {
    datos = await peticion.json();
  } catch {
    return NextResponse.json({ error: "Petición mal hecha." }, { status: 400 });
  }
  const pase = typeof datos.pase === "string" ? datos.pase : "";
  if (!PASE.test(pase)) return NextResponse.json({ sigue: false, valido: false }, { headers: SIN_CACHE });
  const servicio = crearClienteDeServicio();
  if (!servicio) return NextResponse.json({ error: "Sin configurar." }, { status: 503 });

  if (datos.ver === true) {
    const { data, error } = await servicio.rpc("datos_de_pase", { p_pase: pase });
    if (error) return NextResponse.json({ error: "No se ha podido mirar." }, { status: 502 });
    const info = data as { salida?: string; club?: string; quien?: string } | null;
    return NextResponse.json(
      info ? { valido: true, salida: info.salida, club: info.club, quien: info.quien } : { valido: false },
      { headers: SIN_CACHE },
    );
  }
  if (datos.parar === true) {
    const { error } = await servicio.rpc("parar_pase", { p_pase: pase });
    // La app ya se ha parado; con este error lo vuelve a pedir unas cuantas veces.
    if (error) return NextResponse.json({ error: "No se ha podido parar." }, { status: 502, headers: SIN_CACHE });
    return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  }
  // Las apps de antes de la 0.74.2 no preguntaban antes de empezar: a esas se les dice que paren.
  if (typeof datos.app !== "number" || datos.app < APK_CON_UBICACION) {
    return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  }
  const lat = Number(datos.lat);
  const lon = Number(datos.lon);
  if (typeof datos.lat !== "number" || typeof datos.lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "Sin posición." }, { status: 400 });
  }
  const { data, error } = await servicio.rpc("ubicacion_con_pase", { p_pase: pase, p_lat: lat, p_lon: lon });
  if (error) return NextResponse.json({ error: "No se ha podido guardar." }, { status: 502 });
  return NextResponse.json({ sigue: data === "sigue" }, { headers: SIN_CACHE });
}
