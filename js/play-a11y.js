// Shared helpers for the 63 game pages under play/, fr/play/ and es/play/.
// Each game keeps its own logic inline; this only adds what every one of them
// lacked: keyboard access to map states and tiles, spoken feedback, and on
// phones some tolerance around the smallest states.
(function () {
  'use strict';
  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var MAP_LABEL = { en: 'Map of the United States', fr: 'Carte des États-Unis', es: 'Mapa de Estados Unidos' };
  // Second pass, 7 December 2026.
  // In the "click all the states that..." games the name of a state is not
  // the answer (the task is to say which named states belong to a set), so
  // there the states are named: each one is a button with its name and its
  // result, and a list of the fifty under the map plays the same game with
  // ordinary buttons. Place the State and State Silhouettes stay games for
  // the eye: naming a state or describing an outline would be the answer.
  // They say so to a screen reader instead of staying silent.
  var STR = {
    en: {
      keys: 'Arrow keys move from state to state, Enter or Space chooses one.',
      list: 'Play from a list of the states instead of the map', group: 'The 50 states',
      ok: 'correct', no: 'wrong', missed: 'missed',
      sight: 'This game is played by sight. The states on this map carry no name, because the name is the answer.',
      silh: 'The outline of a state, to recognise by sight. It has no description, because the description would be the answer.'
    },
    fr: {
      keys: 'Les flèches passent d’un État à l’autre, Entrée ou Espace en choisit un.',
      list: 'Jouer avec la liste des États plutôt qu’avec la carte', group: 'Les 50 États',
      ok: 'correct', no: 'erreur', missed: 'manqué',
      sight: 'Ce jeu se joue à l’œil. Les États de cette carte n’ont pas de nom, car le nom est la réponse.',
      silh: 'Le contour d’un État, à reconnaître à l’œil. Il n’a pas de description, car la description serait la réponse.'
    },
    es: {
      keys: 'Las flechas pasan de un estado a otro, Intro o Espacio elige uno.',
      list: 'Jugar con la lista de estados en lugar del mapa', group: 'Los 50 estados',
      ok: 'correcto', no: 'error', missed: 'faltaba',
      sight: 'Este juego se juega con la vista. Los estados de este mapa no llevan nombre, porque el nombre es la respuesta.',
      silh: 'El contorno de un estado, para reconocerlo con la vista. No tiene descripción, porque la descripción sería la respuesta.'
    }
  };
  var t = STR[lang] || STR.en;
  var kb = false;   // the last input came from the keyboard

  // Smallest first. On a 390px phone Rhode Island measured 4.7 x 6.7px and
  // Delaware 6.3 x 10.6px, too small to tap. A tap that lands in the water
  // within RADIUS px of one of these states counts for the smallest one there.
  // A tap on land always stays where it landed: letting small states reach
  // onto land took 30% of Massachusetts and Maryland away from them.
  var SMALL = ['RI', 'DE', 'CT', 'NJ', 'NH', 'VT', 'MA', 'MD'];
  var RADIUS = 10;

  function style() {
    if (document.getElementById('play-a11y-css')) return;
    var s = document.createElement('style');
    s.id = 'play-a11y-css';
    s.textContent =
      '#pts-map-wrap svg:focus,#pts-map-wrap svg path[data-usps]:focus{outline:none}' +
      // !important: the pages style the states with !important, which kept
      // the focused state looking like any other (second pass, 7 December).
      '#pts-map-wrap svg path[data-usps]:focus-visible{stroke:#0F2147!important;stroke-width:3.5px!important}' +
      '#pts-map-wrap svg path[data-usps]:focus-visible:not(.correct):not(.wrong):not(.target-reveal){fill:#BFDBFE!important}' +
      '.match-item:focus-visible,.conn-cell:focus-visible{outline:3px solid #0F2147;outline-offset:2px}';
    document.head.appendChild(s);
  }

  function rove(svg, p) {
    var cur = svg.querySelector('path[data-usps][tabindex="0"]');
    if (cur === p) return;
    if (cur) cur.setAttribute('tabindex', '-1');
    p.setAttribute('tabindex', '0');
  }
  // Centres of the states in map units, measured once.
  function centres(svg) {
    if (svg._centres) return svg._centres;
    var out = [], paths = svg.querySelectorAll('path[data-usps]');
    for (var i = 0; i < paths.length; i++) {
      try { var b = paths[i].getBBox(); out.push({ p: paths[i], x: b.x + b.width / 2, y: b.y + b.height / 2 }); } catch (e) {}
    }
    if (out.length === paths.length) svg._centres = out;
    return out;
  }
  // The nearest state in a direction: distance along the arrow, plus twice
  // the drift across it, so Right from Nevada is Utah and not Idaho. With
  // nothing on that side the focus wraps to the far end of the map, which
  // keeps every state within reach of the arrows (tested: all 50 from any).
  function neighbour(svg, p, dir) {
    var cs = centres(svg), me = null, best = null, bestCost = Infinity, far = null, farCost = Infinity, i;
    for (i = 0; i < cs.length; i++) if (cs[i].p === p) me = cs[i];
    if (!me) return null;
    for (i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c === me) continue;
      var along = (c.x - me.x) * dir[0] + (c.y - me.y) * dir[1];
      var across = Math.abs((c.x - me.x) * dir[1]) + Math.abs((c.y - me.y) * dir[0]);
      if (along > 0.5 && across <= along * 2.5) {
        var cost = along + 2 * across;
        if (cost < bestCost) { bestCost = cost; best = c; }
      }
      var wrap = along + 3 * across;   // the most negative: the far end, in line
      if (wrap < farCost) { farCost = wrap; far = c; }
    }
    return (best || far || me).p;
  }
  // Shown under the map the first time the keyboard reaches it.
  function hint(svg) {
    var wrap = svg.parentNode;
    if (!wrap || !wrap.parentNode || document.getElementById('sdp-kbhint')) return;
    var h = document.createElement('p');
    h.id = 'sdp-kbhint'; h.className = 'sdp-kbhint'; h.textContent = t.keys;
    wrap.parentNode.insertBefore(h, wrap.nextSibling);
  }
  function suffix(p) {
    return p.classList.contains('correct') ? t.ok : p.classList.contains('wrong') ? t.no :
      p.classList.contains('target-reveal') ? t.missed : '';
  }
  function set(el, k, v) { if (el.getAttribute(k) !== v) el.setAttribute(k, v); }
  // The "click all" games: every state gets its name and its result, on the
  // map and in a list of buttons under it. Runs again on every class change.
  function syncNames(svg) {
    var names = svg.__sdNames;
    var paths = svg.querySelectorAll('path[data-usps]');
    var wrap = svg.parentNode;
    var box = document.getElementById('sdp-states');
    if (!box && wrap && wrap.parentNode) {
      box = document.createElement('details');
      box.id = 'sdp-states'; box.className = 'sdp-states';
      var sm = document.createElement('summary'); sm.textContent = t.list;
      var grid = document.createElement('div');
      grid.className = 'sdp-states-grid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', t.group);
      var ids = [];
      for (var i = 0; i < paths.length; i++) ids.push(paths[i].getAttribute('data-usps'));
      ids.sort(function (a, b) { return String(names[a] || a).localeCompare(String(names[b] || b), lang); });
      ids.forEach(function (id) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('data-usps', id); b.textContent = names[id] || id;
        grid.appendChild(b);
      });
      grid.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button[data-usps]');
        if (!b || b.getAttribute('aria-disabled') === 'true') return;
        var p = svg.querySelector('path[data-usps="' + b.getAttribute('data-usps') + '"]');
        if (p) p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      box.appendChild(sm); box.appendChild(grid);
      var after = document.getElementById('sdp-kbhint') || wrap;
      after.parentNode.insertBefore(box, after.nextSibling);
    }
    for (var k = 0; k < paths.length; k++) {
      var p = paths[k], id = p.getAttribute('data-usps'), name = names[id] || id, sx = suffix(p);
      var label = sx ? name + ', ' + sx : name;
      var done = p.classList.contains('correct') || p.classList.contains('wrong');
      set(p, 'role', 'button');
      set(p, 'aria-label', label);
      set(p, 'aria-pressed', done ? 'true' : 'false');
      if (!box) continue;
      var b = box.querySelector('button[data-usps="' + id + '"]');
      if (!b) continue;
      var cls = p.classList.contains('correct') ? 'ok' : p.classList.contains('wrong') ? 'no' : p.classList.contains('target-reveal') ? 'missed' : '';
      if (b.className !== cls) b.className = cls;
      set(b, 'aria-label', label);
      set(b, 'aria-pressed', done ? 'true' : 'false');
      // Not the disabled attribute: a disabled button drops the focus.
      set(b, 'aria-disabled', done ? 'true' : 'false');
    }
  }
  // A game for the eye says so, once, to whoever cannot see it.
  function describe(el, text, id) {
    if (!el || document.getElementById(id)) return;
    var d = document.createElement('p');
    d.id = id; d.className = 'sdp-sr'; d.textContent = text;
    el.parentNode.insertBefore(d, el);
    el.setAttribute('aria-describedby', id);
  }

  function initMap(svg) {
    if (!svg || svg._a11y) return;
    svg._a11y = true;
    style();
    // role="img" hid every state from assistive technology and made the
    // focusable paths below invalid inside it.
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', MAP_LABEL[lang] || MAP_LABEL.en);
    // Chrome makes a clipped svg a tab stop of its own, an empty one here.
    svg.setAttribute('tabindex', '-1');
    var paths = svg.querySelectorAll('path[data-usps]');
    for (var i = 0; i < paths.length; i++) {
      // No accessible name on purpose: a name would give the answer away.
      // us-map.svg gives every state a <title>, which browsers show as a
      // tooltip on hover and screen readers read out: removed, so the map
      // games really play on a blank map (fact-check, 17 November 2026).
      var tt = paths[i].querySelectorAll('title');
      for (var j = 0; j < tt.length; j++) tt[j].remove();
      // One tab stop for the whole map (it was fifty): the arrow keys move
      // from a state to its neighbour in that direction.
      paths[i].setAttribute('tabindex', i === 0 ? '0' : '-1');
    }
    svg.addEventListener('keydown', function (e) {
      var p = e.target.closest && e.target.closest('path[data-usps]');
      if (!p) return;
      var dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (dir) {
        e.preventDefault();
        var n = neighbour(svg, p, dir);
        if (n) { rove(svg, n); n.focus(); }
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    svg.addEventListener('focusin', function (e) {
      var p = e.target.closest && e.target.closest('path[data-usps]');
      if (!p) return;
      rove(svg, p);
      if (kb) hint(svg);
    });
    svg.addEventListener('click', function (e) {
      if (!e.isTrusted) return;   // our own re-dispatch below
      var small = svg.getBoundingClientRect().width < 700 ||
        (window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
      if (!small || !document.elementsFromPoint) return;
      if (e.target.closest && e.target.closest('path[data-usps]')) return;
      var best = null, bestRank = SMALL.length;
      // Rings 2.5px apart: coarser sampling stepped right over a 4.7px state.
      var pts = [];
      for (var ring = 2.5; ring <= RADIUS; ring += 2.5) {
        for (var a = 0; a < 16; a++) {
          var t = a * Math.PI / 8;
          pts.push([ring * Math.cos(t), ring * Math.sin(t)]);
        }
      }
      for (var k = 0; k < pts.length; k++) {
        var els = document.elementsFromPoint(e.clientX + pts[k][0], e.clientY + pts[k][1]);
        for (var j = 0; j < els.length; j++) {
          var el = els[j];
          if (!el.getAttribute || !svg.contains(el)) continue;
          var r = SMALL.indexOf(el.getAttribute('data-usps'));
          if (r >= 0 && r < bestRank) { best = el; bestRank = r; }
        }
      }
      if (best) {
        e.stopPropagation();
        e.preventDefault();
        best.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
    }, true);
  }

  // Tiles in State Capitals Match and States Connections are divs. They get a
  // button role, a tab stop and Enter/Space, and say whether they are selected.
  function syncTile(el) {
    if (!el.hasAttribute('tabindex')) {
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
    }
    el.setAttribute('aria-pressed', el.classList.contains('selected') ? 'true' : 'false');
    if (el.classList.contains('paired')) el.setAttribute('aria-disabled', 'true');
  }

  function scan(root) {
    var tiles = (root || document).querySelectorAll('.match-item, .conn-cell');
    for (var i = 0; i < tiles.length; i++) syncTile(tiles[i]);
    var wrap = document.getElementById('pts-map-wrap');
    var svg = wrap && wrap.querySelector('svg');
    if (svg) {
      initMap(svg);
      if (svg.__sdNames) syncNames(svg);
      else describe(svg, t.sight, 'sdp-sight');
    }
    var silh = document.getElementById('g-silh');
    if (silh && !silh.hasAttribute('role')) {
      silh.setAttribute('role', 'img');
      silh.setAttribute('aria-label', t.silh);
    }
  }
  document.addEventListener('keydown', function () { kb = true; }, true);
  document.addEventListener('pointerdown', function () { kb = false; }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target.closest && e.target.closest('.match-item, .conn-cell');
    if (!t) return;
    e.preventDefault();
    t.click();
  });

  function start() {
    // Right, wrong, lives and the final score were never announced.
    ['g-feedback', 'pts-feedback'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); }
    });
    ['g-result', 'pts-result'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.setAttribute('aria-live', 'polite');
    });
    // The next question was never announced: after an answer a screen reader
    // heard the verdict, then the first button of a question it had not been
    // told. The card that holds the question is read whole when it changes.
    var q = document.querySelector('#g-prompt, #ab-code, #pts-target-name');
    if (q && q.parentNode) {
      q.parentNode.setAttribute('aria-live', 'polite');
      q.parentNode.setAttribute('aria-atomic', 'true');
    }
    scan();
    new MutationObserver(function () { scan(); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
