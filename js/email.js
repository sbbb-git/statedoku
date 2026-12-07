// 
// Statedoku, Email reminders subscribe flow
// In-game CTA banner + subscribe modal. Posts to /api/subscribe (D1).
// 

const EmailReminder = (() => {
  const LS_DISMISSED = 'statedoku_email_cta_dismissed';
  const LS_SUBSCRIBED = 'statedoku_email_subscribed';

  // Storage can be blocked or full: reading then answers "no", writing is skipped.
  const _get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const _set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  function _isHidden() {
    return !!_get(LS_DISMISSED) || !!_get(LS_SUBSCRIBED);
  }

  function _showCTA() {
    if (_isHidden()) return;
    const el = document.getElementById('email-cta');
    if (el) el.hidden = false;
  }

  function _hideCTA() {
    const el = document.getElementById('email-cta');
    if (el) el.hidden = true;
  }

  function _openModal() {
    const m = document.getElementById('email-modal');
    if (!m) return;
    m.classList.add('open');
    setTimeout(() => document.getElementById('email-input')?.focus(), 50);
  }

  function _closeModal() {
    const m = document.getElementById('email-modal');
    if (m) m.classList.remove('open');
  }

  // Compute UTC hour corresponding to a given hour in America/New_York
  // (handles EST/EDT automatically, twice-a-year safe)
  function _nyHourToUTC(nyHour) {
    const d = new Date();
    d.setUTCHours(12, 0, 0, 0); // noon UTC today as a reference moment
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      hour12: false,
    });
    const nyAtNoonUTC = parseInt(fmt.format(d), 10); // ex: 8 in EDT (UTC-4), 7 in EST (UTC-5)
    const offset = 12 - nyAtNoonUTC; // ex: 4 in EDT, 5 in EST
    return ((nyHour + offset) % 24 + 24) % 24;
  }

  async function _submit(e) {
    e.preventDefault();
    const email = document.getElementById('email-input').value.trim();
    const hourUTC = _nyHourToUTC(12); // fixed: noon New York time
    const lang  = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'en';
    const status = document.getElementById('email-status');
    const btn = document.querySelector('#email-form .email-submit');
    status.hidden = false; status.className = 'email-status';
    status.textContent = '…';
    btn.disabled = true;

    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, hour_utc: hourUTC, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        status.classList.add('err');
        status.textContent = (data.error || 'Subscription failed.');
        btn.disabled = false;
        return;
      }
      status.classList.add('ok');
      // Double opt-in: the address only goes live once its owner clicks the
      // link in the confirmation email.
      const key = data.pending ? 'email_check_inbox' : 'email_thanks';
      const lang2 = (typeof I18n !== 'undefined' && I18n.t) ? I18n.t(key) : '';
      status.textContent = lang2 && lang2 !== key
        ? lang2
        : (data.pending ? '✓ Almost done: check your inbox and click the link to confirm.'
                        : '✓ You\'re in! Tomorrow you\'ll get the puzzle in your inbox.');
      _set(LS_SUBSCRIBED, '1');
      setTimeout(() => { _closeModal(); _hideCTA(); }, 1800);
    } catch (err) {
      status.classList.add('err');
      const msg = (typeof I18n !== 'undefined' && I18n.t) ? I18n.t('email_network_error') : '';
      status.textContent = (msg && msg !== 'email_network_error') ? msg : 'Network error. Try again later.';
      btn.disabled = false;
    }
  }

  function init() {
    // CTA buttons
    document.getElementById('ec-subscribe')?.addEventListener('click', _openModal);
    document.getElementById('ec-dismiss')?.addEventListener('click', () => {
      _set(LS_DISMISSED, '1');
      _hideCTA();
    });
    // Modal close (overlay + close btn share the same wiring as other modals)
    document.querySelectorAll('#email-modal .modal-close, #email-modal .modal-overlay').forEach(el => {
      el.addEventListener('click', _closeModal);
    });
    // Submit
    document.getElementById('email-form')?.addEventListener('submit', _submit);

    // Show CTA shortly after the user starts playing
    setTimeout(_showCTA, 4000);
  }

  return { init, openModal: _openModal };
})();

document.addEventListener('DOMContentLoaded', () => EmailReminder.init());
