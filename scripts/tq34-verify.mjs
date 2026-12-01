/**
 * TQ34 Verification Suite ("Tự dùng nhạc lần trước cho Chén mới" — mặc định BẬT):
 *   (a) Bỏ tick: mở Chén mới (draft, quote-039) -> KHÔNG tự áp nhạc.
 *   (b) Mặc định (khoá tn.bgm.autoReuse chưa đặt = BẬT): mở Chén 39 chưa render -> tự áp đủ 4 trường + dòng "tự áp từ lần trước · bấm 'Không dùng nhạc' để gỡ".
 *   (c) Mở Chén đã render (completed, quote-017): KHÔNG tự áp.
 *   (d) Bấm "Không dùng nhạc" ở Chén 39 -> rời sang Chén khác rồi quay lại Chén 39: KHÔNG tự áp lại (optOutCups).
 *   (e) Tải lại trang: ô tick vẫn BẬT.
 *   (f) Đổi tên file trong nhac-nen/ -> mở Chén 32 (draft): KHÔNG áp, KHÔNG báo lỗi.
 *   (g) Xuất thử Chén 39 sạch vs tự áp nhạc -> ra cả bản sạch lẫn (nhac).mp4; bản sạch giữ nguyên diffPx=0.
 *
 * Chạy: npx tsx scripts/tq34-verify.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ34-tu-dung-nhac');
const NHAC_NEN_DIR = path.resolve(ROOT, 'nhac-nen');
const TOUCHED_CUPS = ['quote-017', 'quote-010', 'quote-032', 'quote-039'];

const FRAME_W = 1080;
const FRAME_H = 1920;
const PIXEL_COUNT = FRAME_W * FRAME_H;

function discoverVerifyTrackNames() {
  const files = fs.existsSync(NHAC_NEN_DIR)
    ? fs
        .readdirSync(NHAC_NEN_DIR)
        .filter((f) => !f.startsWith('.') && /\.(mp3|wav|m4a)$/i.test(f))
        .sort()
    : [];
  if (files.length === 0) {
    throw new Error(`Không tìm thấy file nhạc hợp lệ trong ${NHAC_NEN_DIR}`);
  }
  const trackFile = files[0];
  const ext = path.extname(trackFile);
  const base = path.basename(trackFile, ext);
  return {
    trackFile,
    renamedTrackFile: `${base}-tmp-renamed${ext}`,
  };
}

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

function extractFrameF600(mp4Path, outPngPath) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  execFileSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-ss', '10.000', '-i', mp4Path, '-vframes', '1', outPngPath],
    { env }
  );
  return crypto.createHash('sha256').update(fs.readFileSync(outPngPath)).digest('hex');
}

function diffPngPixels(pathA, pathB) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  const dec = (p) =>
    execFileSync(
      ffmpegBin,
      ['-v', 'error', '-i', p, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { maxBuffer: PIXEL_COUNT * 3 + 2 * 1024 * 1024, env }
    );
  const a = dec(pathA);
  const b = dec(pathB);
  let diffPx = 0;
  for (let i = 0; i < PIXEL_COUNT; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: PIXEL_COUNT };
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

function toDataUrlPng(filePath) {
  return `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`;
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

async function waitForSelector(page, selector, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await page.evaluate((sel) => Boolean(document.querySelector(sel)), selector);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Timeout waiting for selector: ${selector}`);
}

async function selectCupInSidebar(page, { cupNumber, titleText, archived }) {
  const clickedText = await page.evaluate(
    async ({ num, title, isArch }) => {
      const tabSel = isArch ? '[data-testid="tab-archived"]' : '[data-testid="tab-working"]';
      const tabBtn = document.querySelector(tabSel);
      if (!tabBtn) throw new Error(`Missing tab ${tabSel}`);
      tabBtn.click();
      await new Promise((r) => setTimeout(r, 150));
      const numLabel = `CHÉN ${num} `;
      for (let i = 0; i < 60; i++) {
        const cards = Array.from(document.querySelectorAll('[class*="cursor-pointer"]'));
        const match = cards.find((el) => {
          const txt = el.textContent || '';
          return el.classList.contains('rounded-xl') && txt.includes(numLabel) && txt.includes(title);
        });
        if (match) {
          match.scrollIntoView({ block: 'center' });
          match.click();
          await new Promise((r) => setTimeout(r, 350));
          return (match.textContent || '').slice(0, 60);
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error(`Cup not found in sidebar: CHÉN ${num} — ${title} (archived=${isArch})`);
    },
    { num: cupNumber, title: titleText, isArch: archived }
  );
  console.log(`   [sidebar] clicked: ${clickedText}`);
  await waitForSelector(page, '[data-testid="bgm-track-select"]');
}

async function scrollMusicCardToView(page) {
  return page.evaluate(async () => {
    const sel = document.querySelector('[data-testid="bgm-track-select"]');
    const card = sel?.closest('.pt-2\\.5') ?? sel?.parentElement?.parentElement;
    if (!card) throw new Error('Music block container not found');
    card.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 220));
    const rect = card.getBoundingClientRect();
    return {
      x: Math.max(0, Math.floor(rect.left - 12)),
      y: Math.max(0, Math.floor(rect.top - 12)),
      width: Math.min(1400, Math.ceil(rect.width + 24)),
      height: Math.min(900, Math.ceil(rect.height + 24)),
    };
  });
}

function setCupDraftOnDisk(cupId) {
  const cupPath = path.resolve(ROOT, `data/cups/${cupId}.json`);
  const d = JSON.parse(fs.readFileSync(cupPath, 'utf-8'));
  d.status = 'draft';
  if (d.props?.bgm) {
    const {
      trackFile: _f,
      trackStartSec: _s,
      trackGainDb: _g,
      trackMode: _m,
      ...restBgm
    } = d.props.bgm;
    d.props.bgm = restBgm;
  }
  fs.writeFileSync(cupPath, JSON.stringify(d, null, 2) + '\n', 'utf-8');
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const { trackFile: TRACK_FILE, renamedTrackFile: RENAMED_TRACK_FILE } = discoverVerifyTrackNames();
  const trackOrigPath = path.resolve(NHAC_NEN_DIR, TRACK_FILE);
  const trackRenamedPath = path.resolve(NHAC_NEN_DIR, RENAMED_TRACK_FILE);

  const cupBackups = new Map();
  for (const cupId of TOUCHED_CUPS) {
    const cupPath = path.resolve(ROOT, `data/cups/${cupId}.json`);
    if (fs.existsSync(cupPath)) {
      cupBackups.set(cupPath, fs.readFileSync(cupPath, 'utf-8'));
    }
  }

  // Bảo đảm quote-039 và quote-032 ở trạng thái 'draft' trong phiên kiểm thử UI, giữ quote-017 'completed'
  setCupDraftOnDisk('quote-039');
  setCupDraftOnDisk('quote-032');

  const { createStudioApiApp } = await import('../server/index.ts');
  const { resolveCupExportFileName, renderCupWithProfileToFile } = await import(
    '../server/renderQueueService.ts'
  );

  const distStudio = path.resolve(ROOT, 'dist-studio');
  if (!fs.existsSync(path.resolve(distStudio, 'index.html'))) {
    throw new Error('dist-studio/index.html chưa build. Chạy npm run ui:build trước.');
  }

  const app = createStudioApiApp();
  app.use(express.static(distStudio));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(distStudio, 'index.html'));
  });
  const server = await new Promise((resolve) => {
    const s = http.createServer(app);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/`;

  const browser = await openBrowser('chrome');
  const stepShots = {};
  let summaryData = {};

  try {
    const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
    await page.setViewport({ width: 1440, height: 1020, deviceScaleFactor: 1 });
    await page.goto({ url: baseUrl, timeout: 30000 });
    await waitForSelector(page, '[data-testid="bgm-track-select"]');

    // Seed lựa chọn cuối + xoá khoá autoReuse & optOutCups để thử đúng trạng thái mặc định ban đầu
    const seededChoice = {
      trackFile: TRACK_FILE,
      trackMode: 'MIX',
      trackStartSec: 2.5,
      trackGainDb: -14,
    };
    await page.evaluate((choice) => {
      window.localStorage.setItem('tn.bgm.lastChoice', JSON.stringify(choice));
      window.localStorage.setItem('tn.bgm.autoReuse', '0');
      window.localStorage.removeItem('tn.bgm.optOutCups');
    }, seededChoice);

    // (a) Bỏ tick ('0'): mở Chén mới chưa render (quote-039) -> KHÔNG tự áp nhạc
    console.log('--- (a) Bỏ tick tự dùng lại: mở Chén 39 mới (draft) -> KHÔNG có nhạc ---');
    await page.goto({ url: baseUrl, timeout: 30000 });
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: false });
    await waitForSelector(page, '[data-testid="bgm-auto-reuse-checkbox"]');
    const stepAState = await page.evaluate(() => ({
      autoChecked: Boolean(document.querySelector('[data-testid="bgm-auto-reuse-checkbox"]')?.checked),
      autoReuseRaw: window.localStorage.getItem('tn.bgm.autoReuse'),
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      reuseVisible: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
    }));
    if (stepAState.autoChecked || stepAState.autoReuseRaw !== '0' || stepAState.selectVal !== '' || !stepAState.reuseVisible) {
      throw new Error(`Step (a) sai: ${JSON.stringify(stepAState)}`);
    }
    stepShots.a = path.resolve(ARTIFACT_DIR, 'step-a-bo-tick.png');
    fs.writeFileSync(stepShots.a, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // (b) Mặc định (xoá tn.bgm.autoReuse -> coi như BẬT '1'): mở Chén 39 chưa render -> tự áp đủ 4 trường + dòng 'tự áp'
    console.log('--- (b) Mặc định BẬT (chưa đặt khoá autoReuse): mở Chén 39 -> tự áp đủ 4 trường + dòng tự áp ---');
    await page.evaluate(() => {
      window.localStorage.removeItem('tn.bgm.autoReuse');
      window.localStorage.removeItem('tn.bgm.optOutCups');
    });
    await page.goto({ url: baseUrl, timeout: 30000 });
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: false });
    await waitForSelector(page, '[data-testid="bgm-auto-applied-note"]');
    await new Promise((r) => setTimeout(r, 700));
    const stepBState = await page.evaluate(() => ({
      autoChecked: Boolean(document.querySelector('[data-testid="bgm-auto-reuse-checkbox"]')?.checked),
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      mixActive: document.querySelector('[data-testid="bgm-mode-MIX"]')?.className.includes('bg-tea-accent'),
      startVal: document.querySelector('[data-testid="bgm-start-input"]')?.value,
      gainVal: document.querySelector('[data-testid="bgm-gain-input"]')?.value,
      autoNoteText: document.querySelector('[data-testid="bgm-auto-applied-note"]')?.textContent?.trim(),
    }));
    if (
      !stepBState.autoChecked ||
      stepBState.selectVal !== TRACK_FILE ||
      !stepBState.mixActive ||
      stepBState.startVal !== '2.5' ||
      stepBState.gainVal !== '-14' ||
      !stepBState.autoNoteText?.includes('tự áp từ lần trước')
    ) {
      throw new Error(`Step (b) sai: ${JSON.stringify(stepBState)}`);
    }
    stepShots.b = path.resolve(ARTIFACT_DIR, 'step-b-mac-dinh-tu-ap.png');
    fs.writeFileSync(stepShots.b, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // (c) Mở Chén đã render xong (completed, quote-017): KHÔNG tự áp
    console.log('--- (c) Chén đã render (quote-017, completed): KHÔNG tự áp ---');
    await selectCupInSidebar(page, { cupNumber: 17, titleText: 'Cập nhật', archived: true });
    const stepCState = await page.evaluate(() => ({
      autoChecked: Boolean(document.querySelector('[data-testid="bgm-auto-reuse-checkbox"]')?.checked),
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      reuseVisible: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
    }));
    if (!stepCState.autoChecked || stepCState.selectVal !== '' || !stepCState.reuseVisible) {
      throw new Error(`Step (c) Chén completed bị tự áp sai: ${JSON.stringify(stepCState)}`);
    }
    stepShots.c = path.resolve(ARTIFACT_DIR, 'step-c-chen-da-render-khong-ap.png');
    fs.writeFileSync(stepShots.c, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // (d) Bấm "Không dùng nhạc" ở Chén 39 -> rời sang Chén khác -> quay lại Chén 39: KHÔNG áp lại
    console.log('--- (d) Bấm "Không dùng nhạc" ở Chén 39, rời rồi quay lại: KHÔNG áp lại ---');
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: false });
    await waitForSelector(page, '[data-testid="bgm-track-clear"]');
    await page.evaluate(async () => {
      document.querySelector('[data-testid="bgm-track-clear"]')?.click();
      await new Promise((r) => setTimeout(r, 800));
    });
    await selectCupInSidebar(page, { cupNumber: 10, titleText: 'Người nhà', archived: true });
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: false });
    await new Promise((r) => setTimeout(r, 300));
    const stepDState = await page.evaluate(() => ({
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      optOutRaw: window.localStorage.getItem('tn.bgm.optOutCups'),
      reuseVisible: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
    }));
    if (stepDState.selectVal !== '' || !stepDState.optOutRaw?.includes('quote-039') || !stepDState.reuseVisible) {
      throw new Error(`Step (d) opt-out không giữ được: ${JSON.stringify(stepDState)}`);
    }
    stepShots.d = path.resolve(ARTIFACT_DIR, 'step-d-go-nhac-khong-ap-lai.png');
    fs.writeFileSync(stepShots.d, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // (e) Tải lại trang: ô tick vẫn BẬT (tn.bgm.autoReuse mặc định BẬT)
    console.log('--- (e) Tải lại trang: ô tick vẫn BẬT ---');
    await page.goto({ url: baseUrl, timeout: 30000 });
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: false });
    await waitForSelector(page, '[data-testid="bgm-auto-reuse-checkbox"]');
    const stepEState = await page.evaluate(() => ({
      autoChecked: Boolean(document.querySelector('[data-testid="bgm-auto-reuse-checkbox"]')?.checked),
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
    }));
    if (!stepEState.autoChecked || stepEState.selectVal !== '') {
      throw new Error(`Step (e) tải lại trang sai: ${JSON.stringify(stepEState)}`);
    }
    stepShots.e = path.resolve(ARTIFACT_DIR, 'step-e-reload-van-bat.png');
    fs.writeFileSync(stepShots.e, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // (f) File nhớ bị đổi tên trong nhac-nen/: mở Chén 32 (draft) -> KHÔNG áp, KHÔNG báo lỗi
    console.log('--- (f) Đổi tên file trong nhac-nen/ -> mở Chén 32 (draft): KHÔNG áp, KHÔNG lỗi ---');
    fs.renameSync(trackOrigPath, trackRenamedPath);
    await page.evaluate(async () => {
      document.querySelector('[data-testid="bgm-refresh-btn"]')?.click();
      await new Promise((r) => setTimeout(r, 350));
    });
    await selectCupInSidebar(page, { cupNumber: 32, titleText: 'Ghé qua', archived: false });
    await new Promise((r) => setTimeout(r, 300));
    const stepFState = await page.evaluate(() => {
      const sel = document.querySelector('[data-testid="bgm-track-select"]');
      const card = sel?.closest('.pt-2\\.5') ?? sel?.parentElement?.parentElement;
      const cardText = card?.textContent || '';
      return {
        selectVal: sel?.value,
        autoChecked: Boolean(document.querySelector('[data-testid="bgm-auto-reuse-checkbox"]')?.checked),
        reuseVisible: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
        hasMusicCardError: cardText.includes('Không tìm thấy') || cardText.includes('Lỗi') || Boolean(card?.querySelector('.text-red-700.bg-red-50')),
      };
    });
    if (stepFState.selectVal !== '' || !stepFState.autoChecked || stepFState.reuseVisible || stepFState.hasMusicCardError) {
      throw new Error(`Step (f) file thiếu bị lỗi: ${JSON.stringify(stepFState)}`);
    }
    stepShots.f = path.resolve(ARTIFACT_DIR, 'step-f-file-thieu-an-toan.png');
    fs.writeFileSync(stepShots.f, await captureCdpPng(page, await scrollMusicCardToView(page)));

    // Khôi phục tên file nhạc trước bước xuất kiểm chứng (g)
    fs.renameSync(trackRenamedPath, trackOrigPath);

    // (g) Xuất thử Chén 39 không nhạc vs tự áp nhạc: có cả bản sạch lẫn (nhac).mp4; bản sạch không đổi (diffPx = 0)
    console.log('--- (g) Xuất thử Chén 39 sạch vs tự áp nhạc ((nhac).mp4) ---');
    setCupDraftOnDisk('quote-039');

    const cleanName = resolveCupExportFileName('39', 'Yêu ai', { hasMusicTrack: false });
    const nhacName = resolveCupExportFileName('39', 'Yêu ai', { hasMusicTrack: true });
    if (cleanName === nhacName || !nhacName.includes('(nhac).mp4') || cleanName.includes('(nhac)')) {
      throw new Error(`Tên file sạch vs (nhac) trùng hoặc sai: ${JSON.stringify({ cleanName, nhacName })}`);
    }

    const cleanBeforeMp4 = path.resolve(ARTIFACT_DIR, 'c39-clean-before.mp4');
    const cleanBeforeMeta = path.resolve(ARTIFACT_DIR, 'c39-clean-before-metadata.json');
    const cleanBeforePng = path.resolve(ARTIFACT_DIR, 'c39-clean-before-f600.png');
    await renderCupWithProfileToFile({
      cupId: 'quote-039',
      outVideoPath: cleanBeforeMp4,
      outMetaPath: cleanBeforeMeta,
    });
    const cleanBeforeMetaJson = JSON.parse(fs.readFileSync(cleanBeforeMeta, 'utf-8'));
    const cleanBeforeSha = extractFrameF600(cleanBeforeMp4, cleanBeforePng);

    const nhacMp4 = path.resolve(ARTIFACT_DIR, 'c39-nhac.mp4');
    const nhacMeta = path.resolve(ARTIFACT_DIR, 'c39-nhac-metadata.json');
    await renderCupWithProfileToFile({
      cupId: 'quote-039',
      outVideoPath: nhacMp4,
      outMetaPath: nhacMeta,
      bgmOverride: {
        trackFile: TRACK_FILE,
        trackMode: 'MIX',
        trackStartSec: 2.5,
        trackGainDb: -14,
      },
    });
    const nhacMetaJson = JSON.parse(fs.readFileSync(nhacMeta, 'utf-8'));

    const cleanAfterMp4 = path.resolve(ARTIFACT_DIR, 'c39-clean-after.mp4');
    const cleanAfterPng = path.resolve(ARTIFACT_DIR, 'c39-clean-after-f600.png');
    await renderCupWithProfileToFile({ cupId: 'quote-039', outVideoPath: cleanAfterMp4 });
    const cleanAfterSha = extractFrameF600(cleanAfterMp4, cleanAfterPng);
    const cleanDiff = diffPngPixels(cleanBeforePng, cleanAfterPng);
    if (cleanBeforeSha !== cleanAfterSha || cleanDiff.diffPx !== 0) {
      throw new Error(`Bản sạch bị thay đổi sau khi xuất (nhac): ${JSON.stringify(cleanDiff)}`);
    }
    if (
      Boolean(cleanBeforeMetaJson?.encodingSpec?.trackFile) ||
      cleanBeforeMetaJson?.encodingSpec?.audio !== 'aac-128k-48khz' ||
      nhacMetaJson?.encodingSpec?.audio !== 'aac-192k-48khz' ||
      nhacMetaJson?.encodingSpec?.trackFile !== TRACK_FILE ||
      nhacMetaJson?.encodingSpec?.trackMode !== 'MIX' ||
      nhacMetaJson?.encodingSpec?.trackStartSec !== 2.5 ||
      nhacMetaJson?.encodingSpec?.trackGainDb !== -14
    ) {
      throw new Error(`Metadata sạch / (nhac).mp4 sai TQ34: ${JSON.stringify({ cleanBeforeMetaJson, nhacMetaJson })}`);
    }
    console.log(
      `[export-proof] cleanFile=${cleanName} (${cleanBeforeMetaJson.encodingSpec.audio}) | nhacFile=${nhacName} (${nhacMetaJson.encodingSpec.audio}) | cleanDiffPx=${cleanDiff.diffPx}/${cleanDiff.totalPx}`
    );

    // Ghép 6 ảnh bằng chứng (a)-(f)
    const SHEET_W = 1320;
    const CARD_W = 620;
    const panels = [
      { label: '(a) Bỏ tick auto-reuse: mở Chén 39 mới (draft) -> không tự áp', src: stepShots.a },
      { label: '(b) Mặc định BẬT: mở Chén 39 -> tự áp đủ 4 trường + dòng tự áp', src: stepShots.b },
      { label: '(c) Chén đã render (completed, quote-017): không tự áp', src: stepShots.c },
      { label: '(d) Bấm "Không dùng nhạc" rồi rời & quay lại Chén 39: không áp lại', src: stepShots.d },
      { label: '(e) Tải lại trang: ô tick vẫn BẬT (giữ opt-out của Chén 39)', src: stepShots.e },
      { label: '(f) File nhớ bị đổi tên trong nhac-nen/: không áp, không lỗi', src: stepShots.f },
    ];
    const sheetHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #1e1d1b; color: #f5efe6; font-family: -apple-system, 'Helvetica Neue', sans-serif; width: ${SHEET_W}px; padding: 18px; }
  h1 { font-size: 19px; font-weight: 700; margin-bottom: 12px; }
  .grid { display: grid; grid-template-columns: ${CARD_W}px ${CARD_W}px; gap: 18px; }
  .panel { background: #292622; border: 1px solid #443e37; border-radius: 8px; padding: 10px; }
  .cap { font-size: 13px; font-weight: 700; color: #f0be82; margin-bottom: 8px; }
  img { width: 100%; height: auto; border-radius: 4px; display: block; border: 1px solid #3c3630; }
</style></head>
<body>
  <h1>TQ34 — Bằng chứng "Tự dùng nhạc lần trước cho Chén mới" (mặc định BẬT)</h1>
  <div class="grid">
    ${panels.map((p) => `<div class="panel"><div class="cap">${p.label}</div><img src="${toDataUrlPng(p.src)}" /></div>`).join('')}
  </div>
</body></html>`;
    const sheetPath = path.resolve(ARTIFACT_DIR, 'bang-chung-tq34-a-den-f.png');
    await renderHtmlScreenshot(browser, sheetHtml, SHEET_W, 1360, sheetPath);

    summaryData = {
      stepA: stepAState,
      stepB: stepBState,
      stepC: stepCState,
      stepD: stepDState,
      stepE: stepEState,
      stepF: stepFState,
      exportProof: {
        cleanFileName: cleanName,
        nhacFileName: nhacName,
        cleanBeforeSha,
        cleanAfterSha,
        cleanDiffPx: cleanDiff.diffPx,
        totalPx: cleanDiff.totalPx,
        cleanAudioSpec: cleanBeforeMetaJson.encodingSpec.audio,
        nhacMetaSpec: {
          audio: nhacMetaJson.encodingSpec.audio,
          trackFile: nhacMetaJson.encodingSpec.trackFile,
          trackMode: nhacMetaJson.encodingSpec.trackMode,
          trackStartSec: nhacMetaJson.encodingSpec.trackStartSec,
          trackGainDb: nhacMetaJson.encodingSpec.trackGainDb,
        },
      },
      sheetPath,
    };
    const summaryPath = path.resolve(ARTIFACT_DIR, 'tq34-summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summaryData, null, 2));
    console.log(`✅ Đã xuất ảnh bằng chứng TQ34: ${sheetPath}`);
    console.log(`✅ Đã ghi tóm tắt TQ34: ${summaryPath}`);
  } finally {
    if (fs.existsSync(trackRenamedPath) && !fs.existsSync(trackOrigPath)) {
      fs.renameSync(trackRenamedPath, trackOrigPath);
    }
    for (const [cupPath, raw] of cupBackups.entries()) {
      fs.writeFileSync(cupPath, raw, 'utf-8');
    }
    await browser.close({ silent: true });
    await new Promise((resolve) => server.close(resolve));
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('❌ TQ34 verify failed:', err);
  process.exit(1);
});
