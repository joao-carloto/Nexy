// First-run wizard. Screens: language -> welcome (choose a path) -> admin
// password -> [optional] paste key -> done. Runs in its own BrowserWindow,
// BEFORE the Express server starts (see main.cjs) -- language and key choices
// here affect which sample content packs are installed and what env vars the
// server boots with.
//
// setStatus/clearStatus/keyErrorMessage/normalizeUiLocale/applyI18n/
// onLocaleSwitch come from shared.js.
//
// Two separate languages live here. uiLocale is only the language these
// screens (and, afterwards, Nexy itself) are shown in: the EN | PT switch in
// the corner changes it at any time. mainLocale picks the sample posts the
// class mainly sees (the content pack in that language), and must name a
// language a pack actually ships in. Only the language screen, shown when
// packs ship in more than one language, sets both at once. The other packs
// are offered as "Also add" checkboxes on the welcome screen, English ticked
// by default, and the chosen packs are saved as installPacks for seed.cjs.

const screens = {
  language: document.getElementById('screen-language'),
  welcome: document.getElementById('screen-welcome'),
  password: document.getElementById('screen-password'),
  key: document.getElementById('screen-key'),
  doneSkip: document.getElementById('screen-done-skip'),
  doneKey: document.getElementById('screen-done-key'),
};

// Populated once getConfig()/getBundledPacks() resolve; mutated as the
// teacher moves through the wizard, then written out in one go by finish().
const state = {
  uiLocale: 'en',
  mainLocale: 'en',
  // From getBundledPacks(): [{ packId, language, uiLocale, title, posts }].
  packs: [],
  // packIds of the "Also add" checkboxes that are ticked.
  extraPacks: new Set(),
  adminPassword: '',
  openaiApiKey: null,
};

function showScreen(name) {
  for (const el of Object.values(screens)) el.classList.remove('active');
  screens[name].classList.add('active');
  // The language screen already offers both languages, and its choice also
  // decides the installed world, so the corner switch would only confuse it.
  document.getElementById('langSwitch').hidden = name === 'language';
}

