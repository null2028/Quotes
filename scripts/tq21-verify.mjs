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
import { PAPER_LIBRARY_IDS, resolveTsLibrarySheet } from '../src/theme/paperLibrary.ts';
import { renderCupWithProfileToFile, resolvePaperBgConfig } from '../server/renderQueueService.ts';

const require = createRequire(path.resolve('package.json'));
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ21-ts-default');
const FRAMES_DIR = path.resolve(OUT_DIR, '_frames');
const W = 1080;
const H = 1920;
const N = W * H;

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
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

async function compose12CupGrid(browser, items, outPath) {
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  const cols = 4;
  const rows = 3;
  const cellW = 360;
  const cellH = 640;
  const pad = 16;
  const headerH = 44;
  const topTitleH = 48;
  const totalW = cols * cellW + (cols + 1) * pad;
  const totalH = topTitleH + rows * (cellH + headerH + pad) + pad;

  const payload = items.map((it) => ({
    ...it,
    dataUrl: `data:image/png;base64,${fs.readFileSync(it.png).toString('base64')}`,
  }));

  await page.setViewport({ width: totalW, height: totalH, deviceScaleFactor: 1 });
  const dataUrl = await page.evaluate(
    async ({ items, cols, cellW, cellH, pad, headerH, topTitleH, totalW, totalH }) => {
      const canvas = document.createElement('canvas');
      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#EAE6DF';
      ctx.fillRect(0, 0, totalW, totalH);

      ctx.fillStyle = '#1E1B18';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('TQ21 — 12 Chén liên tiếp (quote-021..032) ở mặc định mới (ts xoay vòng)', pad, 32);

      const loadImg = (src) =>
        new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = src;
        });

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = pad + c * (cellW + pad);
        const y = topTitleH + r * (cellH + headerH + pad);

        ctx.fillStyle = '#1E1B18';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(`${it.id} · ${it.sheetLabel}`, x, y + 18);
        ctx.fillStyle = '#5D564E';
        ctx.font = '12px monospace';
        ctx.fillText(`ts:${it.sheetId} · flipX=${it.flipX}`, x, y + 36);

        const im = await loadImg(it.dataUrl);
        ctx.drawImage(im, x, y + headerH, cellW, cellH);
        ctx.strokeStyle = '#9C948A';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y + headerH, cellW, cellH);
      }

      return canvas.toDataURL('image/png');
    },
    { items: payload, cols, cellW, cellH, pad, headerH, topTitleH, totalW, totalH }
  );
  await page.close();
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}

