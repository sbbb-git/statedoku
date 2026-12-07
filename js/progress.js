// "Your progress" (7 December 2026). One panel for what this browser already
// keeps about its player: the daily grid's streak and results, the best
// score in each game, and what to play next. config.js loads this file the
// first time the panel is opened (the site menu, or the daily game's stats).
//
// It only reads. The daily game writes statedoku_v1_stats and one
// statedoku_v1_progress_<date> per grid (js/game.js); the games write
// sds_play_<slug> (js/play-kit.js). Nothing is written here, nothing is sent
// anywhere, and there is no page behind it: it is a dialog.
//
// The list of games is not typed here. It comes from the search index
// (data/search-<lang>.json, built by scripts/build-search-index.py from the
// indexable pages), so a game added, renamed or retired follows by itself.
//
// SDProgress.open()   the dialog
// SDProgress.read()   the figures it shows, for the tests
window.SDProgress = (() => {
  const lang = (document.documentElement.lang || 'en').slice(0, 2);
  const TEXT = {
    en: { title: 'Your progress', close: 'Close', daily: 'Daily grid', games: 'Games', next: 'Next',
          streak: 'Streak', best: 'Best streak', solved: 'Grids solved', played: 'Grids played',
          tWait: "Today's grid is waiting", tGo: "Today's grid is in progress: finish it", tWon: "Today's grid: solved", tLost: "Today's grid: not solved this time",
          untried: n => n === 1 ? '1 game you have not tried' : n + ' games you have not tried', tryIt: 'Try {name}',
          past: n => n === 1 ? '1 past grid still to play' : n + ' past grids still to play', archive: 'Open the archive',
          allDone: 'Everything is played. A new grid comes at midnight.',
          count: (n, N) => n >= N ? 'You have played all ' + N + ' games.' : 'You have played ' + n + ' of ' + N + ' games.',
          bestScore: 'Best: {s}', playedOnly: 'Played', never: 'Not played yet',
          empty: 'Nothing here yet. Play the grid of the day or a game, and your streak and best scores will show up here.',
          playToday: "Play today's grid", seeGames: 'See the games',
          gamesFail: 'The list of games could not load.',
          note: 'Kept in this browser only. Nothing here is sent anywhere.', home: '/', hub: '/play/', arch: '/archive/' },
    fr: { title: 'Ta progression', close: 'Fermer', daily: 'Grille du jour', games: 'Jeux', next: 'À suivre',
          streak: 'Série', best: 'Meilleure série', solved: 'Grilles réussies', played: 'Grilles jouées',
          tWait: "La grille du jour t'attend", tGo: 'La grille du jour est en cours : termine-la', tWon: 'Grille du jour : réussie', tLost: "Grille du jour : pas réussie cette fois",
          untried: n => n === 1 ? "1 jeu que tu n'as pas essayé" : n + " jeux que tu n'as pas essayés", tryIt: 'Essayer {name}',
          past: n => n === 1 ? '1 grille passée encore à jouer' : n + ' grilles passées encore à jouer', archive: 'Ouvrir les archives',
          allDone: 'Tout est joué. Une nouvelle grille arrive à minuit.',
          count: (n, N) => n >= N ? 'Tu as joué aux ' + N + ' jeux.' : 'Tu as joué à ' + n + ' jeux sur ' + N + '.',
          bestScore: 'Record : {s}', playedOnly: 'Joué', never: 'Pas encore joué',
          empty: 'Rien ici pour le moment. Joue la grille du jour ou un jeu : ta série et tes records apparaîtront ici.',
          playToday: 'Jouer la grille du jour', seeGames: 'Voir les jeux',
          gamesFail: "La liste des jeux n'a pas pu se charger.",
          note: "Conservé dans ce navigateur uniquement. Rien de ceci n'est envoyé ailleurs.", home: '/fr/', hub: '/fr/play/', arch: '/fr/archive/' },
    es: { title: 'Tu progreso', close: 'Cerrar', daily: 'Cuadrícula del día', games: 'Juegos', next: 'Siguiente',
          streak: 'Racha', best: 'Mejor racha', solved: 'Cuadrículas resueltas', played: 'Cuadrículas jugadas',
          tWait: 'La cuadrícula de hoy te espera', tGo: 'La cuadrícula de hoy está en curso: termínala', tWon: 'Cuadrícula de hoy: resuelta', tLost: 'Cuadrícula de hoy: esta vez no',
          untried: n => n === 1 ? '1 juego que no has probado' : n + ' juegos que no has probado', tryIt: 'Probar {name}',
          past: n => n === 1 ? '1 cuadrícula pasada por jugar' : n + ' cuadrículas pasadas por jugar', archive: 'Abrir el archivo',
          allDone: 'Todo está jugado. A medianoche llega una cuadrícula nueva.',
          count: (n, N) => n >= N ? 'Has jugado los ' + N + ' juegos.' : 'Has jugado ' + n + ' de ' + N + ' juegos.',
          bestScore: 'Récord: {s}', playedOnly: 'Jugado', never: 'Aún sin jugar',
          empty: 'Aún no hay nada aquí. Juega la cuadrícula del día o un juego: tu racha y tus récords aparecerán aquí.',
          playToday: 'Jugar la cuadrícula de hoy', seeGames: 'Ver los juegos',
          gamesFail: 'La lista de juegos no se pudo cargar.',
          note: 'Guardado solo en este navegador. Nada de esto se envía a ningún sitio.', home: '/es/', hub: '/es/play/', arch: '/es/archive/' },
  };
  const L = TEXT[lang] ? lang : 'en';
  const T = TEXT[L];
  const KEY = (typeof CONFIG !== 'undefined' && CONFIG.STORAGE_KEY) || 'statedoku_v1';
  const FIRST_GRID = '2026-06-01';

  // Storage may be blocked: every read answers null then, and the panel
  // shows its invitation.
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const json = k => { try { const v = JSON.parse(get(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  const keys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) out.push(k); } } catch (e) {} return out; };

  const p2 = n => (n < 10 ? '0' : '') + n;
  const dayStr = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const today = () => dayStr(new Date());
  // The day before a YYYY-MM-DD date, in UTC so no time zone can shift it.
  const dayBefore = ds => { const a = ds.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2] - 1)).toISOString().slice(0, 10); };

  // The daily grid, from the stats the game keeps and its saved grids.
  function daily() {
    const td = today();
    const s = json(KEY + '_stats') || {};
    const num = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
    const pre = KEY + '_progress_';
    let solved = 0, finished = 0, any = false;
    const done = {};
    keys().forEach(k => {
      if (k.indexOf(pre) !== 0) return;
      const ds = k.slice(pre.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || ds < FIRST_GRID || ds > td) return;
      const p = json(k);
      if (!p) return;
      any = true;
      if (p.solved) { solved++; finished++; done[ds] = 1; }
      else if (p.gameOver) { finished++; done[ds] = 1; }
    });
    // The streak is alive only if the last daily grid finished was today's
    // or yesterday's (the stored number is not reset when days are skipped).
    const alive = s.lastDate === td || s.lastDate === dayBefore(td);
    const t = json(pre + td);
    const moved = t && (num(t.errors) > 0 || !!t.hint || (Array.isArray(t.grid) && t.grid.some(r => Array.isArray(r) && r.some(Boolean))));
    let past = 0;
    for (let d = dayBefore(td), i = 0; d >= FIRST_GRID && i < 4000; d = dayBefore(d), i++) if (!done[d]) past++;
    return {
      streak: alive ? num(s.streak) : 0,
      best: Math.max(num(s.maxStreak), alive ? num(s.streak) : 0),
      // The game counts each date once; the saved grids are the fallback
      // when the stats are missing.
      solved: Math.max(num(s.won), solved),
      played: Math.max(num(s.played), finished),
      today: t && t.solved ? 'won' : t && t.gameOver ? 'lost' : moved ? 'progress' : 'none',
      past,
      any: any || num(s.played) > 0,
    };
  }

  // One game's record (js/play-kit.js): its best share of right answers, or
  // for a record written before the totals were kept, its best score.
  function gameRecord(slug) {
    const r = json('sds_play_' + slug);
    if (!r || !(r.plays || r.best != null || r.top)) return null;
    const top = r.top && Number.isFinite(r.top.s) && Number.isFinite(r.top.t) && r.top.t > 0 ? r.top : null;
    return { score: top ? top.s + '/' + top.t : (Number.isFinite(r.best) && r.best > 0 ? String(r.best) : '') };
  }

  // The games, from the search index: [{ slug, name, url }].
  let games = null, loading = null;
  function loadGames() {
    if (games) return Promise.resolve(games);
    if (!loading) {
      const v = (typeof CONFIG !== 'undefined' && CONFIG.DATA_VERSION) || '1';
      const re = new RegExp('^' + (L === 'en' ? '' : '/' + L) + '/play/([a-z0-9-]+)/$');
      loading = fetch('/data/search-' + L + '.json?v=' + v)
        .then(r => { if (!r.ok) throw new Error('index ' + r.status); return r.json(); })
        .then(rows => {
          games = rows.filter(e => e && e.y === 'game' && re.test(e.u)).map(e => ({ slug: e.u.match(re)[1], name: e.t, url: e.u }));
          if (!games.length) { games = null; throw new Error('no game'); }
          return games;
        })
        .catch(err => { loading = null; throw err; });
    }
    return loading;
  }

  function read() {
    const d = daily();
    const list = (games || []).map(g => Object.assign({ rec: gameRecord(g.slug) }, g));
    const playedGames = list.filter(g => g.rec).length;
    // Before the list has loaded, a record under any sds_play_ key still
    // says this player is not new.
    const anyGame = playedGames > 0 || keys().some(k => k.indexOf('sds_play_') === 0);
    return { daily: d, games: list, playedGames, empty: !d.any && d.today === 'none' && !anyGame };
  }

  function style() {
    if (document.getElementById('sd-progress-style')) return;
    const s = document.createElement('style');
    s.id = 'sd-progress-style';
    s.textContent =
      '#sd-progress{width:min(560px,calc(100vw - 16px));max-height:min(88dvh,720px);margin:auto;padding:0;border:2px solid #0F2147;border-radius:10px;' +
      'background:#fff;color:#1C232D;font-family:Inter,system-ui,sans-serif;box-shadow:0 12px 40px rgba(15,33,71,.25);overflow:hidden;text-align:left}' +
      '#sd-progress[open]{display:flex;flex-direction:column}' +
      '#sd-progress::backdrop{background:rgba(15,33,71,.45)}' +
      '.sd-pg-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 6px 6px 16px;border-bottom:1px solid #DCE2EA}' +
      '.sd-pg-top h2{margin:0;font:800 1.1rem/1.2 Inter,system-ui,sans-serif;color:#0F2147;letter-spacing:-.01em}' +
      '.sd-pg-x{flex:0 0 auto;width:44px;height:44px;border:0;background:transparent;border-radius:8px;cursor:pointer;color:#0F2147;font:700 1.5rem/1 Inter,system-ui,sans-serif}' +
      '.sd-pg-x:hover{background:#F1F5F9}' +
      '.sd-pg-x:focus-visible,.sd-pg-body a:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
      '.sd-pg-body{padding:14px 16px 16px;overflow-y:auto;overscroll-behavior:contain}' +
      '.sd-pg-body h3{margin:18px 0 8px;font:700 .72rem/1.2 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#525252}' +
      '.sd-pg-body h3:first-child{margin-top:0}' +
      '.sd-pg-body p{margin:0 0 10px;font-size:.92rem;line-height:1.5;color:#1C232D}' +
      '.sd-pg-body p a{color:#0F2147;font-weight:700}' +
      '.sd-pg-next{display:block;padding:12px 14px;border:2px solid #0F2147;border-radius:2px;background:#0F2147;color:#fff;text-decoration:none;font:700 .95rem/1.3 Inter,system-ui,sans-serif}' +
      '.sd-pg-next:hover{background:#1B2F5E}' +
      '.sd-pg-next small{display:block;margin-top:2px;font-weight:500;font-size:.82rem;color:#DCE2EA}' +
      '.sd-pg-next+.sd-pg-next{margin-top:8px;background:#fff;color:#0F2147}' +
      '.sd-pg-next+.sd-pg-next:hover{background:#EEF1F5}' +
      '.sd-pg-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:0 0 10px}' +
      '.sd-pg-tile{background:#F6F7F9;border:1px solid #DDE2EA;border-radius:2px;padding:10px 4px;text-align:center}' +
      '.sd-pg-tile b{display:block;font:800 1.35rem/1.1 Inter,system-ui,sans-serif;color:#0F2147;font-variant-numeric:tabular-nums}' +
      '.sd-pg-tile span{display:block;margin-top:4px;font-size:.68rem;font-weight:600;line-height:1.25;color:#525252}' +
      '@media (max-width:420px){.sd-pg-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '.sd-pg-list{list-style:none;margin:0;padding:0;border-top:1px solid #E5E5E5}' +
      '.sd-pg-list li{border-bottom:1px solid #E5E5E5}' +
      '.sd-pg-list a{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:10px 2px;text-decoration:none;color:#0F2147;font-weight:700;font-size:.92rem;line-height:1.3}' +
      '.sd-pg-list a:hover{background:#F6F7F9}' +
      '.sd-pg-list a span{flex:0 0 auto;font-weight:600;font-size:.8rem;color:#525252;font-variant-numeric:tabular-nums;text-align:right}' +
      '.sd-pg-list a.sd-pg-done span{color:#065F46}' +
      '.sd-pg-note{margin:14px 0 0!important;font-size:.78rem!important;color:#525252!important}';
    document.head.appendChild(s);
  }

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const nextLink = (href, text, sub) => { const a = el('a', 'sd-pg-next', text); a.href = href; if (sub) a.appendChild(el('small', null, sub)); return a; };

  function render(body, failed) {
    const r = read();
    body.textContent = '';
    if (r.empty) {
      // A first visit: an invitation, no row of zeros.
      body.appendChild(el('p', 'sd-pg-empty', T.empty));
      body.appendChild(nextLink(T.home, T.playToday));
      body.appendChild(nextLink(T.hub, T.seeGames));
      body.appendChild(el('p', 'sd-pg-note', T.note));
      return;
    }
    const d = r.daily;

    // What to play next, first.
    body.appendChild(el('h3', null, T.next));
    const untried = r.games.filter(g => !g.rec);
    if (d.today === 'none' || d.today === 'progress') body.appendChild(nextLink(T.home, d.today === 'progress' ? T.tGo : T.tWait));
    else if (untried.length) body.appendChild(nextLink(untried[0].url, T.untried(untried.length), T.tryIt.replace('{name}', untried[0].name)));
    else if (d.past > 0) body.appendChild(nextLink(T.arch, T.past(d.past), T.archive));
    else if (games) body.appendChild(el('p', null, T.allDone));
    else body.appendChild(nextLink(T.hub, T.seeGames));

    body.appendChild(el('h3', null, T.daily));
    const tiles = el('div', 'sd-pg-tiles');
    [[d.streak, T.streak], [d.best, T.best], [d.solved, T.solved], [d.played, T.played]].forEach(([n, label]) => {
      const t = el('div', 'sd-pg-tile');
      t.appendChild(el('b', null, String(n)));
      t.appendChild(el('span', null, label));
      tiles.appendChild(t);
    });
    body.appendChild(tiles);
    if (d.today === 'won' || d.today === 'lost') body.appendChild(el('p', null, d.today === 'won' ? T.tWon : T.tLost));
    if (d.past > 0 && (d.today === 'won' || d.today === 'lost')) {
      const p = el('p');
      const a = el('a', null, T.past(d.past));
      a.href = T.arch;
      p.appendChild(a);
      body.appendChild(p);
    }

    body.appendChild(el('h3', null, T.games));
    if (r.games.length) {
      body.appendChild(el('p', null, T.count(r.playedGames, r.games.length)));
      const ul = el('ul', 'sd-pg-list');
      // Played first, each group in the order of the index.
      r.games.filter(g => g.rec).concat(untried).forEach(g => {
        const li = el('li');
        const a = el('a', g.rec ? 'sd-pg-done' : null, g.name);
        a.href = g.url;
        a.appendChild(el('span', null, !g.rec ? T.never : g.rec.score ? T.bestScore.replace('{s}', g.rec.score) : T.playedOnly));
        li.appendChild(a);
        ul.appendChild(li);
      });
      body.appendChild(ul);
    } else if (failed) {
      const p = el('p', null, T.gamesFail + ' ');
      const a = el('a', null, T.seeGames);
      a.href = T.hub;
      p.appendChild(a);
      body.appendChild(p);
    }
    body.appendChild(el('p', 'sd-pg-note', T.note));
  }

  let dialog = null;
  function open() {
    style();
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'sd-progress';
      dialog.setAttribute('aria-labelledby', 'sd-pg-title');
      const top = el('div', 'sd-pg-top');
      const h = el('h2', null, T.title);
      h.id = 'sd-pg-title';
      const x = el('button', 'sd-pg-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', T.close);
      x.addEventListener('click', () => dialog.close());
      top.append(h, x);
      const body = el('div', 'sd-pg-body');
      dialog.append(top, body);
      // A click on the dimmed page around the box closes it.
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => { if (dialog._opener && document.contains(dialog._opener)) { try { dialog._opener.focus(); } catch (e) {} } });
      document.body.appendChild(dialog);
      dialog._body = body;
    }
    if (dialog.open) return;
    dialog._opener = document.activeElement;
    render(dialog._body, false);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    dialog._body.scrollTop = 0;
    // The games arrive a moment later; the figures already on screen stay.
    loadGames().then(() => { if (dialog.open) render(dialog._body, false); }, () => { if (dialog.open) render(dialog._body, true); });
  }

  return { open, read, loadGames };
})();
