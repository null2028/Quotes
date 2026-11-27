#!/usr/bin/env node
/**
 * TQ15a — Công cụ lọc tấm nền giấy (chỉ script + báo cáo ảnh, không đụng engine).
 *
 * Chạy thử 2 vòng + đối chiếu:
 *   node scripts/nen-loc-tam.mjs docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3 docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4 --ref public/nen-giay/paper-remotion/p5.png --ref public/nen-giay/paper-remotion/min-giua.png --out qa-artifacts-ci/TQ15a-loc-tam
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';

const ROOT = process.cwd();
const W = 1080;
const H = 1920;
const N = W * H;

const FFMPEG_DIR = path.join(ROOT, 'node_modules/@remotion/compositor-darwin-arm64');
const FFMPEG = path.join(FFMPEG_DIR, 'ffmpeg');
const FF_ENV = {
  ...process.env,
  DYLD_LIBRARY_PATH: process.env.DYLD_LIBRARY_PATH
    ? `${FFMPEG_DIR}:${process.env.DYLD_LIBRARY_PATH}`
    : FFMPEG_DIR,
};

const STAGE_BOX = { x1: 132, y1: 342, x2: 948, y2: 832 };
const QUOTE_BOX = { x1: 116, y1: 862, x2: 848, y2: 1538 };

const INK_RGB = [46, 42, 38]; // #2E2A26
const RED_RGB = [200, 67, 43]; // #C8432B

// Ngưỡng TQ15b (công cụ lọc 3 mức: Đạt / Cần xem / Loại)
const THRESHOLDS = {
  crMucOkMin: 4.5,
  crMucWarnMin: 3.0,
  crDoOkMin: 2.5,
  crDoWarnMin: 1.5,
  stageMedMin: 200.0,
  darkRatioMaxPct: 35.0,
  bandWidthMinPx: 150.0,
  brightMedMax: 235.0,
  brightCornerExcessMaxPct: 25.0,
  brBrightOkMin: 0.82,
  brBrightWarnMin: 0.8,
  shadowRatioSunMax: 0.9,
  h264FlatOkMaxPct: 35.0,
  h264FlatWarnMaxPct: 45.0,
  h264LevelsOkMin: 20,
  h264LevelsFailLt: 15,
  tagDarkMinPct: 25.0,
};

function printUsage() {
  console.log(
    [
      'Cách dùng:',
      '  node scripts/nen-loc-tam.mjs <thư-mục-hoặc-png>... [--ref <png>]... [--out <thư-mục-xuất>] [--md-name <tên.md>] [--json-name <tên.json>] [--no-thumb] [--no-cards]',
      '',
      'Ví dụ (TQ15b):',
      '  node scripts/nen-loc-tam.mjs docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3 docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4 --out qa-artifacts-ci/TQ15a-loc-tam',
    ].join('\n')
  );
}

function parseArgs(argv) {
  const inputs = [];
  const refs = [];
  let outDir = path.join(ROOT, 'qa-artifacts-ci/TQ15a-loc-tam');
  let mdName = 'bang-tong.md';
  let jsonName = 'bang-tong.json';
  let writeThumb = true;
  let writeCards = true;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else if (arg === '--ref') {
      const next = argv[++i];
      if (!next) throw new Error('Thiếu đường dẫn sau --ref');
      refs.push(next);
    } else if (arg.startsWith('--ref=')) {
      refs.push(arg.slice('--ref='.length));
    } else if (arg === '--out') {
      const next = argv[++i];
      if (!next) throw new Error('Thiếu đường dẫn sau --out');
      outDir = path.resolve(ROOT, next);
    } else if (arg.startsWith('--out=')) {
      outDir = path.resolve(ROOT, arg.slice('--out='.length));
    } else if (arg === '--md-name') {
      const next = argv[++i];
      if (!next) throw new Error('Thiếu tên file sau --md-name');
      mdName = next;
    } else if (arg.startsWith('--md-name=')) {
      mdName = arg.slice('--md-name='.length);
    } else if (arg === '--json-name') {
      const next = argv[++i];
      if (!next) throw new Error('Thiếu tên file sau --json-name');
      jsonName = next;
    } else if (arg.startsWith('--json-name=')) {
      jsonName = arg.slice('--json-name='.length);
    } else if (arg === '--no-thumb') {
      writeThumb = false;
    } else if (arg === '--no-cards') {
      writeCards = false;
    } else if (arg.startsWith('-')) {
      throw new Error(`Tham số không hợp lệ: ${arg}`);
    } else {
      inputs.push(arg);
    }
  }

  return { inputs, refs, outDir, mdName, jsonName, writeThumb, writeCards };
}

function collectItems(inputs, refs) {
  const items = [];
  const seenPaths = new Set();

  const addFile = (absPath, group) => {
    const norm = path.resolve(absPath);
    if (seenPaths.has(norm)) return;
    seenPaths.add(norm);
    const base = path.basename(norm);
    const stem = base.replace(/\.png$/i, '');
    items.push({
      path: norm,
      relPath: path.relative(ROOT, norm),
      fileName: base,
      stem,
      group,
    });
  };

  for (const raw of inputs) {
    const abs = path.resolve(ROOT, raw);
    if (!fs.existsSync(abs)) {
      throw new Error(`Không tìm thấy đường dẫn đầu vào: ${raw}`);
    }
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      const groupName = path.basename(abs);
      const entries = fs
        .readdirSync(abs, { withFileTypes: true })
        .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.png'))
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b, 'en'));
      for (const name of entries) {
        addFile(path.join(abs, name), groupName);
      }
    } else if (st.isFile() && abs.toLowerCase().endsWith('.png')) {
      addFile(abs, path.basename(path.dirname(abs)));
    }
  }

  for (const raw of refs) {
    const abs = path.resolve(ROOT, raw);
    if (!fs.existsSync(abs)) {
      throw new Error(`Không tìm thấy ảnh đối chiếu: ${raw}`);
    }
    addFile(abs, 'đối chiếu');
  }

  return items;
}

function readPngHeaderSize(pngPath) {
  const fd = fs.openSync(pngPath, 'r');
  try {
    const buf = Buffer.alloc(24);
    const bytes = fs.readSync(fd, buf, 0, 24, 0);
    if (bytes < 24 || buf.toString('ascii', 1, 4) !== 'PNG') {
      return { width: 0, height: 0 };
    }
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  } finally {
    fs.closeSync(fd);
  }
}

function decodePngNormalizedRgb24(pngPath) {
  const raw = execFileSync(
    FFMPEG,
    [
      '-v',
      'error',
      '-i',
      pngPath,
      '-vf',
      `scale=${W}:${H}:flags=bicubic`,
      '-f',
      'image2pipe',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: W * H * 3 + 2 * 1024 * 1024, env: FF_ENV }
  );
  if (raw.length !== N * 3) {
    throw new Error(`Decode thất bại cho ${pngPath}: ${raw.length} !== ${N * 3}`);
  }
  return raw;
}

function encodeStaticClipAndDecodeOneFrame(pngPath, tmpMp4) {
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-loop',
      '1',
      '-framerate',
      '60',
      '-i',
      pngPath,
      '-t',
      '2',
      '-vf',
      `scale=${W}:${H}:flags=bicubic`,
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level:v',
      '4.2',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '19',
      '-maxrate',
      '5000k',
      '-bufsize',
      '10000k',
      '-preset',
      'medium',
      '-g',
      '60',
      '-bf',
      '2',
      '-x264-params',
      'aq-mode=3:aq-strength=1.08',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      tmpMp4,
    ],
    { env: FF_ENV }
  );

  const raw = execFileSync(
    FFMPEG,
    [
      '-v',
      'error',
      '-ss',
      '1.5',
      '-i',
      tmpMp4,
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: W * H * 3 + 2 * 1024 * 1024, env: FF_ENV }
  );
  if (raw.length !== N * 3) {
    throw new Error(`Giải mã khung H264 thất bại cho ${pngPath}: ${raw.length}`);
  }
  return raw;
}

const SRGB_TO_LIN = (() => {
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const s = i / 255;
    lut[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }
  return lut;
})();

function relLuminanceRgb(r, g, b) {
  return 0.2126 * SRGB_TO_LIN[r] + 0.7152 * SRGB_TO_LIN[g] + 0.0722 * SRGB_TO_LIN[b];
}

function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const L_INK = relLuminanceRgb(INK_RGB[0], INK_RGB[1], INK_RGB[2]);
const L_RED = relLuminanceRgb(RED_RGB[0], RED_RGB[1], RED_RGB[2]);

/**
 * Separable multi-pass box blur with edge clamping.
 * radii=[3,4,4] => sigma ~ 4.16px; radii=[5,6,6] => sigma ~ 6.16px.
 */
