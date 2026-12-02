/**
 * TQ35 Verification Suite:
 *   1. `--baseline`: Chụp khung f=600 trước khi sửa cho quote-019 (ts:g3), quote-032 (ts:g3),
 *      quote-019 (ts:g4) và quote-007 (p5) vào qa-artifacts-ci/TQ35-bo-h5-g1/before-*.png.
 *   2. Mặc định (sau khi sửa):
 *      - Đối chứng bit-exact f=600 (renderStill): after vs before -> diffPx = 0
 *      - Xác minh quote-001..007 giữ p5
 *      - Xuất bảng hệ quả toàn bộ Chén MINIMAL_LIGHT trong data/cups/*.json (tấm cũ % 7 -> tấm mới % 5)
 *      - Kiểm thử Studio UI đã build (openBrowser) mở panel "Thử nền giấy", đếm đúng 5 nút Ép tấm
 *        (G3, G4, G5, H1, H6), chụp qa-artifacts-ci/TQ35-bo-h5-g1/studio-thu-nen-5-tam.png.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ35-bo-h5-g1');
const DIST_DIR = path.resolve(ROOT, 'dist-studio');

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

const OLD_SEVEN_IDS = ['g3', 'g5', 'h5', 'g1', 'h6', 'h1', 'g4'];
const OLD_LABELS = {
  g3: 'G3 rèm mỏng',
  g4: 'G4 một vệt',
  g5: 'G5 chiều muộn',
  h5: 'H5 mành thưa',
  g1: 'G1 khung cửa',
  h1: 'H1 góc chạm',
  h6: 'H6 kính mờ',
};

function clearRenderEnv() {
  for (const k of [
    'TN_NEN',
    'TN_NEN_STRENGTH',
    'TN_NEN_TAM',
    'TN_NEN_SANG',
    'TN_NEN_MAU',
    'TN_MUC',
    'TN_CHU_FONT',
    'TN_CHU_CO',
    'TN_EXPORT_PROFILE',
    'TN_DUOI',
    'TN_CHU',
    'TN_KHOI',
  ]) {
    delete process.env[k];
  }
}

function resolveFfmpegEnv() {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const ffmpeg = path.join(compositorDir, 'ffmpeg');
  return {
    ffmpegBin: fs.existsSync(ffmpeg) ? ffmpeg : 'ffmpeg',
    env: { ...process.env, DYLD_LIBRARY_PATH: compositorDir },
  };
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function decodePngRgb24(pngPath) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  return execFileSync(
    ffmpegBin,
    [
      '-v',
      'error',
      '-i',
      pngPath,
      '-f',
      'image2pipe',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: PIXEL_COUNT * 3 + 2 * 1024 * 1024, env }
  );
}

function diffPngPixels(pathA, pathB) {
  const a = decodePngRgb24(pathA);
  const b = decodePngRgb24(pathB);
  let diffPx = 0;
  for (let i = 0; i < PIXEL_COUNT; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: PIXEL_COUNT };
}

function loadCupRecordFallbackHead(cupsById, cupId) {
  const local = cupsById.get(cupId);
  if (local) return { record: local, source: 'disk' };
  const raw = execFileSync('git', ['show', `HEAD:data/cups/${cupId}.json`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return { record: JSON.parse(raw), source: 'HEAD' };
}

async function renderCupStillF600({
  serveUrl,
  cupRecord,
  forcedTexture,
  outPngPath,
  resolvePaperBgConfig,
  prepareCupPropsForRender,
  resolveGrainBoost,
  resolveDwellOverrideEnv,
  VideoInputSchema,
  validateAndNormalizeVideoProps,
}) {
  const parsed = VideoInputSchema.parse(cupRecord.props);
  const normalized = validateAndNormalizeVideoProps(prepareCupPropsForRender(parsed));
  const pcfg = resolvePaperBgConfig(
    normalized.themeId,
    undefined,
    undefined,
    forcedTexture,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    normalized.id
  );
  const grainBoost = resolveGrainBoost();
  const dwellOverrideSec = resolveDwellOverrideEnv();
  const inputProps = {
    ...normalized,
    bgm: { ...normalized.bgm, audioMode: 'NONE' },
    ...(grainBoost !== 1 ? { grainBoost } : {}),
    ...(pcfg.paperMode
      ? {
          paperMode: pcfg.paperMode,
          paperStrength: pcfg.paperStrength,
          paperTexture: pcfg.paperTexture,
          ...(pcfg.paperLight !== 'off' ? { paperLight: pcfg.paperLight } : {}),
          ...(pcfg.paperTone !== 'xam' ? { paperTone: pcfg.paperTone } : {}),
          ...(pcfg.paperInk !== 'off' ? { paperInk: pcfg.paperInk } : {}),
        }
      : {}),
    ...(dwellOverrideSec !== undefined ? { dwellOverrideSec } : {}),
  };
  const composition = await selectComposition({
    serveUrl,
    id: 'MinimalQuoteVideo',
    inputProps,
  });
  await renderStill({
    composition,
    serveUrl,
    frame: 600,
    output: outPngPath,
    inputProps,
  });
  return sha256File(outPngPath);
}

async function captureCdpPng(page, clip) {
  const cdp = page._client();
  const snap = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    ...(clip ? { clip: { ...clip, scale: 1 } } : {}),
  });
  const base64 = snap?.value?.data ?? snap?.result?.data ?? snap?.data;
  if (!base64) {
    throw new Error('Page.captureScreenshot failed: ' + JSON.stringify(Object.keys(snap || {})));
  }
  return Buffer.from(base64, 'base64');
}

async function main() {
  const isBaselineMode = process.argv.includes('--baseline');
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  clearRenderEnv();

  const {
    loadCups,
    prepareCupPropsForRender,
    resolveDwellOverrideEnv,
    resolveGrainBoost,
    resolvePaperBgConfig,
  } = await import('../server/renderQueueService.ts');
  const { VideoInputSchema } = await import('../src/schemas/videoSchema.ts');
  const { validateAndNormalizeVideoProps } = await import('../src/automation/validator.ts');
  const { isLegacyPublishedCupId } = await import('../src/engine/visualDnaResolver.ts');
  const {
    PAPER_LIBRARY_IDS,
    PAPER_LIBRARY_META,
    hashPaperSeed,
    resolveTsLibrarySheet,
  } = await import('../src/theme/paperLibrary.ts');

  const cups = loadCups();
  const cupsById = new Map(cups.map((c) => [c.id, c]));

  const cases = [
    { id: 'quote-019', texture: 'ts:g3', tag: 'c19-ts-g3' },
    { id: 'quote-032', texture: 'ts:g3', tag: 'c32-ts-g3' },
    { id: 'quote-019', texture: 'ts:g4', tag: 'c19-ts-g4' },
    { id: 'quote-007', texture: undefined, tag: 'c07-p5' },
  ];

  console.log(`Bundling Remotion (${isBaselineMode ? 'BASELINE' : 'AFTER'})...`);
  const serveUrl = await bundle({
    entryPoint: path.resolve(ROOT, 'src/index.ts'),
  });

  if (isBaselineMode) {
    for (const c of cases) {
      const { record, source } = loadCupRecordFallbackHead(cupsById, c.id);
      const outPath = path.resolve(ARTIFACT_DIR, `before-${c.tag}-f600.png`);
      const sha = await renderCupStillF600({
        serveUrl,
        cupRecord: record,
        forcedTexture: c.texture,
        outPngPath: outPath,
        resolvePaperBgConfig,
        prepareCupPropsForRender,
        resolveGrainBoost,
        resolveDwellOverrideEnv,
        VideoInputSchema,
        validateAndNormalizeVideoProps,
      });
      console.log(`[baseline] ${c.id} (${c.texture ?? 'default'}) [${source}] sha=${sha.slice(0, 12)}`);
    }
    process.exit(0);
  }

  // 1. Bit-exact verification after TQ35 edits
  const bitExact = {};
  for (const c of cases) {
    const beforePath = path.resolve(ARTIFACT_DIR, `before-${c.tag}-f600.png`);
    const afterPath = path.resolve(ARTIFACT_DIR, `after-${c.tag}-f600.png`);
    if (!fs.existsSync(beforePath)) {
      throw new Error(`Thiếu baseline ${beforePath}. Hãy chạy --baseline trước khi sửa.`);
    }
    const { record, source } = loadCupRecordFallbackHead(cupsById, c.id);
    const shaBefore = sha256File(beforePath);
    const shaAfter = await renderCupStillF600({
      serveUrl,
      cupRecord: record,
      forcedTexture: c.texture,
      outPngPath: afterPath,
      resolvePaperBgConfig,
      prepareCupPropsForRender,
      resolveGrainBoost,
      resolveDwellOverrideEnv,
      VideoInputSchema,
      validateAndNormalizeVideoProps,
    });
    const { diffPx, totalPx } = diffPngPixels(beforePath, afterPath);
    bitExact[c.tag] = {
      cupId: c.id,
      source,
      texture: c.texture ?? 'default(p5)',
      shaBefore,
      shaAfter,
      shaMatch: shaBefore === shaAfter,
      diffPx,
      totalPx,
    };
    console.log(`[bit-exact] ${c.tag} (${c.id}, ${source}): diffPx=${diffPx}/${totalPx} shaMatch=${shaBefore === shaAfter}`);
    if (diffPx !== 0) {
      throw new Error(`Bit-exact FAILED cho ${c.tag}: diffPx=${diffPx}`);
    }
  }

  // 2. Verify legacy cups quote-001..007 keep p5
  const legacyCheck = [];
  for (let i = 1; i <= 7; i++) {
    const id = `quote-${String(i).padStart(3, '0')}`;
    const c = cupsById.get(id);
    const cfg = resolvePaperBgConfig(
      c?.props?.themeId ?? 'MINIMAL_LIGHT',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      id
    );
    legacyCheck.push({ id, paperMode: cfg.paperMode, paperTexture: cfg.paperTexture });
    if (cfg.paperTexture !== 'p5') {
      throw new Error(`Legacy cup ${id} đổi paperTexture thành ${cfg.paperTexture}`);
    }
  }
  console.log('[legacy] quote-001..007 đều giữ paperTexture=p5');

  // 2b. Sample 250 jobIds distribution check
  const sampleCounts = Object.fromEntries(PAPER_LIBRARY_IDS.map((id) => [id, 0]));
  for (let i = 1; i <= 250; i++) {
    const sid = `quote-${String(i).padStart(3, '0')}`;
    const r = resolveTsLibrarySheet('ts', sid);
    if (!r || !(r.sheetId in sampleCounts)) {
      throw new Error(`Unexpected sheet for ${sid}: ${JSON.stringify(r)}`);
    }
    sampleCounts[r.sheetId] += 1;
  }
  console.log('[distribution-250]', JSON.stringify(sampleCounts));

  // 3. Old -> New sheet mapping table for all MINIMAL_LIGHT cups in data/cups/*.json
  const sortedCups = [...cups].sort((a, b) => a.id.localeCompare(b.id));
  const cupRows = [];
  for (const cup of sortedCups) {
    const themeId = cup.props?.themeId ?? 'MINIMAL_LIGHT';
    if (themeId !== 'MINIMAL_LIGHT') continue;
    const isLegacy = isLegacyPublishedCupId(cup.id);
    const seed = hashPaperSeed(cup.id);
    const flipX = (seed & 1) === 1;
    const oldSheet = isLegacy ? 'p5' : OLD_SEVEN_IDS[(seed >>> 9) % OLD_SEVEN_IDS.length];
    const resolvedNew = isLegacy ? null : resolveTsLibrarySheet('ts', cup.id);
    const newSheet = isLegacy ? 'p5' : (resolvedNew?.sheetId ?? '?');
    const wasRemoved = oldSheet === 'h5' || oldSheet === 'g1';
    const changed = oldSheet !== newSheet;
    cupRows.push({
      id: cup.id,
      title: cup.props?.title || '',
      isLegacy,
      oldSheet,
      oldLabel: isLegacy ? 'p5 (cũ)' : OLD_LABELS[oldSheet],
      newSheet,
      newLabel: isLegacy ? 'p5 (cũ)' : (PAPER_LIBRARY_META[newSheet]?.label ?? newSheet),
      flipX,
      wasRemoved,
      changed,
    });
  }

  // Also inspect quote-032 from HEAD if not on disk (note only)
  let head32Note = null;
  if (!cupsById.has('quote-032')) {
    const seed32 = hashPaperSeed('quote-032');
    const old32 = OLD_SEVEN_IDS[(seed32 >>> 9) % OLD_SEVEN_IDS.length];
    const new32 = resolveTsLibrarySheet('ts', 'quote-032')?.sheetId ?? '?';
    head32Note = {
      id: 'quote-032',
      oldSheet: old32,
      newSheet: new32,
      flipX: (seed32 & 1) === 1,
      note: 'quote-032.json hiện đã xoá khỏi workspace (kiểm tra theo HEAD)',
    };
  }

  // 4. Studio UI screenshot ("Thử nền giấy" panel with ONLY 5 buttons)
  const { createStudioApiApp } = await import('../server/index.ts');
  const app = createStudioApiApp();
  app.use(express.static(DIST_DIR));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  let uiButtons = [];
  let badgeText = '';
  const screenshotPath = path.resolve(ARTIFACT_DIR, 'studio-thu-nen-5-tam.png');
  const browser = await openBrowser('chrome', { logLevel: 'warn' });
  const waitSelector = async (page, selector, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = await page.evaluate((sel) => Boolean(document.querySelector(sel)), selector);
      if (found) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Timeout waiting for selector: ${selector}`);
  };
  try {
    const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
    await page.setViewport({ width: 1440, height: 1020, deviceScaleFactor: 1 });
    await page.goto({ url: `http://127.0.0.1:${port}/`, timeout: 30000 });
    await waitSelector(page, '[data-testid="paper-test-toggle"]', 15000);
    // Expand "Thử nền giấy" panel
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="paper-test-toggle"]');
      if (btn && !document.querySelector('[data-testid="paper-test-library-forced"]')) {
        btn.click();
      }
    });
    await waitSelector(page, '[data-testid="paper-test-library-forced"]', 10000);
    await new Promise((r) => setTimeout(r, 400));

    const domInfo = await page.evaluate(() => {
      const btns = Array.from(
        document.querySelectorAll('[data-testid="paper-test-library-forced"] button')
      ).map((b) => ({
        testId: b.getAttribute('data-testid') || '',
        text: (b.textContent || '').trim(),
      }));
      const badge = document.querySelector('[data-testid="paper-test-default-ts-badge"]');
      const panel = document.querySelector('[data-testid="paper-test-panel"]');
      const rect = panel ? panel.getBoundingClientRect() : null;
      return {
        btns,
        badgeText: badge ? (badge.textContent || '').trim() : '',
        panelRect: rect
          ? {
              x: Math.max(0, Math.floor(rect.left - 16)),
              y: Math.max(0, Math.floor(rect.top - 16)),
              width: Math.ceil(rect.width + 32),
              height: Math.ceil(rect.height + 32),
            }
          : null,
      };
    });
    uiButtons = domInfo.btns;
    badgeText = domInfo.badgeText;
    console.log('[studio-ui] PaperTestPanel buttons:', JSON.stringify(uiButtons));
    if (uiButtons.length !== 5) {
      throw new Error(`Expected 5 sheet buttons in Studio UI, got ${uiButtons.length}`);
    }
    for (const b of uiButtons) {
      if (b.testId.includes('h5') || b.testId.includes('g1')) {
        throw new Error(`Studio UI still shows deprecated button: ${b.testId}`);
      }
    }
    const pngBuf = await captureCdpPng(
      page,
      domInfo.panelRect || { x: 0, y: 0, width: 1440, height: 1020 }
    );
    fs.writeFileSync(screenshotPath, pngBuf);
    await page.close();
  } finally {
    await browser.close({ silent: true });
    await new Promise((resolve) => server.close(resolve));
  }

  const summary = {
    remainingIds: [...PAPER_LIBRARY_IDS],
    sampleCounts,
    bitExact,
    legacyCheckCount: legacyCheck.length,
    minimalLightCount: cupRows.length,
    changedCount: cupRows.filter((r) => r.changed).length,
    previouslyH5OrG1: cupRows.filter((r) => r.wasRemoved).map((r) => ({ id: r.id, old: r.oldSheet, new: r.newSheet })),
    cupRows,
    head32Note,
    uiButtons,
    badgeText,
    screenshotPath: path.relative(ROOT, screenshotPath),
  };
  fs.writeFileSync(path.resolve(ARTIFACT_DIR, 'tq35-summary.json'), JSON.stringify(summary, null, 2));
  console.log('\n--- SUMMARY ---');
  console.log(`MINIMAL_LIGHT cups on disk: ${summary.minimalLightCount}, changed: ${summary.changedCount}`);
  console.log('Previously h5/g1:', JSON.stringify(summary.previouslyH5OrG1));
  if (head32Note) console.log('HEAD quote-032 note:', JSON.stringify(head32Note));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
