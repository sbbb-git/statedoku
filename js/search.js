// Site search (7 December 2026). The site had none: 661 pages behind a header
// with one link. config.js adds a search button to every header and loads this
// file on the first click; the 404 page loads it for its own search box.
//
// The index is data/search-<lang>.json, written by
// scripts/build-search-index.py from the indexable pages (address, H1, start
// of the description, type, and for a state its postal code, capital, largest
// city and its name in the other languages). Everything runs in the browser:
// nothing typed here is sent anywhere, and no third party is involved.
//
// SiteSearch.open()                     the dialog (header button, "/" key)
// SiteSearch.mount(input, list, status) the same search in a box on the page
window.SiteSearch = (() => {
  const lang = (document.documentElement.lang || 'en').slice(0, 2);
  const TEXT = {
    en: { label: 'Search Statedoku', ph: 'A state, a capital, a topic', close: 'Close search',
          none: 'No page matches. Try a state name, a capital or a topic.', sugg: 'Suggestions',
          one: '1 result', many: n => n + ' results', other: 'in English', fail: 'The search could not load. Check your connection and try again.',
          y: { state: 'State', sub: 'State', article: 'Guide', game: 'Game', region: 'Region', daily: 'Game' } },
    fr: { label: 'Rechercher sur Statedoku', ph: 'Un État, une capitale, un sujet', close: 'Fermer la recherche',
          none: "Aucune page ne correspond. Essayez un nom d'État, une capitale ou un sujet.", sugg: 'Suggestions',
          one: '1 résultat', many: n => n + ' résultats', other: 'en anglais', fail: "La recherche n'a pas pu se charger. Vérifiez votre connexion et réessayez.",
          y: { state: 'État', sub: 'État', article: 'Guide', game: 'Jeu', region: 'Région', daily: 'Jeu' } },
    es: { label: 'Buscar en Statedoku', ph: 'Un estado, una capital, un tema', close: 'Cerrar la búsqueda',
          none: 'Ninguna página coincide. Prueba con un estado, una capital o un tema.', sugg: 'Sugerencias',
          one: '1 resultado', many: n => n + ' resultados', other: 'en inglés', fail: 'La búsqueda no se pudo cargar. Revisa tu conexión e inténtalo de nuevo.',
          y: { state: 'Estado', sub: 'Estado', article: 'Guía', game: 'Juego', region: 'Región', daily: 'Juego' } },
  };
  const T = TEXT[lang] || TEXT.en;
  const L = TEXT[lang] ? lang : 'en';
  const pre = L === 'en' ? '' : '/' + L;
  // Shown before anything is typed. A path missing from the index is skipped.
  const SUGGEST = [pre + '/learn/states-and-capitals/', pre + '/learn/state-abbreviations/',
    L === 'fr' ? '/states/' : pre + '/states/', pre + '/play/', pre + '/'];
  // Words of a question that say nothing about the page wanted: "what state
  // is MO" must find Missouri, whose page never says "what" or "is".
  const STOP = new Set(('what which who where how many is are was the of a an in on for to and with us usa united america american state states ' +
    'quel quelle quels quelles combien est sont le la les de des du un une et aux etat etats unis ' +
    'que cual cuales cuantos es son el los las del uno y estado estados eeuu').split(' '));
  const BONUS = { state: 4, hub: 3, game: 2, article: 2, region: 2, daily: 1, sub: 0, page: 0 };
  const MAX = 8;

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  let index = null, loading = null;
  function load() {
    if (index) return Promise.resolve(index);
    if (!loading) {
      const v = (typeof CONFIG !== 'undefined' && CONFIG.DATA_VERSION) || '1';
      loading = fetch('/data/search-' + L + '.json?v=' + v)
        .then(r => { if (!r.ok) throw new Error('search index ' + r.status); return r.json(); })
        .then(rows => {
          index = rows.map(e => {
            const nt = norm(e.t);
            return { e, nt, tw: nt.split(' '), kw: e.k ? norm(e.k).split(' ') : [], dw: norm(e.d || '').split(' ') };
          });
          return index;
        })
        .catch(err => { loading = null; throw err; });
    }
    return loading;
  }

  function wordScore(r, t) {
    let best = 0;
    for (const w of r.tw) {
      if (w === t) { best = 12; break; }
      if (t.length > 2 && w.startsWith(t)) best = Math.max(best, 8);
    }
    for (const w of r.kw) {
      if (w === t) best = Math.max(best, 10);
      else if (t.length > 2 && w.startsWith(t)) best = Math.max(best, 6);
    }
    if (!best && t.length > 2 && r.nt.includes(t)) best = 3;
    if (!best) {
      for (const w of r.dw) {
        if (w === t) { best = 2; break; }
        if (t.length > 3 && w.startsWith(t)) best = 1;
      }
    }
    return best;
  }

  function search(query) {
    const q = norm(query);
    if (!q || !index) return [];
    const all = q.split(' ');
    let need = all.filter(t => !STOP.has(t));
    const extra = need.length ? all.filter(t => STOP.has(t)) : [];
    if (!need.length) need = all;
    const hits = [];
    for (const r of index) {
      let s = 0, ok = true;
      for (const t of need) {
        const w = wordScore(r, t);
        if (!w) { ok = false; break; }
        s += w;
      }
      if (!ok) continue;
      for (const t of extra) s += wordScore(r, t) * 0.25;
      if (r.nt === q) s += 15;
      s += (BONUS[r.e.y] || 0) - (r.e.x ? 1 : 0) - r.tw.length * 0.1;
      hits.push({ s, e: r.e });
    }
    // Fewer pages than the list can show hold every word ("texas food", "how
    // many states"): the pages holding some of them follow, below the others.
    if (hits.length < MAX && all.length > 1) {
      const seen = new Set(hits.map(h => h.e));
      for (const r of index) {
        if (seen.has(r.e)) continue;
        let s = 0;
        for (const t of all) s += wordScore(r, t) * (STOP.has(t) ? 0.5 : 1);
        if (s >= 6) hits.push({ s: s + (BONUS[r.e.y] || 0) - (r.e.x ? 1 : 0) - r.tw.length * 0.1 - 1000, e: r.e });
      }
    }
    hits.sort((a, b) => b.s - a.s || a.e.t.localeCompare(b.e.t));
    return hits.slice(0, MAX).map(h => h.e);
  }

  function style() {
    if (document.getElementById('sd-search-style')) return;
    const s = document.createElement('style');
    s.id = 'sd-search-style';
    s.textContent =
      '#sd-search{width:min(640px,calc(100vw - 16px));max-height:min(80vh,640px);margin:8px auto auto;padding:0;border:2px solid #0F2147;' +
      'border-radius:10px;background:#fff;color:#0A0A0A;font-family:Inter,system-ui,sans-serif;box-shadow:0 12px 40px rgba(15,33,71,.25);overflow:hidden}' +
      '#sd-search[open]{display:flex;flex-direction:column}' +
      '#sd-search::backdrop{background:rgba(15,33,71,.45)}' +
      '.sd-s-top{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 14px;border-bottom:1px solid #DCE2EA}' +
      '.sd-s-top svg{flex:0 0 auto;width:20px;height:20px;color:#475569}' +
      '.sd-s-in{flex:1;min-width:0;border:0;background:transparent;font:500 1.05rem/1.3 Inter,system-ui,sans-serif;color:#0A0A0A;padding:10px 4px;outline:0;-webkit-appearance:none;appearance:none}' +
      '.sd-s-in::-webkit-search-cancel-button{-webkit-appearance:none;display:none}' +
      '.sd-s-top:focus-within{box-shadow:inset 0 -3px 0 #F59E0B}' +
      '.sd-s-x{flex:0 0 auto;width:44px;height:44px;border:0;background:transparent;border-radius:8px;cursor:pointer;color:#0F2147;font:700 1.5rem/1 Inter,system-ui,sans-serif}' +
      '.sd-s-x:hover{background:#F1F5F9}.sd-s-x:focus-visible{outline:3px solid #F59E0B;outline-offset:-3px}' +
      '.sd-s-status{margin:0;padding:10px 16px 4px;font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#525252}' +
      '.sd-s-status:empty{display:none}' +
      '.sd-s-list{list-style:none;margin:0;padding:4px 8px 10px;overflow-y:auto;overscroll-behavior:contain}' +
      '.sd-s-list a{display:block;padding:10px 10px;border-radius:8px;text-decoration:none;color:#0A0A0A}' +
      '.sd-s-list a:hover,.sd-s-list a:focus{background:#F1F5F9;outline:0}' +
      '.sd-s-list a:focus-visible{box-shadow:inset 0 0 0 3px #F59E0B}' +
      '.sd-s-t{display:block;font-weight:700;color:#0F2147;font-size:1rem;line-height:1.3}' +
      '.sd-s-y{font-weight:600;color:#525252;font-size:.78rem;margin-left:8px;white-space:nowrap}' +
      '.sd-s-d{display:block;color:#525252;font-size:.86rem;line-height:1.4;margin-top:2px}' +
      '.sd-s-box{position:relative;text-align:left}' +
      '.sd-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}';
    document.head.appendChild(s);
  }

  function item(e) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = e.u;
    const t = document.createElement('span');
    t.className = 'sd-s-t';
    t.textContent = e.t;
    const tag = [T.y[e.y], e.x ? T.other : ''].filter(Boolean).join(', ');
    if (tag) {
      const y = document.createElement('span');
      y.className = 'sd-s-y';
      y.textContent = tag;
      t.appendChild(y);
    }
    a.appendChild(t);
    if (e.d) {
      const d = document.createElement('span');
      d.className = 'sd-s-d';
      d.textContent = e.d;
      a.appendChild(d);
    }
    li.appendChild(a);
    return li;
  }

  // Wires an input to a result list. Arrow keys move between the box and the
  // results, Enter in the box opens the first result.
  function mount(input, list, status, opts) {
    style();
    const suggest = !opts || opts.suggest !== false;
    let last = null;
    function render() {
      const q = input.value.trim();
      if (q === last) return;
      last = q;
      list.textContent = '';
      if (!index) return;
      if (!q) {
        const rows = suggest ? SUGGEST.map(u => index.find(r => r.e.u === u)).filter(Boolean).map(r => r.e) : [];
        status.textContent = rows.length ? T.sugg : '';
        rows.forEach(e => list.appendChild(item(e)));
        return;
      }
      const rows = search(q);
      status.textContent = rows.length === 0 ? T.none : rows.length === 1 ? T.one : T.many(rows.length);
      rows.forEach(e => list.appendChild(item(e)));
    }
    function ready() {
      load().then(() => { last = null; render(); }, () => { status.textContent = T.fail; });
    }
    input.addEventListener('focus', ready, { once: true });
    input.addEventListener('input', () => { if (index) render(); else ready(); });
    input.addEventListener('keydown', e => {
      const first = list.querySelector('a');
      if (e.key === 'ArrowDown' && first) { e.preventDefault(); first.focus(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (first && input.value.trim()) location.href = first.getAttribute('href'); }
    });
    list.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const links = [...list.querySelectorAll('a')];
      const i = links.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? links[i + 1] : (i === 0 ? input : links[i - 1]);
      if (next) next.focus();
    });
    return { refresh: ready };
  }

  let dialog = null;
  function open() {
    style();
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'sd-search';
      dialog.setAttribute('aria-label', T.label);
      const top = document.createElement('form');
      top.className = 'sd-s-top';
      top.setAttribute('role', 'search');
      top.addEventListener('submit', e => e.preventDefault());
      top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      const input = document.createElement('input');
      // Not type="search": there Escape empties the box before it closes the
      // dialog, so closing took two presses.
      input.type = 'text';
      input.setAttribute('role', 'searchbox');
      input.setAttribute('inputmode', 'search');
      input.className = 'sd-s-in';
      input.setAttribute('aria-label', T.label);
      input.placeholder = T.ph;
      input.autocomplete = 'off';
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('enterkeyhint', 'search');
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'sd-s-x';
      x.setAttribute('aria-label', T.close);
      x.textContent = '\u00D7';
      x.addEventListener('click', () => dialog.close());
      top.append(input, x);
      const status = document.createElement('p');
      status.className = 'sd-s-status';
      status.setAttribute('role', 'status');
      const list = document.createElement('ul');
      list.className = 'sd-s-list';
      dialog.append(top, status, list);
      // A click on the dimmed page around the box closes it.
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
      document.body.appendChild(dialog);
      dialog._input = input;
      mount(input, list, status);
    }
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    dialog._input.focus();
    dialog._input.select();
  }

  return { open, mount, load, search };
})();