function boxBlurH(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = src[row] * (r + 1);
    for (let dx = 1; dx <= r; dx++) {
      sum += src[row + Math.min(w - 1, dx)];
    }
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum * inv;
      const rightIdx = row + Math.min(w - 1, x + r + 1);
      const leftIdx = row + Math.max(0, x - r);
      sum += src[rightIdx] - src[leftIdx];
    }
  }
}

function boxBlurV(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let sum = src[x] * (r + 1);
    for (let dy = 1; dy <= r; dy++) {
      sum += src[Math.min(h - 1, dy) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      const botIdx = Math.min(h - 1, y + r + 1) * w + x;
      const topIdx = Math.max(0, y - r) * w + x;
      sum += src[botIdx] - src[topIdx];
    }
  }
}

function blurFloat2D(src, w, h, radii) {
  let cur = new Float32Array(src);
  let tmp = new Float32Array(w * h);
  for (const r of radii) {
    boxBlurH(cur, tmp, w, h, r);
    boxBlurV(tmp, cur, w, h, r);
  }
  return cur;
}

function extractBoxValues(arr, box) {
  const bw = box.x2 - box.x1 + 1;
  const bh = box.y2 - box.y1 + 1;
  const out = new Float32Array(bw * bh);
  let k = 0;
  for (let y = box.y1; y <= box.y2; y++) {
    const row = y * W;
    for (let x = box.x1; x <= box.x2; x++) {
      out[k++] = arr[row + x];
    }
  }
  return out;
}

function percentileFloat(arr, q) {
  const copy = Float32Array.from(arr);
  copy.sort();
  const idx = Math.max(0, Math.min(copy.length - 1, Math.floor(q * (copy.length - 1))));
  return copy[idx];
}

/**
 * Exact 2D Euclidean Distance Transform to nearest dark pixel (!mask[i]).
 * Pixels outside the image canvas are NOT treated as dark barriers so bright
 * sunlight beams touching a side border still report true beam width.
 */
function distanceToDarkMask(mask, w, h) {
  const INF = 1e9;
  const g = new Float32Array(w * h);

  // Column scan (top-down & bottom-up Manhattan on Y)
  for (let x = 0; x < w; x++) {
    let d = INF;
    for (let y = 0; y < h; y++) {
      const idx = y * w + x;
      d = mask[idx] ? d + 1 : 0;
      g[idx] = d;
    }
    d = INF;
    for (let y = h - 1; y >= 0; y--) {
      const idx = y * w + x;
      d = mask[idx] ? Math.min(g[idx], d + 1) : 0;
      g[idx] = d >= INF * 0.5 ? INF : d * d;
    }
  }

  // Row parabola lower envelope (Felzenszwalb & Huttenlocher)
  const dist = new Float32Array(w * h);
  const v = new Int32Array(w);
  const z = new Float32Array(w + 1);
  const f = new Float32Array(w);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      f[x] = g[row + x];
    }
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < w; q++) {
      let s = 0;
      while (true) {
        const r = v[k];
        if (f[q] >= INF * 0.5 && f[r] >= INF * 0.5) {
          s = Infinity;
        } else if (f[q] >= INF * 0.5) {
          s = Infinity;
        } else if (f[r] >= INF * 0.5) {
          s = -Infinity;
        } else {
          s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
        }
        if (s <= z[k] && k > 0) {
          k--;
        } else {
          if (s <= z[k] && k === 0) {
            v[0] = q;
            z[0] = -Infinity;
            z[1] = Infinity;
          } else {
            k++;
            v[k] = q;
            z[k] = s;
            z[k + 1] = Infinity;
          }
          break;
        }
      }
    }
    let idxEnv = 0;
    for (let x = 0; x < w; x++) {
      while (z[idxEnv + 1] < x) idxEnv++;
      const dx = x - v[idxEnv];
      const d2 = dx * dx + f[v[idxEnv]];
      dist[row + x] = d2 >= INF * 0.5 ? Math.min(w, h) : Math.sqrt(d2);
    }
  }
  return dist;
}

