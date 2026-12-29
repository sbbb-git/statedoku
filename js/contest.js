// The candidates' contest (30 December 2026): the page /contest/ and, for a
// player who joined it, one line under the result of the daily game.
// game.js loads this file only when statedoku_v1_contest exists, after adding
// the finished grid to statedoku_v1_contest_q; nobody else ever fetches it.
(function () {
  'use strict';
  var ME = 'statedoku_v1_contest', Q = 'statedoku_v1_contest_q', FIRST = '2026-10-27';
  var NOTE = {
    cap: 'You already have your 5 grids for today. New points from midnight, New York time.',
    already: 'This grid was already counted.',
    closed: 'The contest is over, so this grid adds no points.',
    gaveup: 'A grid you give up adds no points.'
  };
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function n(x, one, many) { return x + ' ' + (x === 1 ? one : many); }

  function post(body) {
    return fetch('/api/contest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); });
  }

  // Sends the finished grids that wait, oldest first. One that the server could
  // not take now (no network, two grids too close) stays for the next try.
  var sending = null;
  function flush() {
    if (sending) return sending;
    var me = read(ME), last = null;
    function next() {
      var q = read(Q) || [];
      if (!me || !q.length) return Promise.resolve(last);
      var g = q[0];
      return post({ action: 'grid', token: me.token, date: g.date, won: g.won, picks: g.picks }).then(function (j) {
        if (j.counted === 'fast') { setTimeout(function () { flush().then(redraw); }, 21000); last = j; return last; }
        if (j.status >= 500 || j.status === 429) return last;
        var rest = (read(Q) || []).filter(function (x) { return x.date !== g.date; });
        write(Q, rest.length ? rest : null);
        last = j;
        return next();
      });
    }
    sending = next().catch(function () { return last; }).then(function (r) { sending = null; return r; });
    return sending;
  }

  function finishedHere(d) { var p = read('statedoku_v1_progress_' + d); return !!(p && (p.solved || p.gameOver)); }
  // The latest grid that can still score: not counted, not finished on this device.
  function nextGrid(dates) {
    var now = new Date(), t = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), first = true;
    for (; ; t -= 86400000) {
      var d = new Date(t).toISOString().slice(0, 10);
      if (d < FIRST) return null;
      if ((dates || []).indexOf(d) < 0 && !finishedHere(d)) return { date: d, href: first ? '/' : '/?date=' + d, today: first };
      first = false;
    }
  }

  // ---- Under the result of the daily game -----------------------------------
  var shown = null;
  function result(which, gaveUp) {
    shown = [which, gaveUp];
    var host = document.getElementById(which + '-banner');
    if (!host || !read(ME)) return Promise.resolve();
    return flush().then(function (j) { draw(host, j, gaveUp); });
  }
  function redraw(j) {
    if (page) return load();
    if (shown) draw(document.getElementById(shown[0] + '-banner'), j, shown[1]);
  }
  function draw(host, j, gaveUp) {
    var box = host.querySelector('.contest-line');
    if (!box) {
      box = el('div', 'contest-line');
      box.style.cssText = 'width:100%;max-width:420px;margin:12px auto 0;padding:10px 12px;border:2px solid #0F2147;border-radius:12px;background:#fff;color:#0F2147;font-size:.95rem;line-height:1.45;text-align:center';
      box.setAttribute('role', 'status');
      var row = host.querySelector('.next-row');
      if (row) host.insertBefore(box, row); else host.appendChild(box);
    }
    box.textContent = '';
    var friend = !!(read(ME) || {}).friend, msg;
    if (gaveUp) msg = NOTE.gaveup;
    else if (!j) msg = 'Your grid is saved. It will be sent when the connection is back.';
    else if (j.counted === 'yes') {
      msg = friend ? (j.played >= 3 ? 'Thank you! You played your 3 grids and your friend got the points.' : 'Grid ' + j.played + ' of 3 for your friend.')
        : '+' + j.gained + ' points. You have ' + j.points + ' points, rank ' + j.rank + ' of ' + j.players + '.';
    } else if (j.counted === 'fast') msg = 'Your grid will be counted in a few seconds.';
    else msg = NOTE[j.counted] || NOTE[j.error] || 'This grid could not be counted.';
    box.appendChild(el('b', '', 'Contest: '));
    box.appendChild(document.createTextNode(msg + ' '));
    if (!(friend && j && j.played >= 3)) {
      var g = nextGrid(j && j.dates);
      if (g && !(j && (j.counted === 'cap' || j.error))) { var a = el('a', '', 'Next grid that counts'); a.href = g.href; a.style.cssText = 'color:#0F2147;font-weight:700'; box.appendChild(a); box.appendChild(document.createTextNode(' · ')); }
    }
    var c = el('a', '', friend ? 'My progress' : 'Ranking'); c.href = '/contest/'; c.style.cssText = 'color:#0F2147;font-weight:700';
    box.appendChild(c);
  }

  // ---- The page --------------------------------------------------------------
  var page = document.getElementById('contest');
  var invite = (location.search.match(/[?&]i=([0-9a-f]{8})(?:&|$)/) || [])[1];
  var closed = false;
  function say(t, err) { var s = document.getElementById('c-status'); if (s) { s.textContent = t; s.className = 'c-status' + (err ? ' err' : ''); } }
  function button(text, cls, fn) { var b = el('button', cls || 'c-btn', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function status() { var s = el('p', 'c-status'); s.id = 'c-status'; s.setAttribute('role', 'status'); return s; }
  function copy(text, done) {
    var fail = function () { window.prompt('Copy this link:', text); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(done); }, fail); else fail();
  }
  var ERR = {
    name: 'Use 2 to 20 letters or digits. Spaces, dots and hyphens are fine.',
    taken: 'This nickname is taken. Please choose another one.',
    invite: 'This invitation link does not work. Ask your friend for a new one.',
    closed: 'The contest is over.',
    slow: 'Too many tries. Please wait a few minutes.',
    link: 'This is not the link of a post on X, LinkedIn, TikTok or Instagram. Open your post and copy its full address.',
    seen: 'This post was already declared.',
    network: 'You already have a post on this network.'
  };

  function enter(body, then) {
    say('One moment...');
    post(Object.assign({ action: 'join' }, body)).then(function (j) {
      if (!j.token) return say(ERR[j.error] || 'Something went wrong. Please try again.', true);
      if (!write(ME, { token: j.token, code: j.code, name: j.name, friend: j.friend })) return say('Your browser blocks storage for this site (private mode?). Please allow it, or use another browser.', true);
      then();
    }).catch(function () { say('No connection. Please try again.', true); });
  }

  function drawJoin() {
    page.textContent = '';
    if (closed) { page.appendChild(el('p', '', 'The contest is over. The final ranking is below.')); return; }
    if (invite) {
      page.appendChild(el('h2', '', 'A friend invites you to play'));
      page.appendChild(el('p', '', 'Statedoku is a free daily puzzle about the 50 US states. Finish 3 grids, won or lost, and your friend scores 300 points. No account and no email.'));
      page.appendChild(button('Play for my friend', 'c-btn', function () { enter({ invite: invite }, function () { location.href = '/'; }); }));
      page.appendChild(status());
      return;
    }
    page.appendChild(el('h2', '', 'Join the contest'));
    var f = el('form', 'c-form'), l = el('label', '', 'Your nickname'), i = el('input');
    l.htmlFor = i.id = 'c-name'; i.maxLength = 20; i.required = true; i.autocomplete = 'off';
    f.appendChild(l); f.appendChild(i);
    f.appendChild(el('p', 'c-small', 'It is shown in the ranking, so avoid your full name. Reply to our email with it: that is how we link your score to your application.'));
    var b = el('button', 'c-btn', 'Join'); b.type = 'submit'; f.appendChild(b);
    f.addEventListener('submit', function (e) { e.preventDefault(); enter({ name: i.value }, load); });
    page.appendChild(f); page.appendChild(status());
  }

  function stat(v, label) { var d = el('div', 'c-stat'); d.appendChild(el('b', '', String(v))); d.appendChild(el('span', '', label)); return d; }

  var NET = { x: 'X', linkedin: 'LinkedIn', tiktok: 'TikTok', instagram: 'Instagram' };
  function drawPosts(m, link) {
    page.appendChild(el('h3', '', 'Post about Statedoku: 100 points each'));
    page.appendChild(el('p', '', 'One public post per network: X, LinkedIn, TikTok and Instagram. Keep #contest in it, because readers must know that the post earns you points.'));
    var got = m.posts || [];
    if (got.length) {
      var ul = el('ul', 'c-posts');
      got.forEach(function (x) { ul.appendChild(el('li', x.ok ? 'ok' : '', NET[x.network] + (x.ok ? ': 100 points' : ': not accepted, you can add another post'))); });
      page.appendChild(ul);
    }
    var left = Object.keys(NET).filter(function (k) { return !got.some(function (x) { return x.network === k && x.ok; }); });
    if (closed || !left.length) return;
    var text = 'Can you fill today\'s grid with the right US states? I am playing the Statedoku contest, join me: ' + link + ' #contest';
    function out(href, label) { var a = el('a', 'c-btn alt', label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; page.appendChild(a); }
    if (left.indexOf('x') >= 0) out('https://x.com/intent/post?text=' + encodeURIComponent(text), 'Post on X');
    if (left.indexOf('linkedin') >= 0) out('https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(text), 'Post on LinkedIn');
    page.appendChild(button('Copy the text', 'c-btn alt', function () { copy(text, 'Text copied. Paste it in your post.'); }));
    var f = el('form', 'c-form'), l = el('label', '', 'Link of your post'), i = el('input'), b = el('button', 'c-btn', 'Add my post');
    l.htmlFor = i.id = 'c-post'; i.type = 'url'; i.required = true; i.maxLength = 400; i.autocomplete = 'off'; i.placeholder = 'https://'; b.type = 'submit';
    f.noValidate = true;
    f.appendChild(l); f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); say('One moment...');
      post({ action: 'post', token: read(ME).token, url: i.value }).then(function (j) {
        if (!j.gained) return say(ERR[j.error] || 'Something went wrong. Please try again.', true);
        return load().then(function () { say('Added: 100 points. We check every post.'); });
      }).catch(function () { say('No connection. Please try again.', true); });
    });
    page.appendChild(f);
  }

  function drawMe(m) {
    var me = read(ME);
    page.textContent = '';
    page.appendChild(el('h2', '', m.friend ? 'You play for a friend' : 'Your score, ' + m.name));
    var s = el('div', 'c-stats');
    if (m.friend) s.appendChild(stat(Math.min(m.played, 3) + ' / 3', 'grids finished'));
    else {
      s.appendChild(stat(m.points, m.points === 1 ? 'point' : 'points'));
      s.appendChild(stat(m.rank + ' / ' + m.players, 'rank'));
      s.appendChild(stat(m.played, m.played === 1 ? 'grid finished' : 'grids finished'));
      s.appendChild(stat(m.won, m.won === 1 ? 'grid won' : 'grids won'));
      s.appendChild(stat(m.today + ' / 5', 'grids today'));
    }
    page.appendChild(s);
    if (m.friend && m.played >= 3) page.appendChild(el('p', '', 'Thank you! Your friend got the 300 points. A new grid is out every day.'));
    var g = nextGrid(m.dates);
    if (g && !closed && (m.friend || m.today < 5)) {
      var a = el('a', 'c-btn', g.today ? 'Play today\'s grid' : 'Play the grid of ' + new Date(g.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }));
      a.href = g.href; page.appendChild(a);
    } else if (!closed && m.today >= 5 && !m.friend) page.appendChild(el('p', '', NOTE.cap));
    if (!m.friend) {
      var link = location.origin + '/contest/?i=' + m.code;
      var done = m.friends.filter(function (k) { return k >= 3; }).length, on = m.friends.filter(function (k) { return k < 3; });
      page.appendChild(el('h3', '', 'Invite friends: 300 points each'));
      page.appendChild(el('p', '', !m.friends.length ? 'Nobody has joined with your link yet. There is no limit.'
        : n(done, 'friend', 'friends') + ' counted' + (on.length ? ', ' + on.length + ' on the way (' + on.slice(0, 8).map(function (k) { return k + ' of 3 grids'; }).join(', ') + (on.length > 8 ? '...' : '') + ')' : '') + '. There is no limit.'));
      if (!closed) {
        page.appendChild(button('Copy my invitation link', 'c-btn', function () { copy(link, 'Link copied. Send it to your friends.'); }));
        if (navigator.share) page.appendChild(button('Share it', 'c-btn alt', function () { navigator.share({ title: 'Statedoku', text: 'Play 3 grids of this US states puzzle with me:', url: link }).catch(function () {}); }));
      }
      drawPosts(m, link);
    }
    page.appendChild(status());
    var p = el('p', 'c-small');
    p.appendChild(button('Use another device', 'c-link', function () { copy(location.origin + '/contest/#k=' + me.token, 'Private link copied. Open it on your other device and do not share it.'); }));
    p.appendChild(document.createTextNode(' · '));
    p.appendChild(button('Leave and delete my score', 'c-link', function () {
      if (!window.confirm('Leave the contest? Your points and your nickname are deleted for good.')) return;
      post({ action: 'leave', token: me.token }).then(function (j) { if (j.left || j.status === 404) { write(ME, null); write(Q, null); load(); } else say('Something went wrong. Please try again.', true); })
        .catch(function () { say('No connection. Please try again.', true); });
    }));
    page.appendChild(p);
  }

  function drawBoard(b) {
    var host = document.getElementById('c-board'), me = read(ME) || {};
    host.textContent = '';
    if (!b.rows.length) { host.appendChild(el('p', '', 'Nobody has joined yet. Be the first.')); return; }
    var t = el('table', 'c-table'), h = el('tr');
    ['Rank', 'Player', 'Points', 'Won', 'Friends', 'Posts'].forEach(function (x) { var th = el('th', '', x); th.scope = 'col'; h.appendChild(th); });
    var th = el('thead'), tb = el('tbody'); th.appendChild(h); t.appendChild(th);
    b.rows.forEach(function (r) {
      var tr = el('tr', r.name === me.name ? 'me' : '');
      [r.rank, r.name, r.points, r.won + ' / ' + r.played, r.friends, r.posts].forEach(function (x) { tr.appendChild(el('td', '', String(x))); });
      tb.appendChild(tr);
    });
    t.appendChild(tb); host.appendChild(t);
    host.appendChild(el('p', 'c-small', n(b.players, 'player', 'players') + (b.open ? '' : ', final ranking') + '.'));
  }

  function load() {
    var me = read(ME);
    return flush().then(function () { return fetch('/api/contest?board=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }); }).then(function (b) {
      closed = !b.open;
      drawBoard(b);
      me = read(ME);
      if (!me) return drawJoin();
      return post({ action: 'me', token: me.token }).then(function (m) {
        if (m.status === 404) { write(ME, null); write(Q, null); return drawJoin(); }
        if (m.status !== 200) throw 0;
        drawMe(m);
      });
    }).catch(function () { page.textContent = ''; page.appendChild(el('p', '', 'The scores could not load.')); page.appendChild(button('Try again', 'c-btn', load)); });
  }

  function friendView() {
    document.querySelectorAll('.c-cand').forEach(function (e) { e.hidden = true; });
    var h = document.querySelector('h1'); if (h) h.textContent = 'The Statedoku contest';
    document.title = 'The Statedoku contest';
  }

  if (page) {
    if ((read(ME) || {}).friend || (invite && !read(ME))) friendView();
    var k = (location.hash.match(/^#k=([0-9a-f]{32})$/) || [])[1];
    if (k) {
      // The private link of another device: adopt it, and take it out of the address bar.
      history.replaceState(null, '', '/contest/');
      post({ action: 'me', token: k }).then(function (m) {
        var had = read(ME);
        if (m.status === 200 && (!had || had.token === k || window.confirm('This device already plays as ' + (had.name || 'a friend') + '. Switch to ' + (m.name || 'a friend') + '?')))
          write(ME, { token: k, code: m.code, name: m.name, friend: !!m.friend });
        load();
      }, load);
    } else load();
  }
  window.SDContest = { result: result };
})();
