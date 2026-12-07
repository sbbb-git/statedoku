const I18n = (() => {
  let _lang = CONFIG.DEFAULT_LANG;
  let _translations = {};
  let _loaded = false;

  async function init(lang) {
    const base = location.pathname.includes('/fr/') || location.pathname.includes('/es/')
      ? '../data/translations.json' : 'data/translations.json';
    // The address decides the language: /fr/ is French, /es/ Spanish, / is
    // English. The language last chosen in the switcher used to win on /,
    // which drew the game's own strings in French or Spanish on a page whose
    // rules, buttons and links are written in English. A player who chose
    // another language and arrives on / from outside is sent to that
    // homepage by the first lines of index.html instead.
    _lang = lang || CONFIG.DEFAULT_LANG;
    if (!_loaded) {
      const res = await fetch(`${base}?v=${CONFIG.DATA_VERSION}`);
      if (!res.ok) throw new Error('translations ' + res.status);
      const data = await res.json();
      if (!data || typeof data !== 'object' || !data.en) throw new Error('translations');
      _translations = data;
      _loaded = true;
    }
    _apply();
  }

  function setLang(lang) {
    if (!CONFIG.SUPPORTED_LANGS.includes(lang)) return;
    // The choice is kept, nothing is redrawn: each language is its own page
    // and the switcher's links lead there. Redrawing first turned this page
    // into the other language whenever the link opened in a new tab. A full
    // or blocked storage must not stop the click.
    try { localStorage.setItem(CONFIG.STORAGE_KEY + '_lang', lang); } catch (e) {}
  }

  function getLang() { return _lang; }

  function t(key) {
    const dict = _translations[_lang] || _translations['en'] || {};
    if (key.includes('.')) {
      const parts = key.split('.');
      let obj = dict;
      for (const p of parts) { obj = obj?.[p]; }
      return obj || key;
    }
    return dict[key] || key;
  }

  // Older pop-culture labels open with an emoji ("🏛️ Capital = largest
  // city"); archive grids still show them, without it.
  const _plain = s => String(s).replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');

  function constraint(id) {
    // 1) Try the translations.json catalog (core constraints)
    const fromCatalog = t('constraints.' + id);
    if (fromCatalog && fromCatalog !== 'constraints.' + id) return _plain(fromCatalog);

    // 2) Fall back to PENDING_CONSTRAINTS where labels are embedded per language.
    //    Pending candidates carry .en / .fr / .es directly on the object.
    if (typeof window !== 'undefined' && window.PENDING_MAP && window.PENDING_MAP[id]) {
      const p = window.PENDING_MAP[id];
      return _plain(p[_lang] || p.en || id);
    }

    // 3) Last resort: humanize the id so we never show "constraints.pc_xxx" raw.
    //    e.g. "pc_capital_is_largest" → "Capital is largest"
    return String(id)
      .replace(/^pc_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  // Plain-language gloss for constraints whose label does not explain itself.
  // Returns '' when there is nothing worth saying, and the caller then draws
  // no help affordance at all.
  function constraintHelp(id) {
    const key = 'constraint_help.' + id;
    const txt = t(key);
    return (txt && txt !== key) ? txt : '';
  }

  function _apply() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    document.documentElement.lang = _lang;
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === _lang);
    });
  }

  return { init, setLang, getLang, t, constraint, constraintHelp };
})();