function findSoftest300Box(yBlur6) {
  const boxSize = 300;
  const stride = 60;
  const step = 4;
  const candidates = [];

  for (let gy = 0; gy <= H - boxSize; gy += stride) {
    for (let gx = 0; gx <= W - boxSize; gx += stride) {
      const vals = [];
      const grads = [];
      for (let y = gy; y < gy + boxSize - step; y += step) {
        const row = y * W;
        const rowNext = (y + step) * W;
        for (let x = gx; x < gx + boxSize - step; x += step) {
          const v = yBlur6[row + x];
          vals.push(v);
          const gxDiff = Math.abs(yBlur6[row + x + step] - v);
          const gyDiff = Math.abs(yBlur6[rowNext + x] - v);
          grads.push(gxDiff + gyDiff);
        }
      }
      vals.sort((a, b) => a - b);
      grads.sort((a, b) => a - b);
      const p5 = vals[Math.floor(0.05 * (vals.length - 1))];
      const p95 = vals[Math.floor(0.95 * (vals.length - 1))];
      const span = p95 - p5;
      const p90Grad = grads[Math.floor(0.9 * (grads.length - 1))];
      candidates.push({ x: gx, y: gy, span, p90Grad });
    }
  }

  let pool = candidates.filter((c) => c.span >= 8);
  if (pool.length === 0) pool = candidates.filter((c) => c.span >= 4);
  if (pool.length === 0) pool = candidates;
  pool.sort((a, b) => a.p90Grad - b.p90Grad || b.span - a.span);
  const best = pool[0];
  return { x: best.x, y: best.y, span: Number(best.span.toFixed(2)), p90Grad: Number(best.p90Grad.toFixed(2)) };
}

function measureH264Box(decodedRgb, box) {
  const lumaLevels = new Set();
  let flatTransitions = 0;
  let totalSteps = 0;
  const xEnd = Math.min(W, box.x + 300);
  const yEnd = Math.min(H, box.y + 300);

  for (let y = box.y; y < yEnd; y++) {
    let prevY = -1;
    for (let x = box.x; x < xEnd; x++) {
      const idx = (y * W + x) * 3;
      const l8 = Math.round(
        0.2126 * decodedRgb[idx] + 0.7152 * decodedRgb[idx + 1] + 0.0722 * decodedRgb[idx + 2]
      );
      lumaLevels.add(l8);
      if (prevY !== -1) {
        totalSteps++;
        if (l8 === prevY) flatTransitions++;
      }
      prevY = l8;
    }
  }

  return {
    uniqueLumaLevels: lumaLevels.size,
    flatPct: Number(((flatTransitions / Math.max(1, totalSteps)) * 100).toFixed(1)),
  };
}

