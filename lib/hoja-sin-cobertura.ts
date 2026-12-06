// La hoja de ruta para ir sin cobertura (v0.64.17, del compendio de los estudios, punto 7). Una página entera, sin
// JavaScript ni nada de fuera (letras, estilos y el dibujo de la ruta van dentro), que el móvil guarda la víspera y
// enseña si en la salida no hay red. Solo lleva lo que quien la guarda ya puede ver en la ficha.
import { enlacesParaLlegar, kilometros, type Punto } from "@/lib/gpx";
import { TIPOS_DE_PARADA, type Parada } from "@/lib/tiempo-ruta";

export type Llamada = { quien: string; nombre: string; telefono: string };

export type DatosDeLaHoja = {
  titulo: string;
  club: string;
  /** «Domingo, 14 de diciembre · 9:00». */
  cuando: string;
  punto: string;
  encuentro: Punto | null;
  ruta: Punto[] | null;
  km: number | null;
  paradas: Parada[];
  comida: string | null;
  repostaje: string | null;
  vuelta: string | null;
  llevar: string | null;
  /** Quien organiza, quien abre, quien cierra, tu grúa… Solo con teléfono (si no, no sirve sin red). */
  llamadas: Llamada[];
  /** «sábado 13 a las 19:40». */
  guardadaEl: string;
  /** La ficha de la salida, para volver cuando haya red. */
  ficha: string;
};

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const telefonoLimpio = (t: string) => t.replace(/[^\d+]/g, "");

/** El punto de la ruta que está a esos km del principio (para pintar las paradas). */
function puntoEnKm(ruta: Punto[], km: number): Punto {
  let andado = 0;
  for (let i = 1; i < ruta.length; i++) {
    andado += kilometros([ruta[i - 1]!, ruta[i]!]);
    if (andado >= km) return ruta[i]!;
  }
  return ruta.at(-1)!;
}

