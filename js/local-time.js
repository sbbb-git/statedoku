// Live local time for the time zone cards: <div class="tzc" data-tz="America/Chicago">
// holding .tzt (the big figure) and .tzd (the line under it). Without this
// script the cards show the UTC offsets written in the page. Sends nothing.
(function () {
  'use strict';
  var cards = [].slice.call(document.querySelectorAll('[data-tz]')), cells = [].slice.call(document.querySelectorAll('[data-tzi]'));   // cells: the time alone
  if (!cards.length || !window.Intl) return;
  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var loc = { fr: 'fr-FR', es: 'es-ES' }[lang] || 'en-US';
  function part(d, tz, opt, l) {
    opt.timeZone = tz;
    return new Intl.DateTimeFormat(l || 'en-US', opt).formatToParts(d);
  }
  function get(parts, type) {
    for (var i = 0; i < parts.length; i++) if (parts[i].type === type) return parts[i].value;
    return '';
  }
  function offset(d, tz) {               // minutes east of UTC
    var p = part(d, tz, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    return Math.round((Date.UTC(+get(p, 'year'), get(p, 'month') - 1, +get(p, 'day'), +get(p, 'hour') % 24, +get(p, 'minute')) - Math.floor(d / 6e4) * 6e4) / 6e4);
  }
  function draw() {
    var now = new Date();
    cards.forEach(function (c) {
      var tz = c.getAttribute('data-tz'), o = offset(now, tz);
      c.querySelector('.tzt').textContent = new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(now);
      c.querySelector('.tzd').textContent = new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz }).format(now) +
        ', ' + get(part(now, tz, { timeZoneName: 'short' }), 'timeZoneName') + ' (UTC' + (o < 0 ? '-' : '+') + Math.abs(o) / 60 + ')';
    });
    cells.forEach(function (c) {
      c.textContent = new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit', timeZone: c.getAttribute('data-tzi') }).format(now);
    });
  }
  var next = document.querySelector('[data-tz-next]');
  if (next) {                            // the next clock change, found by looking a day ahead at a time
    var tz = next.getAttribute('data-tz-next'), t = Date.now(), was = offset(new Date(t), tz);
    for (var i = 1; i < 300; i++) {
      var d = new Date(t + i * 864e5), is = offset(d, tz);
      if (is === was) continue;
      // the change happened in the 24 hours before d: the Sunday is d's day, or the day before
      while (get(part(d, tz, { weekday: 'short' }), 'weekday') !== 'Sun') d = new Date(+d - 36e5);
      var day = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(d), fwd = is > was;
      next.textContent = lang === 'fr' ? 'Prochain changement : ' + day + ', ' + (fwd ? 'on avance' : 'on recule') + ' d\'une heure.'
        : lang === 'es' ? 'Próximo cambio: ' + day + ', se ' + (fwd ? 'adelanta' : 'atrasa') + ' una hora.'
        : 'Next change: ' + day + ', clocks go ' + (fwd ? 'forward' : 'back') + ' one hour.';
      break;
    }
  }
  draw();
  setTimeout(function tick() { draw(); setTimeout(tick, 6e4 - Date.now() % 6e4 + 50); }, 6e4 - Date.now() % 6e4 + 50);
})();
