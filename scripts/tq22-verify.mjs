import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ22-kho-canh');
const STAGE_SCRIPTS_PATH = path.resolve(ROOT, 'data/stage-scripts.json');
const STAGE_SCRIPTS_ARCHIVE_PATH = path.resolve(ROOT, 'data/stage-scripts-archive.json');
const CUPS_DIR = path.resolve(ROOT, 'data/cups');
const SNAPSHOT_PATH = path.resolve(OUT_DIR, 'before-snapshot.json');
const W = 1080;
const H = 1920;
const N = W * H;

function sha256Text(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function canonicalEntryHash(entry) {
  return sha256Text(JSON.stringify(entry));
}

function decodePngRgb24(pngPath) {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const ffmpeg = path.join(compositorDir, 'ffmpeg');
  const env = { ...process.env, DYLD_LIBRARY_PATH: compositorDir };
  const raw = execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', pngPath, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: N * 3 + 2 * 1024 * 1024, env }
  );
  if (raw.length !== N * 3) {
    throw new Error(`Unexpected RGB24 size for ${pngPath}: ${raw.length}`);
  }
  return raw;
}

function diffPngPixels(pathA, pathB) {
  const a = decodePngRgb24(pathA);
  const b = decodePngRgb24(pathB);
  let diffPx = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: N };
}

function paperCfgToExtraProps(paperCfg) {
  if (!paperCfg.paperMode) {
    return {
      paperMode: undefined,
      paperTexture: undefined,
      paperLight: undefined,
      paperTone: undefined,
      paperInk: undefined,
    };
  }
  return {
    paperMode: paperCfg.paperMode,
    paperStrength: paperCfg.paperStrength,
    paperTexture: paperCfg.paperTexture,
    ...(paperCfg.paperLight !== 'off' ? { paperLight: paperCfg.paperLight } : {}),
    ...(paperCfg.paperTone !== 'xam' ? { paperTone: paperCfg.paperTone } : {}),
    ...(paperCfg.paperInk !== 'off' ? { paperInk: paperCfg.paperInk } : {}),
  };
}

async function renderCupFrame(serveUrl, cupId, frame, outPng) {
  const { resolvePaperBgConfig } = await import('../server/renderQueueService.ts');
  const raw = JSON.parse(fs.readFileSync(path.resolve(CUPS_DIR, `${cupId}.json`), 'utf8')).props;
  const paperCfg = resolvePaperBgConfig(
    raw.themeId,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    cupId
  );
  const inputProps = { ...raw, ...paperCfgToExtraProps(paperCfg) };
  const comp = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps });
  await renderStill({
    composition: comp,
    serveUrl,
    output: outPng,
    frame,
    inputProps,
    chromiumOptions: { gl: 'swangle' },
  });
}

async function runBaseline() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const k of ['TN_NEN', 'TN_NEN_STRENGTH', 'TN_NEN_TAM', 'TN_NEN_SANG', 'TN_NEN_MAU', 'TN_MUC', 'TN_CHU_FONT', 'TN_CHU_CO']) {
    delete process.env[k];
  }
  const rawText = fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf8');
  const map = JSON.parse(rawText);
  const sceneHashes = {};
  for (const [id, entry] of Object.entries(map)) {
    sceneHashes[id] = canonicalEntryHash(entry);
  }
  const snapshot = {
    capturedAt: new Date().toISOString(),
    totalScenes: Object.keys(map).length,
    bytesBefore: Buffer.byteLength(rawText, 'utf8'),
    sceneHashes,
  };
  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  console.log(`Baseline snapshot: scenes=${snapshot.totalScenes}, bytes=${snapshot.bytesBefore}`);

  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const c19Png = path.resolve(OUT_DIR, 'before-c19-f600.png');
  const c32Png = path.resolve(OUT_DIR, 'before-c32-f600.png');
  await renderCupFrame(serveUrl, 'quote-019', 600, c19Png);
  await renderCupFrame(serveUrl, 'quote-032', 600, c32Png);
  console.log(`before-c19-f600 sha256=${sha256File(c19Png)}`);
  console.log(`before-c32-f600 sha256=${sha256File(c32Png)}`);
}

