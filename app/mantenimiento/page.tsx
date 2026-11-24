import type { Metadata } from "next";
import { Simbolo } from "@/components/marca";
import { VueltaAutomatica } from "@/app/mantenimiento/vuelta";
import { hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estamos en boxes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// «Estamos en boxes»: lo que ve todo el mundo mientras la app se actualiza (modo actualización, que enciende la
// administración en /admin). Se comprueba sola cada poco y, cuando la app vuelve, recarga.
export default async function EnBoxes() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mensaje, vuelve_hacia").maybeSingle();
  const vuelve = data?.vuelve_hacia && new Date(data.vuelve_hacia as string).getTime() > Date.now() ? hora(data.vuelve_hacia as string) : null;

  return (
    <main className="fondo-club asfalto relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      {/* La rueda en el caballete, girando, con la llave al lado. */}
      <div aria-hidden="true" className="relative mb-8 size-56">
        <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl" />
        <svg viewBox="0 0 200 200" className="relative size-full">
          <g className="boxes-rueda" style={{ transformOrigin: "100px 92px" }}>
            <circle cx="100" cy="92" r="74" fill="#1a1613" stroke="#2a2421" strokeWidth="14" />
            <circle cx="100" cy="92" r="74" fill="none" stroke="var(--primary)" strokeWidth="3" strokeDasharray="10 14" />
            <circle cx="100" cy="92" r="52" fill="none" stroke="#3a322d" strokeWidth="3" />
            {Array.from({ length: 6 }, (_, i) => (
              <line key={i} x1="100" y1="92" x2={100 + 50 * Math.cos((i * Math.PI) / 3)} y2={92 + 50 * Math.sin((i * Math.PI) / 3)} stroke="#cdc6bf" strokeWidth="6" strokeLinecap="round" />
            ))}
            <circle cx="100" cy="92" r="14" fill="var(--primary)" />
            <circle cx="100" cy="92" r="5" fill="#0b0908" />
          </g>
          {/* Caballete */}
          <path d="M62 190 L90 150 M138 190 L110 150 M50 190 H150" stroke="#cdc6bf" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
        <svg viewBox="0 0 64 64" className="boxes-llave absolute -top-2 -right-4 size-16 text-primary">
          <path
            fill="currentColor"
            d="M45 4a14 14 0 0 0-13.4 18L5.9 47.7a5 5 0 0 0 7 7.1L38.6 29A14 14 0 0 0 58 15.4l-7.6 7.6-7.1-1.6-1.6-7.1L49.3 6.7A14 14 0 0 0 45 4Z"
          />
        </svg>
      </div>

      <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1 font-bold text-primary">
        <span className="size-2 animate-pulse rounded-full bg-primary" />
        Actualizando
      </p>
      <h1 className="titular text-6xl">
        Estamos
        <br />
        <span className="tinta">en boxes</span>
      </h1>
      <p className="mt-5 max-w-md text-xl leading-relaxed text-foreground/90">
        {(data?.mensaje as string | null) ?? "Le estamos poniendo a punto el motor a Jauría. Cambio de aceite, cadena tensada y en un rato volvemos a rodar."}
      </p>
      {vuelve ? (
        <p className="canto mt-6 rounded-2xl px-6 py-3 text-lg">
          Volvemos hacia las <strong className="text-2xl text-primary">{vuelve}</strong>
        </p>
      ) : null}

      {/* La carretera que avanza mientras tanto. */}
      <div aria-hidden="true" className="mt-10 h-2 w-full max-w-sm overflow-hidden rounded-full bg-muted">
        <div className="boxes-carretera h-full w-[200%] bg-[repeating-linear-gradient(90deg,var(--primary)_0_28px,transparent_28px_48px)]" />
      </div>

      <VueltaAutomatica />

      <p className="mt-12 inline-flex items-center gap-2 text-muted-foreground">
        <Simbolo className="size-5" />
        Jauría · la app para rodar en grupo
      </p>
    </main>
  );
}
