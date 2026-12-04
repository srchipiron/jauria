// El diseño de todos los correos de Jauría: los que manda la app (lib/correo/enviar.ts) y las plantillas de la cuenta
// que manda Supabase (supabase/templates, generadas con `npm run correos` a partir de esto mismo).
//
// HTML de correo «a la antigua» (tablas y estilos en línea) para que se vea bien en Gmail, Outlook y el correo del
// iPhone. Fondo oscuro como la app, una franja arriba con el color del club, título grueso inclinado en mayúsculas,
// ficha con los datos (con recuadro de fecha tipo dorsal) y botón grande. Siempre con versión en texto plano.
//
// Sin importaciones con «@/»: este fichero lo lee también Node directamente (scripts/generar-plantillas-correo.mjs).

export const COLORES = {
  fondo: "#0b0908",
  tarjeta: "#1a1613",
  borde: "#332c28",
  naranja: "#f97316",
  texto: "#fbfaf9",
  suave: "#d6cfc8",
  apagado: "#8f8780",
};

export type FilaFicha = { icono: string; titulo: string; valor: string };

export type Correo = {
  /** Dirección del sitio (https://pruebas.jauria.club), o `{{ .SiteURL }}` en las plantillas de Supabase. */
  sitio: string;
  /** Lo que se lee en la bandeja de entrada antes de abrirlo. */
  previo: string;
  /** Rótulo pequeño encima del título (NUEVA SALIDA, el nombre del club…). */
  etiqueta?: string;
  titulo: string;
  /** Párrafos. `**así**` sale en negrita; el resto se escapa. */
  parrafos: string[];
  /** Fecha para el recuadro tipo dorsal (en hora peninsular). */
  fecha?: string;
  /** Datos en filas (dónde, cuándo, qué ruta…). */
  ficha?: FilaFicha[];
  /** Código grande para copiar (el de la verificación). */
  codigo?: string;
  boton?: { texto: string; url: string };
  /** Enlace secundario debajo del botón. */
  enlace?: { texto: string; url: string };
  /** Más enlaces secundarios, en fila (cómo llegar, añadir al calendario…). */
  enlaces?: { texto: string; url: string }[];
  /** Foto grande debajo de la franja (el cartel de la salida, la portada del club). */
  portada?: string | null;
  /** Quién va: sus nombres (se enseñan las iniciales en círculos) y cuántos son en total. */
  gente?: { nombres: string[]; total: number };
  /** Redes y web del club, al pie. */
  redes?: { texto: string; url: string }[];
  /** Letra pequeña bajo el botón. */
  nota?: string;
  /** El club que lo manda: su color y su nombre en la franja de arriba. */
  club?: { nombre: string; color?: string | null; logo?: string | null };
  /** Por qué le llega este correo. */
  motivo: string;
  /** Enlace para dejar de recibir este tipo de correo. */
  baja?: string;
  /** Para las plantillas de Supabase: no escapar (llevan `{{ ... }}` que rellena él). */
  sinEscapar?: boolean;
};

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Un color de club válido (#rrggbb) o el naranja de Jauría. */
const colorValido = (c?: string | null) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : COLORES.naranja);

/** El mismo color, más oscuro (para el degradado de la franja). */
function oscurecer(hex: string, cuanto = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v: number) => Math.round(v * (1 - cuanto)).toString(16).padStart(2, "0");
  return `#${canal((n >> 16) & 255)}${canal((n >> 8) & 255)}${canal(n & 255)}`;
}

/** Texto para negro o blanco encima de un color (para el botón con el color del club). */
function tintaSobre(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const luz = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luz > 0.55 ? COLORES.fondo : "#ffffff";
}

const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
function partesDeFecha(iso: string) {
  const f = new Date(iso);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "numeric", weekday: "long" })
      .formatToParts(f)
      .map((x) => [x.type, x.value]),
  );
  return { dia: p.day ?? "", mes: MESES[Number(p.month) - 1] ?? "", semana: (p.weekday ?? "").toUpperCase() };
}

