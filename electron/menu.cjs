// The desktop app's menu bar, in English and Portuguese (pt-PT).
//
// The menu follows the language of the page shown in the main window: the page
// reports every language change through the preload bridge (see
// public/js/i18n.js and preload.cjs), and main.cjs rebuilds the menu. Until the
// page has loaded, the menu uses the Windows display language, which is the
// same default the page itself starts from (navigator.language).
//
// Every label is set explicitly, including for role items (zoom, quit, full
// screen): Electron's built-in role labels are English-only on Windows.
const { Menu } = require('electron');

const MENU_LOCALES = ['en', 'pt'];
const DEFAULT_MENU_LOCALE = 'en';

// The project website: install, set-up and classroom instructions, kept up to
// date there so changing them never needs a new Store release.
const GUIDE_URLS = {
  en: 'https://joao-carloto.github.io/Nexy/',
  pt: 'https://joao-carloto.github.io/Nexy/pt/',
};
const GITHUB_URL = 'https://github.com/joao-carloto/nexy';
const LINKEDIN_URL = 'https://www.linkedin.com/in/jo%C3%A3o-carloto-7993b164/';

// "&" marks the Alt-key shortcut letter shown underlined on Windows.
const STRINGS = {
  en: {
    teacher: '&Teacher',
    settings: 'Settings...',
    quit: 'Quit Nexy',
    view: '&View',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset Zoom',
    fullScreen: 'Full Screen (Esc to exit)',
    help: '&Help',
    tutorial: 'How to Use Nexy',
    github: 'Nexy on GitHub',
    contact: 'Contact the Author (LinkedIn)',
    about: 'About Nexy',
    aboutTitle: 'About Nexy',
    aboutVersion: 'Version',
    aboutDetail:
      'A social network simulator for teaching media literacy and AI disinformation.\nFree and open source (MIT license).',
    aboutWebsite: 'Website',
    aboutClose: 'Close',
  },
  pt: {
    teacher: '&Professor',
    settings: 'Definições...',
    quit: 'Sair do Nexy',
    view: '&Ver',
    zoomIn: 'Ampliar',
    zoomOut: 'Reduzir',
    resetZoom: 'Repor zoom',
    fullScreen: 'Ecrã inteiro (Esc para sair)',
    help: 'A&juda',
    tutorial: 'Como usar o Nexy',
    github: 'Nexy no GitHub',
    contact: 'Contactar o autor (LinkedIn)',
    about: 'Sobre o Nexy',
    aboutTitle: 'Sobre o Nexy',
    aboutVersion: 'Versão',
    aboutDetail:
      'Um simulador de rede social para ensinar literacia mediática e desinformação gerada por IA.\nGratuito e de código aberto (licença MIT).',
    aboutWebsite: 'Site',
    aboutClose: 'Fechar',
  },
};

// Maps any locale tag ("pt-PT", "pt-BR", "en-GB", "PT") to a menu locale,
// falling back to English for anything unsupported or malformed.
function normalizeMenuLocale(input) {
  if (typeof input !== 'string') return DEFAULT_MENU_LOCALE;
  const primary = input.toLowerCase().split('-')[0];
  return MENU_LOCALES.includes(primary) ? primary : DEFAULT_MENU_LOCALE;
}

// Options for the Help > About Nexy message box (dialog.showMessageBox in
// main.cjs). The version comes from app.getVersion(), i.e. package.json, so it
// is always the version of the build that is running, in the .exe and the Store
// package alike. Button 0 opens the website; button 1 (also Esc) closes.
function aboutDialogOptions(locale, version) {
  const t = STRINGS[normalizeMenuLocale(locale)];
  return {
    type: 'info',
    title: t.aboutTitle,
    message: `Nexy - Media Literacy\n${t.aboutVersion} ${version}`,
    detail: t.aboutDetail,
    buttons: [t.aboutWebsite, t.aboutClose],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  };
}

function buildAppMenu({ locale, openSettings, openExternal, openAbout }) {
  const menuLocale = normalizeMenuLocale(locale);
  const t = STRINGS[menuLocale];
  const template = [
    {
      label: t.teacher,
      submenu: [
        { label: t.settings, accelerator: 'CmdOrCtrl+,', click: () => openSettings() },
        { type: 'separator' },
        { label: t.quit, role: 'quit' },
      ],
    },
    {
      label: t.view,
      submenu: [
        { label: t.zoomIn, role: 'zoomIn', accelerator: 'CmdOrCtrl+=' },
        { label: t.zoomOut, role: 'zoomOut' },
        { label: t.resetZoom, role: 'resetZoom' },
        { type: 'separator' },
        { label: t.fullScreen, role: 'togglefullscreen' },
      ],
    },
    {
      label: t.help,
      submenu: [
        { label: t.tutorial, click: () => openExternal(GUIDE_URLS[menuLocale]) },
        { label: t.github, click: () => openExternal(GITHUB_URL) },
        {
          label: t.contact,
          // Kept here rather than in the served HTML (title.html), which any
          // device reachable via classroom mode or a centrally hosted
          // deployment can open -- these are personal contact links for the
          // project maintainer, not something a student should be handed.
          click: () => openExternal(LINKEDIN_URL),
        },
        { type: 'separator' },
        { label: t.about, click: () => openAbout(menuLocale) },
      ],
    },
  ];
  return Menu.buildFromTemplate(template);
}

module.exports = { buildAppMenu, normalizeMenuLocale, aboutDialogOptions, GUIDE_URLS };
