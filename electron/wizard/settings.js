const apiKeyInput = document.getElementById('apiKeyInput');
const apiKeySavedNotice = document.getElementById('apiKeySavedNotice');
const toggleKeyVisibility = document.getElementById('toggleKeyVisibility');
const removeKeyBtn = document.getElementById('removeKeyBtn');
const checkAndSaveKeyBtn = document.getElementById('checkAndSaveKeyBtn');
const keyStatus = document.getElementById('keyStatus');
const getKeyLink = document.getElementById('getKeyLink');

const adminPasswordInput = document.getElementById('adminPasswordInput');
const togglePasswordVisibility = document.getElementById('togglePasswordVisibility');
const copyPasswordBtn = document.getElementById('copyPasswordBtn');
const savePasswordBtn = document.getElementById('savePasswordBtn');
const passwordStatus = document.getElementById('passwordStatus');

const closeBtn = document.getElementById('closeBtn');

const classroomModeToggle = document.getElementById('classroomModeToggle');
const classroomJoinInfo = document.getElementById('classroomJoinInfo');
const joinUrlDisplay = document.getElementById('joinUrlDisplay');
const copyJoinUrlBtn = document.getElementById('copyJoinUrlBtn');
const classroomStatus = document.getElementById('classroomStatus');

const contentLanguagesList = document.getElementById('contentLanguages');
const contentStatus = document.getElementById('contentStatus');

const packList = document.getElementById('packList');
const packStatus = document.getElementById('packStatus');

// setStatus/clearStatus/keyErrorMessage/normalizeUiLocale/applyI18n/
// onLocaleSwitch come from shared.js (loaded first in settings.html), so both
// this page and the first-run wizard show identical copy for the same OpenAI
// validation failure.

