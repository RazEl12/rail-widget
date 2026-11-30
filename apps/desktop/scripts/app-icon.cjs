// Generates apps/desktop/build/icon.png (1024px app icon): node apps/desktop/scripts/app-icon.cjs apps/desktop/build
const { chromium } = require('playwright');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8cff"/><stop offset="1" stop-color="#0060df"/></linearGradient></defs>
<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#g)"/>
<g transform="translate(512 500) scale(34) translate(-8 -8)" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
<rect x="3.5" y="1.5" width="9" height="10" rx="2.5"/><rect x="5" y="3.5" width="6" height="3" rx="0.8" fill="#fff" stroke="none"/>
<circle cx="5.8" cy="9" r="0.95" fill="#fff" stroke="none"/><circle cx="10.2" cy="9" r="0.95" fill="#fff" stroke="none"/>
<path d="M5.5 11.5L4 14.5M10.5 11.5L12 14.5"/></g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await p.screenshot({ path: (process.argv[2] || 'build') + '/icon.png', omitBackground: true });
  await b.close();
})();
