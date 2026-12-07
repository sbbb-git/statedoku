// Shared by the 63 game pages and the three play hubs (7 December 2026).
//
// Each game keeps its own rules inline and hands the end of a game to
// SDPlay.finish(): one result card for all 21 games, with the personal best,
// the day streak, a review of what was missed (so a lost life teaches
// something), Play again without reloading the page, and a share that says
// "copied" in the page instead of a browser alert.
//
// Scores stay in the player's browser, under the same sds_play_<game> keys the
// games have always used.
//
// Retry (7 December 2026, second pass). A game that tags its misses with a
// key (SDPlay.miss({k: ...})) and passes retry: fn(keys) to finish() gets a
// "Retry the N you missed" button: a round made only of those items, with no
// lives, repeated until none is left ("All corrected") or the player stops.
// A retry round never touches the best score, the streak or the play count.
// States Connections and State Capitals Match pass no retry on purpose: a
// Connections board cannot be replayed in part, and a Match board only ends
// once every pair has been put right.
//
// Counting. play_start, play_complete and play_retry go to the site's own
// /api/events (D1): the game, the language, the mode, the score and where the
// visit came from as one coarse class. No cookie, no identifier, nothing kept
// in the browser for it. GA4 gets the same events only after consent: about
// one visitor in five, which is why the games were not counted before.
(function () {
  'use strict';
  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var NB = ' ';
  var STR = {
    en: {
      best: 'Your best: {s}', newBest: 'New personal best!', streak: '{n}-day streak',
      review: 'Review your mistakes', yours: 'You answered: {x}', clicked: 'You clicked: {x}', skipped: 'Skipped',
      missed: 'You missed:', extra: 'Not on the list:', perfect: 'No mistakes, a perfect round.',
      order: 'The right order', groups: 'The four groups', pairs: 'The pairs you mixed up',
      copied: 'Result copied, paste it anywhere', again: 'Play again', share: 'Share result',
      hubBest: 'Your best: {s}', hubProgress: 'You have played {n} of {N} games.', hubAll: 'You have played all {N} games.',
      loading: 'Loading the map...',
      retryN: 'Retry the {n} you missed', retry1: 'Retry the one you missed', chip: 'Retry: {n} to correct',
      allDone: 'All corrected', allDoneSub: 'Every answer you missed is now right.',
      corrected: '{c} of {n} corrected', left: '{k} left to correct.', left1: '1 left to correct.', newGame: 'New game',
      hubYours: 'Your games', hubLast: 'Last played', hubNew: 'Not played yet'
    },
    fr: {
      best: 'Ton record' + NB + ': {s}', newBest: 'Nouveau record' + NB + '!', streak: '{n} jours d’affilée',
      review: 'Revois tes erreurs', yours: 'Ta réponse' + NB + ': {x}', clicked: 'Tu as cliqué' + NB + ': {x}', skipped: 'Passé',
      missed: 'Il te manquait' + NB + ':', extra: 'Pas dans la liste' + NB + ':', perfect: 'Aucune erreur, un sans-faute.',
      order: 'Le bon ordre', groups: 'Les quatre groupes', pairs: 'Les paires confondues',
      copied: 'Résultat copié, colle-le où tu veux', again: 'Rejouer', share: 'Partager',
      hubBest: 'Ton record' + NB + ': {s}', hubProgress: 'Tu as joué à {n} jeux sur {N}.', hubAll: 'Tu as joué aux {N} jeux.',
      loading: 'Chargement de la carte...',
      retryN: 'Corrige tes {n} erreurs', retry1: 'Corrige ton erreur', chip: 'Correction' + NB + ': {n} à corriger',
      allDone: 'Tout est corrigé', allDoneSub: 'Tu as rattrapé toutes tes erreurs.',
      corrected: '{c} sur {n} corrigées', left: 'Il en reste {k} à corriger.', left1: 'Il en reste 1 à corriger.', newGame: 'Nouvelle partie',
      hubYours: 'Tes jeux', hubLast: 'Dernier jeu joué', hubNew: 'Pas encore joués'
    },
    es: {
      best: 'Tu récord: {s}', newBest: '¡Nuevo récord!', streak: '{n} días seguidos',
      review: 'Repasa tus errores', yours: 'Tu respuesta: {x}', clicked: 'Hiciste clic en: {x}', skipped: 'Saltada',
      missed: 'Te faltaron:', extra: 'No están en la lista:', perfect: 'Sin errores, una ronda perfecta.',
      order: 'El orden correcto', groups: 'Los cuatro grupos', pairs: 'Las parejas que confundiste',
      copied: 'Resultado copiado, pégalo donde quieras', again: 'Jugar de nuevo', share: 'Compartir',
      hubBest: 'Tu récord: {s}', hubProgress: 'Has jugado {n} de {N} juegos.', hubAll: 'Has jugado los {N} juegos.',
      loading: 'Cargando el mapa...',
      retryN: 'Corrige tus {n} errores', retry1: 'Corrige tu error', chip: 'Corrección: {n} por corregir',
      allDone: 'Todo corregido', allDoneSub: 'Has corregido todos tus errores.',
      corrected: '{c} de {n} corregidos', left: 'Quedan {k} por corregir.', left1: 'Queda 1 por corregir.', newGame: 'Nueva partida',
      hubYours: 'Tus juegos', hubLast: 'Último juego', hubNew: 'Aún sin jugar'
    }
  };
  var t = STR[lang] || STR.en;
  var KEY = 'sds_play_';
  var log = [];          // what the player missed in the game being played
  var kb = false;        // the last input came from the keyboard
  var rty = null;        // {round, n} while the round being played is a retry

  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function dayStr(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function today() { return dayStr(new Date()); }
  function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return dayStr(d); }
  function load(slug) {
    try { var v = JSON.parse(localStorage.getItem(KEY + slug) || 'null'); return v && typeof v === 'object' ? v : null; }
    catch (e) { return null; }
  }
  function save(slug, v) { try { localStorage.setItem(KEY + slug, JSON.stringify(v)); } catch (e) {} }
  function slugOf(path) {
    var parts = (path || location.pathname).split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  }
  function stars(s, n) { var p = n ? s / n : 0; return p >= 0.9 ? 3 : p >= 0.6 ? 2 : p >= 0.3 ? 1 : 0; }

  // Best score of a mode. Records written before this file only held the
  // best score, with no total: it is read as the default mode's.
  function bestOf(rec, mode, total) {
    if (!rec) return null;
    var m = rec.m && rec.m[mode || 'd'];
    if (m && m.t) return { b: m.b, t: m.t };
    if (!rec.m && (!mode || mode === 'd' || mode === 'normal') && rec.best > 0 && total && rec.best <= total) return { b: rec.best, t: total };
    return null;
  }
  // The streak counts days in a row with at least one finished game, on the
  // player's own calendar (it used the UTC date, so an evening game in the
  // Americas already belonged to the next day).
  function liveStreak(rec) {
    if (!rec || !rec.streak) return 0;
    return (rec.lastPlayed === today() || rec.lastPlayed === yesterday()) ? rec.streak : 0;
  }
  function record(slug, score, total, mode) {
    var prev = load(slug) || {};
    var old = bestOf(prev, mode, total);
    var td = today();
    var streak = prev.lastPlayed === td ? (prev.streak || 1) : prev.lastPlayed === yesterday() ? (prev.streak || 0) + 1 : 1;
    var m = prev.m || {};
    var key = mode || 'd';
    var nb = { b: Math.max(old ? old.b : 0, score), t: total };
    m[key] = nb;
    // top: the record the hub shows, the best share of right answers.
    var top = prev.top;
    if (!top || !top.t || score / total > top.s / top.t || (score / total === top.s / top.t && total > top.t)) top = { s: score, t: total };
    save(slug, { lastPlayed: td, streak: streak, best: Math.max(prev.best || 0, score), m: m, top: top, plays: (prev.plays || 0) + 1 });
    return { streak: streak, best: nb, newBest: score > 0 && (!old || score > old.b), first: !old };
  }

  function toast(msg) {
    var old = $('.sdp-toast'); if (old) old.remove();
    var d = el('div', 'sdp-toast', msg);
    d.setAttribute('role', 'status');
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 2600);
  }
  function share(text) {
    function copy() {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { toast(t.copied); }, function () { toast(text); });
          return;
        }
      } catch (e) {}
      toast(text);
    }
    try {
      if (navigator.share) { navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); return; }
    } catch (e) {}
    copy();
  }

  // ---- Counting, without a cookie -----------------------------------------
  // Where the visit came from, as one coarse class and never a URL: the same
  // classes js/analytics.js sends with the daily game's events.
  var SRC = (function () {
    try {
      var u = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
      if (u === 'share') return 'share';
      if (u.indexOf('pwa') === 0) return 'pwa';
      if (u === 'x' || u === 'tiktok' || u === 'youtube' || u === 'bluesky' || u === 'mastodon') return 'social';
      if (u) return 'other';
      if (!document.referrer) return 'direct';
      var r = new URL(document.referrer);
      if (r.hostname === location.hostname) {
        if (/^\/((fr|es)\/)?(archive\/)?$/.test(r.pathname)) return /archive\/$/.test(r.pathname) ? 'archive' : 'site';
        return 'guide';
      }
      var h = r.hostname.replace(/^www\./, '');
      if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai)$|^(copilot\.microsoft\.com|gemini\.google\.com)$/.test(h)) return 'ai';
      if (h === 'classroom.google.com') return 'classroom';
      if (/(listdle|alldle|dles|dailydle|playlin|dlelist|bestdle|dailygame|wordleverse|mapgame|seekdle|dlehunt)/.test(h)) return 'directory';
      if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|qwant|yandex|baidu|brave|startpage)\.[a-z.]+$/.test(h)) return 'search';
      if (/(^|\.)(t\.co|x\.com|twitter\.com|facebook\.com|instagram\.com|reddit\.com|tiktok\.com|bsky\.app|linkedin\.com|threads\.net|pinterest\.com)$/.test(h)) return 'social';
      return 'other';
    } catch (e) { return 'other'; }
  })();
  // The level being played: Place the State's four, Capitals Match's random board.
  function modeNow(m) {
    if (!m) {
      var b = $('.pts-diff.active, #g-modes .diff.active');
      m = b ? (b.getAttribute('data-diff') || b.getAttribute('data-mode')) : null;
    }
    return !m || m === 'd' || m === 'classic' ? 'default' : String(m);
  }
  function small(n) { return typeof n === 'number' && n >= 0 && n <= 100 && Math.floor(n) === n ? n : null; }
  // One short record to /api/events. It names the game, never the player.
  function send(type, d) {
    try {
      var body = JSON.stringify({
        event_type: type, game: d.game, lang: lang, mode: modeNow(d.mode),
        score: small(d.score), total: small(d.total), src: SRC
      });
      try {
        if (navigator.sendBeacon && navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))) return;
      } catch (e) {}
      fetch('/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true })
        .catch(function () {});
    } catch (e) {}
  }
  function ga(type, d) { try { if (typeof window.gtag === 'function') window.gtag('event', type, d); } catch (e) {} }

  function startBtn() { return $('#g-start, #pts-start, #ab-start'); }
  function panel() { return $('.game-panel, .pts-panel, .ab-panel'); }

  // "Your best: 12/15 . 3-day streak" under the counters, for a returning player.
  function showBest(mode, total) {
    var pn = panel(); if (!pn) return;
    var rec = load(slugOf());
    var line = $('.sdp-best');
    var b = bestOf(rec, mode, total || (rec && rec.m && rec.m[mode || 'd'] && rec.m[mode || 'd'].t));
    var st = liveStreak(rec);
    if (b && !(b.b > 0)) b = null;
    if (!b && st < 2) { if (line) line.remove(); return; }
    if (!line) { line = el('p', 'sdp-best'); pn.parentNode.insertBefore(line, pn.nextSibling); }
    line.textContent = '';
    if (b) {
      var parts = t.best.split('{s}');
      line.appendChild(document.createTextNode(parts[0]));
      line.appendChild(el('b', null, b.b + '/' + b.t));
      if (parts[1]) line.appendChild(document.createTextNode(parts[1]));
    }
    if (st >= 2) line.appendChild(document.createTextNode((b ? ' · ' : '') + t.streak.replace('{n}', st)));
  }

  function reviewBlock(o) {
    var box = el('div', 'sdp-review');
    var n = 0;
    // A miss that only carries a key (k) is there for the retry, not for the list.
    var std = log.filter(function (x) { return !x.group && (x.q || x.qHtml || x.a); });
    var missed = log.filter(function (x) { return x.group === 'missed'; });
    var extra = log.filter(function (x) { return x.group === 'extra'; });
    if (std.length || missed.length || extra.length) {
      box.appendChild(el('h3', null, o.reviewTitle ? (t[o.reviewTitle] || t.review) : t.review));
      n++;
    }
    if (missed.length) {
      var pm = el('p'); pm.appendChild(document.createTextNode(t.missed + ' '));
      pm.appendChild(el('b', null, missed.map(function (x) { return x.a; }).join(', ')));
      box.appendChild(pm);
    }
    if (extra.length) {
      var pe = el('p'); pe.appendChild(document.createTextNode(t.extra + ' '));
      pe.appendChild(el('b', null, extra.map(function (x) { return x.a; }).join(', ')));
      box.appendChild(pe);
    }
    if (std.length) {
      var ul = el('ul');
      std.forEach(function (x) {
        var li = el('li');
        if (x.qHtml) { var qs = el('span', 'qs'); qs.innerHTML = x.qHtml; qs.setAttribute('aria-hidden', 'true'); li.appendChild(qs); }
        if (x.q) li.appendChild(el('span', 'q', x.q));
        if (x.a) li.appendChild(el('span', 'a', x.a));
        if (x.yours) li.appendChild(el('span', 'y', (x.clicked ? t.clicked : t.yours).replace('{x}', x.yours)));
        else if (x.yours === null) li.appendChild(el('span', 'y', t.skipped));
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    if (o.rows && o.rows.length) {
      box.appendChild(el('h3', null, t[o.rowsTitle] || o.rowsTitle || ''));
      var ol = el('ol');
      o.rows.forEach(function (r) {
        var li = el('li', r.ok === true ? 'ok' : r.ok === false ? 'no' : '');
        if (r.ok === true || r.ok === false) { var mk = el('span', 'mk', r.ok ? '✓' : '✗'); mk.setAttribute('aria-hidden', 'true'); li.appendChild(mk); }
        li.appendChild(el('span', 't', r.t));
        if (r.note) li.appendChild(el('span', 'n' + (r.inline ? ' inline' : ''), r.note));
        ol.appendChild(li);
      });
      box.appendChild(ol);
      n++;
    }
    return n ? box : null;
  }

  // What a retry round would replay: the keys of the misses, each once.
  function missedKeys() {
    var seen = {}, out = [];
    log.forEach(function (x) {
      if (x.k == null) return;
      var id = typeof x.k + ':' + x.k;
      if (!seen[id]) { seen[id] = true; out.push(x.k); }
    });
    return out;
  }
  function retryLabel(n) { return n === 1 ? t.retry1 : t.retryN.replace('{n}', n); }
  // During a retry round the lives are hidden (there are none) and a line
  // above the counters says what the round is.
  function marker(n) {
    var lv = $('#g-lives, #pts-lives, #ab-lives');
    if (lv) {
      lv.hidden = !!n;
      var lb = lv.previousElementSibling;
      if (lb && lb.classList.contains('lbl')) lb.hidden = !!n;
    }
    var chip = $('.sdp-retry-chip');
    if (!n) { if (chip) chip.remove(); return; }
    var pn = panel(); if (!pn) return;
    if (!chip) { chip = el('p', 'sdp-retry-chip'); chip.setAttribute('role', 'status'); pn.parentNode.insertBefore(chip, pn); }
    chip.textContent = t.chip.replace('{n}', n);
  }
  function focusGame() {
    if (!kb) return;
    // In this order: the answers, then for a map the list of states when
    // it is open, else the map itself.
    var sels = ['.ab-choice', '#g-input', '.conn-cell', '.match-item', '.order-controls button:not([disabled])',
      '.sdp-states[open] button[aria-disabled="false"]', '#pts-map-wrap path[tabindex="0"]'];
    for (var i = 0; i < sels.length; i++) {
      var f = $(sels[i]);
      if (!f) continue;
      try { f.focus(); } catch (e) {}
      if (document.activeElement === f) return;
    }
  }
  // The card is emptied and the answer controls unlocked before a new round.
  function resetCard(root) {
    if (root._sdpMo) { root._sdpMo.disconnect(); root._sdpMo = null; }
    root._done = false;
    root.style.display = 'none';
    root.textContent = '';
    Array.prototype.forEach.call(document.querySelectorAll('#g-input,#g-submit,#g-skip,#g-shuffle,#g-clear'), function (b) { b.disabled = false; });
    log = [];
  }
  function toGame() {
    var wrap = $('.game-wrap, .pts-wrap, .ab-wrap');
    if (wrap && wrap.scrollIntoView) wrap.scrollIntoView({ block: 'start' });
    focusGame();
  }
  // Play again and New game: the Start button starts a normal game.
  function newGame(root) {
    resetCard(root);
    var sb = startBtn();
    if (sb) sb.click();
    toGame();
  }
  // Retry: the game is handed the keys of what was missed.
  function startRetry(o, keys, slug) {
    resetCard(o.root);
    rty = { round: rty ? rty.round + 1 : 1, n: keys.length };
    marker(keys.length);
    var d = { game: slug, mode: modeNow(o.mode), total: keys.length };
    send('play_retry', d);
    ga('play_retry', { game: slug, mode: d.mode, total: keys.length, round: rty.round });
    o.retry(keys.slice());
    toGame();
  }
  function retryBtn(o, keys, slug) {
    var b = el('button', 'sdp-btn gold', retryLabel(keys.length));
    b.type = 'button'; b.id = 'sdp-retry';
    b.addEventListener('click', function () { startRetry(o, keys, slug); });
    return b;
  }
  // The next-game offer and the rating are added by their own scripts as
  // children of the card: the review stays last, under them.
  function keepLast(root, review) {
    if (!review || !window.MutationObserver) return;
    if (root._sdpMo) root._sdpMo.disconnect();
    root._sdpMo = new MutationObserver(function () {
      if (review.parentNode === root && root.lastElementChild !== review) root.appendChild(review);
    });
    root._sdpMo.observe(root, { childList: true });
  }
  function reveal(root, btn) {
    root.style.display = 'block';
    if (kb && btn) btn.focus();
    // On a phone the card often opens under the fold.
    try { root.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }

  // The end of a retry round: how many of the misses are now right, and the
  // ones still wrong offered again. Nothing is recorded: the best score, the
  // streak and the play count belong to normal games.
  function retryCard(o, keys, slug) {
    var root = o.root, n = rty.n, left = Math.min(keys.length, n);
    root.textContent = '';
    root.appendChild(el('h2', null, left ? t.corrected.replace('{c}', n - left).replace('{n}', n) : t.allDone));
    root.appendChild(el('p', 'sdp-retry-sub' + (left ? '' : ' done'), left ? (left === 1 ? t.left1 : t.left.replace('{k}', left)) : t.allDoneSub));
    var act = el('div', 'sdp-actions');
    var again = el('button', 'sdp-btn' + (left ? ' line' : ' gold'), t.newGame);
    again.type = 'button'; again.id = 'sdp-again';
    again.addEventListener('click', function () { newGame(root); });
    var rb = left ? retryBtn(o, keys, slug) : null;
    if (rb) act.appendChild(rb);
    act.appendChild(again);
    root.appendChild(act);
    var review = left ? reviewBlock(o) : null;
    if (review) root.appendChild(review);
    keepLast(root, review);
    reveal(root, rb || again);
  }

  // o: root, score, total, T (the page's labels), slug, prefix, mode, won,
  //    rows [{t, note, ok, inline}], rowsTitle, reviewTitle,
  //    retry: function (keys) that starts a round made of the missed items
  function finish(o) {
    var root = o.root;
    if (!root || root._done) return;
    root._done = true;
    var LOCK = '.ab-choice,.order-controls button,#g-input,#g-submit,#g-skip,#g-shuffle,#g-clear';
    Array.prototype.forEach.call(document.querySelectorAll(LOCK), function (b) { b.disabled = true; });
    var score = o.score, total = o.total, T = o.T || {};
    var slug = o.slug || slugOf();
    var keys = typeof o.retry === 'function' ? missedKeys() : [];
    if (rty) { retryCard(o, keys, slug); return; }
    var st = stars(score, total);
    var rec = record(slug, score, total, o.mode);
    ga('play_complete', { game: slug, score: score, total: total, stars: st, mode: o.mode || 'default' });
    send('play_complete', { game: slug, mode: o.mode, score: score, total: total });

    var won = o.won != null ? o.won : score >= total * 0.3;
    root.textContent = '';
    root.appendChild(el('h2', null, won ? (T.wellDone || 'Well done!') : (T.gameOver || 'Game over')));
    var sc = el('div', 'sdp-score');
    sc.appendChild(el('strong', null, score + '/' + total));
    sc.appendChild(document.createTextNode(' (' + Math.round(score / total * 100) + '%)'));
    root.appendChild(sc);
    var sr = el('div', 'sdp-stars stars');
    sr.setAttribute('role', 'img');
    sr.setAttribute('aria-label', st + '/3');
    sr.appendChild(el('span', null, '★★★'.slice(0, st)));
    sr.appendChild(el('span', 'off', '☆☆☆'.slice(0, 3 - st)));
    root.appendChild(sr);

    var meta = el('p', 'sdp-meta');
    if (rec.newBest && !rec.first) meta.appendChild(el('span', 'new', t.newBest));
    else if (rec.best && rec.best.b > 0) meta.appendChild(document.createTextNode(t.best.replace('{s}', rec.best.b + '/' + rec.best.t)));
    if (rec.streak >= 2) meta.appendChild(document.createTextNode(' · ' + t.streak.replace('{n}', rec.streak)));
    if (meta.childNodes.length) root.appendChild(meta);

    // With something to correct, the retry is the first thing offered.
    var rb = keys.length ? retryBtn(o, keys, slug) : null;
    if (rb) { var ra = el('div', 'sdp-actions'); ra.appendChild(rb); root.appendChild(ra); }
    var act = el('div', 'sdp-actions' + (rb ? ' second' : ''));
    var again = el('button', 'sdp-btn ' + (rb ? 'line' : 'gold'), T.tryAgain || t.again);
    again.type = 'button'; again.id = 'sdp-again';
    var sh = el('button', 'sdp-btn', T.share || t.share);
    sh.type = 'button'; sh.id = '_share';
    act.appendChild(again); act.appendChild(sh);
    root.appendChild(act);

    var review = reviewBlock(o);
    if (review) root.appendChild(review);
    else if (score >= total) root.appendChild(el('p', 'sdp-perfect', t.perfect));
    keepLast(root, review);

    var name = o.name || ($('h1') ? $('h1').textContent.trim() : '');
    var text = (o.prefix ? o.prefix + ' ' : '') + name + ' ' + score + '/' + total + ' ' +
      '⭐⭐⭐'.slice(0, st) + '⬜⬜⬜'.slice(0, 3 - st) +
      ' https://statedoku.com' + location.pathname + '?utm_source=share&utm_medium=game';
    sh.addEventListener('click', function () { share(text); });
    again.addEventListener('click', function () { newGame(root); });
    reveal(root, rb || again);
    showBest(o.mode, total);
  }

  // A miss, kept for the review: {q, qHtml, a, yours, clicked} or
  // {group: 'missed' | 'extra', a}. yours === null means skipped.
  // k, when given, is what a retry round replays (see finish, retry).
  function miss(x) { if (x) log.push(x); }

  // ---- Keyboard: 1 to 4 pick an answer, and the focus follows the question.
  function keys() {
    document.addEventListener('keydown', function (e) {
      kb = true;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tg = e.target;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
      if (e.key >= '1' && e.key <= '4') {
        var ch = document.querySelectorAll('#g-choices .ab-choice, #ab-choices .ab-choice');
        var b = ch[+e.key - 1];
        if (b && !b.disabled) { e.preventDefault(); b.focus(); b.click(); }
      }
    });
    document.addEventListener('pointerdown', function () { kb = false; }, true);
    var box = $('#g-choices, #ab-choices');
    if (box && window.MutationObserver) {
      new MutationObserver(function () {
        if (!kb) return;
        var a = document.activeElement;
        if (a && a !== document.body && document.contains(a) && a.tagName !== 'BODY') return;
        var f = $('.ab-choice', box); if (f) f.focus();
      }).observe(box, { childList: true });
    }
  }

  // ---- Hubs: the player's best score on each card, how many games played,
  // and for a returning player a short row above the list: the game played
  // last, and a few of the games not played yet. All from the scores kept in
  // this browser; a first visit sees the hub as it is written.
  function hubRow(label, items) {
    var row = el('div', 'hub-next-row');
    row.appendChild(el('span', 'hub-next-lbl', label));
    var ul = el('ul');
    items.forEach(function (it) {
      var li = el('li'), a = el('a', null, it.title);
      a.href = it.href;
      if (it.best) a.appendChild(el('b', null, it.best));
      li.appendChild(a); ul.appendChild(li);
    });
    row.appendChild(ul);
    return row;
  }
  function hubNext(hero, done, fresh) {
    if (!hero || !done.length || $('.hub-next')) return;
    var box = el('section', 'hub-next');
    box.setAttribute('aria-label', t.hubYours);
    // The latest day played; among several games of that day, the one with
    // the most room left.
    done.sort(function (a, b) {
      return a.day < b.day ? 1 : a.day > b.day ? -1 : a.share - b.share;
    });
    box.appendChild(hubRow(t.hubLast, done.slice(0, 1)));
    if (fresh.length) {
      // One from each section in turn, six at most.
      var bySec = {}, order = [], pick = [];
      fresh.forEach(function (f) { if (!bySec[f.sec]) { bySec[f.sec] = []; order.push(f.sec); } bySec[f.sec].push(f); });
      for (var i = 0; pick.length < 6 && pick.length < fresh.length; i++) {
        var list = bySec[order[i % order.length]];
        if (list.length) pick.push(list.shift());
      }
      box.appendChild(hubRow(t.hubNew, pick));
    }
    hero.parentNode.insertBefore(box, hero.nextSibling);
  }
  function hub() {
    var cards = document.querySelectorAll('a.game-card[href*="/play/"]');
    if (!cards.length) return;
    var played = 0, done = [], fresh = [];
    Array.prototype.forEach.call(cards, function (c, i) {
      var rec = load(slugOf(c.getAttribute('href')));
      var tt = $('.gc-title', c);
      var item = { href: c.getAttribute('href'), title: tt ? tt.textContent.trim() : slugOf(c.getAttribute('href')), sec: c.getAttribute('data-group') || String(i) };
      if (!rec || !(rec.plays || rec.best != null)) { fresh.push(item); return; }
      item.day = rec.lastPlayed || '';
      item.share = rec.top && rec.top.t ? rec.top.s / rec.top.t : 0;
      if (rec.top && rec.top.t) item.best = rec.top.s + '/' + rec.top.t;
      done.push(item);
      played++;
      var top = rec.top;
      if (!top && !(rec.best > 0)) return;
      var b = el('span', 'gc-best');
      b.appendChild(document.createTextNode(t.hubBest.replace('{s}', top ? top.s + '/' + top.t : String(rec.best))));
      if (top) {
        var n = stars(top.s, top.t);
        var st = el('span', 'st'); st.setAttribute('aria-hidden', 'true');
        st.appendChild(document.createTextNode('★★★'.slice(0, n)));
        st.appendChild(el('span', 'off', '☆☆☆'.slice(0, 3 - n)));
        b.appendChild(st);
      }
      c.appendChild(b);
    });
    var hero = $('.hub-hero');
    if (played && hero) {
      var N = cards.length;
      var p = el('p', 'hub-progress', (played >= N ? t.hubAll : t.hubProgress).replace('{n}', played).replace('{N}', N));
      var bar = el('span', 'bar'); var i = el('i'); i.style.width = Math.round(played / N * 100) + '%';
      bar.appendChild(i); p.appendChild(bar);
      hero.appendChild(p);
    }
    hubNext(hero, done, fresh);
  }

  function init() {
    hub();
    var sb = startBtn();
    if (!sb) return;
    // A new game starts with an empty review, whoever pressed Start (the
    // player, Play again, or the first tap on a map), and is counted once.
    var lastStart = 0;
    sb.addEventListener('click', function () {
      log = [];
      if (rty) { rty = null; marker(0); }
      // Start hides itself: pressed from the keyboard, it took the focus
      // with it and the player had to tab down the page again.
      if (kb) setTimeout(function () {
        var a = document.activeElement;
        if (!a || a === document.body || a === sb || !a.getClientRects().length) focusGame();
      }, 0);
      var now = Date.now();
      if (now - lastStart < 1000) return;
      lastStart = now;
      send('play_start', { game: slugOf() });
    }, true);
    keys();
    var modeBtn = $('.pts-diff.active');
    showBest(modeBtn ? modeBtn.getAttribute('data-diff') : null, null);
    ['ab-feedback'].forEach(function (id) {
      var f = document.getElementById(id);
      if (f) { f.setAttribute('role', 'status'); f.setAttribute('aria-live', 'polite'); }
    });
    var r = document.getElementById('ab-result'); if (r) r.setAttribute('aria-live', 'polite');
  }

  window.SDPlay = { finish: finish, miss: miss, toast: toast, showBest: showBest, stars: stars, t: t, load: load, slug: slugOf,
    retrying: function () { return !!rty; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
