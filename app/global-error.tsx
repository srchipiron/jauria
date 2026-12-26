"use client";

import { useFalloDePantalla } from "@/lib/fallo-de-pantalla";

// Último recurso: si falla hasta el marco de la app. Lleva su propio html y estilos mínimos (aquí no hay nada cargado).
export default function ErrorGlobal({ error }: { error: Error & { digest?: string } }) {
  const { titulo, texto, reintentar } = useFalloDePantalla(error);
  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0b0908", color: "#fbfaf9", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 28 }}>{titulo ?? "Jauría no responde ahora mismo"}</h1>
          <p style={{ opacity: 0.8 }}>{texto ?? "Estamos en ello. Prueba otra vez en un momento."}</p>
          <button type="button" onClick={reintentar} style={{ marginTop: 16, minHeight: 48, padding: "0 24px", borderRadius: 12, border: 0, background: "#f97316", color: "#0b0908", fontWeight: 700, fontSize: 16 }}>
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
