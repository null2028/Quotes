import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { bundle } from '@remotion/bundler';
import {
  openBrowser,
  renderFrames,
  renderStill,
  selectComposition,
} from '@remotion/renderer';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';
import { renderCupWithProfileToFile } from '../server/renderQueueService.ts';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ17-bvp');
const FRAMES_DIR = path.resolve(OUT_DIR, '_frames');
const W = 1080;
const H = 1920;
const N = W * H;

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function decodePngRgb24(pngPath) {
  const { ffmpegBin, env } = resolveFfmpegBin();
  const raw = execFileSync(
    ffmpegBin,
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
  let maxChannelDiff = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    const dr = Math.abs(a[o] - b[o]);
    const dg = Math.abs(a[o + 1] - b[o + 1]);
    const db = Math.abs(a[o + 2] - b[o + 2]);
    const m = Math.max(dr, dg, db);
    if (m > 0) {
      diffPx++;
      if (m > maxChannelDiff) maxChannelDiff = m;
    }
  }
  return { diffPx, totalPx: N, maxChannelDiff };
}

function computeTextZoneVerticalCentroid(pngPath) {
  const rgb = decodePngRgb24(pngPath);
  const xMin = 116;
  const xMax = Math.min(W - 1, 848);
  const yMin = 862;
  const yMax = Math.min(H - 1, 1538);
  let weightedY = 0;
  let totalWeight = 0;
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const idx = (y * W + x) * 3;
      const r = rgb[idx];
      const g = rgb[idx + 1];
      const b = rgb[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const darkness = Math.max(0, 200 - lum);
      if (darkness > 20) {
        weightedY += y * darkness;
        totalWeight += darkness;
      }
    }
  }
  return totalWeight > 0 ? weightedY / totalWeight : 0;
}

function resolveFfmpegBin() {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const bundledFfmpeg = path.resolve(compositorDir, 'ffmpeg');
  const bundledFfprobe = path.resolve(compositorDir, 'ffprobe');
  const hasBundled = fs.existsSync(bundledFfmpeg) && fs.existsSync(bundledFfprobe);
  const env = { ...process.env };
  if (hasBundled) {
    env.DYLD_LIBRARY_PATH = env.DYLD_LIBRARY_PATH
      ? `${compositorDir}:${env.DYLD_LIBRARY_PATH}`
      : compositorDir;
  }
  return {
    ffmpegBin: hasBundled ? bundledFfmpeg : 'ffmpeg',
    ffprobeBin: hasBundled ? bundledFfprobe : 'ffprobe',
    env,
  };
}

async function composeComparisonGrid(params) {
  const { browser, rows, outPath } = params;
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 1 });
  const colW = 540;
  const colH = 960;
  const pad = 20;
  const headerH = 44;
  const rowW = colW * 2 + pad * 3;
  const rowH = colH + headerH + pad;
  const totalW = rowW;
  const totalH = rows.length * rowH + pad;

  const payload = rows.map((r) => ({
    title: r.title,
    leftLabel: r.leftLabel,
    leftDataUrl: `data:image/png;base64,${fs.readFileSync(r.leftPng).toString('base64')}`,
    rightLabel: r.rightLabel,
    rightDataUrl: `data:image/png;base64,${fs.readFileSync(r.rightPng).toString('base64')}`,
  }));

  await page.setViewport({ width: totalW, height: totalH, deviceScaleFactor: 1 });
  const dataUrl = await page.evaluate(
    async ({ items, colW, colH, pad, headerH, rowH, totalW, totalH }) => {
      const canvas = document.createElement('canvas');
      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#EAE6DF';
      ctx.fillRect(0, 0, totalW, totalH);

      const loadImg = (src) =>
        new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = src;
        });

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const y0 = pad + i * rowH;
        ctx.fillStyle = '#1E1B18';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText(item.title, pad, y0 + 22);

        const [imgL, imgR] = await Promise.all([
          loadImg(item.leftDataUrl),
          loadImg(item.rightDataUrl),
        ]);
        const xL = pad;
        const xR = pad * 2 + colW;
        const yImg = y0 + headerH;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(xL, yImg, colW, colH);
        ctx.fillRect(xR, yImg, colW, colH);
        ctx.drawImage(imgL, xL, yImg, colW, colH);
        ctx.drawImage(imgR, xR, yImg, colW, colH);

        ctx.fillStyle = 'rgba(30,27,24,0.82)';
        ctx.fillRect(xL, yImg, colW, 30);
        ctx.fillRect(xR, yImg, colW, 30);
        ctx.fillStyle = '#FAF8F5';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(item.leftLabel, xL + 10, yImg + 20);
        ctx.fillText(item.rightLabel, xR + 10, yImg + 20);
      }

      return canvas.toDataURL('image/png');
    },
    { items: payload, colW, colH, pad, headerH, rowH, totalW, totalH }
  );

  await page.close();
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
}