export function correoHtml(c: Correo): string {
  const e = c.sinEscapar ? (t: string) => t : escapar;
  const negritas = (t: string) => e(t).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${COLORES.texto};">$1</strong>`);
  const color = colorValido(c.club?.color);
  const oscuro = oscurecer(color);
  const tinta = tintaSobre(color);
  const fecha = c.fecha ? partesDeFecha(c.fecha) : null;
  const fuente = "'Barlow','Helvetica Neue',Helvetica,Arial,sans-serif";
  const titular = "'Barlow Condensed','Arial Narrow','Helvetica Neue',Helvetica,Arial,sans-serif";

  const franja = `
            <tr>
              <td style="background:${color};background-image:linear-gradient(135deg,${color} 0%,${oscuro} 100%);border-radius:22px 22px 0 0;padding:22px 26px;" bgcolor="${color}">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td width="52" valign="middle">
                      <img src="${c.club?.logo ? e(c.club.logo) : `${c.sitio}/iconos/icono-192.png`}" width="48" height="48" alt="" style="display:block;border-radius:12px;border:2px solid rgba(255,255,255,.35);background:${COLORES.fondo};" />
                    </td>
                    <td valign="middle" style="padding-left:12px;font-family:${titular};color:${tinta};">
                      <div style="font-size:12px;letter-spacing:3px;font-weight:700;opacity:.85;text-transform:uppercase;">${e(c.etiqueta ?? "Jauría")}</div>
                      <div style="font-size:20px;line-height:1.15;font-weight:800;font-style:italic;text-transform:uppercase;">${e(c.club?.nombre ?? "La app para rodar en grupo")}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td height="6" style="height:6px;line-height:6px;font-size:0;background:${COLORES.fondo};background-image:repeating-linear-gradient(135deg,${color} 0 10px,${COLORES.fondo} 10px 20px);" bgcolor="${COLORES.fondo}">&nbsp;</td>
            </tr>${
              c.portada
                ? `
            <tr>
              <td style="padding:0;line-height:0;font-size:0;background:${COLORES.tarjeta};border-left:1px solid ${COLORES.borde};border-right:1px solid ${COLORES.borde};" bgcolor="${COLORES.tarjeta}">
                <img src="${e(c.portada)}" width="560" alt="" style="display:block;width:100%;max-width:560px;height:auto;max-height:320px;object-fit:cover;border:0;" />
              </td>
            </tr>`
                : ""
            }`;

  const cabeceraConFecha = fecha
    ? `
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;">
                  <tr>
                    <td valign="top" style="background:${COLORES.fondo};border:2px solid ${color};border-radius:14px;padding:8px 12px;text-align:center;font-family:${titular};min-width:58px;">
                      <div style="font-size:11px;letter-spacing:2px;font-weight:700;color:${color};">${fecha.mes}</div>
                      <div style="font-size:34px;line-height:1;font-weight:900;color:${COLORES.texto};">${fecha.dia}</div>
                    </td>
                    <td valign="middle" style="padding-left:14px;font-family:${titular};font-size:14px;letter-spacing:2px;font-weight:700;color:${COLORES.suave};">${fecha.semana}</td>
                  </tr>
                </table>`
    : "";

  const ficha = c.ficha?.length
    ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px 0;background:${COLORES.fondo};border:1px solid ${COLORES.borde};border-radius:16px;">
                  ${c.ficha
                    .map(
                      (f, i) => `<tr>
                    <td width="52" valign="top" style="padding:14px 0 14px 14px;${i ? `border-top:1px solid ${COLORES.borde};` : ""}">
                      <div style="width:38px;height:38px;line-height:38px;text-align:center;font-size:19px;border-radius:12px;background:${color}26;border:1px solid ${color}55;">${f.icono}</div>
                    </td>
                    <td valign="top" style="padding:14px 16px 14px 8px;font-family:${fuente};${i ? `border-top:1px solid ${COLORES.borde};` : ""}">
                      <div style="font-size:12px;letter-spacing:1.5px;font-weight:700;text-transform:uppercase;color:${COLORES.apagado};">${e(f.titulo)}</div>
                      <div style="font-size:17px;line-height:1.4;font-weight:600;color:${COLORES.texto};">${e(f.valor)}</div>
                    </td>
                  </tr>`,
                    )
                    .join("")}
                </table>`
    : "";

  // Quién va: iniciales en círculos de colores y «Van Marta, Paco y 5 más».
  const TONOS = [color, "#38bdf8", "#a3e635", "#f472b6", "#facc15", "#c084fc", "#2dd4bf"];
  const iniciales = (n: string) =>
    n
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("");
  const gente =
    c.gente && c.gente.total > 0
      ? `
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                  <tr>
                    ${c.gente.nombres
                      .slice(0, 6)
                      .map(
                        (n, i) =>
                          `<td style="padding-right:6px;"><div style="width:38px;height:38px;line-height:38px;border-radius:50%;text-align:center;font-family:${titular};font-size:15px;font-weight:800;color:${COLORES.fondo};background:${TONOS[i % TONOS.length]};border:2px solid ${COLORES.tarjeta};">${e(iniciales(n))}</div></td>`,
                      )
                      .join("")}
                    ${c.gente.total > 6 ? `<td style="padding-right:6px;"><div style="width:38px;height:38px;line-height:38px;border-radius:50%;text-align:center;font-family:${titular};font-size:14px;font-weight:800;color:${COLORES.texto};background:${COLORES.borde};">+${c.gente.total - 6}</div></td>` : ""}
                  </tr>
                </table>
                <p style="margin:-14px 0 24px 0;font-family:${fuente};font-size:15px;line-height:1.5;color:${COLORES.suave};">${(() => {
                  const vistos = c.gente.nombres.slice(0, 2).map((n) => `<strong style="color:${COLORES.texto};">${e(n)}</strong>`);
                  const resto = c.gente.total - vistos.length;
                  return `${c.gente.total === 1 ? "Va" : "Van"} ${vistos.join(", ")}${resto > 0 ? ` y ${resto} más` : ""}`;
                })()}</p>`
      : "";

  const codigo = c.codigo
    ? `
                <div style="margin:4px 0 24px 0;padding:18px;background:${COLORES.fondo};border:2px dashed ${color};border-radius:16px;text-align:center;font-family:${titular};font-size:40px;letter-spacing:10px;font-weight:900;color:${COLORES.texto};">${e(c.codigo)}</div>`
    : "";

  const boton = c.boton
    ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 0 0;">
                  <tr>
                    <td align="center" bgcolor="${color}" style="border-radius:16px;background:${color};box-shadow:0 8px 24px ${color}55;">
                      <a href="${c.sinEscapar ? c.boton.url : e(c.boton.url)}" style="display:block;padding:19px 24px;font-family:${titular};font-size:22px;font-weight:800;font-style:italic;letter-spacing:.5px;text-transform:uppercase;color:${tinta};text-decoration:none;border-radius:16px;">${e(c.boton.texto)} &rarr;</a>
                    </td>
                  </tr>
                </table>`
    : "";

  const enlace = c.enlace
    ? `<p style="margin:16px 0 0 0;text-align:center;font-family:${fuente};font-size:16px;"><a href="${c.sinEscapar ? c.enlace.url : e(c.enlace.url)}" style="color:${color};font-weight:700;text-decoration:underline;">${e(c.enlace.texto)}</a></p>`
    : "";

  const enlaces = c.enlaces?.length
    ? `<p style="margin:16px 0 0 0;text-align:center;font-family:${fuente};font-size:16px;line-height:1.9;">${c.enlaces
        .map((l) => `<a href="${c.sinEscapar ? l.url : e(l.url)}" style="color:${color};font-weight:700;text-decoration:underline;white-space:nowrap;">${e(l.texto)}</a>`)
        .join(`<span style="color:${COLORES.borde};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`)}</p>`
    : "";

  const redes = c.redes?.length
    ? `<p style="margin:12px 0 0 0;font-size:13px;line-height:1.6;">${c.redes
        .map((r) => `<a href="${e(r.url)}" style="color:${color};font-weight:700;text-decoration:none;">${e(r.texto)}</a>`)
        .join(`<span style="color:#5f5852;">&nbsp;·&nbsp;</span>`)}</p>`
    : "";

  const nota = c.nota ? `<p style="margin:22px 0 0 0;font-family:${fuente};font-size:15px;line-height:1.55;color:${COLORES.apagado};">${negritas(c.nota)}</p>` : "";

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <meta name="supported-color-schemes" content="dark" />
    <title>${e(c.titulo)}</title>
  </head>
  <body style="margin:0;padding:0;background:${COLORES.fondo};color:${COLORES.texto};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${e(c.previo)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${COLORES.fondo}" style="background:${COLORES.fondo};">
      <tr>
        <td align="center" style="padding:28px 12px 36px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">${franja}
            <tr>
              <td bgcolor="${COLORES.tarjeta}" style="background:${COLORES.tarjeta};border:1px solid ${COLORES.borde};border-top:0;border-radius:0 0 22px 22px;padding:30px 26px 32px 26px;">${cabeceraConFecha}
                <h1 style="margin:0 0 16px 0;font-family:${titular};font-size:34px;line-height:1.02;font-weight:900;font-style:italic;text-transform:uppercase;color:${COLORES.texto};">${e(c.titulo)}</h1>
                ${c.parrafos.map((p) => `<p style="margin:0 0 16px 0;font-family:${fuente};font-size:18px;line-height:1.55;color:${COLORES.suave};">${negritas(p)}</p>`).join("\n                ")}${ficha}${gente}${codigo}${boton}${enlace}${enlaces}${nota}
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:26px 10px 0 10px;font-family:${fuente};">
                <img src="${c.sitio}/iconos/icono-192.png" width="28" height="28" alt="" style="display:inline-block;border-radius:8px;vertical-align:middle;" />
                <span style="font-family:${titular};font-size:16px;font-weight:800;font-style:italic;text-transform:uppercase;vertical-align:middle;color:${COLORES.texto};margin-left:6px;">Jaur<span style="color:${COLORES.naranja};">ía</span></span>
                ${redes}
                <p style="margin:10px 0 0 0;font-size:13px;line-height:1.6;color:${COLORES.apagado};">${e(c.motivo)}</p>
                ${c.baja ? `<p style="margin:8px 0 0 0;font-size:13px;line-height:1.6;"><a href="${c.sinEscapar ? c.baja : e(c.baja)}" style="color:${COLORES.apagado};text-decoration:underline;">No quiero recibir estos correos</a></p>` : ""}
                <p style="margin:8px 0 0 0;font-size:12px;color:#5f5852;">La app para rodar en grupo · <a href="${c.sitio}" style="color:#5f5852;">jauria.club</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}