// Elements carry data-i18n="key"; applyI18n() (shared.js) fills them from here.
const STRINGS = {
  en: {
    windowTitle: 'Welcome to Nexy',
    welcomeTitle: 'Welcome to Nexy',
    welcomeIntro:
      "Nexy is a pretend social network for your classroom. Everything in it is fake, the people, the photos, the arguments, so your students can practise spotting manipulation somewhere it can't hurt anyone. Nexy is ready to use right now, with a complete made-up world already inside it. Nothing is downloaded and nothing is sent anywhere.",
    skipCardTitle: 'Start using Nexy',
    skipCardBody:
      'Explore the ready-made world. Perfect for your first lesson, your students can read the feed, dig into the comments, and argue about what looks real.',
    setupCardTitle: 'Set up AI content creation',
    setupCardBody:
      'Also let Nexy invent brand-new posts during the lesson. Needs a paid OpenAI account and costs under 1 euro cent per post, under 50 cents for a full lesson (an estimate: the real cost depends on how much you use it during the lesson). You can always do this later instead.',
    welcomeNote:
      "Without AI set-up you can explore everything that's already there, but Nexy can't create anything new, no new posts, no new comments, no disinformation campaigns.",
    passwordTitle: 'A password just for you',
    passwordIntro:
      "Nexy has a few teacher-only screens where you can delete posts or bot accounts and you don't want your students to see. They're locked so a curious student can't get in.",
    passwordGeneratedLabel: "We've picked a password for you:",
    passwordHelper:
      'Write it down, or click Copy and paste it somewhere safe. You can change it later in Teacher > Settings.',
    passwordTooShort: 'Please use at least 6 characters.',
    keyTitle: 'Paste your key here',
    keyIntro:
      'Nothing is sent anywhere except to OpenAI, to check the key works. The key is saved on this computer only.',
    keyLabel: 'OpenAI API key',
    doneSkipTitle: "You're all set",
    doneSkipBody:
      "Nexy is running on this computer. Your students' work stays on this machine, nothing goes to the internet.",
    doneSkipHint: "Want to add AI content creation later? It's in Teacher > Settings, in the menu at the top.",
    doneKeyTitle: 'Your key works',
    doneKeyBody:
      'Nexy can now create new content. One more thing worth doing: set a spending limit on your OpenAI account, so Nexy can never cost more than you decide.',
    checking: 'Checking your key...',
    keyWorks: 'Your key works. Nexy can now create new content.',
    show: 'Show',
    hide: 'Hide',
    copy: 'Copy',
    copied: 'Copied!',
    copyFailed: "Couldn't copy",
    continue: 'Continue',
    back: '\u2190 Back',
    skipForNow: 'Skip for now',
    checkAndSave: 'Check and save',
    getKeyLink: 'Get a key from OpenAI \u2192',
    openNexy: 'Open Nexy',
    openLimits: 'Open that page for me',
    extraPacksLabel: 'Also add:',
    extraPacksHint: "You can add or remove each language's sample posts later, in Teacher > Settings > Sample content.",
    postCountOne: '1 post',
    postCountMany: '{n} posts',
  },
  pt: {
    windowTitle: 'Bem-vindo à Nexy',
    welcomeTitle: 'Bem-vindo à Nexy',
    welcomeIntro:
      'A Nexy é uma rede social a fingir para a tua sala de aula. Tudo nela é inventado, as pessoas, as fotos, as discussões, para os teus alunos praticarem a deteção de manipulação sem que isso magoe ninguém a sério. A Nexy está pronta a usar já, com um mundo inventado completo lá dentro. Nada é descarregado e nada é enviado para lado nenhum.',
    skipCardTitle: 'Começar a usar a Nexy',
    skipCardBody:
      'Explora o mundo já pronto. Perfeito para a tua primeira aula, os teus alunos podem ler o feed, explorar os comentários e discutir o que parece real.',
    setupCardTitle: 'Configurar criação de conteúdo por IA',
    setupCardBody:
      'Deixa também a Nexy inventar publicações novas durante a aula. Precisa de uma conta paga da OpenAI e custa menos de 1 cêntimo de euro por publicação, menos de 50 cêntimos por aula (valor estimado: o custo real depende da utilização durante a aula). Podes sempre fazer isto mais tarde.',
    welcomeNote:
      'Sem configurar isto, podes explorar tudo o que já lá está, mas a Nexy não consegue criar nada de novo, sem publicações novas, sem comentários novos, sem campanhas de desinformação.',
    passwordTitle: 'Uma palavra-passe só para ti',
    passwordIntro:
      'A Nexy tem alguns ecrãs só para professores, onde podes apagar publicações ou contas de bots e que não queres que os teus alunos vejam. Estão trancados para que nenhum aluno curioso lá entre.',
    passwordGeneratedLabel: 'Escolhemos uma palavra-passe para ti:',
    passwordHelper:
      'Aponta-a, ou clica em Copiar e cola-a num sítio seguro. Podes alterá-la mais tarde em Professor > Definições.',
    passwordTooShort: 'Usa pelo menos 6 caracteres.',
    keyTitle: 'Cola aqui a tua chave',
    keyIntro:
      'Nada é enviado para lado nenhum exceto para a OpenAI, para verificar se a chave funciona. A chave é guardada apenas neste computador.',
    keyLabel: 'Chave da API da OpenAI',
    doneSkipTitle: 'Tudo pronto',
    doneSkipBody:
      'A Nexy está a funcionar neste computador. O trabalho dos teus alunos fica só nesta máquina, nada vai para a internet.',
    doneSkipHint:
      'Queres adicionar a criação de conteúdo por IA mais tarde? Está em Professor > Definições, no menu do topo.',
    doneKeyTitle: 'A tua chave funciona',
    doneKeyBody:
      'A Nexy já pode criar conteúdo novo. Mais uma coisa que vale a pena fazer: define um limite de gastos na tua conta OpenAI, para a Nexy nunca poder custar mais do que decidires.',
    checking: 'A verificar a tua chave...',
    keyWorks: 'A tua chave funciona. A Nexy já pode criar conteúdo novo.',
    show: 'Mostrar',
    hide: 'Ocultar',
    copy: 'Copiar',
    copied: 'Copiado!',
    copyFailed: 'Não foi possível copiar',
    continue: 'Continuar',
    back: '\u2190 Voltar',
    skipForNow: 'Saltar por agora',
    checkAndSave: 'Verificar e guardar',
    getKeyLink: 'Obter uma chave na OpenAI \u2192',
    openNexy: 'Abrir a Nexy',
    openLimits: 'Abrir essa página',
    extraPacksLabel: 'Adicionar também:',
    extraPacksHint:
      'Podes adicionar ou remover os posts de exemplo de cada idioma mais tarde, em Professor > Definições > Conteúdo de exemplo.',
    postCountOne: '1 post',
    postCountMany: '{n} posts',
  },
};

