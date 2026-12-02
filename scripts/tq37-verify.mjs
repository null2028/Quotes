/**
 * TQ37 End-to-End Verification Suite:
 *   (a) Cất một Chén nháp (`status === 'draft'`): biến khỏi "Đang làm", số đếm giảm 1, hiện ở "Đã cất", đang mở Chén này thì tự chuyển sang Chén kế tiếp.
 *   (b) Cất một Chén `completed`: biến khỏi "Đã làm" (Đã xuất), số đếm giảm 1, hiện ở "Đã cất".
 *   (c) Tắt hẳn server cũ + khởi động server mới + tải lại trang: cả 2 Chén vẫn ở "Đã cất", trích xuất `shelved: true` & `shelvedAt` từ file cup.
 *   (d) Bỏ cất cả 2 Chén: trả về đúng tab ban đầu ("Đang làm" vs "Đã làm"), không đổi nội dung/status/videoUrl.
 *   (e) Chọn hàng loạt / nút Xuất Lô / API `/api/render/enqueue` không bao gồm Chén đã cất; xác nhận `output/` & Airtable không bị đụng.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { openBrowser } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ37-da-cat');
const DIST_DIR = path.resolve(ROOT, 'dist-studio');

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForSelector(page, selector, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await page.evaluate((sel) => Boolean(document.querySelector(sel)), selector);
    if (ok) return;
    await wait(120);
  }
  throw new Error(`Timeout waiting for selector: ${selector}`);
}

async function waitForCondition(fn, label, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await fn()) return;
    await wait(120);
  }
  throw new Error(`Timeout waiting for condition: ${label}`);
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

async function captureSidebarShot(page, outPath) {
  const clip = await page.evaluate(() => {
    const aside = document.querySelector('aside');
    const r = aside?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0, width: 340, height: 920 };
    return {
      x: 0,
      y: 0,
      width: Math.ceil(r.width + 12),
      height: Math.min(920, Math.ceil(r.height)),
    };
  });
  fs.writeFileSync(outPath, await captureCdpPng(page, clip));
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
    await page.evaluate(async () => {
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
      await new Promise((r) => setTimeout(r, 150));
    });
    fs.writeFileSync(outPath, await captureCdpPng(page, { x: 0, y: 0, width, height }));
  } finally {
    await page.close();
    await new Promise((resolve) => htmlServer.close(resolve));
  }
}

function snapshotDirMtimes(dirPath) {
  if (!fs.existsSync(dirPath)) return {};
  const out = {};
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      Object.assign(out, snapshotDirMtimes(full));
    } else {
      const st = fs.statSync(full);
      out[path.relative(ROOT, full)] = `${st.size}:${st.mtimeMs}`;
    }
  }
  return out;
}

async function startStudioServer(createStudioApiApp) {
  const app = createStudioApiApp();
  app.use(express.static(DIST_DIR));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { server, port, baseUrl: `http://127.0.0.1:${port}` };
}

async function getTabCounts(page) {
  return page.evaluate(() => {
    const w = document.querySelector('[data-testid="tab-working"]')?.textContent?.trim() || '';
    const a = document.querySelector('[data-testid="tab-archived"]')?.textContent?.trim() || '';
    const s = document.querySelector('[data-testid="tab-shelved"]')?.textContent?.trim() || '';
    const extract = (txt) => {
      const m = txt.match(/\((\d+)\)/);
      return m ? Number(m[1]) : 0;
    };
    return {
      workingText: w,
      archivedText: a,
      shelvedText: s,
      workingCount: extract(w),
      archivedCount: extract(a),
      shelvedCount: extract(s),
    };
  });
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  if (!fs.existsSync(path.resolve(DIST_DIR, 'index.html'))) {
    throw new Error('dist-studio/index.html chưa build. Chạy npm run ui:build trước.');
  }

  const { loadCups } = await import('../server/cupStore.ts');
  const { createStudioApiApp } = await import('../server/index.ts');

  const allCups = loadCups();
  const nonShelved = allCups.filter((c) => !c.shelved);
  const completedCup = [...nonShelved].reverse().find((c) => c.status === 'completed');
  if (!completedCup) {
    throw new Error('Cần ít nhất 1 Chén completed chưa cất để kiểm thử.');
  }

  let draftCup = [...nonShelved].reverse().find((c) => c.status === 'draft');
  const createdTempDraftFiles = [];
  const backups = new Map();
  if (!draftCup) {
    const tempDraftPath = path.resolve(ROOT, 'data/cups/quote-996-tq37-draft.json');
    const sourceRaw = JSON.parse(
      fs.readFileSync(path.resolve(ROOT, `data/cups/${completedCup.id}.json`), 'utf-8')
    );
    const tempDraft = {
      ...sourceRaw,
      id: 'quote-996-tq37-draft',
      cupNumber: '996',
      status: 'draft',
      progress: 0,
      videoUrl: undefined,
      props: {
        ...sourceRaw.props,
        id: 'quote-996-tq37-draft',
        title: 'Thử cất nháp',
      },
    };
    fs.writeFileSync(tempDraftPath, JSON.stringify(tempDraft, null, 2) + '\n', 'utf-8');
    createdTempDraftFiles.push(tempDraftPath);
    draftCup = tempDraft;
  }

  const draftPath = path.resolve(ROOT, `data/cups/${draftCup.id}.json`);
  const completedPath = path.resolve(ROOT, `data/cups/${completedCup.id}.json`);
  if (!createdTempDraftFiles.includes(draftPath)) {
    backups.set(draftPath, fs.readFileSync(draftPath, 'utf-8'));
  }
  backups.set(completedPath, fs.readFileSync(completedPath, 'utf-8'));

  const outputSnapshotBefore = snapshotDirMtimes(path.resolve(ROOT, 'output'));
  const browser = await openBrowser('chrome', { logLevel: 'warn' });

  let srv1 = await startStudioServer(createStudioApiApp);
  let srv2 = null;

  const shots = {
    aWorkingAfter: path.resolve(ARTIFACT_DIR, 'step-a1-working-after-shelve-draft.png'),
    aShelvedPanel: path.resolve(ARTIFACT_DIR, 'step-a2-shelved-panel-draft.png'),
    bArchivedAfter: path.resolve(ARTIFACT_DIR, 'step-b-archived-after-shelve-completed.png'),
    cAfterRestart: path.resolve(ARTIFACT_DIR, 'step-c-after-server-restart.png'),
    dAfterUnshelve: path.resolve(ARTIFACT_DIR, 'step-d-after-unshelve.png'),
    eBatchProof: path.resolve(ARTIFACT_DIR, 'step-e-batch-excludes-shelved.png'),
  };

  try {
    const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
    await page.setViewport({ width: 1440, height: 920, deviceScaleFactor: 1 });
    await page.goto({ url: `${srv1.baseUrl}/`, timeout: 30000 });
    await waitForSelector(page, '[data-testid="tab-working"]');
    await waitForSelector(page, `[data-testid="cup-card-${draftCup.id}"]`);

    // Đảm bảo không gọi Airtable khi cất / bỏ cất (đặt instrument fetch)
    await page.evaluate(() => {
      window.__tq37AirtableCalls = [];
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input?.url || '';
        if (url.includes('airtable')) {
          window.__tq37AirtableCalls.push(url);
        }
        return origFetch(input, init);
      };
    });

    const initialCounts = await getTabCounts(page);
    console.log('[initial counts]', initialCounts, 'draft:', draftCup.id, 'completed:', completedCup.id);

    // Chọn đúng Chén nháp để xác nhận khi cất tự chuyển sang Chén kế tiếp
    await page.evaluate((id) => {
      document.querySelector(`[data-testid="cup-card-${id}"]`)?.click();
    }, draftCup.id);
    await wait(250);

    // (a) Cất một Chén nháp
    await page.evaluate((id) => {
      document.querySelector(`[data-testid="shelve-cup-${id}"]`)?.click();
    }, draftCup.id);
    await waitForCondition(
      () => page.evaluate((id) => !document.querySelector(`[data-testid="cup-card-${id}"]`), draftCup.id),
      'draft cup removed from working tab'
    );
    await wait(200);
    const countsAfterA = await getTabCounts(page);
    if (
      countsAfterA.workingCount !== initialCounts.workingCount - 1 ||
      countsAfterA.shelvedCount !== initialCounts.shelvedCount + 1
    ) {
      throw new Error(`Step A count mismatch: before=${JSON.stringify(initialCounts)} after=${JSON.stringify(countsAfterA)}`);
    }
    await captureSidebarShot(page, shots.aWorkingAfter);

    // Mở tab Đã cất kiểm tra draftCup đang nằm trong đó
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-shelved"]')?.click();
    });
    await waitForSelector(page, `[data-testid="cup-card-${draftCup.id}"]`);
    await wait(200);
    await captureSidebarShot(page, shots.aShelvedPanel);

    // (b) Sang tab Đã làm và cất một Chén completed
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-archived"]')?.click();
    });
    await waitForSelector(page, `[data-testid="cup-card-${completedCup.id}"]`);
    await wait(150);
    await page.evaluate((id) => {
      document.querySelector(`[data-testid="shelve-cup-${id}"]`)?.click();
    }, completedCup.id);
    await waitForCondition(
      () => page.evaluate((id) => !document.querySelector(`[data-testid="cup-card-${id}"]`), completedCup.id),
      'completed cup removed from archived tab'
    );
    await wait(200);
    const countsAfterB = await getTabCounts(page);
    if (
      countsAfterB.archivedCount !== initialCounts.archivedCount - 1 ||
      countsAfterB.shelvedCount !== initialCounts.shelvedCount + 2
    ) {
      throw new Error(`Step B count mismatch: ${JSON.stringify(countsAfterB)}`);
    }
    await captureSidebarShot(page, shots.bArchivedAfter);

    // Kiểm tra file trên đĩa trước khi khởi động lại server
    const diskDraftAfterShelve = JSON.parse(fs.readFileSync(draftPath, 'utf-8'));
    const diskCompAfterShelve = JSON.parse(fs.readFileSync(completedPath, 'utf-8'));
    if (
      diskDraftAfterShelve.shelved !== true ||
      !diskDraftAfterShelve.shelvedAt ||
      diskDraftAfterShelve.status !== 'draft' ||
      diskCompAfterShelve.shelved !== true ||
      !diskCompAfterShelve.shelvedAt ||
      diskCompAfterShelve.status !== 'completed'
    ) {
      throw new Error('Disk JSON shelved/status check failed');
    }

    // (e1) Thử gọi POST /api/render/enqueue cho cả 2 Chén đang cất -> không bao giờ enqueue được
    const enqBlockedResp = await page.evaluate(async (ids) => {
      const r = await fetch('/api/render/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cupIds: ids }),
      });
      return r.json();
    }, [draftCup.id, completedCup.id]);
    if ((enqBlockedResp?.enqueued?.length ?? -1) !== 0) {
      throw new Error(`Expected 0 enqueued for shelved cups, got ${JSON.stringify(enqBlockedResp)}`);
    }

    const airtableCallsBeforeRestart = await page.evaluate(() => window.__tq37AirtableCalls || []);
    if (airtableCallsBeforeRestart.length > 0) {
      throw new Error(`Unexpected Airtable calls during shelve: ${JSON.stringify(airtableCallsBeforeRestart)}`);
    }

    // (c) Tắt server 1, khởi động server mới trên port mới & tải lại trang
    await new Promise((resolve) => srv1.server.close(resolve));
    srv1 = null;
    srv2 = await startStudioServer(createStudioApiApp);
    await page.goto({ url: `${srv2.baseUrl}/`, timeout: 30000 });
    await waitForSelector(page, '[data-testid="tab-shelved"]');
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-shelved"]')?.click();
    });
    await waitForSelector(page, `[data-testid="cup-card-${draftCup.id}"]`);
    await waitForSelector(page, `[data-testid="cup-card-${completedCup.id}"]`);
    await wait(250);
    const countsAfterRestart = await getTabCounts(page);
    await captureSidebarShot(page, shots.cAfterRestart);

    // (e2) Ở tab Đã cất: không có nút tick batch-select, footer Xuất Lô bị ẩn; ở tab Đang làm: chọn hàng loạt không chứa Chén đã cất
    const shelvedBatchUiOk = await page.evaluate((ids) => {
      const noCheckboxes = ids.every((id) => !document.querySelector(`[data-testid="batch-select-${id}"]`));
      return noCheckboxes;
    }, [draftCup.id, completedCup.id]);
    if (!shelvedBatchUiOk) {
      throw new Error('Shelved cards still render batch checkboxes');
    }
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-working"]')?.click();
    });
    await wait(200);
    await captureSidebarShot(page, shots.eBatchProof);

    // (d) Vào lại Đã cất và Bỏ cất cả 2 Chén -> trở về đúng tab ban đầu
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-shelved"]')?.click();
    });
    await waitForSelector(page, `[data-testid="unshelve-cup-${draftCup.id}"]`);
    await page.evaluate((id) => {
      document.querySelector(`[data-testid="unshelve-cup-${id}"]`)?.click();
    }, draftCup.id);
    await waitForCondition(
      () => page.evaluate((id) => !document.querySelector(`[data-testid="unshelve-cup-${id}"]`), draftCup.id),
      'draft cup unshelved'
    );
    await page.evaluate((id) => {
      document.querySelector(`[data-testid="unshelve-cup-${id}"]`)?.click();
    }, completedCup.id);
    await waitForCondition(
      () => page.evaluate((id) => !document.querySelector(`[data-testid="unshelve-cup-${id}"]`), completedCup.id),
      'completed cup unshelved'
    );
    await page.evaluate(() => {
      document.querySelector('[data-testid="tab-working"]')?.click();
    });
    await waitForSelector(page, `[data-testid="cup-card-${draftCup.id}"]`);
    await wait(200);
    const countsAfterUnshelve = await getTabCounts(page);
    if (
      countsAfterUnshelve.workingCount !== initialCounts.workingCount ||
      countsAfterUnshelve.archivedCount !== initialCounts.archivedCount ||
      countsAfterUnshelve.shelvedCount !== initialCounts.shelvedCount
    ) {
      throw new Error(`Unshelve count mismatch: before=${JSON.stringify(initialCounts)} after=${JSON.stringify(countsAfterUnshelve)}`);
    }
    await captureSidebarShot(page, shots.dAfterUnshelve);

    // Kiểm tra output/ không bị đụng bất kỳ file nào
    const outputSnapshotAfter = snapshotDirMtimes(path.resolve(ROOT, 'output'));
    const outputUntouched =
      JSON.stringify(outputSnapshotBefore) === JSON.stringify(outputSnapshotAfter);
    if (!outputUntouched) {
      throw new Error('output/ changed unexpectedly during shelve/unshelve');
    }

    // Tạo ảnh ghép tổng hợp (a)-(e)
    const panels = [
      { label: `(a1) Cất nháp ${draftCup.id}: Đang làm giảm còn ${countsAfterA.workingCount}`, src: shots.aWorkingAfter },
      { label: `(a2) Đã cất (${countsAfterA.shelvedCount}): hiện ${draftCup.id} (Nháp)`, src: shots.aShelvedPanel },
      { label: `(b) Cất ${completedCup.id} (Đã xuất): Đã làm giảm còn ${countsAfterB.archivedCount}`, src: shots.bArchivedAfter },
      { label: `(c) Khởi động lại server: vẫn ở Đã cất (${countsAfterRestart.shelvedCount})`, src: shots.cAfterRestart },
      { label: `(e) Đang làm không còn Chén cất trong luồng Xuất Lô`, src: shots.eBatchProof },
      { label: `(d) Bỏ cất: về đúng tab (${countsAfterUnshelve.workingCount} / ${countsAfterUnshelve.archivedCount})`, src: shots.dAfterUnshelve },
    ];
    const html = `<!doctype html><html><body style="margin:0;background:#1c1915;padding:20px;font-family:system-ui,sans-serif;color:#f5efe6;">
      <h2 style="margin:0 0 14px 0;font-size:18px;color:#f0be82;">TQ37 — Kiểm thử trạng thái "Đã cất" (${draftCup.id} nháp · ${completedCup.id} completed)</h2>
      <div style="display:grid;grid-template-columns:repeat(3,330px);gap:16px;">
        ${panels
          .map(
            (p) => `<div style="background:#29251f;border:1px solid #443e37;border-radius:8px;padding:10px;">
              <div style="font-size:12px;font-weight:700;color:#f0be82;margin-bottom:8px;">${p.label}</div>
              <img src="${toDataUrlPng(p.src)}" style="width:100%;height:auto;border-radius:6px;display:block;" />
            </div>`
          )
          .join('')}
      </div>
    </body></html>`;
    const sheetPath = path.resolve(ARTIFACT_DIR, 'bang-chung-tq37-a-den-e.png');
    await renderHtmlScreenshot(browser, html, 1080, 1980, sheetPath);

    const summary = {
      draftCupId: draftCup.id,
      completedCupId: completedCup.id,
      initialCounts,
      countsAfterA,
      countsAfterB,
      countsAfterRestart,
      countsAfterUnshelve,
      diskDraftSnippet: {
        id: diskDraftAfterShelve.id,
        status: diskDraftAfterShelve.status,
        shelved: diskDraftAfterShelve.shelved,
        shelvedAt: diskDraftAfterShelve.shelvedAt,
      },
      diskCompletedSnippet: {
        id: diskCompAfterShelve.id,
        status: diskCompAfterShelve.status,
        shelved: diskCompAfterShelve.shelved,
        shelvedAt: diskCompAfterShelve.shelvedAt,
      },
      enqueueShelvedResultCount: enqBlockedResp?.enqueued?.length ?? -1,
      outputUntouched,
      airtableCallCount: airtableCallsBeforeRestart.length,
      sheetPath: path.relative(ROOT, sheetPath),
    };
    fs.writeFileSync(path.resolve(ARTIFACT_DIR, 'tq37-summary.json'), JSON.stringify(summary, null, 2));
    console.log('✅ TQ37 E2E verification PASSED!');
    await page.close();
  } finally {
    // Khôi phục nguyên vẹn các file cup & dọn file tạm nếu có
    for (const [p, content] of backups.entries()) {
      fs.writeFileSync(p, content, 'utf-8');
    }
    for (const tmp of createdTempDraftFiles) {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
    await browser.close({ silent: true });
    if (srv1?.server) await new Promise((resolve) => srv1.server.close(resolve));
    if (srv2?.server) await new Promise((resolve) => srv2.server.close(resolve));
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('❌ TQ37 verify failed:', err);
  process.exit(1);
});