async function runAfter() {
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    throw new Error('Missing before-snapshot.json — run --baseline first');
  }
  for (const k of ['TN_NEN', 'TN_NEN_STRENGTH', 'TN_NEN_TAM', 'TN_NEN_SANG', 'TN_NEN_MAU', 'TN_MUC', 'TN_CHU_FONT', 'TN_CHU_CO']) {
    delete process.env[k];
  }
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  const mainText = fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf8');
  const mainMap = JSON.parse(mainText);
  const archiveText = fs.existsSync(STAGE_SCRIPTS_ARCHIVE_PATH)
    ? fs.readFileSync(STAGE_SCRIPTS_ARCHIVE_PATH, 'utf8')
    : '{}';
  const archiveMap = JSON.parse(archiveText);

  const mainIds = Object.keys(mainMap);
  const archiveIds = Object.keys(archiveMap);
  const combinedCount = mainIds.length + archiveIds.length;
  console.log(`1) Counts & Size:`);
  console.log(`   Before: ${snapshot.totalScenes} scenes (${snapshot.bytesBefore} bytes)`);
  console.log(`   After main: ${mainIds.length} scenes (${Buffer.byteLength(mainText, 'utf8')} bytes)`);
  console.log(`   After archive: ${archiveIds.length} scenes (${Buffer.byteLength(archiveText, 'utf8')} bytes)`);
  console.log(`   Combined: ${combinedCount} (expected ${snapshot.totalScenes})`);
  if (combinedCount !== snapshot.totalScenes) {
    throw new Error(`Combined count mismatch: ${combinedCount} !== ${snapshot.totalScenes}`);
  }

  let shaVerified = 0;
  for (const [id, hashBefore] of Object.entries(snapshot.sceneHashes)) {
    const entryAfter = mainMap[id] ?? archiveMap[id];
    if (!entryAfter) {
      throw new Error(`Missing scene after migration: ${id}`);
    }
    const hashAfter = canonicalEntryHash(entryAfter);
    if (hashAfter !== hashBefore) {
      throw new Error(`Content hash changed for ${id}`);
    }
    shaVerified++;
  }
  console.log(`   Content sha256 parity: ${shaVerified}/${snapshot.totalScenes} scenes exact match`);

  // 2) Verify all cup-referenced scenes resolve
  const { resolveStageScript } = await import('../src/stage/stageScriptRegistry.ts');
  const { resolveSceneComponent } = await import('../src/scenes/vaultIndex.ts');
  const cupFiles = fs.readdirSync(CUPS_DIR).filter((f) => f.endsWith('.json')).sort();
  const cupScenePairs = [];
  for (const f of cupFiles) {
    const cup = JSON.parse(fs.readFileSync(path.join(CUPS_DIR, f), 'utf8'));
    const sid = cup?.props?.motion?.sceneId || cup?.props?.motion?.archetype;
    if (sid) cupScenePairs.push({ cupFile: f, sceneId: sid });
  }
  const uniqueCupScenes = [...new Set(cupScenePairs.map((p) => p.sceneId))];
  let resolvedCount = 0;
  for (const sid of uniqueCupScenes) {
    const okScript = Boolean(resolveStageScript(sid));
    const okBuiltin = Boolean(resolveSceneComponent(sid));
    if (!okScript && !okBuiltin) {
      throw new Error(`Cup-referenced scene failed to resolve: ${sid}`);
    }
    resolvedCount++;
  }
  console.log(`2) Cup-referenced scene resolution: ${resolvedCount}/${uniqueCupScenes.length} OK (${cupScenePairs.length} cups scanned)`);

  // 3) Guard & round-trip test
  const {
    archiveStageScript,
    findSceneReferences,
    restoreStageScript,
  } = await import('../server/sceneManagerService.ts');
  const { prepareCupPropsForRender } = await import('../server/renderQueueService.ts');

  let guardRejectedMsg = '';
  try {
    archiveStageScript('SCRIPT_C19_NET_DAT_NAY_MAM');
    throw new Error('Expected guard to reject SCRIPT_C19_NET_DAT_NAY_MAM');
  } catch (err) {
    guardRejectedMsg = err instanceof Error ? err.message : String(err);
  }
  console.log(`3) Reference guard rejection (SCRIPT_C19_NET_DAT_NAY_MAM): ${guardRejectedMsg}`);

  // Find one unreferenced scene in main to run round-trip test
  const sampleUnref = mainIds.find(
    (id) => findSceneReferences(id).length === 0
  );
  if (!sampleUnref) {
    throw new Error('No unreferenced scene available for round-trip test');
  }
  const rtHashBefore = canonicalEntryHash(mainMap[sampleUnref]);
  archiveStageScript(sampleUnref);
  const midMain = JSON.parse(fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf8'));
  const midArch = JSON.parse(fs.readFileSync(STAGE_SCRIPTS_ARCHIVE_PATH, 'utf8'));
  if (midMain[sampleUnref] || !midArch[sampleUnref]) {
    throw new Error(`Archive move failed for round-trip scene ${sampleUnref}`);
  }
  // Verify renderQueueService refuses archived scene cleanly
  let archivedRenderRejectedMsg = '';
  try {
    prepareCupPropsForRender({
      motion: { sceneId: sampleUnref, archetype: sampleUnref },
    });
    throw new Error(`Expected render preparation to fail for archived scene ${sampleUnref}`);
  } catch (err) {
    archivedRenderRejectedMsg = err instanceof Error ? err.message : String(err);
  }
  restoreStageScript(sampleUnref);
  const restoredMain = JSON.parse(fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf8'));
  const restoredArch = JSON.parse(fs.readFileSync(STAGE_SCRIPTS_ARCHIVE_PATH, 'utf8'));
  if (!restoredMain[sampleUnref] || restoredArch[sampleUnref]) {
    throw new Error(`Restore failed for round-trip scene ${sampleUnref}`);
  }
  const rtHashAfter = canonicalEntryHash(restoredMain[sampleUnref]);
  if (rtHashBefore !== rtHashAfter) {
    throw new Error(`Round-trip hash mismatch for ${sampleUnref}`);
  }
  console.log(`4) Round-trip archive -> render-block -> restore (${sampleUnref}): sha256=${rtHashBefore} === ${rtHashAfter}`);
  console.log(`   Archived-render block msg: ${archivedRenderRejectedMsg}`);

  // 5) Bit-exact Remotion renders for quote-019 (tu_do) & quote-032 f=600
  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const bitExact = {};
  for (const [label, cupId, befName, aftName] of [
    ['Chén 19 (tu_do) f=600', 'quote-019', 'before-c19-f600.png', 'after-c19-f600.png'],
    ['Chén 32 f=600', 'quote-032', 'before-c32-f600.png', 'after-c32-f600.png'],
  ]) {
    const bef = path.resolve(OUT_DIR, befName);
    const aft = path.resolve(OUT_DIR, aftName);
    await renderCupFrame(serveUrl, cupId, 600, aft);
    const shaBefore = sha256File(bef);
    const shaAfter = sha256File(aft);
    const diff = diffPngPixels(bef, aft);
    console.log(`5) [${label}] diffPx=${diff.diffPx} shaMatch=${shaBefore === shaAfter} sha256=${shaAfter}`);
    if (diff.diffPx !== 0 || shaBefore !== shaAfter) {
      throw new Error(`Bit-exact failed for ${label}: diffPx=${diff.diffPx}`);
    }
    bitExact[label] = { shaBefore, shaAfter, ...diff };
  }

  const summary = {
    verifiedAt: new Date().toISOString(),
    before: {
      totalScenes: snapshot.totalScenes,
      bytes: snapshot.bytesBefore,
    },
    after: {
      mainScenes: mainIds.length,
      mainBytes: Buffer.byteLength(mainText, 'utf8'),
      archivedScenes: archiveIds.length,
      archivedBytes: Buffer.byteLength(archiveText, 'utf8'),
      combinedScenes: combinedCount,
      contentSha256VerifiedCount: shaVerified,
    },
    cupResolution: {
      cupsScanned: cupScenePairs.length,
      uniqueReferencedScenes: uniqueCupScenes.length,
      resolvedOk: resolvedCount,
    },
    guardTest: {
      sceneId: 'SCRIPT_C19_NET_DAT_NAY_MAM',
      rejectedMessage: guardRejectedMsg,
    },
    roundTripTest: {
      sceneId: sampleUnref,
      sha256Before: rtHashBefore,
      sha256After: rtHashAfter,
      archivedRenderBlockedMessage: archivedRenderRejectedMsg,
    },
    bitExact,
  };
  fs.writeFileSync(path.resolve(OUT_DIR, 'tq22-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log('TQ22_VERIFY_DONE');
}

const mode = process.argv.includes('--after') ? 'after' : 'baseline';
if (mode === 'baseline') {
  runBaseline().catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  runAfter().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
