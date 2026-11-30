// Generates apps/desktop/assets/trayTemplate*.png: node apps/desktop/scripts/tray-icon.cjs apps/desktop/assets
// Front view of a train, black on transparent: a macOS "template" image (the system recolours it).
const { chromium } = require('playwright');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">
<rect x="3.5" y="1.5" width="9" height="10" rx="2.5" fill="none" stroke="#000" stroke-width="1.5"/>
<rect x="5" y="3.5" width="6" height="3" rx="0.8" fill="#000"/>
<circle cx="5.8" cy="9" r="0.95" fill="#000"/><circle cx="10.2" cy="9" r="0.95" fill="#000"/>
<path d="M5.5 11.5L4 14.5M10.5 11.5L12 14.5" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></svg>`;
(async () => {
  const b = await chromium.launch();
  for (const [scale, name] of [[1, 'trayTemplate.png'], [2, 'trayTemplate@2x.png']]) {
    const p = await b.newPage({ viewport: { width: 16, height: 16 }, deviceScaleFactor: scale });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await p.screenshot({ path: process.argv[2] + '/' + name, omitBackground: true });
  }
  await b.close();
})();
