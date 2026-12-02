const { chromium } = require('playwright');
const fs = require('fs');
const ORANGE = '#C2410C',
  CREAM = '#FFFAF5';
// Pin in a 1024 box, scaled by s around the centre.
function pin({ fill, inner, mark, s = 1, dy = 0 }) {
  return `<g transform="translate(512 ${512 + dy}) scale(${s}) translate(-512 -512)">
    <path d="M512 150 C364 150 246 268 246 416 C246 612 512 874 512 874 C512 874 778 612 778 416 C778 268 660 150 512 150 Z" fill="${fill}"/>
    <circle cx="512" cy="416" r="150" fill="${inner}"/>
    <path d="M422 408 H602 A90 90 0 0 1 422 408 Z" fill="${mark}"/>
    <rect x="470" y="300" width="18" height="122" rx="9" transform="rotate(-18 479 361)" fill="${mark}"/>
    <rect x="516" y="292" width="18" height="130" rx="9" transform="rotate(-8 525 357)" fill="${mark}"/>
  </g>`;
}
const svgs = {
  'icon.png': [
    1024,
    `<rect width="1024" height="1024" fill="${ORANGE}"/>${pin({ fill: CREAM, inner: ORANGE, mark: CREAM, s: 0.78, dy: 20 })}`,
  ],
  'android-icon-foreground.png': [
    1024,
    pin({ fill: CREAM, inner: ORANGE, mark: CREAM, s: 0.66, dy: 14 }),
  ],
  'android-icon-background.png': [1024, `<rect width="1024" height="1024" fill="${ORANGE}"/>`],
  'android-icon-monochrome.png': [
    1024,
    `<defs><mask id="m">${pin({ fill: 'white', inner: 'black', mark: 'white', s: 0.66, dy: 14 })}</mask></defs><rect width="1024" height="1024" fill="white" mask="url(#m)"/>`,
  ],
  'splash-icon.png': [1024, pin({ fill: ORANGE, inner: CREAM, mark: ORANGE, s: 0.9 })],
  'splash-icon-dark.png': [
    1024,
    pin({ fill: '#FF8A4C', inner: '#14100E', mark: '#FF8A4C', s: 0.9 }),
  ],
  'favicon.png': [
    48,
    `<rect width="1024" height="1024" rx="200" fill="${ORANGE}"/>${pin({ fill: CREAM, inner: ORANGE, mark: CREAM, s: 0.85, dy: 20 })}`,
  ],
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, [size, body]] of Object.entries(svgs)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${body}</svg>`;
    fs.writeFileSync(name.replace('.png', '.svg'), svg);
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
    );
    await page.screenshot({
      path: name,
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    });
  }
  // Preview sheet
  await page.setViewportSize({ width: 1100, height: 400 });
  await page.setContent(`<html><body style="margin:0;display:flex;gap:20px;padding:20px;background:#888">
    <img src="data:image/png;base64,${fs.readFileSync('icon.png').toString('base64')}" width="240" height="240" style="border-radius:50px">
    <div style="width:240px;height:240px;border-radius:120px;overflow:hidden;background:${ORANGE}"><img src="data:image/png;base64,${fs.readFileSync('android-icon-foreground.png').toString('base64')}" width="240"></div>
    <div style="width:240px;height:240px;background:${CREAM}"><img src="data:image/png;base64,${fs.readFileSync('splash-icon.png').toString('base64')}" width="240"></div>
    <div style="width:240px;height:240px;background:#222"><img src="data:image/png;base64,${fs.readFileSync('android-icon-monochrome.png').toString('base64')}" width="240"></div>
    <img src="data:image/png;base64,${fs.readFileSync('favicon.png').toString('base64')}" width="48" height="48">
  </body></html>`);
  await page.screenshot({ path: 'preview.png' });
  await browser.close();
})();
