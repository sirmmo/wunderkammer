// The terms and the privacy policy (terms.html, privacy.html), each in English and in Italian, one
// <article data-lang> for each. Without this script both show, English first, and the switch's
// links jump to either (#en, #it). With it, one shows: `?lang=it` or `?lang=en`, else the browser's
// language (Italian in an Italian browser, as the game's Italian words; English otherwise).
// A plain script: these pages load nothing else.
(function () {
  var q = /[?&]lang=(en|it)(&|$)/.exec(location.search);
  var lang = q ? q[1] : (/^it\b/i.test(navigator.language || '') ? 'it' : 'en');
  var arts = document.querySelectorAll('article[data-lang]');
  for (var i = 0; i < arts.length; i++) {
    var on = arts[i].getAttribute('data-lang') === lang;
    arts[i].hidden = !on;
    if (on && arts[i].getAttribute('data-title')) document.title = arts[i].getAttribute('data-title');
  }
  document.documentElement.lang = lang;
  var links = document.querySelectorAll('[data-switch]');
  for (var j = 0; j < links.length; j++) {
    var l = links[j];
    if (l.getAttribute('data-switch') === lang) l.setAttribute('aria-current', 'true');
    else l.removeAttribute('aria-current');
  }
  var heads = document.querySelectorAll('[data-say-' + lang + ']');
  for (var k = 0; k < heads.length; k++) heads[k].textContent = heads[k].getAttribute('data-say-' + lang);
  // A link to a section in the other language (privacy.html#en-online, in an Italian browser):
  // the same section in this one.
  var h = /^#(en|it)-([a-z-]+)$/.exec(location.hash);
  if (h && h[1] !== lang) {
    var to = document.getElementById(lang + '-' + h[2]);
    if (to) { history.replaceState(null, '', '#' + to.id); to.scrollIntoView(); }
  }
})();