/** La ruta dibujada en SVG, sin mapa debajo (sin red no hay mapa): el trazado, la salida, la llegada y las paradas. */
function dibujo(ruta: Punto[], paradas: Parada[], encuentro: Punto | null): string {
  // Como mucho 400 puntos: de sobra para verla y pesa poco.
  const paso = Math.max(1, Math.ceil(ruta.length / 400));
  const pocos = ruta.filter((_, i) => i % paso === 0 || i === ruta.length - 1);
  const todos = encuentro ? [...pocos, encuentro] : pocos;
  const lats = todos.map((p) => p[0]);
  const lons = todos.map((p) => p[1]);
  const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  // Los grados de longitud son más cortos cuanto más al norte.
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const ancho = Math.max((maxLon - minLon) * k, 1e-4);
  const alto = Math.max(maxLat - minLat, 1e-4);
  const W = 320;
  const H = Math.round(Math.min(360, Math.max(160, (W * alto) / ancho)));
  const m = 16;
  const escala = Math.min((W - 2 * m) / ancho, (H - 2 * m) / alto);
  const xy = ([lat, lon]: Punto): [number, number] => [m + ((lon - minLon) * k * escala + (W - 2 * m - ancho * escala) / 2), H - m - ((lat - minLat) * escala + (H - 2 * m - alto * escala) / 2)];
  const linea = pocos.map((p) => xy(p).map((n) => n.toFixed(1)).join(",")).join(" ");
  const [x0, y0] = xy(ruta[0]!);
  const [x1, y1] = xy(ruta.at(-1)!);
  const marcas = paradas
    .map((p, i) => {
      const [x, y] = xy(puntoEnKm(ruta, p.km));
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" class="parada"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" class="num">${i + 1}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dibujo de la ruta"><polyline points="${linea}" class="traza"/><circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="6" class="fin"/><circle cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" r="7" class="inicio"/>${marcas}</svg>`;
}

export function hojaSinCobertura(d: DatosDeLaHoja): string {
  const e = escapar;
  const filas: string[] = [];
  const fila = (que: string, valor: string | null) => {
    if (valor?.trim()) filas.push(`<div class="fila"><dt>${e(que)}</dt><dd>${e(valor.trim())}</dd></div>`);
  };
  fila("Cuándo", d.cuando);
  fila("Punto de encuentro", d.punto);
  if (d.km) fila("Distancia", `${Math.round(d.km)} km`);
  fila("Repostaje", d.repostaje);
  fila("Comida", d.comida);
  fila("Vuelta", d.vuelta);
  fila("Qué llevar", d.llevar);

  const paradas = d.paradas.length
    ? `<h2>Paradas</h2><ol class="paradas">${d.paradas
        .map((p) => {
          const tipo = TIPOS_DE_PARADA.find((t) => t.tipo === p.tipo)?.nombre ?? "Parada";
          return `<li><strong>${e(tipo)}</strong> en el km ${Math.round(p.km)}${p.sitio ? `: ${e(p.sitio)}` : ""} <span class="suave">(unos ${p.minutos} min)</span></li>`;
        })
        .join("")}</ol>`
    : "";

  const llamar = [
    ...d.llamadas.map(
      (l) =>
        `<a class="boton" href="tel:${e(telefonoLimpio(l.telefono))}"><span>${e(l.quien)}</span><strong>${e(l.nombre)}</strong><span class="suave">${e(l.telefono)}</span></a>`,
    ),
    `<a class="boton urgencia" href="tel:112"><span>Emergencias</span><strong>112</strong></a>`,
  ].join("");

  const comoLlegar = d.encuentro
    ? `<p class="suave">Para llegar al punto de encuentro: <a href="geo:${d.encuentro[0]},${d.encuentro[1]}?q=${d.encuentro[0]},${d.encuentro[1]}">abrir en el navegador del móvil</a> o <a href="${e(enlacesParaLlegar(d.encuentro).google)}">Google Maps</a> (si lo tienes descargado, va sin red). Coordenadas: ${d.encuentro[0].toFixed(5)}, ${d.encuentro[1].toFixed(5)}.</p>`
    : "";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${e(d.titulo)} · sin cobertura</title>
<style>
:root{color-scheme:light dark;--fondo:#f5f1ea;--texto:#1c1917;--suave:#57534e;--raya:rgb(28 25 23/.12);--tarjeta:#fff;--primario:#c2410c;--rojo:#b91c1c}
@media (prefers-color-scheme:dark){:root{--fondo:#0c0a09;--texto:#f5f5f4;--suave:#a8a29e;--raya:rgb(245 245 244/.12);--tarjeta:#1c1917;--primario:#fb923c;--rojo:#f87171}}
*{box-sizing:border-box}body{margin:0;background:var(--fondo);color:var(--texto);font:17px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:36rem;margin:0 auto;padding:max(1rem,env(safe-area-inset-top)) 1rem 2rem}
.aviso{border:1px solid var(--raya);border-radius:.75rem;padding:.6rem .8rem;font-size:.95rem;color:var(--suave)}
h1{font-size:1.9rem;line-height:1.1;margin:.9rem 0 .2rem}h2{font-size:1.2rem;margin:1.6rem 0 .5rem}
.club{color:var(--primario);font-weight:700;text-transform:uppercase;letter-spacing:.06em;font-size:.8rem;margin:0}
dl{margin:1rem 0 0}.fila{border-top:1px solid var(--raya);padding:.55rem 0;display:grid;grid-template-columns:8.5rem 1fr;gap:.6rem}dt{color:var(--suave)}dd{margin:0;font-weight:600;white-space:pre-line}
.llamar{display:grid;gap:.6rem}.boton{display:grid;gap:.1rem;text-decoration:none;color:inherit;background:var(--tarjeta);border:2px solid var(--raya);border-radius:1rem;padding:.8rem 1rem;min-height:3.5rem}
.boton strong{font-size:1.25rem}.urgencia{border-color:var(--rojo);color:var(--rojo)}
svg{width:100%;height:auto;background:var(--tarjeta);border:1px solid var(--raya);border-radius:1rem}
.traza{fill:none;stroke:var(--primario);stroke-width:3.5;stroke-linejoin:round;stroke-linecap:round}.inicio{fill:#16a34a;stroke:var(--tarjeta);stroke-width:2}.fin{fill:var(--tarjeta);stroke:var(--texto);stroke-width:3}
.parada{fill:var(--tarjeta);stroke:var(--primario);stroke-width:2.5}.num{font:700 11px system-ui,sans-serif;fill:var(--texto)}
.paradas{padding-left:1.3rem}.paradas li{margin:.3rem 0}.suave{color:var(--suave);font-size:.95rem}.leyenda{font-size:.9rem;color:var(--suave);margin:.4rem 0 0}
a{color:var(--primario)}
</style>
</head>
<body>
<main>
<p class="aviso">Guardada en este móvil el ${e(d.guardadaEl)} para ir sin cobertura. Si algo ha cambiado después, no sale aquí.</p>
<p class="club" style="margin-top:1rem">${e(d.club)}</p>
<h1>${e(d.titulo)}</h1>
<dl>${filas.join("")}</dl>
${comoLlegar}
<h2>A quién llamar</h2>
<div class="llamar">${llamar}</div>
${d.ruta ? `<h2>La ruta</h2>${dibujo(d.ruta, d.paradas, d.encuentro)}<p class="leyenda">El punto verde es la salida y el redondel, la llegada.${d.paradas.length ? " Los números son las paradas." : ""}</p>` : ""}
${paradas}
<p style="margin-top:2rem"><a href="${e(d.ficha)}">Ver la salida en Jauría</a> <span class="suave">(cuando vuelva la red)</span></p>
</main>
</body>
</html>`;
}
