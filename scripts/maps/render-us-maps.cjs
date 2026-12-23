#!/usr/bin/env node
// PNG (2,236 px wide) and one-page landscape PDF of each whole-country map.
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const dir = path.resolve(__dirname, '../../img/maps/us');
(async () => {
  const b = await chromium.launch(); const files = fs.readdirSync(dir).filter(f => f.endsWith('.svg') && f.includes(process.argv[2] || ''));   // optional: part of a file name
  await Promise.all(files.map(async f => {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8'), title = svg.match(/<title[^>]*>([^<]*)/)[1];
    const p = await (await b.newContext({ deviceScaleFactor: 2, viewport: { width: 1118, height: 610 } })).newPage();
    await p.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:auto}</style>' + svg);
    await p.locator('svg').screenshot({ path: path.join(dir, f.replace('.svg', '.png')) });   // the time zone maps are taller
    await p.setContent(`<title>${title}</title><style>@page{size:11in 8.5in;margin:.4in}body{margin:0;font-family:Inter,Arial,sans-serif;color:#0F2147}h1{font-size:22px;margin:0 0 14px;text-align:center}svg{display:block;width:100%;height:auto}</style><h1>${title}</h1>` + svg);
    await p.pdf({ path: path.join(dir, f.replace('.svg', '.pdf')), preferCSSPageSize: true, printBackground: true });
  }));
  await b.close(); console.log(files.length, 'maps: PNG and PDF');
})();
