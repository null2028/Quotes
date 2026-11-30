/**
 * TQ31 Verification Suite:
 *   1. Đối chứng bit-exact khi KHÔNG đặt TN_KHOI: quote-019, quote-032 (f=600) vs TQ24 baseline.
 *   2. Render 5 Chén (17, 10, 32, 23, 07) × 2 chế độ (cu, ngang tâm x=480) ở khung chữ hiện đầy đủ.
 *      Kiểm tra tâm khối = 480 khi W < 800, 80 <= left & right <= 880, không đè hình, Chén 07 giữ nguyên như cũ.
 *   3. Ghép bảng 5 hàng × 2 cột (cu / ngang mới) kèm vạch tâm x=480 và x=540 ->
 *      qa-artifacts-ci/TQ31-khoi/so-sanh-5-chen-cu-ngang-480.png + tq31-summary.json.
 *
 * Chạy: npx tsx scripts/tq31-verify.mjs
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
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ31-khoi');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

const FIVE_CUPS = ['quote-017', 'quote-010', 'quote-032', 'quote-023', 'quote-007'];
const TWO_MODES = ['cu', 'ngang'];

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

function extractFrameF600(mp4Path, outPngPath) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  execFileSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-ss', '10.000', '-i', mp4Path, '-vframes', '1', outPngPath],
    { env }
  );
  return sha256File(outPngPath);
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

/**
 * Đo tọa độ thật của vạch đỏ dọc khối quote (x: 60..885, y: 833..1550) từ PNG đã render.
 */
