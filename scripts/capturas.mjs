// Genera las capturas de docs/capturas con Playwright.
// Uso: PLAYWRIGHT_PATH=/ruta/a/node_modules/playwright-core node scripts/capturas.mjs [url-base]
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const pw = process.env.PLAYWRIGHT_PATH ?? '/home/tony/Documentos/Trabajo/prototipos/_tools/node_modules/playwright-core';
const { chromium } = await import(pathToFileURL(path.join(pw, 'index.mjs')).href).catch(() => import(pathToFileURL(path.join(pw, 'index.js')).href));
const base = process.argv[2] ?? 'http://localhost:4103';
const out = path.resolve('docs/capturas');
fs.mkdirSync(out, { recursive: true });

const cache = `${os.homedir()}/.cache/ms-playwright`;
const dir = fs.existsSync(cache) ? fs.readdirSync(cache).find((d) => d.startsWith('chromium-')) : undefined;
const exe = dir ? `${cache}/${dir}/chrome-linux64/chrome` : '/usr/bin/google-chrome';
const browser = await chromium.launch({ executablePath: fs.existsSync(exe) ? exe : '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const errores = [];
async function nueva(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-AR' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(`console: ${m.text()}`); });
  return page;
}
async function ir(page, ruta, sel) {
  await page.goto(`${base}/${ruta}`, { waitUntil: 'networkidle' });
  if (sel) await page.waitForSelector(sel, { timeout: 10000 });
  await page.waitForTimeout(700);
}
const shot = async (page, nombre, full = false) => {
  await page.screenshot({ path: path.join(out, nombre), fullPage: full });
  console.log('ok', nombre);
};

// Escritorio
let p = await nueva(1440, 900);
await ir(p, '#/', 'h1');
await shot(p, '01-tablero.png', true);

await ir(p, '#/mapa?loteo=va&lote=va-C7', 'svg [role=button]');
await p.waitForTimeout(300);
await shot(p, '02-mapa-de-loteo.png', true);

await ir(p, '#/stock', 'table');
await shot(p, '03-stock-de-lotes.png');

await ir(p, '#/compradores', 'h2');
await p.waitForTimeout(500);
await shot(p, '04-compradores-ficha.png', true);

await ir(p, '#/cobranzas', 'table');
await shot(p, '05-cobranzas.png');

await ir(p, '#/caja', 'table');
await shot(p, '06-caja-por-desarrollo.png', true);

await ir(p, '#/escrituracion', 'section');
await shot(p, '07-escrituracion.png');

// Extras de escritorio: recibo y reporte mensual
await ir(p, '#/compradores', 'h2');
await p.waitForTimeout(500);
await p.getByRole('button', { name: /^Ver recibo/ }).first().click();
await p.waitForSelector('[role=dialog]');
await p.waitForTimeout(300);
await shot(p, '08-recibo-imprimible.png');
await p.keyboard.press('Escape');

await ir(p, '#/cobranzas', 'table');
await p.getByRole('button', { name: /Reporte mensual/ }).click();
await p.waitForSelector('[role=dialog]');
await p.waitForTimeout(300);
await shot(p, '09-reporte-mensual.png');
await p.close();

// Celular
p = await nueva(390, 844);
await ir(p, '#/', 'h1');
await shot(p, 'movil-01-tablero.png');
await ir(p, '#/mapa?loteo=cs', 'svg [role=button]');
await shot(p, 'movil-02-mapa.png');
await ir(p, '#/cobranzas', 'table');
await shot(p, 'movil-03-cobranzas.png');
await p.close();

await browser.close();
if (errores.length) { console.log('ERRORES DE CONSOLA:\n' + [...new Set(errores)].join('\n')); process.exitCode = 0; } else console.log('Sin errores de consola');
