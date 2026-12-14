const { chromium } = require('playwright');
const fs = require('fs');
// Uso: node scripts/creatividades/plantilla.cjs publicaciones.json (cada una: id, captura, antetitulo, titulo, texto y, si hay, fondo: foto de Gemini).
// Las capturas salen de capturas.cjs (app local con datos de ejemplo). Saca postN.png de 1080×1350 con la marca de Jauría.
const posts = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : [
  { id: 1, captura: 'inicio.png', antetitulo: 'Para motoclubes y grupos', titulo: 'Tu club,<br>en una sola app', texto: 'Salidas, quién va, chat, ranking y la web del club. Sin perder nada entre mil mensajes.' },
  { id: 2, captura: 'salida.png', antetitulo: 'Se acabó el «¿quién viene?»', titulo: 'Te apuntas<br>con un toque', texto: 'Cada salida con su hora, su punto de encuentro, sus km y cuántas plazas quedan.' },
  { id: 3, captura: 'web.png', antetitulo: 'Gratis hasta mayo de 2027', titulo: 'Tu club,<br>con su web', texto: 'Con vuestras salidas abiertas, vuestra gente y un botón de «Quiero unirme».' },
];
const svg = fs.readFileSync(__dirname + '/../../public/icono.svg', 'utf8');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const x of posts) {
    const img = 'data:image/png;base64,' + fs.readFileSync(x.captura).toString('base64');
    // Híbrido: si trae `fondo` (una foto hecha con Gemini, sin texto), va a sangre detrás, con un velo liso para leer.
    const fondo = x.fondo ? 'data:image/' + (x.fondo.endsWith('.png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(x.fondo).toString('base64') : null;
    await p.setContent(`<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@500;600;700&family=Barlow+Condensed:ital,wght@1,900&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:#0b0908;color:#fbfaf9;font-family:Barlow,sans-serif;position:relative;overflow:hidden;
 background-image:radial-gradient(rgba(251,250,249,.035) 1px,transparent 1px);background-size:22px 22px}
.foto{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.velo{position:absolute;inset:0;background:rgba(11,9,8,.62)}
.franjas{position:absolute;z-index:2;left:0;right:0;height:22px;background:repeating-linear-gradient(-55deg,#f97316 0 34px,transparent 34px 60px)}
.arriba{top:0}.abajo{bottom:0}
.txt{position:absolute;z-index:2;left:72px;top:120px;width:470px}
.ante{font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#f97316;font-size:26px}
h1{font-family:'Barlow Condensed';font-weight:900;font-style:italic;text-transform:uppercase;font-size:118px;line-height:.92;margin-top:26px}
p{font-size:34px;line-height:1.38;color:rgba(251,250,249,.82);margin-top:36px;font-weight:500}
.movil{position:absolute;z-index:2;right:56px;top:96px;width:390px;height:844px;transform:scale(1.2);transform-origin:top right;border-radius:56px;border:14px solid #1f1a16;overflow:hidden;background:#0b0908;box-shadow:0 0 0 2px rgba(251,250,249,.12)}
.movil img{width:100%;display:block}
.marca{position:absolute;z-index:2;left:72px;bottom:80px;display:flex;align-items:center;gap:22px}
.marca svg{width:92px;height:92px}
.nombre{font-family:'Barlow Condensed';font-weight:900;font-style:italic;font-size:64px;text-transform:uppercase;line-height:1}
.lema{font-size:28px;color:rgba(251,250,249,.7);margin-top:6px}
.web{font-size:30px;font-weight:700;color:#f97316;margin-top:10px}
</style></head><body>
${fondo ? `<img class="foto" src="${fondo}"><div class="velo"></div>` : ''}
<div class="franjas arriba"></div>
<div class="txt"><div class="ante">${x.antetitulo}</div><h1>${x.titulo}</h1><p>${x.texto}</p></div>
<div class="movil"><img src="${img}"></div>
<div class="marca">${svg}<div><div class="nombre">Jauría</div><div class="lema">la app para rodar en grupo</div><div class="web">jauria.club</div></div></div>
<div class="franjas abajo"></div>
</body></html>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `post${x.id}.png` });
  }
  await b.close();
})();