// Elements carry data-i18n="key"; applyI18n() fills them from here. The window
// opens in the language Nexy is shown in; its EN | PT switch only changes this
// window.
const STRINGS = {
  en: {
    windowTitle: 'Nexy Settings',
    title: 'Nexy Settings',
    subtitle: 'Changes here apply on this computer only.',
    aiTitle: 'AI content creation',
    apiKeyLabel: 'OpenAI API key',
    apiKeySaved:
      "A key is already saved. It can't be displayed again for security, but you can paste a new one below to replace it, or remove it entirely.",
    keyPlaceholderNew: 'Paste a new key to replace it',
    removeKey: 'Remove key',
    checkAndSave: 'Check and save',
    keyPrivacy:
      'Nothing is sent anywhere except to OpenAI, to check the key works. The key is saved on this computer only, and is never shown again once saved.',
    getKeyLink: 'Get a key from OpenAI \u2192',
    checking: 'Checking your key...',
    keyWorks: 'Your key works. Nexy can now create new content.',
    keyRemoved: 'Key removed. Nexy is back to browse-only mode.',
    classroomTitle: 'Classroom mode',
    classroomIntro:
      'Let students on your Wi-Fi join from their own computers or phones and share this same world with you.',
    classroomToggle: 'Turn on classroom mode',
    joinLabel: 'Students should open this address:',
    classroomWarning:
      'While this is on, anyone on this network can use Nexy, including creating posts that use your OpenAI credit. Turn it off after the lesson.',
    classroomRestart: 'Nexy will restart to apply this change.',
    noNetwork: "Couldn't find a network address for this computer. Check it's connected to Wi-Fi or Ethernet.",
    classroomOnSaved: 'Saved. Restarting Nexy, reopen Settings afterwards for the address to give your students.',
    classroomOffSaved: 'Saved. Restarting Nexy to go back to this computer only...',
    contentTitle: 'Post languages',
    contentIntro: 'Students only see posts in the ticked languages.',
    contentNoPosts: "No posts yet. You can add this language's sample posts in Sample content, below.",
    postCountOne: '1 post',
    postCountMany: '{n} posts',
    contentSaved: 'Saved. Students see the change when they reload the page.',
    contentLastOne: 'At least one language must stay ticked.',
    contentFailed: "Couldn't save. Please try again.",
    packsTitle: 'Sample content',
    packsIntro:
      'Ready-made posts, comments and bots included with Nexy (nothing is downloaded). Removing them never touches what your class created, and you can add them back at any time.',
    packInstalled: '{n} of {total} posts in Nexy',
    packNotInstalled: 'Not added ({total} posts)',
    packAdd: 'Add',
    packRemove: 'Remove',
    packWorking: 'Working...',
    packConfirmRemove:
      'Remove "{name}"? Its {n} posts are deleted, with every comment on them, including your students\' comments. Posts your class created are kept. You can add the sample posts back later.',
    packAdded: 'Added {n} posts. Students see them when they reload the page.',
    packRemoved: 'Removed {n} posts. Students see the change when they reload the page.',
    packFailed: "Couldn't change the sample content. Please try again.",
    passwordTitle: 'Teacher password',
    passwordIntro:
      "Used to reach the teacher-only screens (deleting posts or bot accounts) so a curious student can't get in. Hidden by default in case your screen is being projected.",
    save: 'Save',
    passwordRestart: 'Nexy will restart to apply a new teacher password.',
    passwordTooShort: 'Please use at least 6 characters.',
    passwordSaved: 'Saved. Restarting Nexy to apply it...',
    close: 'Close',
    show: 'Show',
    hide: 'Hide',
    copy: 'Copy',
    copied: 'Copied!',
    copyFailed: "Couldn't copy",
  },
  pt: {
    windowTitle: 'Definições da Nexy',
    title: 'Definições da Nexy',
    subtitle: 'As alterações feitas aqui só se aplicam a este computador.',
    aiTitle: 'Criação de conteúdo por IA',
    apiKeyLabel: 'Chave da API da OpenAI',
    apiKeySaved:
      'Já há uma chave guardada. Por segurança, não pode voltar a ser mostrada, mas podes colar uma nova abaixo para a substituir, ou removê-la.',
    keyPlaceholderNew: 'Cola uma chave nova para a substituir',
    removeKey: 'Remover chave',
    checkAndSave: 'Verificar e guardar',
    keyPrivacy:
      'Nada é enviado para lado nenhum exceto para a OpenAI, para verificar se a chave funciona. A chave é guardada apenas neste computador e nunca mais é mostrada depois de guardada.',
    getKeyLink: 'Obter uma chave na OpenAI \u2192',
    checking: 'A verificar a tua chave...',
    keyWorks: 'A tua chave funciona. A Nexy já pode criar conteúdo novo.',
    keyRemoved: 'Chave removida. A Nexy voltou a ser só para explorar.',
    classroomTitle: 'Modo sala de aula',
    classroomIntro:
      'Deixa os alunos ligados ao teu Wi-Fi entrar a partir dos seus computadores ou telemóveis e partilhar contigo este mesmo mundo.',
    classroomToggle: 'Ligar o modo sala de aula',
    joinLabel: 'Os alunos devem abrir este endereço:',
    classroomWarning:
      'Enquanto estiver ligado, qualquer pessoa nesta rede pode usar a Nexy, incluindo criar publicações que gastam o teu crédito da OpenAI. Desliga-o no fim da aula.',
    classroomRestart: 'A Nexy reinicia para aplicar esta alteração.',
    noNetwork:
      'Não foi possível encontrar um endereço de rede para este computador. Confirma que está ligado ao Wi-Fi ou por cabo.',
    classroomOnSaved:
      'Guardado. A reiniciar a Nexy; depois, volta a abrir as Definições para veres o endereço a dar aos alunos.',
    classroomOffSaved: 'Guardado. A reiniciar a Nexy para voltar a funcionar só neste computador...',
    contentTitle: 'Idiomas das publicações',
    contentIntro: 'Os alunos só veem publicações nos idiomas assinalados.',
    contentNoPosts:
      'Ainda não há publicações. Podes adicionar as publicações de exemplo deste idioma em Conteúdo de exemplo, mais abaixo.',
    postCountOne: '1 publicação',
    postCountMany: '{n} publicações',
    contentSaved: 'Guardado. Os alunos veem a alteração quando recarregarem a página.',
    contentLastOne: 'Tem de ficar pelo menos um idioma assinalado.',
    contentFailed: 'Não foi possível guardar. Tenta de novo.',
    packsTitle: 'Conteúdo de exemplo',
    packsIntro:
      'Posts, comentários e bots já prontos incluídos na Nexy (não é transferido nada). Removê-los nunca afeta o que a tua turma criou, e podes voltar a adicioná-los quando quiseres.',
    packInstalled: '{n} de {total} posts na Nexy',
    packNotInstalled: 'Não adicionado ({total} posts)',
    packAdd: 'Adicionar',
    packRemove: 'Remover',
    packWorking: 'A tratar disso...',
    packConfirmRemove:
      'Remover "{name}"? Os seus {n} posts são apagados, com todos os comentários, incluindo os dos teus alunos. Os posts criados pela tua turma ficam. Podes voltar a adicionar os posts de exemplo mais tarde.',
    packAdded: 'Foram adicionados {n} posts. Os alunos veem-nos quando recarregarem a página.',
    packRemoved: 'Foram removidos {n} posts. Os alunos veem a alteração quando recarregarem a página.',
    packFailed: 'Não foi possível alterar o conteúdo de exemplo. Tenta de novo.',
    passwordTitle: 'Palavra-passe de professor',
    passwordIntro:
      'Serve para entrar nos ecrãs só para professores (apagar publicações ou contas de bots), para que nenhum aluno curioso lá entre. Fica oculta, caso o teu ecrã esteja a ser projetado.',
    save: 'Guardar',
    passwordRestart: 'A Nexy reinicia para aplicar uma nova palavra-passe de professor.',
    passwordTooShort: 'Usa pelo menos 6 caracteres.',
    passwordSaved: 'Guardado. A reiniciar a Nexy para a aplicar...',
    close: 'Fechar',
    show: 'Mostrar',
    hide: 'Ocultar',
    copy: 'Copiar',
    copied: 'Copiado!',
    copyFailed: 'Não foi possível copiar',
  },
};

