import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';
import { LAYOUT_TOKENS } from '../src/theme/palettes.ts';

const require = createRequire(path.resolve('package.json'));
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/SL2-noi-rong');

async function measureInChromium(browser, cases) {
  const entryTmp = path.resolve(OUT_DIR, '_sl2-measure.ts');
  fs.writeFileSync(
    entryTmp,
    `
import { loadFont as loadNoto } from '@remotion/google-fonts/NotoSerif';
import { computeTimelineSync } from '${path.resolve(ROOT, 'src/engine/timelineSync').replace(/\\/g, '/')}';
import { computeQuoteTypographyLayout, buildQuoteFontStack } from '${path.resolve(ROOT, 'src/components/AdaptiveTypography').replace(/\\/g, '/')}';
import { resolveVisualDNA, resolveLayoutGeometry } from '${path.resolve(ROOT, 'src/engine/visualDnaResolver').replace(/\\/g, '/')}';
import { resolveStageScript } from '${path.resolve(ROOT, 'src/stage/stageScriptRegistry').replace(/\\/g, '/')}';
import { LAYOUT_TOKENS, resolveQuoteTextStyleConfig } from '${path.resolve(ROOT, 'src/theme/palettes').replace(/\\/g, '/')}';

(window as any).__SL2_MEASURE = async (list: any[]) => {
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
      keepFontSize: props.quoteSizeMode === 'giu',
      hasAuthor: (props.author ?? '').trim().length > 0,
      typographyMaxWidth: geo.typographyMaxWidth,
      maxAllowedHeight: geo.typographyMaxBottom - geo.typographyTop,
      serifStack,
      textStyle,
    });
    return {
      label: item.label,
      mode: props.quoteSizeMode ?? 'co',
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
  const res = await page.evaluate(async (l) => await window.__SL2_MEASURE(l), cases);
  await page.close();
  server.close();
  return res;
}

async function composeGrid(browser, cols, outPath) {
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 1 });
  const colW = 540;
  const colH = 960;
  const pad = 20;
  const headerH = 54;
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
        ctx.font = 'bold 17px system-ui, sans-serif';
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

  const cases = [
    { label: 'Chén 36 (file JSON, giu)', props: { ...c36, quoteSizeMode: 'giu' }, out: 'c36-giu.png' },
    { label: 'Chén 36 (file JSON, thu mặc định)', props: { ...c36 }, out: 'c36-co.png' },
    { label: 'Chén 36 không chấm (763.3px, giu)', props: { ...c36NoDot, quoteSizeMode: 'giu' }, out: 'c36-nodot-giu.png' },
    { label: 'Chén 36 không chấm (763.3px, thu)', props: { ...c36NoDot }, out: 'c36-nodot-co.png' },
  ];

  const browser = await openBrowser('chrome');
  const measurements = await measureInChromium(browser, cases);
  console.log('SL2_MEASUREMENTS:', JSON.stringify(measurements, null, 2));

  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const sync36 = computeTimelineSync(c36, 60);
  const f36 = Math.min(sync36.durationInFrames - 60, Math.max(sync36.pivotFrame + 30, sync36.allTextFinishedFrame + 15));

  for (const c of cases) {
    const comp = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps: c.props });
    await renderStill({
      composition: comp,
      serveUrl,
      output: path.resolve(OUT_DIR, c.out),
      frame: f36,
      inputProps: c.props,
      chromiumOptions: { gl: 'swangle' },
    });
  }

  await composeGrid(
    browser,
    [
      {
        title: `Chén 36 · Giữ cỡ (X[80..880])`,
        sub: `${measurements[0].quoteFontSize}px · ${measurements[0].totalVisualLines} dòng @ f=${f36}`,
        png: path.resolve(OUT_DIR, 'c36-giu.png'),
      },
      {
        title: `Chén 36 · Thu mặc định (file có '.')`,
        sub: `${measurements[1].quoteFontSize}px · ${measurements[1].totalVisualLines} dòng (773.81>772)`,
        png: path.resolve(OUT_DIR, 'c36-co.png'),
      },
      {
        title: `Chén 36 (câu ~763px không '.') · Thu mặc định`,
        sub: `${measurements[3].quoteFontSize}px · ${measurements[3].totalVisualLines} dòng (không co, 763.31<=772)`,
        png: path.resolve(OUT_DIR, 'c36-nodot-co.png'),
      },
    ],
    path.resolve(OUT_DIR, 'so-sanh-sl2-c36.png')
  );

  await browser.close({ silent: false });
  const summary = { swissGrid: LAYOUT_TOKENS.swissGrid, measurements };
  fs.writeFileSync(path.resolve(OUT_DIR, 'sl2-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf-8');
  console.log('SL2_VERIFY_DONE:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
