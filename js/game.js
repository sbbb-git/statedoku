// ?date= only ever selects a puzzle date; anything that is not YYYY-MM-DD
// is ignored, so the value can never reach the page as markup.
function _dateParam() {
  const d = new URLSearchParams(location.search).get('date');
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  // A future grid is not shown before its day, except to the admin dev panel.
  const isAdmin = typeof Admin !== 'undefined' && Admin.isAuthenticated();
  if (d > Puzzle.getTodayStr() && !isAdmin) return null;
  // Before the first grid (1 June 2026) every date held the same pre-launch
  // preview, with a banner about a launch long past: show today's grid.
  if (d < '2026-06-01' && !isAdmin) return null;
  return d;
}

// localStorage can refuse to answer (cookies blocked, some private windows) or
// refuse to write (full). Until 7 December 2026 either one left the page on
// its loading placeholder for good. The game now keeps what it could not
// write in memory, so the visit can be played to the end; a full store first
// drops the cached grids, which are rebuilt from the date.
const Store = (() => {
  const mem = Object.create(null);
  function get(k) {
    if (k in mem) return mem[k];
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function set(k, v) {
    v = String(v);
    try { localStorage.setItem(k, v); delete mem[k]; return true; } catch (e) {}
    try {
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) {
        const n = localStorage.key(i);
        if (n && n.indexOf(CONFIG.STORAGE_KEY + '_puzzle_') === 0) drop.push(n);
      }
      if (drop.length) {
        drop.forEach(n => localStorage.removeItem(n));
        localStorage.setItem(k, v); delete mem[k];
        return true;
      }
    } catch (e) {}
    mem[k] = v;
    return false;
  }
  function del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }
  function keys() {
    const out = new Set(Object.keys(mem));
    try { for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (n) out.add(n); } } catch (e) {}
    return [...out];
  }
  function json(k, fallback) {
    try { const v = JSON.parse(get(k) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  return { get, set, del, keys, json };
})();

// The back button of an Android phone (and Escape) closes what is open, the
// picker or a dialog, instead of leaving the game: CloseWatcher, Chrome 126+.
// Nothing is pushed on the history, so no page view is ever counted for it.
// One thing is open at a time, so one watcher is enough.
const Back = (() => {
  let cur = null;
  function release() {
    if (!cur) return;
    const w = cur; cur = null;
    try { w.destroy(); } catch (e) {}
  }
  function watch(close) {
    release();
    if (typeof CloseWatcher !== 'function') return;
    try {
      const w = new CloseWatcher();
      w.onclose = () => { if (cur === w) cur = null; try { close(); } catch (e) {} };
      cur = w;
    } catch (e) {}
  }
  return { watch, release };
})();

const Game = (() => {

  // Nine cells, no givens, fifty candidate states. At three this was the
  // binding constraint on the whole game rather than a safety net: measured on
  // 22 September 2026, 649 losses against 97 wins all time, and 87% of the
  // players who reached an end reached the losing one. Of the fourteen who won
  // in the preceding thirty days, six won carrying two errors, one step from
  // death, and winning with three is impossible by construction.
  //
  // Five is a first move, not a final answer. Watch the solve rate in
  // audience-snapshots/ before moving it again. The error dots render from this
  // constant and no page copy names a number, so this line is the whole knob.
  const MAX_ERRORS = 5;

  let _puzzle     = null;
  let _states     = null;
  let _stateMap   = {};
  let _grid       = [[null,null,null],[null,null,null],[null,null,null]];
  let _selectedCell = null;
  let _solved     = false;
  let _gameOver   = false;
  let _startTime  = null;
  let _solveTime  = null;
  let _dateStr    = null;
  let _errors     = 0;
  let _gaveUp     = false;   // ended by Give up, not by five mistakes
  let _goldenFound = false;
  // One hint per grid (from 17 November 2026, owner's request after the 26% win
  // rate of early November): {r, c, id} of the cell it filled, or null.
  let _hint = null;
  let _wrongFlash = null;   // ends the flash after a wrong pick, if one is running
  // States already refused in a cell ("r,c" -> ids): the picker marks them so
  // the same wrong answer is not paid for twice.
  let _tried = {};
  // Time spent with the page in view, not time since the grid was first
  // opened: a grid begun in the morning and finished at night said 14 hours.
  let _activeMs = 0;
  let _activeFrom = null;
  // True when Puzzle.matches agrees with the nine cells of this grid, so a
  // wrong pick can be told which clue it misses (older grids may not agree).
  let _reasonOk = false;
  // What other players placed in each cell (/api/picks), once the game is over.
  let _picks = null;
  let _picksAsked = false;
  let _picksWaiting = false;
  let _noSync = false;      // dev panel "Solve": a state that is not saved
  let _completed = null;   // the answers shown in the empty cells after a loss
  const MIN_PLAYERS = 5;   // below this a percentage says nothing
  const FIRST_GRID = '2026-06-01';
  // True when the grid was the grid of the day when the page opened. A grid
  // begun at 23:58 and won at 00:02 is still that day's grid: it counts for
  // the streak of its own date (until 7 December 2026 it was filed as an
  // archive grid and the streak was lost).
  let _daily = false;
  let _loadDay = null;      // the player's date when the page opened
  let _dayTimer = null;
  let _started = false;     // init ran to the end once: listeners are in place

  const _progressKey = () => CONFIG.STORAGE_KEY + '_progress_' + _dateStr;
  const _home = () => ({ fr: '/fr/', es: '/es/' }[I18n.getLang()] || '/');

  // US flag SVG, official proportions (19:10), 13 stripes, 50 stars in 9 rows (6,5,6,5,6,5,6,5,6)
  function _buildFlagSVG() {
    const CANTON_W = 7.6, CANTON_H = 5.385;
    let stars = '';
    const counts = [6,5,6,5,6,5,6,5,6];
    counts.forEach((n, row) => {
      const y = CANTON_H * (row + 0.5) / 9; // 9 evenly-spaced rows within canton
      const stepX = CANTON_W / 12; // 12 half-steps wide
      for (let i = 0; i < n; i++) {
        // Odd rows (0,2,4...) → 6 stars at half-steps 1,3,5,7,9,11
        // Even rows (1,3,5...) → 5 stars at half-steps 2,4,6,8,10
        const halfStep = (row % 2 === 0) ? (i * 2 + 1) : (i * 2 + 2);
        const cx = stepX * halfStep;
        // 5-point star polygon, radius ~0.22
        const r = 0.22, ir = 0.09;
        const pts = [];
        for (let k = 0; k < 10; k++) {
          const angle = (Math.PI / 5) * k - Math.PI / 2;
          const rad = (k % 2 === 0) ? r : ir;
          pts.push(`${(cx + rad * Math.cos(angle)).toFixed(2)},${(y + rad * Math.sin(angle)).toFixed(2)}`);
        }
        stars += `<polygon points="${pts.join(' ')}"/>`;
      }
    });
    return `<svg class="us-flag" viewBox="0 0 19 10" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-label="USA flag" role="img">
      <rect width="19" height="10" fill="#B22234"/>
      <g fill="#fff">
        <rect y="0.77" width="19" height="0.77"/>
        <rect y="2.31" width="19" height="0.77"/>
        <rect y="3.85" width="19" height="0.77"/>
        <rect y="5.38" width="19" height="0.77"/>
        <rect y="6.92" width="19" height="0.77"/>
        <rect y="8.46" width="19" height="0.77"/>
      </g>
      <rect width="7.6" height="5.385" fill="#3C3B6E"/>
      <g fill="#fff">${stars}</g>
    </svg>`;
  }

  // Init 
  async function init(dateStr) {
    _loadDay = Puzzle.getTodayStr();
    _dateStr = dateStr || _loadDay;
    _daily   = _dateStr === _loadDay;
    // A failure here (no network, a file that did not arrive) is thrown to
    // the caller, which says so and offers to try again. The placeholder
    // used to stay for good, and the one message written into it was
    // invisible: its text is transparent.
    _states  = await Puzzle.loadStates();
    if (!Array.isArray(_states) || !_states.length) throw new Error('states');
    _states.forEach(s => { _stateMap[s.id] = s; });

    _puzzle = await Puzzle.getPuzzle(_dateStr);
    if (!_puzzle) throw new Error('puzzle');

    _loadProgress();
    _reasonOk = _checkReasons();
    _render();
    _setupDelegation();
    _bindConstraintHelp();
    _startTime = _startTime || Date.now();
    _clockRun(!document.hidden);
    document.addEventListener('visibilitychange', () => {
      _clockRun(!document.hidden);
      if (document.hidden) _saveClock();
      else { _syncFromStorage(); _checkDay(); }
    });
    window.addEventListener('pagehide', _saveClock);
    // The same grid open in two tabs: each follows what the other saves.
    window.addEventListener('storage', e => {
      if (e.key === _progressKey()) _syncFromStorage();
      else if (e.key === CONFIG.STORAGE_KEY + '_stats') {
        const m = document.getElementById('stats-modal');
        if (m && m.classList.contains('open')) _renderStats();
      }
    });
    window.addEventListener('pageshow', e => { if (e.persisted) { _syncFromStorage(); _checkDay(); } });
    window.addEventListener('focus', _checkDay);
    _dayTimer = setInterval(_checkDay, 20000);
    _started = true;
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', _fitPanelToKeyboard);
      window.visualViewport.addEventListener('scroll', _fitPanelToKeyboard);
    }
    document.getElementById('loading').style.display = 'none';
    document.getElementById('game-wrap').style.display = 'flex';
    _updateDateDisplay();
    _updateScore();

    // Analytics: track puzzle_start (deduped per device per date)
    if (typeof Analytics !== 'undefined') {
      Analytics.track('puzzle_start', { puzzle_date: _dateStr });
    }

    // First-time onboarding tooltip (dismisses on first cell tap or after 8s)
    _maybeShowFirstTimeTooltip();

    // The "Stats" shortcut of the installed app (manifest.json) opens here.
    try {
      if (new URLSearchParams(location.search).get('stats') === '1' && !document.querySelector('.modal.open')) showStats();
    } catch (e) {}
  }

  // First visit: the rules open once, the way Metrodoku greets a new player,
  // instead of a floating "tap a cell" hint.
  function _maybeShowFirstTimeTooltip() {
    const KEY = 'statedoku_onboarded_v1';
    try { if (localStorage.getItem(KEY)) return; localStorage.setItem(KEY, '1'); } catch (e) { return; }
    if (_solved || _gameOver) return;
    showHowToPlay();
  }

  // The day changes while the page is open (a tab kept overnight, a game
  // played across midnight). An untouched grid of yesterday is replaced by
  // today's; a grid being played stays, stops calling itself today's and
  // offers the new one in a line under it; a finished one offers it in its
  // result card.
  function _checkDay() {
    if (!_puzzle || !_daily) return;
    const today = Puzzle.getTodayStr();
    if (today === _loadDay) return;
    const over = _solved || _gameOver;
    if (!over && !_hasMoved()) {
      // Not while a dialog or the picker is open: the next check will do it.
      const panel = document.getElementById('search-panel');
      if (document.querySelector('.modal.open, dialog[open]') || (panel && panel.classList.contains('open'))) return;
      if (navigator.onLine === false) return;   // offline: keep the grid on screen
      clearInterval(_dayTimer);
      location.replace(_home());
      return;
    }
    _loadDay = today;
    _updateDateDisplay();
    if (over) { _renderNext(_solved ? 'solved' : 'gameover'); return; }
    if (document.getElementById('newday')) return;
    const row = document.querySelector('.under-grid');
    if (!row) return;
    const p = document.createElement('p');
    p.id = 'newday';
    p.className = 'newday';
    const a = document.createElement('a');
    a.href = _home();
    a.textContent = I18n.t('next_grid_ready');
    p.appendChild(a);
    row.insertAdjacentElement('afterend', p);
  }

  function _updateDateDisplay() {
    const el = document.getElementById('puzzle-date');
    if (!el) return;
    if (_puzzle && _puzzle._preview) {
      // Banner above grid already says "Preview: Day #1 drops Monday June 1".
      // Score bar stays clean, hide the date label entirely during preview.
      el.textContent = '';
      _showPreviewBanner();
      return;
    }
    const d = new Date(_dateStr + 'T00:00:00');
    const lang   = I18n.getLang();
    const locale = lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-US';
    const opts   = { weekday:'long', month:'long', day:'numeric' };
    const txt = d.toLocaleDateString(locale, opts);
    el.textContent = txt.charAt(0).toUpperCase() + txt.slice(1);
    const label = document.getElementById('day-label');
    // Yesterday's grid says so: it is what a grid played across midnight
    // becomes, and the grid most often opened from the archive.
    const today = Puzzle.getTodayStr();
    if (label) label.textContent = I18n.t(_dateStr === today ? 'todays_grid' : _dateStr === _dayBefore(today) ? 'yesterdays_grid' : 'archive_grid');
  }

  function _hasMoved() { return _errors > 0 || !!_hint || _grid.flat().some(Boolean); }

  // Before the first move the grid says what to do: a plus in each empty cell
  // and one short line where Give up will be. Both go with the first pick.
  // On 5 December 2026 a quarter of the players who saw the grid never made a
  // move, and the only button under it offered to give up.
  function _syncGiveUp() {
    const over = _solved || _gameOver;
    const fresh = !over && !_hasMoved();
    const gu = document.getElementById('btn-giveup');
    if (gu) gu.hidden = over || fresh;
    const wrap = document.getElementById('game-wrap');
    if (wrap) { wrap.classList.toggle('fresh', fresh); wrap.classList.toggle('over', over); }
    let cue = document.getElementById('start-cue');
    if (fresh && !cue) {
      const row = document.querySelector('.under-grid');
      if (row) {
        cue = document.createElement('p');
        cue.id = 'start-cue';
        cue.className = 'start-cue';
        row.insertBefore(cue, row.firstChild);
      }
    }
    if (cue) { cue.textContent = I18n.t('start_cue'); cue.hidden = !fresh; }
  }

  // The clock runs while the page is in view and the game is on.
  function _clockRun(on) {
    if (on && !_activeFrom && !_solved && !_gameOver) _activeFrom = Date.now();
    else if (!on && _activeFrom) { _activeMs += Date.now() - _activeFrom; _activeFrom = null; }
  }
  function _elapsedMs() { return _activeMs + (_activeFrom ? Date.now() - _activeFrom : 0); }

  // When the page is hidden or left, only the time played is written, and
  // only if the saved game is still the one on screen: the same grid open in
  // a second tab may have moved on, and must not be overwritten from here.
  function _saveClock() {
    if (_solved || _gameOver || !_hasMoved()) return;
    try {
      const d = Store.json(_progressKey(), null);
      if (!d || d.solved || d.gameOver || (d.errors || 0) !== _errors || JSON.stringify(d.grid) !== JSON.stringify(_grid)) return;
      const mine = Math.round(_elapsedMs());
      if ((d.activeMs || 0) >= mine) return;
      d.activeMs = mine;
      Store.set(_progressKey(), JSON.stringify(d));
    } catch (e) {}
  }
  function _elapsedSec() { return Math.floor(_elapsedMs() / 1000); }

  // Puzzle.matches must give exactly the nine cells of this grid before it is
  // trusted to explain a wrong pick.
  function _checkReasons() {
    try {
      if (!_puzzle.cells || _puzzle._preview) return false;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const mine = _states.filter(s => Puzzle.matches(s, _puzzle.rows[r]) && Puzzle.matches(s, _puzzle.cols[c])).map(s => s.id).sort().join();
        if (mine !== _puzzle.cells[r][c].slice().sort().join()) return false;
      }
      return true;
    } catch (e) { return false; }
  }

  // Which of the two clues a refused state misses, as their labels.
  function _missedClues(r, c, stateId) {
    if (!_reasonOk) return [];
    const s = _stateMap[stateId];
    const out = [];
    try {
      if (!Puzzle.matches(s, _puzzle.rows[r])) out.push(I18n.constraint(_puzzle.rows[r]));
      if (!Puzzle.matches(s, _puzzle.cols[c])) out.push(I18n.constraint(_puzzle.cols[c]));
    } catch (e) { return []; }
    return out;
  }

  // Giving up ends the game as a loss and shows every answer, as running out
  // of mistakes does.
  function giveUp() {
    if (_solved || _gameOver || !_puzzle) return;
    if (!window.confirm(I18n.t('give_up_confirm'))) return;
    // The mistakes made so far stay as they were: giving up is not five errors.
    _gaveUp = true;
    _closeSearch();
    _selectedCell = null;
    _triggerGameOver();
    _renderCells();
    _updateScore();
  }

  function _showPreviewBanner() {
    if (document.getElementById('preview-banner')) return;
    const lang = I18n.getLang();
    const txt = lang === 'fr' ? 'Apercu : Day #1 sort le lundi 1er juin'
              : lang === 'es' ? 'Vista previa: Day #1 sale el lunes 1 de junio'
              : "Preview: Day #1 drops Monday June 1";
    const cta = lang === 'fr' ? 'Réserver ma place →'
              : lang === 'es' ? 'Reservar mi lugar →'
              : 'Get Day #1 in my inbox →';
    const banner = document.createElement('div');
    banner.id = 'preview-banner';
    banner.innerHTML = `
      <span class="pb-text">${txt}</span>
      <a href="/launch/" class="pb-cta">${cta}</a>
    `;
    const main = document.querySelector('main');
    if (main) main.insertBefore(banner, main.firstChild);
  }

  function _updateScore() {
    const correct = _grid.flat().filter((s,i) => {
      if (!s) return false;
      const r = Math.floor(i/3), c = i%3;
      return _isValidForCell(r, c, s);
    }).length;
    const el = document.getElementById('score-display');
    if (el) el.textContent = `${correct} / 9`;
    _syncGiveUp();
    const errEl = document.getElementById('error-display');
    if (errEl) {
      // The dots are empty spans, so the label is all a screen reader gets:
      // give it the count they show. The page's own label stays the prefix.
      if (!errEl.dataset.label) errEl.dataset.label = errEl.getAttribute('aria-label') || '';
      errEl.setAttribute('aria-label', `${errEl.dataset.label}: ${MAX_ERRORS - _errors}/${MAX_ERRORS}`);
      errEl.innerHTML = '';
      for (let i = 0; i < MAX_ERRORS; i++) {
        const dot = document.createElement('span');
        dot.className = 'err-dot' + (i < _errors ? ' used' : '');
        errEl.appendChild(dot);
      }
    }
  }

  // Rendering 
  function _render() {
    _renderLabels();
    _renderCells();
    if (_solved) _showSolvedBanner();
  }

  // One emoji per clue, on the owner's request (25 October 2026). The label
  // text stays plain in translations.json; only the grid and the picker
  // draw the icon, hidden from screen readers.
  const _NAME = '\u{1F524}';
  const CLUE_ICON = {
    region_west: '\u{1F335}', region_south: '\u{1F334}', region_midwest: '\u{1F33D}',
    region_northeast: '\u{1F342}', sub_new_england: '\u{1F99E}',
    tz_eastern: '\u{1F552}', tz_central: '\u{1F552}', tz_mountain: '\u{1F552}', tz_pacific: '\u{1F552}',
    multi_timezone: '\u{1F570}\uFE0F',
    pop_lt1m: '\u{1F465}', pop_1m5m: '\u{1F465}', pop_5m10m: '\u{1F465}', pop_gt10m: '\u{1F465}',
    has_million_city: '\u{1F3D9}\uFE0F',
    coast_atlantic: '\u{1F30A}', coast_pacific: '\u{1F305}', coast_gulf: '\u{1F42C}',
    coast_great_lakes: '\u2693', landlocked: '\u{1F33E}',
    border_canada: '\u{1F1E8}\u{1F1E6}', border_mexico: '\u{1F1F2}\u{1F1FD}',
    on_mississippi: '\u{1F6A2}', on_missouri: '\u{1F6F6}', mt_rockies: '\u26F0\uFE0F', route_66: '\u{1F6E3}\uFE0F',
    borders_6_plus: '\u{1F9E9}', borders_few: '\u{1F9E9}',
    largest_state: '\u{1F418}', smallest_state: '\u{1F41C}',
    original_13: '\u{1F4DC}', confederate: '\u2694\uFE0F',
    statehood_pre_1800: '\u{1F4C5}', statehood_1800_1850: '\u{1F4C5}', statehood_1851_1899: '\u{1F4C5}', statehood_1900s: '\u{1F4C5}',
    capital_is_largest: '\u{1F3DB}\uFE0F', capital_starts_with_s: '\u{1F3DB}\uFE0F',
    capital_named_after_president: '\u{1F3DB}\uFE0F', capital_has_city: '\u{1F3DB}\uFE0F',
    has_nba: '\u{1F3C0}',
    natl_parks_3: '\u{1F3DE}\uFE0F', peak_14000: '\u{1F3D4}\uFE0F', low_high_point: '\u{1F95E}',
    yellowstone: '\u{1F9AC}', four_corners: '\u{1F4CD}',
    ohio_river: '\u26F4\uFE0F', colorado_river: '\u{1F6A3}', rio_grande: '\u{1F3DC}\uFE0F',
    appalachian_trail: '\u{1F97E}', oregon_trail: '\u{1F402}', pony_express: '\u{1F40E}',
    in_louisiana_purchase: '\u{1F4B0}', in_mexican_cession: '\u{1F91D}', northwest_territory: '\u{1F9ED}',
    former_us_capital: '\u{1F985}', border_state_civil_war: '\u2696\uFE0F',
    hosted_olympics: '\u{1F3C5}', ivy_league: '\u{1F393}', nasa_center: '\u{1F680}',
    bird_cardinal: '\u{1F426}', bird_meadowlark: '\u{1F426}', bird_mockingbird: '\u{1F426}',
    larger_than_uk: '\u{1F1EC}\u{1F1E7}', more_cows_than_people: '\u{1F404}',
    capital_two_words: '\u{1F3DB}\uFE0F', capital_same_initial: '\u{1F3DB}\uFE0F',
    named_after_person: '\u{1F464}', paired_name: '\u{1F46F}',
    no_letter_a: _NAME, ends_in_ia: _NAME, same_first_last: _NAME, postal_first_last: _NAME, rare_letter: _NAME,
  };
  // The clues of grids before 27 October 2026, so today's grid and the
  // archive are drawn the same way.
  Object.assign(CLUE_ICON, {
    all_four_leagues: '\u{1F3DF}\uFE0F', continental_divide: '\u{1F5FB}', desert_state: '\u{1F3DC}\uFE0F',
    earthquake_zone: '\u26A0\uFE0F', great_plains: '\u{1F33E}', has_glaciers: '\u{1F9CA}',
    has_islands: '\u{1F3DD}\uFE0F', has_panhandle: '\u{1F373}', has_volcano: '\u{1F30B}',
    hurricane_zone: '\u{1F300}', tornado_alley: '\u{1F32A}\uFE0F', smaller_than_portugal: '\u{1F41C}',
    name_native_origin: '\u{1F4D6}', name_royalty_origin: '\u{1F451}', name_spanish_origin: '\u{1F4D6}',
    french_heritage: '\u{1F4D6}', spanish_heritage: '\u{1F4D6}', name_longer_than_capital: _NAME,
    political_red: '\u{1F5F3}\uFE0F', political_blue: '\u{1F5F3}\uFE0F', political_swing: '\u{1F5F3}\uFE0F',
    flipped_2024: '\u{1F5F3}\uFE0F', obama_2008: '\u{1F5F3}\uFE0F', obama_2012: '\u{1F5F3}\uFE0F',
    trump_2016: '\u{1F5F3}\uFE0F', trump_2020: '\u{1F5F3}\uFE0F',
    postal_code_is_word: '\u{1F4EE}', rust_belt: '\u{1F3ED}', snow_belt: '\u2744\uFE0F', sun_belt: '\u2600\uFE0F',
    wheat_belt: '\u{1F33E}', corn_belt: '\u{1F33D}', bible_belt: '\u26EA', cotton_belt: '\u{1F33E}',
    sub_deep_south: '\u{1F334}', sub_mid_atlantic: '\u{1F5FD}', sub_mountain: '\u26F0\uFE0F', sub_plains: '\u{1F33E}',
    sub_pacific: '\u{1F305}', sub_southwest: '\u{1F335}', sub_upland_south: '\u26F0\uFE0F', sub_midwest_rust: '\u{1F3ED}',
    new_england: '\u{1F99E}', mt_cascades: '\u26F0\uFE0F', mt_sierra: '\u26F0\uFE0F', has_top_ten_city: '\u{1F3D9}\uFE0F',
    two_presidents_born: '\u{1F3A9}', agricultural: '\u{1F69C}', oil_producer: '\u{1F6E2}\uFE0F',
    tourism_hub: '\u{1F4F8}', no_income_tax: '\u{1F4B5}', no_sales_tax: '\u{1F4B5}', flag_no_lettering: '\u{1F3F3}\uFE0F',
    era_founding: '\u{1F4C5}', era_expansion: '\u{1F4C5}', era_civil_war: '\u{1F4C5}', era_frontier: '\u{1F4C5}',
    era_gold: '\u{1F4C5}', era_dakotas: '\u{1F4C5}', has_west: _NAME,
    pc_admitted_before_1800: '\u{1F4C5}', pc_big12_school: '\u{1F393}', pc_borders_canada: '\u{1F1E8}\u{1F1E6}',
    pc_born_president_post60: '\u{1F3A9}', pc_capital_is_largest: '\u{1F3DB}\uFE0F', pc_central_time: '\u{1F552}',
    pc_mountain_time: '\u{1F552}', pc_cop_show_setting: '\u{1F693}', pc_iconic_cocktail: '\u{1F378}',
    pc_largest_state_area: '\u{1F418}', pc_long_river_state: '\u{1F6F6}', pc_major_cruise_port: '\u{1F6F3}\uFE0F',
    pc_medical_drama_set: '\u{1F3E5}', pc_olympics_host_any: '\u{1F3C5}', pc_pro_team_animal_name: '\u{1F43B}',
    pc_real_housewives_franchise: '\u{1F4FA}', pc_state_capital_small: '\u{1F3DB}\uFE0F', pc_stephen_king_setting: '\u{1F4DA}',
    pc_super_bowl_host: '\u{1F3C8}', pc_underground_subway: '\u{1F687}', pc_volcano_active: '\u{1F30B}',
  });
  function _clueIcon(cid) {
    if (CLUE_ICON[cid]) return CLUE_ICON[cid];
    if (/^pc_(movie_|tv_)|_(setting|set)$/.test(cid)) return '\u{1F3AC}';
    if (/^pc_music_/.test(cid)) return '\u{1F3A4}';
    if (/^pc_(named_|french_origin)/.test(cid)) return '\u{1F4D6}';
    return /^(pc_letters_|pc_two_syllables|starts_|ends_in_|contains_letter_|letters_|vowel_start|two_word|has_new|double_letter|short_name|long_name)/.test(cid) ? _NAME : '';
  }

  function _renderLabels() {
    _puzzle.rows.forEach((rc, i) => _paintLabel(document.getElementById(`row-label-${i}`), rc));
    _puzzle.cols.forEach((cc, j) => _paintLabel(document.getElementById(`col-label-${j}`), cc));
  }

  // Writes a constraint into its card. Constraints that ship an explanation
  // get a "?" and become tappable; the self-evident ones stay plain text so
  // the affordance means something when it does appear.
  function _paintLabel(el, cid) {
    if (!el) return;
    const label = I18n.constraint(cid);
    // Glosses describe the corrected data; an older grid whose clue had a
    // different answer set then shows none rather than contradict itself.
    const help  = Puzzle.helpFitsDate(cid, _dateStr) ? I18n.constraintHelp(cid) : null;
    el.textContent = '';
    const icon = _clueIcon(cid);
    if (icon) {
      const ico = document.createElement('span');
      ico.className = 'cl-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = icon;
      el.appendChild(ico);
    }
    const txt = document.createElement('span');
    txt.className = 'cl-txt';
    txt.textContent = label;
    el.appendChild(txt);
    el.dataset.cid = cid;
    el.classList.toggle('has-help', !!help);
    if (help) {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', `${label}. ${I18n.t('what_does_this_mean')}`);
      const q = document.createElement('span');
      q.className = 'cl-help';
      q.setAttribute('aria-hidden', 'true');
      q.textContent = '?';
      el.appendChild(q);
    } else {
      el.removeAttribute('role');
      el.removeAttribute('tabindex');
      el.removeAttribute('aria-label');
    }
  }

  // Constraint explanation popover 
  function _closeConstraintHelp() {
    const open = document.getElementById('constraint-help');
    if (open) open.remove();
    document.querySelectorAll('.has-help[aria-expanded="true"]')
      .forEach(el => el.setAttribute('aria-expanded', 'false'));
  }

  function _openConstraintHelp(labelEl) {
    const cid  = labelEl.dataset.cid;
    const help = cid && I18n.constraintHelp(cid);
    if (!help) return;
    const already = labelEl.getAttribute('aria-expanded') === 'true';
    _closeConstraintHelp();
    if (already) return; // second tap closes

    const pop = document.createElement('div');
    pop.id = 'constraint-help';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-live', 'polite');
    const h = document.createElement('strong');
    h.textContent = I18n.constraint(cid);
    const p = document.createElement('p');
    p.textContent = help;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ch-close';
    close.setAttribute('aria-label', I18n.t('close'));
    close.textContent = '✕';
    close.addEventListener('click', _closeConstraintHelp);
    pop.append(h, p, close);

    const wrap = document.querySelector('.grid-wrapper');
    (wrap || document.body).appendChild(pop);

    // Anchor under the label, clamped to the grid so it never leaves the page.
    const host = (wrap || document.body).getBoundingClientRect();
    const rect = labelEl.getBoundingClientRect();
    const w    = pop.offsetWidth || 240;
    let left   = rect.left - host.left + rect.width / 2 - w / 2;
    left = Math.max(4, Math.min(left, host.width - w - 4));
    pop.style.left = `${left}px`;
    pop.style.top  = `${rect.bottom - host.top + 8}px`;

    labelEl.setAttribute('aria-expanded', 'true');
  }

  function _bindConstraintHelp() {
    document.querySelectorAll('.col-label, .row-label').forEach(el => {
      el.addEventListener('click', () => {
        if (el.classList.contains('has-help')) _openConstraintHelp(el);
      });
      el.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && el.classList.contains('has-help')) {
          e.preventDefault();
          _openConstraintHelp(el);
        }
      });
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('#constraint-help') && !e.target.closest('.has-help')) {
        _closeConstraintHelp();
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') _closeConstraintHelp();
    });
  }

  function _renderCells() {
    const lang = I18n.getLang();
    const rowLabels = _puzzle.rows.map(rc => I18n.constraint(rc));
    const colLabels = _puzzle.cols.map(cc => I18n.constraint(cc));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cell    = document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (!cell) continue;
        const placed  = _grid[r][c];
        const sel     = _selectedCell && _selectedCell.r === r && _selectedCell.c === c;
        cell.className = 'cell' + (sel ? ' selected' : '');
        cell.innerHTML = '';
        // a11y attributes (idempotent)
        if (_solved || _gameOver) { cell.setAttribute('role', 'img'); cell.removeAttribute('tabindex'); }
        else { cell.setAttribute('role', 'button'); cell.setAttribute('tabindex', '0'); }
        if (placed) {
          const state     = _stateMap[placed];
          const isCorrect = _isValidForCell(r, c, placed);
          cell.classList.add(isCorrect ? 'correct' : 'wrong');
          if (isCorrect) {
            // Filled cells are no longer locked. Any answer satisfying both
            // clues is accepted, so a player can spend a state that another
            // cell also needed and must be able to take it back. Keep the cell
            // focusable and describe it as editable rather than locked.
            const isGolden = _puzzle.goldenState && placed === _puzzle.goldenState;
            if (isGolden) cell.classList.add('golden');
            if (_hint && _hint.r === r && _hint.c === c && (!_hint.id || _hint.id === placed)) cell.classList.add('hinted');
            cell.setAttribute('aria-label',
              `${state.names[lang]} (${rowLabels[r]} × ${colLabels[c]})${isGolden ? ', Golden State' : ''}${(_solved || _gameOver) ? '' : '. ' + (I18n.t('cell_editable_hint') || 'Activate to change or clear.')}`);
          } else {
            cell.setAttribute('aria-label', (I18n.t('cell_wrong_label') || '{state}, wrong').replace('{state}', state.names[lang]));
          }
          cell.innerHTML = `
            <span class="cell-abbr">${state.id}</span>
            <span class="cell-name">${state.names[lang]}</span>
            ${(_puzzle.goldenState && placed === _puzzle.goldenState && isCorrect) ? '<span class="cell-golden-star" aria-hidden="true">🌟</span>' : ''}
          `;
        } else if (_gameOver && _completion()[r][c] && _stateMap[_completion()[r][c]]) {
          // A lost grid shows an answer in each cell left empty, in grey, so
          // the answers sit next to the clues they answer.
          const state = _stateMap[_completion()[r][c]];
          cell.classList.add('revealed');
          cell.setAttribute('aria-label', `${state.names[lang]} (${rowLabels[r]} × ${colLabels[c]}), ${I18n.t('answer_shown')}`);
          const ab = document.createElement('span'); ab.className = 'cell-abbr'; ab.textContent = state.id;
          const nm = document.createElement('span'); nm.className = 'cell-name'; nm.textContent = state.names[lang];
          cell.append(ab, nm);
        } else {
          cell.classList.add('empty');
          cell.setAttribute('aria-label', (I18n.t('cell_empty_label') || 'Empty cell, {row} × {col}. Press Enter to pick a state.')
            .replace('{row}', rowLabels[r]).replace('{col}', colLabels[c]));
        }
      }
    }
  }

  // Grid delegation 
  function _setupDelegation() {
    const grid = document.querySelector('.grid-outer');
    if (!grid || grid._delegated) return;
    grid._delegated = true;
    grid.addEventListener('click', e => {
      const cell = e.target.closest('.cell[data-r]');
      if (!cell) return;
      _onCellClick(parseInt(cell.dataset.r), parseInt(cell.dataset.c));
    });
    // Keyboard navigation: arrows move focus, Enter/Space opens picker
    grid.addEventListener('keydown', e => {
      const cell = e.target.closest('.cell[data-r]');
      if (!cell) return;
      const r = parseInt(cell.dataset.r);
      const c = parseInt(cell.dataset.c);
      let nr = r, nc = c;
      switch (e.key) {
        case 'ArrowUp':    nr = Math.max(0, r - 1); break;
        case 'ArrowDown':  nr = Math.min(2, r + 1); break;
        case 'ArrowLeft':  nc = Math.max(0, c - 1); break;
        case 'ArrowRight': nc = Math.min(2, c + 1); break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          _onCellClick(r, c);
          return;
        default:
          // A letter typed on a cell opens the picker with that letter in
          // it: on a keyboard, arrows to the cell and the name straight away.
          if (e.key.length === 1 && /\p{L}/u.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            _onCellClick(r, c);
            const inp = document.getElementById('sp-input');
            const panel = document.getElementById('search-panel');
            if (inp && panel && panel.classList.contains('open')) {
              inp.value = e.key;
              inp.dispatchEvent(new Event('input'));
            }
          }
          return;
      }
      e.preventDefault();
      const next = document.querySelector(`.cell[data-r="${nr}"][data-c="${nc}"]`);
      if (next) next.focus();
    });
  }

  function _onCellClick(r, c) {
    _syncFromStorage();   // another tab may have moved on
    if (_solved || _gameOver) return;
    if (_wrongFlash) {
      if (_errors >= MAX_ERRORS) return;   // the game ends when the flash does
      _wrongFlash();
    }
    // Filled cells stay editable on purpose. Now that any answer satisfying
    // both clues is accepted, a player can legitimately fill a cell with a
    // state that another cell also needed, and the only way out of that is to
    // take it back. Locking correct placements would trade "punished for being
    // right" for "stuck with no escape", which is not an improvement.
    _selectedCell = { r, c };
    _renderCells();
    _openSearch(r, c);
  }

  // Autocomplete Search 
  function _openSearch(r, c) {
    const rowC = _puzzle.rows[r];
    const colC = _puzzle.cols[c];
    const lang = I18n.getLang();

    const panel     = document.getElementById('search-panel');
    const tagsEl    = document.getElementById('sp-tags');
    const input     = document.getElementById('sp-input');
    const dropdown  = document.getElementById('sp-dropdown');
    const countEl   = document.getElementById('sp-count');

    // Tags
    tagsEl.innerHTML = `<span class="sp-tag">${_clueIcon(rowC)} ${I18n.constraint(rowC)}</span><span class="sp-sep">×</span><span class="sp-tag">${_clueIcon(colC)} ${I18n.constraint(colC)}</span>`;

    // Reset input
    input.value = '';
    dropdown.innerHTML = '';
    dropdown.style.display = 'none';
    if (countEl) countEl.textContent = '';

    // Remove old listener, replace with fresh clone
    const newInput = input.cloneNode(true);
    input.parentNode.replaceChild(newInput, input);
    newInput.placeholder = I18n.t('search_placeholder');
    // Combobox semantics: the list is announced, and Up/Down move through it.
    newInput.setAttribute('role', 'combobox');
    newInput.setAttribute('aria-autocomplete', 'list');
    newInput.setAttribute('aria-controls', 'sp-dropdown');
    newInput.setAttribute('aria-expanded', 'false');
    newInput.setAttribute('aria-label', I18n.t('select_state'));
    newInput.removeAttribute('aria-activedescendant');
    dropdown.setAttribute('role', 'listbox');
    let activeIdx = -1;
    function setActive(i) {
      const items = dropdown.querySelectorAll('.sp-item');
      items.forEach((li, k) => { li.classList.toggle('sp-active', k === i); li.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      activeIdx = items.length ? i : -1;
      if (activeIdx >= 0) { newInput.setAttribute('aria-activedescendant', items[activeIdx].id); items[activeIdx].scrollIntoView({ block: 'nearest' }); }
      else newInput.removeAttribute('aria-activedescendant');
    }

    const usedIds = new Set(_grid.flat().filter((s, i) => {
      const row = Math.floor(i/3), col = i%3;
      return s && !(row === r && col === c);
    }));
    const triedIds = new Set(_tried[r + ',' + c] || []);

    // Accents, hyphens, dots and repeated spaces fold away on both sides, so
    // "Nouveau Mexique" finds Nouveau-Mexique and "West  Virginia" finds
    // West Virginia. French and Spanish players often type the English name
    // (New Hampshire, not Nouveau-Hampshire), so that matches too.
    const fold = n => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
      .replace(/[-‐‑'’.]+/g, ' ').replace(/\s+/g, ' ').trim();
    const SMALL = new Set(['du', 'de', 'del', 'la', 'le', 'of']);

    // The list is the fifty states, never the answers of the cell, so it can
    // open on the first letter: names that start with what is typed, then
    // names holding a word that does, then (three letters or more) names that
    // contain it. Two letters also find a postal code. Until 7 December 2026
    // nothing showed before the third letter, which is most of Utah or Iowa.
    function rank(s, q, code) {
      if (code && s.id === code) return 0;
      let best = 9;
      for (const n of [fold(s.names[lang]), fold(s.names.en)]) {
        if (n.startsWith(q)) best = Math.min(best, 1);
        else if (n.split(' ').some(w => !SMALL.has(w) && w.startsWith(q))) best = Math.min(best, 2);
        else if (q.length >= 3 && n.includes(q)) best = Math.min(best, 3);
      }
      return best;
    }

    function renderDropdown(query) {
      dropdown.innerHTML = '';
      activeIdx = -1;
      newInput.removeAttribute('aria-activedescendant');
      const q = fold(query);
      newInput.setAttribute('aria-expanded', q ? 'true' : 'false');
      if (!q) { dropdown.style.display = 'none'; _fitPanelToKeyboard(); return; }

      const code = /^[a-z]{2}$/i.test(query.trim()) ? query.trim().toUpperCase() : '';
      const matches = _states.map(s => ({ s, k: rank(s, q, code) })).filter(x => x.k < 9)
        .sort((a, b) => a.k - b.k || fold(a.s.names[lang]).localeCompare(fold(b.s.names[lang])))
        .slice(0, 10).map(x => x.s);

      if (matches.length === 0) {
        const li = document.createElement('li');
        li.className = 'sp-no-result';
        li.textContent = I18n.t('no_states_found');
        dropdown.appendChild(li);
        dropdown.style.display = 'block';
        _fitPanelToKeyboard();
        return;
      }

      matches.forEach(state => {
        const used = usedIds.has(state.id);
        const tried = !used && triedIds.has(state.id);
        const li = document.createElement('li');
        li.className = 'sp-item' + (used ? ' sp-used' : '') + (tried ? ' sp-used sp-tried' : '');
        li.id = 'sp-opt-' + state.id;
        li.setAttribute('role', 'option');
        if (used || tried) li.setAttribute('aria-disabled', 'true');
        const ab = document.createElement('span'); ab.className = 'sp-abbr'; ab.textContent = state.id;
        const nm = document.createElement('span'); nm.className = 'sp-sname'; nm.textContent = state.names[lang];
        li.append(ab, nm);
        if (used || tried) {
          const note = document.createElement('span'); note.className = 'sp-note';
          note.textContent = I18n.t(used ? 'already_used' : 'already_tried');
          li.appendChild(note);
        } else {
          li.addEventListener('mousedown', e => { e.preventDefault(); _selectState(state.id); });
        }
        dropdown.appendChild(li);
      });
      dropdown.style.display = 'block';
      _fitPanelToKeyboard();
    }

    newInput.addEventListener('input', e => renderDropdown(e.target.value));
    newInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') { _closeSearch(); _selectedCell = null; _renderCells(); _focusCell(r, c); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const n = dropdown.querySelectorAll('.sp-item').length;
        if (!n) return;
        e.preventDefault();
        setActive(e.key === 'ArrowDown' ? (activeIdx + 1) % n : (activeIdx - 1 + n) % n);
        return;
      }
      if (e.key === 'Enter') {
        // The highlighted match, else the top one. Never the first *unused*
        // one: with Virginia already placed, "Virginia" + Enter used to submit
        // West Virginia and cost a mistake.
        const items = dropdown.querySelectorAll('.sp-item');
        const first = activeIdx >= 0 ? items[activeIdx] : items[0];
        if (first && first.classList.contains('sp-used')) {
          const msg = I18n.t(first.classList.contains('sp-tried') ? 'already_tried' : 'already_used');
          _announce(msg); _showToast(msg);
        }
        else if (first) first.dispatchEvent(new MouseEvent('mousedown'));
      }
    });

    // Clear button, shown only when there is something to clear. This is the
    // escape hatch that makes accepting every valid answer safe: a player who
    // used a state that another cell also needed can take it back.
    const clearBtn = document.getElementById('sp-clear');
    if (clearBtn) {
      const filled = !!_grid[r][c];
      clearBtn.hidden = !filled;
      clearBtn.textContent = I18n.t('clear_cell') || 'Clear this cell';
      const fresh = clearBtn.cloneNode(true);
      clearBtn.parentNode.replaceChild(fresh, clearBtn);
      fresh.addEventListener('click', () => {
        _syncFromStorage();
        if (_solved || _gameOver || !_selectedCell) return;
        _grid[r][c] = null;
        _closeSearch();
        _selectedCell = null;
        _renderCells();
        _updateScore();
        _saveProgress();
        _announce(I18n.t('cell_cleared') || 'Cell cleared');
        _focusCell(r, c);
      });
    }

    // Hint: once per grid, on an empty cell or one holding a wrong state. It
    // places a state that fits both clues, is not used elsewhere and, when one
    // exists, still lets the grid be completed. It never says how many states
    // a cell accepts.
    const hintBtn = document.getElementById('sp-hint');
    if (hintBtn) {
      const fresh = hintBtn.cloneNode(true);
      hintBtn.parentNode.replaceChild(fresh, hintBtn);
      const cellOk = _grid[r][c] && _isValidForCell(r, c, _grid[r][c]);
      fresh.hidden = !!cellOk || _solved || _gameOver;
      fresh.disabled = !!_hint;
      fresh.textContent = _hint ? I18n.t('hint_used') : I18n.t('hint_btn');
      if (!_hint) fresh.addEventListener('click', () => _useHint(r, c));
    }

    _positionSearchPanel();
    panel.classList.add('open');
    Back.watch(closePicker);
    _fitPanelToKeyboard();
    // Focus inside the tap itself: iOS only raises the keyboard for a focus
    // that happens during the gesture, and a timer is no longer part of it.
    try { newInput.focus({ preventScroll: true }); } catch (e) {}
    setTimeout(() => { if (document.activeElement !== newInput && panel.classList.contains('open')) newInput.focus(); }, 80);
  }

  // On a phone the picker is a sheet fixed to the bottom of the layout
  // viewport. Chrome (since 108) and Safari no longer shrink that viewport
  // when the keyboard opens, so the sheet sat behind the keys and only the
  // input was scrolled into view, its list hidden. Lift the sheet by what the
  // keyboard covers and cap its height to what is left.
  function _fitPanelToKeyboard() {
    const panel = document.getElementById('search-panel');
    const vv = window.visualViewport;
    if (!panel || !vv) return;
    if (!panel.classList.contains('open') || !window.matchMedia('(max-width: 579px)').matches) {
      panel.style.removeProperty('bottom');
      panel.style.removeProperty('--sp-maxh');
      return;
    }
    const layoutH = document.documentElement.clientHeight || window.innerHeight || 0;
    const covered = Math.max(0, Math.round(layoutH - vv.height - vv.offsetTop));
    panel.style.bottom = covered + 'px';
    panel.style.setProperty('--sp-maxh', Math.max(180, Math.round(vv.height - 8)) + 'px');
  }

  function _hintFor(r, c) {
    const opts = (_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [_puzzle.solution[r][c]];
    const used = new Set(_grid.flat().filter((s, i) => s && !(Math.floor(i / 3) === r && i % 3 === c)));
    const free = opts.filter(id => !used.has(id));
    if (!free.length) return null;
    // The stored solution first, then any state that keeps the grid completable.
    const order = [_puzzle.solution[r][c], ...free].filter((id, i, a) => free.includes(id) && a.indexOf(id) === i);
    if (_puzzle.cells) for (const id of order) {
      const g = _grid.map(row => row.slice()); g[r][c] = id;
      if (_isStillSolvable(g)) return id;
    }
    return order[0];
  }

  function _useHint(r, c) {
    _syncFromStorage();
    if (_hint || _solved || _gameOver) return;
    const id = _hintFor(r, c);
    if (!id) { _announce(I18n.t('hint_used')); return; }
    _hint = { r, c, id };
    _grid[r][c] = id;
    if (typeof Analytics !== 'undefined') {
      Analytics.track('puzzle_first_move', { puzzle_date: _dateStr });
      Analytics.track('puzzle_hint', { puzzle_date: _dateStr });
    }
    _closeSearch();
    _selectedCell = null;
    _renderCells();
    _updateScore();
    _saveProgress();
    const st = _stateMap[id];
    _announce((I18n.t('hint_placed') || '{state}').replace('{state}', st ? st.names[I18n.getLang()] : id));
    _checkSolved();
    _focusCell(r, c);
  }

  // Put the picker directly under the grid on desktop instead of pinned to the
  // bottom of the viewport. On a tall screen the bottom-sheet position opened
  // the input hundreds of pixels away from the cell being filled, so the eye
  // had to travel the whole page on every move. Phones keep the bottom sheet:
  // it is thumb-reachable and the on-screen keyboard pushes it up.
  function _positionSearchPanel() {
    const panel = document.getElementById('search-panel');
    if (!panel) return;
    const root = panel.style;

    if (window.matchMedia('(max-width: 579px)').matches) {
      root.removeProperty('--sp-top');
      root.removeProperty('--sp-bottom');
      return;
    }

    const grid = document.querySelector('.grid-wrapper') || document.querySelector('.grid-outer');
    if (!grid) return;

    const rect = grid.getBoundingClientRect();
    const gap = 14;
    ['--sp-left', '--sp-tx', '--sp-w'].forEach(v => root.removeProperty(v));
    const panelH = panel.offsetHeight || 240;
    const below = rect.bottom + gap;

    // innerHeight can be 0 in headless and embedded contexts, which would make
    // every branch below fail closed. Fall back through the other viewport
    // measures before giving up.
    const vh = window.innerHeight || document.documentElement.clientHeight
             || document.body.clientHeight || 0;
    if (!vh) {
      root.removeProperty('--sp-top');
      root.setProperty('--sp-bottom', '24px');
      return;
    }

    // Prefer just under the grid. If that would run off the bottom of the
    // viewport, sit just above the grid instead so the panel is always fully
    // visible without scrolling. If neither fits, fall back to the sheet.
    if (below + panelH <= vh - 12) {
      root.setProperty('--sp-top', below + 'px');
      root.setProperty('--sp-bottom', 'auto');
    } else if (rect.top - gap - panelH >= 12) {
      root.setProperty('--sp-top', (rect.top - gap - panelH) + 'px');
      root.setProperty('--sp-bottom', 'auto');
    } else {
      // Neither fits (a 1280x800 laptop): beside the grid, narrower if need
      // be, so it never covers the row being filled. The sheet stays the last
      // resort when there is no room on either side either.
      const vw = window.innerWidth || document.documentElement.clientWidth || 0;
      const right = vw - rect.right - gap - 12, left = rect.left - gap - 12;
      const w = Math.min(480, Math.max(right, left));
      if (w >= 250) {   // a narrow column still beats covering the grid
        const top = Math.max(12, Math.min(rect.top, vh - panelH - 12));
        root.setProperty('--sp-top', top + 'px');
        root.setProperty('--sp-bottom', 'auto');
        root.setProperty('--sp-left', (right >= left ? rect.right + gap : rect.left - gap - w) + 'px');
        root.setProperty('--sp-tx', 'none');
        root.setProperty('--sp-w', w + 'px');
        return;
      }
      root.removeProperty('--sp-top');
      root.setProperty('--sp-bottom', '24px');
    }
  }

  function _closeSearch() {
    const panel = document.getElementById('search-panel');
    if (!panel) return;
    if (panel.classList.contains('open')) Back.release();
    panel.classList.remove('open');
    panel.style.removeProperty('bottom');
  }

  // A tap outside the picker, or Escape from outside it: close it and let go
  // of the cell, which used to stay highlighted with nothing open.
  function closePicker() {
    const panel = document.getElementById('search-panel');
    if (!panel || !panel.classList.contains('open')) return;
    const sel = _selectedCell;
    _closeSearch();
    _selectedCell = null;
    if (_puzzle) _renderCells();
    if (sel) _focusCell(sel.r, sel.c);
  }

  // Keyboard players land back on the cell they were editing, not on <body>,
  // which sent the next Tab to the top of the page.
  function _focusCell(r, c) {
    const cell = document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
    if (cell && !(_solved || _gameOver)) { try { cell.focus({ preventScroll: true }); } catch (e) {} }
  }

  // Backtracking: given the current _grid + remaining valid cell sets,
  // is there at least one way to complete the puzzle without re-using states?
  // Used by _selectState to reject picks that lock the puzzle into a dead-end.
  function _isStillSolvable(grid) {
    const used = new Set(grid.flat().filter(Boolean));
    function bt(idx) {
      if (idx === 9) return true;
      const r = Math.floor(idx / 3), c = idx % 3;
      if (grid[r][c]) return bt(idx + 1);
      const opts = (_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [];
      for (const id of opts) {
        if (used.has(id)) continue;
        used.add(id);
        if (bt(idx + 1)) { used.delete(id); return true; }
        used.delete(id);
      }
      return false;
    }
    return bt(0);
  }

  // Returns true if `stateId` satisfies BOTH the row and column constraints
  // for the cell (r,c), i.e. the player's pick is a legitimate answer to the
  // visible clues, regardless of whether it matches the canonical solution.
  function _isValidForCell(r, c, stateId) {
    const valid = (_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [_puzzle.solution[r][c]];
    return valid.includes(stateId);
  }

  function _selectState(stateId) {
    _syncFromStorage();
    if (!_selectedCell || _solved || _gameOver) return;
    const { r, c } = _selectedCell;

    // puzzle_start fires when the grid renders, so it counts everyone who saw
    // it. The first pick, right or wrong, is what says someone played. Deduped
    // per device and date like puzzle_start.
    if (typeof Analytics !== 'undefined') {
      Analytics.track('puzzle_first_move', { puzzle_date: _dateStr });
    }

    // 1. Does the picked state satisfy BOTH row + col constraints?
    const validForCell = _isValidForCell(r, c, stateId);

    // 2. Is this state already used elsewhere in the grid?
    const alreadyUsed = _grid.some((row, ri) => row.some((sid, ci) => sid === stateId && !(ri === r && ci === c)));

    if (validForCell && !alreadyUsed) {
      // Any state that satisfies both visible clues is accepted, full stop.
      //
      // There used to be a solvability gate here that refused such a pick when
      // it "conflicted elsewhere". That check could never do what its message
      // claimed. puzzle.js only ships grids with a unique solution, so
      // "still solvable" and "equals the canonical answer" are the same test,
      // and the toast was really saying "you did not pick my answer" to a
      // player who had reasoned correctly from the clues they could see.
      //
      // Measured over 365 generated puzzles: 28.5% of cells accept more than
      // one correct state, 97.8% of days contain at least one, and a player
      // filling the grid left to right hit the refusal in 53.8% of games while
      // one filling most-constrained-first hit it in 0%. Identical knowledge,
      // punished by turn order.
      //
      // _checkSolved already accepts any valid grid of nine distinct states as
      // a win, so removing the gate simply lets the rule the game already
      // believed in actually apply.
      _grid[r][c] = stateId;

      // Golden State detection: did the player just place the puzzle's secret
      // column-wildcard state? One-time bonus per puzzle.
      if (_puzzle.goldenState && stateId === _puzzle.goldenState && !_goldenFound) {
        _goldenFound = true;
        _bumpStat('golden_total', 1);
        _showGoldenToast(stateId);
      }

      _closeSearch();
      _selectedCell = null;
      _renderCells();
      _updateScore();
      _saveProgress();
      const placed = _stateMap[stateId];
      const filledCount = _grid.flat().filter(Boolean).length;
      _announce((I18n.t('cell_placed_label') || '{state} placed, {n} of 9.')
        .replace('{state}', placed ? placed.names[I18n.getLang()] : stateId).replace('{n}', filledCount));
      _checkSolved();
      _focusCell(r, c);
      return;
    }

    // 5. Hard-wrong: state does NOT satisfy clues (or it's a duplicate).
    // Penalize as before, flash, count a mistake, clear after 600ms.
    _errors = Math.min(_errors + 1, MAX_ERRORS);
    // A wrong pick over a correct state puts that state back afterwards. The
    // mistake is saved now, so a reload during the flash cannot undo it.
    const prev = _grid[r][c];
    _saveProgress();
    const savedSig = _sig(_snapshot());
    _grid[r][c] = stateId;
    _closeSearch();
    _renderCells();
    _updateScore();
    if (alreadyUsed) {
      _announce(I18n.t('state_already_used') || `${stateId} is already on the board, pick a different state.`);
    } else {
      // Say which clue the state misses: a mistake that teaches something,
      // and the same state is then marked in this cell's list.
      const key = r + ',' + c;
      if (!(_tried[key] || []).includes(stateId)) _tried[key] = (_tried[key] || []).concat(stateId);
      const missed = _missedClues(r, c, stateId);
      const st = _stateMap[stateId];
      const msg = missed.length
        ? I18n.t('wrong_because').replace('{state}', st ? st.names[I18n.getLang()] : stateId).replace('{clue}', missed.join(' / '))
        : (I18n.t('wrong_state') || 'Wrong state, try again');
      _announce(msg);
      _showToast(msg, 3600);
    }

    const cell = document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
    if (cell) {
      cell.classList.add('shake');
      // A tap during the flash used to open the picker, then the timer below
      // cleared the selection under it and left a picker that picked nothing.
      // _onCellClick now ends the flash first.
      const restore = noSave => {
        clearTimeout(timer);
        _wrongFlash = null;
        _grid[r][c] = prev;
        cell.classList.remove('shake');
        if (noSave !== true) _saveProgress(); // only persist after the wrong state is cleared
      };
      restore.saved = savedSig;
      const timer = setTimeout(() => {
        restore();
        _selectedCell = null;
        _renderCells();
        if (_errors >= MAX_ERRORS) _triggerGameOver();
        else _focusCell(r, c);
      }, 600);
      _wrongFlash = restore;
    }
  }

  // Live region announcer (a11y) 
  function _announce(msg) {
    const el = document.getElementById('a11y-live');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 50);
  }


  function _triggerGameOver() {
    _clockRun(false);
    _gameOver = true;
    _renderCells();   // the cells drop their 'Enter to pick' state and tab stop
    _syncGiveUp();
    _announce(I18n.t('game_over'));
    _saveProgress();
    _updateStatsLoss();
    if (typeof Analytics !== 'undefined') {
      Analytics.track('puzzle_lost', { puzzle_date: _dateStr, mistakes: _gaveUp ? _errors : MAX_ERRORS, streak: _streakBand() });
    }
    setTimeout(() => { _showGameOverBanner(); _contest('gameover'); }, 350);
  }

  function _showGameOverBanner() {
    const el = document.getElementById('gameover-banner');
    if (el) el.style.display = 'flex';
    const nd = document.getElementById('newday'); if (nd) nd.remove();
    const h = el && el.querySelector('h3');
    if (h) h.textContent = I18n.t(_gaveUp ? 'gave_up' : 'game_over');
    const sub = el && el.querySelector('.banner-sub');
    if (sub) sub.remove();   // the countdown says it better
    _renderCells();          // the answers go into the empty cells
    _renderAnswers();
    _renderInlineShareRow('gameover');
    _renderNext('gameover');
    _injectResultEmailCTA('gameover');
    _loadPicks();
  }

  // A full grid for the end of a lost game: what the player placed, and for
  // each empty cell a state that fits it and is used nowhere else (the stored
  // solution when it is free).
  function _completion() {
    if (_completed) return _completed;
    const g = _grid.map((row, r) => row.map((s, c) => (s && _isValidForCell(r, c, s)) ? s : null));
    const used = new Set(g.flat().filter(Boolean));
    const order = (r, c) => {
      const opts = (_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [];
      const sol = _puzzle.solution[r][c];
      return [sol, ...opts].filter((id, i, a) => a.indexOf(id) === i);
    };
    const bt = idx => {
      if (idx === 9) return true;
      const r = Math.floor(idx / 3), c = idx % 3;
      if (g[r][c]) return bt(idx + 1);
      for (const id of order(r, c)) {
        if (used.has(id)) continue;
        used.add(id); g[r][c] = id;
        if (bt(idx + 1)) return true;
        used.delete(id); g[r][c] = null;
      }
      return false;
    };
    if (!bt(0)) {
      // What is placed cannot be completed: show the stored solution in the
      // empty cells anyway, it answers their clues.
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!g[r][c]) g[r][c] = _puzzle.solution[r][c];
    }
    _completed = g;
    return g;
  }

  // Every state each cell accepted, shown when the game is over (won or
  // lost), with the share of players who chose it once enough have finished.
  function _renderAnswers() {
    const which = _solved ? 'solved' : 'gameover';
    const banner = document.getElementById(which + '-banner');
    if (!banner || !_puzzle) return;
    let host = banner.querySelector('.ans');
    if (!host) {
      host = document.createElement('div');
      host.className = 'ans';
      const old = document.getElementById('gameover-solution');
      if (which === 'gameover' && old) old.replaceWith(host);
      else banner.insertBefore(host, banner.querySelector('.share-row'));
    }
    host.textContent = '';
    const lang = I18n.getLang();
    const show = _picksUsable();
    const head = document.createElement('p');
    head.className = 'ans-head';
    const hb = document.createElement('b');
    hb.textContent = I18n.t('answers_head');
    head.appendChild(hb);
    if (show) head.appendChild(document.createTextNode(' ' + I18n.t('answers_share').replace('{n}', _picks.players)));
    else if (_picks) head.appendChild(document.createTextNode(' ' + I18n.t('answers_wait').replace('{n}', MIN_PLAYERS)));
    host.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'ans-grid';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const opts = ((_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [_puzzle.solution[r][c]]).slice();
      const mine = _grid[r][c] && _isValidForCell(r, c, _grid[r][c]) ? _grid[r][c] : null;
      const pct = show ? _cellShares(r, c) : null;
      opts.sort((x, y) => (pct ? (pct[y] || 0) - (pct[x] || 0) : (y === mine) - (x === mine)) || x.localeCompare(y));
      const cell = document.createElement('div');
      cell.className = 'ans-cell';
      const said = [];
      opts.forEach(id => {
        const st = _stateMap[id];
        const chip = document.createElement('span');
        chip.className = 'ans-opt' + (id === mine ? ' mine' : '');
        chip.title = st ? st.names[lang] : id;
        const ab = document.createElement('b'); ab.textContent = id; chip.appendChild(ab);
        let line = st ? st.names[lang] : id;
        if (pct) {
          const i = document.createElement('i'); i.textContent = (pct[id] || 0) + '%'; chip.appendChild(i);
          line += ' ' + (pct[id] || 0) + '%';
        }
        if (id === mine) line += ' (' + I18n.t('your_answer') + ')';
        said.push(line);
        cell.appendChild(chip);
      });
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', `${I18n.constraint(_puzzle.rows[r])} × ${I18n.constraint(_puzzle.cols[c])}: ${said.join(', ')}`);
      grid.appendChild(cell);
    }
    host.appendChild(grid);

    const score = _rarityScore();
    if (score != null) {
      const p = document.createElement('p');
      p.className = 'ans-score';
      p.append(I18n.t('rarity_score') + ' ');
      const b = document.createElement('b'); b.textContent = score; p.appendChild(b);
      const sm = document.createElement('small'); sm.textContent = I18n.t('rarity_note'); p.appendChild(sm);
      host.appendChild(p);
    }
  }

  // The counts are worth showing once a few players have finished the grid.
  function _picksUsable() {
    return !!(_picks && _picks.players >= MIN_PLAYERS);
  }

  // For one cell: state -> share (0 to 100) of the players who filled it.
  function _cellShares(r, c) {
    const counts = (_picks && _picks.cells[r * 3 + c]) || {};
    const opts = (_puzzle.cells && _puzzle.cells[r] && _puzzle.cells[r][c]) || [];
    let total = 0;
    opts.forEach(id => { total += counts[id] || 0; });
    const out = {};
    opts.forEach(id => { out[id] = total ? Math.round(100 * (counts[id] || 0) / total) : 0; });
    return out;
  }

  // Sum, over the nine cells of a solved grid, of the share of players who
  // chose the same state: 900 when everyone agrees, lower when answers are rare.
  function _rarityScore() {
    if (!_solved || !_picksUsable()) return null;
    let sum = 0;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const id = _grid[r][c];
      if (!id) return null;
      sum += _cellShares(r, c)[id] || 0;
    }
    return sum;
  }

  // The candidates' contest (30 December 2026, /contest/): a player who joined it
  // has statedoku_v1_contest. The finished grid waits in _contest_q, where
  // js/contest.js takes it; nobody else loads that file.
  function _contest(which) {
    if (!Store.get(CONFIG.STORAGE_KEY + '_contest') || _noSync || !_picksEligible()) return;
    if (!_gaveUp) {
      const KEY = CONFIG.STORAGE_KEY + '_contest_q';
      let q = Store.json(KEY, []); if (!Array.isArray(q)) q = [];
      if (!q.some(g => g && g.date === _dateStr)) q.push({ date: _dateStr, won: _solved, picks: _solved ? _grid.flat() : [] });
      Store.set(KEY, JSON.stringify(q));
    }
    const show = () => { if (window.SDContest) SDContest.result(which, _gaveUp); };
    if (window.SDContest) return show();
    const s = document.createElement('script');
    s.src = '/js/contest.js?v=4'; s.onload = show;
    document.head.appendChild(s);
  }

  // Grids from 27 October 2026 only: before it most cells accepted one state.
  function _picksEligible() {
    return !!(_puzzle && !_puzzle._preview && _puzzle.cells && Puzzle._v3 && _dateStr >= Puzzle._v3.from);
  }

  // Sends this device's valid picks once per grid (counts only, nothing that
  // identifies it), or just reads the counts when they were already sent.
  async function _loadPicks() {
    if (_picksAsked || !_picksEligible() || typeof fetch !== 'function') return;
    // Offline: nothing is marked as sent, and the request leaves when the
    // connection is back (the picks of a grid finished without network were
    // marked sent, never sent, and the card stayed without its shares).
    if (navigator.onLine === false) {
      if (!_picksWaiting) { _picksWaiting = true; window.addEventListener('online', () => { _picksWaiting = false; _loadPicks(); }, { once: true }); }
      return;
    }
    _picksAsked = true;
    const KEY = CONFIG.STORAGE_KEY + '_picks_sent';
    let sent = [];
    sent = Store.json(KEY, []); if (!Array.isArray(sent)) sent = [];
    const mine = _grid.flat().map((s, i) => (s && _isValidForCell(Math.floor(i / 3), i % 3, s)) ? s : null);
    const isAdmin = typeof Admin !== 'undefined' && Admin.isAuthenticated();
    try {
      let res;
      if (!isAdmin && !sent.includes(_dateStr) && mine.some(Boolean)) {
        // Marked before the request leaves, so a lost answer is never counted twice.
        sent.push(_dateStr);
        Store.set(KEY, JSON.stringify(sent.slice(-400)));
        res = await fetch('/api/picks', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ date: _dateStr, picks: mine }) });
      } else {
        res = await fetch('/api/picks?date=' + encodeURIComponent(_dateStr));
      }
      if (!res || !res.ok) return;
      const j = await res.json();
      if (!j || !Array.isArray(j.cells) || j.cells.length !== 9 || !Number.isInteger(j.players)) return;
      // Only whole counts of states this grid accepts are kept.
      const cells = j.cells.map((o, i) => {
        const out = {};
        const opts = _puzzle.cells[Math.floor(i / 3)][i % 3];
        if (o && typeof o === 'object') opts.forEach(id => { if (Number.isInteger(o[id]) && o[id] > 0) out[id] = o[id]; });
        return out;
      });
      _picks = { players: Math.max(0, j.players), cells };
      _renderAnswers();
    } catch (e) { /* the answers stay, without shares */ }
  }

  // What to do next, under the result: the time left before the next grid,
  // and a grid to play now. 91% of visits to the homepage ended there.
  let _nextTimer = null;
  function _renderNext(which) {
    const banner = document.getElementById(which + '-banner');
    if (!banner) return;
    let row = banner.querySelector('.next-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'next-row';
      const after = banner.querySelector('.share-row');
      if (after && after.nextSibling) banner.insertBefore(row, after.nextSibling); else banner.appendChild(row);
    }
    row.textContent = '';
    const lang = I18n.getLang();
    const home = _home();
    const today = Puzzle.getTodayStr();
    const done = _isDone;
    const link = (href, text, cls) => {
      const a = document.createElement('a');
      a.href = href; a.className = 'next-btn' + (cls ? ' ' + cls : ''); a.textContent = text;
      return a;
    };

    clearInterval(_nextTimer);
    if (_dateStr === today) {
      const p = document.createElement('p');
      p.className = 'next-count';
      p.append(I18n.t('next_grid_in') + ' ');
      const b = document.createElement('b');
      p.appendChild(b);
      row.appendChild(p);
      const tick = () => {
        const now = new Date();
        if (Puzzle.getTodayStr() !== today) {
          // Midnight has passed with the card open: the countdown gives way
          // to today's grid, offered first.
          clearInterval(_nextTimer);
          _loadDay = Puzzle.getTodayStr();
          _updateDateDisplay();
          _renderNext(which);
          return;
        }
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const sec = Math.max(0, Math.round((end - now) / 1000));
        const pad = n => String(n).padStart(2, '0');
        b.textContent = `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
      };
      tick();
      _nextTimer = setInterval(tick, 1000);
    }

    const links = document.createElement('div');
    links.className = 'next-links';
    if (_dateStr !== today && !done(today)) {
      // A grid of the day finished after midnight: the new one is out.
      links.appendChild(link(home, I18n.t(_daily ? 'next_grid_ready' : 'play_today'), 'primary'));
    }
    // The most recent grid before this one that is not finished, 60 days back at most.
    let d = _dateStr;
    for (let i = 0; i < 60; i++) {
      d = _dayBefore(d);
      if (d < FIRST_GRID) break;
      if (!done(d)) {
        const dt = new Date(d + 'T00:00:00');
        const locale = lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-US';
        const label = dt.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' });
        links.appendChild(link(home + '?date=' + d, I18n.t('play_earlier').replace('{date}', label), links.firstChild ? '' : 'primary'));
        break;
      }
    }
    // Any grid of the archive not finished on this device, drawn again on
    // every click, so there is always another grid to play.
    if (_randomUnfinished()) {
      const rnd = link(home + 'archive/', I18n.t('play_random'), 'random');
      rnd.addEventListener('click', e => {
        const pick = _randomUnfinished();
        if (!pick) return;   // none left: the link goes to the archive
        e.preventDefault();
        location.href = home + '?date=' + pick;
      });
      links.appendChild(rnd);
    }
    links.appendChild(link(home + 'archive/', I18n.t('archive')));
    row.appendChild(links);
  }

  // Win 
  function _checkSolved() {
    // Grid is "solved" if every cell holds a state that satisfies both its
    // row and column constraint AND all 9 states are distinct.
    // (We no longer require matching the canonical solution, any
    // row+col-valid combination with unique states wins. This matches the
    // user's mental model: "I answered the visible clues correctly".)
    const allFilled = _grid.every(row => row.every(s => !!s));
    if (!allFilled) return;
    const ids = _grid.flat();
    const uniq = new Set(ids);
    if (uniq.size !== 9) return; // duplicate state somewhere
    const allValid = _grid.every((row, r) => row.every((s, c) => _isValidForCell(r, c, s)));
    if (!allValid) return;
    const elapsed = _elapsedSec();
    _clockRun(false);
    _solved = true;
    _syncGiveUp();
    _announce(`${I18n.t('solved')} ${I18n.t(_isToday() ? 'solved_msg' : 'solved_msg_archive')}`);
    _solveTime = elapsed;
    _saveProgress();
    _updateStats(elapsed);

    if (typeof Analytics !== 'undefined') {
      Analytics.track('puzzle_solve', { puzzle_date: _dateStr, time_seconds: elapsed, mistakes: _errors, streak: _streakBand() });
    }

    setTimeout(() => { _showSolvedBanner(); _renderCells(); _contest('solved'); }, 350);
  }

  function _showSolvedBanner() {
    const el = document.getElementById('solved-banner');
    if (el) el.style.display = 'flex';
    const nd = document.getElementById('newday'); if (nd) nd.remove();
    _renderResultEmojiGrid();
    _renderResultStats();
    _renderAnswers();
    _renderInlineShareRow('solved');
    _renderNext('solved');
    _injectResultEmailCTA();
    _loadPicks();
    _fireConfetti();
    if (typeof Ads !== 'undefined' && Ads.refresh) Ads.refresh();

    // Nothing opens by itself over the result (7 December 2026): the email
    // dialog used to appear 2.5 s after a first win, on top of the card the
    // player was reading. The card keeps its own button for the reminder.
  }

  // After-solve / after-gameover email CTA, prominent card below share row
  function _injectResultEmailCTA(which = 'solved') {
    if (typeof EmailReminder === 'undefined') return;
    if (Store.get('statedoku_email_subscribed')) return;
    const banner = document.getElementById(which + '-banner');
    if (!banner || banner.querySelector('.result-email-cta')) return;
    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'result-email-cta';
    const txt = (typeof I18n !== 'undefined' && I18n.t)
      ? (I18n.t('email_get_tomorrow') !== 'email_get_tomorrow' ? I18n.t('email_get_tomorrow') : null)
      : null;
    cta.innerHTML = `<span class="rec-text">${txt || "Tomorrow's puzzle in your inbox"}</span>`;
    cta.addEventListener('click', () => EmailReminder.openModal());
    banner.appendChild(cta);
  }

  // Compact result helpers (mini emoji grid, inline stats, inline share row) 
  function _renderResultEmojiGrid() {
    const host = document.getElementById('result-emoji-solved');
    if (!host) return;
    host.innerHTML = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const span = document.createElement('span');
        const s = _grid[r][c];
        span.textContent = (s && _isValidForCell(r, c, s)) ? '🟩' : (s ? '🟥' : '⬜');
        host.appendChild(span);
      }
    }
  }

  function _fmtTime(sec) {
    if (sec == null) return '-';
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${m}:${String(s).padStart(2,'0')}`;
  }

  function _renderResultStats() {
    const host = document.getElementById('result-stats-solved');
    if (!host) return;
    const stats = _getStats();
    const elapsed = _solveTime != null ? _solveTime : _elapsedSec();
    const lang = I18n.getLang();
    const L = {
      en: { time: 'time',  streak: 'streak', err: 'mistakes' },
      fr: { time: 'temps', streak: 'série',  err: 'erreurs' },
      es: { time: 'tiempo',streak: 'racha',  err: 'errores' },
    }[lang] || { time: 'time', streak: 'streak', err: 'mistakes' };
    // The streak belongs to the daily grid: an archive grid shows none
    // (it used to show "0 streak" under a win).
    const streak = _isToday() ? `
      <span><b>${Math.max(1, _liveStreak(stats))}</b>${L.streak}</span>
      <span class="rs-sep"></span>` : '';
    host.innerHTML = `
      <span><b>${_fmtTime(elapsed)}</b>${L.time}</span>
      <span class="rs-sep"></span>${streak}
      <span><b>${_errors}/${MAX_ERRORS}</b>${L.err}</span>
    `;
  }

  // 5 inline share platforms shown directly in the result card
  const _INLINE_SHARE = [
    { id: 'whatsapp', color: '#25D366',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1s-.8 1-1 1.2c-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4M12 21.8c-1.7 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.3 0-5.4 4.4-9.9 9.9-9.9 2.6 0 5.1 1 7 2.9 1.9 1.9 2.9 4.4 2.9 7-.1 5.5-4.5 9.9-10 9.9m8.4-18.3C18.2 1.2 15.2 0 12 0 5.5 0 .2 5.3.2 11.9c0 2.1.5 4.1 1.6 5.9L0 24l6.3-1.7c1.7.9 3.7 1.4 5.7 1.4 6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.3-6.2-3.5-8.4"/></svg>' },
    { id: 'twitter', color: '#000000',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>' },
    { id: 'facebook', color: '#1877F2',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.412c0-3.017 1.791-4.683 4.533-4.683 1.313 0 2.686.235 2.686.235v2.965h-1.514c-1.491 0-1.956.93-1.956 1.884v2.26h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073"/></svg>' },
    { id: 'copy', color: '#0F2147',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' },
    { id: 'more', color: '#F59E0B',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>' },
  ];

  function _renderInlineShareRow(which) {
    const root = document.querySelector(`.share-row[data-banner="${which}"]`);
    if (!root) return;
    root.innerHTML = '';
    _INLINE_SHARE.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sr-btn';
      b.style.setProperty('--brand', p.color);
      const names = { whatsapp: 'WhatsApp', twitter: 'X', facebook: 'Facebook',
        copy: I18n.t('share_copy_label') || 'Copy', more: I18n.t('share_more_label') || 'More' };
      b.setAttribute('aria-label', names[p.id] || p.id);
      b.dataset.platform = p.id;
      b.innerHTML = p.svg;
      b.addEventListener('click', () => _inlineShareClick(p.id));
      root.appendChild(b);
    });
  }

  async function _inlineShareClick(id) {
    // Track share intent in CF Web Analytics (D1 not needed, just channel counts)
    try {
      if (typeof window !== 'undefined' && typeof window.cfTrack === 'function') {
        window.cfTrack('share_clicked', {
          channel: id,
          result: _solved ? 'won' : (_gameOver ? 'lost' : 'in_progress'),
          lang: document.documentElement.lang || 'en',
        });
      }
    } catch (_) {}

    const body = getShareBody();
    const full = `${body}\n${_shareUrl(id)}`;
    if (id === 'copy') { await _copyResult(full); return; }
    if (id === 'more') {
      // Try Web Share API with image first (more compelling preview on iOS/Android)
      try {
        const blob = await getShareImageBlob();
        if (blob && navigator.canShare) {
          const file = new File([blob], 'statedoku-result.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file], text: full, title: 'Statedoku' }); return; } catch(_) {}
          }
        }
      } catch(_) {}
      if (navigator.share) {
        try { await navigator.share({ text: full, url: _shareUrl(id), title: 'Statedoku' }); } catch(e) {}
      } else {
        _openShareSheet();
      }
      return;
    }
    if (id === 'download_image') {
      try {
        const blob = await getShareImageBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `statedoku-${_dateStr}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        _showToast(I18n.t('image_downloaded') || 'Image saved');
      } catch(_) { _showToast(I18n.t('image_failed') || 'Failed to save image'); }
      return;
    }
    let url;
    if (id === 'whatsapp')     url = `https://wa.me/?text=${encodeURIComponent(full)}`;
    else if (id === 'twitter') url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(body)}&url=${encodeURIComponent(_shareUrl('x'))}`;
    else if (id === 'facebook')url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(_shareUrl('facebook'))}&quote=${encodeURIComponent(body)}`;
    if (url) window.open(url, '_blank', 'noopener,noreferrer,width=620,height=560');
  }

  // Confetti celebration (lightweight, pure CSS particles) 
  function _fireConfetti() {
    // Respect prefers-reduced-motion. The homepage has none since 25 October
    // 2026: the grid stays plain to the end.
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.body.classList.contains('home')) return;

    const colors = ['#DC2626', '#FFFFFF', '#0F2147', '#F59E0B', '#1E3A8A'];
    const container = document.createElement('div');
    container.className = 'confetti-container';
    document.body.appendChild(container);

    const W = window.innerWidth;
    for (let i = 0; i < 80; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      const isStar = Math.random() < 0.2;
      piece.style.left = (Math.random() * W) + 'px';
      piece.style.background = isStar ? 'transparent' : colors[Math.floor(Math.random() * colors.length)];
      if (isStar) { piece.textContent = '★'; piece.style.color = '#F59E0B'; }
      piece.style.width  = isStar ? '14px' : (6 + Math.random() * 6) + 'px';
      piece.style.height = isStar ? '14px' : (8 + Math.random() * 6) + 'px';
      piece.style.animationDelay = (Math.random() * 0.4) + 's';
      piece.style.animationDuration = (2.2 + Math.random() * 1.5) + 's';
      piece.style.setProperty('--end-x', ((Math.random() - 0.5) * 200) + 'px');
      piece.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      container.appendChild(piece);
    }
    setTimeout(() => container.remove(), 4500);
  }

  // Share 
  const SITE_URL = 'https://statedoku.com';
  // The link a result travels with: the same grid (?date=, so a friend opening
  // it tomorrow still gets this one) and where it was shared from (utm_*), so
  // an arrival from a share can be counted. Before 29 October 2026 it was the
  // bare homepage and those arrivals were invisible.
  function _shareUrl(channel) {
    const home = { fr: '/fr/', es: '/es/' }[I18n.getLang()] || '/';
    const u = new URL(home, SITE_URL);
    if (_dateStr) u.searchParams.set('date', _dateStr);
    u.searchParams.set('utm_source', 'share');
    u.searchParams.set('utm_medium', channel || 'other');
    return u.toString();
  }

  function _locale() { const l = I18n.getLang(); return l === 'fr' ? 'fr-FR' : l === 'es' ? 'es-ES' : 'en-US'; }

  // "Dec 7", "7 déc.", "7 dic": the old 07/12 read as July 12 in the United
  // States, where most players are.
  function _shortDate() {
    return new Date(_dateStr + 'T00:00:00').toLocaleDateString(_locale(), { month: 'short', day: 'numeric' });
  }

  function getShareBody() {
    let grid = '';
    let right = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const s = _grid[r][c];
        const ok = s && _isValidForCell(r, c, s);
        if (ok) right++;
        grid += ok ? '🟩' : s ? '🟥' : '⬜';
      }
      grid += '\n';
    }
    const gold = (_goldenFound && _puzzle.goldenState) ? ' 🌟' : '';
    const tally = (_solved || _gameOver) && _errors ? ` ❌ ${_errors}/${MAX_ERRORS}` : '';
    const hint = _hint ? ' 💡' : '';
    const score = _rarityScore();
    const rare = score != null ? `\n${I18n.t('rarity_score')} ${score}` : '';
    return `Statedoku 🗺️ ${_shortDate()} · ${right}/9${tally}${hint}${gold}\n${grid.trim()}${rare}`;
  }
  // Backwards-compat: full share text (body + URL)
  function getShareText() { return `${getShareBody()}\n${_shareUrl('text')}`; }

  // Wordle-style share PNG via Canvas 
  // Renders an 800×800 image of the result grid + branding for visual sharing.
  // Used by the Web Share API (files: [...]) when supported, and as a
  // "download image" fallback.
  async function getShareImageBlob() {
    const W = 800, H = 800;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Flat navy with a gold bar on the left edge, as the site: no gradient.
    ctx.fillStyle = '#0F2147';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 10, H);

    // Brand row at top
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('Statedoku', 50, 50);
    ctx.font = '500 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(I18n.t('tagline'), 50, 100);

    // Date + golden chip
    const d = new Date(_dateStr + 'T00:00:00');
    const dateStr = d.toLocaleDateString(_locale(), { year: 'numeric', month: 'long', day: 'numeric' });
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.fillText(dateStr, 50, 150);

    // Stats line
    const stats = _getStats();
    const lang = (typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang()) || 'en';
    const IMG = {
      en: { won: 'Solved!', lost: 'Not this time', streak: 'streak', time: 'time', err: 'mistakes' },
      fr: { won: 'Réussi !', lost: 'Pas cette fois', streak: 'série', time: 'temps', err: 'erreurs' },
      es: { won: '¡Resuelto!', lost: 'Esta vez no', streak: 'racha', time: 'tiempo', err: 'errores' },
    }[lang] || { won: 'Solved!', lost: 'Not this time', streak: 'streak', time: 'time', err: 'mistakes' };
    const elapsed = _solveTime || 0;
    const time = _fmtTime(elapsed);
    const streak = _isToday() ? Math.max(1, _liveStreak(stats)) : 0;
    const errCount = _errors;
    const won = _solved;

    ctx.fillStyle = won ? '#22C55E' : '#DC2626';
    ctx.font = '900 56px Inter, system-ui, sans-serif';
    ctx.fillText(won ? IMG.won : IMG.lost, 50, 200);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    const right = _grid.flat().filter((s, i) => s && _isValidForCell(Math.floor(i / 3), i % 3, s)).length;
    const score = _rarityScore();
    const bits = won
      ? [`${IMG.time} ${time}`, `${IMG.err} ${errCount}/${MAX_ERRORS}`].concat(streak > 1 ? [`${IMG.streak} ${streak}`] : [])
      : [`${right}/9`, `${IMG.err} ${errCount}/${MAX_ERRORS}`];
    if (score != null) bits.push(`${I18n.t('rarity_score')} ${score}`);
    ctx.fillText(bits.join('   ·   '), 50, 275);

    // Result grid 3×3 (centered horizontally)
    const cellSize = 140, cellGap = 16;
    const gridSize = cellSize * 3 + cellGap * 2;
    const gridX = (W - gridSize) / 2;
    const gridY = 340;

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const s = _grid[r][c];
        const correct = s && _isValidForCell(r, c, s);
        const x = gridX + c * (cellSize + cellGap);
        const y = gridY + r * (cellSize + cellGap);
        ctx.fillStyle = correct ? '#22C55E' : (s ? '#DC2626' : '#1F2937');
        ctx.beginPath();
        const radius = 18;
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + cellSize - radius, y);
        ctx.quadraticCurveTo(x + cellSize, y, x + cellSize, y + radius);
        ctx.lineTo(x + cellSize, y + cellSize - radius);
        ctx.quadraticCurveTo(x + cellSize, y + cellSize, x + cellSize - radius, y + cellSize);
        ctx.lineTo(x + radius, y + cellSize);
        ctx.quadraticCurveTo(x, y + cellSize, x, y + cellSize - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.fill();

        // State abbreviation
        if (s) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 56px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s, x + cellSize / 2, y + cellSize / 2);
          ctx.textAlign = 'start';
          ctx.textBaseline = 'top';
        }
      }
    }

    // Footer URL
    ctx.fillStyle = '#F59E0B';
    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.fillText('statedoku.com', 50, H - 70);

    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }
  // expose for share-sheet use
  window.__statedoku_shareImage = getShareImageBlob;

  // Share sheet (multi-platform) 
  const SHARE_PLATFORMS = [
    {
      id: 'whatsapp', label: 'WhatsApp', color: '#25D366',
      icon: '<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413"/>',
      url: (body) => `https://wa.me/?text=${encodeURIComponent(body + '\n' + _shareUrl('whatsapp'))}`,
    },
    {
      id: 'twitter', label: 'X / Twitter', color: '#000000',
      icon: '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>',
      url: (body) => {
        const tweet = `${I18n.t('share_tweet_intro') || "I just played today's Statedoku 🇺🇸, the daily US states puzzle, like Sudoku with American geography."}\n\n${body}\n\n${I18n.t('share_tweet_cta') || '#Statedoku, try it:'}`;
        return `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(_shareUrl('x'))}`;
      },
    },
    {
      id: 'facebook', label: 'Facebook', color: '#1877F2',
      icon: '<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>',
      url: (body) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(_shareUrl('facebook'))}&quote=${encodeURIComponent(body)}`,
    },
    {
      id: 'telegram', label: 'Telegram', color: '#0088CC',
      icon: '<path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>',
      url: (body) => `https://t.me/share/url?url=${encodeURIComponent(_shareUrl('telegram'))}&text=${encodeURIComponent(body)}`,
    },
    {
      id: 'reddit', label: 'Reddit', color: '#FF4500',
      icon: '<path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>',
      url: (body) => `https://reddit.com/submit?title=${encodeURIComponent('Statedoku ' + _shortDate())}&url=${encodeURIComponent(_shareUrl('reddit'))}&text=${encodeURIComponent(body)}`,
    },
    {
      id: 'email', label: 'Email', color: '#525252',
      icon: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="22,6 12,13 2,6"/>',
      url: (body) => `mailto:?subject=${encodeURIComponent('Statedoku ' + _shortDate())}&body=${encodeURIComponent(body + '\n\n' + _shareUrl('email'))}`,
    },
    {
      id: 'sms', label: 'SMS', color: '#34D399',
      icon: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
      url: (body) => `sms:?&body=${encodeURIComponent(body + ' ' + _shareUrl('sms'))}`,
    },
    {
      id: 'copy', label: 'Copy', color: '#0F2147',
      icon: '<rect fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" x="9" y="9" width="13" height="13" rx="2" ry="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      url: null, // handled specially
    },
  ];

  function _buildShareSheet() {
    if (document.getElementById('share-sheet')) return;
    const sheet = document.createElement('div');
    sheet.id = 'share-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML = `
      <div class="share-overlay"></div>
      <div class="share-content">
        <div class="share-head">
          <h3>${I18n.t('share_result') || 'Share your result'}</h3>
          <button class="share-close" type="button" aria-label="${I18n.t('close')}">✕</button>
        </div>
        <pre class="share-preview" id="share-preview"></pre>
        <div class="share-grid">
          ${SHARE_PLATFORMS.map(p => `
            <button class="share-btn" data-share="${p.id}" type="button" style="--brand:${p.color}">
              <span class="share-ico"><svg viewBox="0 0 24 24" fill="currentColor">${p.icon}</svg></span>
              <span class="share-label">${p.label}</span>
            </button>
          `).join('')}
          ${navigator.share ? `
            <button class="share-btn share-btn-native" data-share="native" type="button" style="--brand:#F59E0B">
              <span class="share-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></span>
              <span class="share-label">${I18n.t('share_more_label')}</span>
            </button>` : ''}
        </div>
      </div>
    `;
    document.body.appendChild(sheet);

    sheet.querySelector('.share-close').addEventListener('click', _closeShareSheet);
    sheet.querySelector('.share-overlay').addEventListener('click', _closeShareSheet);
    sheet.addEventListener('keydown', e => { if (e.key === 'Escape') _closeShareSheet(); });
    sheet.querySelectorAll('[data-share]').forEach(btn => {
      btn.addEventListener('click', () => _doShare(btn.dataset.share));
    });
  }

  function _openShareSheet() {
    _buildShareSheet();
    const sheet = document.getElementById('share-sheet');
    const preview = document.getElementById('share-preview');
    if (preview) preview.textContent = getShareBody();
    sheet.classList.add('open');
    Back.watch(_closeShareSheet);
  }
  function _closeShareSheet() {
    const sheet = document.getElementById('share-sheet');
    if (!sheet) return;
    if (sheet.classList.contains('open')) Back.release();
    sheet.classList.remove('open');
  }

  // Copies text. navigator.clipboard is missing on an insecure page and in
  // some in-app browsers, and can refuse; the old selection-based copy is
  // tried next. False when neither worked.
  async function _copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }

  // Copy with a word either way. Until 7 December 2026 a refused copy did
  // nothing at all: no text copied and no message.
  async function _copyResult(full) {
    if (await _copyText(full)) { _showToast(I18n.t('copied') || 'Copied!'); return true; }
    _showCopyByHand(full);
    return false;
  }

  // Nothing could copy: the result is shown, selected, to be copied by hand.
  function _showCopyByHand(full) {
    _openShareSheet();
    const preview = document.getElementById('share-preview');
    if (preview) {
      preview.textContent = full;
      try { const sel = getSelection(); sel.removeAllRanges(); const rg = document.createRange(); rg.selectNodeContents(preview); sel.addRange(rg); } catch (e) {}
    }
    _showToast(I18n.t('copy_failed'), 4000);
  }

  async function _doShare(id) {
    const body = getShareBody();
    if (id === 'copy') {
      if (await _copyText(`${body}\n${_shareUrl('copy')}`)) { _showToast(I18n.t('copied') || 'Copied!'); _closeShareSheet(); }
      else _showCopyByHand(`${body}\n${_shareUrl('copy')}`);
      return;
    }
    if (id === 'native') {
      try { await navigator.share({ text: `${body}\n${_shareUrl('native')}`, url: _shareUrl('native'), title: 'Statedoku' }); }
      catch(e) {}
      _closeShareSheet();
      return;
    }
    const platform = SHARE_PLATFORMS.find(p => p.id === id);
    if (!platform || !platform.url) return;
    window.open(platform.url(body), '_blank', 'noopener,noreferrer,width=620,height=560');
    _closeShareSheet();
  }

  async function share() { _openShareSheet(); }

  function _showToast(msg, ms) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(_showToast._t);
    _showToast._t = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }

  // Stats 
  // A coarse streak band sent with the end of a grid, so loyalty can be
  // followed without identifying anyone. Archive grids do not touch streaks.
  function _isToday() { return _daily; }

  function _streakBand() {
    if (!_isToday()) return 'archive';
    const n = _liveStreak();
    return n <= 0 ? '0' : n === 1 ? '1' : n <= 3 ? '2-3' : n <= 7 ? '4-7' : n <= 30 ? '8-30' : '31+';
  }

  function _getStats() {
    const s = Store.json(CONFIG.STORAGE_KEY + '_stats', null);
    const out = { played:0, won:0, streak:0, maxStreak:0, bestTime:null, lastDate:null };
    // A value that is not what the game wrote (edited by hand, half written)
    // falls back field by field rather than stopping the end of a game.
    if (s && typeof s === 'object') {
      ['played', 'won', 'streak', 'maxStreak'].forEach(k => { if (Number.isFinite(s[k]) && s[k] >= 0) out[k] = Math.floor(s[k]); });
      if (Number.isFinite(s.bestTime) && s.bestTime > 0) out.bestTime = s.bestTime;
      if (typeof s.lastDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastDate)) out.lastDate = s.lastDate;
      if (Array.isArray(s.counted)) out.counted = s.counted.filter(d => typeof d === 'string');
    }
    return out;
  }
  function _setStats(stats) { Store.set(CONFIG.STORAGE_KEY + '_stats', JSON.stringify(stats)); }

  // The streak as it stands today: it is only alive if the last daily grid
  // finished was today's or yesterday's. The stored number is not reset when
  // days are skipped, so the stats showed a streak long gone.
  function _liveStreak(stats) {
    stats = stats || _getStats();
    const today = Puzzle.getTodayStr();
    return (stats.lastDate === today || stats.lastDate === _dayBefore(today)) ? (stats.streak || 0) : 0;
  }

  // A daily grid moves the streak when it is the latest daily grid this
  // browser has finished. A grid of yesterday completed from a tab left open,
  // after today's was already played, must not reset the streak to 1.
  function _movesStreak(stats) {
    return _daily && (!stats.lastDate || stats.lastDate < _dateStr);
  }

  function _isDone(ds) {
    const p = Store.json(CONFIG.STORAGE_KEY + '_progress_' + ds, null);
    return !!(p && (p.solved || p.gameOver));
  }

  // A grid from the archive (1 June 2026 to yesterday) that is not finished
  // on this device, picked at random; null when every one of them is.
  function _randomUnfinished() {
    const today = Puzzle.getTodayStr();
    const pool = [];
    let d = _dayBefore(today);
    for (let i = 0; i < 4000 && d >= FIRST_GRID; i++) {
      if (d !== _dateStr && !_isDone(d)) pool.push(d);
      d = _dayBefore(d);
    }
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }

  // The day before a YYYY-MM-DD date, computed in UTC so the time zone of
  // the player cannot shift it (toISOString of a local midnight did, east of
  // UTC, and streaks never grew in France).
  function _dayBefore(ds) {
    const [y, m, d] = ds.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  }

  // Archive days count as played but never touch the streak, which belongs to
  // the daily puzzle. Each date is counted once.
  function _countOnce(stats) {
    stats.counted = Array.isArray(stats.counted) ? stats.counted : [];
    if (stats.counted.includes(_dateStr) || stats.lastDate === _dateStr) return false;
    stats.counted.push(_dateStr);
    if (stats.counted.length > 400) stats.counted = stats.counted.slice(-400);
    return true;
  }

  function _updateStatsLoss() {
    const stats = _getStats();
    if (!_countOnce(stats)) return;
    stats.played++;
    if (_movesStreak(stats)) {
      stats.streak = 0;
      stats.lastDate = _dateStr;
    }
    _setStats(stats);
    _renderStats(stats);
  }

  function _updateStats(elapsed) {
    const stats = _getStats();
    if (!_countOnce(stats)) return;
    stats.played++; stats.won++;
    if (_movesStreak(stats)) {
      stats.streak  = stats.lastDate === _dayBefore(_dateStr) ? stats.streak + 1 : 1;
      stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
      stats.lastDate  = _dateStr;
    }
    if (elapsed > 0 && (!stats.bestTime || elapsed < stats.bestTime)) stats.bestTime = elapsed;
    _setStats(stats);
    _renderStats(stats);
  }

  function _renderStats(s) {
    s = s || _getStats();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('stat-played',    s.played);
    set('stat-win-rate',  s.played ? Math.round(s.won/s.played*100)+'%' : '-');
    // Streak with progressive fire emoji (longer streak = hotter fire)
    const streakEl = document.getElementById('stat-streak');
    if (streakEl) {
      const n = _liveStreak(s);
      let prefix = '';
      let tier = '';
      if (n >= 30)      { prefix = '🔥 '; tier = 'streak-gold'; }
      else if (n >= 14) { prefix = '🔥 '; tier = 'streak-red'; }
      else if (n >= 7)  { prefix = '🔥 '; tier = 'streak-orange'; }
      else if (n >= 3)  { prefix = '🔥 '; tier = 'streak-warm'; }
      streakEl.textContent = prefix + n;
      streakEl.className = 'stat-value ' + tier;
    }
    set('stat-best-time', s.bestTime ? _fmt(s.bestTime) : '-');
    _renderStatsMore(s);
  }

  // Under the four numbers: the best streak, how many mistakes the won grids
  // took, and the last fourteen days, each one a link to its grid. All of it
  // is read from what this browser already keeps (one saved game per date).
  function _renderStatsMore(s) {
    const modal = document.getElementById('stats-modal');
    const gridEl = modal && modal.querySelector('.stats-grid');
    if (!gridEl) return;
    let box = document.getElementById('stats-more');
    if (!box) {
      box = document.createElement('div');
      box.id = 'stats-more';
      box.className = 'stats-more';
      gridEl.insertAdjacentElement('afterend', box);
    }
    box.textContent = '';
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

    const prefix = CONFIG.STORAGE_KEY + '_progress_';
    const byDate = {};
    Store.keys().forEach(k => {
      if (!k.startsWith(prefix)) return;
      const ds = k.slice(prefix.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || ds < FIRST_GRID) return;
      const p = Store.json(k, null);
      if (p && typeof p === 'object') byDate[ds] = p;
    });

    const wins = [0, 0, 0, 0, 0];
    let lost = 0;
    Object.keys(byDate).forEach(ds => {
      const p = byDate[ds];
      if (p.solved) wins[Math.max(0, Math.min(MAX_ERRORS - 1, p.errors || 0))]++;
      else if (p.gameOver) lost++;
    });

    const best = el('p', 'sm-best');
    best.append(I18n.t('stats_best_streak') + ' ');
    best.appendChild(el('b', null, String(s.maxStreak || 0)));
    box.appendChild(best);

    if (wins.some(Boolean) || lost) {
      box.appendChild(el('h4', 'sm-title', I18n.t('stats_dist_title')));
      const max = Math.max(1, lost, ...wins);
      const list = el('div', 'sm-bars');
      list.setAttribute('role', 'list');
      const bar = (label, n, cls) => {
        const row = el('div', 'sm-bar' + (cls ? ' ' + cls : ''));
        row.setAttribute('role', 'listitem');
        row.appendChild(el('span', 'sm-k', label));
        const track = el('span', 'sm-track');
        const fill = el('span', 'sm-fill');
        fill.style.width = Math.round(100 * n / max) + '%';
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(el('span', 'sm-n', String(n)));
        list.appendChild(row);
      };
      wins.forEach((n, i) => bar(String(i), n));
      bar(I18n.t('stats_lost'), lost, 'lost');
      box.appendChild(list);
    }

    box.appendChild(el('h4', 'sm-title', I18n.t('stats_last_days')));
    const days = el('div', 'sm-days');
    const home = { fr: '/fr/', es: '/es/' }[I18n.getLang()] || '/';
    const today = Puzzle.getTodayStr();
    const dates = [];
    let d = today;
    for (let i = 0; i < 14 && d >= FIRST_GRID; i++) { dates.unshift(d); d = _dayBefore(d); }
    dates.forEach(ds => {
      const p = byDate[ds];
      const st = !p ? 'empty' : p.solved ? 'solved' : p.gameOver ? 'lost' : 'progress';
      const a = el('a', 'sm-day sm-' + st + (ds === today ? ' sm-today' : ''), String(Number(ds.slice(8))));
      a.href = ds === today ? home : home + '?date=' + ds;
      const long = new Date(ds + 'T00:00:00').toLocaleDateString(_locale(), { weekday: 'long', month: 'long', day: 'numeric' });
      a.setAttribute('aria-label', `${long}, ${I18n.t('st_' + st)}`);
      a.title = `${long}, ${I18n.t('st_' + st)}`;
      days.appendChild(a);
    });
    box.appendChild(days);
    const links = el('div', 'sm-links');
    const arch = el('a', 'sm-archive', I18n.t('stats_all_days'));
    arch.href = home + 'archive/';
    links.appendChild(arch);
    // The whole site's progress (the 21 games too) is a panel of its own,
    // js/progress.js, loaded by config.js when it is first opened.
    if (typeof window.openProgress === 'function') {
      const pb = el('button', 'sm-progress', I18n.t('stats_progress'));
      pb.type = 'button';
      pb.addEventListener('click', () => {
        document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open'));
        window.openProgress();
      });
      links.appendChild(pb);
    }
    box.appendChild(links);
  }

  function _fmt(s) { return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }

  // Persistence 
  function _snapshot() {
    return { grid:_grid, solved:_solved, gameOver:_gameOver, gaveUp:_gaveUp, startTime:_startTime, errors:_errors, solveTime:_solveTime, goldenFound:_goldenFound, hint:_hint, tried:_tried, activeMs:Math.round(_elapsedMs()) };
  }

  function _saveProgress() {
    // A grid already finished in another tab is never written over by this
    // one: this tab takes the finished game instead.
    if (!_solved && !_gameOver) {
      const d = Store.json(_progressKey(), null);
      if (d && (d.solved || d.gameOver)) { setTimeout(_syncFromStorage, 0); return false; }
    }
    Store.set(_progressKey(), JSON.stringify(_snapshot()));
    return true;
  }

  // What makes two saved games the same game, whatever the time played.
  const _sig = x => JSON.stringify([x.grid, !!x.solved, !!x.gameOver, x.errors || 0, x.hint || null, x.tried || {}]);

  const _emptyGrid = () => [[null,null,null],[null,null,null],[null,null,null]];

  // A saved game as the board can hold it. Anything that is not what the
  // game writes (a grid of another shape, a state that does not exist, a
  // state that does not fit its cell in a game still on) is dropped.
  function _normalise(d) {
    const n = {};
    const g = _emptyGrid();
    if (Array.isArray(d.grid)) {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const v = Array.isArray(d.grid[r]) ? d.grid[r][c] : null;
        if (typeof v === 'string' && _stateMap[v]) g[r][c] = v;
      }
    }
    n.grid      = g;
    n.solved    = !!d.solved;
    n.gameOver  = !!d.gameOver && !n.solved;
    n.startTime = Number.isFinite(d.startTime) ? d.startTime : (_startTime || Date.now());
    n.errors    = Number.isInteger(d.errors) ? Math.max(0, Math.min(MAX_ERRORS, d.errors)) : 0;
    n.gaveUp    = !!d.gaveUp;
    n.solveTime = Number.isFinite(d.solveTime) ? d.solveTime : null;
    n.goldenFound = !!d.goldenFound;
    n.hint = d.hint && Number.isInteger(d.hint.r) && Number.isInteger(d.hint.c) ? d.hint : null;
    n.activeMs = Number.isFinite(d.activeMs) && d.activeMs > 0 ? d.activeMs : 0;
    n.tried = {};
    if (d.tried && typeof d.tried === 'object' && !Array.isArray(d.tried)) {
      Object.keys(d.tried).forEach(k => {
        if (/^[0-2],[0-2]$/.test(k) && Array.isArray(d.tried[k])) n.tried[k] = d.tried[k].filter(id => typeof id === 'string' && _stateMap[id]);
      });
    }
    // Defensive: detect corrupt progress (states visible but game not won/lost)
    // This can happen after a dev panel "Solve" run, or a stale wrong-flash save.
    // Any non-locked (i.e. not a correct placement) state in the grid is a leak.
    if (!n.solved && !n.gameOver) {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        if (n.grid[r][c] && !_isValidForCell(r, c, n.grid[r][c])) n.grid[r][c] = null;
      }
    }
    return n;
  }

  function _adopt(n) {
    _grid = n.grid; _solved = n.solved; _gameOver = n.gameOver; _startTime = n.startTime;
    _errors = n.errors; _gaveUp = n.gaveUp; _solveTime = n.solveTime; _goldenFound = n.goldenFound;
    _hint = n.hint; _activeMs = n.activeMs; _tried = n.tried;
    _completed = null;
  }

  function _loadProgress() {
    const d = Store.json(_progressKey(), null);
    if (!d || typeof d !== 'object') { _startTime = Date.now(); return; }
    try {
      const n = _normalise(d);
      _adopt(n);
      // What was saved is not what the board holds: write the board back, so
      // that this tab and any other agree on one game.
      if (_sig(d) !== _sig(n)) _saveProgress();
      if (!_solved && !_gameOver && _errors >= MAX_ERRORS) setTimeout(() => _triggerGameOver(), 100);
      else if (_gameOver) setTimeout(() => _showGameOverBanner(), 100);
    } catch(e) { _grid = _emptyGrid(); _solved = _gameOver = false; _errors = 0; _startTime = Date.now(); }
  }

  // The same grid open in two tabs (or a tab brought back from the
  // background): take what the other one saved. Until 7 December 2026 each
  // tab wrote its own copy over the other's, so a move made in one vanished
  // on the next move in the other, and a tab left behind could write an
  // unfinished grid over a solved one.
  function _syncFromStorage() {
    if (!_puzzle || !_started || _noSync) return;
    const d = Store.json(_progressKey(), null);
    if (!d || typeof d !== 'object') return;
    let n;
    try { n = _normalise(d); } catch (e) { return; }
    // The refused state is on the board for the flash only: compare with
    // the game as it was saved when the mistake was counted.
    if (_sig(n) === (_wrongFlash ? _wrongFlash.saved : _sig(_snapshot()))) return;
    if (_wrongFlash) _wrongFlash(true);
    const wasOver = _solved || _gameOver;
    const keepMs = _elapsedMs();
    _clockRun(false);
    _adopt(n);
    _activeMs = Math.max(_activeMs, keepMs);
    _closeSearch();
    _selectedCell = null;
    _renderCells();
    _updateScore();
    if (_solved || _gameOver) {
      if (!wasOver) {
        const nd = document.getElementById('newday'); if (nd) nd.remove();
        if (_solved) _showSolvedBanner(); else _showGameOverBanner();
      }
    } else {
      if (wasOver) {
        // The saved game was reset elsewhere (dev panel): start over cleanly.
        ['solved-banner', 'gameover-banner'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
      }
      _clockRun(!document.hidden);
      // Five mistakes saved by a tab that closed before ending the game.
      if (_errors >= MAX_ERRORS) setTimeout(() => { if (!_solved && !_gameOver && _errors >= MAX_ERRORS) _triggerGameOver(); }, 1500);
    }
  }

  // Reminder toggle (inside stats modal) 
  function _refreshReminderUI() {
    const row = document.getElementById('reminder-row');
    if (!row || typeof Reminders === 'undefined') return;
    const enabled = Reminders.isEnabled();
    const pref = Reminders.getPref();
    const status = document.getElementById('reminder-status');
    const btn = document.getElementById('reminder-toggle');
    const time = document.getElementById('reminder-time');
    if (enabled && pref) {
      if (status) status.textContent = (I18n.t('remind_on') || 'On, daily at') + ' ' + pref.time;
      if (btn) btn.textContent = I18n.t('disable') || 'Disable';
      if (time) time.value = pref.time;
    } else {
      if (status) {
        const perm = Reminders.permission();
        if (perm === 'denied')      status.textContent = I18n.t('remind_blocked') || 'Blocked by browser';
        else if (perm === 'unsupported') status.textContent = I18n.t('remind_unsupported') || 'Not supported here';
        else                        status.textContent = I18n.t('remind_off') || 'Off';
      }
      if (btn) btn.textContent = I18n.t('enable') || 'Enable';
    }
  }

  async function _toggleReminder() {
    if (typeof Reminders === 'undefined') return;
    const time = document.getElementById('reminder-time')?.value || '09:00';
    if (Reminders.isEnabled()) {
      Reminders.disable();
    } else {
      const r = await Reminders.enable(time);
      if (!r.ok && r.reason === 'denied') {
        alert(I18n.t('remind_help') || 'Browser notifications are blocked. Enable them in your browser settings, then try again.');
      } else if (!r.ok && r.reason === 'unsupported') {
        alert('Your browser does not support notifications.');
      }
    }
    _refreshReminderUI();
  }

  // Public 
  function showStats()     { _renderStats(); document.getElementById('stats-modal').classList.add('open'); _refreshReminderUI(); }
  function showHowToPlay() { document.getElementById('howto-modal').classList.add('open'); }
  function rerender()      { if (_puzzle) { _render(); _updateDateDisplay(); } }

  // Dev helpers (exposed for /superadmin panel) 
  function _devGetPuzzle()  { return _puzzle; }
  function _devGetGrid()    { return _grid; }
  function _devSolve()      {
    if (!_puzzle) return;
    _grid = _puzzle.solution.map(r => r.slice());
    _solved = true; _gameOver = false; _errors = 0;
    _noSync = true;
    // NOTE: do NOT call _saveProgress(), dev solves should not pollute the
    // player's localStorage. On reload, the grid will be blank again.
    _renderCells(); _updateScore();
    setTimeout(() => _showSolvedBanner(), 100);
  }
  function _devRevealRow(r) {
    if (!_puzzle) return;
    for (let c = 0; c < 3; c++) _grid[r][c] = _puzzle.solution[r][c];
    _renderCells(); _updateScore(); _saveProgress();
    _checkSolved();
  }
  function _devResetCurrent() {
    localStorage.removeItem(CONFIG.STORAGE_KEY + '_progress_' + _dateStr);
    localStorage.removeItem(CONFIG.STORAGE_KEY + '_puzzle_'   + _dateStr);
    location.reload();
  }

  // Golden State helpers 
  function _bumpStat(key, delta) {
    try {
      const cur = parseInt(Store.get(CONFIG.STORAGE_KEY + '_' + key) || '0', 10);
      Store.set(CONFIG.STORAGE_KEY + '_' + key, String(cur + delta));
    } catch {}
  }

  function _showGoldenToast(stateId) {
    const state = _stateMap[stateId];
    const name = state ? state.names[I18n.getLang()] : stateId;
    // Reuse the announcer for a11y
    _announce((I18n.t('golden_found') || 'Golden State found: {state}').replace('{state}', name));
    // The homepages stay plain (25 October 2026): no gold card with a star,
    // which also sat on the picker's input for four seconds.
    if (document.body.classList.contains('home')) return;
    // Visual toast
    let toast = document.getElementById('golden-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'golden-toast';
      toast.className = 'golden-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span class="gt-star">🌟</span><span class="gt-text"><strong>${I18n.t('golden_toast_title') || 'Golden State!'}</strong><br><small>${(I18n.t('golden_toast_detail') || '{state} satisfies all 3 column criteria').replace('{state}', name)}</small></span>`;
    toast.classList.remove('show');
    // Force reflow so the animation re-triggers
    void toast.offsetWidth;
    toast.classList.add('show');
    clearTimeout(_showGoldenToast._t);
    _showGoldenToast._t = setTimeout(() => toast.classList.remove('show'), 3800);
    // Light haptic on mobile
    if (navigator.vibrate) { try { navigator.vibrate([20, 30, 20]); } catch {} }
  }

  return { init, share, showStats, showHowToPlay, giveUp, rerender, closePicker, _toggleReminder,
           isReady: () => _started,
           _dev: { getPuzzle:_devGetPuzzle, getGrid:_devGetGrid, solve:_devSolve, revealRow:_devRevealRow, resetCurrent:_devResetCurrent } };
})();

