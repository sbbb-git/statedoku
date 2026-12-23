#!/usr/bin/env node
// Link-preview cards (1200 x 630) of the map and population articles: title and map.
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'), m = 'img/maps/';
const LIST = [
  ['og-us-map-en', 'Map of the United States', 'Names, capitals, abbreviations or blank. Free to print.', m + 'us/us-map-states-en.svg'],
  ['og-us-map-fr', 'Carte des États-Unis', 'Noms, capitales ou carte vierge. À imprimer gratuitement.', m + 'us/us-map-states-fr.svg'],
  ['og-us-map-es', 'Mapa de Estados Unidos', 'Con nombres, con capitales o en blanco. Gratis.', m + 'us/us-map-states-es.svg'],
  ['og-list-of-us-states', 'List of the 50 US states', 'Copy it, or download CSV, Excel or JSON', m + 'us/us-map-abbreviations-en.svg'],
  ['og-population-2026', 'US states by population 2026', 'Census Bureau estimates, December 2026', m + 'population-change-2026.svg'],
  ['og-population-change-2026', '17 states lost population in 2026', 'The most in one year since 1945', m + 'population-change-2026.svg'],
  ['og-house-seats-2030', 'House seats after the 2030 census', 'A projection for all 50 states', m + 'house-seats-2030-projection.svg'],
];
(async () => {
  const b = await chromium.launch(), logo = fs.readFileSync(path.join(root, 'logo-mark-192.png')).toString('base64');
  await Promise.all(LIST.map(async ([out, h, sub, img]) => {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
    await p.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;font-family:Inter,Arial,sans-serif;color:#0F2147;background:#fff;padding:36px 48px;display:flex;flex-direction:column}
      h1{font-size:54px;line-height:1.1;margin:0;font-weight:900;letter-spacing:-.02em}p{font-size:27px;margin:8px 0 0;color:#475569}.m{flex:1;min-height:0;display:flex;justify-content:center;padding-top:12px}.m svg{height:100%;width:auto;max-width:100%}
      .l{position:absolute;right:48px;bottom:30px;display:flex;align-items:center;gap:10px;font-size:26px;font-weight:900}.l img{height:40px}.l em{font-style:normal;color:#DC2626}</style>
      <h1>${h}</h1><p>${sub}</p><div class="m">${fs.readFileSync(path.join(root, img), 'utf8').replace(/<text[^>]*>statedoku\.com<\/text>/, '')}</div><div class="l"><img src="data:image/png;base64,${logo}"><span>State<em>doku</em></span></div>`);
    await p.screenshot({ path: path.join(root, 'og', out + '.png') });
  }));
  await b.close(); console.log(LIST.length, 'cards');
})();
