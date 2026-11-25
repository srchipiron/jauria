// Genera las imágenes de las redes de Jauría (@jauriamoto) con el lobo de lib/lobo.ts y las letras de la app (Barlow).
// Uso, desde G:\Jauria:  node docs/redes/generar.mjs
// Dibuja cada imagen como una página web y la fotografía con el navegador de las pruebas (Playwright). Necesita internet
// para las letras (Google Fonts).
import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CARAS_DEL_LOBO, NARIZ_DEL_LOBO, OJO_DEL_LOBO, espejo, puntosSvg } from "../../lib/lobo.ts";

const aqui = path.dirname(fileURLToPath(import.meta.url));

// ——— Piezas ———

let n = 0;
/** La cabeza de lobo con los ojos encendidos. `oscuro`: lobo negro (para fondos naranjas). */
function lobo(lado, { oscuro = false } = {}) {
  const id = `b${n++}`;
  let caras = "";
  const negros = ["#1c1917", "#f97316", "#292524", "#1c1917", "#0c0a09", "#292524", "#1c1917", "#0c0a09", "#44403c", "#292524", "#1c1917", "#0c0a09", "#292524", "#0c0a09", "#1c1917"];
  CARAS_DEL_LOBO.forEach((c, i) => {
    const a = oscuro ? negros[i] : c.izquierda;
    const b = oscuro ? (i === 1 ? "#ea580c" : "#000") : c.derecha;
    caras += `<polygon points="${puntosSvg(c.puntos)}" fill="${a}" stroke="${a}" stroke-width="1.5"/>`;
    caras += `<polygon points="${puntosSvg(espejo(c.puntos))}" fill="${b}" stroke="${b}" stroke-width="1.5"/>`;
  });
  return `<svg width="${lado}" height="${lado}" viewBox="180 150 720 760" style="overflow:visible">
    <defs><filter id="${id}" x="-100%" y="-200%" width="300%" height="500%"><feGaussianBlur stdDeviation="9" result="g"/>
    <feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <g stroke-linejoin="round" style="filter:drop-shadow(0 18px 30px rgba(0,0,0,.7))">${caras}
    <g filter="url(#${id})" fill="${oscuro ? "#fde68a" : "#fff7d6"}"><polygon points="${puntosSvg(OJO_DEL_LOBO)}"/><polygon points="${puntosSvg(espejo(OJO_DEL_LOBO))}"/></g>
    <polygon points="${NARIZ_DEL_LOBO}" fill="${oscuro ? "#f97316" : "#0c0a09"}"/></g></svg>`;
}

/** El neumático: aro y tacos. */
function rueda(lado, color = "#f97316", opacidad = 0.9) {
  let tacos = "";
  for (let i = 0; i < 48; i++) tacos += `<rect x="532" y="16" width="16" height="26" rx="4" transform="rotate(${(i * 360) / 48} 540 540)"/>`;
  return `<svg width="${lado}" height="${lado}" viewBox="0 0 1080 1080" style="opacity:${opacidad}" fill="${color}">
    <circle cx="540" cy="540" r="490" fill="none" stroke="${color}" stroke-width="10"/>${tacos}</svg>`;
}

/** El lobo dentro de su rueda, como en la foto de perfil. */
const emblema = (lado) => `<div class="emblema" style="width:${lado}px;height:${lado}px">
  <div class="resplandor"></div>${rueda(lado)}<div class="cabeza">${lobo(lado * 0.78)}</div></div>`;