let uiLocale = 'en';
let hasSavedKey = false;
// Last answer from nexy:get/save-content-languages: { enabled, languages: [{ code, name, enabled, postCount }] }.
let contentLanguages = null;
// Last answer from nexy:get-packs: [{ packId, title, posts, installed, postsInstalled, ... }].
let packs = null;

function fill(text, values) {
  return Object.entries(values).reduce((out, [key, value]) => out.split(`{${key}}`).join(String(value)), text);
}

function t() {
  return STRINGS[uiLocale] || STRINGS.en;
}

function applyStrings() {
  applyI18n(STRINGS, uiLocale);
  setKeyFieldSavedState(hasSavedKey);
  toggleKeyVisibility.textContent = apiKeyInput.type === 'password' ? t().show : t().hide;
  togglePasswordVisibility.textContent = adminPasswordInput.type === 'password' ? t().show : t().hide;
  copyPasswordBtn.textContent = t().copy;
  copyJoinUrlBtn.textContent = t().copy;
  renderContentLanguages();
  renderPacks();
}

// One row per bundled pack: its name, how many of its posts are in Nexy, and
// Add or Remove. Removing asks first, since it deletes students' comments on
// those posts too.
function renderPacks() {
  if (!packs) return;
  packList.replaceChildren();
  for (const pack of packs) {
    const row = document.createElement('div');
    row.className = 'pack-row';
    const info = document.createElement('div');
    const name = document.createElement('span');
    name.textContent = pack.title[uiLocale] || pack.title.en || pack.packId;
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = pack.installed
      ? fill(t().packInstalled, { n: pack.postsInstalled, total: pack.posts })
      : fill(t().packNotInstalled, { total: pack.posts });
    info.append(name, count);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = pack.installed ? 'secondary' : 'primary';
    button.textContent = pack.installed ? t().packRemove : t().packAdd;
    button.addEventListener('click', () => changePack(pack, name.textContent, button));
    row.append(info, button);
    packList.appendChild(row);
  }
}