function t() {
  return STRINGS[state.uiLocale] || STRINGS.en;
}

function applyStrings() {
  applyI18n(STRINGS, state.uiLocale);
  // Labels that depend on state rather than on language alone.
  togglePasswordVisibility.textContent = adminPasswordInput.type === 'password' ? t().show : t().hide;
  toggleKeyVisibility.textContent = apiKeyInput.type === 'password' ? t().show : t().hide;
  copyPasswordBtn.textContent = t().copy;
  renderExtraPacks();
  // A status message already on screen stays in the language it was written in
  // until the next action replaces it; clearing it would hide an error.
}

onLocaleSwitch((locale) => {
  state.uiLocale = normalizeUiLocale(locale);
  applyStrings();
});

// Packs in the main language are always installed; every other pack gets an
// "Also add" checkbox on the welcome screen, ticked for English by default.
function mainPacks() {
  return state.packs.filter((p) => p.uiLocale === state.mainLocale);
}

function otherPacks() {
  return state.packs.filter((p) => p.uiLocale !== state.mainLocale);
}

function setMainLocale(locale) {
  state.mainLocale = locale;
  state.extraPacks = new Set(
    otherPacks()
      .filter((p) => p.language === 'en')
      .map((p) => p.packId)
  );
}

function renderExtraPacks() {
  const box = document.getElementById('extraPacks');
  const list = document.getElementById('extraPacksList');
  const others = otherPacks();
  box.hidden = others.length === 0;
  list.replaceChildren();
  for (const pack of others) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = state.extraPacks.has(pack.packId);
    input.addEventListener('change', () => {
      if (input.checked) state.extraPacks.add(pack.packId);
      else state.extraPacks.delete(pack.packId);
    });
    const count = pack.posts === 1 ? t().postCountOne : t().postCountMany.replace('{n}', String(pack.posts));
    const name = pack.title[state.uiLocale] || pack.title.en || pack.packId;
    label.append(input, ` ${name} (${count})`);
    list.appendChild(label);
  }
}

// --- Screen 1: language ---
document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setMainLocale(normalizeUiLocale(btn.dataset.locale));
    state.uiLocale = normalizeUiLocale(btn.dataset.locale);
    applyStrings();
    showScreen('welcome');
  });
});

// --- Screen 2: welcome / choose a path ---
document.getElementById('skipKeyBtn').addEventListener('click', () => {
  showScreen('password');
  document.getElementById('screen-password').dataset.nextOnContinue = 'doneSkip';
});

document.getElementById('setupKeyBtn').addEventListener('click', () => {
  showScreen('password');
  document.getElementById('screen-password').dataset.nextOnContinue = 'key';
});

// --- Screen 3: admin password ---
const adminPasswordInput = document.getElementById('adminPasswordInput');
const togglePasswordVisibility = document.getElementById('togglePasswordVisibility');
const copyPasswordBtn = document.getElementById('copyPasswordBtn');
const passwordStatus = document.getElementById('passwordStatus');
const passwordContinueBtn = document.getElementById('passwordContinueBtn');

// Masked by default: a teacher may already be projecting this wizard to the
// class (some do this to show students how the app was set up), so the
// generated password shouldn't be plaintext-visible until they choose to
// reveal it.
togglePasswordVisibility.addEventListener('click', () => {
  const isPassword = adminPasswordInput.type === 'password';
  adminPasswordInput.type = isPassword ? 'text' : 'password';
  togglePasswordVisibility.textContent = isPassword ? t().hide : t().show;
});

copyPasswordBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(adminPasswordInput.value);
    copyPasswordBtn.textContent = t().copied;
  } catch {
    // Never claim success on a failed write -- see main.cjs's
    // setPermissionRequestHandler for why this could previously fail silently.
    copyPasswordBtn.textContent = t().copyFailed;
  }
  setTimeout(() => (copyPasswordBtn.textContent = t().copy), 1500);
});