/** La marca escrita: JAURÍA con la «ÍA» naranja. */
const marca = (tam) => `<div class="titular" style="font-size:${tam}px;line-height:.86">JAUR<span class="naranja">ÍA</span></div>`;

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,800;1,900&family=Barlow:wght@500;600;700;800&display=block');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0c0a09; color: #fbfaf9; font-family: Barlow, sans-serif; -webkit-font-smoothing: antialiased; }
  .lienzo { position: relative; overflow: hidden; background:
      radial-gradient(ellipse at 30% 40%, rgba(249,115,22,.22), transparent 55%),
      radial-gradient(ellipse at 85% 90%, rgba(154,52,18,.25), transparent 50%),
      repeating-linear-gradient(115deg, rgba(255,255,255,.018) 0 2px, transparent 2px 14px),
      #0c0a09; }
  .titular { font-family: 'Barlow Condensed', sans-serif; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -.01em; }
  .naranja { color: #f97316; }
  .suave { color: #cdc6bf; }
  .emblema { position: relative; flex: none; display: grid; place-items: center; }
  .emblema > svg, .emblema .resplandor { position: absolute; inset: 0; }
  .resplandor { border-radius: 50%; background: radial-gradient(circle, rgba(249,115,22,.45), rgba(154,52,18,.15) 45%, transparent 68%); }
  .cabeza { position: relative; display: grid; place-items: center; }
  .franja { position: absolute; left: 0; right: 0; height: 14px; background: repeating-linear-gradient(90deg, #f97316 0 70px, transparent 70px 120px); opacity: .9; }
  .pastilla { display: inline-flex; align-items: center; gap: .4em; border: 2px solid rgba(249,115,22,.55); background: rgba(249,115,22,.1);
    color: #fdba74; border-radius: 999px; padding: .35em .9em; font-weight: 700; }
  .boton { display: inline-block; background: #f97316; color: #0c0a09; font-weight: 800; border-radius: 18px; padding: .45em 1.1em;
    box-shadow: 0 0 0 4px rgba(249,115,22,.25), 0 20px 40px -10px rgba(249,115,22,.6); }
  .fila { display: flex; align-items: center; }
  .col { display: flex; flex-direction: column; }
`;

const COSAS = ["Salidas", "Chat", "Rangos", "Carné"];
const cosas = (tam, gap) => `<div class="fila" style="gap:${gap}px;flex-wrap:wrap">${COSAS.map((c) => `<span class="pastilla" style="font-size:${tam}px">${c}</span>`).join("")}</div>`;

// ——— Las imágenes ———

const IMAGENES = [
  {
    nombre: "portada-facebook", ancho: 1640, alto: 624,
    // En el móvil Facebook recorta los lados: todo lo importante en el centro (unos 1200 px).
    html: `<div class="lienzo fila" style="width:1640px;height:624px;justify-content:center;gap:70px;padding-top:10px">
      ${emblema(440)}
      <div class="col" style="gap:22px;max-width:700px">
        ${marca(170)}
        <div class="titular" style="font-size:58px;line-height:1">La app para <span class="naranja">rodar en grupo</span></div>
        ${cosas(30, 14)}
        <div style="font-size:34px;font-weight:800;margin-top:6px">jauria.club</div>
      </div>
      <div class="franja" style="bottom:0"></div></div>`,
  },
  {
    nombre: "cabecera-x", ancho: 1500, alto: 500,
    // La foto de perfil tapa la esquina de abajo a la izquierda: el texto va a la derecha.
    html: `<div class="lienzo" style="width:1500px;height:500px">
      <div style="position:absolute;left:-60px;top:-40px;opacity:.35">${emblema(580)}</div>
      <div class="col" style="position:absolute;right:90px;top:70px;gap:18px;align-items:flex-end;text-align:right">
        ${marca(150)}
        <div class="titular" style="font-size:52px;line-height:1">La app para <span class="naranja">rodar en grupo</span></div>
        <div class="fila" style="gap:22px;margin-top:8px">${cosas(26, 12)}<span style="font-size:32px;font-weight:800">jauria.club</span></div>
      </div>
      <div class="franja" style="bottom:0"></div></div>`,
  },
  {
    nombre: "banner-youtube", ancho: 2560, alto: 1440,
    // Lo que se ve en todas las pantallas es la franja central de 1546×423: todo dentro.
    html: `<div class="lienzo" style="width:2560px;height:1440px">
      <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);opacity:.12">${rueda(1500)}</div>
      <div class="fila" style="position:absolute;left:507px;top:508px;width:1546px;height:423px;justify-content:center;gap:60px">
        ${emblema(400)}
        <div class="col" style="gap:20px">
          ${marca(160)}
          <div class="titular" style="font-size:56px;line-height:1">La app para <span class="naranja">rodar en grupo</span></div>
          <div class="fila" style="gap:24px">${cosas(28, 12)}<span style="font-size:34px;font-weight:800">jauria.club</span></div>
        </div>
      </div>
      <div class="franja" style="top:960px;left:507px;right:507px"></div></div>`,
  },
  {
    nombre: "instagram-presentacion", ancho: 1080, alto: 1350,
    html: `<div class="lienzo col" style="width:1080px;height:1350px;align-items:center;text-align:center;padding:80px 70px 70px">
      <div class="titular" style="font-size:112px;line-height:.92">Sal del grupo<br>de WhatsApp.<br><span class="naranja">Rueda en Jauría.</span></div>
      <div style="margin:36px 0 30px">${emblema(520)}</div>
      <div style="font-size:38px;font-weight:600;line-height:1.3" class="suave">Salidas, chat, rangos y carné para tu club,<br>tu grupo o tus amigos moteros.</div>
      <div class="fila" style="gap:24px;margin-top:40px"><span class="boton" style="font-size:40px">jauria.club</span><span style="font-size:30px;font-weight:700" class="suave">Gratis hasta el 30/04/2027</span></div>
      <div class="franja" style="bottom:0"></div></div>`,
  },
  {
    nombre: "instagram-historia", ancho: 1080, alto: 1920,
    // Arriba y abajo Instagram pone sus botones: lo importante, entre 250 y 1670.
    html: `<div class="lienzo col" style="width:1080px;height:1920px;align-items:center;text-align:center;padding:260px 70px 260px;justify-content:space-between">
      ${marca(190)}
      ${emblema(700)}
      <div class="col" style="gap:34px;align-items:center">
        <div class="titular" style="font-size:96px;line-height:.95">La app para<br><span class="naranja">rodar en grupo</span></div>
        ${cosas(36, 16)}
        <span class="boton" style="font-size:48px;margin-top:10px">Pide tu club en jauria.club</span>
      </div>
      <div class="franja" style="bottom:0"></div></div>`,
  },
  {
    nombre: "instagram-rangos", ancho: 1080, alto: 1350,
    html: (() => {
      const rangos = [
        ["Cachorro", 0, "#a8a29e"], ["Rodador", 300, "#cd7f32"], ["Lobo", 800, "#c0c0c0"], ["Lobo de ruta", 1600, "#e8b923"],
        ["Lobo veterano", 3000, "#38bdf8"], ["Alfa", 5000, "#a78bfa"], ["Leyenda", 8000, "#f43f5e"],
      ];
      const filas = rangos.map(([nombre, desde, color], i) => `
        <div class="fila" style="gap:24px;padding:24px 30px;border-radius:22px;background:rgba(255,255,255,.04);border:2px solid ${color}55">
          <div class="titular" style="font-size:44px;width:56px;color:${color}">${i + 1}</div>
          <div class="titular" style="font-size:54px;flex:1;text-align:left;color:${color}">${nombre}</div>
          <div style="font-size:30px;font-weight:700" class="suave">${desde.toLocaleString("es-ES")} pts</div>
        </div>`).join("");
      return `<div class="lienzo col" style="width:1080px;height:1350px;padding:70px 80px;gap:22px">
        <div class="fila" style="gap:28px">${emblema(200)}<div class="titular" style="font-size:88px;line-height:.92">¿Qué rango<br><span class="naranja">tienes tú?</span></div></div>
        <div class="col" style="gap:12px;margin-top:6px">${filas}</div>
        <div class="fila" style="justify-content:space-between;margin-top:auto"><span style="font-size:30px;font-weight:600" class="suave">Sube yendo a las salidas de tu club</span><span class="boton" style="font-size:34px">jauria.club</span></div>
        <div class="franja" style="bottom:0"></div></div>`;
    })(),
  },
];

const navegador = await chromium.launch();
for (const img of IMAGENES) {
  const pagina = await navegador.newPage({ viewport: { width: img.ancho, height: img.alto } });
  await pagina.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${img.html}</body></html>`, { waitUntil: "networkidle" });
  await pagina.evaluate(() => document.fonts.ready);
  await pagina.screenshot({ path: path.join(aqui, `${img.nombre}.png`), clip: { x: 0, y: 0, width: img.ancho, height: img.alto } });
  await pagina.close();
  console.log("hecha", img.nombre);
}
await navegador.close();
