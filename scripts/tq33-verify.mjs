/**
 * TQ33 Verification Suite (E2E Studio UI + không bật ngầm):
 *   (a) Chén A (quote-017): chọn file + MIX + start=2.5 + gain=-14 -> kiểm tra localStorage['tn.bgm.lastChoice'] & chụp.
 *   (b) Chuyển Chén B (quote-010, chưa có nhạc): thấy nút "Dùng lại" đúng giá trị -> bấm -> 4 trường khớp -> chụp.
 *   (c) Tải lại trang, sang Chén chưa có nhạc (quote-039): vẫn còn nút "Dùng lại", không tự bật nhạc -> chụp.
 *   (d) Bấm "Không dùng nhạc" ở Chén A (quote-017), sang Chén C (quote-032): bộ nhớ & nút "Dùng lại" vẫn còn -> chụp.
 *   (e) Đổi tên file trong nhac-nen/ tạm thời, bấm quét lại: nút "Dùng lại" biến mất, không lỗi, khôi phục tên cũ -> chụp.
 *   (f) Chứng minh không bật ngầm: mở Chén 39 chưa có nhạc, props.bgm.trackFile rỗng, xuất bản sạch không có (nhac).mp4.
 *
 * Chạy: npx tsx scripts/tq33-verify.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ33-nho-nhac');
const NHAC_NEN_DIR = path.resolve(ROOT, 'nhac-nen');
const TOUCHED_CUPS = ['quote-017', 'quote-010', 'quote-032', 'quote-039'];

function discoverVerifyTrackNames() {
  const files = fs.existsSync(NHAC_NEN_DIR)
    ? fs.readdirSync(NHAC_NEN_DIR).filter((f) => !f.startsWith('.') && /\.(mp3|wav|m4a)$/i.test(f)).sort()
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
          await new Promise((r) => setTimeout(r, 300));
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
    await new Promise((r) => setTimeout(r, 200));
    const rect = card.getBoundingClientRect();
    return {
      x: Math.max(0, Math.floor(rect.left - 12)),
      y: Math.max(0, Math.floor(rect.top - 12)),
      width: Math.min(1400, Math.ceil(rect.width + 24)),
      height: Math.min(900, Math.ceil(rect.height + 24)),
    };
  });
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const { trackFile: TRACK_FILE, renamedTrackFile: RENAMED_TRACK_FILE } = discoverVerifyTrackNames();
  const trackOrigPath = path.resolve(NHAC_NEN_DIR, TRACK_FILE);
  const trackRenamedPath = path.resolve(NHAC_NEN_DIR, RENAMED_TRACK_FILE);
  if (!fs.existsSync(trackOrigPath)) {
    throw new Error(`Không tìm thấy file nhạc test: ${trackOrigPath}`);
  }

  // Snapshot original cup files to restore cleanly in finally
  const cupBackups = new Map();
  for (const cupId of TOUCHED_CUPS) {
    const cupPath = path.resolve(ROOT, `data/cups/${cupId}.json`);
    if (fs.existsSync(cupPath)) {
      cupBackups.set(cupPath, fs.readFileSync(cupPath, 'utf-8'));
    }
  }

  const { createStudioApiApp } = await import('../server/index.ts');
  const { resolveCupExportFileName, renderCupWithProfileToFile } = await import(
    '../server/renderQueueService.ts'
  );

  const distStudio = path.resolve(ROOT, 'dist-studio');
  if (!fs.existsSync(path.resolve(distStudio, 'index.html'))) {
    throw new Error('dist-studio/index.html chưa build. Chạy npm run ui:build trước.');
  }

  const app = express();
  app.use((req, res, next) => {
    if (req.method === 'PUT' && req.path.startsWith('/api/cups/')) {
      res.on('finish', () => {
        console.log(`   [api] ${req.method} ${req.path} -> ${res.statusCode}`);
      });
    }
    next();
  });
  app.use(createStudioApiApp());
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

    // Clear localStorage trước khi bắt đầu kịch bản
    await page.evaluate(() => {
      window.localStorage.removeItem('tn.bgm.lastChoice');
    });
    await page.goto({ url: baseUrl, timeout: 30000 });
    await waitForSelector(page, '[data-testid="bgm-track-select"]');

    // Kiểm tra Chén 39 mới mặc định: chưa có trackFile, chưa có nút Dùng lại khi localStorage rỗng
    const initialDefaultCheck = await page.evaluate(() => {
      const sel = document.querySelector('[data-testid="bgm-track-select"]');
      const reuse = document.querySelector('[data-testid="bgm-reuse-last"]');
      return {
        selectValue: sel ? sel.value : null,
        reuseVisible: Boolean(reuse),
        stored: window.localStorage.getItem('tn.bgm.lastChoice'),
      };
    });
    if (initialDefaultCheck.selectValue !== '' || initialDefaultCheck.reuseVisible) {
      throw new Error(`Trạng thái ban đầu phải rỗng: ${JSON.stringify(initialDefaultCheck)}`);
    }

    // (a) Chén A (quote-017 Cập nhật): chọn file + MIX + start=2.5 + gain=-14
    console.log('--- (a) Chén A (quote-017): chọn file + MIX + start=2.5 + gain=-14 ---');
    await selectCupInSidebar(page, { cupNumber: 17, titleText: 'Cập nhật', archived: true });
    await page.evaluate(
      async ({ track }) => {
        for (let i = 0; i < 60; i++) {
          const sel = document.querySelector('[data-testid="bgm-track-select"]');
          if (sel && Array.from(sel.options).some((o) => o.value === track)) break;
          await new Promise((r) => setTimeout(r, 100));
        }
        const setInput = (el, proto, val) => {
          const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
          setter.call(el, String(val));
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        };
        const sel = document.querySelector('[data-testid="bgm-track-select"]');
        setInput(sel, HTMLSelectElement.prototype, track);
        await new Promise((r) => setTimeout(r, 200));

        document.querySelector('[data-testid="bgm-mode-MIX"]')?.click();
        await new Promise((r) => setTimeout(r, 120));

        const startInp = document.querySelector('[data-testid="bgm-start-input"]');
        setInput(startInp, HTMLInputElement.prototype, '2.5');
        await new Promise((r) => setTimeout(r, 120));

        const gainInp = document.querySelector('[data-testid="bgm-gain-input"]');
        setInput(gainInp, HTMLInputElement.prototype, '-14');
        await new Promise((r) => setTimeout(r, 900));
      },
      { track: TRACK_FILE }
    );

    const afterStepA = await page.evaluate(() => ({
      storedRaw: window.localStorage.getItem('tn.bgm.lastChoice'),
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      startVal: document.querySelector('[data-testid="bgm-start-input"]')?.value,
      gainVal: document.querySelector('[data-testid="bgm-gain-input"]')?.value,
    }));
    const parsedStepA = JSON.parse(afterStepA.storedRaw || 'null');
    if (
      !parsedStepA ||
      parsedStepA.trackFile !== TRACK_FILE ||
      parsedStepA.trackMode !== 'MIX' ||
      parsedStepA.trackStartSec !== 2.5 ||
      parsedStepA.trackGainDb !== -14
    ) {
      throw new Error(`Step (a) localStorage sai: ${JSON.stringify(afterStepA)}`);
    }
    // Đợi API PUT hoàn tất lưu quote-017 xuống disk trước khi chuyển Chén (App.tsx debounce 280ms)
    for (let i = 0; i < 30; i++) {
      const c17 = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-017.json'), 'utf8'));
      if (c17?.props?.bgm?.trackFile === TRACK_FILE && c17?.props?.bgm?.trackGainDb === -14) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    const c17AfterSave = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-017.json'), 'utf8'));
    if (c17AfterSave?.props?.bgm?.trackFile !== TRACK_FILE) {
      throw new Error(`Step (a) chưa lưu xuống quote-017.json: ${JSON.stringify(c17AfterSave?.props?.bgm)}`);
    }
    const clipA = await scrollMusicCardToView(page);
    stepShots.a = path.resolve(ARTIFACT_DIR, 'step-a-chon-nhac-chen-a.png');
    fs.writeFileSync(stepShots.a, await captureCdpPng(page, clipA));

    // (b) Chuyển Chén B (quote-010 Người nhà, chưa có nhạc): thấy nút "Dùng lại" -> bấm -> khớp 4 trường
    console.log('--- (b) Chén B (quote-010): hiện nút "Dùng lại" & bấm áp 4 trường ---');
    await selectCupInSidebar(page, { cupNumber: 10, titleText: 'Người nhà', archived: true });
    await waitForSelector(page, '[data-testid="bgm-reuse-last"]');
    const beforeClickReuse = await page.evaluate(() => ({
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      reuseText: document.querySelector('[data-testid="bgm-reuse-last"]')?.textContent?.trim(),
    }));
    if (
      beforeClickReuse.selectVal !== '' ||
      !beforeClickReuse.reuseText?.includes(TRACK_FILE) ||
      !beforeClickReuse.reuseText?.includes('MIX') ||
      !beforeClickReuse.reuseText?.includes('2.5s') ||
      !beforeClickReuse.reuseText?.includes('-14 dB')
    ) {
      throw new Error(`Step (b1) nút Dùng lại sai: ${JSON.stringify(beforeClickReuse)}`);
    }
    const clipB1 = await scrollMusicCardToView(page);
    stepShots.b1 = path.resolve(ARTIFACT_DIR, 'step-b1-hien-nut-dung-lai.png');
    fs.writeFileSync(stepShots.b1, await captureCdpPng(page, clipB1));

    await page.evaluate(async () => {
      document.querySelector('[data-testid="bgm-reuse-last"]')?.click();
      await new Promise((r) => setTimeout(r, 900));
    });
    const afterClickReuse = await page.evaluate(() => ({
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      startVal: document.querySelector('[data-testid="bgm-start-input"]')?.value,
      gainVal: document.querySelector('[data-testid="bgm-gain-input"]')?.value,
      mixActive: document.querySelector('[data-testid="bgm-mode-MIX"]')?.className.includes('bg-tea-accent'),
      reuseStillShown: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
    }));
    if (
      afterClickReuse.selectVal !== TRACK_FILE ||
      afterClickReuse.startVal !== '2.5' ||
      afterClickReuse.gainVal !== '-14' ||
      !afterClickReuse.mixActive ||
      afterClickReuse.reuseStillShown
    ) {
      throw new Error(`Step (b2) sau bấm Dùng lại không khớp 4 trường: ${JSON.stringify(afterClickReuse)}`);
    }
    const clipB2 = await scrollMusicCardToView(page);
    stepShots.b2 = path.resolve(ARTIFACT_DIR, 'step-b2-sau-bam-dung-lai.png');
    fs.writeFileSync(stepShots.b2, await captureCdpPng(page, clipB2));

    // (c) Tải lại trang, mở Chén 39 chưa có nhạc -> vẫn còn nút "Dùng lại", không tự bật nhạc
    console.log('--- (c) Tải lại trang, mở Chén 39 chưa có nhạc: còn nút Dùng lại, KHÔNG tự bật nhạc ---');
    const c39Archived =
      JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-039.json'), 'utf8')).status ===
      'completed';
    await page.goto({ url: baseUrl, timeout: 30000 });
    await selectCupInSidebar(page, { cupNumber: 39, titleText: 'Yêu ai', archived: c39Archived });
    await waitForSelector(page, '[data-testid="bgm-reuse-last"]');
    const afterReloadC = await page.evaluate(() => ({
      selectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      reuseText: document.querySelector('[data-testid="bgm-reuse-last"]')?.textContent?.trim(),
      storedRaw: window.localStorage.getItem('tn.bgm.lastChoice'),
    }));
    if (afterReloadC.selectVal !== '' || !afterReloadC.reuseText?.includes(TRACK_FILE)) {
      throw new Error(`Step (c) tải lại sai: ${JSON.stringify(afterReloadC)}`);
    }
    const clipC = await scrollMusicCardToView(page);
    stepShots.c = path.resolve(ARTIFACT_DIR, 'step-c-reload-van-con-nut.png');
    fs.writeFileSync(stepShots.c, await captureCdpPng(page, clipC));

    // (d) Bấm "Không dùng nhạc" ở Chén A (quote-017), rồi sang Chén C (quote-032): nút vẫn còn
    console.log('--- (d) "Không dùng nhạc" ở Chén A rồi sang Chén C (quote-032): nút vẫn còn ---');
    await selectCupInSidebar(page, { cupNumber: 17, titleText: 'Cập nhật', archived: true });
    await waitForSelector(page, '[data-testid="bgm-track-clear"]');
    await page.evaluate(async () => {
      document.querySelector('[data-testid="bgm-track-clear"]')?.click();
      await new Promise((r) => setTimeout(r, 900));
    });
    const afterClearA = await page.evaluate(() => ({
      cupASelectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      storedStillExists: Boolean(window.localStorage.getItem('tn.bgm.lastChoice')),
    }));
    if (afterClearA.cupASelectVal !== '' || !afterClearA.storedStillExists) {
      throw new Error(`Step (d) clear Chén A làm mất bộ nhớ hoặc chưa gỡ nhạc: ${JSON.stringify(afterClearA)}`);
    }
    await selectCupInSidebar(page, { cupNumber: 32, titleText: 'Ghé qua', archived: true });
    await waitForSelector(page, '[data-testid="bgm-reuse-last"]');
    const stepDSangC = await page.evaluate(() => ({
      cupCSelectVal: document.querySelector('[data-testid="bgm-track-select"]')?.value,
      reuseText: document.querySelector('[data-testid="bgm-reuse-last"]')?.textContent?.trim(),
    }));
    const clipD = await scrollMusicCardToView(page);
    stepShots.d = path.resolve(ARTIFACT_DIR, 'step-d-bo-nhac-chen-a-van-con-o-c.png');
    fs.writeFileSync(stepShots.d, await captureCdpPng(page, clipD));

    // (e) Đổi tên file trong nhac-nen/ tạm -> quét lại -> nút biến mất, không lỗi, bộ nhớ vẫn giữ
    console.log('--- (e) Đổi tên file trong nhac-nen/: nút biến mất, không báo lỗi ---');
    fs.renameSync(trackOrigPath, trackRenamedPath);
    await page.evaluate(async () => {
      document.querySelector('[data-testid="bgm-refresh-btn"]')?.click();
      for (let i = 0; i < 40; i++) {
        if (!document.querySelector('[data-testid="bgm-reuse-last"]')) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 200));
    });
    const afterRenameE = await page.evaluate(() => {
      const sel = document.querySelector('[data-testid="bgm-track-select"]');
      const card = sel?.closest('.pt-2\\.5') ?? sel?.parentElement?.parentElement;
      const cardText = card?.textContent || '';
      return {
        reuseVisible: Boolean(document.querySelector('[data-testid="bgm-reuse-last"]')),
        hasMusicCardError: cardText.includes('Không tìm thấy') || cardText.includes('Lỗi') || Boolean(card?.querySelector('.text-red-700.bg-red-50')),
        storedStillExists: Boolean(window.localStorage.getItem('tn.bgm.lastChoice')),
      };
    });
    if (afterRenameE.reuseVisible || afterRenameE.hasMusicCardError || !afterRenameE.storedStillExists) {
      throw new Error(`Step (e) khi file không còn trong nhac-nen/ sai: ${JSON.stringify(afterRenameE)}`);
    }
    const clipE = await scrollMusicCardToView(page);
    stepShots.e = path.resolve(ARTIFACT_DIR, 'step-e-file-bi-doi-ten-an-nut.png');
    fs.writeFileSync(stepShots.e, await captureCdpPng(page, clipE));

    // Khôi phục tên file ngay
    fs.renameSync(trackRenamedPath, trackOrigPath);

    // (f) Chứng minh không bật ngầm ở Chén 39 chưa có nhạc: props.bgm.trackFile rỗng & xuất ra bản sạch (không (nhac).mp4)
    console.log('--- (f) Chứng minh không bật ngầm ở Chén 39 mới ---');
    const c39Json = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-039.json'), 'utf8'));
    const c39HasTrackProp = Boolean(c39Json?.props?.bgm?.trackFile);
    const c39ExportName = resolveCupExportFileName(
      c39Json.cupNumber || c39Json.props.id,
      c39Json.props.title,
      { hasMusicTrack: c39HasTrackProp }
    );
    const cleanMp4 = path.resolve(ARTIFACT_DIR, 'clean-c39-proof.mp4');
    const cleanMeta = path.resolve(ARTIFACT_DIR, 'clean-c39-proof-metadata.json');
    await renderCupWithProfileToFile({
      cupId: 'quote-039',
      outVideoPath: cleanMp4,
      outMetaPath: cleanMeta,
    });
    const cleanMetaJson = JSON.parse(fs.readFileSync(cleanMeta, 'utf8'));
    if (c39HasTrackProp || c39ExportName.includes('(nhac)') || cleanMetaJson.encodingSpec?.hasMusicTrack) {
      throw new Error(`Chén 39 bị bật ngầm nhạc: ${JSON.stringify({ c39HasTrackProp, c39ExportName, cleanMetaJson })}`);
    }
    console.log(
      `[no-auto-enable] quote-039: trackFile=${c39Json?.props?.bgm?.trackFile ?? null}, exportFile=${c39ExportName}, hasMusicTrack=${Boolean(cleanMetaJson.encodingSpec?.hasMusicTrack)}`
    );

    // Ghép 6 ảnh bằng chứng (a, b1, b2, c, d, e) thành bảng đối chiếu
    const SHEET_W = 1320;
    const CARD_W = 620;
    const panels = [
      { label: '(a) Chén A (quote-017): chọn file + MIX + 2.5s + -14 dB', src: stepShots.a },
      { label: '(b1) Sang Chén B (quote-010): hiện nút "Dùng lại" đúng 4 trường', src: stepShots.b1 },
      { label: '(b2) Bấm "Dùng lại" ở Chén B: áp đủ 4 trường khớp', src: stepShots.b2 },
      { label: '(c) Reload trang, sang Chén 39 mới: còn nút "Dùng lại", KHÔNG tự bật', src: stepShots.c },
      { label: '(d) "Không dùng nhạc" ở Chén A, sang Chén C (quote-032): nút vẫn còn', src: stepShots.d },
      { label: '(e) Đổi tên file trong nhac-nen/: nút tự ẩn, không báo lỗi', src: stepShots.e },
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
  <h1>TQ33 — Bằng chứng UI "Nhớ lựa chọn nhạc cuối" (tn.bgm.lastChoice · mặc định vẫn TẮT)</h1>
  <div class="grid">
    ${panels.map((p) => `<div class="panel"><div class="cap">${p.label}</div><img src="${toDataUrlPng(p.src)}" /></div>`).join('')}
  </div>
</body></html>`;
    const sheetPath = path.resolve(ARTIFACT_DIR, 'bang-chung-tq33-a-den-e.png');
    await renderHtmlScreenshot(browser, sheetHtml, SHEET_W, 1300, sheetPath);

    summaryData = {
      stepA: parsedStepA,
      stepB1: beforeClickReuse,
      stepB2: afterClickReuse,
      stepC: afterReloadC,
      stepD: { afterClearA, stepDSangC },
      stepE: afterRenameE,
      noAutoEnableProof: {
        cupId: 'quote-039',
        trackFileProp: c39Json?.props?.bgm?.trackFile ?? null,
        exportFileName: c39ExportName,
        hasMusicTrackInMetadata: Boolean(cleanMetaJson.encodingSpec?.hasMusicTrack),
      },
      sheetPath,
    };
    const summaryPath = path.resolve(ARTIFACT_DIR, 'tq33-summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summaryData, null, 2));
    console.log(`✅ Đã xuất bảng bằng chứng TQ33: ${sheetPath}`);
    console.log(`✅ Đã ghi tóm tắt TQ33: ${summaryPath}`);
  } finally {
    // Khôi phục toàn bộ file nhạc & Chén đã chạm trong khi kiểm thử UI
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
  console.error('❌ TQ33 verify failed:', err);
  process.exit(1);
});
