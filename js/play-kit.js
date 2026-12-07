// Shared by the 63 game pages and the three play hubs (7 December 2026).
//
// Each game keeps its own rules inline and hands the end of a game to
// SDPlay.finish(): one result card for all 21 games, with the personal best,
// the day streak, a review of what was missed (so a lost life teaches
// something), Play again without reloading the page, and a share that says
// "copied" in the page instead of a browser alert.
//
// Scores stay in the player's browser, under the same sds_play_<game> keys the
// games have always used. Nothing is sent anywhere except the play_complete
// event the games already sent.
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
      loading: 'Loading the map...'
    },
    fr: {
      best: 'Ton record' + NB + ': {s}', newBest: 'Nouveau record' + NB + '!', streak: '{n} jours d’affilée',
      review: 'Revois tes erreurs', yours: 'Ta réponse' + NB + ': {x}', clicked: 'Tu as cliqué' + NB + ': {x}', skipped: 'Passé',
      missed: 'Il te manquait' + NB + ':', extra: 'Pas dans la liste' + NB + ':', perfect: 'Aucune erreur, un sans-faute.',
      order: 'Le bon ordre', groups: 'Les quatre groupes', pairs: 'Les paires confondues',
      copied: 'Résultat copié, colle-le où tu veux', again: 'Rejouer', share: 'Partager',
      hubBest: 'Ton record' + NB + ': {s}', hubProgress: 'Tu as joué à {n} jeux sur {N}.', hubAll: 'Tu as joué aux {N} jeux.',
      loading: 'Chargement de la carte...'
    },
    es: {
      best: 'Tu récord: {s}', newBest: '¡Nuevo récord!', streak: '{n} días seguidos',
      review: 'Repasa tus errores', yours: 'Tu respuesta: {x}', clicked: 'Hiciste clic en: {x}', skipped: 'Saltada',
      missed: 'Te faltaron:', extra: 'No están en la lista:', perfect: 'Sin errores, una ronda perfecta.',
      order: 'El orden correcto', groups: 'Los cuatro grupos', pairs: 'Las parejas que confundiste',
      copied: 'Resultado copiado, pégalo donde quieras', again: 'Jugar de nuevo', share: 'Compartir',
      hubBest: 'Tu récord: {s}', hubProgress: 'Has jugado {n} de {N} juegos.', hubAll: 'Has jugado los {N} juegos.',
      loading: 'Cargando el mapa...'
    }
  };
  var t = STR[lang] || STR.en;
  var KEY = 'sds_play_';
  var log = [];          // what the player missed in the game being played
  var kb = false;        // the last input came from the keyboard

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
    var std = log.filter(function (x) { return !x.group; });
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

  // o: root, score, total, T (the page's labels), slug, prefix, mode, won,
  //    rows [{t, note, ok, inline}], rowsTitle, reviewTitle
  function finish(o) {
    var root = o.root;
    if (!root || root._done) return;
    root._done = true;
    var LOCK = '.ab-choice,.order-controls button,#g-input,#g-submit,#g-skip,#g-shuffle,#g-clear';
    Array.prototype.forEach.call(document.querySelectorAll(LOCK), function (b) { b.disabled = true; });
    var score = o.score, total = o.total, T = o.T || {};
    var st = stars(score, total);
    var slug = o.slug || slugOf();
    var rec = record(slug, score, total, o.mode);
    try { if (window.gtag) window.gtag('event', 'play_complete', { game: slug, score: score, total: total, stars: st, mode: o.mode || 'default' }); } catch (e) {}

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

    var act = el('div', 'sdp-actions');
    var again = el('button', 'sdp-btn gold', T.tryAgain || t.again);
    again.type = 'button'; again.id = 'sdp-again';
    var sh = el('button', 'sdp-btn', T.share || t.share);
    sh.type = 'button'; sh.id = '_share';
    act.appendChild(again); act.appendChild(sh);
    root.appendChild(act);

    var review = reviewBlock(o);
    if (review) root.appendChild(review);
    else if (score >= total) root.appendChild(el('p', 'sdp-perfect', t.perfect));
    root.style.display = 'block';

    // The next-game offer and the rating are added by their own scripts as
    // children of the card: the review stays last, under them.
    if (review && window.MutationObserver) {
      if (root._sdpMo) root._sdpMo.disconnect();
      root._sdpMo = new MutationObserver(function () {
        if (review.parentNode === root && root.lastElementChild !== review) root.appendChild(review);
      });
      root._sdpMo.observe(root, { childList: true });
    }

    var name = o.name || ($('h1') ? $('h1').textContent.trim() : '');
    var text = (o.prefix ? o.prefix + ' ' : '') + name + ' ' + score + '/' + total + ' ' +
      '⭐⭐⭐'.slice(0, st) + '⬜⬜⬜'.slice(0, 3 - st) +
      ' https://statedoku.com' + location.pathname + '?utm_source=share&utm_medium=game';
    sh.addEventListener('click', function () { share(text); });
    again.addEventListener('click', function () {
      if (root._sdpMo) { root._sdpMo.disconnect(); root._sdpMo = null; }
      root._done = false;
      root.style.display = 'none';
      root.textContent = '';
      Array.prototype.forEach.call(document.querySelectorAll('#g-input,#g-submit,#g-skip,#g-shuffle,#g-clear'), function (b) { b.disabled = false; });
      log = [];
      var sb = startBtn();
      if (sb) sb.click();
      var wrap = $('.game-wrap, .pts-wrap, .ab-wrap');
      if (wrap && wrap.scrollIntoView) wrap.scrollIntoView({ block: 'start' });
      if (kb) { var f = $('.ab-choice, #g-input, .conn-cell, .match-item, .order-controls button'); if (f && f.focus) f.focus(); }
    });
    if (kb) again.focus();
    // On a phone the card often opens under the fold.
    try { root.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    showBest(o.mode, total);
  }

  // A miss, kept for the review: {q, qHtml, a, yours, clicked} or
  // {group: 'missed' | 'extra', a}. yours === null means skipped.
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

  // ---- Hubs: the player's best score on each card, and how many games played.
  function hub() {
    var cards = document.querySelectorAll('a.game-card[href*="/play/"]');
    if (!cards.length) return;
    var played = 0;
    Array.prototype.forEach.call(cards, function (c) {
      var rec = load(slugOf(c.getAttribute('href')));
      if (!rec || !(rec.plays || rec.best != null)) return;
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
  }

  function init() {
    hub();
    var sb = startBtn();
    if (!sb) return;
    // A new game starts with an empty review, whoever pressed Start.
    sb.addEventListener('click', function () { log = []; }, true);
    keys();
    var modeBtn = $('.pts-diff.active');
    showBest(modeBtn ? modeBtn.getAttribute('data-diff') : null, null);
    ['ab-feedback'].forEach(function (id) {
      var f = document.getElementById(id);
      if (f) { f.setAttribute('role', 'status'); f.setAttribute('aria-live', 'polite'); }
    });
    var r = document.getElementById('ab-result'); if (r) r.setAttribute('aria-live', 'polite');
  }

  window.SDPlay = { finish: finish, miss: miss, toast: toast, showBest: showBest, stars: stars, t: t, load: load, slug: slugOf };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
