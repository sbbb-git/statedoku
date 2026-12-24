#!/usr/bin/env node
// The winter series (24 December 2026, the owner: "une série de Noël fin
// d'années hiver"): twenty animations, y01 to y20, one a day from Christmas
// Eve to 12 January, then the older list goes on. Scenes in anim.html.
// Facts: records from NOAA (scripts/data/noaa-state-climate-extremes.csv),
// populations from the Census file, statehood dates from the site's own page,
// places from the Census gazetteer (coordinates) and a second, independent
// check of every caption on 24 December 2026. Asserts below guard the figures.
//
//   node scripts/video/make-winter.cjs OUT [REGEXP]    # texts and frames
//   python3 scripts/video/render-anim.py OUT VOICE.onnx
//   node scripts/video/add-winter.cjs                  # into data/videos.json
const fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const { load, ROOT } = require('./data.cjs');
const OUT = process.argv[2], ONLY = process.argv[3], FPS = 30, rd = Math.PI / 180;
const csv = f => fs.readFileSync(path.join(ROOT, f), 'utf8').trim().split(/\r?\n/).map(l => [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map(m => m[1] ?? m[2]));
// The site's map is d3's AlbersUsa at 975 by 610.
function conic(p1, p2, rot, c, k, tx, ty) { const s1 = Math.sin(p1 * rd), n = (s1 + Math.sin(p2 * rd)) / 2, C = 1 + s1 * (2 * n - s1), r0 = Math.sqrt(C) / n;
  const f = (l, p) => { const r = Math.sqrt(C - 2 * n * Math.sin(p * rd)) / n; return [r * Math.sin(n * l * rd), r0 - r * Math.cos(n * l * rd)]; }, [cx, cy] = f(...c);
  return (lat, lon) => { const [x, y] = f(lon + rot, lat); return [tx + k * (x - cx), ty - k * (y - cy)]; }; }
const L48 = conic(29.5, 45.5, 96, [-.6, 38.7], 1300, 487.5, 305), AKP = conic(55, 65, 154, [-2, 58.5], 455, 487.5 - 399.1, 305 + 261.3);

(async () => {
  const D = await load(), S = Object.fromEntries(D.states.map(s => [s.id, s])), names = Object.fromEntries(D.states.map(s => [s.id, s.names.en])), idOf = Object.fromEntries(D.states.map(s => [s.names.en, s.id]));
  const place = (pl, id, lat, lon, fact, say) => { const [x, y] = (id === 'AK' ? AKP : L48)(lat, lon); return { place: pl, id, name: names[id], x, y, fact, say }; };
  // Records
  const rec = csv('scripts/data/noaa-state-climate-extremes.csv'), records = e => Object.fromEntries(rec.filter(r => r[1] === e && idOf[r[0]]).map(r => [idOf[r[0]], +r[2]]));
  const low = records('All-Time Minimum Temperature'), high = records('All-Time Maximum Temperature');
  assert.deepStrictEqual(Object.keys(low).filter(i => low[i] >= 0), ['HI']); assert.strictEqual(low.AK, -80); assert.strictEqual(Math.min(...Object.values(low)), -80); assert.strictEqual(low.HI, 12); assert.strictEqual(low.FL, -2); assert.strictEqual(low.MT, -70);
  assert.strictEqual(high.CA, 134); assert.strictEqual(Math.max(...Object.values(high)), 134); assert.deepStrictEqual(Object.keys(high).filter(i => high[i] === 100).sort(), ['AK', 'HI']); assert.strictEqual(Math.min(...Object.values(high)), 100); assert.strictEqual(high.AZ, 128);
  // Statehood
  const page = fs.readFileSync(path.join(ROOT, 'learn/states-by-statehood-year/index.html'), 'utf8').replace(/<[^>]*>/g, ' '), born = {};
  for (const m of page.matchAll(/\s(\d+)\s+([A-Z][A-Za-z ]+?)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+), (\d{4})/g)) if (idOf[m[2]]) born[idOf[m[2]]] = { m: m[3], d: +m[4], y: +m[5] };
  assert.strictEqual(Object.keys(born).length, 50);
  const month = (m, full, year) => Object.keys(born).filter(i => born[i].m === m).sort((a, b) => born[a].d - born[b].d).map(id => ({ ids: [id], top: `<small>${full.toUpperCase()} ${born[id].d}</small>${born[id].y}`, b1: names[id], b2: year === 2026 && born[id].d < 28 ? `${year - born[id].y} years old` : `turns ${year - born[id].y}`, voice: names[id] + '.' }));
  const dec = month('Dec', 'December', 2026), jan = month('Jan', 'January', 2027); assert.strictEqual(dec.length, 9); assert.strictEqual(jan.length, 7); assert.strictEqual(2026 - born.IA.y, 180); assert.strictEqual(born.IA.d, 28);
  // Zones: each state by the time zone of most of it
  const Z = { eastern: ['EASTERN TIME', 'The East.', 0], central: ['CENTRAL TIME', 'Central.', 60], mountain: ['MOUNTAIN TIME', 'The Mountains.', 120], pacific: ['PACIFIC TIME', 'The Pacific.', 180], alaska: ['ALASKA TIME', 'Alaska.', 240], hawaii: ['HAWAII TIME', 'And Hawaii!', 300] };
  const tz = Object.keys(Z).map(z => ({ z, ids: D.states.filter(s => s.timezone === z).map(s => s.id) })); assert.strictEqual(tz.reduce((a, x) => a + x.ids.length, 0), 50); assert(tz.every(x => x.ids.length));
  let c = 0; const mid = tz.map(x => { c += x.ids.length; return { ids: x.ids, clock: Z[x.z][2], b1: Z[x.z][0].replace(' TIME', ''), b2: c + (c === 1 ? ' state' : ' states') + ' in 2027', voice: Z[x.z][1] }; });
  // Half of the population
  const pop = csv('scripts/data/population/NST-EST2026-ALLDATA.csv'), H = pop[0], col = H.indexOf('POPESTIMATE2026'), nm = H.indexOf('NAME'); assert(col > 0 && nm > 0);
  const us = +pop.find(r => r[nm] === 'United States')[col], P = pop.filter(r => idOf[r[nm]]).map(r => ({ id: idOf[r[nm]], p: +r[col] })).sort((a, b) => b.p - a.p); assert.strictEqual(P.length, 50);
  let cum = 0; const half = []; for (const x of P) { cum += x.p; half.push({ ids: [x.id], top: `<small>STATE ${half.length + 1}</small>${names[x.id]}`, b1: Math.floor(100 * cum / us) + '%', b2: 'of the US population', voice: names[x.id] + '.' }); if (cum > us / 2) break; }
  assert.strictEqual(half.length, 9); assert.strictEqual(half[8].b1, '51%');
  // Rhode Islands, by land area (square miles, 2020 Census)
  const RI = 1033.9, fit = { TX: Math.floor(261267.9 / RI), AK: Math.floor(571022 / RI) }; assert.deepStrictEqual(fit, { TX: 252, AK: 552 });
  const st = a => a.map(id => ({ id, name: names[id] }));

  const V = [
    { key: 'santa-route', scene: 'santa', params: { names, zones: tz.map(x => ({ name: Z[x.z][0], ids: x.ids, voice: Z[x.z][1] })), hookTop: "SANTA'S ROUTE\nOVER 50 STATES", hookVoice: "Santa's route over all fifty states. Wait for yours.", sub: 'Wait for your state', endTop: 'MERRY\nCHRISTMAS!', endSub: 'Did you spot yours?', endVoice: 'Fifty out of fifty. Merry Christmas! Did you spot your state?' },
      post: "Santa's route tonight: all 50 states, one time zone after the other. Did you catch yours? #christmaseve #usa", yt: "Santa's route over all 50 states: wait for yours", tk: '#christmas #santa #usa #50states' },
    { key: 'christmas-places', scene: 'places', params: { snow: true, seed: 25, places: [place('Santa Claus', 'IN', 38.116, -86.927, 'There is one in Georgia too'), place('North Pole', 'AK', 64.753, -147.363, 'A city near Fairbanks'), place('Christmas', 'FL', 28.555, -80.991, 'East of Orlando'), place('Bethlehem', 'PA', 40.626, -75.368, 'They call it Christmas City')],
      hookTop: 'SANTA CLAUS IS\nA REAL TOWN', hookVoice: 'Santa Claus is a real town. But in which state?', hookBottom: '4 PLACES', hookSub: 'Name the state of each', ask: 'Which state is it in?', endTop: 'MERRY\nCHRISTMAS!', endBottom: 'HOW MANY?', endSub: 'Comment your score out of 4', endVoice: 'Merry Christmas from Statedoku! How many did you get?' },
      post: 'Santa Claus, North Pole, Christmas and Bethlehem are all real places in the US. Can you name the state of each? Merry Christmas! #christmas #geography', yt: 'Santa Claus is a real US town: which state is it in?', tk: '#christmas #merrychristmas #geography #usa' },
    { key: 'record-cold', scene: 'therm', params: { snow: true, temps: low, names, from: 15, to: -80, dur: 19, c1: '#BAE6FD', c2: '#1D4ED8', word: 'frozen', wait: 'Which state goes first?', hookTop: 'HOW COLD HAS\nYOUR STATE BEEN?', hookVoice: 'How cold has your state ever been?', hookBottom: 'FIND YOURS', hookSub: 'Official NOAA records', calls: [{ at: 11, text: 'Hawaii.' }, { at: -2, text: 'Florida!' }, { at: -58, text: 'Now the real cold.' }], endBottom: 'Alaska', endSub: 'Only Hawaii has no record below zero', endVoice: 'Alaska, eighty below. On record, only Hawaii has never gone below zero.' },
      post: 'Every state freezes at its all-time record low. Even Florida has been below zero. Only one state has no record of it. #weather #usa', yt: 'How cold has your state ever been? All 50 record lows', tk: '#weather #winter #cold #usa' },
    { key: 'snow-melts', scene: 'melt', params: { seed: 0, states: st(['MI', 'ME', 'CO']) }, post: 'Three states are buried under the snow. Name each one before it melts. The third one is sneaky. #winter #geography', yt: 'Name the state before the snow melts', tk: '#winter #snow #geography #quiz' },
    { key: 'december-states', scene: 'lights', params: { snow: true, gap: 1.8, steps: dec, hookTop: 'BORN IN\nDECEMBER', hookVoice: 'Nine states were born in December. Is yours?', hookBottom: '9 STATES', hookSub: 'joined the Union in December', endTop: 'HAPPY\nBIRTHDAY!', endBottom: '9 STATES', endSub: 'Which month is yours?', endVoice: 'Happy birthday to all nine. Which month is your state?' },
      post: 'Nine states joined the Union in December, and Iowa turns 180 on December 28. Is yours on the list? #ushistory #iowa', yt: '9 states have their birthday in December: is yours one?', tk: '#ushistory #december #usa #50states' },
    { key: 'winter-names', scene: 'places', params: { snow: true, seed: 31, places: [place('Snowflake', 'AZ', 34.521, -110.091, 'Named after Mr. Snow and Mr. Flake'), place('Frostproof', 'FL', 27.749, -81.526, 'Deep in citrus country'), place('Coldfoot', 'AK', 67.261, -150.07, 'North of the Arctic Circle'), place('Winter', 'WI', 45.822, -91.013, 'Named after a railroad man')],
      hookTop: 'SNOWFLAKE IS\nA REAL TOWN', hookVoice: 'Snowflake is a real town. But in which state?', hookBottom: '4 PLACES', hookSub: 'The coldest names on the map', ask: 'Which state is it in?', endTop: 'THE COLDEST\nNAMES', endBottom: 'HOW MANY?', endSub: 'Comment your score out of 4', endVoice: 'How many did you get? Snowflake fools everyone.' },
      post: 'Snowflake, Frostproof, Coldfoot and Winter are all real US places. The first one is not where you think. #winter #geography', yt: 'Snowflake is a real US town, and not where you think', tk: '#winter #snow #geography #funfacts' },
    { key: 'new-year-drops', scene: 'places', params: { snow: true, seed: 41, label: 'DROP', places: [place('A giant MoonPie', 'AL', 30.75, -88.05, 'Mobile'), place('A giant walleye', 'OH', 41.49, -82.95, 'Port Clinton'), place('A pickle', 'NC', 35.2, -78.066, 'Mount Olive, at 7 p.m.'), place('A big cheese', 'WI', 43.749, -88.02, 'Plymouth, at 10 p.m.')],
      hookTop: 'WHO DROPS A\nGIANT MOONPIE?', hookVoice: "New York drops a ball. Who drops a Moon Pie?", hookBottom: '4 DROPS', hookSub: "New Year's Eve, state by state", ask: 'Which state drops it?', endTop: 'HAPPY\nNEW YEAR!', endBottom: 'HOW MANY?', endSub: 'What does your town drop?', endVoice: 'How many did you get? Tell us what your town drops.' },
      post: "New York drops a ball. Other towns drop a MoonPie, a walleye, a pickle and a cheese. Can you name the states? #newyearseve #usa", yt: "Which state drops a giant MoonPie on New Year's Eve?", tk: '#newyearseve #newyear #usa #funfacts' },
    { key: 'midnight-crosses-america', scene: 'lights', params: { fire: true, clock: 'NEW YORK TIME', gap: 2.7, base: '#29457F', pal: ['#FBBF24', '#F59E0B', '#F87171', '#FBBF24', '#F59E0B', '#F87171'], steps: mid, hookTop: 'MIDNIGHT CROSSES\nAMERICA', hookVoice: 'Happy New Year! Watch midnight cross America.', hookBottom: '11:59 PM', hookSub: 'Each state by its main time zone', endTop: '2027', endCls: 'year', endBottom: '50 STATES', endSub: 'Hawaii is 5 hours after New York', endVoice: 'Five hours from New York to Hawaii. Happy twenty twenty seven!' },
      post: 'Midnight takes five hours to cross America, from New York to Hawaii. When does 2027 reach your state? Happy New Year! #happynewyear #2027', yt: 'Midnight crosses America: when does 2027 reach your state?', tk: '#happynewyear #2027 #newyear #usa' },
    { key: 'january-states', scene: 'lights', params: { snow: true, gap: 1.9, steps: jan, pal: ['#3B82F6', '#DC2626'], hookTop: 'BORN IN\nJANUARY', hookVoice: 'Seven states were born in January. Is yours?', hookBottom: '7 STATES', hookSub: 'joined the Union in January', endTop: 'HAPPY\nBIRTHDAY!', endBottom: '7 STATES', endSub: 'Which month is yours?', endVoice: 'Seven birthdays in one month. Which month is your state?' },
      post: 'New year, seven state birthdays. Georgia starts on January 2, and one of the seven only joined in 1959. #ushistory #newyear', yt: '7 states have their birthday in January: is yours one?', tk: '#ushistory #january #usa #50states' },
    { key: 'snow-melts-2', scene: 'melt', params: { seed: 40, states: st(['MN', 'NY', 'WY']) }, post: 'More snow, three more hidden states. How much of the map do you need to see? #winter #quiz', yt: 'Name the state before the snow melts (round 2)', tk: '#winter #snow #geography #quiz' },
    { key: 'winter-olympics', scene: 'places', params: { snow: true, seed: 52, label: 'WINTER GAMES', places: [{ ...place('1932 and 1980', 'NY', 44.05, -74.2, 'Lake Placid'), say: 'Nineteen thirty two, and nineteen eighty.' }, { ...place('1960', 'CA', 39.05, -120.6, 'Olympic Valley, near Lake Tahoe'), say: 'Nineteen sixty.' }, { ...place('2002 and 2034', 'UT', 40.6, -111.7, 'Salt Lake City'), say: 'Two thousand two, and twenty thirty four.' }],
      hookTop: 'ONLY 3 STATES\nEVER HOSTED', hookVoice: 'Only three states hosted the Winter Olympics.', hookBottom: '3 STATES', hookSub: 'Winter Olympics', ask: 'Which state hosted?', endTop: 'NEW YORK\nCALIFORNIA, UTAH', endBottom: 'ALL THREE?', endSub: 'Comment your score out of 3', endVoice: 'New York, California and Utah. Did you get all three?' },
      post: 'Only three states have ever hosted the Winter Olympics, and one of them will do it again in 2034. Which ones? #winterolympics #geography', yt: 'Only 3 US states have hosted the Winter Olympics', tk: '#winterolympics #olympics #usa #quiz' },
    { key: 'rhode-islands', scene: 'fit', params: { small: 'RI', label: 'RHODE ISLANDS IN', sub: 'Rhode Islands, by land area', states: [{ id: 'TX', name: 'Texas', n: fit.TX, dur: 6, voice: 'Two hundred and fifty two. Now Alaska.' }, { id: 'AK', name: 'Alaska', n: fit.AK, dur: 7, voice: 'Five hundred and fifty two!' }], hookTop: 'HOW MANY FIT\nIN TEXAS?', hookVoice: 'How many Rhode Islands fit in Texas?', endBottom: '552', endSub: 'Which state should we fill next?', endVoice: 'Which state should we fill next?' },
      post: 'How many Rhode Islands fit in Texas? Take a guess, then watch Alaska. Drawn to scale, by land area. #texas #maps', yt: 'How many Rhode Islands fit in Texas? (then Alaska)', tk: '#texas #alaska #maps #satisfying' },
    { key: 'odd-names', scene: 'places', params: { seed: 61, places: [place('Boring', 'OR', 45.431, -122.372, 'Paired with Dull, in Scotland'), place('Why', 'AZ', 32.259, -112.731, 'Two highways once met in a Y'), place('Truth or Consequences', 'NM', 33.238, -107.276, 'Renamed after a radio show'), place('Normal', 'IL', 40.52, -88.992, 'Named after a teachers school')],
      hookTop: 'BORING IS\nA REAL PLACE', hookVoice: 'Boring is a real place. But in which state?', hookBottom: '4 ODD NAMES', hookSub: 'All real, all on the map', ask: 'Which state is it in?', endTop: 'ALL REAL', endBottom: 'HOW MANY?', endSub: 'Know a stranger one? Comment it', endVoice: 'All four are real. Do you know a stranger one?' },
      post: 'Boring. Why. Normal. Truth or Consequences. Four real places in the US. Can you name the states? #geography #funfacts', yt: 'Boring is a real US place: which state is it in?', tk: '#geography #funfacts #usa #travel' },
    { key: 'half-of-america', scene: 'lights', params: { gap: 1.75, steps: half, pal: ['#F59E0B'], hookTop: 'HALF OF AMERICA\nLIVES HERE', hookVoice: 'How many states hold half of America?', hookBottom: '0%', hookSub: 'of the US population', endTop: 'JUST 9 STATES', endBottom: 'OVER HALF', endSub: 'Census Bureau, 2026 estimates', endVoice: 'Nine states. The other forty one share the rest.' },
      post: 'How many states does it take to hold half of the US population? Fewer than you think. New 2026 Census estimates. #maps #usa', yt: 'Half of America lives in just these states', tk: '#maps #usa #population #funfacts' },
    { key: 'snow-melts-3', scene: 'melt', params: { seed: 80, states: st(['ID', 'WI', 'NH']) }, post: 'The snow is melting on three more states. Call them before the card is clear. #snow #50states', yt: 'Name the state before the snow melts (round 3)', tk: '#winter #snow #50states #quiz' },
    { key: 'world-cities', scene: 'places', params: { seed: 71, label: 'CITY', places: [place('Paris', 'TX', 33.669, -95.547, 'The biggest US city named Paris'), place('Moscow', 'ID', 46.731, -116.95, 'Home of the University of Idaho'), place('Lima', 'OH', 40.741, -84.112, 'The biggest US city named Lima'), place('Venice', 'FL', 27.13, -82.33, 'A beach city on the Gulf')],
      hookTop: 'PARIS IS\nIN AMERICA', hookVoice: 'Paris is in America. But in which state?', hookBottom: '4 CITIES', hookSub: 'The biggest US city of each name', ask: 'Which state is it in?', endTop: 'NO PASSPORT\nNEEDED', endBottom: 'HOW MANY?', endSub: 'Comment your score out of 4', endVoice: 'No passport needed. How many did you get?' },
      post: 'You can visit Paris, Moscow, Lima and Venice without leaving the US. Which states are they in? #travel #geography', yt: 'Paris, Moscow, Lima and Venice are in the US: which states?', tk: '#travel #geography #usa #quiz' },
    { key: 'record-heat', scene: 'therm', params: { temps: high, names, from: 97, to: 134, dur: 17, c1: '#FDE68A', c2: '#B91C1C', word: 'reached', wait: 'Which state goes first?', hookTop: 'HOW HOT HAS\nYOUR STATE BEEN?', hookVoice: 'How hot has your state ever been?', hookBottom: 'FIND YOURS', hookSub: 'Official NOAA records', calls: [{ at: 100, text: 'Alaska and Hawaii, tied!' }, { at: 125, text: 'Nevada.' }, { at: 128, text: 'Arizona.' }], endBottom: 'California', endSub: 'Alaska and Hawaii tie at 100', endVoice: 'California, one hundred and thirty four. And Alaska ties with Hawaii.' },
      post: 'Every state lights up at its all-time record high. Alaska and Hawaii are tied, and the number is lower than you think. #weather #maps', yt: 'How hot has your state ever been? All 50 record highs', tk: '#weather #heat #maps #usa' },
    { key: 'food-names', scene: 'places', params: { seed: 85, places: [place('Chicken', 'AK', 64.088, -141.828, 'A gold rush town'), place('Toast', 'NC', 36.45, -80.635, 'Next to Mount Airy'), place('Pie Town', 'NM', 34.34, -108.177, 'It holds a pie festival'), place('Tea', 'SD', 43.456, -96.824, 'Near Sioux Falls')],
      hookTop: 'CHICKEN IS\nA REAL PLACE', hookVoice: 'Chicken is a real place. But in which state?', hookBottom: '4 TASTY NAMES', hookSub: 'All real, all on the map', ask: 'Which state is it in?', endTop: 'WHO IS\nHUNGRY?', endBottom: 'HOW MANY?', endSub: 'Comment your score out of 4', endVoice: 'Who is hungry? Tell us how many you got.' },
      post: 'Chicken, Toast, Pie Town and Tea: a full menu of real US places. Can you name the four states? #foodie #geography', yt: 'Chicken is a real US place: which state is it in?', tk: '#food #geography #usa #funfacts' },
    { key: 'snow-melts-4', scene: 'melt', params: { seed: 120, states: st(['VT', 'WA', 'MA']) }, post: 'Last snow of the series: three states, one thaw, no hints. The first one has a twin next door. #winter #maps', yt: 'Name the state before the snow melts (round 4)', tk: '#winter #snow #maps #quiz' },
    { key: 'odd-names-2', scene: 'places', params: { seed: 95, places: [place('No Name', 'CO', 39.56, -107.293, 'Off Interstate 70'), place('Accident', 'MD', 39.626, -79.32, 'In the mountains of western Maryland'), place('Tightwad', 'MO', 38.306, -93.542, 'Under 100 people'), place('Uncertain', 'TX', 32.701, -94.133, 'On Caddo Lake')],
      hookTop: 'THIS TOWN IS\nCALLED NO NAME', hookVoice: 'No Name is a real place. But in which state?', hookBottom: '4 ODD NAMES', hookSub: 'All real, round 2', ask: 'Which state is it in?', endTop: 'ALL REAL', endBottom: 'HOW MANY?', endSub: 'Which one would you move to?', endVoice: 'All four are real. Which one would you move to?' },
      post: 'No Name, Accident, Tightwad and Uncertain: real US places, round 2. Which one would you put on your mail? #funfacts #usa', yt: 'A US place called No Name: which state is it in?', tk: '#funfacts #geography #usa #travel' },
  ];
  assert.strictEqual(V.length, 20);
  const DASH = /[\u2010-\u2015\u2212]/;
  V.forEach((v, i) => { v.slug = `y${String(i + 1).padStart(2, '0')}-${v.key}`;
    if (v.scene === 'melt') v.params = { hookTop: 'NAME IT BEFORE\nTHE SNOW MELTS', hookVoice: 'Name the state before the snow melts.', endVoice: 'How many did you get before the end?', endBottom: 'HOW MANY?', endSub: 'Comment your score out of 3', ...v.params }; });
  const meta = V.map(v => { const body = v.post.replace(/(\s+#\w+)+\s*$/, ''), m = { slug: v.slug, format: v.scene, post: `${v.post} https://statedoku.com/?utm_source=x&utm_medium=video&utm_campaign=${v.key}`,
      tiktok: `${body}\n\nA new US map puzzle every day, free: link in bio.\n\n${v.tk}`,
      youtube: { title: v.yt, description: `${body}\n\nA new US map puzzle every day, free, no sign-up: statedoku.com (link on the channel page).\n\n#shorts ${v.tk.split(' ').slice(0, 2).join(' ')}` } };
    if (DASH.test(JSON.stringify(m) + JSON.stringify(v.params).replace(/"temps":\{[^}]*\}/, ''))) throw new Error('unicode dash in ' + v.slug);
    if (m.post.length > 280 || m.youtube.title.length > 100) throw new Error('text too long: ' + v.slug); return m; });
  for (const k of ['post', 'tiktok', 'slug']) assert.strictEqual(new Set(meta.map(m => m[k])).size, 20);
  fs.writeFileSync(path.join(__dirname, 'winter.json'), JSON.stringify(meta, null, 1) + '\n');
  if (!OUT) return console.log('20 texts written; pass OUT to render frames');
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo-mark-192.png')).toString('base64');
  const html = fs.readFileSync(path.join(__dirname, 'anim.html'), 'utf8').replace('LOGO', logo).replace('MAPSVG', fs.readFileSync(path.join(ROOT, 'data/us-map.svg'), 'utf8'));
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), todo = V.filter(v => !ONLY || new RegExp(ONLY).test(v.slug)), STILLS = process.env.STILLS; let qi = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (qi < todo.length) { const v = todo[qi++];
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: STILLS ? 1 / 3 : 2 / 3 });
    await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    const tl = await p.evaluate(([n, P]) => window.setup(n, P), [v.scene, v.params]), n = Math.ceil(tl.dur * FPS), dir = path.join(OUT, v.slug);
    if (STILLS) { for (let k = 0; k < 6; k++) { await p.evaluate(t => window.frame(t), [0, .16, .3, .5, .75, .985][k] * tl.dur); await p.screenshot({ path: path.join(OUT, `${v.slug}-${k}.png`) }); } console.log(v.slug, tl.dur.toFixed(1)); await p.close(); continue; }
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify({ ...tl, frames: n, fps: FPS }));
    for (let i = 0; i < n; i++) { await p.evaluate(t => window.frame(t), i / FPS); await p.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    console.log(v.slug, tl.dur.toFixed(1) + ' s', n, 'frames'); await p.close();
  } }));
  await b.close();
})();