/** La misma información en texto plano (para quien no ve HTML y para que no lo tomen por publicidad). */
export function correoTexto(c: Correo): string {
  const limpio = (t: string) => t.replace(/\*\*(.+?)\*\*/g, "$1");
  const lineas = [
    c.club?.nombre ? c.club.nombre.toUpperCase() : "JAURÍA",
    "",
    c.titulo.toUpperCase(),
    "",
    ...c.parrafos.map(limpio).flatMap((p) => [p, ""]),
    ...(c.fecha ? [new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full", timeStyle: "short" }).format(new Date(c.fecha)), ""] : []),
    ...(c.ficha ?? []).map((f) => `${f.titulo}: ${f.valor}`),
    ...(c.ficha?.length ? [""] : []),
    ...(c.gente && c.gente.total > 0
      ? [`${c.gente.total === 1 ? "Va" : "Van"} ${c.gente.nombres.slice(0, 6).join(", ")}${c.gente.total > 6 ? ` y ${c.gente.total - 6} más` : ""}`, ""]
      : []),
    ...(c.codigo ? [`Código: ${c.codigo}`, ""] : []),
    ...(c.boton ? [`${c.boton.texto}: ${c.boton.url}`, ""] : []),
    ...(c.enlace ? [`${c.enlace.texto}: ${c.enlace.url}`, ""] : []),
    ...(c.enlaces ?? []).map((l) => `${l.texto}: ${l.url}`),
    ...(c.enlaces?.length ? [""] : []),
    ...(c.nota ? [limpio(c.nota), ""] : []),
    "—",
    c.motivo,
    ...(c.baja ? [`No quiero recibir estos correos: ${c.baja}`] : []),
    "Jauría · la app para rodar en grupo",
  ];
  return lineas.join("\n");
}