function analyzeImage(item, tmpDir) {
  const origSize = readPngHeaderSize(item.path);
  const rgb = decodePngNormalizedRgb24(item.path);

  const Y = new Float32Array(N);
  const Lrel = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    const r = rgb[o];
    const g = rgb[o + 1];
    const b = rgb[o + 2];
    Y[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    Lrel[i] = relLuminanceRgb(r, g, b);
  }

  const Yblur4 = blurFloat2D(Y, W, H, [3, 4, 4]);
  const Yblur6 = blurFloat2D(Y, W, H, [5, 6, 6]);
  const LrelBlur6 = blurFloat2D(Lrel, W, H, [5, 6, 6]);

  // 1 & 2. CR_muc & CR_do in Quote zone (p2 luminance)
  const quoteLrel = extractBoxValues(LrelBlur6, QUOTE_BOX);
  const LquoteP2 = percentileFloat(quoteLrel, 0.02);
  const crMuc = contrastRatio(LquoteP2, L_INK);
  const crDo = contrastRatio(LquoteP2, L_RED);

  // 3. Em_san_khau in Stage zone on Yblur4
  const stageVals = extractBoxValues(Yblur4, STAGE_BOX);
  const stageMed = percentileFloat(stageVals, 0.5);
  const edgeVecs = [
    [20, 0],
    [0, 20],
    [14, 14],
    [14, -14],
  ];
  const stageEdges = [];
  let stageMaxEdgePct = 0;
  for (let y = STAGE_BOX.y1; y <= STAGE_BOX.y2; y++) {
    for (let x = STAGE_BOX.x1; x <= STAGE_BOX.x2; x++) {
      const v1 = Yblur4[y * W + x];
      for (const [dx, dy] of edgeVecs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < STAGE_BOX.x1 || nx > STAGE_BOX.x2 || ny < STAGE_BOX.y1 || ny > STAGE_BOX.y2) {
          continue;
        }
        const v2 = Yblur4[ny * W + nx];
        const denom = Math.max(1, Math.max(v1, v2));
        const pct = (Math.abs(v2 - v1) / denom) * 100;
        if (pct > stageMaxEdgePct) stageMaxEdgePct = pct;
        if ((x & 3) === 0 && (y & 3) === 0) stageEdges.push(pct);
      }
    }
  }
  stageEdges.sort((a, b) => a - b);
  const stageP99EdgePct = stageEdges[Math.floor(0.99 * (stageEdges.length - 1))] ?? stageMaxEdgePct;

  // 4 & 6. Med whole image (Choi) + Chói cục bộ (p99.5) + Ti_le_toi
  const medAll = percentileFloat(Y, 0.5);
  const brightP995 = percentileFloat(Y, 0.995);
  const brightCornerExcessPct = ((brightP995 / Math.max(1, medAll)) - 1) * 100;
  const darkCut = 0.75 * medAll;
  let darkCount = 0;
  for (let i = 0; i < N; i++) {
    if (Y[i] < darkCut) darkCount++;
  }
  const darkRatioPct = (darkCount / N) * 100;

  // Also record linear L99.5 vs L50 in JSON for threshold diagnostics
  const Lmed = percentileFloat(Lrel, 0.5);
  const Lp995 = percentileFloat(Lrel, 0.995);
  const brightCornerLinPct = ((Lp995 / Math.max(1e-6, Lmed)) - 1) * 100;

  // 5 & 8. Dai_sang_qua_chu & Ti_le_bong on Yblur6
  const p10Blur6 = percentileFloat(Yblur6, 0.1);
  const p90Blur6 = percentileFloat(Yblur6, 0.9);
  const shadowRatio = p10Blur6 / Math.max(1, p90Blur6);

  const brightMaskCut = 0.9 * p90Blur6;
  const brightMask = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    brightMask[i] = Yblur6[i] >= brightMaskCut ? 1 : 0;
  }
  const distDark = distanceToDarkMask(brightMask, W, H);
  let maxDistInQuote = 0;
  let quoteBrightPx = 0;
  let quoteTotalPx = 0;
  let maxHorizRunPx = 0;
  for (let y = QUOTE_BOX.y1; y <= QUOTE_BOX.y2; y++) {
    let curRun = 0;
    for (let x = QUOTE_BOX.x1; x <= QUOTE_BOX.x2; x++) {
      const idx = y * W + x;
      quoteTotalPx++;
      if (brightMask[idx]) {
        quoteBrightPx++;
        curRun++;
        if (curRun > maxHorizRunPx) maxHorizRunPx = curRun;
        if (distDark[idx] > maxDistInQuote) maxDistInQuote = distDark[idx];
      } else {
        curRun = 0;
      }
    }
  }
  const bandWidthPx = 2 * maxDistInQuote;
  const brightQuotePct = (quoteBrightPx / Math.max(1, quoteTotalPx)) * 100;

  // 7. B/R_sang on pixels with raw Y >= p90Raw
  const p90Raw = percentileFloat(Y, 0.9);
  let brSum = 0;
  let brCount = 0;
  for (let i = 0; i < N; i++) {
    if (Y[i] >= p90Raw) {
      const o = i * 3;
      const r = Math.max(1, rgb[o]);
      const b = rgb[o + 2];
      brSum += b / r;
      brCount++;
    }
  }
  const brBright = brCount > 0 ? brSum / brCount : 0;

  // 9. H264 base CRF 19 static 2s clip
  const h264Box = findSoftest300Box(Yblur6);
  const tmpMp4 = path.join(tmpDir, `${item.stem}.mp4`);
  const decodedRgb = encodeStaticClipAndDecodeOneFrame(item.path, tmpMp4);
  if (fs.existsSync(tmpMp4)) fs.unlinkSync(tmpMp4);
  const h264Stats = measureH264Box(decodedRgb, h264Box);

  // 3-level evaluation per metric: 'ok' | 'warn' | 'fail' | 'info'
  const statuses = {
    crMuc:
      crMuc >= THRESHOLDS.crMucOkMin
        ? 'ok'
        : crMuc >= THRESHOLDS.crMucWarnMin
          ? 'warn'
          : 'fail',
    crDo:
      crDo >= THRESHOLDS.crDoOkMin
        ? 'ok'
        : crDo >= THRESHOLDS.crDoWarnMin
          ? 'warn'
          : 'fail',
    // Êm_sân_khấu: cạnh bóng chỉ ghi nhận (info), chỉ trung vị >= 200 mới xét đạt/cần xem
    emSanKhau: stageMed >= THRESHOLDS.stageMedMin ? 'ok' : 'warn',
    tiLeToi: darkRatioPct <= THRESHOLDS.darkRatioMaxPct ? 'ok' : 'fail',
    daiSangQuaChu: bandWidthPx >= THRESHOLDS.bandWidthMinPx ? 'ok' : 'warn',
    choi: medAll <= THRESHOLDS.brightMedMax ? 'ok' : 'fail',
    choiCucBo: 'info',
    brSang:
      brBright >= THRESHOLDS.brBrightOkMin
        ? 'ok'
        : brBright >= THRESHOLDS.brBrightWarnMin
          ? 'warn'
          : 'fail',
    tiLeBong: 'info',
    h264:
      h264Stats.flatPct > THRESHOLDS.h264FlatWarnMaxPct ||
      h264Stats.uniqueLumaLevels < THRESHOLDS.h264LevelsFailLt
        ? 'fail'
        : h264Stats.flatPct <= THRESHOLDS.h264FlatOkMaxPct &&
            h264Stats.uniqueLumaLevels >= THRESHOLDS.h264LevelsOkMin
          ? 'ok'
          : 'warn',
  };

  const checks = {
    crMuc: statuses.crMuc === 'ok',
    crDo: statuses.crDo === 'ok',
    emSanKhauMed: stageMed >= THRESHOLDS.stageMedMin,
    emSanKhau: statuses.emSanKhau === 'ok',
    tiLeToi: statuses.tiLeToi === 'ok',
    daiSangQuaChu: statuses.daiSangQuaChu === 'ok',
    choi: statuses.choi === 'ok',
    brSang: statuses.brSang === 'ok',
    h264: statuses.h264 === 'ok',
  };

  const tags = [];
  if (shadowRatio > THRESHOLDS.shadowRatioSunMax) tags.push('yên');
  if (darkRatioPct > THRESHOLDS.tagDarkMinPct) tags.push('tối');
  if (brightCornerExcessPct > THRESHOLDS.brightCornerExcessMaxPct) tags.push('chói-góc');

  const scoredKeys = [
    ['crMuc', 'CR_mực'],
    ['crDo', 'CR_đỏ'],
    ['emSanKhau', 'Êm_sân_khấu(tv)'],
    ['tiLeToi', 'Tỉ_lệ_tối'],
    ['daiSangQuaChu', 'Dải_sáng_qua_chữ'],
    ['choi', 'Chói'],
    ['brSang', 'B/R_sáng'],
    ['h264', 'H264'],
  ];
  const failMetrics = scoredKeys.filter(([k]) => statuses[k] === 'fail').map(([, label]) => label);
  const warnMetrics = scoredKeys.filter(([k]) => statuses[k] === 'warn').map(([, label]) => label);
  const failedMetrics = [...failMetrics, ...warnMetrics];

  let verdict = 'Đạt';
  if (failMetrics.length > 0) {
    verdict = 'Loại';
  } else if (warnMetrics.length > 0) {
    verdict = 'Cần xem';
  }

  return {
    item,
    origSize,
    metrics: {
      crMuc: Number(crMuc.toFixed(2)),
      crDo: Number(crDo.toFixed(2)),
      stageMaxEdgePct: Number(stageMaxEdgePct.toFixed(2)),
      stageP99EdgePct: Number(stageP99EdgePct.toFixed(2)),
      stageMed: Number(stageMed.toFixed(1)),
      darkRatioPct: Number(darkRatioPct.toFixed(1)),
      bandWidthPx: Math.round(bandWidthPx),
      maxHorizRunPx,
      brightQuotePct: Number(brightQuotePct.toFixed(1)),
      brightMed: Number(medAll.toFixed(1)),
      brightP995: Number(brightP995.toFixed(1)),
      brightCornerExcessPct: Number(brightCornerExcessPct.toFixed(1)),
      brightCornerLinPct: Number(brightCornerLinPct.toFixed(1)),
      brBright: Number(brBright.toFixed(3)),
      shadowRatio: Number(shadowRatio.toFixed(3)),
      shadowNote: shadowRatio <= THRESHOLDS.shadowRatioSunMax ? 'có nắng nhìn thấy' : 'tấm yên',
      h264Levels: h264Stats.uniqueLumaLevels,
      h264FlatPct: h264Stats.flatPct,
      h264Box,
    },
    statuses,
    checks,
    failMetrics,
    warnMetrics,
    failedMetrics,
    tags,
    verdict,
    rgb,
  };
}