// SUPERADMIN DEV PANEL 
const DevPanel = (() => {
  let _open = false;
  let _activeTab = 'tools'; // 'tools' | 'constraints'

  // Constraint categories (id-prefix-based; matches puzzle.js constraints)
  const CATEGORIES = [
    { key: 'region',   label: 'Regions',           ids: ['region_west','region_south','region_midwest','region_northeast'] },
    { key: 'sub',      label: 'Subregions',        ids: ['sub_new_england','sub_mid_atlantic','sub_deep_south','sub_plains','sub_mountain'] },
    { key: 'belts',    label: 'Belts & zones',     ids: ['sun_belt','snow_belt','corn_belt','wheat_belt','cotton_belt','bible_belt','rust_belt'] },
    { key: 'pop',      label: 'Population',        ids: ['pop_lt1m','pop_1m5m','pop_5m10m','pop_gt10m'] },
    { key: 'coast',    label: 'Coastline / borders', ids: ['coast_atlantic','coast_pacific','coast_gulf','coast_great_lakes','landlocked','border_canada','border_mexico'] },
    { key: 'tz',       label: 'Timezones',         ids: ['tz_eastern','tz_central','tz_mountain','tz_pacific','multi_timezone'] },
    { key: 'politics', label: 'Politics',          ids: ['political_red','political_blue','political_swing','trump_2024','biden_2020'] },
    { key: 'hist',     label: 'History',           ids: ['original_13','confederate','statehood_pre_1800','statehood_1900s'] },
    { key: 'geo',      label: 'Geography',         ids: ['on_mississippi','mt_rockies','mt_appalachians','desert_state','four_corners','great_plains','appalachian','tornado_alley','hurricane_zone','earthquake_zone','has_volcano','has_glaciers','on_appalachian_trail','on_continental_divide','has_caves','high_elevation','low_elevation','route_66'] },
    { key: 'cities',   label: 'Cities & geography',ids: ['has_million_city','largest_state','smallest_state','capital_named_after_president','capital_starts_with_s','borders_6_plus','borders_few'] },
    { key: 'sports',   label: 'Pro sports',        ids: ['has_nba','no_pro_team'] },
    { key: 'name-origin',label: 'Name origin',     ids: ['name_native_origin','name_spanish_origin','name_royalty_origin'] },
    { key: 'name-prop',label: 'Name properties',   ids: ['two_word_name','ends_in_vowel','double_letter','vowel_start','consonant_start','has_new','ends_in_a','ends_in_o','ends_in_e','ends_in_n','ends_in_s','starts_and_ends_vowel','contains_letter_k','contains_letter_w','contains_letter_v','contains_letter_y','short_name','long_name','double_s','two_word_starts_n'] },
    { key: 'name-len', label: 'Name length',       ids: ['letters_6','letters_7','letters_8','letters_9'] },
    { key: 'name-start',label:'Starts with letter',ids: ['starts_a','starts_i','starts_m','starts_n','starts_w'] },
  ];

  function _enabled() {
    return typeof Admin !== 'undefined' && Admin.isAuthenticated();
  }

  function _enable() {
    if (!document.getElementById('dev-fab')) _mount();
  }

  function _mount() {
    // Floating button
    const fab = document.createElement('button');
    fab.id = 'dev-fab';
    fab.innerHTML = '⚡';
    fab.title = 'Dev panel (Shift+D)';
    fab.addEventListener('click', toggle);
    document.body.appendChild(fab);

    // Panel
    const panel = document.createElement('div');
    panel.id = 'dev-panel';
    panel.innerHTML = `
      <div class="dev-head">
        <strong>⚡ DEV PANEL</strong>
        <button class="dev-close" aria-label="Close">✕</button>
      </div>
      <div class="dev-tabs">
        <button class="dev-tab active" data-tab="tools">Tools</button>
        <button class="dev-tab" data-tab="constraints">Constraints</button>
      </div>
      <div class="dev-body" id="dev-tab-tools">
        <label class="dev-row">
          <span>Jump to date</span>
          <input type="date" id="dev-date" value="${_dateParam() || Puzzle.getTodayStr()}">
        </label>
        <div class="dev-row dev-buttons">
          <button data-act="prev">◀ Prev day</button>
          <button data-act="today">Today</button>
          <button data-act="next">Next day ▶</button>
        </div>
        <div class="dev-row dev-buttons">
          <button data-act="rand">🎲 Random date</button>
          <button data-act="rand7">+7 days random</button>
        </div>
        <div class="dev-row dev-buttons">
          <button data-act="reset">↺ Reset this puzzle</button>
          <button data-act="solve">✓ Auto-solve</button>
        </div>
        <div class="dev-row dev-buttons">
          <button data-act="wipe" class="danger">🗑 Wipe ALL local data</button>
        </div>
        <div class="dev-row dev-buttons">
          <button data-act="dashboard">📊 Open admin dashboard</button>
          <button data-act="tweets">🐦 100 tweets bank</button>
        </div>
        <div class="dev-info" id="dev-info"></div>
        <div class="dev-section-title">Feature flags</div>
        <label class="dev-flag-row">
          <span><strong>Ads</strong><br><small>Enable AdSense slots + consent banner for everyone</small></span>
          <input type="checkbox" id="dev-flag-ads">
        </label>
        <div class="dev-row dev-buttons">
          <button data-act="logout" class="danger">🔒 Lock admin (logout)</button>
        </div>
      </div>
      <div class="dev-body" id="dev-tab-constraints" style="display:none">
        <div class="dev-cstr-toolbar">
          <input type="search" id="dev-cstr-search" placeholder="Filter…">
          <button data-act="cstr-reset-all" class="dev-mini">Re-enable all</button>
        </div>
        <div class="dev-cstr-summary" id="dev-cstr-summary"></div>
        <div id="dev-cstr-list"></div>
        <div class="dev-cstr-hint">
          ℹ Changes apply to future puzzles. To regenerate the current one, switch to <strong>Tools</strong> and click <strong>↺ Reset this puzzle</strong>.
        </div>
      </div>
    `;
    document.body.appendChild(panel);

    panel.querySelector('.dev-close').addEventListener('click', toggle);
    panel.querySelectorAll('[data-act]').forEach(btn =>
      btn.addEventListener('click', () => _act(btn.dataset.act)));
    panel.querySelectorAll('.dev-tab').forEach(btn =>
      btn.addEventListener('click', () => _switchTab(btn.dataset.tab)));
    document.getElementById('dev-date').addEventListener('change', e =>
      _goto(e.target.value));
    document.getElementById('dev-cstr-search').addEventListener('input', e =>
      _renderConstraints(e.target.value));

    document.addEventListener('keydown', e => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) toggle();
    });

    _refreshInfo();
    _renderConstraints();
    _initAdsToggle();
  }

  function _switchTab(name) {
    _activeTab = name;
    document.querySelectorAll('.dev-tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === name));
    document.getElementById('dev-tab-tools').style.display = name === 'tools' ? '' : 'none';
    document.getElementById('dev-tab-constraints').style.display = name === 'constraints' ? '' : 'none';
  }

  async function _renderConstraints(filter) {
    const list = document.getElementById('dev-cstr-list');
    const summary = document.getElementById('dev-cstr-summary');
    if (!list) return;

    const states = await Puzzle.loadStates();
    const disabled = new Set(Puzzle.getDisabled());
    const allIds = new Set(Puzzle.getAllConstraints());
    const allRowGroups = Puzzle.getAllRowGroups();
    const q = (filter || '').trim().toLowerCase();

    summary.innerHTML = `<strong>${allIds.size - disabled.size}</strong> active / ${allIds.size} total &nbsp;·&nbsp; <strong>${disabled.size}</strong> disabled`;

    list.innerHTML = '';
    CATEGORIES.forEach(cat => {
      const visible = cat.ids.filter(id => allIds.has(id) && (!q ||
        id.toLowerCase().includes(q) ||
        (I18n.constraint(id) || '').toLowerCase().includes(q)));
      if (visible.length === 0) return;

      const enabledCount = visible.filter(id => !disabled.has(id)).length;
      const section = document.createElement('div');
      section.className = 'dev-cstr-cat';
      section.innerHTML = `
        <div class="dev-cstr-cat-head">
          <span>${cat.label}</span>
          <span class="dev-cstr-cat-count">${enabledCount}/${visible.length}</span>
          <button class="dev-mini" data-cat-toggle="${cat.key}">Toggle all</button>
        </div>
      `;

      visible.forEach(id => {
        const count = Puzzle.countMatching(id, states);
        const isDisabled = disabled.has(id);
        const item = document.createElement('label');
        item.className = 'dev-cstr-item' + (isDisabled ? ' off' : '');
        item.innerHTML = `
          <input type="checkbox" data-cstr="${id}" ${isDisabled ? '' : 'checked'}>
          <span class="dev-cstr-label">${I18n.constraint(id) || id}</span>
          <span class="dev-cstr-meta">${count}</span>
        `;
        section.appendChild(item);
      });

      list.appendChild(section);

      section.querySelector('[data-cat-toggle]').addEventListener('click', () => {
        const allOn = visible.every(id => !disabled.has(id));
        visible.forEach(id => allOn ? disabled.add(id) : disabled.delete(id));
        Puzzle.setDisabled([...disabled]);
        _renderConstraints(filter);
        _refreshInfo();
      });

      section.querySelectorAll('[data-cstr]').forEach(cb => {
        cb.addEventListener('change', () => {
          const id = cb.dataset.cstr;
          if (cb.checked) disabled.delete(id); else disabled.add(id);
          Puzzle.setDisabled([...disabled]);
          cb.closest('.dev-cstr-item').classList.toggle('off', !cb.checked);
          _refreshSummary();
        });
      });
    });

    // Also show count of viable row groups (with current disabled set)
    const viableGroups = allRowGroups.filter(g => !g.some(c => disabled.has(c))).length;
    summary.innerHTML += ` &nbsp;·&nbsp; <strong>${viableGroups}</strong> row groups available`;
  }

  function _refreshSummary() {
    const disabled = new Set(Puzzle.getDisabled());
    const allIds = Puzzle.getAllConstraints();
    const allRowGroups = Puzzle.getAllRowGroups();
    const viableGroups = allRowGroups.filter(g => !g.some(c => disabled.has(c))).length;
    const summary = document.getElementById('dev-cstr-summary');
    if (summary) {
      summary.innerHTML = `<strong>${allIds.length - disabled.size}</strong> active / ${allIds.length} total &nbsp;·&nbsp; <strong>${disabled.size}</strong> disabled &nbsp;·&nbsp; <strong>${viableGroups}</strong> row groups available`;
    }
  }

  function _act(name) {
    const p = Game._dev.getPuzzle();
    if (name === 'prev') return _goto(_shiftDate(-1));
    if (name === 'next') return _goto(_shiftDate(+1));
    if (name === 'today') return _goto(Puzzle.getTodayStr());
    if (name === 'rand') return _goto(_randomDate());
    if (name === 'rand7') return _goto(_shiftDate(Math.floor(Math.random() * 7) + 1));
    if (name === 'reset') return Game._dev.resetCurrent();
    if (name === 'solve') return Game._dev.solve();
    if (name === 'wipe') {
      if (confirm('Wipe all Statedoku localStorage? This clears every cached puzzle, progress and stats.')) {
        Object.keys(localStorage).filter(k => k.startsWith(CONFIG.STORAGE_KEY)).forEach(k => localStorage.removeItem(k));
        location.reload();
      }
    }
    if (name === 'cstr-reset-all') {
      Puzzle.setDisabled([]);
      _renderConstraints(document.getElementById('dev-cstr-search')?.value || '');
    }
    if (name === 'logout') {
      if (confirm('Lock the admin panel? You will need the password again to return.')) {
        Admin.logout();
      }
    }
    if (name === 'dashboard') window.open('/admin/dashboard/', '_blank');
    if (name === 'tweets') window.open('/marketing/tweets.html', '_blank');
  }

  function _initAdsToggle() {
    const cb = document.getElementById('dev-flag-ads');
    if (!cb) return;
    const stored = localStorage.getItem('statedoku_ads_force');
    cb.checked = (stored === '1') || (stored === null && CONFIG.ADS_ENABLED);
    cb.addEventListener('change', () => {
      localStorage.setItem('statedoku_ads_force', cb.checked ? '1' : '0');
      if (confirm('Ads flag changed. Reload to apply?')) location.reload();
    });
  }

  function _shiftDate(days) {
    const cur = _dateParam() || Puzzle.getTodayStr();
    const [y,m,d] = cur.split('-').map(Number);
    const dt = new Date(y, m-1, d);
    dt.setDate(dt.getDate() + days);
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
  }

  function _randomDate() {
    // Random date in 2025-2027 range
    const start = new Date(2025, 0, 1).getTime();
    const end   = new Date(2027, 11, 31).getTime();
    const dt = new Date(start + Math.random() * (end - start));
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
  }

  function _goto(dateStr) {
    const url = new URL(location.href);
    url.searchParams.set('date', dateStr);
    url.searchParams.set('dev', '1');
    location.href = url.toString();
  }

  function _refreshInfo() {
    const p = Game._dev.getPuzzle();
    const el = document.getElementById('dev-info');
    if (!el || !p) return;
    const solStr = p.solution.flat().join(' · ');
    el.innerHTML = `
      <div><strong>Date:</strong> ${p.date}</div>
      <div><strong>Rows:</strong> ${p.rows.join(' / ')}</div>
      <div><strong>Cols:</strong> ${p.cols.join(' / ')}</div>
      <div><strong>Solution:</strong> ${solStr}</div>
    `;
  }

  function toggle() {
    _open = !_open;
    const panel = document.getElementById('dev-panel');
    if (panel) panel.classList.toggle('open', _open);
    if (_open) _refreshInfo();
  }

  return { check: () => { if (_enabled()) _enable(); }, enable: _enable };
})();

