/**
 * Tiny translation system.
 *
 * - `t('key', { n: 3 })` returns the text for the current language, replacing `{n}`.
 * - Elements with `data-i18n="key"` get their text replaced by `applyTranslations()`.
 *   `data-i18n-title`, `data-i18n-placeholder` and `data-i18n-aria-label` translate attributes.
 * - English is the default and the fallback for missing keys.
 *
 * To add a language: create src/i18n/locales/<code>.js exporting an object with the same keys
 * as en.js, then register it in LOCALES below and in the language menu of index.html.
 */
import en from './locales/en.js';
import pt from './locales/pt.js';
import es from './locales/es.js';
import { WORKSHOP } from './locales/workshop.js';

export const LOCALES = Object.fromEntries(Object.entries({ en, pt, es }).map(([k, v]) => [k, { ...v, ...WORKSHOP[k] }]));
export const LANGUAGE_NAMES = { en: 'English', pt: 'Português', es: 'Español' };
const STORAGE_KEY = 'rocketforge.lang';

let current = 'en';
try {
  const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
  if (saved && LOCALES[saved]) current = saved;
} catch { /* storage unavailable */ }

export function getLanguage() {
  return current;
}

/** Translates a key. Unknown keys fall back to English, then to the key itself. */
export function t(key, params) {
  let s = LOCALES[current]?.[key] ?? LOCALES.en[key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  return s;
}

/** Applies translations to every element with data-i18n* attributes under root. */
export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
  if (root === document) {
    document.documentElement.lang = { en: 'en', pt: 'pt-BR', es: 'es' }[current] || current;
    document.title = t('app.title');
  }
}

/** Changes the language, saves it and notifies listeners through a `languagechange` event. */
export function setLanguage(lang) {
  if (!LOCALES[lang]) return;
  current = lang;
  try { globalThis.localStorage?.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  applyTranslations(document);
  window.dispatchEvent(new CustomEvent('rf:languagechange', { detail: { lang } }));
}