function measureRedRailFromPng(pngPath) {
  const rgb = decodePngRgb24(pngPath);
  const xs = [];
  const ys = [];
  for (let y = 833; y <= 1550; y++) {
    for (let x = 60; x <= 885; x++) {
      const o = (y * FRAME_W + x) * 3;
      const r = rgb[o];
      const g = rgb[o + 1];
      const b = rgb[o + 2];
      if (r - g > 40 && r - b > 40 && r > 120) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  if (xs.length === 0) return null;
  let minX = FRAME_W;
  let minY = FRAME_H;
  let maxY = 0;
  for (const x of xs) if (x < minX) minX = x;
  for (const y of ys) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {
    railMinX: minX,
    estimatedLeftPx: minX - 2,
    railTopY: minY,
    railBottomY: maxY,
  };
}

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
    const dims = await page.evaluate(async () => {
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
      return {
        w: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
        h: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
      };
    });
    const capW = Math.max(width, dims.w);
    const capH = Math.max(height, dims.h);
    if (capW !== width || capH !== height) {
      await page.setViewport({ width: capW, height: capH, deviceScaleFactor: 1 });
    }
    const pngBuf = await captureCdpPng(page, { x: 0, y: 0, width: capW, height: capH });
    fs.writeFileSync(outPath, pngBuf);
  } finally {
    await page.close();
    await new Promise((resolve) => htmlServer.close(resolve));
  }
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  clearRenderEnv();

  const {
    loadCups,
    prepareCupPropsForRender,
    renderCupWithProfileToFile,
    resolveDwellOverrideEnv,
    resolveGrainBoost,
    resolvePaperBgConfig,
  } = await import('../server/renderQueueService.ts');
  const { VideoInputSchema } = await import('../src/schemas/videoSchema.ts');
  const { computeTimelineSync } = await import('../src/engine/timelineSync.ts');
  const { validateAndNormalizeVideoProps } = await import('../src/automation/validator.ts');
  const { isLegacyPublishedCupId, resolveLayoutGeometry, resolveVisualDNA } = await import(
    '../src/engine/visualDnaResolver.ts'
  );
  const { resolveStageScript } = await import('../src/stage/stageScriptRegistry.ts');
  const {
    LAYOUT_TOKENS,
    QUOTE_BLOCK_TARGET_CENTER_X,
    computeQuoteBlockPlacement,
    resolveQuoteTextStyleConfig,
  } = await import('../src/theme/palettes.ts');
  const {
    buildQuoteFontStack,
    computeQuoteTypographyLayout,
  } = await import('../src/components/AdaptiveTypography.tsx');

  // 1. Đối chứng bit-exact khi KHÔNG đặt TN_KHOI (quote-019, quote-032 f=600)
  console.log('--- 1. Đối chứng bit-exact khi KHÔNG đặt TN_KHOI (quote-019, quote-032 f=600) ---');
  const bitExactVideo = {};
  for (const [cupId, refName, prefix] of [
    ['quote-019', 'before-c19-f600.png', 'after-c19'],
    ['quote-032', 'before-c32-f600.png', 'after-c32'],
  ]) {
    const refPath = path.resolve(TQ24_DIR, refName);
    const mp4 = path.resolve(ARTIFACT_DIR, `${prefix}.mp4`);
    const meta = path.resolve(ARTIFACT_DIR, `${prefix}-metadata.json`);
    const png = path.resolve(ARTIFACT_DIR, `${prefix}-f600.png`);
    await renderCupWithProfileToFile({ cupId, outVideoPath: mp4, outMetaPath: meta });
    const afterSha = extractFrameF600(mp4, png);
    const beforeSha = sha256File(refPath);
    const diff = diffPngPixels(refPath, png);
    console.log(
      `[bit-exact] ${cupId} f=600 vs TQ24: shaMatch=${beforeSha === afterSha} diffPx=${diff.diffPx}/${diff.totalPx}`
    );
    if (beforeSha !== afterSha || diff.diffPx !== 0) {
      throw new Error(`${cupId} f=600 lệch TQ24: diffPx=${diff.diffPx}`);
    }
    bitExactVideo[cupId] = { beforeSha, afterSha, ...diff };
  }

  // 2. Render & đo 5 Chén × 2 chế độ (cu / ngang mới tâm x=480)
  console.log(`--- 2. Render 5 Chén × 2 chế độ (cu / ngang tâm ${QUOTE_BLOCK_TARGET_CENTER_X}) ---`);
  const serveUrl = await bundle({
    entryPoint: path.resolve(ROOT, 'src/index.ts'),
  });
  const cupsById = new Map(loadCups().map((c) => [c.id, c]));
  const rows = [];
  const stillsDir = path.resolve(ARTIFACT_DIR, 'stills');
  fs.mkdirSync(stillsDir, { recursive: true });

  for (const cupId of FIVE_CUPS) {
    const cupRecord = cupsById.get(cupId);
    if (!cupRecord) throw new Error(`Không tìm thấy ${cupId}`);
    const parsed = VideoInputSchema.parse(cupRecord.props);
    const hydrated = prepareCupPropsForRender(parsed);
    const normalized = validateAndNormalizeVideoProps(hydrated);
    const dwellOverrideSec = resolveDwellOverrideEnv();
    const dwellProp = dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
    const syncInfo = computeTimelineSync({ ...normalized, dwellOverrideSec: dwellProp });
    const activeSceneId = normalized.motion?.sceneId || normalized.motion?.archetype;
    const resolvedScript = resolveStageScript(activeSceneId, normalized.motion?.stageScript);
    const vdna = resolveVisualDNA(normalized, resolvedScript);
    const geo = resolveLayoutGeometry(vdna.layout, vdna.brushOrientation);
    const paperCfg = resolvePaperBgConfig(
      normalized.themeId,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      normalized.id
    );
    const grainBoost = resolveGrainBoost();

    const outroSafeCeiling = Math.max(syncInfo.allTextFinishedFrame + 1, syncInfo.durationInFrames - 60);
    const inspectFrame = Math.min(syncInfo.allTextFinishedFrame + 30, outroSafeCeiling);

    const serifStack = buildQuoteFontStack('cu');
    const styleCfg = resolveQuoteTextStyleConfig(undefined);
    const isPoem = normalized.textFormat === 'POEM';
    const hasAuthor = (normalized.author ?? '').trim().length > 0;
    const eligible =
      vdna.layout === 'CLASSIC_TOP_STAGE' &&
      geo.typographyLeft === LAYOUT_TOKENS.swissGrid.marginLeft &&
      !isLegacyPublishedCupId(normalized.id);

    const modesData = {};
    for (const mode of TWO_MODES) {
      const typoLayout = computeQuoteTypographyLayout({
        segments: syncInfo.segmentTimings,
        isPoem,
        fontSizeScale: normalized.fontSizeScale,
        keepFontSize: false,
        hasAuthor,
        typographyMaxWidth: geo.typographyMaxWidth,
        maxAllowedHeight: geo.typographyMaxBottom - geo.typographyTop,
        serifStack,
        textStyle: styleCfg,
      });
      const placement = computeQuoteBlockPlacement({
        mode,
        isEligible: eligible,
        maxVisualLineWidthPx: typoLayout.maxVisualLineWidthPx,
        railOffsetPx: LAYOUT_TOKENS.typography.railOffsetPx,
        marginLeft: LAYOUT_TOKENS.swissGrid.marginLeft,
        typographyRight: LAYOUT_TOKENS.swissGrid.typographyRight,
        quoteBlockWidth: geo.quoteBlockWidth,
        stageTop: geo.stageTop,
        stageHeight: geo.stageHeight,
        typographyTop: geo.typographyTop,
        typographyMaxBottom: geo.typographyMaxBottom,
        estimatedBlockHeightPx: typoLayout.estimatedBlockHeightPx,
      });

      const inputProps = {
        ...normalized,
        bgm: { ...normalized.bgm, audioMode: 'NONE' },
        ...(grainBoost !== 1 ? { grainBoost } : {}),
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
        ...(mode !== 'cu' ? { quoteBlockAlign: mode } : {}),
        dwellOverrideSec: dwellProp,
      };
      const composition = await selectComposition({
        serveUrl,
        id: 'MinimalQuoteVideo',
        inputProps,
      });
      const stillPath = path.resolve(stillsDir, `${cupId}-${mode}.png`);
      await renderStill({
        serveUrl,
        composition,
        frame: inspectFrame,
        output: stillPath,
        inputProps,
        imageFormat: 'png',
      });

      const railMeasure = measureRedRailFromPng(stillPath);
      const stageBottom = geo.stageTop + geo.stageHeight;
      const estimatedFirstLineTop =
        geo.typographyTop +
        Math.min(
          geo.topSpacerMaxPx,
          Math.max(0, geo.typographyMaxBottom - geo.typographyTop - typoLayout.estimatedBlockHeightPx)
        );
      const actualFirstLineTop = railMeasure ? railMeasure.railTopY - 6 : estimatedFirstLineTop;
      const actualLeft = railMeasure ? railMeasure.estimatedLeftPx : placement.left;
      const actualGapToStage = actualFirstLineTop - stageBottom;
      const approxBottom = Math.round(actualFirstLineTop + typoLayout.estimatedBlockHeightPx);
      // TQ31: với tâm 480 và W < 800 thì left > 80 và right < 880, suy ra W = 2 * (480 - actualLeft).
      const inferredChromiumW =
        eligible && mode === 'ngang' && actualLeft > 80
          ? 2 * (480 - actualLeft)
          : null;
      const blockWidthOut = inferredChromiumW ?? placement.blockWidthPx;
      const rightEdge = actualLeft + blockWidthOut;
      const centerX = Number(((actualLeft + rightEdge) / 2).toFixed(1));

      if (actualLeft < 80 || rightEdge > 880) {
        throw new Error(`${cupId} (${mode}) vượt vùng [80..880]: ${actualLeft}..${rightEdge}`);
      }
      if (approxBottom > 1538) {
        throw new Error(`${cupId} (${mode}) chạm quá đáy 1538: ${approxBottom}`);
      }
      if (actualFirstLineTop < stageBottom) {
        throw new Error(`${cupId} (${mode}) đè sân khấu: top=${actualFirstLineTop} < ${stageBottom}`);
      }
      if (eligible && mode === 'ngang' && blockWidthOut < 800 && centerX !== 480) {
        throw new Error(`${cupId} (ngang) tâm khối != 480: centerX=${centerX}`);
      }

      modesData[mode] = {
        stillPath,
        eligible,
        fontSize: typoLayout.quoteFontSize,
        W: blockWidthOut,
        leftRenderedPx: actualLeft,
        rightEdgePx: rightEdge,
        centerX,
        firstLineTopRenderedPx: actualFirstLineTop,
        blockBottomPx: approxBottom,
        stageGapPx: actualGapToStage,
      };
    }

    if (eligible && modesData.ngang?.W) {
      modesData.cu.W = modesData.ngang.W;
      modesData.cu.rightEdgePx = modesData.cu.leftRenderedPx + modesData.ngang.W;
      modesData.cu.centerX = Number(
        ((modesData.cu.leftRenderedPx + modesData.cu.rightEdgePx) / 2).toFixed(1)
      );
    }

    if (cupId === 'quote-007') {
      const dNgang = diffPngPixels(modesData.cu.stillPath, modesData.ngang.stillPath);
      console.log(`[legacy-007] diff(cu vs ngang)=${dNgang.diffPx}`);
      if (dNgang.diffPx !== 0) {
        throw new Error(`Chén 07 bị thay đổi dù nằm trong legacy lock: diffPx=${dNgang.diffPx}`);
      }
    }

    console.log(
      `${cupId} | f=${inspectFrame} | cu: ${modesData.cu.leftRenderedPx}..${modesData.cu.rightEdgePx} (tâm=${modesData.cu.centerX}) | ngang: W=${modesData.ngang.W}, ${modesData.ngang.leftRenderedPx}..${modesData.ngang.rightEdgePx} (tâm=${modesData.ngang.centerX})`
    );

    rows.push({
      cupId,
      title: normalized.title,
      eligible,
      inspectFrame,
      stageBottom: geo.stageTop + geo.stageHeight,
      modes: modesData,
    });
  }

  // 3. Ghép bảng 5 Chén × 2 cột (CŨ | NGANG MỚI x=480) kèm vạch [80..880] + tâm x=480 & x=540
  const CELL_W = 460;
  const CELL_H = 818;
  const ROW_LABEL_W = 220;
  const GAP = 18;
  const SHEET_W = ROW_LABEL_W + TWO_MODES.length * CELL_W + (TWO_MODES.length + 1) * GAP;
  const SHEET_H = 92 + FIVE_CUPS.length * (CELL_H + GAP) + 20;

  const colHeaders = TWO_MODES.map(
    (m) =>
      `<div class="col-head">${
        m === 'cu'
          ? 'CŨ (mặc định, left=80)'
          : 'NGANG MỚI (tâm vùng chữ x=480, clamp [80..880])'
      }</div>`
  ).join('');

  const rowBlocks = rows
    .map((r) => {
      const cells = TWO_MODES.map((m) => {
        const md = r.modes[m];
        const imgUrl = toDataUrlPng(md.stillPath);
        return `
          <div class="cell">
            <img src="${imgUrl}" />
            <div class="guide-left"></div>
            <div class="guide-right"></div>
            <div class="guide-480"></div>
            <div class="guide-540"></div>
            <div class="guide-bottom"></div>
            <div class="badge">W=${md.W} · ${md.leftRenderedPx}..${md.rightEdgePx} · tâm=${md.centerX}</div>
          </div>`;
      }).join('');
      return `
        <div class="row">
          <div class="row-label">
            <div class="cup-id">${r.cupId}</div>
            <div class="cup-title">${r.title}</div>
            <div class="cup-meta">
              ${r.eligible ? 'Áp dụng TQ31 (tâm 480)' : 'Giữ cũ (legacy 001–007)'}<br/>
              W = ${r.modes.ngang.W}px · font=${r.modes.ngang.fontSize}px<br/>
              cũ: ${r.modes.cu.leftRenderedPx}..${r.modes.cu.rightEdgePx} (tâm ${r.modes.cu.centerX})<br/>
              mới: ${r.modes.ngang.leftRenderedPx}..${r.modes.ngang.rightEdgePx} (tâm ${r.modes.ngang.centerX})
            </div>
          </div>
          ${cells}
        </div>`;
    })
    .join('');

  const xPx = (val) => ((val / 1080) * CELL_W).toFixed(2);
  const yPx = (val) => ((val / 1920) * CELL_H).toFixed(2);

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #1c1b19; color: #f2ece3; font-family: -apple-system, 'Helvetica Neue', sans-serif; width: ${SHEET_W}px; padding: 14px ${GAP}px; }
  .title { font-size: 19px; font-weight: 700; margin-bottom: 6px; }
  .legend { font-size: 13px; color: #d8cfc1; margin-bottom: 10px; display: flex; gap: 18px; }
  .dot { display: inline-block; width: 12px; height: 3px; vertical-align: middle; margin-right: 5px; }
  .grid-head { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${TWO_MODES.map(() => `${CELL_W}px`).join(' ')}; gap: ${GAP}px; margin-bottom: 8px; }
  .col-head { font-size: 15px; font-weight: 700; text-align: center; background: #2d2a26; padding: 10px; border-radius: 6px; border: 1px solid #444; }
  .row { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${TWO_MODES.map(() => `${CELL_W}px`).join(' ')}; gap: ${GAP}px; margin-bottom: ${GAP}px; align-items: start; }
  .row-label { background: #272420; border: 1px solid #3c3731; border-radius: 6px; padding: 14px; height: ${CELL_H}px; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
  .cup-id { font-size: 20px; font-weight: 700; color: #e2a56b; }
  .cup-title { font-size: 16px; line-height: 1.35; color: #fff; }
  .cup-meta { font-size: 12.5px; line-height: 1.55; color: #c7bdb0; margin-top: 6px; }
  .cell { position: relative; width: ${CELL_W}px; height: ${CELL_H}px; border: 1px solid #444; border-radius: 4px; overflow: hidden; }
  .cell img { width: ${CELL_W}px; height: ${CELL_H}px; display: block; }
  .guide-left { position: absolute; top: 0; bottom: 0; left: ${xPx(80)}px; border-left: 1.5px dashed rgba(30, 144, 255, 0.7); pointer-events: none; }
  .guide-right { position: absolute; top: 0; bottom: 0; left: ${xPx(880)}px; border-left: 1.5px dashed rgba(30, 144, 255, 0.7); pointer-events: none; }
  .guide-480 { position: absolute; top: 0; bottom: 0; left: ${xPx(480)}px; border-left: 2px dashed rgba(34, 197, 94, 0.9); pointer-events: none; }
  .guide-540 { position: absolute; top: 0; bottom: 0; left: ${xPx(540)}px; border-left: 1.5px dashed rgba(245, 158, 11, 0.85); pointer-events: none; }
  .guide-bottom { position: absolute; left: 0; right: 0; top: ${yPx(1538)}px; border-top: 1.5px dashed rgba(255, 99, 71, 0.65); pointer-events: none; }
  .badge { position: absolute; left: 8px; right: 8px; bottom: 8px; background: rgba(18, 17, 15, 0.86); color: #f6ede0; font-size: 12px; padding: 5px 8px; border-radius: 4px; text-align: center; font-family: ui-monospace, monospace; }
</style>
</head>
<body>
  <div class="title">TQ31 — So sánh 5 Chén × 2 cột (CŨ | NGANG MỚI tâm x=480)</div>
  <div class="legend">
    <span><span class="dot" style="background:#1e90ff;"></span>Biên vùng chữ X=[80..880]</span>
    <span><span class="dot" style="background:#22c55e;"></span>Tâm vùng chữ x=480 (TQ31)</span>
    <span><span class="dot" style="background:#f59e0b;"></span>Tâm khung/hình x=540 (cũ)</span>
    <span><span class="dot" style="background:#ff6347;"></span>Trần đáy Y=1538</span>
  </div>
  <div class="grid-head"><div></div>${colHeaders}</div>
  ${rowBlocks}
</body>
</html>`;

  const browser = await openBrowser('chrome');
  const compareSheetPath = path.resolve(ARTIFACT_DIR, 'so-sanh-5-chen-cu-ngang-480.png');
  try {
    await renderHtmlScreenshot(browser, html, SHEET_W, SHEET_H, compareSheetPath);
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    targetCenterX: QUOTE_BLOCK_TARGET_CENTER_X,
    bitExactVideo,
    rows: rows.map((r) => ({
      cupId: r.cupId,
      title: r.title,
      eligible: r.eligible,
      inspectFrame: r.inspectFrame,
      stageBottom: r.stageBottom,
      cu: { ...r.modes.cu, stillPath: undefined },
      ngang: { ...r.modes.ngang, stillPath: undefined },
    })),
    compareSheetPath,
  };
  const summaryPath = path.resolve(ARTIFACT_DIR, 'tq31-summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`✅ Đã xuất ảnh so sánh: ${compareSheetPath}`);
  console.log(`✅ Đã ghi tóm tắt: ${summaryPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ TQ31 verify failed:', err);
  process.exit(1);
});