// --- Pure Node PNG encoder + Resvg overlay composer ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(typeStr, data) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgb24ToPng(rgbBuf, w, h, outPath) {
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    const rawOff = y * (stride + 1);
    raw[rawOff] = 0;
    rgbBuf.copy(raw, rawOff + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

function createCanvas(w, h, bg = [245, 241, 234]) {
  const buf = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const o = i * 3;
    buf[o] = bg[0];
    buf[o + 1] = bg[1];
    buf[o + 2] = bg[2];
  }
  return { w, h, buf };
}

function downscaleBoxBlit(srcRgb, srcW, srcH, dstCanvas, dstX, dstY, dstW, dstH) {
  const sxScale = srcW / dstW;
  const syScale = srcH / dstH;
  for (let y = 0; y < dstH; y++) {
    const sy0 = Math.floor(y * syScale);
    const sy1 = Math.max(sy0 + 1, Math.min(srcH, Math.floor((y + 1) * syScale)));
    for (let x = 0; x < dstW; x++) {
      const sx0 = Math.floor(x * sxScale);
      const sx1 = Math.max(sx0 + 1, Math.min(srcW, Math.floor((x + 1) * sxScale)));
      let r = 0;
      let g = 0;
      let b = 0;
      let cnt = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const si = (sy * srcW + sx) * 3;
          r += srcRgb[si];
          g += srcRgb[si + 1];
          b += srcRgb[si + 2];
          cnt++;
        }
      }
      const di = ((dstY + y) * dstCanvas.w + (dstX + x)) * 3;
      dstCanvas.buf[di] = Math.round(r / cnt);
      dstCanvas.buf[di + 1] = Math.round(g / cnt);
      dstCanvas.buf[di + 2] = Math.round(b / cnt);
    }
  }
}

function compositeSvgOverlay(dstCanvas, svg) {
  const rendered = new Resvg(svg, {
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'Helvetica Neue',
    },
  }).render();
  const rgba = rendered.pixels;
  const n = dstCanvas.w * dstCanvas.h;
  for (let i = 0; i < n; i++) {
    const sa = rgba[i * 4 + 3] / 255;
    if (sa <= 0) continue;
    const di = i * 3;
    const inv = 1 - sa;
    dstCanvas.buf[di] = Math.round(rgba[i * 4] * sa + dstCanvas.buf[di] * inv);
    dstCanvas.buf[di + 1] = Math.round(rgba[i * 4 + 1] * sa + dstCanvas.buf[di + 1] * inv);
    dstCanvas.buf[di + 2] = Math.round(rgba[i * 4 + 2] * sa + dstCanvas.buf[di + 2] * inv);
  }
}

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function verdictStyle(verdict) {
  if (verdict === 'Đạt') return { bg: '#E1F3E8', fg: '#17663A', border: '#7BC49B' };
  if (verdict === 'Cần xem') return { bg: '#FFF1DC', fg: '#8A5300', border: '#E5B263' };
  return { bg: '#FCE4E1', fg: '#9A251B', border: '#E18E86' };
}

function statusStyle(status) {
  if (status === 'ok') return { bg: '#E1F3E8', fg: '#17663A', txt: 'ĐẠT', sym: '✓' };
  if (status === 'warn') return { bg: '#FFF1DC', fg: '#8A5300', txt: 'XEM', sym: '⚠' };
  if (status === 'fail') return { bg: '#FCE4E1', fg: '#B3261E', txt: 'LOẠI', sym: '✗' };
  return { bg: '#EDE8DF', fg: '#5D564E', txt: 'GHI', sym: '·' };
}

