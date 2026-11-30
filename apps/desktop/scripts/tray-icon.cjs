// Generates the tray icons in apps/desktop/assets:
//   trayTemplate.png / @2x  macOS template (black on transparent; macOS recolours it)
//   tray.ico                Windows (white train on a blue square, 16-48 px, reads on light and dark taskbars)
//   tray.png                Linux (32 px, same drawing as Windows)
// Usage: node apps/desktop/scripts/tray-icon.cjs apps/desktop/assets   (needs Playwright with Chromium)
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(process.argv[2] || 'apps/desktop/assets');

const train = (color) => `
<rect x="3.5" y="1.5" width="9" height="10" rx="2.5" fill="none" stroke="${color}" stroke-width="1.5"/>
<rect x="5" y="3.5" width="6" height="3" rx="0.8" fill="${color}"/>
<circle cx="5.8" cy="9" r="0.95" fill="${color}"/><circle cx="10.2" cy="9" r="0.95" fill="${color}"/>
<path d="M5.5 11.5L4 14.5M10.5 11.5L12 14.5" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`;
const template = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">${train('#000')}</svg>`;
// Coloured: blue rounded square, white train scaled to fit inside.
const coloured = (px) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="${px}" height="${px}">
<rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#0a6cff"/>
<g transform="translate(8 8) scale(0.78) translate(-8 -8)">${train('#fff')}</g></svg>`;

async function render(b, svg, px) {
  const p = await b.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const buf = await p.screenshot({ omitBackground: true });
  await p.close();
  return buf;
}

/** ICO file with PNG-encoded images (supported since Windows Vista). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ px, buf }, i) => {
    const e = i * 16;
    dir.writeUInt8(px >= 256 ? 0 : px, e);
    dir.writeUInt8(px >= 256 ? 0 : px, e + 1);
    dir.writeUInt8(0, e + 2);
    dir.writeUInt8(0, e + 3);
    dir.writeUInt16LE(1, e + 4);
    dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(buf.length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.buf)]);
}

(async () => {
  const b = await chromium.launch();
  fs.writeFileSync(path.join(out, 'trayTemplate.png'), await render(b, template, 16));
  const p2 = await b.newPage({ viewport: { width: 16, height: 16 }, deviceScaleFactor: 2 });
  await p2.setContent(`<html><body style="margin:0;background:transparent">${template}</body></html>`);
  fs.writeFileSync(path.join(out, 'trayTemplate@2x.png'), await p2.screenshot({ omitBackground: true }));
  // Windows picks the size matching the display scaling: 16 (100%), 20 (125%), 24 (150%), 32 (200%)...
  const sizes = [16, 20, 24, 32, 40, 48];
  const pngs = [];
  for (const px of sizes) pngs.push({ px, buf: await render(b, coloured(px), px) });
  fs.writeFileSync(path.join(out, 'tray.ico'), ico(pngs));
  fs.writeFileSync(path.join(out, 'tray.png'), pngs.find((p) => p.px === 32).buf);
  await b.close();
  console.log('tray icons written to', out);
})();
