import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderFrames, renderStill, selectComposition } from '@remotion/renderer';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';
import { renderCupWithProfileToFile } from '../server/renderQueueService.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ18-mep');
const FRAMES_DIR = path.resolve(OUT_DIR, '_frames');
const REF_IMG = path.resolve(ROOT, 'docs/tham-chieu/nen-giay/IMG_7028.png');
const W = 1080;
const H = 1920;
const N = W * H;

function resolveFfmpegBin() {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const ffmpegBin = path.resolve(compositorDir, 'ffmpeg');
  const ffprobeBin = path.resolve(compositorDir, 'ffprobe');
  const hasBundled = fs.existsSync(ffmpegBin) && fs.existsSync(ffprobeBin);
  const env = { ...process.env };
  if (hasBundled) {
    env.DYLD_LIBRARY_PATH = env.DYLD_LIBRARY_PATH
      ? `${compositorDir}:${env.DYLD_LIBRARY_PATH}`
      : compositorDir;
  }
  return {
    ffmpegBin: hasBundled ? ffmpegBin : 'ffmpeg',
    ffprobeBin: hasBundled ? ffprobeBin : 'ffprobe',
    env,
  };
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function decodePngRgb24(pngPath, expectedPixels = N) {
  const { ffmpegBin, env } = resolveFfmpegBin();
  const raw = execFileSync(
    ffmpegBin,
    ['-v', 'error', '-i', pngPath, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: expectedPixels * 3 + 2 * 1024 * 1024, env }
  );
  if (raw.length !== expectedPixels * 3) {
    throw new Error(`Unexpected RGB24 size for ${pngPath}: ${raw.length} != ${expectedPixels * 3}`);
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
    const m = Math.max(
      Math.abs(a[o] - b[o]),
      Math.abs(a[o + 1] - b[o + 1]),
      Math.abs(a[o + 2] - b[o + 2])
    );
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
      const lum = 0.2126 * rgb[idx] + 0.7152 * rgb[idx + 1] + 0.0722 * rgb[idx + 2];
      const darkness = Math.max(0, 200 - lum);
      if (darkness > 20) {
        weightedY += y * darkness;
        totalWeight += darkness;
      }
    }
  }
  return totalWeight > 0 ? weightedY / totalWeight : 0;
}

function lumAt(rgb, x, y) {
  const idx = (y * W + x) * 3;
  return 0.2126 * rgb[idx] + 0.7152 * rgb[idx + 1] + 0.0722 * rgb[idx + 2];
}