function renderReportCard(res, outPath) {
  const scale = 1 / 3;
  const imgW = Math.round(W * scale); // 360
  const imgH = Math.round(H * scale); // 640
  const pad = 20;
  const panelX = pad + imgW + 22;
  const panelW = 540;
  const cw = panelX + panelW + pad; // 942
  const ch = imgH + pad * 2; // 680

  const canvas = createCanvas(cw, ch, [247, 243, 236]);
  downscaleBoxBlit(res.rgb, W, H, canvas, pad, pad, imgW, imgH);

  const sx = (x) => (pad + x * scale).toFixed(1);
  const sy = (y) => (pad + y * scale).toFixed(1);
  const sw = (w) => (w * scale).toFixed(1);
  const sh = (h) => (h * scale).toFixed(1);

  const m = res.metrics;
  const st = res.statuses;
  const vs = verdictStyle(res.verdict);
  const tagsStr = res.tags.length > 0 ? res.tags.join(', ') : 'không';

  const rows = [
    ['1. CR_mực (p2 #2E2A26)', `${m.crMuc}:1`, '≥4.5 (xem≥3)', st.crMuc],
    ['2. CR_đỏ (p2 #C8432B)', `${m.crDo}:1`, '≥2.5 (xem≥1.5)', st.crDo],
    ['3. Êm_sân_khấu (cạnh / tv)', `${m.stageMaxEdgePct}% / ${m.stageMed}`, 'tv ≥ 200', st.emSanKhau],
    ['4. Tỉ_lệ_tối (<75% tv)', `${m.darkRatioPct}%`, '≤ 35%', st.tiLeToi],
    ['5. Dải_sáng_qua_chữ', `${m.bandWidthPx}px (x:${m.maxHorizRunPx})`, '≥ 150px', st.daiSangQuaChu],
    ['6. Chói (trung vị)', `${m.brightMed}`, '≤ 235', st.choi],
    ['6b. Chói_cục_bộ (p99.5)', `${m.brightP995} (+${m.brightCornerExcessPct}%)`, 'nhãn >+25%', st.choiCucBo],
    ['7. B/R_sáng (≥ p90)', `${m.brBright}`, '≥0.82 (xem≥0.80)', st.brSang],
    ['8. Tỉ_lệ_bóng', `${m.shadowRatio} (${m.shadowNote})`, '≤ 0.90 nắng', st.tiLeBong],
    ['9. H264 CRF 19 (mức / flat)', `${m.h264Levels} mức / ${m.h264FlatPct}%`, '≥20m & ≤35%', st.h264],
  ];

  const rowSvg = rows
    .map(([label, val, thr, status], idx) => {
      const ry = 144 + idx * 50;
      const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#FBF9F5';
      const ss = statusStyle(status);
      return `
        <rect x="${panelX}" y="${ry}" width="${panelW}" height="43" rx="8" fill="${rowBg}" stroke="#E6DFD3"/>
        <text x="${panelX + 12}" y="${ry + 26}" font-size="13.5" font-weight="600" fill="#2E2A26">${escapeXml(label)}</text>
        <text x="${panelX + 356}" y="${ry + 26}" text-anchor="end" font-size="13.5" font-weight="700" fill="#1F1C19">${escapeXml(val)}</text>
        <text x="${panelX + 462}" y="${ry + 26}" text-anchor="end" font-size="11.5" fill="#736A60">${escapeXml(thr)}</text>
        <rect x="${panelX + 472}" y="${ry + 9}" width="58" height="24" rx="12" fill="${ss.bg}"/>
        <text x="${panelX + 501}" y="${ry + 25}" text-anchor="middle" font-size="11" font-weight="700" fill="${ss.fg}">${ss.txt}</text>
      `;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}" font-family="Helvetica Neue, Arial, sans-serif">
    <rect x="${pad}" y="${pad}" width="${imgW}" height="${imgH}" fill="none" stroke="#C8BFB2" stroke-width="1"/>

    <!-- Stage box -->
    <rect x="${sx(STAGE_BOX.x1)}" y="${sy(STAGE_BOX.y1)}" width="${sw(STAGE_BOX.x2 - STAGE_BOX.x1)}" height="${sh(STAGE_BOX.y2 - STAGE_BOX.y1)}" fill="none" stroke="#0B7A75" stroke-width="2" stroke-dasharray="6,4"/>
    <rect x="${sx(STAGE_BOX.x1)}" y="${Number(sy(STAGE_BOX.y1)) - 18}" width="112" height="18" rx="4" fill="#0B7A75"/>
    <text x="${Number(sx(STAGE_BOX.x1)) + 6}" y="${Number(sy(STAGE_BOX.y1)) - 5}" font-size="11" font-weight="700" fill="#FFFFFF">Sân khấu 132..948</text>

    <!-- Quote box -->
    <rect x="${sx(QUOTE_BOX.x1)}" y="${sy(QUOTE_BOX.y1)}" width="${sw(QUOTE_BOX.x2 - QUOTE_BOX.x1)}" height="${sh(QUOTE_BOX.y2 - QUOTE_BOX.y1)}" fill="none" stroke="#C8432B" stroke-width="2" stroke-dasharray="6,4"/>
    <rect x="${sx(QUOTE_BOX.x1)}" y="${Number(sy(QUOTE_BOX.y1)) - 18}" width="102" height="18" rx="4" fill="#C8432B"/>
    <text x="${Number(sx(QUOTE_BOX.x1)) + 6}" y="${Number(sy(QUOTE_BOX.y1)) - 5}" font-size="11" font-weight="700" fill="#FFFFFF">Quote 116..848</text>

    <!-- H264 softest 300x300 box -->
    <rect x="${sx(m.h264Box.x)}" y="${sy(m.h264Box.y)}" width="${sw(300)}" height="${sh(300)}" fill="none" stroke="#4F46E5" stroke-width="1.8" stroke-dasharray="3,3"/>
    <rect x="${sx(m.h264Box.x)}" y="${Number(sy(m.h264Box.y)) + 2}" width="84" height="16" rx="3" fill="#4F46E5" opacity="0.88"/>
    <text x="${Number(sx(m.h264Box.x)) + 5}" y="${Number(sy(m.h264Box.y)) + 14}" font-size="10" font-weight="700" fill="#FFFFFF">H264 300×300</text>

    <!-- Right card header -->
    <text x="${panelX}" y="46" font-size="22" font-weight="700" fill="#2E2A26">${escapeXml(res.item.stem)}</text>
    <text x="${panelX}" y="70" font-size="13" fill="#6E655B">Nhóm: ${escapeXml(res.item.group)} · Ảnh gốc: ${res.origSize.width}×${res.origSize.height} · Nhãn: ${escapeXml(tagsStr)}</text>

    <rect x="${panelX + panelW - 122}" y="24" width="122" height="34" rx="17" fill="${vs.bg}" stroke="${vs.border}" stroke-width="1.5"/>
    <text x="${panelX + panelW - 61}" y="46" text-anchor="middle" font-size="15" font-weight="700" fill="${vs.fg}">${escapeXml(res.verdict)}</text>

    <text x="${panelX}" y="98" font-size="12.5" fill="#5D564E">Quote (p2): ${m.crMuc}:1 mực / ${m.crDo}:1 đỏ · Cạnh SK p99: ${m.stageP99EdgePct}% · P99.5 góc: +${m.brightCornerExcessPct}%</text>
    <line x1="${panelX}" y1="114" x2="${panelX + panelW}" y2="114" stroke="#DDD5C8" stroke-width="1"/>

    <text x="${panelX + 12}" y="134" font-size="11.5" font-weight="700" fill="#736A60">CHỈ SỐ</text>
    <text x="${panelX + 356}" y="134" text-anchor="end" font-size="11.5" font-weight="700" fill="#736A60">GIÁ TRỊ ĐO</text>
    <text x="${panelX + 462}" y="134" text-anchor="end" font-size="11.5" font-weight="700" fill="#736A60">NGƯỠNG</text>
    <text x="${panelX + 501}" y="134" text-anchor="middle" font-size="11.5" font-weight="700" fill="#736A60">KQ</text>

    ${rowSvg}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, cw, ch, outPath);
}

