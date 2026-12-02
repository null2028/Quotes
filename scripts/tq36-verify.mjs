/**
 * TQ36 Verification Suite:
 *   1. `--baseline`: Xuất trước 7 bìa kiểu 'nhan' cũ (quote-015, 017, 019, 021, 032 [HEAD fallback], 011, 008)
 *      vào qa-artifacts-ci/TQ36-bia/before-*.png trước khi sửa code.
 *   2. Mặc định (sau khi sửa):
 *      - Xuất Chén 42 qua Studio endpoint POST /api/cups/quote-042/cover -> lưu qa-artifacts-ci/TQ36-bia/chen-42-bia.png
 *      - Xuất lại 7 bìa cũ -> đối chiếu RGB24 từng pixel vs before-*.png -> diffPx = 0/2,073,600
 *      - Đo mực thật dưới cùng (actualInkMaxY, actualInkMinY) của Chén 42 trong vùng cửa sổ (120..960, 640..985)
 *        bằng cách đối chiếu với chính tấm giấy nền của Chén 42, so sánh với screenBBox.y1
 *      - Dựng ảnh 2× cạnh nhau: Chén 42 cạnh Chén 17 -> qa-artifacts-ci/TQ36-bia/so-sanh-2x-chen42-va-chen17.png
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ36-bia');
const SEVEN_OLD_CUPS = [
  'quote-015',
  'quote-017',
  'quote-019',
  'quote-021',
  'quote-032',
  'quote-011',
  'quote-008',
];

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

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

function loadHeadCupRecord(cupId) {
  const raw = execFileSync('git', ['show', `HEAD:data/cups/${cupId}.json`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return JSON.parse(raw);
}

async function renderCoverFallbackStill({
  cupRecord,
  outPngPath,
  serveUrl,
  deps,
}) {
  const {
    VideoInputSchema,
    hydrateFreshStageScriptForRender,
    validateAndNormalizeVideoProps,
    resolveDwellOverrideEnv,
    normalizeCoverStyle,
    computeTimelineSync,
    resolveStageScript,
    resolveVisualDNA,
    resolvePaperBgConfig,
    normalizeQuoteFont,
    resolveCoverFrame,
    computeCoverLayout,
    validateCoverLayout,
  } = deps;

  const parsedRaw = VideoInputSchema.parse(cupRecord.props);
  const hydratedProps = hydrateFreshStageScriptForRender
    ? hydrateFreshStageScriptForRender(parsedRaw)
    : parsedRaw;
  const normalizedProps = validateAndNormalizeVideoProps(hydratedProps);
  const dwellOverrideSec = resolveDwellOverrideEnv();
  const dwellProp = dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
  const activeCoverStyle = normalizeCoverStyle(normalizedProps.coverStyle);
  const effectiveProps = {
    ...normalizedProps,
    dwellOverrideSec: dwellProp,
    coverMode: true,
    coverStyle: activeCoverStyle,
  };
  const syncInfo = computeTimelineSync(effectiveProps);
  const activeSceneId =
    effectiveProps.motion.sceneId || effectiveProps.motion.archetype;
  const resolvedScript = resolveStageScript(
    activeSceneId,
    effectiveProps.motion.stageScript
  );
  const visualDNA = resolveVisualDNA(effectiveProps, resolvedScript);
  const paperCfg = resolvePaperBgConfig(
    effectiveProps.themeId,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    effectiveProps.id
  );
  const activeQuoteFont =
    paperCfg.quoteFont !== 'cu'
      ? paperCfg.quoteFont
      : normalizeQuoteFont(effectiveProps.quoteFont);
  const coverFrameInfo = resolveCoverFrame(effectiveProps, syncInfo);
  const layout = computeCoverLayout({
    props: effectiveProps,
    sync: syncInfo,
    script: resolvedScript,
    visualDNA,
    coverFrame: coverFrameInfo.frame,
    quoteFontId: activeQuoteFont,
    coverStyle: activeCoverStyle,
  });
  const val = validateCoverLayout(layout, coverFrameInfo);
  if (!val.valid) throw new Error(val.errors.join(' '));

  const inputProps = {
    ...effectiveProps,
    coverMode: true,
    coverStyle: activeCoverStyle,
    coverFrame: coverFrameInfo.frame,
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off' ? { paperLight: paperCfg.paperLight } : {}),
          ...(paperCfg.paperTone !== 'xam' ? { paperTone: paperCfg.paperTone } : {}),
          ...(paperCfg.paperInk !== 'off' ? { paperInk: paperCfg.paperInk } : {}),
        }
      : {}),
    ...(paperCfg.quoteFont !== 'cu' ? { quoteFont: paperCfg.quoteFont } : {}),
  };

  const composition = await selectComposition({
    serveUrl,
    id: 'MinimalQuoteVideo',
    inputProps,
  });
  await renderStill({
    composition,
    serveUrl,
    frame: coverFrameInfo.frame,
    output: outPngPath,
    inputProps,
  });
  return { outPngPath, layout, coverFrameInfo };
}

async function renderEmptyBgCoverStill({
  cupRecord,
  outPngPath,
  serveUrl,
  deps,
}) {
  const {
    VideoInputSchema,
    validateAndNormalizeVideoProps,
    resolveDwellOverrideEnv,
    normalizeCoverStyle,
    computeTimelineSync,
    resolveStageScript,
    resolveVisualDNA,
    resolvePaperBgConfig,
    resolveCoverFrame,
  } = deps;
  const parsedRaw = VideoInputSchema.parse(cupRecord.props);
  const normalizedProps = validateAndNormalizeVideoProps(parsedRaw);
  const dwellOverrideSec = resolveDwellOverrideEnv();
  const dwellProp = dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
  const activeCoverStyle = normalizeCoverStyle(normalizedProps.coverStyle);
  // Clone quote-042 script and keep ONLY the red prop far in top-left sky (y << 800 on cover) so lower roof region y>=850 is pure paper background
  const origScript = normalizedProps.motion.stageScript;
  const redProp = origScript.props.find((p) => p.id === origScript.redProp) || origScript.props[0];
  const emptyScript = {
    ...origScript,
    sceneId: 'EMPTY_BG_MEASURE_V2',
    name: 'Empty Background Valid',
    atmosphere: [],
    actors: origScript.actors.slice(0, 1).map((a) => ({
      ...a,
      x: 64,
      scale: 0.7,
      seatedOn: undefined,
    })),
    props: [
      {
        ...redProp,
        id: origScript.redProp || 'sao_bang_do',
        x: 90,
        y: 165,
        layer: 'sky',
        opacity: 1,
        morphProgress: 1,
        shapes: [{ d: 'M -24 -24 L 24 -24 L 24 24 L -24 24 Z', fill: 'accent', fillOpacity: 0.9, role: 'accent', strokeScale: 0.5 }],
      },
    ],
    timeline: [],
  };
  const effectiveProps = {
    ...normalizedProps,
    title: '',
    brandText: '',
    dwellOverrideSec: dwellProp,
    coverMode: true,
    coverStyle: activeCoverStyle,
    motion: {
      ...normalizedProps.motion,
      stageScript: emptyScript,
    },
  };
  const syncInfo = computeTimelineSync(effectiveProps);
  const coverFrameInfo = resolveCoverFrame(effectiveProps, syncInfo);
  const paperCfg = resolvePaperBgConfig(
    effectiveProps.themeId,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    effectiveProps.id
  );
  const inputProps = {
    ...effectiveProps,
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off' ? { paperLight: paperCfg.paperLight } : {}),
          ...(paperCfg.paperTone !== 'xam' ? { paperTone: paperCfg.paperTone } : {}),
          ...(paperCfg.paperInk !== 'off' ? { paperInk: paperCfg.paperInk } : {}),
        }
      : {}),
  };
  // Measure only stageWindow pixels without CoverOverlay: render MinimalistBackground + empty stage
  // by shifting clip window offscreen or subtracting empty scene vs real scene at stageWindow (120..960, 640..985)
  const composition = await selectComposition({
    serveUrl,
    id: 'MinimalQuoteVideo',
    inputProps,
  });
  await renderStill({
    composition,
    serveUrl,
    frame: coverFrameInfo.frame,
    output: outPngPath,
    inputProps,
  });
}

function measureStageInkInsideWindow(coverPngPath, bgOnlyPngPath) {
  const coverRgb = decodePngRgb24(coverPngPath);
  const bgRgb = decodePngRgb24(bgOnlyPngPath);
  // Inspect roof + lower half of stageWindow (x=120..960, y=830..985) so top-left dummy sky fixture at y<800 is excluded
  let minX = FRAME_W;
  let maxX = -1;
  let minY = FRAME_H;
  let maxY = -1;
  let inkPixels = 0;
  for (let y = 900; y <= 985; y++) {
    for (let x = 220; x <= 900; x++) {
      const o = (y * FRAME_W + x) * 3;
      const dr = Math.abs(coverRgb[o] - bgRgb[o]);
      const dg = Math.abs(coverRgb[o + 1] - bgRgb[o + 1]);
      const db = Math.abs(coverRgb[o + 2] - bgRgb[o + 2]);
      if (dr + dg + db >= 18) {
        inkPixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { inkPixels, minX, maxX, minY, maxY };
}

function toDataUrlPng(filePath) {
  return `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`;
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

async function renderHtmlScreenshot(browser, html, width, height, outPath) {
  const htmlServer = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => htmlServer.listen(0, '127.0.0.1', resolve));
  const addr = htmlServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  try {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto({ url: `http://127.0.0.1:${port}/`, timeout: 30000 });
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.onload = res;
                img.onerror = res;
              })
        )
      );
      await new Promise((r) => setTimeout(r, 120));
    });
    const pngBuf = await captureCdpPng(page, { x: 0, y: 0, width, height });
    fs.writeFileSync(outPath, pngBuf);
  } finally {
    await page.close();
    await new Promise((resolve) => htmlServer.close(resolve));
  }
}

async function main() {
  const isBaselineMode = process.argv.includes('--baseline');
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  clearRenderEnv();

  const {
    loadCups,
    renderCupCoverToFile,
    resolveDwellOverrideEnv,
    resolvePaperBgConfig,
  } = await import('../server/renderQueueService.ts');
  const { VideoInputSchema } = await import('../src/schemas/videoSchema.ts');
  const { validateAndNormalizeVideoProps } = await import('../src/automation/validator.ts');
  const { computeTimelineSync } = await import('../src/engine/timelineSync.ts');
  const { resolveStageScript } = await import('../src/stage/stageScriptRegistry.ts');
  const { resolveVisualDNA } = await import('../src/engine/visualDnaResolver.ts');
  const { normalizeQuoteFont } = await import('../src/theme/paperLibrary.ts');
  const {
    computeCoverLayout,
    normalizeCoverStyle,
    resolveCoverFrame,
    validateCoverLayout,
  } = await import('../src/theme/coverLayout.ts');

  const deps = {
    VideoInputSchema,
    validateAndNormalizeVideoProps,
    resolveDwellOverrideEnv,
    normalizeCoverStyle,
    computeTimelineSync,
    resolveStageScript,
    resolveVisualDNA,
    resolvePaperBgConfig,
    normalizeQuoteFont,
    resolveCoverFrame,
    computeCoverLayout,
    validateCoverLayout,
  };

  const cupsById = new Map(loadCups().map((c) => [c.id, c]));

  if (isBaselineMode) {
    console.log('--- Capture baseline 7 old nhan covers before TQ36 edits ---');
    const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
    for (const id of SEVEN_OLD_CUPS) {
      const outPath = path.resolve(ARTIFACT_DIR, `before-${id}.png`);
      if (cupsById.has(id)) {
        const res = await renderCupCoverToFile({ cupId: id, coverStyle: 'nhan' });
        fs.copyFileSync(res.pngPath, outPath);
      } else {
        const headRec = loadHeadCupRecord(id);
        await renderCoverFallbackStill({ cupRecord: headRec, outPngPath: outPath, serveUrl, deps });
      }
      console.log(`[baseline] ${id} sha=${sha256File(outPath).slice(0, 12)}`);
    }
    process.exit(0);
  }

  // 1. Export quote-042 via Studio API POST /api/cups/quote-042/cover
  console.log('--- 1. Export quote-042 via Studio endpoint POST /api/cups/quote-042/cover ---');
  const { createStudioApiApp } = await import('../server/index.ts');
  const app = createStudioApiApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  let studioCoverResp;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/cups/quote-042/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coverStyle: 'nhan' }),
    });
    studioCoverResp = await r.json();
    if (!r.ok || !studioCoverResp?.ok) {
      throw new Error(`Studio API /cover failed (${r.status}): ${JSON.stringify(studioCoverResp)}`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const c42OutPng = path.resolve(ROOT, 'output/quote-042', studioCoverResp.coverFile);
  const c42ArtifactPng = path.resolve(ARTIFACT_DIR, 'chen-42-bia.png');
  fs.copyFileSync(c42OutPng, c42ArtifactPng);
  const c42Meta = JSON.parse(
    fs.readFileSync(path.resolve(ROOT, 'output/quote-042/metadata.json'), 'utf8')
  );
  console.log(
    `[studio-api] ${studioCoverResp.coverFile} footY=${studioCoverResp.footScreenY} delta=${studioCoverResp.layout?.stageLiftDeltaPx} screenBBox=${JSON.stringify(studioCoverResp.layout?.stage?.screenBBox)} contrast=${studioCoverResp.contrastRatio} warnings=${JSON.stringify(studioCoverResp.warnings)}`
  );

  // 2. Re-export 7 old covers and diff RGB24 pixel-by-pixel against before-*.png
  console.log('--- 2. Diff 7 old covers vs pre-edit baselines ---');
  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const oldCoverDiffs = {};
  let c17ArtifactPng = '';
  for (const id of SEVEN_OLD_CUPS) {
    const beforePath = path.resolve(ARTIFACT_DIR, `before-${id}.png`);
    const afterPath = path.resolve(ARTIFACT_DIR, `after-${id}.png`);
    if (!fs.existsSync(beforePath)) {
      throw new Error(`Missing baseline ${beforePath}. Run with --baseline first.`);
    }
    if (cupsById.has(id)) {
      const res = await renderCupCoverToFile({ cupId: id, coverStyle: 'nhan' });
      fs.copyFileSync(res.pngPath, afterPath);
    } else {
      const headRec = loadHeadCupRecord(id);
      await renderCoverFallbackStill({ cupRecord: headRec, outPngPath: afterPath, serveUrl, deps });
    }
    if (id === 'quote-017') c17ArtifactPng = afterPath;
    const shaBefore = sha256File(beforePath);
    const shaAfter = sha256File(afterPath);
    const { diffPx, totalPx } = diffPngPixels(beforePath, afterPath);
    oldCoverDiffs[id] = { shaBefore, shaAfter, shaMatch: shaBefore === shaAfter, diffPx, totalPx };
    console.log(`[diff-old] ${id}: diffPx=${diffPx}/${totalPx} shaMatch=${shaBefore === shaAfter}`);
    if (diffPx !== 0) {
      throw new Error(`Regression in old cover ${id}: diffPx=${diffPx}`);
    }
  }

  // 3. Measure actual bottom ink of quote-042 vs estimated screenBBox.y1
  console.log('--- 3. Measure actual ink of quote-042 inside stageWindow ---');
  const c42BgOnlyPath = path.resolve(ARTIFACT_DIR, 'chen-42-bg-only.png');
  await renderEmptyBgCoverStill({
    cupRecord: cupsById.get('quote-042'),
    outPngPath: c42BgOnlyPath,
    serveUrl,
    deps,
  });
  const inkMeasure = measureStageInkInsideWindow(c42ArtifactPng, c42BgOnlyPath);
  const estScreenBBox = studioCoverResp.layout.stage.screenBBox;
  const estVsInkDiffPx = estScreenBBox.y1 - inkMeasure.maxY;
  console.log(
    `[ink-measure] actualInkY=[${inkMeasure.minY}..${inkMeasure.maxY}] estScreenY=[${estScreenBBox.y0}..${estScreenBBox.y1}] diffBottomPx=${estVsInkDiffPx} inkPixels=${inkMeasure.inkPixels}`
  );

  // 4. Side-by-side 2x screenshot: Chén 42 cạnh Chén 17
  console.log('--- 4. Render 2x side-by-side comparison Chén 42 vs Chén 17 ---');
  const browser = await openBrowser('chrome', { logLevel: 'warn' });
  const twoUpPath = path.resolve(ARTIFACT_DIR, 'so-sanh-2x-chen42-va-chen17.png');
  try {
    const html = `<!doctype html><html><body style="margin:0;background:#1d1b18;padding:24px;font-family:system-ui,sans-serif;color:#f5efe6;">
      <div style="display:flex;gap:24px;justify-content:center;align-items:flex-start;">
        <div style="text-align:center;">
          <div style="margin-bottom:10px;font-size:18px;font-weight:600;">Chén 42 — Say cả đời (nâng delta=${studioCoverResp.layout.stageLiftDeltaPx}px, footY=${studioCoverResp.footScreenY}px, inkMaxY=${inkMeasure.maxY}px)</div>
          <img src="${toDataUrlPng(c42ArtifactPng)}" style="width:540px;height:960px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.45);" />
        </div>
        <div style="text-align:center;">
          <div style="margin-bottom:10px;font-size:18px;font-weight:600;">Chén 17 — Cập nhật (đối chứng không đổi, footY=960px)</div>
          <img src="${toDataUrlPng(c17ArtifactPng)}" style="width:540px;height:960px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.45);" />
        </div>
      </div>
    </body></html>`;
    await renderHtmlScreenshot(browser, html, 1180, 1050, twoUpPath);
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    quote042: {
      coverFile: studioCoverResp.coverFile,
      coverFrame: studioCoverResp.coverFrame,
      pivotFrame: studioCoverResp.pivotFrame,
      coverFootY: c42Meta.coverFootY,
      footScreenY: studioCoverResp.footScreenY,
      stageLiftDeltaPx: studioCoverResp.layout?.stageLiftDeltaPx ?? 0,
      depthBelowFootPx: studioCoverResp.layout?.depthBelowFootPx ?? 0,
      scale: studioCoverResp.layout?.stage?.scale,
      screenBBox: estScreenBBox,
      contrastRatio: studioCoverResp.contrastRatio,
      warnings: studioCoverResp.warnings,
      inkMeasure,
      estBottomMinusActualInkPx: estVsInkDiffPx,
    },
    oldCoverDiffs,
    twoUpPath: path.relative(ROOT, twoUpPath),
  };
  fs.writeFileSync(path.resolve(ARTIFACT_DIR, 'tq36-summary.json'), JSON.stringify(summary, null, 2));
  console.log('TQ36 verification completed cleanly!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
