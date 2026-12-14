// Capturas de la app LOCAL (datos de ejemplo, nunca pruebas ni gente real) para las creatividades. Con `npm run dev`.
const { chromium } = require('playwright');
const B = 'http://localhost:3002';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: 'dark' });
  await ctx.addInitScript(() => { try { localStorage.setItem('jauria:sin-tutorial', '1'); } catch {} });
  const p = await ctx.newPage();
  // 1) web pública del club de ejemplo
  await p.goto(B + '/c/demo', { waitUntil: 'networkidle' });
  await p.screenshot({ path: 'web.png' });
  // entrar
  await p.goto(B + '/entrar?club=demo');
  await p.getByLabel('Email').fill('ruta@demo.test');
  await p.getByLabel('Contraseña').fill('Jauria-local-2026');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL(/inicio/);
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: 'inicio.png' });
  // 2) salida con ruta
  await p.goto(B + '/c/demo/salidas', { waitUntil: 'networkidle' });
  await p.getByText('Ruta de los pueblos blancos').first().click();
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'salida.png' });
  await p.screenshot({ path: 'salida-larga.png', fullPage: true });
  // 3) crear salida
  await p.goto(B + '/c/demo/salidas/nueva', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.screenshot({ path: 'nueva.png', fullPage: true });
  await b.close();
})();