function renderThumbnailGrid(results, outPath) {
  const thumbW = Math.round(W / 4); // 270
  const thumbH = Math.round(H / 4); // 480
  const maxCols = 6;
  const padX = 24;
  const padY = 24;
  const gapX = 18;
  const gapY = 22;
  const headerH = 54;
  const groupHeaderH = 34;
  const labelTopH = 34;
  const labelBotH = 44;
  const cardH = labelTopH + thumbH + labelBotH;

  // Group results while preserving order
  const groups = [];
  const byGroup = new Map();
  for (const r of results) {
    if (!byGroup.has(r.item.group)) {
      const g = { name: r.item.group, items: [] };
      byGroup.set(r.item.group, g);
      groups.push(g);
    }
    byGroup.get(r.item.group).items.push(r);
  }

  const maxRowItems = Math.min(
    maxCols,
    Math.max(1, ...groups.map((g) => Math.min(maxCols, g.items.length)))
  );
  const gridW = padX * 2 + maxRowItems * thumbW + Math.max(0, maxRowItems - 1) * gapX;

  let curY = headerH + padY;
  const placements = [];
  const groupBanners = [];

  for (const grp of groups) {
    groupBanners.push({ y: curY, name: grp.name, count: grp.items.length });
    curY += groupHeaderH;
    const rows = Math.ceil(grp.items.length / maxCols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < maxCols; c++) {
        const idx = r * maxCols + c;
        if (idx >= grp.items.length) break;
        const x = padX + c * (thumbW + gapX);
        const y = curY + r * (cardH + gapY);
        placements.push({ res: grp.items[idx], x, y });
      }
    }
    curY += rows * cardH + Math.max(0, rows - 1) * gapY + 26;
  }

  const gridH = curY + padY - 10;
  const canvas = createCanvas(gridW, gridH, [244, 240, 233]);

  for (const p of placements) {
    downscaleBoxBlit(p.res.rgb, W, H, canvas, p.x, p.y + labelTopH, thumbW, thumbH);
  }

  const countOk = results.filter((r) => r.verdict === 'Đạt').length;
  const countWarn = results.filter((r) => r.verdict === 'Cần xem').length;
  const countNo = results.filter((r) => r.verdict === 'Loại').length;

  const bannerSvg = groupBanners
    .map(
      (g) => `
      <text x="${padX}" y="${g.y + 22}" font-size="16" font-weight="700" fill="#2E2A26">Nhóm: ${escapeXml(g.name)} (${g.count} tấm)</text>
      <line x1="${padX}" y1="${g.y + 29}" x2="${gridW - padX}" y2="${g.y + 29}" stroke="#D8D0C2" stroke-width="1"/>
    `
    )
    .join('\n');

  const cardsSvg = placements
    .map(({ res, x, y }) => {
      const vs = verdictStyle(res.verdict);
      const m = res.metrics;
      const tagsTxt = res.tags.length > 0 ? `[${res.tags.join(',')}]` : '';
      const imgY = y + labelTopH;
      const botY = imgY + thumbH;
      const summaryParts = [];
      if (res.failMetrics.length > 0) summaryParts.push(`Loại: ${res.failMetrics.join(',')}`);
      if (res.warnMetrics.length > 0) summaryParts.push(`Xem: ${res.warnMetrics.join(',')}`);
      const rawFails = summaryParts.length > 0 ? summaryParts.join(' · ') : 'Đạt 8/8 chỉ số';
      const maxLen = 33;
      const failsTxt = rawFails.length > maxLen ? `${rawFails.slice(0, maxLen - 1)}…` : rawFails;
      const botColor =
        res.failMetrics.length > 0 ? '#9A251B' : res.warnMetrics.length > 0 ? '#8A5300' : '#17663A';
      return `
        <rect x="${x}" y="${y}" width="${thumbW}" height="${cardH}" rx="8" fill="none" stroke="#CFC6B8" stroke-width="1.2"/>
        <rect x="${x}" y="${y}" width="${thumbW}" height="${labelTopH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${y + labelTopH - 8}" width="${thumbW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 10}" y="${y + 22}" font-size="13.5" font-weight="700" fill="#2E2A26">${escapeXml(res.item.stem)}</text>
        <rect x="${x + thumbW - 78}" y="${y + 6}" width="70" height="22" rx="11" fill="${vs.bg}" stroke="${vs.border}"/>
        <text x="${x + thumbW - 43}" y="${y + 21}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${vs.fg}">${escapeXml(res.verdict)}</text>

        <rect x="${x}" y="${botY}" width="${thumbW}" height="${labelBotH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${botY}" width="${thumbW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 9}" y="${botY + 17}" font-size="11" font-weight="600" fill="#2E2A26">CR ${m.crMuc}/${m.crDo} · B/R ${m.brBright} · H264 ${m.h264Levels}/${m.h264FlatPct}%</text>
        <text x="${x + 9}" y="${botY + 35}" font-size="11" fill="${botColor}">${escapeXml(failsTxt)} ${escapeXml(tagsTxt)}</text>
      `;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gridW}" height="${gridH}" viewBox="0 0 ${gridW} ${gridH}" font-family="Helvetica Neue, Arial, sans-serif">
    <text x="${padX}" y="34" font-size="21" font-weight="700" fill="#2E2A26">TQ15b — Lưới thumbnail 1/4 (270×480) · ${results.length} tấm</text>
    <text x="${gridW - padX}" y="34" text-anchor="end" font-size="14" font-weight="600" fill="#4A433C">Đạt: ${countOk} · Cần xem: ${countWarn} · Loại: ${countNo}</text>
    <line x1="${padX}" y1="48" x2="${gridW - padX}" y2="48" stroke="#C8BFB2" stroke-width="1.2"/>
    ${bannerSvg}
    ${cardsSvg}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, gridW, gridH, outPath);
}

