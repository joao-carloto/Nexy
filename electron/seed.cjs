// Sample content at launch, before the server starts. The sample posts ship as
// content packs under resources/packs/<packId>/ (extraResources in the
// electron-builder config, NOT inside the asar), built by
// scripts/build-packs.mjs. How packs are read, added and removed is in
// server/packs.mjs.
//
//  - No database yet (first launch, or one interrupted before it finished):
//    build one from the packs the teacher picked in the setup wizard.
//  - A database already exists: update its schema, match a database from
//    before packs existed to the packs its sample posts came from (once), and
//    top up every installed pack, so a newer app version brings its new sample
//    posts. Posts the teacher deleted stay deleted, and the class's own work
//    is never touched.
const fs = require('fs');
const path = require('path');

// In a packaged app, extraResources places the packs at
// process.resourcesPath/packs. In development they're built into the repo.
function packsRoot() {
  const packaged = path.join(process.resourcesPath || '', 'packs');
  if (fs.existsSync(packaged)) return packaged;
  return path.join(__dirname, '..', 'resources', 'packs');
}

// The server's modules are ES modules; this file is CommonJS, so it loads them
// on demand. They're the same module instances the server uses later.
async function serverModules() {
  const [packs, schema, languages] = await Promise.all([
    import('../server/packs.mjs'),
    import('../server/db_schema.mjs'),
    import('../server/languages.mjs'),
  ]);
  return { ...packs, ...schema, ...languages };
}

// Every bundled pack, as the wizard and Settings show them.
async function bundledPacks(root = packsRoot()) {
  const { listBundledPacks } = await serverModules();
  return listBundledPacks(root);
}

// The packs a fresh install starts with, main language first: the ones the
// wizard saved in config.installPacks, or, if it saved none (an older wizard,
// or one closed early), the pack in the teacher's UI language plus English.
function choosePacks(packs, config, languageForUiLocale) {
  const byId = new Map(packs.map((p) => [p.manifest.packId, p]));
  const wanted = Array.isArray(config.installPacks) ? config.installPacks.filter((id) => byId.has(id)) : [];
  if (wanted.length > 0) return wanted.map((id) => byId.get(id));
  const main = languageForUiLocale(config.uiLocale || 'en');
  const chosen = packs.filter((p) => p.manifest.language === main);
  for (const p of packs) if (p.manifest.language === 'en' && !chosen.includes(p)) chosen.push(p);
  return chosen.length > 0 ? chosen : packs;
}

function removeIfExists(file) {
  for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
}

// Builds the database in nexyDB.sqlite.partial, then renames it into place.
// The rename is the crux: if the teacher closes the app (or the laptop sleeps)
// midway, there is no nexyDB.sqlite yet, so the next launch starts over
// cleanly instead of booting against a half-filled database.
async function buildFreshDatabase({ dataDir, packs, config }) {
  const m = await serverModules();
  const dbPath = path.join(dataDir, 'nexyDB.sqlite');
  const partial = `${dbPath}.partial`;
  const uploads = path.join(dataDir, 'uploads');
  await fs.promises.mkdir(uploads, { recursive: true });
  removeIfExists(partial);

  await m.ensureSchema(partial);
  const chosen = choosePacks(packs, config, m.languageForUiLocale);
  for (const pack of chosen) {
    const result = await m.importPack(partial, pack.dir, uploads, { restoreRemoved: true });
    console.log(`Added ${result.packId}: ${result.postsAdded} posts, ${result.commentsAdded} comments.`);
  }
  // Students see exactly the languages installed, the main one first. With no
  // packs at all (a development build without them), every language stays on.
  const languages = [...new Set(chosen.map((p) => p.manifest.language))];
  if (languages.length > 0) await m.writeContentLanguages(partial, languages);

  removeIfExists(dbPath);
  await fs.promises.rename(partial, dbPath);
  return chosen.map((p) => p.manifest.packId);
}

// Marker written by the pack build into every image's XMP (the IPTC Digital
// Source Type URI, see server/ai_provenance.mjs).
function hasProvenanceMarker(buffer) {
  return buffer.includes('cv.iptc.org/newscodes/digitalsourcetype/', 0, 'latin1');
}

