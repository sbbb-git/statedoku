#!/usr/bin/env node
// PNG copies of the state maps, for downloads and link previews.
//   node scripts/maps/render-state-maps.cjs [outdir] [scale] [slug ...]
// Needs Playwright. Four browser pages work at once.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'), src = path.join(root, 'img/maps/states');
const out = path.resolve(process.argv[2] || src), scale = Number(process.argv[3] || 1.5), only = process.argv.slice(4);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const files = fs.readdirSync(src).filter(f => f.endsWith('.svg') && (!only.length || only.some(s => f === s + '-map.svg' || f === s + '-county-map.svg')));
  const b = await chromium.launch(); let i = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    const p = await (await b.newContext({ deviceScaleFactor: scale })).newPage();
    while (i < files.length) {
      const f = files[i++], svg = fs.readFileSync(path.join(src, f), 'utf8');
      const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
      await p.setViewportSize({ width: w, height: h });
      await p.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + svg);
      await p.screenshot({ path: path.join(out, f.replace('.svg', '.png')) });
    }
  }));
  await b.close(); console.log(files.length, 'maps rendered to', out);
})();
