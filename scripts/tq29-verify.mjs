/**
 * TQ29 Verification Suite:
 *   npx tsx scripts/tq29-verify.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ29-bia');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');
const TQ26_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ26-bia');

const W = 1080;
const H = 1920;
const N = W * H;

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

function diffPngPixels(pathA, pathB) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  const dec = (p) =>
    execFileSync(
      ffmpegBin,
      ['-v', 'error', '-i', p, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { maxBuffer: N * 3 + 2 * 1024 * 1024, env }
    );
  const a = dec(pathA);
  const b = dec(pathB);
  let diffPx = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: N };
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
    renderCupCoverToFile,
    renderCupWithProfileToFile,
    resolvePaperBgConfig,
  } = await import('../server/renderQueueService.ts');
  const { COVER_NHAN_LAYOUT } = await import('../src/theme/coverLayout.ts');
  const { resolveTsLibrarySheet } = await import('../src/theme/paperLibrary.ts');
  const cupsById = new Map(loadCups().map((c) => [c.id, c]));

  // 1. Đối chứng bit-exact video f=600 (quote-019, quote-032) & coverStyle='lon' (quote-017)
  console.log('--- 1. Đối chứng bit-exact video f=600 & coverStyle="lon" Chén 17 ---');
  const tq25C17Ref = path.resolve(TQ26_DIR, 'tq25-chen-17-bia.png');
  const lon17Res = await renderCupCoverToFile({ cupId: 'quote-017', coverStyle: 'lon' });
  const lon17ShaBefore = sha256File(tq25C17Ref);
  const lon17ShaAfter = sha256File(lon17Res.pngPath);
  const lon17Diff = diffPngPixels(tq25C17Ref, lon17Res.pngPath);
  console.log(`[lon-compat] quote-017 shaMatch=${lon17ShaBefore === lon17ShaAfter} diffPx=${lon17Diff.diffPx}/${lon17Diff.totalPx}`);
  if (lon17ShaBefore !== lon17ShaAfter || lon17Diff.diffPx !== 0) {
    throw new Error(`coverStyle="lon" Chén 17 lệch TQ25: diffPx=${lon17Diff.diffPx}`);
  }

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
    const shaBefore = sha256File(refPath);
    const shaAfter = extractFrameF600(mp4, png);
    const { diffPx, totalPx } = diffPngPixels(refPath, png);
    bitExactVideo[cupId] = { shaBefore, shaAfter, diffPx, totalPx };
    console.log(`[bit-exact-video] ${cupId} f=600 diffPx=${diffPx}/${totalPx}`);
    if (diffPx !== 0) {
      throw new Error(`Bit-exact video FAILED cho ${cupId}: diffPx=${diffPx}`);
    }
  }

  // 2. Ca 2 dòng "KHỎE TƯNG CÔNG VIỆC" (mặc định nhãn/kênh 300, tiêu đề 62px @400)
  console.log('--- 2. Xuất mẫu 2 dòng "KHỎE TƯNG CÔNG VIỆC" mặc định 300 ---');
  const twoLineRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    titleOverride: 'Khỏe tưng công việc',
  });
  const twoLinePngPath = path.resolve(ARTIFACT_DIR, 'bia-2-dong-khoe-tung-cong-viec.png');
  fs.copyFileSync(twoLineRes.pngPath, twoLinePngPath);

  // 3. Xuất 7 Chén thật kiểu 'nhan' mặc định TQ29 (nhãn & tên kênh 300, tiêu đề 400)
  console.log('--- 3. Xuất 7 Chén thật mặc định TQ29 (CHÉN/TRÀ NGUỘI 300, Tiêu đề 400) ---');
  const sevenCups = [
    'quote-015',
    'quote-017',
    'quote-019',
    'quote-021',
    'quote-032',
    'quote-011',
    'quote-008',
  ];
  const nhanExports = {};
  for (const cupId of sevenCups) {
    const res = await renderCupCoverToFile({ cupId });
    const cup = cupsById.get(cupId);
    const paperCfg = resolvePaperBgConfig(
      cup.props.themeId,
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
    const tsResolved =
      paperCfg.paperMode === 'giay'
        ? resolveTsLibrarySheet(paperCfg.paperTexture, cupId)
        : null;
    const backgroundLabel = tsResolved
      ? `${cup.props.themeId} / ts:${tsResolved.sheetId}${tsResolved.flipX ? ' (lật)' : ''}`
      : `${cup.props.themeId} / ${paperCfg.paperMode || 'gradient'} (${cup.props.visualDNA?.lightingGobo || 'NONE'})`;

    if (typeof res.footScreenY !== 'number' || Math.abs(res.footScreenY - 960) > 2) {
      throw new Error(`Chân nhân vật ${cupId} lệch y=960: ${res.footScreenY}`);
    }
    if (typeof res.contrastRatio !== 'number' || res.contrastRatio < 4.5) {
      throw new Error(`Tương phản ${cupId} tụt dưới 4.5:1: ${res.contrastRatio}`);
    }

    nhanExports[cupId] = {
      coverFile: res.coverFile,
      pngPath: res.pngPath,
      videosBiaPath: res.videosBiaPath,
      backgroundLabel,
      cupLabelWeight: COVER_NHAN_LAYOUT.cupLabel.fontWeight,
      titleFontWeight: COVER_NHAN_LAYOUT.title.fontWeight,
      brandWeight: COVER_NHAN_LAYOUT.brand.fontWeight,
      titleLines: res.layout.title.lines,
      titleFontSize: res.layout.title.fontSize,
      footScreenY: res.footScreenY,
      contrastRatio: res.contrastRatio,
      warnings: res.warnings,
    };
    console.log(
      `[tq29-nhan] ${cupId} -> nhãn/kênh 300, tiêu đề ${res.layout.title.fontSize}px (400), CR=${res.contrastRatio}:1, footY=${res.footScreenY}, warnings=${res.warnings.length}`
    );
  }

  const eightTiles = [
    ...sevenCups.map((id) => ({
      label: nhanExports[id].coverFile,
      sub: `${nhanExports[id].backgroundLabel} · nhãn/kênh 300 · tiêu đề ${nhanExports[id].titleFontSize}px(400) · CR ${nhanExports[id].contrastRatio}:1`,
      src: toDataUrlPng(nhanExports[id].pngPath),
    })),
    {
      label: 'bia-2-dong (32 thử)',
      sub: `${nhanExports['quote-032'].backgroundLabel} · nhãn/kênh 300 · 62px(400, 2 dòng) · CR ${twoLineRes.contrastRatio}:1`,
      src: toDataUrlPng(twoLinePngPath),
    },
  ];

  // 4. Lưới 8 ô 125×167 & phóng 2×
  console.log('--- 4. Tạo lưới 8 ô 125×167 & phóng 2× trong qa-artifacts-ci/TQ29-bia/ ---');
  const browser = await openBrowser('chrome');
  try {
    const tileW = 125;
    const tileH = 167;
    const gridHtml = `<!doctype html><html><body style="margin:0;padding:20px;background:#111;color:#eee;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:13px;font-weight:600;margin-bottom:10px;">TQ29 — Lưới 8 ô cỡ thật Profile TikTok (125×167 · mặc định chốt Biến thể B: nhãn/kênh 300 · tiêu đề 400)</div>
      <div style="display:grid;grid-template-columns:repeat(4,${tileW}px);gap:6px;background:#000;padding:8px;border-radius:12px;">
        ${eightTiles
          .map(
            (t) => `<div style="position:relative;width:${tileW}px;height:${tileH}px;overflow:hidden;border-radius:4px;">
              <img src="${t.src}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    await renderHtmlScreenshot(
      browser,
      gridHtml,
      4 * tileW + 3 * 6 + 16 + 40,
      2 * tileH + 6 + 16 + 34 + 40,
      path.resolve(ARTIFACT_DIR, 'luoi-8-o-125x167.png')
    );

    const cardW = 300;
    const imgW = cardW - 16;
    const imgH = Math.round((imgW * 1920) / 1080);
    const sheet8Html = `<!doctype html><html><body style="margin:0;padding:20px;background:#efeae0;color:#221c15;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:17px;font-weight:700;margin-bottom:12px;">TQ29 — 8 bìa nhãn hộp trà mặc định mới (CHÉN XX 36px/300 · Tiêu đề 68/62px/400 · TRÀ NGUỘI 22px/300)</div>
      <div style="display:grid;grid-template-columns:repeat(4,${cardW}px);gap:14px;">
        ${eightTiles
          .map(
            (t) => `<div style="background:#fff;padding:8px;border-radius:10px;border:1px solid #d9d0c1;">
              <img src="${t.src}" style="width:${imgW}px;height:${imgH}px;display:block;border-radius:4px;" />
              <div style="margin-top:6px;font-size:12px;font-weight:700;">${t.label}</div>
              <div style="margin-top:2px;font-size:10.5px;color:#5f554b;">${t.sub}</div>
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    await renderHtmlScreenshot(
      browser,
      sheet8Html,
      4 * cardW + 3 * 14 + 40,
      2 * (imgH + 60) + 14 + 36 + 40,
      path.resolve(ARTIFACT_DIR, 'bia-8-chen-2x.png')
    );
  } finally {
    await browser.close({ silent: true });
  }

  fs.writeFileSync(
    path.resolve(ARTIFACT_DIR, 'tq29-summary.json'),
    JSON.stringify(
      {
        defaultWeights: {
          cupLabel: COVER_NHAN_LAYOUT.cupLabel.fontWeight,
          title: COVER_NHAN_LAYOUT.title.fontWeight,
          brand: COVER_NHAN_LAYOUT.brand.fontWeight,
        },
        lonCompatC17: {
          shaBefore: lon17ShaBefore,
          shaAfter: lon17ShaAfter,
          shaMatch: lon17ShaBefore === lon17ShaAfter,
          diffPx: lon17Diff.diffPx,
          totalPx: lon17Diff.totalPx,
        },
        bitExactVideo,
        twoLineCase: {
          lines: twoLineRes.layout.title.lines,
          fontSize: twoLineRes.layout.title.fontSize,
          cupLabelWeight: COVER_NHAN_LAYOUT.cupLabel.fontWeight,
          titleFontWeight: COVER_NHAN_LAYOUT.title.fontWeight,
          brandWeight: COVER_NHAN_LAYOUT.brand.fontWeight,
          footScreenY: twoLineRes.footScreenY,
          contrastRatio: twoLineRes.contrastRatio,
          warnings: twoLineRes.warnings,
        },
        nhanExports,
      },
      null,
      2
    ) + '\n',
    'utf-8'
  );
  console.log('=== TQ29 VERIFY COMPLETE ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('TQ29 Verify FAILED:', err);
  process.exit(1);
});
