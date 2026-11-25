import { Check, MapPin, MessagesSquare } from "lucide-react";
import { InsigniaRango } from "@/components/insignia-rango";
import { RANGOS } from "@/lib/manada";

/**
 * Un móvil dibujado con la app dentro, para la portada en el ordenador: la próxima salida con «me apunto», el rango
 * de La Manada y un mensaje del chat. Datos inventados; es un escaparate, no una pantalla de verdad.
 */
export function MovilDeMuestra() {
  const rango = RANGOS[3]!;
  return (
    <div aria-hidden="true" className="relative mx-auto w-[19rem] select-none">
      {/* Resplandor detrás */}
      <div className="absolute -inset-10 -z-10 rounded-full bg-primary/25 blur-3xl" />

      <div className="rotate-[-4deg] rounded-[2.8rem] border border-white/15 bg-[#050403] p-2.5 shadow-[0_40px_90px_-30px_rgba(0,0,0,1)]">
        {/* Fondo propio (no «fondo-club», que pide toda la pantalla de alto y pinta su resplandor fuera de las esquinas). */}
        <div
          className="relative flex h-[36rem] flex-col gap-3 overflow-hidden rounded-[2.2rem] px-4 pt-9 pb-4"
          style={{
            background:
              "radial-gradient(26rem 14rem at 90% -8%, color-mix(in oklab, var(--primary) 28%, transparent), transparent 70%), radial-gradient(16rem 12rem at -10% 30%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 70%), var(--background)",
          }}
        >
          <span className="absolute top-2.5 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
          <p className="titular text-xl">Moteros del Sur</p>

          {/* Próxima salida */}
          <div className="canto rounded-2xl p-3">
            <p className="text-[0.65rem] font-bold tracking-widest text-primary uppercase">Próxima salida · faltan 3 días</p>
            <div className="mt-2 flex gap-3">
              <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-primary py-1 text-primary-foreground">
                <span className="text-[0.6rem] font-bold uppercase">dom</span>
                <span className="text-2xl leading-none font-black">14</span>
              </span>
              <span className="min-w-0">
                <span className="block leading-tight font-bold">Ruta por la sierra y paella</span>
                <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3" /> Gasolinera de la entrada · 9:00
                </span>
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="flex -space-x-2">
                {["#f97316", "#38bdf8", "#a78bfa", "#4ade80"].map((c, i) => (
                  <span key={c} className="flex size-7 items-center justify-center rounded-full border-2 border-card text-[0.65rem] font-black text-black" style={{ background: c }}>
                    {"JMLA"[i]}
                  </span>
                ))}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">12 van · quedan 8</span>
            </div>
            <span className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary font-black text-primary-foreground">
              <Check className="size-4" /> Me apunto
            </span>
          </div>

          {/* Rango */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 p-3" style={{ background: `radial-gradient(120% 90% at 0% 0%, ${rango.color}33, transparent 60%), var(--card)` }}>
            <InsigniaRango rango={rango} className="size-12" />
            <span className="min-w-0 flex-1">
              <span className="block text-[0.6rem] font-bold tracking-widest text-muted-foreground uppercase">Tu rango</span>
              <span className="titular block text-xl leading-none" style={{ color: rango.color }}>
                {rango.nombre}
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="block h-full w-3/5 rounded-full" style={{ background: rango.color }} />
              </span>
            </span>
          </div>

          {/* Chat */}
          <div className="flex flex-col gap-1.5">
            <p className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
              <MessagesSquare className="size-3.5" /> Dudas sobre la salida
            </p>
            <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-card px-3 py-2 text-sm">¿Hay que llevar casco de repuesto para el paquete?</p>
            <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Sí, y el depósito lleno 👍</p>
          </div>
        </div>
      </div>

      {/* Carné asomando */}
      <div className="absolute -right-16 bottom-16 w-40 rotate-[10deg] rounded-2xl border border-white/20 bg-[linear-gradient(140deg,color-mix(in_oklab,var(--primary)_70%,#0b0908),#0b0908_70%)] p-3 shadow-2xl">
        <div className="absolute inset-0 rounded-2xl bg-[linear-gradient(115deg,transparent_30%,#ff3cac55_45%,#3cff9e55_55%,transparent_70%)] mix-blend-screen" />
        <p className="text-[0.5rem] font-bold tracking-[0.2em] text-white/70 uppercase">Carné de socio</p>
        <p className="titular text-sm text-white">Moteros del Sur</p>
        <div className="mt-6 flex items-end justify-between">
          <span className="flex size-10 items-center justify-center rounded-lg bg-black/40 text-xl font-black text-white">J</span>
          <InsigniaRango rango={rango} className="size-8" />
        </div>
      </div>
    </div>
  );
}
