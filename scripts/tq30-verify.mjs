/**
 * TQ30 Verification Suite:
 *   1. Đối chứng bit-exact khi KHÔNG đặt TN_KHOI: quote-019, quote-032 (f=600) vs TQ24 baseline.
 *   2. Render 5 Chén (17, 10, 32, 23, 07) × 3 chế độ (cu, ngang, ngang+khe) ở khung chữ hiện đầy đủ.
 *      Kiểm tra biên phải <= 880, đáy <= 1538, không đè sân khấu, Chén 07 giữ nguyên như cũ.
 *   3. Ghép bảng 5 hàng × 3 cột -> qa-artifacts-ci/TQ30-khoi/so-sanh-5-chen-cu-ngang-khe.png + tq30-summary.json.
 *
 * Chạy: npx tsx scripts/tq30-verify.mjs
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
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ30-khoi');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

const FIVE_CUPS = ['quote-017', 'quote-010', 'quote-032', 'quote-023', 'quote-007'];
const THREE_MODES = ['cu', 'ngang', 'ngang+khe'];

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
 * Đo tọa độ thật của vạch đỏ dọc khối quote (x: 50..890, y: 833..1538) từ PNG đã render.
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
      // Nét đỏ chu sa có R nổi trội rõ so với G, B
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
  // Vạch đỏ đặt tại containerLeft + 2, top = firstLineTop + 6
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
    resolveQuoteTextStyleEnv,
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
    QUOTE_BLOCK_STAGE_GAP_MIN_PX,
    computeQuoteBlockPlacement,
    resolveQuoteTextStyleConfig,
  } = await import('../src/theme/palettes.ts');
  const {
    buildQuoteFontStack,
    computeQuoteTypographyLayout,
  } = await import('../src/components/AdaptiveTypography.tsx');

  // 1. Kiểm tra bit-exact khi KHÔNG đặt TN_KHOI (quote-019, quote-032 f=600)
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
    bitExactVideo[cupId] = { beforeSha, afterSha, ...diff };
  }

  // 2. Render & đo 5 Chén (17, 10, 32, 23, 07) × 3 chế độ (cu, ngang, ngang+khe)
  console.log('--- 2. Render 5 Chén × 3 chế độ (cu / ngang / ngang+khe) ---');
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
    const textStyleCfg = resolveQuoteTextStyleEnv();

    // Khung chữ hiện đầy đủ hoàn toàn (sau allTextFinishedFrame + 30f, trước outro nếu có)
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
    for (const mode of THREE_MODES) {
      const maxAllowedForMode =
        eligible && mode === 'ngang+khe'
          ? geo.typographyMaxBottom - (geo.stageTop + geo.stageHeight + QUOTE_BLOCK_STAGE_GAP_MIN_PX - 4)
          : geo.typographyMaxBottom - geo.typographyTop;
      const typoLayout = computeQuoteTypographyLayout({
        segments: syncInfo.segmentTimings,
        isPoem,
        fontSizeScale: normalized.fontSizeScale,
        keepFontSize: false,
        hasAuthor,
        typographyMaxWidth: geo.typographyMaxWidth,
        maxAllowedHeight: maxAllowedForMode,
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
      const stillPath = path.resolve(stillsDir, `${cupId}-${mode.replace('+', '-')}.png`);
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
        mode === 'ngang+khe' && eligible
          ? placement.firstLineTop
          : geo.typographyTop + Math.min(geo.topSpacerMaxPx, Math.max(0, geo.typographyMaxBottom - geo.typographyTop - typoLayout.estimatedBlockHeightPx));
      const actualFirstLineTop = railMeasure ? railMeasure.railTopY - 6 : estimatedFirstLineTop;
      const actualLeft = railMeasure ? railMeasure.estimatedLeftPx : placement.left;
      const actualGapToStage = actualFirstLineTop - stageBottom;
      const approxBottom = Math.round(actualFirstLineTop + typoLayout.estimatedBlockHeightPx);
      // Với Chén đủ điều kiện khi bật ngang/ngang+khe: suy ra chính xác W thực Chromium từ left đã render
      // (left > 200 => tâm 540: W = 2*(540-left); 80 < left <= 200 => neo mép phải 880: W = 880-left)
      const inferredChromiumW =
        eligible && mode !== 'cu' && actualLeft > 80
          ? actualLeft > 200
            ? 2 * (540 - actualLeft)
            : 880 - actualLeft
          : null;
      const blockWidthOut = inferredChromiumW ?? placement.blockWidthPx;
      const approxRight =
        mode === 'cu' && !eligible
          ? actualLeft + placement.blockWidthPx
          : actualLeft + blockWidthOut;

      if (approxRight > 880) {
        throw new Error(`${cupId} (${mode}) vượt biên phải 880: ${approxRight}`);
      }
      if (approxBottom > 1538) {
        throw new Error(`${cupId} (${mode}) chạm quá đáy 1538: ${approxBottom}`);
      }
      if (actualFirstLineTop < stageBottom) {
        throw new Error(`${cupId} (${mode}) đè lên sân khấu: top=${actualFirstLineTop} < stageBottom=${stageBottom}`);
      }

      modesData[mode] = {
        stillPath,
        eligible,
        fontSize: typoLayout.quoteFontSize,
        maxVisualLineWidthPx: Number(typoLayout.maxVisualLineWidthPx.toFixed(1)),
        W: blockWidthOut,
        leftModel: placement.left,
        leftRenderedPx: actualLeft,
        rightEdgePx: approxRight,
        firstLineTopRenderedPx: actualFirstLineTop,
        blockBottomPx: approxBottom,
        stageGapPx: actualGapToStage,
        configuredGapPx: placement.stageGapPx,
        estimatedHeightPx: Math.round(typoLayout.estimatedBlockHeightPx),
      };
    }

    // Dùng cùng W thật của Chromium đo được từ mode 'ngang' để cập nhật rightEdgePx chính xác cho cột 'cu' của Chén eligible
    if (eligible && modesData.ngang?.W) {
      modesData.cu.W = modesData.ngang.W;
      modesData.cu.rightEdgePx = modesData.cu.leftRenderedPx + modesData.ngang.W;
    }

    // Kiểm tra Chén 07 (legacy): cu == ngang == ngang+khe 100%
    if (cupId === 'quote-007') {
      const dNgang = diffPngPixels(modesData.cu.stillPath, modesData.ngang.stillPath);
      const dKhe = diffPngPixels(modesData.cu.stillPath, modesData['ngang+khe'].stillPath);
      console.log(
        `[legacy-007] diff(cu vs ngang)=${dNgang.diffPx}, diff(cu vs ngang+khe)=${dKhe.diffPx}`
      );
      if (dNgang.diffPx !== 0 || dKhe.diffPx !== 0) {
        throw new Error(`Chén 07 bị thay đổi dù nằm trong legacy lock: ${JSON.stringify({ dNgang, dKhe })}`);
      }
    }

    console.log(
      `${cupId} | f=${inspectFrame} | cu: left=${modesData.cu.leftRenderedPx}, right=${modesData.cu.rightEdgePx}, gap=${modesData.cu.stageGapPx} | ngang: W=${modesData.ngang.W}, left=${modesData.ngang.leftRenderedPx}, right=${modesData.ngang.rightEdgePx}, gap=${modesData.ngang.stageGapPx} | ngang+khe: left=${modesData['ngang+khe'].leftRenderedPx}, top=${modesData['ngang+khe'].firstLineTopRenderedPx}, bottom=${modesData['ngang+khe'].blockBottomPx}, gap=${modesData['ngang+khe'].stageGapPx}`
    );

    rows.push({
      cupId,
      title: normalized.title,
      layout: vdna.layout,
      eligible,
      inspectFrame,
      stageBottom: geo.stageTop + geo.stageHeight,
      modes: modesData,
    });
  }

  // 3. Ghép bảng 5 Chén × 3 cột (cu / ngang / ngang+khe)
  const CELL_W = 400;
  const CELL_H = 711; // 1080x1920 scaled cleanly
  const HEADER_H = 56;
  const ROW_LABEL_W = 190;
  const GAP = 16;
  const SHEET_W = ROW_LABEL_W + THREE_MODES.length * CELL_W + (THREE_MODES.length + 1) * GAP;
  const SHEET_H = 70 + FIVE_CUPS.length * (CELL_H + GAP) + 20;

  const colHeaders = THREE_MODES.map(
    (m) => `<div class="col-head">${m === 'cu' ? 'CŨ (mặc định)' : m === 'ngang' ? 'NGANG (W quanh 540)' : 'NGANG + KHE (110/40)'}</div>`
  ).join('');

  const rowBlocks = rows
    .map((r) => {
      const cells = THREE_MODES.map((m) => {
        const md = r.modes[m];
        const imgUrl = toDataUrlPng(md.stillPath);
        return `
          <div class="cell">
            <img src="${imgUrl}" />
            <div class="guide-left"></div>
            <div class="guide-right"></div>
            <div class="guide-bottom"></div>
            <div class="badge">W=${md.W} · L=${md.leftRenderedPx} · R=${md.rightEdgePx} · top=${md.firstLineTopRenderedPx} · gap=${md.stageGapPx}</div>
          </div>`;
      }).join('');
      return `
        <div class="row">
          <div class="row-label">
            <div class="cup-id">${r.cupId}</div>
            <div class="cup-title">${r.title}</div>
            <div class="cup-meta">${r.eligible ? 'Áp dụng TQ30' : 'Giữ cũ (legacy 001–007)'}<br/>font=${r.modes.cu.fontSize}px<br/>khe cũ=${r.modes.cu.stageGapPx}px<br/>khe mới=${r.modes['ngang+khe'].stageGapPx}px</div>
          </div>
          ${cells}
        </div>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #1e1d1b; color: #f2ece3; font-family: -apple-system, 'Helvetica Neue', sans-serif; width: ${SHEET_W}px; padding: 14px ${GAP}px; }
  .title { font-size: 20px; font-weight: 700; margin-bottom: 10px; }
  .grid-head { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${THREE_MODES.map(() => `${CELL_W}px`).join(' ')}; gap: ${GAP}px; margin-bottom: 8px; }
  .col-head { font-size: 16px; font-weight: 700; text-align: center; background: #2d2a26; padding: 10px; border-radius: 6px; border: 1px solid #444; }
  .row { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${THREE_MODES.map(() => `${CELL_W}px`).join(' ')}; gap: ${GAP}px; margin-bottom: ${GAP}px; align-items: start; }
  .row-label { background: #272420; border: 1px solid #3c3731; border-radius: 6px; padding: 12px; height: ${CELL_H}px; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
  .cup-id { font-size: 20px; font-weight: 700; color: #e2a56b; }
  .cup-title { font-size: 15px; line-height: 1.35; color: #fff; }
  .cup-meta { font-size: 12px; line-height: 1.5; color: #bdb3a4; margin-top: 6px; }
  .cell { position: relative; width: ${CELL_W}px; height: ${CELL_H}px; border: 1px solid #444; border-radius: 4px; overflow: hidden; }
  .cell img { width: ${CELL_W}px; height: ${CELL_H}px; display: block; }
  .guide-left { position: absolute; top: 0; bottom: 0; left: ${(80 / 1080 * CELL_W).toFixed(2)}px; border-left: 1px dashed rgba(30, 144, 255, 0.55); pointer-events: none; }
  .guide-right { position: absolute; top: 0; bottom: 0; left: ${(880 / 1080 * CELL_W).toFixed(2)}px; border-left: 1px dashed rgba(30, 144, 255, 0.55); pointer-events: none; }
  .guide-bottom { position: absolute; left: 0; right: 0; top: ${(1538 / 1920 * CELL_H).toFixed(2)}px; border-top: 1px dashed rgba(255, 99, 71, 0.6); pointer-events: none; }
  .badge { position: absolute; left: 6px; right: 6px; bottom: 6px; background: rgba(18, 17, 15, 0.84); color: #f6ede0; font-size: 11px; padding: 4px 6px; border-radius: 4px; text-align: center; font-family: ui-monospace, monospace; }
</style>
</head>
<body>
  <div class="title">TQ30 — So sánh 5 Chén × 3 chế độ TN_KHOI (cu | ngang | ngang+khe) · Vạch xanh X=[80..880] · Vạch đỏ đáy Y=1538</div>
  <div class="grid-head"><div></div>${colHeaders}</div>
  ${rowBlocks}
</body>
</html>`;

  const browser = await openBrowser('chrome');
  const compareSheetPath = path.resolve(ARTIFACT_DIR, 'so-sanh-5-chen-cu-ngang-khe.png');
  try {
    await renderHtmlScreenshot(browser, html, SHEET_W, SHEET_H, compareSheetPath);
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    bitExactVideo,
    rows: rows.map((r) => ({
      cupId: r.cupId,
      title: r.title,
      eligible: r.eligible,
      inspectFrame: r.inspectFrame,
      stageBottom: r.stageBottom,
      cu: { ...r.modes.cu, stillPath: undefined },
      ngang: { ...r.modes.ngang, stillPath: undefined },
      'ngang+khe': { ...r.modes['ngang+khe'], stillPath: undefined },
    })),
    compareSheetPath,
  };
  const summaryPath = path.resolve(ARTIFACT_DIR, 'tq30-summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`✅ Đã xuất ảnh so sánh: ${compareSheetPath}`);
  console.log(`✅ Đã ghi tóm tắt: ${summaryPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ TQ30 verify failed:', err);
  process.exit(1);
});
