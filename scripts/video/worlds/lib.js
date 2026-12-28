// Shared by every world: maths and fonts only. No layout, no colour, no header:
// each video draws its own picture from scratch, so two videos never share a look.
const FONTS = { Inter: [500, 700, 900], Oswald: [500, 700], Caveat: [700], 'Patrick Hand': [400], 'Playfair Display': [900], 'Old Standard TT': [400, 700], UnifrakturCook: [700], 'DM Serif Display': [400], 'Bowlby One': [400], 'Courier Prime': [400, 700], 'Special Elite': [400], 'Archivo Black': [400], 'Space Mono': [700] };
const css = Object.entries(FONTS).flatMap(([n, ws]) => ws.map(w => `@font-face{font-family:'${n}';font-weight:${w};src:url(fonts/${n.toLowerCase().replace(/ /g, '-')}-latin-${w}-normal.woff2)}`)).join('');
document.head.insertAdjacentHTML('beforeend', `<style>${css}*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;position:relative}</style>`);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, d) => clamp((t - a) / d);
const eIO = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eOut = x => 1 - Math.pow(1 - clamp(x), 3);
const eBack = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const $ = s => document.querySelector(s);