function measureCoreInkStats(offPng, vuaPng, mepPng) {
  const offRgb = decodePngRgb24(offPng);
  const vuaRgb = decodePngRgb24(vuaPng);
  const mepRgb = decodePngRgb24(mepPng);

  // Locate body dark quote pixels in [138..848, 862..1400] (excluding left accent rail at ~118 and red pivot R-B >= 35)
  const isDarkBody = new Uint8Array(N);
  for (let y = 900; y <= 1400; y++) {
    for (let x = 140; x <= 848; x++) {
      const o = (y * W + x) * 3;
      const r = offRgb[o];
      const g = offRgb[o + 1];
      const b = offRgb[o + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < 95 && r - b < 35) {
        isDarkBody[y * W + x] = 1;
      }
    }
  }

  // Erode 1px inward so ONLY pure interior core of letter strokes remain (away from AA boundary)
  const coreIndices = [];
  for (let y = 901; y <= 1399; y++) {
    for (let x = 141; x <= 847; x++) {
      const i = y * W + x;
      if (
        isDarkBody[i] &&
        isDarkBody[i - 1] &&
        isDarkBody[i + 1] &&
        isDarkBody[i - W] &&
        isDarkBody[i + W]
      ) {
        coreIndices.push(i);
      }
    }
  }

  const summarize = (rgb) => {
    const lums = [];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let lumSum = 0;
    let pinholeCount = 0;
    for (let k = 0; k < coreIndices.length; k++) {
      const i = coreIndices[k];
      const o = i * 3;
      const r = rgb[o];
      const g = rgb[o + 1];
      const b = rgb[o + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const offL = 0.2126 * offRgb[o] + 0.7152 * offRgb[o + 1] + 0.0722 * offRgb[o + 2];
      lums.push(lum);
      rSum += r;
      gSum += g;
      bSum += b;
      lumSum += lum;
      if (lum - offL >= 35) pinholeCount++;
    }
    lums.sort((a, b) => a - b);
    const med = lums[Math.floor(lums.length * 0.5)] || 0;
    const p10 = lums[Math.floor(lums.length * 0.1)] || 0;
    const p90 = lums[Math.floor(lums.length * 0.9)] || 0;
    return {
      corePixels: coreIndices.length,
      meanLum: Number((lumSum / coreIndices.length).toFixed(2)),
      medianLum: Number(med.toFixed(2)),
      p10Lum: Number(p10.toFixed(2)),
      p90Lum: Number(p90.toFixed(2)),
      meanRgb: [
        Number((rSum / coreIndices.length).toFixed(1)),
        Number((gSum / coreIndices.length).toFixed(1)),
        Number((bSum / coreIndices.length).toFixed(1)),
      ],
      pinholePct: Number(((pinholeCount / coreIndices.length) * 100).toFixed(2)),
    };
  };

  return {
    off: summarize(offRgb),
    vua: summarize(vuaRgb),
    mep: summarize(mepRgb),
  };
}

function findQuoteCropBox(offPng) {
  const rgb = decodePngRgb24(offPng);
  // Find bounding box strictly inside the main quote paragraph lines [y: 900..1240] (exclude watermark below ~1245)
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (let y = 900; y <= 1245; y++) {
    for (let x = 135; x <= 848; x++) {
      const lum = lumAt(rgb, x, y);
      if (lum < 95) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  // Crop 300x92 centered vertically over the full middle+bottom quote lines (cleanly includes diacritics + pivot)
  const cropW = 300;
  const cropH = 92;
  const cropX = Math.max(132, Math.min(minX - 6, 480));
  const cropY = Math.max(920, maxY - cropH + 14);
  return { cropX, cropY, cropW, cropH, quoteBBox: { minX, maxX, minY, maxY } };
}

async function render4PanelComparison3x(params) {
  const { browser, sheetId, refPng, offPng, vuaPng, mepPng, outPath, coreStats, cropBox } = params;
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  const zoom = 3;
  const panelW = cropBox.cropW * zoom; // 840
  const panelH = cropBox.cropH * zoom; // 315
  const pad = 16;
  const headerH = 56;
  const totalW = panelW * 4 + pad * 5;
  const totalH = headerH + panelH + pad * 2;

  const toDataUrl = (p) => `data:image/png;base64,${fs.readFileSync(p).toString('base64')}`;
  await page.setViewport({ width: totalW, height: totalH, deviceScaleFactor: 1 });
  const dataUrl = await page.evaluate(
    async ({ sheetId, cropBox, zoom, panelW, panelH, pad, headerH, totalW, totalH, coreStats, refUrl, offUrl, vuaUrl, mepUrl }) => {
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

      const [imRef, imOff, imVua, imMep] = await Promise.all([
        loadImg(refUrl),
        loadImg(offUrl),
        loadImg(vuaUrl),
        loadImg(mepUrl),
      ]);

      const panels = [
        {
          label: '(a) Tham chiếu IMG_7028 ("-Giữa nhân gian lặng gió-")',
          img: imRef,
          sx: 750,
          sy: 1455,
          sw: Math.round(466),
          sh: Math.round(90),
          smooth: true,
        },
        {
          label: `(b) off [${sheetId}] · lõi Y=${coreStats.off.meanLum} (med ${coreStats.off.medianLum})`,
          img: imOff,
          sx: cropBox.cropX,
          sy: cropBox.cropY,
          sw: cropBox.cropW,
          sh: cropBox.cropH,
          smooth: false,
        },
        {
          label: `(c) vua TQ16 [${sheetId}] · lõi Y=${coreStats.vua.meanLum} (med ${coreStats.vua.medianLum})`,
          img: imVua,
          sx: cropBox.cropX,
          sy: cropBox.cropY,
          sw: cropBox.cropW,
          sh: cropBox.cropH,
          smooth: false,
        },
        {
          label: `(d) mep TQ18 [${sheetId}] · lõi Y=${coreStats.mep.meanLum} (med ${coreStats.mep.medianLum}, lỗ ${coreStats.mep.pinholePct}%)`,
          img: imMep,
          sx: cropBox.cropX,
          sy: cropBox.cropY,
          sw: cropBox.cropW,
          sh: cropBox.cropH,
          smooth: false,
        },
      ];

      for (let idx = 0; idx < panels.length; idx++) {
        const p = panels[idx];
        const dx = pad + idx * (panelW + pad);
        const dy = headerH;
        ctx.fillStyle = '#1E1B18';
        ctx.font = 'bold 21px system-ui, sans-serif';
        ctx.fillText(p.label, dx, 36);

        ctx.save();
        ctx.imageSmoothingEnabled = p.smooth;
        if (idx === 0) {
          // Fit IMG_7028 "-Giữa nhân gian lặng gió-" cleanly inside panelW x panelH without distortion
          ctx.fillStyle = '#D6CEBF';
          ctx.fillRect(dx, dy, panelW, panelH);
          const scale = Math.min(panelW / p.sw, panelH / p.sh);
          const dw = p.sw * scale;
          const dh = p.sh * scale;
          ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, dx + (panelW - dw) / 2, dy + (panelH - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, dx, dy, panelW, panelH);
        }
        ctx.restore();

        ctx.strokeStyle = '#6B6259';
        ctx.lineWidth = 2;
        ctx.strokeRect(dx, dy, panelW, panelH);
      }

      return canvas.toDataURL('image/png');
    },
    {
      sheetId,
      cropBox,
      zoom,
      panelW,
      panelH,
      pad,
      headerH,
      totalW,
      totalH,
      coreStats,
      refUrl: toDataUrl(refPng),
      offUrl: toDataUrl(offPng),
      vuaUrl: toDataUrl(vuaPng),
      mepUrl: toDataUrl(mepPng),
    }
  );
  await page.close();
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  const c32 = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-032.json'), 'utf8'));
  const sync32 = computeTimelineSync(c32.props, 60);

  console.log('1) Bundling src/index.ts...');
  const serveUrl = await bundle({ entryPoint: path.resolve(ROOT, 'src/index.ts') });

  const renderC32 = async (extraProps, outPng, frame = 600) => {
    const inputProps = { ...c32.props, ...extraProps };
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

  // A. Bit-exact checks for default, nhe, vua
  console.log('2) Verifying bit-exact for default, nhe, and vua...');
  const pairs = [
    { label: 'default', before: 'before-default-c32-f600.png', after: 'after-default-c32-f600.png', extra: {} },
    { label: 'nhe', before: 'before-nhe-g5-c32-f600.png', after: 'after-nhe-g5-c32-f600.png', extra: { paperMode: 'giay', paperStrength: 0.6, paperTexture: 'ts:g5', paperInk: 'nhe' } },
    { label: 'vua', before: 'before-vua-g5-c32-f600.png', after: 'after-vua-g5-c32-f600.png', extra: { paperMode: 'giay', paperStrength: 0.6, paperTexture: 'ts:g5', paperInk: 'vua' } },
  ];
  const bitExact = {};
  for (const p of pairs) {
    const pBefore = path.resolve(OUT_DIR, p.before);
    const pAfter = path.resolve(OUT_DIR, p.after);
    await renderC32(p.extra, pAfter, 600);
    const shaBefore = sha256File(pBefore);
    const shaAfter = sha256File(pAfter);
    const diff = diffPngPixels(pBefore, pAfter);
    bitExact[p.label] = { shaBefore, shaAfter, ...diff };
    console.log(`   [${p.label}] diffPx=${diff.diffPx}, shaMatch=${shaBefore === shaAfter}`);
    if (diff.diffPx !== 0 || shaBefore !== shaAfter) {
      throw new Error(`Bit-exact failed for ${p.label}: diffPx=${diff.diffPx}`);
    }
  }

  // B. Render off, vua, mep on g5 and h1 (Chén 32 f=600)
  console.log('3) Rendering off/vua/mep on g5 & h1 and measuring core darkness...');
  const browser = await openBrowser('chrome');
  const coreBySheet = {};
  for (const sheetId of ['g5', 'h1']) {
    const tex = `ts:${sheetId}`;
    const offPng = path.resolve(FRAMES_DIR, `c32-${sheetId}-off.png`);
    const vuaPng = path.resolve(FRAMES_DIR, `c32-${sheetId}-vua.png`);
    const mepPng = path.resolve(FRAMES_DIR, `c32-${sheetId}-mep.png`);
    await renderC32({ paperMode: 'giay', paperStrength: 0.6, paperTexture: tex, paperInk: 'off' }, offPng, 600);
    await renderC32({ paperMode: 'giay', paperStrength: 0.6, paperTexture: tex, paperInk: 'vua' }, vuaPng, 600);
    await renderC32({ paperMode: 'giay', paperStrength: 0.6, paperTexture: tex, paperInk: 'mep' }, mepPng, 600);

    const coreStats = measureCoreInkStats(offPng, vuaPng, mepPng);
    const meanDelta = Number((coreStats.mep.meanLum - coreStats.off.meanLum).toFixed(2));
    const medianDelta = Number((coreStats.mep.medianLum - coreStats.off.medianLum).toFixed(2));
    coreStats.deltaMepVsOff = { meanDelta, medianDelta };
    coreBySheet[sheetId] = coreStats;
    console.log(`   [${sheetId}] core stats:`, JSON.stringify(coreStats));

    const cropBox = findQuoteCropBox(offPng);
    const outCmp = path.resolve(OUT_DIR, `so-sanh-3x-${sheetId}.png`);
    await render4PanelComparison3x({
      browser,
      sheetId,
      refPng: REF_IMG,
      offPng,
      vuaPng,
      mepPng,
      outPath: outCmp,
      coreStats,
      cropBox,
    });
  }
  await browser.close({ silent: false });

  // C. 3s (180 frames) L1 jitter test at mep
  console.log('4) Running 3s (180 frames) L1 jitter test on quote-032 ts:g5 + mep...');
  const authorEnd = sync32.allTextFinishedFrame + Math.round((0.25 + 0.35 + 0.6) * 60) + 12;
  const jitterStart = Math.min(authorEnd, sync32.durationInFrames - 200);
  const mepProps = {
    ...c32.props,
    paperMode: 'giay',
    paperStrength: 0.6,
    paperTexture: 'ts:g5',
    paperInk: 'mep',
  };
  const comp32 = await selectComposition({ serveUrl, id: 'MinimalQuoteVideo', inputProps: mepProps });
  const jitterDir = path.resolve(FRAMES_DIR, 'jitter-mep');
  fs.mkdirSync(jitterDir, { recursive: true });
  await renderFrames({
    composition: comp32,
    serveUrl,
    outputDir: jitterDir,
    frameRange: [jitterStart, jitterStart + 179],
    inputProps: mepProps,
    concurrency: 4,
    imageFormat: 'png',
    chromiumOptions: { gl: 'swangle' },
    onFrameUpdate: () => {},
  });
  const jitterFiles = fs.readdirSync(jitterDir).filter((f) => f.endsWith('.png')).sort();
  if (jitterFiles.length !== 180) {
    throw new Error(`Expected 180 frames, got ${jitterFiles.length}`);
  }
  const centroids = jitterFiles.map((f) => computeTextZoneVerticalCentroid(path.resolve(jitterDir, f)));
  const meanC = centroids.reduce((a, b) => a + b, 0) / centroids.length;
  const stdY = Math.sqrt(centroids.reduce((acc, v) => acc + (v - meanC) ** 2, 0) / centroids.length);
  console.log(`   L1 Jitter σ_y (180f @ f=${jitterStart}..${jitterStart + 179}): ${stdY.toFixed(6)} px`);
  if (stdY > 0.02) {
    throw new Error(`L1 jitter exceeded 0.02px: ${stdY.toFixed(6)}px`);
  }

  // D. Export real MP4 Chén 32 (ts:g5 + mep + base) + TikTok ~2.5 Mbps + pivot PNG
  console.log('5) Exporting MP4 Chén 32 (ts:g5, mep, base) + TikTok ~2.5 Mbps...');
  const baseMp4 = path.resolve(OUT_DIR, 'che32-ts-g5-mmep.mp4');
  const tiktokMp4 = path.resolve(OUT_DIR, 'che32-ts-g5-mmep-tiktok2500k.mp4');
  const pivotPng = path.resolve(OUT_DIR, 'che32-ts-g5-mmep-tiktok2500k-pivot.png');

  process.env.TN_NEN = 'giay';
  process.env.TN_NEN_TAM = 'ts:g5';
  process.env.TN_MUC = 'mep';
  delete process.env.TN_CHU_FONT;
  delete process.env.TN_CHU_CO;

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
    bitExact,
    coreBySheet,
    jitterTest: {
      startFrame: jitterStart,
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
  fs.writeFileSync(path.resolve(OUT_DIR, 'tq18-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf-8');
  console.log('TQ18_VERIFY_DONE:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