async function changePack(pack, displayName, button) {
  const removing = pack.installed;
  if (removing && !window.confirm(fill(t().packConfirmRemove, { name: displayName, n: pack.postsInstalled }))) {
    return;
  }
  packList.querySelectorAll('button').forEach((b) => (b.disabled = true));
  button.textContent = t().packWorking;
  try {
    const answer = removing
      ? await window.nexySetup.removePack(pack.packId)
      : await window.nexySetup.addPack(pack.packId);
    packs = answer.packs;
    const n = removing ? answer.result.postsRemoved : answer.result.postsAdded;
    setStatus(packStatus, 'ok', fill(removing ? t().packRemoved : t().packAdded, { n }));
    // Post counts changed, and adding a pack may have made its language visible.
    contentLanguages = await window.nexySetup.getContentLanguages();
    renderContentLanguages();
  } catch {
    setStatus(packStatus, 'err', t().packFailed);
  }
  renderPacks();
}

// One checkbox per language Nexy knows, with its post count. Changes save at
// once (like the classroom mode toggle). The last ticked box can't be
// unticked: the server refuses an empty list anyway.
function renderContentLanguages() {
  if (!contentLanguages) return;
  // Keep the hidden legend, replace the checkboxes and their hints.
  contentLanguagesList.querySelectorAll('label, .helper').forEach((el) => el.remove());
  const enabledCount = contentLanguages.languages.filter((l) => l.enabled).length;
  for (const language of contentLanguages.languages) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = language.code;
    box.checked = language.enabled;
    box.style.width = 'auto';
    box.disabled = language.enabled && enabledCount === 1;
    if (box.disabled) box.title = t().contentLastOne;
    box.addEventListener('change', saveContentLanguages);

    const name = document.createElement('span');
    name.textContent = language.name;
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent =
      language.postCount === 1 ? t().postCountOne : t().postCountMany.replace('{n}', String(language.postCount));

    label.append(box, name, count);
    contentLanguagesList.appendChild(label);

    if (language.postCount === 0) {
      contentLanguagesList.appendChild(helperLine(t().contentNoPosts, 'language-hint'));
    }
  }
  // Said in words, not only in a tooltip, so the greyed-out box doesn't look broken.
  if (enabledCount === 1) {
    contentLanguagesList.appendChild(helperLine(t().contentLastOne));
  }
}

function helperLine(text, extraClass) {
  const line = document.createElement('p');
  line.className = extraClass ? `helper ${extraClass}` : 'helper';
  line.textContent = text;
  return line;
}

async function saveContentLanguages() {
  const enabled = [...contentLanguagesList.querySelectorAll('input[type="checkbox"]')]
    .filter((box) => box.checked)
    .map((box) => box.value);
  if (enabled.length === 0) {
    setStatus(contentStatus, 'err', t().contentLastOne);
    renderContentLanguages();
    return;
  }
  try {
    contentLanguages = await window.nexySetup.saveContentLanguages(enabled);
    setStatus(contentStatus, 'ok', t().contentSaved);
  } catch {
    setStatus(contentStatus, 'err', t().contentFailed);
  }
  renderContentLanguages();
}

onLocaleSwitch((locale) => {
  uiLocale = normalizeUiLocale(locale);
  applyStrings();
});

async function refreshJoinInfo() {
  if (!classroomModeToggle.checked) {
    classroomJoinInfo.style.display = 'none';
    return;
  }
  const joinInfo = await window.nexySetup.getJoinInfo();
  if (joinInfo.address) {
    joinUrlDisplay.value = `http://${joinInfo.address}:${joinInfo.port}`;
    classroomJoinInfo.style.display = 'block';
  } else {
    // No non-virtual network interface could be found (e.g. offline machine) --
    // classroom mode would bind 0.0.0.0 but there's no address worth showing a
    // student, since nothing outside this machine could actually reach it.
    classroomJoinInfo.style.display = 'none';
    setStatus(classroomStatus, 'err', t().noNetwork);
  }
}

// The saved key is never sent to the renderer (see main.cjs's nexy:get-config
// handler), so this box can never actually show it -- it can only ever be
// used to type a NEW key. Showing/hiding a permanently-empty field would be
// meaningless, so the Show/Hide button and placeholder only make sense once
// there's something typed in the box; the "already saved" state instead gets
// its own explanatory notice, so a teacher isn't left wondering why "Show"
// reveals nothing.
function setKeyFieldSavedState(hasApiKey) {
  hasSavedKey = hasApiKey;
  apiKeySavedNotice.style.display = hasApiKey ? 'block' : 'none';
  apiKeyInput.placeholder = hasApiKey ? t().keyPlaceholderNew : 'sk-...';
}

