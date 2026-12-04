// Explains, in plain language, that AI content creation needs an OpenAI API key
// and how to add one, on every page that generates content (new bot post,
// new human post, PsyOp, and comments on a post).
//
// - On page load it asks GET /ai/status; with no key configured, it shows a
//   notice just above the page's form instead of letting the teacher find out
//   from a failed request.
// - When a generation request is rejected anyway (HTTP 503 with
//   { error: 'ai_not_configured' }, see requireAI in server/app.mjs), the page
//   calls NexyAI.showNotConfigured() instead of showing a technical alert.
// - The wording depends on who is at the keyboard: the teacher in the desktop
//   app gets an "Open Settings" button (window.nexy.openSettings, from
//   electron/preload.cjs); a student in classroom mode, on another device, is
//   told to ask the teacher, since only the teacher's computer can add a key.
// - Adding a key in Settings takes effect immediately (no restart), so the
//   notice re-checks when the window regains focus and disappears once a key
//   is set.
(function () {
  if (window.NexyAI) {
    return;
  }

  const FALLBACK = {
    title: "AI content creation isn't set up yet",
    teacher:
      'Creating new posts, comments, PsyOps and bots needs an OpenAI API key. Add yours in Teacher > Settings, in the menu bar at the top of the Nexy window. Everything already in Nexy works without one.',
    student:
      "Creating new content needs an OpenAI API key, and none has been added to this Nexy yet. Ask your teacher to add one. You can still explore everything that's already here.",
    openSettings: 'Open Settings',
  };

  let anchorSelector = null;
  let notice = null;
  let lastStatus = null;

  function t(key) {
    const fallback = FALLBACK[key];
    return window.NexyI18n ? window.NexyI18n.t(`aiSetup.${key}`, fallback) : fallback;
  }

  function canOpenSettings() {
    return Boolean(window.nexy && typeof window.nexy.openSettings === 'function');
  }

  async function fetchStatus() {
    try {
      const response = await fetch('/ai/status', { cache: 'no-store' });
      lastStatus = response.ok ? await response.json() : null;
    } catch {
      lastStatus = null;
    }
    return lastStatus;
  }

  // Teacher wording whenever this request comes from the computer Nexy runs
  // on (canConfigure); the Settings button only where Settings exists (the
  // desktop app). Student wording for every other device.
  function render() {
    if (!notice) return;
    const isTeacher = !lastStatus || lastStatus.canConfigure !== false;
    notice.querySelector('.ai-notice-title').textContent = t('title');
    notice.querySelector('.ai-notice-text').textContent = isTeacher ? t('teacher') : t('student');
    const button = notice.querySelector('.ai-notice-button');
    button.textContent = t('openSettings');
    button.hidden = !(isTeacher && canOpenSettings());
  }

  function ensureNotice() {
    if (notice) return notice;
    const anchor = anchorSelector && document.querySelector(anchorSelector);
    if (!anchor || !anchor.parentNode) return null;

    notice = document.createElement('div');
    notice.className = 'ai-notice';
    notice.setAttribute('role', 'status');
    notice.innerHTML =
      '<p class="ai-notice-title"></p><p class="ai-notice-text"></p>' +
      '<button type="button" class="ai-notice-button" hidden></button>';
    notice.querySelector('.ai-notice-button').addEventListener('click', () => {
      if (canOpenSettings()) window.nexy.openSettings();
    });
    anchor.parentNode.insertBefore(notice, anchor);
    render();
    return notice;
  }

  function hideNotice() {
    if (notice) {
      notice.remove();
      notice = null;
    }
  }

  async function refresh() {
    const status = await fetchStatus();
    if (status && status.available === false) {
      ensureNotice();
    } else if (status && status.available) {
      hideNotice();
    }
  }

  // Call once per page with the selector of the form the notice goes above.
  function init({ anchor }) {
    anchorSelector = anchor;
    const start = () => refresh();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
    window.addEventListener('focus', () => {
      if (notice) refresh();
    });
    window.addEventListener('nexy:i18n:updated', render);
  }

  // True when a failed generation request was rejected for lack of a key.
  function isNotConfigured(response, body) {
    return Boolean(response && response.status === 503 && body && body.error === 'ai_not_configured');
  }

  // Shows (or re-highlights) the notice after a rejected request.
  async function showNotConfigured() {
    await fetchStatus();
    const el = ensureNotice();
    if (!el) {
      // No anchor on this page: fall back to a plain message rather than nothing.
      alert(`${t('title')}\n\n${lastStatus && lastStatus.canConfigure === false ? t('student') : t('teacher')}`);
      return;
    }
    render();
    el.classList.remove('ai-notice-flash');
    void el.offsetWidth; // restart the highlight animation
    el.classList.add('ai-notice-flash');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  window.NexyAI = { init, isNotConfigured, showNotConfigured };
})();
