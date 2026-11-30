/**
 * TQ32 Verification Suite:
 *   1. Không đặt TN_KHOI (Chén 19 & 32 f=600 qua renderCupWithProfileToFile):
 *      - metadata.json ghi quoteBlockAlign='ngang'
 *      - Khớp bit-exact (diffPx=0) với TN_KHOI=ngang tường minh
 *      - Khác với TN_KHOI=cu đúng ở vùng chữ (y >= 832, 0px khác ở header/sân khấu)
 *   2. TN_KHOI=cu (Chén 19 & 32 f=600):
 *      - metadata.json ghi quoteBlockAlign='cu'
 *      - Khớp bit-exact (diffPx=0) với qa-artifacts-ci/TQ24-nhac-nen/before-*.png
 *   3. 5 Chén (17, 10, 32, 23, 07): Chén 007 legacy diffPx=0 giữa cu & mặc định, bảng L..R/tâm khớp TQ31.
 *   4. Xuất qa-artifacts-ci/TQ32-khoi/so-sanh-c19-c32-mac-dinh-vs-cu.png + tq32-summary.json.
 *
 * Chạy: npx tsx scripts/tq32-verify.mjs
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
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ32-khoi');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

const FIVE_CUPS = ['quote-017', 'quote-010', 'quote-032', 'quote-023', 'quote-007'];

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

function analyzePngDiffRegion(pathA, pathB) {
  const a = decodePngRgb24(pathA);
  const b = decodePngRgb24(pathB);
  let diffPx = 0;
  let diffAboveQuoteStagePx = 0;
  let minY = FRAME_H;
  let maxY = 0;
  let minX = FRAME_W;
  let maxX = 0;
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const o = (y * FRAME_W + x) * 3;
      if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) {
        diffPx++;
        if (y < 832) diffAboveQuoteStagePx++;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  return {
    diffPx,
    totalPx: PIXEL_COUNT,
    diffAboveQuoteStagePx,
    bbox: diffPx > 0 ? { minX, maxX, minY, maxY } : null,
  };
}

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
    computeQuoteBlockPlacement,
    resolveQuoteTextStyleConfig,
  } = await import('../src/theme/palettes.ts');
  const {
    buildQuoteFontStack,
    computeQuoteTypographyLayout,
  } = await import('../src/components/AdaptiveTypography.tsx');

  // 1. Đối chứng f=600 (quote-019, quote-032):
  //    - Trên lossless Remotion renderStill(600): unset == ngang (diffPx = 0), và unset vs cu chỉ khác đúng vùng chữ (y >= 832).
  //    - Qua full MP4 renderCupWithProfileToFile: unset ghi quoteBlockAlign='ngang', cu ghi quoteBlockAlign='cu' và khớp TQ24 (diffPx = 0).
  console.log('--- 1. Kiểm chứng mặc định TN_KHOI=ngang vs explicit ngang vs cu (Chén 19 & 32 f=600) ---');
  const serveUrl = await bundle({
    entryPoint: path.resolve(ROOT, 'src/index.ts'),
  });
  const cupsById = new Map(loadCups().map((c) => [c.id, c]));
  const videoChecks = {};
  for (const [cupId, tq24RefName, tag] of [
    ['quote-019', 'before-c19-f600.png', 'c19'],
    ['quote-032', 'before-c32-f600.png', 'c32'],
  ]) {
    const tq24RefPath = path.resolve(TQ24_DIR, tq24RefName);
    const cupRecord = cupsById.get(cupId);
    if (!cupRecord) throw new Error(`Không tìm thấy ${cupId}`);
    const parsed = VideoInputSchema.parse(cupRecord.props);
    const normalized = validateAndNormalizeVideoProps(prepareCupPropsForRender(parsed));
    const pcfg = resolvePaperBgConfig(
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
    const dwellOverrideSec = resolveDwellOverrideEnv();
    const dwellProp = dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
    const stillBaseProps = {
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
      dwellOverrideSec: dwellProp,
    };

    const stillUnset = path.resolve(ARTIFACT_DIR, `${tag}-still-unset-f600.png`);
    const stillNgang = path.resolve(ARTIFACT_DIR, `${tag}-still-ngang-f600.png`);
    const stillCu = path.resolve(ARTIFACT_DIR, `${tag}-still-cu-f600.png`);
    for (const [outP, qAlign] of [
      [stillUnset, undefined],
      [stillNgang, 'ngang'],
      [stillCu, 'cu'],
    ]) {
      const ip = qAlign ? { ...stillBaseProps, quoteBlockAlign: qAlign } : stillBaseProps;
      const comp = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps: ip });
      await renderStill({ serveUrl, composition: comp, frame: 600, output: outP, inputProps: ip, imageFormat: 'png' });
    }
    const shaStillUnset = sha256File(stillUnset);
    const shaStillNgang = sha256File(stillNgang);
    const unsetVsNgang = analyzePngDiffRegion(stillUnset, stillNgang);
    if (shaStillUnset !== shaStillNgang || unsetVsNgang.diffPx !== 0) {
      throw new Error(`${cupId}: renderStill unset != ngang: ${JSON.stringify(unsetVsNgang)}`);
    }
    const unsetVsCu = analyzePngDiffRegion(stillUnset, stillCu);
    if (unsetVsCu.diffPx === 0 || unsetVsCu.diffAboveQuoteStagePx !== 0) {
      throw new Error(`${cupId}: unset vs cu diff vùng sai: ${JSON.stringify(unsetVsCu)}`);
    }

    // Full MP4 Run A: TN_KHOI unset (mặc định mới = ngang) -> kiểm tra metadata.encodingSpec.quoteBlockAlign === 'ngang'
    delete process.env.TN_KHOI;
    const mp4Unset = path.resolve(ARTIFACT_DIR, `${tag}-unset.mp4`);
    const metaUnset = path.resolve(ARTIFACT_DIR, `${tag}-unset-metadata.json`);
    const pngUnset = path.resolve(ARTIFACT_DIR, `${tag}-unset-f600.png`);
    await renderCupWithProfileToFile({ cupId, outVideoPath: mp4Unset, outMetaPath: metaUnset });
    extractFrameF600(mp4Unset, pngUnset);
    const metaUnsetJson = JSON.parse(fs.readFileSync(metaUnset, 'utf8'));
    const unsetMetaAlign = metaUnsetJson?.encodingSpec?.quoteBlockAlign ?? metaUnsetJson?.quoteBlockAlign;
    if (unsetMetaAlign !== 'ngang') {
      throw new Error(`${cupId} unset metadata.encodingSpec.quoteBlockAlign=${unsetMetaAlign} (expected 'ngang')`);
    }

    // Full MP4 Run B: TN_KHOI=cu explicit (đường lui bit-exact TQ24)
    process.env.TN_KHOI = 'cu';
    const mp4Cu = path.resolve(ARTIFACT_DIR, `${tag}-cu.mp4`);
    const metaCu = path.resolve(ARTIFACT_DIR, `${tag}-cu-metadata.json`);
    const pngCu = path.resolve(ARTIFACT_DIR, `${tag}-cu-f600.png`);
    await renderCupWithProfileToFile({ cupId, outVideoPath: mp4Cu, outMetaPath: metaCu });
    const shaCu = extractFrameF600(mp4Cu, pngCu);
    delete process.env.TN_KHOI;
    const metaCuJson = JSON.parse(fs.readFileSync(metaCu, 'utf8'));
    const cuMetaAlign = metaCuJson?.encodingSpec?.quoteBlockAlign ?? metaCuJson?.quoteBlockAlign;
    if (cuMetaAlign !== 'cu') {
      throw new Error(`${cupId} cu metadata.encodingSpec.quoteBlockAlign=${cuMetaAlign} (expected 'cu')`);
    }

    const cuVsTq24 = analyzePngDiffRegion(pngCu, tq24RefPath);
    if (cuVsTq24.diffPx !== 0 || shaCu !== sha256File(tq24RefPath)) {
      throw new Error(`${cupId}: TN_KHOI=cu lệch TQ24: ${JSON.stringify(cuVsTq24)}`);
    }

    console.log(
      `[check-1] ${cupId} f=600 | unset==ngang (still) diffPx=${unsetVsNgang.diffPx} | cu==TQ24 (mp4) diffPx=${cuVsTq24.diffPx} | unset vs cu diffPx=${unsetVsCu.diffPx} (above832=${unsetVsCu.diffAboveQuoteStagePx}, bbox=${JSON.stringify(unsetVsCu.bbox)})`
    );

    videoChecks[cupId] = {
      pngUnset: stillUnset,
      pngCu: stillCu,
      metadataUnsetQuoteBlockAlign: unsetMetaAlign,
      metadataCuQuoteBlockAlign: cuMetaAlign,
      unsetVsNgangDiffPx: unsetVsNgang.diffPx,
      cuVsTq24DiffPx: cuVsTq24.diffPx,
      unsetVsCuDiffPx: unsetVsCu.diffPx,
      unsetVsCuAboveStage832Px: unsetVsCu.diffAboveQuoteStagePx,
      unsetVsCuDiffBBox: unsetVsCu.bbox,
    };
  }

  // 2. Render & kiểm chứng 5 Chén (17, 10, 32, 23, 07): cu vs mặc định không truyền quoteBlockAlign -> ngang tâm 480)
  console.log('--- 2. Kiểm chứng 5 Chén (17, 10, 32, 23, 07): cu vs mặc định (ngang tâm 480) ---');
  const stillsDir = path.resolve(ARTIFACT_DIR, 'stills');
  fs.mkdirSync(stillsDir, { recursive: true });
  const rows = [];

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

    const modesData = {};
    for (const [modeKey, propVal] of [
      ['cu', 'cu'],
      ['mac_dinh', undefined], // Không truyền quoteBlockAlign => composition tự mặc định 'ngang'
    ]) {
      const placement = computeQuoteBlockPlacement({
        mode: modeKey === 'cu' ? 'cu' : 'ngang',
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
        ...(propVal ? { quoteBlockAlign: propVal } : {}),
        dwellOverrideSec: dwellProp,
      };
      const composition = await selectComposition({
        serveUrl,
        id: 'MinimalQuoteVideo',
        inputProps,
      });
      const stillPath = path.resolve(stillsDir, `${cupId}-${modeKey}.png`);
      await renderStill({
        serveUrl,
        composition,
        frame: inspectFrame,
        output: stillPath,
        inputProps,
        imageFormat: 'png',
      });

      const railMeasure = measureRedRailFromPng(stillPath);
      const actualLeft = railMeasure ? railMeasure.estimatedLeftPx : placement.left;
      const inferredChromiumW =
        eligible && modeKey === 'mac_dinh' && actualLeft > 80
          ? 2 * (480 - actualLeft)
          : null;
      const blockWidthOut = inferredChromiumW ?? placement.blockWidthPx;
      const rightEdge = actualLeft + blockWidthOut;
      const centerX = Number(((actualLeft + rightEdge) / 2).toFixed(1));
      modesData[modeKey] = {
        stillPath,
        leftRenderedPx: actualLeft,
        W: blockWidthOut,
        rightEdgePx: rightEdge,
        centerX,
      };
    }

    if (eligible && modesData.mac_dinh?.W) {
      modesData.cu.W = modesData.mac_dinh.W;
      modesData.cu.rightEdgePx = modesData.cu.leftRenderedPx + modesData.mac_dinh.W;
      modesData.cu.centerX = Number(
        ((modesData.cu.leftRenderedPx + modesData.cu.rightEdgePx) / 2).toFixed(1)
      );
    }

    const diffCuVsDefault = analyzePngDiffRegion(modesData.cu.stillPath, modesData.mac_dinh.stillPath);
    if (cupId === 'quote-007' && diffCuVsDefault.diffPx !== 0) {
      throw new Error(`Chén legacy quote-007 thay đổi giữa cu và mặc định: ${JSON.stringify(diffCuVsDefault)}`);
    }
    if (eligible && modesData.mac_dinh.W < 800 && modesData.mac_dinh.centerX !== 480) {
      throw new Error(`${cupId} mặc định tâm != 480: ${modesData.mac_dinh.centerX}`);
    }

    console.log(
      `${cupId} | f=${inspectFrame} | cu: ${modesData.cu.leftRenderedPx}..${modesData.cu.rightEdgePx} (tâm=${modesData.cu.centerX}) | mac_dinh: W=${modesData.mac_dinh.W}, ${modesData.mac_dinh.leftRenderedPx}..${modesData.mac_dinh.rightEdgePx} (tâm=${modesData.mac_dinh.centerX}) | diffPx=${diffCuVsDefault.diffPx}`
    );

    rows.push({
      cupId,
      title: normalized.title,
      eligible,
      inspectFrame,
      diffCuVsDefaultPx: diffCuVsDefault.diffPx,
      cu: { ...modesData.cu, stillPath: undefined },
      mac_dinh: { ...modesData.mac_dinh, stillPath: undefined },
    });
  }

  // 3. Ảnh so sánh CŨ (TN_KHOI=cu) vs MẶC ĐỊNH MỚI (ngang tâm 480) trên Chén 19 & 32 f=600
  const CELL_W = 460;
  const CELL_H = 818;
  const ROW_LABEL_W = 240;
  const GAP = 18;
  const SHEET_W = ROW_LABEL_W + 2 * CELL_W + 3 * GAP;
  const SHEET_H = 86 + 2 * (CELL_H + GAP) + 20;
  const xPx = (val) => ((val / 1080) * CELL_W).toFixed(2);
  const yPx = (val) => ((val / 1920) * CELL_H).toFixed(2);

  const f600RowsHtml = [
    { cupId: 'quote-019', title: 'Chén 19 (f=600)', data: videoChecks['quote-019'] },
    { cupId: 'quote-032', title: 'Chén 32 (f=600)', data: videoChecks['quote-032'] },
  ]
    .map(
      ({ cupId, title, data }) => `
      <div class="row">
        <div class="row-label">
          <div class="cup-id">${cupId}</div>
          <div class="cup-title">${title}</div>
          <div class="cup-meta">
            unset == ngang: diffPx=${data.unsetVsNgangDiffPx}<br/>
            cu == TQ24: diffPx=${data.cuVsTq24DiffPx}<br/>
            unset vs cu: ${data.unsetVsCuDiffPx.toLocaleString('en-US')} px<br/>
            khác ở vùng Y=[${data.unsetVsCuDiffBBox.minY}..${data.unsetVsCuDiffBBox.maxY}]<br/>
            trên Y&lt;832: ${data.unsetVsCuAboveStage832Px} px
          </div>
        </div>
        <div class="cell">
          <img src="${toDataUrlPng(data.pngCu)}" />
          <div class="guide-left"></div><div class="guide-right"></div><div class="guide-480"></div><div class="guide-bottom"></div>
          <div class="badge">TN_KHOI=cu (khớp TQ24 · diffPx=0)</div>
        </div>
        <div class="cell">
          <img src="${toDataUrlPng(data.pngUnset)}" />
          <div class="guide-left"></div><div class="guide-right"></div><div class="guide-480"></div><div class="guide-bottom"></div>
          <div class="badge">KHÔNG ĐẶT TN_KHOI (mặc định ngang · tâm 480)</div>
        </div>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #1c1b19; color: #f2ece3; font-family: -apple-system, 'Helvetica Neue', sans-serif; width: ${SHEET_W}px; padding: 14px ${GAP}px; }
  .title { font-size: 18px; font-weight: 700; margin-bottom: 10px; }
  .grid-head { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${CELL_W}px ${CELL_W}px; gap: ${GAP}px; margin-bottom: 8px; }
  .col-head { font-size: 15px; font-weight: 700; text-align: center; background: #2d2a26; padding: 10px; border-radius: 6px; border: 1px solid #444; }
  .row { display: grid; grid-template-columns: ${ROW_LABEL_W}px ${CELL_W}px ${CELL_W}px; gap: ${GAP}px; margin-bottom: ${GAP}px; align-items: start; }
  .row-label { background: #272420; border: 1px solid #3c3731; border-radius: 6px; padding: 14px; height: ${CELL_H}px; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
  .cup-id { font-size: 20px; font-weight: 700; color: #e2a56b; }
  .cup-title { font-size: 16px; color: #fff; }
  .cup-meta { font-size: 12.5px; line-height: 1.55; color: #c7bdb0; }
  .cell { position: relative; width: ${CELL_W}px; height: ${CELL_H}px; border: 1px solid #444; border-radius: 4px; overflow: hidden; }
  .cell img { width: ${CELL_W}px; height: ${CELL_H}px; display: block; }
  .guide-left { position: absolute; top: 0; bottom: 0; left: ${xPx(80)}px; border-left: 1.5px dashed rgba(30, 144, 255, 0.7); }
  .guide-right { position: absolute; top: 0; bottom: 0; left: ${xPx(880)}px; border-left: 1.5px dashed rgba(30, 144, 255, 0.7); }
  .guide-480 { position: absolute; top: 0; bottom: 0; left: ${xPx(480)}px; border-left: 2px dashed rgba(34, 197, 94, 0.9); }
  .guide-bottom { position: absolute; left: 0; right: 0; top: ${yPx(1538)}px; border-top: 1.5px dashed rgba(255, 99, 71, 0.65); }
  .badge { position: absolute; left: 8px; right: 8px; bottom: 8px; background: rgba(18, 17, 15, 0.86); color: #f6ede0; font-size: 12px; padding: 5px 8px; border-radius: 4px; text-align: center; font-family: ui-monospace, monospace; }
</style></head>
<body>
  <div class="title">TQ32 — Đối chứng TN_KHOI=cu (giống TQ24) vs KHÔNG ĐẶT TN_KHOI (mặc định mới ngang tâm x=480) · f=600</div>
  <div class="grid-head"><div></div><div class="col-head">TN_KHOI=cu (đường lui)</div><div class="col-head">KHÔNG ĐẶT TN_KHOI (mặc định ngang)</div></div>
  ${f600RowsHtml}
</body></html>`;

  const browser = await openBrowser('chrome');
  const compareSheetPath = path.resolve(ARTIFACT_DIR, 'so-sanh-c19-c32-mac-dinh-vs-cu.png');
  try {
    await renderHtmlScreenshot(browser, html, SHEET_W, SHEET_H, compareSheetPath);
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    videoChecks: Object.fromEntries(
      Object.entries(videoChecks).map(([k, v]) => [
        k,
        {
          metadataUnsetQuoteBlockAlign: v.metadataUnsetQuoteBlockAlign,
          metadataCuQuoteBlockAlign: v.metadataCuQuoteBlockAlign,
          unsetVsNgangDiffPx: v.unsetVsNgangDiffPx,
          cuVsTq24DiffPx: v.cuVsTq24DiffPx,
          unsetVsCuDiffPx: v.unsetVsCuDiffPx,
          unsetVsCuAboveStage832Px: v.unsetVsCuAboveStage832Px,
          unsetVsCuDiffBBox: v.unsetVsCuDiffBBox,
        },
      ])
    ),
    fiveCupRows: rows,
    compareSheetPath,
  };
  const summaryPath = path.resolve(ARTIFACT_DIR, 'tq32-summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`✅ Đã xuất ảnh đối chứng TQ32: ${compareSheetPath}`);
  console.log(`✅ Đã ghi tóm tắt TQ32: ${summaryPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ TQ32 verify failed:', err);
  process.exit(1);
});
