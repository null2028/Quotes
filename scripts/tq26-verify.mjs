/**
 * TQ26 Verification Suite:
 *   npx tsx scripts/tq26-verify.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ26-bia');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');
const VIDEOS_BIA_DIR = path.resolve(ROOT, 'videos/bia');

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
  const { resolveTsLibrarySheet } = await import('../src/theme/paperLibrary.ts');
  const { createStudioApiApp } = await import('../server/index.ts');

  const cupsById = new Map(loadCups().map((c) => [c.id, c]));

  // 1. Ghi nhận SHA256 của bìa TQ25 ('lon') Chén 17 & 32 rồi xuất lại coverStyle='lon' kiểm tra khớp 100%
  console.log('--- 1. Đối chứng coverStyle="lon" với bìa TQ25 hiện có (17, 32) ---');
  const lonCompat = {};
  for (const [cupId, fileName] of [
    ['quote-017', 'chen-17-bia.png'],
    ['quote-032', 'chen-32-bia.png'],
  ]) {
    const prevPath = path.resolve(VIDEOS_BIA_DIR, fileName);
    if (!fs.existsSync(prevPath)) {
      throw new Error(`Thiếu file bìa TQ25 trước test: ${prevPath}`);
    }
    const prevBuf = fs.readFileSync(prevPath);
    const prevBackupPath = path.resolve(ARTIFACT_DIR, `tq25-${fileName}`);
    fs.writeFileSync(prevBackupPath, prevBuf);
    const shaBefore = sha256File(prevBackupPath);

    const lonRes = await renderCupCoverToFile({
      cupId,
      coverStyle: 'lon',
    });
    const shaAfter = sha256File(lonRes.pngPath);
    const { diffPx, totalPx } = diffPngPixels(prevBackupPath, lonRes.pngPath);
    lonCompat[cupId] = {
      shaBefore,
      shaAfter,
      shaMatch: shaBefore === shaAfter,
      diffPx,
      totalPx,
    };
    console.log(`[lon-compat] ${cupId} shaMatch=${shaBefore === shaAfter} diffPx=${diffPx}/${totalPx}`);
    if (diffPx !== 0) {
      throw new Error(`coverStyle="lon" lệch pixel TQ25 cho ${cupId}: diffPx=${diffPx}`);
    }
  }

  // 2. Đối chứng bit-exact video thường (`coverMode=false`) trên quote-019 & quote-032 ở f=600
  console.log('--- 2. Kiểm tra bit-exact video thường f=600 (quote-019, quote-032) ---');
  const bitExactVideo = {};
  for (const [cupId, beforePngName, prefix] of [
    ['quote-019', 'before-c19-f600.png', 'after-c19'],
    ['quote-032', 'before-c32-f600.png', 'after-c32'],
  ]) {
    const refPng = path.resolve(TQ24_DIR, beforePngName);
    const mp4 = path.resolve(ARTIFACT_DIR, `${prefix}.mp4`);
    const meta = path.resolve(ARTIFACT_DIR, `${prefix}-metadata.json`);
    const f600Png = path.resolve(ARTIFACT_DIR, `${prefix}-f600.png`);
    await renderCupWithProfileToFile({
      cupId,
      outVideoPath: mp4,
      outMetaPath: meta,
    });
    const shaAfter = extractFrameF600(mp4, f600Png);
    const shaBefore = sha256File(refPng);
    const { diffPx, totalPx } = diffPngPixels(refPng, f600Png);
    bitExactVideo[cupId] = { shaBefore, shaAfter, diffPx, totalPx };
    console.log(`[bit-exact-video] ${cupId} f=600 diffPx=${diffPx}/${totalPx}`);
    if (diffPx !== 0) {
      throw new Error(`Bit-exact video FAILED cho ${cupId}: diffPx=${diffPx}`);
    }
  }

  // 3. Thử các ca biên trên quote-032 với mặc định TQ26 ('nhan')
  console.log('--- 3. Kiểm tra ca biên TQ26 (2 dòng, tiêu đề dài -> sàn 80px, thiếu title chặn) ---');
  const twoLineRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    titleOverride: 'Khỏe tưng công việc',
  });
  const twoLinePngPath = path.resolve(ARTIFACT_DIR, 'bia-2-dong-khoe-tung-cong-viec.png');
  fs.copyFileSync(twoLineRes.pngPath, twoLinePngPath);
  if (twoLineRes.layout.title.lines.length !== 2 || twoLineRes.layout.title.fontSize !== 92) {
    throw new Error(`Kỳ vọng 2 dòng @92px cho "Khỏe tưng công việc", nhận: ${JSON.stringify(twoLineRes.layout.title)}`);
  }

  const veryLongRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    titleOverride:
      'Một buổi chiều ngồi uống chén trà nguội ngắt bên hiên nhà nghe tiếng mưa rơi tí tách suốt cả ngày dài',
  });
  const veryLongPngPath = path.resolve(ARTIFACT_DIR, 'bia-canh-bao-title-dai.png');
  fs.copyFileSync(veryLongRes.pngPath, veryLongPngPath);
  if (veryLongRes.layout.title.fontSize !== 80 || veryLongRes.warnings.length === 0) {
    throw new Error(`Kỳ vọng cảnh báo vàng sàn 80px cho title rất dài: ${JSON.stringify(veryLongRes)}`);
  }
  console.log('[edge-longTitle] warnings=', veryLongRes.warnings);

  const lateFrameRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    coverFrame: 460,
  });
  if (lateFrameRes.warnings.length === 0) {
    throw new Error('Kỳ vọng cảnh báo vàng khi coverFrame >= pivotFrame');
  }
  console.log('[edge-afterPivot] warnings=', lateFrameRes.warnings);

  let emptyTitleBlocked = false;
  let emptyTitleError = '';
  try {
    await renderCupCoverToFile({
      cupId: 'quote-032',
      titleOverride: '   ',
    });
  } catch (err) {
    emptyTitleBlocked = true;
    emptyTitleError = err instanceof Error ? err.message : String(err);
  }
  if (!emptyTitleBlocked) {
    throw new Error('Kỳ vọng chặn cứng khi thiếu title');
  }

  // 4. Xuất bìa mặc định ('nhan') cho 7 Chén thật đa dạng nền + ca 2 dòng (8 mẫu)
  console.log('--- 4. Xuất bìa kiểu "nhan" (mặc định) cho 7 Chén thật (8 mẫu tổng) ---');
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
      throw new Error(`Chân nhân vật ${cupId} sai y=960: footScreenY=${res.footScreenY}`);
    }
    const f = res.layout.nhanFrame;
    if (!f || f.left !== 80 || f.right !== 1000 || f.top !== 470 || f.bottom !== 1450) {
      throw new Error(`Khung nhãn ${cupId} sai thông số 80..1000 / 470..1450: ${JSON.stringify(f)}`);
    }

    nhanExports[cupId] = {
      coverFile: res.coverFile,
      coverStyle: res.coverStyle,
      pngPath: res.pngPath,
      videosBiaPath: res.videosBiaPath,
      themeId: cup.props.themeId,
      backgroundLabel,
      coverFrame: res.coverFrame,
      pivotFrame: res.pivotFrame,
      footScreenY: res.footScreenY,
      stageScale: res.layout.stage.scale,
      titleLines: res.layout.title.lines,
      titleFontSize: res.layout.title.fontSize,
      contrastRatio: res.contrastRatio,
      warnings: res.warnings,
    };
    console.log(
      `[nhan] ${cupId} (${backgroundLabel}) -> ${res.coverFile}, title=${JSON.stringify(res.layout.title.lines)} @${res.layout.title.fontSize}px, footY=${res.footScreenY}, CR=${res.contrastRatio}:1`
    );
  }

  // Thêm mẫu thứ 8 ("KHỎE TƯNG CÔNG VIỆC" 2 dòng) vào bảng tổng hợp 8 ô
  const twoLineBgLabel = nhanExports['quote-032'].backgroundLabel + ' · thử 2 dòng';
  const eightTiles = [
    ...sevenCups.map((id) => ({
      id,
      label: nhanExports[id].coverFile,
      sub: `${nhanExports[id].backgroundLabel} · ${nhanExports[id].titleFontSize}px · CR ${nhanExports[id].contrastRatio}:1 · footY=${nhanExports[id].footScreenY}`,
      src: toDataUrlPng(nhanExports[id].pngPath),
    })),
    {
      id: 'quote-032-2lines',
      label: 'bia-2-dong (32 thử)',
      sub: `${twoLineBgLabel} · ${twoLineRes.layout.title.fontSize}px · CR ${twoLineRes.contrastRatio}:1 · footY=${twoLineRes.footScreenY}`,
      src: toDataUrlPng(twoLinePngPath),
    },
  ];

  // 5. Tạo 3 ảnh ghép & chụp nút Kiểu bìa / Xuất bìa Studio UI
  console.log('--- 5. Tạo tờ 8 ô 125×167, phóng 2x, vùng cắt 3:4 & 1:1, Studio UI ---');
  const browser = await openBrowser('chrome');
  try {
    // 5a. Lưới 8 ô cỡ thật 125×167
    const tileW = 125;
    const tileH = 167;
    const gridHtml = `<!doctype html><html><body style="margin:0;padding:20px;background:#111;color:#eee;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:13px;font-weight:600;margin-bottom:10px;">Lưới 8 ô cỡ thật Profile TikTok (125×167 · mặc định Kiểu bìa Nhãn hộp trà TQ26)</div>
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

    // 5b. Tờ 8 bìa phóng 2× (4 cột × 2 hàng)
    const cardW = 300;
    const imgW = cardW - 16;
    const imgH = Math.round((imgW * 1920) / 1080);
    const sheet8Html = `<!doctype html><html><body style="margin:0;padding:20px;background:#efeae0;color:#221c15;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:17px;font-weight:700;margin-bottom:12px;">TQ26 — 8 bìa "nhãn hộp trà" đủ loại nền (ts*, p5/xám, gobo cửa sổ, tối ấm WARM_NOIR, 2 dòng)</div>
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

    // 5c. Lớp phủ vùng cắt 3:4 (240..1680) và 1:1 (420..1500) trên cả 8 mẫu
    const scaleCrop = 0.25;
    const cw = Math.round(1080 * scaleCrop);
    const ch = Math.round(1920 * scaleCrop);
    const cropHtml = `<!doctype html><html><body style="margin:0;padding:20px;background:#1e1b18;color:#f7f3eb;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:15px;font-weight:700;margin-bottom:12px;">Khung cắt an toàn 3:4 (viền xanh X:34..1046 Y:240..1680) & 1:1 (viền vàng Y:420..1500) — Khung nhãn x80..1000 y470..1450 nằm lọt 100% trong cả hai</div>
      <div style="display:grid;grid-template-columns:repeat(4,${cw}px);gap:14px;">
        ${eightTiles
          .map(
            (t) => `<div style="position:relative;width:${cw}px;height:${ch}px;border:1px solid #555;">
              <img src="${t.src}" style="width:${cw}px;height:${ch}px;display:block;" />
              <div style="position:absolute;left:${Math.round(34 * scaleCrop)}px;top:${Math.round(240 * scaleCrop)}px;width:${Math.round(1012 * scaleCrop)}px;height:${Math.round(1440 * scaleCrop)}px;border:2px dashed #22c55e;box-sizing:border-box;"></div>
              <div style="position:absolute;left:${Math.round(34 * scaleCrop)}px;top:${Math.round(420 * scaleCrop)}px;width:${Math.round(1012 * scaleCrop)}px;height:${Math.round(1080 * scaleCrop)}px;border:2px dotted #f59e0b;box-sizing:border-box;"></div>
              <div style="position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,0.75);color:#fff;font-size:10.5px;padding:2px 5px;border-radius:4px;">${t.label}</div>
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    await renderHtmlScreenshot(
      browser,
      cropHtml,
      4 * cw + 3 * 14 + 40,
      2 * ch + 14 + 34 + 40,
      path.resolve(ARTIFACT_DIR, 'bia-vung-cat-34-11.png')
    );

    // 5d. Chụp Studio UI với ô chọn "Kiểu bìa" cạnh nút "Xuất bìa"
    const app = createStudioApiApp();
    const distStudio = path.resolve(ROOT, 'dist-studio');
    const expressMod = (await import('express')).default;
    app.use(expressMod.static(distStudio));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distStudio, 'index.html'));
    });
    const server = await new Promise((resolve) => {
      const s = http.createServer(app);
      s.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
      await page.setViewport({ width: 1440, height: 1080, deviceScaleFactor: 1 });
      await page.goto({ url: `http://127.0.0.1:${port}/`, timeout: 30000 });
      await page.evaluate(async () => {
        for (let i = 0; i < 80; i++) {
          if (
            document.querySelector('[data-testid="cover-style-select"]') &&
            document.querySelector('[data-testid="export-cover-btn"]')
          ) {
            break;
          }
          await new Promise((r) => setTimeout(r, 150));
        }
        const btn = document.querySelector('[data-testid="export-cover-btn"]');
        const sel = document.querySelector('[data-testid="cover-style-select"]');
        if (!btn || !sel) {
          throw new Error('Thiếu cover-style-select hoặc export-cover-btn trên Studio UI');
        }
        btn.scrollIntoView({ block: 'center' });
        await new Promise((r) => setTimeout(r, 150));
        btn.click();
        for (let i = 0; i < 400; i++) {
          const dl = document.querySelector('a[href*="chen-"][href*="-bia.png"]');
          if (dl) {
            await new Promise((r) => setTimeout(r, 200));
            return;
          }
          await new Promise((r) => setTimeout(r, 150));
        }
        throw new Error('Timeout chờ kết quả Xuất bìa trong Studio UI');
      });
      const studioShotBuf = await captureCdpPng(page);
      fs.writeFileSync(path.resolve(ARTIFACT_DIR, 'studio-kieu-bia.png'), studioShotBuf);
      await page.close();
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    lonCompat,
    bitExactVideo,
    edgeCases: {
      twoLines: {
        lines: twoLineRes.layout.title.lines,
        fontSize: twoLineRes.layout.title.fontSize,
        footScreenY: twoLineRes.footScreenY,
        contrastRatio: twoLineRes.contrastRatio,
        warnings: twoLineRes.warnings,
      },
      veryLongTitle: {
        fontSize: veryLongRes.layout.title.fontSize,
        overflowedFloor: veryLongRes.layout.title.overflowedFloor,
        warnings: veryLongRes.warnings,
      },
      afterPivot: {
        coverFrame: lateFrameRes.coverFrame,
        pivotFrame: lateFrameRes.pivotFrame,
        warnings: lateFrameRes.warnings,
      },
      emptyTitleBlocked: {
        blocked: emptyTitleBlocked,
        error: emptyTitleError,
      },
    },
    nhanExports,
  };
  fs.writeFileSync(
    path.resolve(ARTIFACT_DIR, 'tq26-summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
    'utf-8'
  );
  console.log('=== TQ26 VERIFY COMPLETE ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('TQ26 Verify FAILED:', err);
  process.exit(1);
});