async function measureAllCupsInChromium(browser, cupRecords) {
  const entryTmp = path.resolve(OUT_DIR, '_measure-entry.ts');
  fs.writeFileSync(
    entryTmp,
    `
import { loadFont as loadNoto } from '@remotion/google-fonts/NotoSerif';
import { loadFont as loadBvp } from '@remotion/google-fonts/BeVietnamPro';
import { computeTimelineSync } from '${path.resolve(ROOT, 'src/engine/timelineSync').replace(/\\/g, '/')}';
import { computeQuoteTypographyLayout, buildQuoteFontStack } from '${path.resolve(ROOT, 'src/components/AdaptiveTypography').replace(/\\/g, '/')}';
import { resolveVisualDNA, resolveLayoutGeometry } from '${path.resolve(ROOT, 'src/engine/visualDnaResolver').replace(/\\/g, '/')}';
import { resolveStageScript } from '${path.resolve(ROOT, 'src/stage/stageScriptRegistry').replace(/\\/g, '/')}';
import { LAYOUT_TOKENS, resolveQuoteTextStyleConfig } from '${path.resolve(ROOT, 'src/theme/palettes').replace(/\\/g, '/')}';

(window as any).__TQ17_MEASURE = async (cups: any[]) => {
  const notoN = loadNoto('normal', { weights: ['400', '500', '600', '700'], subsets: ['vietnamese', 'latin'] });
  const notoI = loadNoto('italic', { weights: ['400', '500', '600'], subsets: ['vietnamese', 'latin'] });
  const bvpN = loadBvp('normal', { weights: ['400', '500', '600', '700'], subsets: ['vietnamese', 'latin'] });
  const bvpI = loadBvp('italic', { weights: ['400', '500', '600'], subsets: ['vietnamese', 'latin'] });
  await Promise.all([
    notoN.waitUntilDone(),
    notoI.waitUntilDone(),
    bvpN.waitUntilDone(),
    bvpI.waitUntilDone(),
    document.fonts.ready,
  ]);
  const notoLoaded = document.fonts.check('400 42px ' + notoN.fontFamily);
  const bvpLoaded = document.fonts.check('400 42px ' + bvpN.fontFamily);
  const textStyle = resolveQuoteTextStyleConfig('cu');

  const rows = cups.map((cup) => {
    const props = cup.props;
    const sync = computeTimelineSync(props, LAYOUT_TOKENS.fps);
    const activeSceneId = props.motion?.sceneId || props.motion?.archetype;
    const resolvedScript = resolveStageScript(activeSceneId, props.motion?.stageScript);
    const dna = resolveVisualDNA(props, resolvedScript);
    const geo = resolveLayoutGeometry(dna.layout, dna.brushOrientation);
    const maxAllowedHeight = geo.typographyMaxBottom - geo.typographyTop;
    const isPoem = props.textFormat === 'POEM';
    const hasAuthor = (props.author ?? '').trim().length > 0;
    const baseCommon = {
      segments: sync.segmentTimings,
      isPoem,
      fontSizeScale: props.fontSizeScale,
      hasAuthor,
      typographyMaxWidth: geo.typographyMaxWidth,
      maxAllowedHeight,
      textStyle,
    };
    const cuStack = buildQuoteFontStack('cu', notoN.fontFamily);
    const bvpStack = buildQuoteFontStack('bvp', bvpN.fontFamily);

    const cuCo = computeQuoteTypographyLayout({ ...baseCommon, serifStack: cuStack, keepFontSize: false });
    const bvpCo = computeQuoteTypographyLayout({ ...baseCommon, serifStack: bvpStack, keepFontSize: false });
    const cuGiu = computeQuoteTypographyLayout({ ...baseCommon, serifStack: cuStack, keepFontSize: true });
    const bvpGiu = computeQuoteTypographyLayout({ ...baseCommon, serifStack: bvpStack, keepFontSize: true });

    return {
      id: props.id,
      cupNumber: cup.cupNumber ?? Number(props.id.replace(/\\D+/g, '')),
      title: props.title || '',
      themeId: props.themeId,
      textFormat: props.textFormat,
      layout: dna.layout,
      maxAllowedHeight,
      typographyMaxWidth: geo.typographyMaxWidth,
      fontSizeScale: props.fontSizeScale ?? 1,
      requestedFontSize: cuCo.requestedFontSize,
      cuCo: {
        quoteFontSize: cuCo.quoteFontSize,
        totalVisualLines: cuCo.totalVisualLines,
        estimatedBlockHeightPx: Math.round(cuCo.estimatedBlockHeightPx),
        overflowBottomPx: cuCo.overflowBottomPx,
        shrinkPx: cuCo.requestedFontSize - cuCo.quoteFontSize,
      },
      bvpCo: {
        quoteFontSize: bvpCo.quoteFontSize,
        totalVisualLines: bvpCo.totalVisualLines,
        estimatedBlockHeightPx: Math.round(bvpCo.estimatedBlockHeightPx),
        overflowBottomPx: bvpCo.overflowBottomPx,
        shrinkPx: bvpCo.requestedFontSize - bvpCo.quoteFontSize,
      },
      cuGiu: {
        quoteFontSize: cuGiu.quoteFontSize,
        totalVisualLines: cuGiu.totalVisualLines,
        estimatedBlockHeightPx: Math.round(cuGiu.estimatedBlockHeightPx),
        overflowBottomPx: cuGiu.overflowBottomPx,
      },
      bvpGiu: {
        quoteFontSize: bvpGiu.quoteFontSize,
        totalVisualLines: bvpGiu.totalVisualLines,
        estimatedBlockHeightPx: Math.round(bvpGiu.estimatedBlockHeightPx),
        overflowBottomPx: bvpGiu.overflowBottomPx,
      },
      bvpMinusCuCoPx: bvpCo.quoteFontSize - cuCo.quoteFontSize,
      deltaBvpShrinkVsCuPx: (bvpCo.requestedFontSize - bvpCo.quoteFontSize) - (cuCo.requestedFontSize - cuCo.quoteFontSize),
    };
  });

  return {
    notoFamily: notoN.fontFamily,
    bvpFamily: bvpN.fontFamily,
    notoLoaded,
    bvpLoaded,
    rows,
  };
};
`,
    'utf-8'
  );

  const built = esbuild.buildSync({
    entryPoints: [entryTmp],
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  fs.unlinkSync(entryTmp);
  const bundleJs = built.outputFiles[0].text;

  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${bundleJs.replace(/<\/script>/gi, '<\\/script>')}</script></body></html>`;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const url = `http://127.0.0.1:${addr.port}/`;
  let result;
  try {
    await page.goto({ url, timeout: 30000, options: { waitUntil: 'load' } });
    result = await page.evaluate(async (cups) => {
      return await window.__TQ17_MEASURE(cups);
    }, cupRecords);
  } finally {
    await page.close();
    server.close();
  }
  return result;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const cupFiles = fs
    .readdirSync(path.resolve(ROOT, 'data/cups'))
    .filter((f) => /^quote-\d+\.json$/.test(f))
    .sort();
  const allCups = cupFiles.map((f) =>
    JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups', f), 'utf-8'))
  );

  const browser = await openBrowser('chrome');
  console.log('1) Measuring font sizes across all cups in real Chromium...');
  const measured = await measureAllCupsInChromium(browser, allCups);
  console.log(
    `   Fonts loaded: noto="${measured.notoFamily}" (${measured.notoLoaded}), bvp="${measured.bvpFamily}" (${measured.bvpLoaded}), totalCups=${measured.rows.length}`
  );

  const jsonOutPath = path.resolve(OUT_DIR, 'bang-co-chu.json');
  fs.writeFileSync(jsonOutPath, JSON.stringify(measured, null, 2) + '\n', 'utf-8');

  const rows = measured.rows;
  const shrunkInCu = rows.filter((r) => r.cuCo.shrinkPx > 0);
  const shrunkInBvp = rows.filter((r) => r.bvpCo.shrinkPx > 0);
  const bvpShrunkMoreGe2 = rows.filter((r) => r.deltaBvpShrinkVsCuPx >= 2);
  const giuCuOverflows = rows.filter((r) => r.cuGiu.overflowBottomPx > 0);
  const giuBvpOverflows = rows.filter((r) => r.bvpGiu.overflowBottomPx > 0);

  const mdLines = [
    '# Bảng Cỡ Chữ Thực Tế TQ17 (Chromium Đo Font Thật)',
    '',
    `- Tổng số Chén đo trong \`data/cups/\`: **${rows.length} Chén** (\`${rows[0]?.id}\` .. \`${rows[rows.length - 1]?.id}\`)`,
    `- Công thức chữ yêu cầu: \`Math.round(42 × clamp(fontSizeScale ?? 1, 0.88, 1.15))\` (mặc định \`42px\` khi không đặt \`fontSizeScale\`).`,
    `- Khi \`TN_CHU_CO\` TẮT (mặc định \`co\`): cỡ yêu cầu **CHỈ LÀ CỠ KHỞI ĐIỂM** — Thơ (POEM) co tới sàn \`38px\` nếu dòng dài tràn rộng \`704px\`, và cả Thơ + Văn xuôi (PROSE) co tiếp theo Tầng B tới \`38px\` nếu cao vượt trần đáy.`,
    `- Số Chén bị co ở \`cu\` (Noto Serif): **${shrunkInCu.length}/${rows.length}**`,
    `- Số Chén bị co ở \`bvp\` (Be Vietnam Pro): **${shrunkInBvp.length}/${rows.length}**`,
    `- Số Chén \`bvp\` bị co nhiều hơn \`cu\` từ \`>= 2px\`: **${bvpShrunkMoreGe2.length}/${rows.length}** ${bvpShrunkMoreGe2.length >= 5 ? '(CẢNH BÁO: >= 5 Chén)' : '(an toàn, < 5 Chén)'}`,
    `- Số Chén vượt đáy \`y=1538\` khi bật \`giu\`: \`cu + giu\` = **${giuCuOverflows.length}**, \`bvp + giu\` = **${giuBvpOverflows.length}**`,
    '',
    '| Chén | Dạng | Theme | Scale | Yêu cầu | `cu` thực (co / dòng / cao) | `bvp` thực (co / dòng / cao) | `cu + giu` (cỡ / dòng / tràn) | `bvp + giu` (cỡ / dòng / tràn) |',
    '|---|---|---|---:|---:|---|---|---|---|',
  ];

  for (const r of rows) {
    mdLines.push(
      `| ${r.id} | ${r.textFormat} | ${r.themeId} | ${r.fontSizeScale} | ${r.requestedFontSize}px | **${r.cuCo.quoteFontSize}px** (-${r.cuCo.shrinkPx} / ${r.cuCo.totalVisualLines}d / ${r.cuCo.estimatedBlockHeightPx}px) | **${r.bvpCo.quoteFontSize}px** (-${r.bvpCo.shrinkPx} / ${r.bvpCo.totalVisualLines}d / ${r.bvpCo.estimatedBlockHeightPx}px) | ${r.cuGiu.quoteFontSize}px / ${r.cuGiu.totalVisualLines}d / ${r.cuGiu.overflowBottomPx > 0 ? `**+${r.cuGiu.overflowBottomPx}px**` : '0px'} | ${r.bvpGiu.quoteFontSize}px / ${r.bvpGiu.totalVisualLines}d / ${r.bvpGiu.overflowBottomPx > 0 ? `**+${r.bvpGiu.overflowBottomPx}px**` : '0px'} |`
    );
  }

  const mdOutPath = path.resolve(OUT_DIR, 'bang-co-chu.md');
  fs.writeFileSync(mdOutPath, mdLines.join('\n') + '\n', 'utf-8');

  console.log('2) Bundling src/index.ts for still/frame verification...');
  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });

  const renderCupFrame = async (cupId, frame, extraProps, outPng) => {
    const cup = allCups.find((c) => c.props.id === cupId);
    if (!cup) throw new Error(`Missing cup ${cupId}`);
    const inputProps = { ...cup.props, ...extraProps };
    const composition = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps });
    await renderStill({
      composition,
      serveUrl,
      output: outPng,
      frame,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
  };

  // A. Bit-exact default check on Chén 32 f=600
  const beforePng = path.resolve(OUT_DIR, 'baseline-before-c32-f600.png');
  const afterPng = path.resolve(OUT_DIR, 'baseline-after-c32-f600.png');
  await renderCupFrame('quote-032', 600, {}, afterPng);
  const shaBefore = sha256File(beforePng);
  const shaAfter = sha256File(afterPng);
  const bitDiff = diffPngPixels(beforePng, afterPng);
  console.log('   Bit-exact check:', { shaBefore, shaAfter, ...bitDiff });
  if (bitDiff.diffPx !== 0 || shaBefore !== shaAfter) {
    throw new Error(`Default OFF not bit-exact! diffPx=${bitDiff.diffPx}, shaBefore=${shaBefore}, shaAfter=${shaAfter}`);
  }

  // B. Compare cu vs bvp on ts:g5: Chén 32, longest prose, and a long poem
  const proseCups = allCups
    .filter((c) => c.props.textFormat === 'PROSE')
    .sort((a, b) => b.props.segments.join(' ').length - a.props.segments.join(' ').length);
  const longestProseId = proseCups[0]?.props.id || 'quote-004';
  const poemCandidates = ['quote-007', 'quote-023', 'quote-008'].filter((id) =>
    allCups.some((c) => c.props.id === id)
  );
  const longPoemId = poemCandidates[0] || 'quote-007';
  const compareIds = ['quote-032', longestProseId, longPoemId];
  console.log('3) Rendering cu vs bvp on ts:g5 for:', compareIds);

  const bvpGridRows = [];
  for (const id of compareIds) {
    const cup = allCups.find((c) => c.props.id === id);
    const sync = computeTimelineSync(cup.props, 60);
    const settledFrame = Math.min(
      sync.durationInFrames - 60,
      Math.max(sync.pivotFrame + 30, sync.allTextFinishedFrame + 15)
    );
    const g5Paper = cup.props.themeId === 'MINIMAL_LIGHT'
      ? { paperMode: 'giay', paperStrength: 0.6, paperTexture: 'ts:g5' }
      : {};
    const leftPng = path.resolve(FRAMES_DIR, `${id}-cu-g5.png`);
    const rightPng = path.resolve(FRAMES_DIR, `${id}-bvp-g5.png`);
    await renderCupFrame(id, settledFrame, { ...g5Paper, quoteFont: 'cu' }, leftPng);
    await renderCupFrame(id, settledFrame, { ...g5Paper, quoteFont: 'bvp' }, rightPng);
    const m = rows.find((r) => r.id === id);
    bvpGridRows.push({
      title: `${id} (${cup.props.textFormat}, scale=${cup.props.fontSizeScale ?? 1}, req=${m.requestedFontSize}px) @ f=${settledFrame}`,
      leftLabel: `cu (Noto Serif ${m.cuCo.quoteFontSize}px, ${m.cuCo.totalVisualLines}d)`,
      leftPng,
      rightLabel: `bvp (Be Vietnam Pro ${m.bvpCo.quoteFontSize}px, ${m.bvpCo.totalVisualLines}d)`,
      rightPng,
    });
  }
  await composeComparisonGrid({
    browser,
    rows: bvpGridRows,
    outPath: path.resolve(OUT_DIR, 'so-sanh-cu-vs-bvp-g5.png'),
  });

  // C. Compare giu vs co on top 3 most-shrunk cups
  const topShrunk = [...rows]
    .sort((a, b) => {
      const maxA = Math.max(a.bvpCo.shrinkPx, a.cuCo.shrinkPx);
      const maxB = Math.max(b.bvpCo.shrinkPx, b.cuCo.shrinkPx);
      if (maxB !== maxA) return maxB - maxA;
      return b.bvpGiu.overflowBottomPx - a.bvpGiu.overflowBottomPx;
    })
    .slice(0, 3);
  console.log('4) Rendering co vs giu for top 3 most-shrunk cups:', topShrunk.map((r) => r.id));

  const giuGridRows = [];
  for (const r of topShrunk) {
    const cup = allCups.find((c) => c.props.id === r.id);
    const sync = computeTimelineSync(cup.props, 60);
    const settledFrame = Math.min(
      sync.durationInFrames - 60,
      Math.max(sync.pivotFrame + 30, sync.allTextFinishedFrame + 15)
    );
    const g5Paper = cup.props.themeId === 'MINIMAL_LIGHT'
      ? { paperMode: 'giay', paperStrength: 0.6, paperTexture: 'ts:g5' }
      : {};
    const leftPng = path.resolve(FRAMES_DIR, `${r.id}-bvp-co.png`);
    const rightPng = path.resolve(FRAMES_DIR, `${r.id}-bvp-giu.png`);
    await renderCupFrame(r.id, settledFrame, { ...g5Paper, quoteFont: 'bvp', quoteSizeMode: 'co' }, leftPng);
    await renderCupFrame(r.id, settledFrame, { ...g5Paper, quoteFont: 'bvp', quoteSizeMode: 'giu' }, rightPng);
    giuGridRows.push({
      title: `${r.id} (${r.textFormat}, ${r.themeId}, req=${r.requestedFontSize}px) @ f=${settledFrame}`,
      leftLabel: `co mặc định: ${r.bvpCo.quoteFontSize}px (-${r.bvpCo.shrinkPx}px, ${r.bvpCo.totalVisualLines}d)`,
      leftPng,
      rightLabel: `giu không co: ${r.bvpGiu.quoteFontSize}px (${r.bvpGiu.totalVisualLines}d, tràn=${r.bvpGiu.overflowBottomPx}px)`,
      rightPng,
    });
  }
  await composeComparisonGrid({
    browser,
    rows: giuGridRows,
    outPath: path.resolve(OUT_DIR, 'so-sanh-giu-vs-co-3-chen.png'),
  });

  await browser.close({ silent: false });

  // D. 3-second (180 frames) L1 jitter test at bvp on settled quote-032 via renderFrames concurrency=4
  console.log('5) Running 3s (180 frames) L1 jitter test on quote-032 with bvp...');
  const c32 = allCups.find((c) => c.props.id === 'quote-032');
  const sync32 = computeTimelineSync(c32.props, 60);
  const authorEnd = sync32.allTextFinishedFrame + Math.round((0.25 + 0.35 + 0.6) * 60) + 12;
  const jitterStartFrame = Math.min(authorEnd, sync32.durationInFrames - 200);
  const c32BvpProps = {
    ...c32.props,
    paperMode: 'giay',
    paperStrength: 0.6,
    paperTexture: 'ts:g5',
    quoteFont: 'bvp',
  };
  const comp32 = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps: c32BvpProps });
  const jitterDir = path.resolve(FRAMES_DIR, 'jitter-bvp');
  fs.mkdirSync(jitterDir, { recursive: true });
  await renderFrames({
    composition: comp32,
    serveUrl,
    outputDir: jitterDir,
    frameRange: [jitterStartFrame, jitterStartFrame + 179],
    inputProps: c32BvpProps,
    concurrency: 4,
    imageFormat: 'png',
    chromiumOptions: { gl: 'swangle' },
    onFrameUpdate: () => {},
  });
  const jitterFiles = fs.readdirSync(jitterDir).filter((f) => f.endsWith('.png')).sort();
  if (jitterFiles.length !== 180) {
    throw new Error(`Expected 180 jitter frames, got ${jitterFiles.length}`);
  }
  const centroids = jitterFiles.map((f) => computeTextZoneVerticalCentroid(path.resolve(jitterDir, f)));
  fs.rmSync(jitterDir, { recursive: true, force: true });
  const meanC = centroids.reduce((a, b) => a + b, 0) / centroids.length;
  const stdY = Math.sqrt(
    centroids.reduce((acc, v) => acc + (v - meanC) ** 2, 0) / centroids.length
  );
  console.log(`   L1 Jitter σ_y (180f @ f=${jitterStartFrame}..${jitterStartFrame + 179}): ${stdY.toFixed(6)} px`);
  if (stdY > 0.02) {
    throw new Error(`L1 jitter exceeded 0.02px: ${stdY.toFixed(6)}px`);
  }

  // E. Export real MP4 Chén 32 (ts:g5 + bvp + base) + TikTok ~2.5 Mbps + pivot PNG
  console.log('6) Exporting real MP4 Chén 32 (ts:g5, bvp, base) + TikTok ~2.5 Mbps...');
  const baseMp4 = path.resolve(OUT_DIR, 'che32-ts-g5-fbvp.mp4');
  const tiktokMp4 = path.resolve(OUT_DIR, 'che32-ts-g5-fbvp-tiktok2500k.mp4');
  const pivotPng = path.resolve(OUT_DIR, 'che32-ts-g5-fbvp-tiktok2500k-pivot.png');

  process.env.TN_NEN = 'giay';
  process.env.TN_NEN_TAM = 'ts:g5';
  process.env.TN_CHU_FONT = 'bvp';
  delete process.env.TN_CHU_CO;
  delete process.env.TN_MUC;

  const renderRes = await renderCupWithProfileToFile({
    cupId: 'quote-032',
    outVideoPath: baseMp4,
  });

  const { ffmpegBin, ffprobeBin, env: ffEnv } = resolveFfmpegBin();
  const ttRes = spawnSync(
    ffmpegBin,
    [
      '-y', '-v', 'error', '-i', baseMp4,
      '-c:v', 'libx264', '-preset', 'medium',
      '-b:v', '2500k', '-maxrate', '2500k', '-bufsize', '5000k',
      '-pix_fmt', 'yuv420p', '-c:a', 'copy',
      '-movflags', '+faststart',
      tiktokMp4,
    ],
    { env: ffEnv, encoding: 'utf-8' }
  );
  if (ttRes.status !== 0) {
    throw new Error(`TikTok transcode failed: ${ttRes.stderr}`);
  }

  const probeRes = spawnSync(
    ffprobeBin,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', baseMp4],
    { env: ffEnv, encoding: 'utf-8' }
  );
  const ttProbeRes = spawnSync(
    ffprobeBin,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', tiktokMp4],
    { env: ffEnv, encoding: 'utf-8' }
  );

  const pivotSec = (sync32.pivotFrame / 60).toFixed(3);
  const extRes = spawnSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-ss', pivotSec, '-i', tiktokMp4, '-frames:v', '1', pivotPng],
    { env: ffEnv, encoding: 'utf-8' }
  );
  if (extRes.status !== 0) {
    throw new Error(`Extract pivot PNG failed: ${extRes.stderr}`);
  }

  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });

  const summary = {
    bitExact: { shaBefore, shaAfter, ...bitDiff },
    totalCupsMeasured: rows.length,
    shrunkInCuCount: shrunkInCu.length,
    shrunkInBvpCount: shrunkInBvp.length,
    bvpShrunkMoreGe2Count: bvpShrunkMoreGe2.length,
    bvpShrunkMoreGe2Cups: bvpShrunkMoreGe2.map((r) => r.id),
    giuCuOverflows: giuCuOverflows.map((r) => ({ id: r.id, overflowPx: r.cuGiu.overflowBottomPx })),
    giuBvpOverflows: giuBvpOverflows.map((r) => ({ id: r.id, overflowPx: r.bvpGiu.overflowBottomPx })),
    compareIds,
    top3MostShrunk: topShrunk.map((r) => ({
      id: r.id,
      req: r.requestedFontSize,
      cuCo: r.cuCo.quoteFontSize,
      bvpCo: r.bvpCo.quoteFontSize,
      bvpGiuOverflowPx: r.bvpGiu.overflowBottomPx,
    })),
    jitterTest: {
      startFrame: jitterStartFrame,
      frameCount: 180,
      stdY: Number(stdY.toFixed(6)),
    },
    mp4: {
      basePath: baseMp4,
      baseSizeBytes: fs.statSync(baseMp4).size,
      baseProbe: JSON.parse(probeRes.stdout || '{}').format,
      tiktokPath: tiktokMp4,
      tiktokSizeBytes: fs.statSync(tiktokMp4).size,
      tiktokProbe: JSON.parse(ttProbeRes.stdout || '{}').format,
      pivotPng,
      encodingSpec: renderRes.encodingSpec,
    },
  };
  fs.writeFileSync(path.resolve(OUT_DIR, 'tq17-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf-8');
  console.log('TQ17_VERIFY_DONE:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