passwordContinueBtn.addEventListener('click', () => {
  const value = adminPasswordInput.value.trim();
  if (value.length < 6) {
    setStatus(passwordStatus, 'err', t().passwordTooShort);
    return;
  }
  state.adminPassword = value;
  clearStatus(passwordStatus);
  const next = document.getElementById('screen-password').dataset.nextOnContinue;
  showScreen(next === 'key' ? 'key' : 'doneSkip');
  if (next !== 'key') {
    finish({ skippedKeySetup: true });
  }
});

// --- Screen 4: paste the key ---
const apiKeyInput = document.getElementById('apiKeyInput');
const toggleKeyVisibility = document.getElementById('toggleKeyVisibility');
const getKeyLink = document.getElementById('getKeyLink');
const keyStatus = document.getElementById('keyStatus');
const keyBackBtn = document.getElementById('keyBackBtn');
const keySkipBtn = document.getElementById('keySkipBtn');
const keyCheckBtn = document.getElementById('keyCheckBtn');

toggleKeyVisibility.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyVisibility.textContent = isPassword ? t().hide : t().show;
});

getKeyLink.addEventListener('click', (event) => {
  event.preventDefault();
  window.nexySetup.openExternal('https://platform.openai.com/api-keys');
});

keyBackBtn.addEventListener('click', () => {
  showScreen('welcome');
});

keySkipBtn.addEventListener('click', () => {
  showScreen('doneSkip');
  finish({ skippedKeySetup: true });
});

keyCheckBtn.addEventListener('click', async () => {
  const value = apiKeyInput.value.trim();
  if (!value) {
    setStatus(keyStatus, 'err', keyErrorMessage(state.uiLocale, 'empty'));
    return;
  }
  keyCheckBtn.disabled = true;
  setStatus(keyStatus, 'info', t().checking);

  const result = await window.nexySetup.validateApiKey(value);
  if (result.ok) {
    state.openaiApiKey = value;
    setStatus(keyStatus, 'ok', t().keyWorks);
    setTimeout(() => {
      showScreen('doneKey');
      finish({ openaiApiKey: value, skippedKeySetup: false });
    }, 700);
  } else {
    setStatus(keyStatus, 'err', keyErrorMessage(state.uiLocale, result.reason));
  }
  keyCheckBtn.disabled = false;
});

// --- Screen 5b: done (key configured) ---
document.getElementById('openLimitsBtn').addEventListener('click', () => {
  window.nexySetup.openExternal('https://platform.openai.com/settings/organization/limits');
});

// --- Finishing ---
// Writes every choice made in the wizard in one call and tells main.cjs the
// server can now start. Called once state stops changing for this run (either
// right after picking "skip", or right after a key validates), NOT on every
// screen transition, so a half-finished wizard never leaves setupCompleted set.
let finished = false;
async function finish(extra) {
  if (finished) return;
  finished = true;
  const installPacks = [
    ...mainPacks().map((p) => p.packId),
    ...otherPacks()
      .filter((p) => state.extraPacks.has(p.packId))
      .map((p) => p.packId),
  ];
  await window.nexySetup.completeSetup({
    locale: state.mainLocale,
    installPacks,
    uiLocale: state.uiLocale,
    adminPassword: state.adminPassword,
    setupCompleted: true,
    ...extra,
  });
}

document.getElementById('openNexySkipBtn').addEventListener('click', () => window.close());
document.getElementById('openNexyKeyBtn').addEventListener('click', () => window.close());

// --- Init ---
async function init() {
  const config = await window.nexySetup.getConfig();
  state.adminPassword = config.adminPassword || '';
  adminPasswordInput.value = state.adminPassword;

  // Starts in Windows' display language (or the one saved by an earlier,
  // unfinished run of this wizard); the corner switch changes it.
  state.uiLocale = normalizeUiLocale(await window.nexySetup.getUiLocale());

  state.packs = await window.nexySetup.getBundledPacks();
  const available = [...new Set(state.packs.map((p) => p.uiLocale))];
  if (available.length <= 1) {
    // Sample posts in one language only (or none, in a development build):
    // install them whatever language the screens are shown in, and skip
    // asking a question whose answer wouldn't change anything.
    setMainLocale(available[0] || state.uiLocale);
    applyStrings();
    showScreen('welcome');
  } else {
    // Preselect the screens' language so the checkboxes make sense even if
    // the language screen is somehow bypassed.
    setMainLocale(state.uiLocale);
    showScreen('language');
  }
}

clearStatus(passwordStatus);
clearStatus(keyStatus);
init();
