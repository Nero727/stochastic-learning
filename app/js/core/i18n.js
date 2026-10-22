/* Interface language (German or English), fixed for one page load. Texts are written as L('Deutsch', 'English'). */
(function (SL) {
  'use strict';

  function detect() {
    const stored = SL.store.state.lang;
    if (stored === 'de' || stored === 'en') return stored;
    const browser = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'de';
    return /^de\b/i.test(browser) ? 'de' : 'en';
  }

  SL.lang = detect();

  SL.L = (de, en) => (SL.lang === 'en' ? en : de);

  // Content is evaluated once at load, so switching reloads the page (the current address is kept).
  SL.setLang = function (lang) {
    SL.store.state.lang = lang;
    SL.store.save();
    location.reload();
  };
})(window.SL = window.SL || {});