// DOM wiring 
document.addEventListener('DOMContentLoaded', async () => {
  const path        = location.pathname;
  const langFromPath = path.includes('/fr/') ? 'fr' : path.includes('/es/') ? 'es' : null;

  // The translations and the state data come over the network. When one
  // does not arrive, two more tries, then a plain message with a button,
  // written here because the translations may be what is missing. The page
  // used to stay on its grey placeholder with no word and no way out.
  const FAIL = {
    en: ['The grid could not load. Check your connection.', 'Try again'],
    fr: ["La grille n'a pas pu se charger. Vérifie ta connexion.", 'Réessayer'],
    es: ['La cuadrícula no se pudo cargar. Revisa tu conexión.', 'Reintentar'],
  }[langFromPath || 'en'];
  const loading = document.getElementById('loading');
  let booting = false;
  let missingScript = false;   // puzzle.js, i18n.js or config.js did not arrive: only a reload can fetch it
  async function boot(manual) {
    if (booting || Game.isReady()) return;
    booting = true;
    if (loading) { loading.classList.remove('load-failed'); loading.textContent = ''; }
    const tries = manual ? 1 : 3;
    for (let i = 0; i < tries; i++) {
      try {
        await I18n.init(langFromPath);
        await Game.init(_dateParam() || Puzzle.getTodayStr());
        booting = false;
        return;
      } catch (e) {
        missingScript = e instanceof ReferenceError;
        if (missingScript) break;
        if (i < tries - 1) await new Promise(r => setTimeout(r, 800 * (i + 1)));
      }
    }
    booting = false;
    if (Game.isReady() || !loading) return;
    loading.classList.add('load-failed');
    loading.setAttribute('role', 'alert');
    const p = document.createElement('p');
    p.textContent = FAIL[0];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'load-retry';
    btn.textContent = FAIL[1];
    btn.addEventListener('click', () => { if (missingScript) location.reload(); else boot(true); });
    loading.append(p, btn);
  }
  window.addEventListener('online', () => { if (!Game.isReady() && !missingScript) boot(true); });
  // The buttons and dialogs below do not wait for the game: they are wired
  // first, so the rules can be read and closed while the grid loads, and
  // still work when it does not.

  // Close search panel on overlay click or Escape
  document.getElementById('sp-overlay')?.addEventListener('click', () => Game.closePicker());

  // Close modals
  document.querySelectorAll('.modal-close, .modal-overlay').forEach(el =>
    el.addEventListener('click', () =>
      document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'))));

  document.querySelectorAll('.modal-content').forEach(el =>
    el.addEventListener('click', e => e.stopPropagation()));

  // Keyboard: an opened modal takes focus, Escape closes it (and the picker),
  // and focus goes back to whatever opened it.
  document.querySelectorAll('.modal').forEach(m => {
    new MutationObserver(() => {
      const open = m.classList.contains('open');
      if (open && !m._opener) {
        m._opener = document.activeElement;
        Back.watch(() => m.classList.remove('open'));
        const target = m.querySelector('.modal-close') || m.querySelector('button, a[href], input');
        if (target) setTimeout(() => { try { target.focus(); } catch (e) {} }, 30);
      } else if (!open && m._opener) {
        Back.release();
        const back = m._opener; m._opener = null;
        if (back && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) {} }
      }
    }).observe(m, { attributes: true, attributeFilter: ['class'] });
    // The rules open on a first visit during Game.init, before this observer
    // exists: give that dialog the focus too.
    if (m.classList.contains('open') && !m._opener) {
      m._opener = document.body;
      Back.watch(() => m.classList.remove('open'));
      const t = m.querySelector('.modal-close') || m.querySelector('button, a[href], input');
      if (t) setTimeout(() => { try { t.focus(); } catch (e) {} }, 30);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = document.querySelectorAll('.modal.open');
    if (open.length) { open.forEach(m => m.classList.remove('open')); return; }
    const panel = document.getElementById('search-panel');
    if (panel && panel.classList.contains('open') && !e.target.closest('#search-panel')) Game.closePicker();
  });

  // Lang switcher
  document.querySelectorAll('.lang-btn').forEach(btn =>
    btn.addEventListener('click', () => I18n.setLang(btn.dataset.lang)));

  // Buttons
  document.getElementById('btn-share')?.addEventListener('click', () => Game.share());
  document.getElementById('btn-giveup')?.addEventListener('click', () => Game.giveUp());
  document.getElementById('howto-play')?.addEventListener('click', () =>
    document.getElementById('howto-modal')?.classList.remove('open'));
  document.getElementById('btn-stats')?.addEventListener('click', () => { if (Game.isReady()) Game.showStats(); });
  document.getElementById('btn-howto')?.addEventListener('click', () => Game.showHowToPlay());
  document.getElementById('btn-share-banner')?.addEventListener('click', () => Game.share());
  document.getElementById('btn-share-gameover-banner')?.addEventListener('click', () => Game.share());
  document.getElementById('stats-email-cta')?.addEventListener('click', () => {
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'));
    if (typeof EmailReminder !== 'undefined') EmailReminder.openModal();
  });

  await boot(false);

  // Dev panel, auto-mounts if ?dev=1 in URL, or if previously enabled
  DevPanel.check();
});
