/**
 * TQ25 Verification Suite:
 *   npx tsx scripts/tq25-verify.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ25-bia');
const TQ24_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');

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
    renderCupCoverToFile,
    renderCupWithProfileToFile,
  } = await import('../server/renderQueueService.ts');
  const { createStudioApiApp } = await import('../server/index.ts');

  // 1. Đối chứng bit-exact video thường (`coverMode=false`) trên quote-019 & quote-032 ở f=600
  console.log('--- 1. Kiểm tra bit-exact video thường f=600 (quote-019, quote-032) ---');
  const bitExact = {};
  for (const [cupId, beforePngName, prefix] of [
    ['quote-019', 'before-c19-f600.png', 'after-c19'],
    ['quote-032', 'before-c32-f600.png', 'after-c32'],
  ]) {
    const refPng = path.resolve(TQ24_DIR, beforePngName);
    if (!fs.existsSync(refPng)) {
      throw new Error(`Thiếu ảnh đối chứng pre-TQ25: ${refPng}`);
    }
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
    bitExact[cupId] = { shaBefore, shaAfter, diffPx, totalPx };
    console.log(`[bit-exact] ${cupId} f=600 diffPx=${diffPx}/${totalPx}`);
    if (diffPx !== 0) {
      throw new Error(`Bit-exact FAILED cho ${cupId}: diffPx=${diffPx}`);
    }
  }

  // 2. Xuất ảnh bìa thử nghiệm cho các tình huống rìa trước (không đụng bản sạch cuối)
  console.log('--- 2. Kiểm tra các ca biên TQ25 ---');
  const twoLineRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    titleOverride: 'Khỏe tưng công việc',
  });
  const twoLineCopyPath = path.resolve(ARTIFACT_DIR, 'bia-2-dong-khoe-tung-cong-viec.png');
  fs.copyFileSync(twoLineRes.pngPath, twoLineCopyPath);
  if (twoLineRes.layout.title.lines.length !== 2) {
    throw new Error(
      `Kỳ vọng "Khỏe tưng công việc" gãy 2 dòng, nhận ${JSON.stringify(twoLineRes.layout.title.lines)}`
    );
  }
  console.log('[edge-2lines] lines=', twoLineRes.layout.title.lines, 'fontSize=', twoLineRes.layout.title.fontSize);

  const veryLongRes = await renderCupCoverToFile({
    cupId: 'quote-032',
    titleOverride:
      'Một buổi chiều ngồi uống chén trà nguội ngắt bên hiên nhà nghe tiếng mưa rơi tí tách suốt cả ngày dài',
  });
  const longCopyPath = path.resolve(ARTIFACT_DIR, 'bia-canh-bao-title-dai.png');
  fs.copyFileSync(veryLongRes.pngPath, longCopyPath);
  if (veryLongRes.layout.title.fontSize !== 88 || veryLongRes.warnings.length === 0) {
    throw new Error(`Kỳ vọng cảnh báo sàn 88px cho title dài: ${JSON.stringify(veryLongRes)}`);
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
  let emptyTitleErrorMsg = '';
  try {
    await renderCupCoverToFile({
      cupId: 'quote-032',
      titleOverride: '   ',
    });
  } catch (err) {
    emptyTitleBlocked = true;
    emptyTitleErrorMsg = err instanceof Error ? err.message : String(err);
  }
  if (!emptyTitleBlocked) {
    throw new Error('Kỳ vọng chặn lỗi khi thiếu tiêu đề');
  }
  console.log('[edge-emptyTitle] blocked:', emptyTitleErrorMsg);

  // 3. Xuất ảnh bìa thật cho 5 Chén: 15, 17, 19, 21, 32
  console.log('--- 3. Xuất ảnh bìa chuẩn cho 5 Chén (15, 17, 19, 21, 32) ---');
  const fiveCups = ['quote-015', 'quote-017', 'quote-019', 'quote-021', 'quote-032'];
  const coverExports = {};
  for (const cupId of fiveCups) {
    const res = await renderCupCoverToFile({ cupId });
    const outFiles = fs.readdirSync(path.dirname(res.pngPath));
    const hasLegacyCover = outFiles.some((f) => f.endsWith('-cover.png'));
    if (hasLegacyCover) {
      throw new Error(`Tồn tại file -cover.png cấm trong ${path.dirname(res.pngPath)}`);
    }
    const meta = JSON.parse(fs.readFileSync(res.metadataPath, 'utf-8'));
    if (!meta.coverFile || typeof meta.coverFrame !== 'number' || !meta.coverSafeZone) {
      throw new Error(`metadata.json thiếu trường bìa cho ${cupId}`);
    }
    coverExports[cupId] = {
      coverFile: res.coverFile,
      pngPath: res.pngPath,
      videosBiaPath: res.videosBiaPath,
      coverFrame: res.coverFrame,
      pivotFrame: res.pivotFrame,
      warnings: res.warnings,
      titleLines: res.layout.title.lines,
      titleFontSize: res.layout.title.fontSize,
      stageScale: res.layout.stage.scale,
      stageScreenBBox: res.layout.stage.screenBBox,
      cupLabelBBox: res.layout.cupLabel.bbox,
      titleBBox: res.layout.title.bbox,
    };
    console.log(
      `[bia] ${cupId} -> ${res.coverFile} (${res.coverFrame}f/${res.pivotFrame}f), scale=${res.layout.stage.scale}, titleSize=${res.layout.title.fontSize}px, lines=${JSON.stringify(res.layout.title.lines)}`
    );
  }

  // 4. Tạo 3 ảnh tổng hợp + ảnh chụp nút Studio UI bằng Headless Chromium
  console.log('--- 4. Tạo 3 ảnh lưới / crop + chụp nút Xuất bìa Studio UI ---');
  const browser = await openBrowser('chrome');
  try {
    const gridTiles = [
      ...fiveCups.map((id) => ({
        label: coverExports[id].coverFile,
        src: toDataUrlPng(coverExports[id].pngPath),
      })),
      {
        label: 'bia-2-dong (test)',
        src: toDataUrlPng(twoLineCopyPath),
      },
    ];

    // 4a. Lưới 6 ô cỡ thật TikTok profile 125x167
    const tileW = 125;
    const tileH = 167;
    const gridHtml = `<!doctype html><html><body style="margin:0;padding:24px;background:#111;color:#eee;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:13px;font-weight:600;margin-bottom:12px;">Mô phỏng lưới 6 ô Profile TikTok (125×167 · tỷ lệ 3:4 giữa 9:16)</div>
      <div style="display:grid;grid-template-columns:repeat(3,${tileW}px);gap:6px;background:#000;padding:8px;border-radius:12px;">
        ${gridTiles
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
      3 * tileW + 12 + 16 + 48,
      2 * tileH + 6 + 16 + 34 + 48,
      path.resolve(ARTIFACT_DIR, 'luoi-6-o-125x167.png')
    );

    // 4b. Tờ so sánh 5 chén cỡ lớn 3x
    const cardW = 324;
    const cardH = 576;
    const sheet5Html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f4efe6;color:#221c15;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:18px;font-weight:700;margin-bottom:14px;">Ảnh bìa 5 Chén thật (15, 17, 19, 21, 32) + mẫu 2 dòng "Khỏe tưng công việc"</div>
      <div style="display:grid;grid-template-columns:repeat(3,${cardW}px);gap:18px;">
        ${gridTiles
          .map(
            (t) => `<div style="background:#fff;padding:8px;border-radius:10px;border:1px solid #d9d0c1;">
              <img src="${t.src}" style="width:${cardW - 16}px;height:${Math.round(((cardW - 16) * 1920) / 1080)}px;display:block;border-radius:4px;" />
              <div style="margin-top:6px;font-size:12px;font-weight:600;text-align:center;">${t.label}</div>
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    await renderHtmlScreenshot(
      browser,
      sheet5Html,
      3 * cardW + 2 * 18 + 48,
      2 * cardH + 18 + 38 + 48,
      path.resolve(ARTIFACT_DIR, 'bia-5-chen-3x.png')
    );

    // 4c. Ảnh chồng khung cắt 3:4 (240..1680) và 1:1 (420..1500) trên cả 5 chén + 2 dòng
    const scaleCrop = 0.28; // 1080*0.28 = 302.4px, 1920*0.28 = 537.6px
    const cw = Math.round(1080 * scaleCrop);
    const ch = Math.round(1920 * scaleCrop);
    const cropHtml = `<!doctype html><html><body style="margin:0;padding:24px;background:#1e1b18;color:#f7f3eb;font-family:system-ui,sans-serif;display:inline-block;">
      <div style="font-size:16px;font-weight:700;margin-bottom:12px;">Kiểm tra khung an toàn 3:4 (viền xanh X:34..1046 Y:240..1680) & 1:1 (viền vàng Y:420..1500)</div>
      <div style="display:grid;grid-template-columns:repeat(3,${cw}px);gap:16px;">
        ${gridTiles
          .map(
            (t) => `<div style="position:relative;width:${cw}px;height:${ch}px;border:1px solid #555;">
              <img src="${t.src}" style="width:${cw}px;height:${ch}px;display:block;" />
              <div style="position:absolute;left:${Math.round(34 * scaleCrop)}px;top:${Math.round(240 * scaleCrop)}px;width:${Math.round(1012 * scaleCrop)}px;height:${Math.round(1440 * scaleCrop)}px;border:2px dashed #22c55e;box-sizing:border-box;"></div>
              <div style="position:absolute;left:${Math.round(34 * scaleCrop)}px;top:${Math.round(420 * scaleCrop)}px;width:${Math.round(1012 * scaleCrop)}px;height:${Math.round(1080 * scaleCrop)}px;border:2px dotted #f59e0b;box-sizing:border-box;"></div>
              <div style="position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,0.7);color:#fff;font-size:11px;padding:2px 6px;border-radius:4px;">${t.label}</div>
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    await renderHtmlScreenshot(
      browser,
      cropHtml,
      3 * cw + 2 * 16 + 48,
      2 * ch + 16 + 34 + 48,
      path.resolve(ARTIFACT_DIR, 'bia-vung-cat-34-11.png')
    );

    // 4d. Chụp thật Studio UI nút "Xuất bìa"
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
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
      await page.setViewport({ width: 1440, height: 1080, deviceScaleFactor: 1 });
      await page.goto({ url: `${baseUrl}/`, timeout: 30000 });
      await page.evaluate(async () => {
        for (let i = 0; i < 80; i++) {
          const btn = document.querySelector('[data-testid="export-cover-btn"]');
          if (btn) break;
          await new Promise((r) => setTimeout(r, 150));
        }
        const nodes = Array.from(document.querySelectorAll('button, div, span'));
        const cup32El = nodes.find((el) => /Chén\s*32|quote-032/i.test(el.textContent || ''));
        if (cup32El) {
          (cup32El.closest('button') || cup32El).dispatchEvent(
            new MouseEvent('click', { bubbles: true })
          );
          await new Promise((r) => setTimeout(r, 400));
        }
        const exportBtn = document.querySelector('[data-testid="export-cover-btn"]');
        if (!exportBtn) {
          throw new Error('Không tìm thấy [data-testid="export-cover-btn"]');
        }
        exportBtn.scrollIntoView({ block: 'center' });
        await new Promise((r) => setTimeout(r, 150));
        exportBtn.click();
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
      fs.writeFileSync(path.resolve(ARTIFACT_DIR, 'studio-nut-xuat-bia.png'), studioShotBuf);
      await page.close();
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await browser.close({ silent: true });
  }

  const summary = {
    bitExact,
    edgeCases: {
      twoLines: {
        lines: twoLineRes.layout.title.lines,
        fontSize: twoLineRes.layout.title.fontSize,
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
        error: emptyTitleErrorMsg,
      },
    },
    coverExports,
  };
  fs.writeFileSync(
    path.resolve(ARTIFACT_DIR, 'tq25-summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
    'utf-8'
  );
  console.log('=== TQ25 VERIFY COMPLETE ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('TQ25 Verify FAILED:', err);
  process.exit(1);
});
