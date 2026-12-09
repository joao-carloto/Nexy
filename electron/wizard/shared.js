// Shared between settings.js and setup.js -- loaded as a plain <script> tag
// (no bundler in this project) so both windows use identical status-message
// styling, identical wording for API key validation failures, and the same
// EN | PT language switch.
function setStatus(el, kind, message) {
  el.className = `status-msg ${kind}`;
  el.textContent = message;
}

function clearStatus(el) {
  el.className = 'status-msg';
  el.textContent = '';
}

// Maps the reasons api-key-validation.cjs can return into copy a non-technical
// teacher can act on. insufficient_quota is the one that matters most: a
// brand-new OpenAI account has a VALID key with zero credit, and without this
// message a teacher reads that as "Nexy is broken" rather than "add $5".
const KEY_ERROR_MESSAGES = {
  en: {
    empty: 'Paste your key first.',
    malformed: "That doesn't look like a key. Keys start with sk-.",
    invalid_key: "That key wasn't accepted. Check you copied the whole thing, starting with sk-.",
    insufficient_quota:
      'The key is valid, but the account has no credit yet. Go to OpenAI -> Billing and add credit, then try again.',
    rate_limited: 'OpenAI is busy right now. Wait a minute and try again.',
    network: "Couldn't reach OpenAI. Check this computer is online.",
    unknown: 'Something unexpected happened. Please try again.',
  },
  pt: {
    empty: 'Cola primeiro a tua chave.',
    malformed: 'Isso não parece uma chave. As chaves começam por sk-.',
    invalid_key: 'Essa chave não foi aceite. Confirma que a copiaste toda, a começar por sk-.',
    insufficient_quota:
      'A chave é válida, mas a conta ainda não tem crédito. Vai a OpenAI -> Billing, adiciona crédito e tenta de novo.',
    rate_limited: 'A OpenAI está ocupada neste momento. Espera um minuto e tenta de novo.',
    network: 'Não foi possível contactar a OpenAI. Confirma que este computador tem internet.',
    unknown: 'Aconteceu algo inesperado. Tenta de novo.',
  },
};

function keyErrorMessage(locale, reason) {
  const messages = KEY_ERROR_MESSAGES[locale] || KEY_ERROR_MESSAGES.en;
  return messages[reason] || messages.unknown;
}

// The windows only have EN and PT copy; anything else falls back to English.
function normalizeUiLocale(input) {
  return typeof input === 'string' && input.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

// Fills every element marked data-i18n="key" (text) or
// data-i18n-placeholder="key" from the given table, and marks the active
// button of the EN | PT switch. Elements whose text changes with state (Show /
// Hide, Copy / Copied) are relabelled by each page itself.
function applyI18n(table, locale) {
  const t = table[locale] || table.en;
  document.documentElement.lang = locale;
  if (t.windowTitle) document.title = t.windowTitle;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = t[el.dataset.i18n];
    if (value !== undefined) el.textContent = value;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const value = t[el.dataset.i18nPlaceholder];
    if (value !== undefined) el.placeholder = value;
  });
  document.querySelectorAll('[data-set-locale]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.setLocale === locale));
  });
}

function onLocaleSwitch(callback) {
  document.querySelectorAll('[data-set-locale]').forEach((btn) => {
    btn.addEventListener('click', () => callback(btn.dataset.setLocale));
  });
}