// One-time upgrade for installs seeded before sample images carried
// AI-provenance metadata: replaces each sample image still present in the data
// folder with the marked copy from a pack. Safe because it's the same picture
// (same filename, same recompression), only with metadata added. Never adds
// back images a teacher deleted, and never touches class-created images (their
// filenames aren't in any pack). Runs before the server starts.
async function markExistingSeedImages(packUploadDirs, uploadsDest) {
  let replaced = 0;
  const walk = async (root, relDir) => {
    const entries = await fs.promises.readdir(path.join(root, relDir), { withFileTypes: true });
    for (const entry of entries) {
      const rel = path.join(relDir, entry.name);
      if (entry.isDirectory()) {
        await walk(root, rel);
        continue;
      }
      const destPath = path.join(uploadsDest, rel);
      if (!fs.existsSync(destPath)) continue;
      const existing = await fs.promises.readFile(destPath);
      if (hasProvenanceMarker(existing)) continue;
      const marked = await fs.promises.readFile(path.join(root, rel));
      if (!hasProvenanceMarker(marked)) continue;
      // Write-then-rename so an interrupted launch never leaves a half-written image.
      const tmpPath = `${destPath}.partial`;
      await fs.promises.writeFile(tmpPath, marked);
      await fs.promises.rename(tmpPath, destPath);
      replaced += 1;
    }
  };
  for (const root of packUploadDirs) {
    if (fs.existsSync(root)) await walk(root, '');
  }
  return replaced;
}

async function updateExistingDatabase({ dataDir, packs, config, updateConfig, userDataDir }) {
  const m = await serverModules();
  const dbPath = path.join(dataDir, 'nexyDB.sqlite');
  const uploads = path.join(dataDir, 'uploads');

  // The server would do this too when it starts; doing it here first gives the
  // packs table the pack steps below need.
  await m.ensureSchema(dbPath);

  if (!config.seedImagesMarked) {
    try {
      const replaced = await markExistingSeedImages(
        packs.map((p) => path.join(p.dir, 'uploads')),
        uploads
      );
      console.log(`Added AI-provenance metadata to ${replaced} existing demo image(s).`);
      updateConfig(userDataDir, { seedImagesMarked: true });
    } catch (err) {
      // Not worth blocking startup over; it will retry on the next launch.
      console.warn('Could not add AI-provenance metadata to existing demo images:', err);
    }
  }

  const adopted = await m.adoptExistingContent(dbPath, packs);
  if (adopted.length > 0) console.log(`Matched existing sample posts to packs: ${adopted.join(', ')}.`);

  // Top-up: new sample posts from a newer app version. A failure here only
  // means no new sample posts this time, so it never stops the launch.
  const installed = new Set((await m.getInstalledPacks(dbPath)).map((p) => p.packId));
  for (const pack of packs) {
    if (!installed.has(pack.manifest.packId)) continue;
    try {
      const result = await m.importPack(dbPath, pack.dir, uploads);
      if (result.postsAdded > 0) console.log(`Added ${result.postsAdded} new sample post(s) from ${result.packId}.`);
    } catch (err) {
      console.warn(`Could not add new sample posts from ${pack.manifest.packId}:`, err);
    }
  }
}

async function runSeedIfNeeded({ userDataDir, config, updateConfig, root = packsRoot() }) {
  const packs = await bundledPacks(root);
  if (packs.length === 0) console.warn(`No content packs found at ${root}; Nexy will start with no sample posts.`);

  const dataDir = path.join(userDataDir, 'data');
  const dbPath = path.join(dataDir, 'nexyDB.sqlite');

  if (!fs.existsSync(dbPath)) {
    console.log(`No existing database at ${dbPath}; building one from content packs...`);
    await fs.promises.mkdir(dataDir, { recursive: true });
    const installed = await buildFreshDatabase({ dataDir, packs, config });
    updateConfig(userDataDir, { seedImagesMarked: true, installedPacksAtSetup: installed });
    console.log('Sample content ready.');
    return;
  }

  await updateExistingDatabase({ dataDir, packs, config, updateConfig, userDataDir });
}

module.exports = { runSeedIfNeeded, bundledPacks, packsRoot, choosePacks };