function buildMarkdownTable(results, includeCardLink = true) {
  const mark = (status) => {
    if (status === 'ok') return '✓';
    if (status === 'warn') return '⚠';
    if (status === 'fail') return '✗';
    return '·';
  };
  const lines = [
    '# TQ15b — Bảng tổng lọc tấm nền giấy (ngưỡng mới)',
    '',
    `- Tổng số tấm: **${results.length}** (Đạt: **${results.filter((r) => r.verdict === 'Đạt').length}**, Cần xem: **${results.filter((r) => r.verdict === 'Cần xem').length}**, Loại: **${results.filter((r) => r.verdict === 'Loại').length}**)`,
    '- Ngưỡng 3 mức: `CR_mực` (≥4.5 / xem 3.0–4.5 / <3.0), `CR_đỏ` (≥2.5 / xem 1.5–2.5 / <1.5), `Êm_sân_khấu` (**cạnh chỉ ghi nhận**, `tv ≥ 200`), `Tỉ_lệ_tối` (≤35% / >35% loại), `Dải_sáng_qua_chữ` (≥150px), `Chói` (≤235) + `Chói_cục_bộ` (`p99.5`, >+25% so trung vị gắn `chói-góc`), `B/R_sáng` (≥0.82 / xem 0.80–0.82 / <0.80), `H264` (`flat ≤35% & mức≥20` / xem `flat 35–45%` hoặc `mức 15–19` / loại `flat >45%` hoặc `mức <15`).',
    '- Nhãn thư viện: `yên` (`p10/p90 > 0.90`), `tối` (`Tỉ_lệ_tối > 25%`), `chói-góc` (`p99.5 > 1.25 × trung vị`).',
    '- Kết luận 3 mức: **`Đạt`** (0 lỗi, 0 cảnh báo) · **`Cần xem`** (0 loại, ≥1 cảnh báo `⚠`) · **`Loại`** (≥1 lỗi `✗`).',
    '',
    `| Nhóm | Tấm | 1. CR_mực | 2. CR_đỏ | 3. Êm_sân_khấu (cạnh ghi chú / tv) | 4. Tỉ_lệ_tối | 5. Dải_sáng_qua_chữ | 6. Chói (tv) | 6b. Chói_cục_bộ (p99.5) | 7. B/R_sáng | 8. Tỉ_lệ_bóng | 9. H264 (mức / flat%) | Nhãn | Kết luận |${includeCardLink ? ' Ảnh chi tiết |' : ''}`,
    `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |${includeCardLink ? ' :--- |' : ''}`,
  ];

  for (const r of results) {
    const m = r.metrics;
    const s = r.statuses;
    const tags = r.tags.length > 0 ? r.tags.join(', ') : '—';
    const cardName = `${r.item.stem}-bao-cao.png`;
    lines.push(
      `| ${r.item.group} | \`${r.item.stem}\` | ${m.crMuc} ${mark(s.crMuc)} | ${m.crDo} ${mark(s.crDo)} | ${m.stageMaxEdgePct}% / ${m.stageMed} ${mark(s.emSanKhau)} | ${m.darkRatioPct}% ${mark(s.tiLeToi)} | ${m.bandWidthPx}px (x:${m.maxHorizRunPx}) ${mark(s.daiSangQuaChu)} | ${m.brightMed} ${mark(s.choi)} | ${m.brightP995} (+${m.brightCornerExcessPct}%) | ${m.brBright} ${mark(s.brSang)} | ${m.shadowRatio} (${m.shadowNote}) | ${m.h264Levels} / ${m.h264FlatPct}% ${mark(s.h264)} | ${tags} | **${r.verdict}** |${includeCardLink ? ` [${cardName}](./${cardName}) |` : ''}`
    );
  }
  lines.push('');
  return lines.join('\n');
}

function main() {
  const { inputs, refs, outDir, mdName, jsonName, writeThumb, writeCards } = parseArgs(
    process.argv.slice(2)
  );
  if (inputs.length === 0 && refs.length === 0) {
    printUsage();
    process.exit(1);
  }

  const items = collectItems(inputs, refs);
  if (items.length === 0) {
    throw new Error('Không tìm thấy file .png nào trong các đường dẫn đầu vào.');
  }

  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tq15a-h264-'));

  console.log(`Đang chấm ${items.length} tấm nền giấy -> ${path.relative(ROOT, outDir)} ...`);
  const results = [];
  try {
    for (const item of items) {
      const res = analyzeImage(item, tmpDir);
      if (writeCards) {
        const cardPath = path.join(outDir, `${item.stem}-bao-cao.png`);
        renderReportCard(res, cardPath);
      }
      results.push(res);
      const m = res.metrics;
      console.log(
        `  [${item.group}] ${item.stem.padEnd(18)} => ${res.verdict.padEnd(7)} | CR=${m.crMuc}/${m.crDo} | stage=${m.stageMaxEdgePct}%/${m.stageMed} | med=${m.brightMed} p99.5=${m.brightP995}(+${m.brightCornerExcessPct}%) | B/R=${m.brBright} | H264=${m.h264Levels}(${m.h264FlatPct}%) | tags=[${res.tags.join(',')}]`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const thumbPath = path.join(outDir, 'tam-thumb.png');
  if (writeThumb) {
    renderThumbnailGrid(results, thumbPath);
  }

  const mdPath = path.join(outDir, mdName);
  fs.writeFileSync(mdPath, buildMarkdownTable(results, writeCards), 'utf8');

  const jsonPath = path.join(outDir, jsonName);
  const jsonPayload = {
    generatedAt: new Date().toISOString(),
    thresholds: THRESHOLDS,
    zones: { stage: STAGE_BOX, quote: QUOTE_BOX },
    count: results.length,
    results: results.map((r) => ({
      group: r.item.group,
      stem: r.item.stem,
      fileName: r.item.fileName,
      relPath: r.item.relPath,
      origSize: r.origSize,
      metrics: r.metrics,
      statuses: r.statuses,
      checks: r.checks,
      failMetrics: r.failMetrics,
      warnMetrics: r.warnMetrics,
      failedMetrics: r.failedMetrics,
      tags: r.tags,
      verdict: r.verdict,
      reportCard: writeCards ? `${r.item.stem}-bao-cao.png` : null,
    })),
  };
  fs.writeFileSync(jsonPath, JSON.stringify(jsonPayload, null, 2), 'utf8');

  console.log(
    `\nĐã xuất:\n  - ${mdPath}\n  - ${jsonPath}${writeThumb ? `\n  - ${thumbPath}` : ''}${writeCards ? `\n  - ${results.length} ảnh *-bao-cao.png` : ''}`
  );
}

main();
