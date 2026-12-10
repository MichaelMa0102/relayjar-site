'use strict';

(() => {
  const picker = document.getElementById('site-language');
  const preferenceKey = 'relayjar-language';
  const translations = [...document.querySelectorAll('[data-zh]')].map(node => [node, node.textContent, node.dataset.zh]);
  const attributes = ['alt', 'aria-label', 'content'].flatMap(name =>
    [...document.querySelectorAll(`[data-zh-${name}]`)].map(node => ({
      node, name, en: node.getAttribute(name), zh: node.getAttribute(`data-zh-${name}`)
    }))
  );

  function apply(language) {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    picker.value = language;
    for (const [node, en, zh] of translations) node.textContent = language === 'zh' ? zh : en;
    for (const { node, name, en, zh } of attributes) node.setAttribute(name, language === 'zh' ? zh : en);
    document.dispatchEvent(new Event('relay-language-change'));
  }

  const url = new URL(location.href);
  const requested = url.searchParams.get('lang');
  let saved;
  try { saved = localStorage.getItem(preferenceKey); } catch { /* Storage is optional in private and file previews. */ }
  apply(requested === 'zh' || requested === 'en' ? requested : saved === 'zh' ? 'zh' : 'en');
  picker.closest('label').hidden = false;

  picker.addEventListener('change', () => {
    const language = picker.value;
    apply(language);
    try { localStorage.setItem(preferenceKey, language); } catch { /* Keep the current selection. */ }
    const target = new URL(location.href);
    target.searchParams.set('lang', language);
    try { history.replaceState(history.state, '', target); } catch { /* Local file previews may restrict navigation history. */ }
  });
})();