async function captureStudioPaperPanelScreenshot(browser, outPath) {
  const assetsDir = path.resolve(ROOT, 'dist-studio/assets');
  const cssFile = fs.readdirSync(assetsDir).find((f) => f.endsWith('.css'));
  if (!cssFile) throw new Error('Missing built CSS in dist-studio/assets');
  const cssText = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

  const entryTmp = path.resolve(OUT_DIR, '_studio-panel-entry.tsx');
  fs.writeFileSync(
    entryTmp,
    `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DEFAULT_PAPER_TEST, PaperTestPanel, type PaperTestSelection } from '${path.resolve(ROOT, 'studio-ui/src/components/PaperTestPanel').replace(/\\/g, '/')}';

function Demo() {
  const [val, setVal] = useState<PaperTestSelection>(DEFAULT_PAPER_TEST);
  return (
    <div className="p-3 bg-tea-paper w-[405px]">
      <PaperTestPanel
        value={val}
        cupId="quote-032"
        isEligible={true}
        onChange={setVal}
        onReset={() => setVal(DEFAULT_PAPER_TEST)}
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Demo />);
`,
    'utf8'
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

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${cssText}</style></head><body style="margin:0;background:#F7F3EB;"><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>')}</script></body></html>`;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 1 });
  await page.setViewport({ width: 405, height: 520, deviceScaleFactor: 2 });
  await page.goto({ url: `http://127.0.0.1:${server.address().port}/`, timeout: 30000 });
  // Expand the panel by clicking toggle button so "Như hiện tại" (= ts) and "Nền cũ (p5)" are clearly visible alongside badge
  await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 150));
    const btn = document.querySelector('[data-testid="paper-test-toggle"]');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 100));
  });
  const rect = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="paper-test-panel"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left - 8), y: Math.max(0, r.top - 8), width: r.width + 16, height: r.height + 16 };
  });
  const client = page._client();
  const snap = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: rect ? { ...rect, scale: 2 } : { x: 0, y: 0, width: 405, height: 420, scale: 2 },
  });
  const b64 = snap?.value?.data ?? snap?.result?.data ?? snap?.data;
  if (!b64) {
    throw new Error('Unexpected captureScreenshot response: ' + JSON.stringify(Object.keys(snap || {})));
  }
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  const domChecks = await page.evaluate(() => ({
    defaultBadge: document.querySelector('[data-testid="paper-test-default-ts-badge"]')?.textContent?.trim(),
    tsButtonLabel: document.querySelector('[data-testid="paper-test-texture-ts"]')?.textContent?.trim(),
    tsButtonPressed: document.querySelector('[data-testid="paper-test-texture-ts"]')?.getAttribute('aria-pressed'),
    p5ButtonLabel: document.querySelector('[data-testid="paper-test-texture-p5"]')?.textContent?.trim(),
  }));
  await page.close();
  server.close();
  return domChecks;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  // Clear env vars to guarantee genuine default behavior
  for (const k of ['TN_NEN', 'TN_NEN_STRENGTH', 'TN_NEN_TAM', 'TN_NEN_SANG', 'TN_NEN_MAU', 'TN_MUC', 'TN_CHU_FONT', 'TN_CHU_CO']) {
    delete process.env[k];
  }

  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });
  const renderFrame = async (cupId, paperCfg, frame, outPng) => {
    const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, `data/cups/${cupId}.json`), 'utf8')).props;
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
  };

  console.log('1) Verifying bit-exact checks for p5, TN_NEN=cu, quote-001, WARM_NOIR, MINIMAL_DARK...');
  const bitExactSpecs = [
    {
      label: 'TN_NEN_TAM=p5 (quote-032)',
      cupId: 'quote-032',
      before: 'before-c32-p5-f600.png',
      after: 'after-c32-p5-f600.png',
      cfg: resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'p5', undefined, undefined, undefined, undefined, undefined, 'quote-032'),
    },
    {
      label: 'TN_NEN=cu (quote-032)',
      cupId: 'quote-032',
      before: 'before-c32-cu-f600.png',
      after: 'after-c32-cu-f600.png',
      cfg: resolvePaperBgConfig('MINIMAL_LIGHT', 'cu', undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-032'),
    },
    {
      label: 'Chén cũ quote-001 (mặc định giữ p5)',
      cupId: 'quote-001',
      before: 'before-c01-f600.png',
      after: 'after-c01-f600.png',
      cfg: resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-001'),
    },
    {
      label: 'WARM_NOIR quote-008 (giữ nền cũ)',
      cupId: 'quote-008',
      before: 'before-c08-noir-f600.png',
      after: 'after-c08-noir-f600.png',
      cfg: resolvePaperBgConfig('WARM_NOIR', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-008'),
    },
    {
      label: 'MINIMAL_DARK quote-011 (giữ nền cũ)',
      cupId: 'quote-011',
      before: 'before-c11-dark-f600.png',
      after: 'after-c11-dark-f600.png',
      cfg: resolvePaperBgConfig('MINIMAL_DARK', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-011'),
    },
  ];

  const bitExactResults = {};
  for (const spec of bitExactSpecs) {
    const out = path.resolve(OUT_DIR, spec.after);
    await renderFrame(spec.cupId, spec.cfg, 600, out);
    const bef = path.resolve(OUT_DIR, spec.before);
    const shaBefore = sha256File(bef);
    const shaAfter = sha256File(out);
    const diff = diffPngPixels(bef, out);
    bitExactResults[spec.label] = { shaBefore, shaAfter, ...diff, paperCfg: spec.cfg };
    console.log(`   [${spec.label}] diffPx=${diff.diffPx} shaMatch=${shaBefore === shaAfter}`);
    if (diff.diffPx !== 0 || shaBefore !== shaAfter) {
      throw new Error(`Bit-exact failed for ${spec.label}: diffPx=${diff.diffPx}`);
    }
  }

  console.log('2) Verifying MINIMAL_LIGHT default (no env) -> ts + metadata...');
  const c32DefCfg = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-032');
  const c32TsResolved = resolveTsLibrarySheet(c32DefCfg.paperTexture, 'quote-032');
  if (c32DefCfg.paperTexture !== 'ts' || !c32TsResolved) {
    throw new Error(`Expected MINIMAL_LIGHT default ts, got ${JSON.stringify(c32DefCfg)}`);
  }
  await renderFrame('quote-032', c32DefCfg, 600, path.resolve(OUT_DIR, 'after-c32-default-ts-f600.png'));
  const c32MetaPath = path.resolve(OUT_DIR, 'c32-default-metadata.json');
  const c32Mp4Path = path.resolve(OUT_DIR, 'c32-default-ts.mp4');
  await renderCupWithProfileToFile({
    cupId: 'quote-032',
    outVideoPath: c32Mp4Path,
    outMetaPath: c32MetaPath,
  });
  const c32Metadata = JSON.parse(fs.readFileSync(c32MetaPath, 'utf8'));
  if (c32Metadata.encodingSpec.paperTexture !== `ts:${c32TsResolved.sheetId}` || c32Metadata.encodingSpec.paperFlipX !== c32TsResolved.flipX) {
    throw new Error(`Metadata mismatch: ${JSON.stringify(c32Metadata.encodingSpec)}`);
  }

  console.log('3) Rendering 12 consecutive cups quote-021..032 at new default...');
  const browser = await openBrowser('chrome');
  const cup12Items = [];
  for (let num = 21; num <= 32; num++) {
    const id = `quote-${String(num).padStart(3, '0')}`;
    const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, `data/cups/${id}.json`), 'utf8')).props;
    const cfg = resolvePaperBgConfig(raw.themeId, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, id);
    const resolved = resolveTsLibrarySheet(cfg.paperTexture, id);
    const sync = computeTimelineSync(raw, 60);
    const f = Math.min(sync.durationInFrames - 60, Math.max(sync.pivotFrame + 24, sync.allTextFinishedFrame + 12));
    const pngPath = path.resolve(FRAMES_DIR, `${id}.png`);
    await renderFrame(id, cfg, f, pngPath);
    cup12Items.push({
      id,
      themeId: raw.themeId,
      sheetId: resolved ? resolved.sheetId : cfg.paperTexture,
      flipX: resolved ? resolved.flipX : false,
      sheetLabel: raw.title || '',
      png: pngPath,
    });
  }
  const seenSheets = new Set(cup12Items.map((x) => x.sheetId));
  const missingSheets = PAPER_LIBRARY_IDS.filter((id) => !seenSheets.has(id));
  await compose12CupGrid(browser, cup12Items, path.resolve(OUT_DIR, '12-chen-mac-dinh-ts.png'));

  console.log('4) Capturing Studio UI PaperTestPanel screenshot...');
  const studioDomChecks = await captureStudioPaperPanelScreenshot(
    browser,
    path.resolve(OUT_DIR, 'studio-paper-test-panel.png')
  );
  await browser.close({ silent: false });
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });

  const summary = {
    bitExactResults,
    c32Default: {
      resolved: c32TsResolved,
      metadataEncodingSpec: c32Metadata.encodingSpec,
      mp4Bytes: fs.statSync(c32Mp4Path).size,
    },
    cup12Sequence: cup12Items.map(({ png, ...rest }) => rest),
    coveredSheets: Array.from(seenSheets),
    missingSheets,
    studioDomChecks,
  };
  fs.writeFileSync(path.resolve(OUT_DIR, 'tq21-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf-8');
  console.log('TQ21_VERIFY_DONE:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