async function init() {
  uiLocale = normalizeUiLocale(await window.nexySetup.getUiLocale());
  applyStrings();
  const config = await window.nexySetup.getConfig();
  setKeyFieldSavedState(config.hasApiKey);
  adminPasswordInput.value = config.adminPassword || '';
  classroomModeToggle.checked = Boolean(config.classroomMode);
  await refreshJoinInfo();
  try {
    contentLanguages = await window.nexySetup.getContentLanguages();
    renderContentLanguages();
  } catch {
    setStatus(contentStatus, 'err', t().contentFailed);
  }
  try {
    packs = await window.nexySetup.getPacks();
    renderPacks();
  } catch {
    setStatus(packStatus, 'err', t().packFailed);
  }
}

toggleKeyVisibility.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyVisibility.textContent = isPassword ? t().hide : t().show;
});

getKeyLink.addEventListener('click', (event) => {
  event.preventDefault();
  window.nexySetup.openExternal('https://platform.openai.com/api-keys');
});

checkAndSaveKeyBtn.addEventListener('click', async () => {
  const value = apiKeyInput.value.trim();
  if (!value) {
    setStatus(keyStatus, 'err', keyErrorMessage(uiLocale, 'empty'));
    return;
  }
  checkAndSaveKeyBtn.disabled = true;
  setStatus(keyStatus, 'info', t().checking);

  const result = await window.nexySetup.validateApiKey(value);
  if (result.ok) {
    await window.nexySetup.saveConfig({ openaiApiKey: value, skippedKeySetup: false });
    setStatus(keyStatus, 'ok', t().keyWorks);
    apiKeyInput.value = '';
    setKeyFieldSavedState(true);
  } else {
    setStatus(keyStatus, 'err', keyErrorMessage(uiLocale, result.reason));
  }
  checkAndSaveKeyBtn.disabled = false;
});

removeKeyBtn.addEventListener('click', async () => {
  await window.nexySetup.saveConfig({ openaiApiKey: null });
  apiKeyInput.value = '';
  setKeyFieldSavedState(false);
  setStatus(keyStatus, 'info', t().keyRemoved);
});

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
    // Never claim success on a failed write -- a silent failure here
    // previously left the clipboard holding whatever was copied last (e.g.
    // the classroom join URL), which looked like "the wrong thing got copied"
    // rather than "the copy silently didn't happen".
    copyPasswordBtn.textContent = t().copyFailed;
  }
  setTimeout(() => (copyPasswordBtn.textContent = t().copy), 1500);
});

savePasswordBtn.addEventListener('click', async () => {
  const value = adminPasswordInput.value.trim();
  if (value.length < 6) {
    setStatus(passwordStatus, 'err', t().passwordTooShort);
    return;
  }
  await window.nexySetup.saveConfig({ adminPassword: value });
  setStatus(passwordStatus, 'ok', t().passwordSaved);
  setTimeout(() => window.nexySetup.relaunch(), 1200);
});

classroomModeToggle.addEventListener('change', async () => {
  const enabled = classroomModeToggle.checked;
  await window.nexySetup.saveConfig({ classroomMode: enabled });
  // Don't show a join URL yet: the server is still running on its OLD port in
  // its OLD bind mode until the restart below completes, and a fresh port is
  // chosen on every launch (see server-lifecycle.cjs's findFreePort()), so
  // anything shown right now would very likely be wrong. Settings' own init()
  // will show the correct address/port once reopened after the restart.
  classroomJoinInfo.style.display = 'none';
  setStatus(classroomStatus, 'ok', enabled ? t().classroomOnSaved : t().classroomOffSaved);
  setTimeout(() => window.nexySetup.relaunch(), 1200);
});

copyJoinUrlBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(joinUrlDisplay.value);
    copyJoinUrlBtn.textContent = t().copied;
  } catch {
    copyJoinUrlBtn.textContent = t().copyFailed;
  }
  setTimeout(() => (copyJoinUrlBtn.textContent = t().copy), 1500);
});

closeBtn.addEventListener('click', () => {
  window.nexySetup.close();
});

clearStatus(keyStatus);
clearStatus(passwordStatus);
init();
