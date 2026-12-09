// Small helpers for the Nexy site. The page works without this script: every
// collapsible is a native <details>, so this only adds conveniences.

(function () {
  const sections = () => Array.from(document.querySelectorAll('details.section'));

  // "Expand all" / "Collapse all" for the main sections.
  document.querySelectorAll('[data-expand]').forEach((button) => {
    button.addEventListener('click', () => {
      const open = button.dataset.expand === 'all';
      sections().forEach((d) => (d.open = open));
    });
  });

  // A link to #something inside a closed section opens that section (and any
  // closed <details> around the target), then scrolls to it.
  function openTarget(hash) {
    if (!hash || hash === '#') return;
    let target;
    try {
      target = document.querySelector(decodeURIComponent(hash));
    } catch {
      return;
    }
    if (!target) return;
    for (let el = target; el; el = el.parentElement) {
      if (el.tagName === 'DETAILS') el.open = true;
    }
    target.scrollIntoView({ block: 'start' });
  }

  window.addEventListener('hashchange', () => openTarget(location.hash));
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link && link.getAttribute('href') === location.hash) openTarget(location.hash);
  });
  if (location.hash) openTarget(location.hash);

  // Printing. Closed <details> don't print their content, so open what's
  // needed first and restore the page afterwards. "worksheet" prints the
  // challenge without hints or answers; "answers" prints everything.
  let saved = null;
  let mode = null;

  function prepare() {
    const all = Array.from(document.querySelectorAll('details'));
    saved = all.map((d) => [d, d.open]);
    const challenge = document.getElementById('challenge');
    if (mode) {
      sections().forEach((d) => (d.open = d === challenge));
      challenge.querySelectorAll('details.sub').forEach((d) => (d.open = false));
    } else {
      sections().forEach((d) => (d.open = true));
    }
    document.querySelectorAll('details.reveal').forEach((d) => (d.open = mode === 'answers'));
    document.body.classList.toggle('print-challenge-only', Boolean(mode));
    // The worksheet adds lines under each post for students to write on.
    document.body.classList.toggle('print-worksheet', mode === 'worksheet');
  }

  function restore() {
    if (saved) saved.forEach(([d, open]) => (d.open = open));
    saved = null;
    mode = null;
    document.body.classList.remove('print-challenge-only', 'print-worksheet');
  }

  // Images are lazy-loaded, so ones the reader never scrolled to haven't been
  // downloaded yet and would print blank. Load them all and wait (at most 15 s,
  // so printing never hangs on a missing file) before opening the print dialog.
  function loadAllImages() {
    const pending = Array.from(document.querySelectorAll('img')).filter((img) => {
      img.loading = 'eager';
      return !(img.complete && img.naturalWidth > 0);
    });
    const loads = pending.map(
      (img) =>
        new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        })
    );
    const timeout = new Promise((resolve) => setTimeout(resolve, 15000));
    return Promise.race([Promise.all(loads), timeout]);
  }

  window.addEventListener('beforeprint', () => {
    // Ctrl+P can't wait for downloads; start them anyway so a second try works.
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
    if (!saved) prepare();
  });
  window.addEventListener('afterprint', restore);

  document.querySelectorAll('[data-print]').forEach((button) => {
    button.addEventListener('click', async () => {
      mode = button.dataset.print;
      prepare();
      document.body.style.cursor = 'progress';
      await loadAllImages();
      document.body.style.cursor = '';
      window.print();
    });
  });
})();
