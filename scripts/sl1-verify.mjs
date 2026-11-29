import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';
import { LAYOUT_TOKENS, resolveQuoteTextStyleConfig } from '../src/theme/palettes.ts';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/SL1-le-chu');

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function diffPngPixels(pathA, pathB) {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const ffmpeg = path.join(compositorDir, 'ffmpeg');
  const env = { ...process.env, DYLD_LIBRARY_PATH: compositorDir };
  const N = 1080 * 1920;
  const decode = (p) =>
    execFileSync(
      ffmpeg,
      ['-v', 'error', '-i', p, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { maxBuffer: N * 3 + 2 * 1024 * 1024, env }
    );
  const a = decode(pathA);
  const b = decode(pathB);
  let diffPx = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: N };
}

async function measureInChromium(browser, propsList) {
  const entryTmp = path.resolve(OUT_DIR, '_sl1-measure.ts');
  fs.writeFileSync(
    entryTmp,
    `
import { loadFont as loadNoto } from '@remotion/google-fonts/NotoSerif';
import { computeTimelineSync } from '${path.resolve(ROOT, 'src/engine/timelineSync').replace(/\\/g, '/')}';
import { computeQuoteTypographyLayout, buildQuoteFontStack } from '${path.resolve(ROOT, 'src/components/AdaptiveTypography').replace(/\\/g, '/')}';
import { resolveVisualDNA, resolveLayoutGeometry } from '${path.resolve(ROOT, 'src/engine/visualDnaResolver').replace(/\\/g, '/')}';
import { resolveStageScript } from '${path.resolve(ROOT, 'src/stage/stageScriptRegistry').replace(/\\/g, '/')}';
import { LAYOUT_TOKENS, resolveQuoteTextStyleConfig } from '${path.resolve(ROOT, 'src/theme/palettes').replace(/\\/g, '/')}';

(window as any).__SL1_MEASURE = async (list: any[]) => {
  const notoN = loadNoto('normal', { weights: ['400', '500', '600', '700'], subsets: ['vietnamese', 'latin'] });
  const notoI = loadNoto('italic', { weights: ['400', '500', '600'], subsets: ['vietnamese', 'latin'] });
  await Promise.all([notoN.waitUntilDone(), notoI.waitUntilDone(), document.fonts.ready]);
  const serifStack = buildQuoteFontStack('cu', notoN.fontFamily);
  return list.map((item) => {
    const props = item.props;
    const sync = computeTimelineSync(props, LAYOUT_TOKENS.fps);
    const activeSceneId = props.motion?.sceneId || props.motion?.archetype;
    const resolvedScript = resolveStageScript(activeSceneId, props.motion?.stageScript);
    const dna = resolveVisualDNA(props, resolvedScript);
    const geo = resolveLayoutGeometry(dna.layout, dna.brushOrientation);
    const textStyle = resolveQuoteTextStyleConfig(props.quoteTextStyle);
    const layout = computeQuoteTypographyLayout({
      segments: sync.segmentTimings,
      isPoem: props.textFormat === 'POEM',
      fontSizeScale: props.fontSizeScale,
      hasAuthor: (props.author ?? '').trim().length > 0,
      typographyMaxWidth: geo.typographyMaxWidth,
      maxAllowedHeight: geo.typographyMaxBottom - geo.typographyTop,
      serifStack,
      textStyle,
    });
    return {
      label: item.label,
      id: props.id,
      typographyLeft: geo.typographyLeft,
      typographyRight: geo.typographyLeft + geo.quoteBlockWidth,
      quoteBlockWidth: geo.quoteBlockWidth,
      typographyMaxWidth: geo.typographyMaxWidth,
      requestedFontSize: layout.requestedFontSize,
      quoteFontSize: layout.quoteFontSize,
      totalVisualLines: layout.totalVisualLines,
      poemLineOverflows: layout.poemLineOverflows,
    };
  });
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
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${built.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>')}</script></body></html>`;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  await page.goto({ url: `http://127.0.0.1:${server.address().port}/`, timeout: 30000 });
  const res = await page.evaluate(async (l) => await window.__SL1_MEASURE(l), propsList);
  await page.close();
  server.close();
  return res;
}

async function composeGrid(browser, cols, outPath) {
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 1 });
  const colW = 540;
  const colH = 960;
  const pad = 20;
  const headerH = 52;
  const totalW = cols.length * colW + (cols.length + 1) * pad;
  const totalH = colH + headerH + pad * 2;
  const payload = cols.map((c) => ({
    title: c.title,
    sub: c.sub,
    dataUrl: `data:image/png;base64,${fs.readFileSync(c.png).toString('base64')}`,
  }));
  await page.setViewport({ width: totalW, height: totalH, deviceScaleFactor: 1 });
  const dataUrl = await page.evaluate(
    async ({ items, colW, colH, pad, headerH, totalW, totalH }) => {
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
        const it = items[i];
        const x = pad + i * (colW + pad);
        ctx.fillStyle = '#1E1B18';
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.fillText(it.title, x, 24);
        ctx.fillStyle = '#5D564E';
        ctx.font = '13px monospace';
        ctx.fillText(it.sub, x, 44);
        const im = await loadImg(it.dataUrl);
        ctx.drawImage(im, x, headerH, colW, colH);
        ctx.strokeStyle = '#9C948A';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, headerH, colW, colH);
      }
      return canvas.toDataURL('image/png');
    },
    { items: payload, colW, colH, pad, headerH, totalW, totalH }
  );
  await page.close();
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const c36 = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-036.json'), 'utf8')).props;
  const c36NoDot = {
    ...c36,
    segments: [
      'Hai chèo khua nước cùng sang,',
      'Gặp cơn gió ngược vẫn ngang mặt trời',
      'Một bên gác mái buông rời,',
      'Bên kia giữ lái… chơi vơi giữa dòng.',
    ],
  };
  const c32 = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-032.json'), 'utf8')).props;
  const c01 = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-001.json'), 'utf8')).props;

  const browser = await openBrowser('chrome');
  const measurements = await measureInChromium(browser, [
    { label: 'Chén 36 (quote-036)', props: c36 },
    { label: 'Chén 36 không dấu chấm cuối dòng 2', props: c36NoDot },
    { label: 'Chén 01 (câu ngắn)', props: c01 },
    { label: 'Chén 32 (câu ngắn)', props: c32 },
  ]);
  console.log('SL1_MEASUREMENTS:', JSON.stringify(measurements, null, 2));

  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const renderCup = async (props, frame, outPng) => {
    const comp = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps: props });
    await renderStill({
      composition: comp,
      serveUrl,
      output: outPng,
      frame,
      inputProps: props,
      chromiumOptions: { gl: 'swangle' },
    });
  };

  const sync36 = computeTimelineSync(c36, 60);
  const f36 = Math.min(sync36.durationInFrames - 60, Math.max(sync36.pivotFrame + 30, sync36.allTextFinishedFrame + 15));
  const afterC36 = path.resolve(OUT_DIR, 'after-c36.png');
  const afterC36NoDot = path.resolve(OUT_DIR, 'after-c36-nodot.png');
  const afterC01 = path.resolve(OUT_DIR, 'after-c01-f600.png');
  const afterC32 = path.resolve(OUT_DIR, 'after-c32-f600.png');
  await renderCup(c36, f36, afterC36);
  await renderCup(c36NoDot, f36, afterC36NoDot);
  await renderCup(c01, 600, afterC01);
  await renderCup(c32, 600, afterC32);

  // Also check short cup c32 before vs after (short cup stays 42px; margin shifted X=116 -> 104)
  await composeGrid(
    browser,
    [
      {
        title: 'Trước SL1 — Chén 36 (X[116..848], chữ 710px)',
        sub: 'Noto Serif 38px (co -9.5%, sát sàn) · @ f=' + f36,
        png: path.resolve(OUT_DIR, 'before-c36.png'),
      },
      {
        title: 'Sau SL1 — Chén 36 (X[104..862], chữ 736px)',
        sub: `Noto Serif ${measurements[0].quoteFontSize}px (1 dòng, ~6% max) · @ f=${f36}`,
        png: afterC36,
      },
      {
        title: 'Sau SL1 — Chén 36 không dấu chấm dòng 2',
        sub: `Noto Serif ${measurements[1].quoteFontSize}px (1 dòng, 726.97<=730px)`,
        png: afterC36NoDot,
      },
    ],
    path.resolve(OUT_DIR, 'so-sanh-c36-truoc-sau.png')
  );

  await composeGrid(
    browser,
    [
      {
        title: 'Chén 01 (câu ngắn, sau SL1)',
        sub: `cỡ giữ nguyên ${measurements[2].quoteFontSize}px (${measurements[2].totalVisualLines}d)`,
        png: afterC01,
      },
      {
        title: 'Chén 32 (câu ngắn, sau SL1)',
        sub: `cỡ giữ nguyên ${measurements[3].quoteFontSize}px (${measurements[3].totalVisualLines}d)`,
        png: afterC32,
      },
    ],
    path.resolve(OUT_DIR, 'chen-ngan-c01-c32-sau-sl1.png')
  );

  await browser.close({ silent: false });

  // Compare c32 vs TQ18 default only to confirm font size unchanged while X shifted 116->104
  const c32Before = path.resolve(ROOT, 'qa-artifacts-ci/TQ18-mep/before-default-c32-f600.png');
  const diff32 = fs.existsSync(c32Before) ? diffPngPixels(c32Before, afterC32) : null;

  const summary = {
    swissGrid: LAYOUT_TOKENS.swissGrid,
    maxPoemShrinkRatio: LAYOUT_TOKENS.typography.maxPoemShrinkRatio,
    measurements,
    c32BeforeVsAfterDiffPx: diff32,
    files: {
      beforeC36: 'qa-artifacts-ci/SL1-le-chu/before-c36.png',
      afterC36: 'qa-artifacts-ci/SL1-le-chu/after-c36.png',
      afterC36NoDot: 'qa-artifacts-ci/SL1-le-chu/after-c36-nodot.png',
      compareGridC36: 'qa-artifacts-ci/SL1-le-chu/so-sanh-c36-truoc-sau.png',
      shortCupsGrid: 'qa-artifacts-ci/SL1-le-chu/chen-ngan-c01-c32-sau-sl1.png',
    },
  };
  fs.writeFileSync(path.resolve(OUT_DIR, 'sl1-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf-8');
  console.log('SL1_VERIFY_DONE:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
