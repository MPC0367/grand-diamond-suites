/* What SPINE's preview (cms/kit/preview.js) needs to know about this website. Each language has pages of its own, so the page
   in the frame says which language it shows, whatever language SPINE names. Loaded only inside SPINE (assets/js/site.js). */
(function () {
  'use strict';
  var d = document, thai = d.documentElement.lang === 'th', drafts = window.SPINE_THAI = {}, has = Object.prototype.hasOwnProperty;
  /* first: the words a heading begins with, before its accent */
  var KINDS = { text: ['data-i18n', null], aria: ['data-i18n-aria', 'aria-label'], first: ['data-i18n-first', null] }, KEEPS = { text: '__en', aria: '__enAria', first: '__enFirst' }, OWN = { text: '__own', aria: '__ownAria', first: '__ownFirst' };
  function each(kind, fn) { var list = d.querySelectorAll('[' + KINDS[kind][0] + ']'); for (var i = 0; i < list.length; i++) fn(list[i], list[i].getAttribute(KINDS[kind][0])); }
  function said(el, kind) { return kind === 'aria' ? el.getAttribute('aria-label') : kind === 'first' ? el.firstChild.data.replace(/\s+$/, '') : el.textContent; }
  function say(el, kind, words) {
    if (kind === 'aria') el.setAttribute('aria-label', words);
    else if (kind === 'first') el.firstChild.data = words + /\s*$/.exec(el.firstChild.data)[0];
    else el.textContent = words;
  }
  /* the kit would take the whole heading for its first words */
  each('first', function (el) { el[KEEPS.first] = said(el, 'first'); });
  /* nothing waits for its entrance, and the opening does not play while somebody types */
  var st = d.createElement('style');
  st.textContent = '.reveal{opacity:1!important;transform:none!important;transition:none!important}';
  d.head.appendChild(st);
  window.SPINE_SITE = {
    kinds: KINDS,
    keeps: KEEPS,
    dict: 'SPINE_THAI',
    /* every text again: the draft of this page's language, or the words the page came with */
    setLang: function () {
      Object.keys(KINDS).forEach(function (kind) {
        each(kind, function (el, key) {
          if (kind === 'text' && el.children.length) return;   /* a locked heading with its accent inside */
          var now = said(el, kind);
          if (el[OWN[kind]] === undefined) el[OWN[kind]] = now;
          var want = thai ? (has.call(drafts, key) ? drafts[key] : el[OWN[kind]]) : (el[KEEPS[kind]] === undefined ? el[OWN[kind]] : el[KEEPS[kind]]);
          if (want !== now) say(el, kind, want);
        });
      });
    },
    hide: '.intro-screen'
  };
})();
