#!/usr/bin/env node
/**
 * TQ15b — Chỉnh ánh sáng tầng thấp (lp, sigma~40px) và giữ nguyên thớ giấy (chi_tiet),
 * xuất 10 biến thể (nhẹ / mạnh) + thumbnail 1/4 + ghép trước/sau trên khung Chén 32.
 *
 * Chạy toàn bộ TQ15b:
 *   node scripts/nen-chinh-tam.mjs --batch-tq15b
 *
 * Chỉnh lẻ 1 tấm:
 *   node scripts/nen-chinh-tam.mjs --in <nguồn.png> --out <đích.png> --ah 0.85 --as 0.85 --sm 0
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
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

const LAB_ENTRY = path.join(ROOT, 'scripts/tq10-paper-lab.tsx');
const CUP_32_PATH = path.join(ROOT, 'data/cups/quote-032.json');
const DEFAULT_OUT_DIR = path.join(ROOT, 'qa-artifacts-ci/TQ15b-chinh');

const TQ15B_SPECS = [
  {
    stem: 'H1-goc-cham',
    src: 'docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H1-goc-cham.png',
    note: 'Giảm chói góc trên-phải, giữ hình mảng sáng',
    nhe: { ah: 0.6, as: 1.0, sm: 0 },
    manh: { ah: 0.4, as: 1.0, sm: 0 },
  },
  {
    stem: 'H2-khe-hep',
    src: 'docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H2-khe-hep.png',
    note: 'Giảm cường độ nắng khe',
    nhe: { ah: 0.85, as: 0.85, sm: 0 },
    manh: { ah: 0.7, as: 0.7, sm: 0 },
  },
  {
    stem: 'G1-khung-cua',
    src: 'docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G1-khung-cua.png',
    note: 'Bớt gắt, vẫn thấy hình khung',
    nhe: { ah: 1.0, as: 0.88, sm: 14 },
    manh: { ah: 1.0, as: 0.78, sm: 28 },
  },
  {
    stem: 'G2-canh-cua-he',
    src: 'docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G2-canh-cua-he.png',
    note: 'Bớt gắt, vẫn thấy mảng cửa hé',
    nhe: { ah: 1.0, as: 0.88, sm: 14 },
    manh: { ah: 1.0, as: 0.78, sm: 28 },
  },
  {
    stem: 'H6-kinh-mo',
    src: 'docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H6-kinh-mo.png',
    note: 'Giảm sáng một chút, giữ mảng kính mờ',
    nhe: { ah: 0.88, as: 1.0, sm: 0 },
    manh: { ah: 0.75, as: 1.0, sm: 0 },
  },
];

function parseArgs(argv) {
  const opts = {
    mode: 'batch',
    inPath: '',
    outPath: '',
    outDir: DEFAULT_OUT_DIR,
    ah: 1.0,
    as: 1.0,
    sm: 0.0,
    skipPreview: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--batch-tq15b') {
      opts.mode = 'batch';
    } else if (a === '--muc') {
      opts.mode = 'muc';
    } else if (a === '--muc-one') {
      opts.mode = 'muc-one';
    } else if (a === '--in') {
      if (opts.mode !== 'muc-one') opts.mode = 'single';
      opts.inPath = path.resolve(ROOT, argv[++i]);
    } else if (a === '--out') {
      const val = path.resolve(ROOT, argv[++i]);
      if (opts.mode === 'single' || opts.mode === 'muc-one') opts.outPath = val;
      else opts.outDir = val;
    } else if (a === '--ah') {
      opts.ah = Number(argv[++i]);
    } else if (a === '--as') {
      opts.as = Number(argv[++i]);
    } else if (a === '--sm') {
      opts.sm = Number(argv[++i]);
    } else if (a === '--skip-preview') {
      opts.skipPreview = true;
    } else if (a === '--help' || a === '-h') {
      console.log(
        [
          'Cách dùng:',
          '  node scripts/nen-chinh-tam.mjs --batch-tq15b [--out qa-artifacts-ci/TQ15b-chinh]',
          '  node scripts/nen-chinh-tam.mjs --muc',
          '  node scripts/nen-chinh-tam.mjs --muc-one --in <nguồn.png> --out <muc.png>',
          '  node scripts/nen-chinh-tam.mjs --in <nguồn.png> --out <đích.png> [--ah 1] [--as 1] [--sm 0]',
        ].join('\n')
      );
      process.exit(0);
    } else {
      throw new Error(`Tham số không hợp lệ: ${a}`);
    }
  }
  if ((opts.mode === 'single' || opts.mode === 'muc-one') && (!opts.inPath || !opts.outPath)) {
    throw new Error(`Chế độ ${opts.mode === 'muc-one' ? '--muc-one' : '--in'} cần truyền đủ --in và --out`);
  }
  return opts;
}

function decodePngRgb24(pngPath, cover = false) {
  const vf = cover
    ? `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=bicubic,crop=${W}:${H}`
    : `scale=${W}:${H}:flags=bicubic`;
  const raw = execFileSync(
    FFMPEG,
    [
      '-v',
      'error',
      '-i',
      pngPath,
      '-vf',
      vf,
      '-f',
      'image2pipe',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: N * 3 + 2 * 1024 * 1024, env: FF_ENV }
  );
  if (raw.length !== N * 3) {
    throw new Error(`Không giải mã được ${pngPath}: ${raw.length}`);
  }
  return raw;
}

function boxBlurH(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = src[row] * (r + 1);
    for (let dx = 1; dx <= r; dx++) sum += src[row + Math.min(w - 1, dx)];
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum * inv;
      sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
}

function boxBlurV(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let sum = src[x] * (r + 1);
    for (let dy = 1; dy <= r; dy++) sum += src[Math.min(h - 1, dy) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      sum += src[Math.min(h - 1, y + r + 1) * w + x] - src[Math.max(0, y - r) * w + x];
    }
  }
}

function blurFloat2D(src, w, h, radii) {
  let cur = new Float32Array(src);
  const tmp = new Float32Array(w * h);
  for (const r of radii) {
    boxBlurH(cur, tmp, w, h, r);
    boxBlurV(tmp, cur, w, h, r);
  }
  return cur;
}

function radiiForSigma(sigma) {
  // 3-pass box blur radius r gives sigma = sqrt(r*(r+1)).
  // Example: sigma=40 => [39,40,40] (40.17px); sigma=14 => [13,14,14] (14.17px); sigma=28 => [27,28,28] (28.17px).
  const rHi = Math.max(1, Math.round(sigma));
  const rLo = Math.max(1, rHi - 1);
  return [rLo, rHi, rHi];
}

function adjustPaperLighting(srcRgb, { ah = 1.0, as = 1.0, sm = 0.0 }) {
  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    Y[i] = 0.2126 * srcRgb[o] + 0.7152 * srcRgb[o + 1] + 0.0722 * srcRgb[o + 2];
  }

  // 1) Tách tần thấp lp (sigma ~ 40px)
  const lp = blurFloat2D(Y, W, H, radiiForSigma(40));
  const sorted = Float32Array.from(lp);
  sorted.sort();
  const M = Math.max(1, sorted[Math.floor(0.5 * (sorted.length - 1))]);

  // 2) Nén sáng (αh) và nén tối (αs) quanh trung vị M
  const lpComp = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = Math.max(1e-3, lp[i]);
    const ratio = v / M;
    const exp = v > M ? ah : as;
    lpComp[i] = M * Math.pow(ratio, exp);
  }

  // 3) Làm mờ thêm lp với σm nếu sm > 0
  const lpOut = sm > 0.5 ? blurFloat2D(lpComp, W, H, radiiForSigma(sm)) : lpComp;

  // 4) Nhân tỉ lệ lp'/lp lên cả 3 kênh để giữ nguyên chi_tiet & tông màu gốc
  const dstRgb = Buffer.allocUnsafe(N * 3);
  for (let i = 0; i < N; i++) {
    const scale = lpOut[i] / Math.max(1.0, lp[i]);
    const o = i * 3;
    dstRgb[o] = Math.max(0, Math.min(255, Math.round(srcRgb[o] * scale)));
    dstRgb[o + 1] = Math.max(0, Math.min(255, Math.round(srcRgb[o + 1] * scale)));
    dstRgb[o + 2] = Math.max(0, Math.min(255, Math.round(srcRgb[o + 2] * scale)));
  }

  return { dstRgb, lpMed: Number(M.toFixed(1)) };
}

// --- Pure Node PNG encoder + Resvg composer ---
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

function encodeGray8ToPng(grayBuf, w, h, outPath) {
  const stride = w;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    const rawOff = y * (stride + 1);
    raw[rawOff] = 0;
    grayBuf.copy(raw, rawOff + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 0; // grayscale
  const idat = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

/**
 * TQ16: Trích mặt nạ thớ giấy chi_tiet từ 7 tấm thư viện (cùng phân rã lp σ≈40px).
 * Chỗ sợi nổi sáng hơn lp (chi_tiet > 1) -> tối dần về 0 (mực ăn nhạt hơn);
 * chỗ lõm tối hơn lp (chi_tiet < 1) -> sáng về 255 (mực đậm đủ).
 */
function buildInkFiberMask(srcRgb) {
  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    Y[i] = 0.2126 * srcRgb[o] + 0.7152 * srcRgb[o + 1] + 0.0722 * srcRgb[o + 2];
  }
  const lp = blurFloat2D(Y, W, H, radiiForSigma(40));
  const dev = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dev[i] = Y[i] / Math.max(1.0, lp[i]) - 1.0;
  }
  const sorted = Float32Array.from(dev);
  sorted.sort();
  const p02 = sorted[Math.floor(0.02 * (sorted.length - 1))];
  const p98 = sorted[Math.floor(0.98 * (sorted.length - 1))];
  const span = Math.max(1e-4, p98 - p02);

  const gray = Buffer.allocUnsafe(N);
  for (let i = 0; i < N; i++) {
    const t = Math.max(0, Math.min(1, (dev[i] - p02) / span));
    gray[i] = Math.round(255 * (1 - t));
  }
  return { gray, p02, p98 };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeZeroMeanUnitStd(arr) {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  const mean = sum / arr.length;
  let sq = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - mean;
    sq += d * d;
  }
  const invStd = 1 / (Math.sqrt(sq / arr.length) + 1e-6);
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    out[i] = (arr[i] - mean) * invStd;
  }
  return out;
}

/**
 * TQ48: Mặt nạ tĩnh "In sách" (`muc/<id>-in.png`) theo tham số bản 2:
 *   hp = (L - blur(L, σ≈2.5px)) / std
 *   mod = clamp(1 - 0.16*clamp(hp,-2.5,2.5) - 0.05*lowv - 0.06*clamp(speck,-3,3), 0.55, 1.15)
 * Lưu kênh alpha phủ mực `clamp(mod, 0.55, 1.0) * 255` (xám 8-bit 1080×1920), bất biến giữa các khung.
 */
function buildInkPrintMask(srcRgb) {
  const L = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    L[i] = (0.2126 * srcRgb[o] + 0.7152 * srcRgb[o + 1] + 0.0722 * srcRgb[o + 2]) / 255;
  }
  // 3-pass box blur radius 2 => sigma = sqrt(6) ≈ 2.45px (~2.5px ở 1080x1920)
  const lp = blurFloat2D(L, W, H, [2, 2, 2]);
  const hpRaw = new Float32Array(N);
  for (let i = 0; i < N; i++) hpRaw[i] = L[i] - lp[i];
  const hp = normalizeZeroMeanUnitStd(hpRaw);

  // Nhiễu tất định (seed 7) cho biến thiên chậm (σ≈35px) và lốm đốm mịn (σ≈0.7-0.8px)
  const rng = mulberry32(7);
  const noiseA = new Float32Array(N);
  const noiseB = new Float32Array(N);
  for (let i = 0; i < N; i++) noiseA[i] = rng();
  for (let i = 0; i < N; i++) noiseB[i] = rng();

  const lowv = normalizeZeroMeanUnitStd(blurFloat2D(noiseA, W, H, radiiForSigma(35)));
  const speck = normalizeZeroMeanUnitStd(blurFloat2D(noiseB, W, H, [1]));

  const gray = Buffer.allocUnsafe(N);
  let minMod = 1.0;
  let sumMod = 0;
  for (let i = 0; i < N; i++) {
    const hpC = Math.max(-2.5, Math.min(2.5, hp[i]));
    const spC = Math.max(-3.0, Math.min(3.0, speck[i]));
    const modRaw = 1.0 - 0.16 * hpC - 0.05 * lowv[i] - 0.06 * spC;
    const modClamped = Math.max(0.55, Math.min(1.15, modRaw));
    const covAlpha = Math.min(1.0, modClamped);
    if (covAlpha < minMod) minMod = covAlpha;
    sumMod += covAlpha;
    gray[i] = Math.round(covAlpha * 255);
  }
  return { gray, minMod, meanMod: sumMod / N };
}

function resolvePrintMaskPath(mucOutPath) {
  const dir = path.dirname(mucOutPath);
  const ext = path.extname(mucOutPath) || '.png';
  const base = path.basename(mucOutPath, ext);
  return path.join(dir, `${base}-in${ext}`);
}

function generateLibraryInkMasks() {
  const libDir = path.join(ROOT, 'public/nen-giay/thu-vien');
  const mucDir = path.join(libDir, 'muc');
  fs.mkdirSync(mucDir, { recursive: true });
  const ids = ['g3', 'g5', 'h6', 'h1', 'g4', 'b1'];
  console.log(`Đang xuất ${ids.length} bộ mặt nạ mực + in sách (xám 1080×1920) -> ${path.relative(ROOT, mucDir)} ...`);
  for (const id of ids) {
    const srcPng = path.join(libDir, `${id}.png`);
    const outPng = path.join(mucDir, `${id}.png`);
    const outPrintPng = path.join(mucDir, `${id}-in.png`);
    const srcRgb = decodePngRgb24(srcPng);
    const { gray, p02, p98 } = buildInkFiberMask(srcRgb);
    encodeGray8ToPng(gray, W, H, outPng);
    const printRes = buildInkPrintMask(srcRgb);
    encodeGray8ToPng(printRes.gray, W, H, outPrintPng);
    console.log(
      `  + muc/${id}.png (p02=${p02.toFixed(4)}..p98=${p98.toFixed(4)}) + muc/${id}-in.png (mean=${printRes.meanMod.toFixed(3)}, min=${printRes.minMod.toFixed(2)})`
    );
  }
  // TQ54: Tấm nền bìa riêng (vd thu-vien/bia/b1.png) nếu có
  const biaDir = path.join(libDir, 'bia');
  const biaMucDir = path.join(biaDir, 'muc');
  if (fs.existsSync(biaDir)) {
    for (const id of ids) {
      const biaSrc = path.join(biaDir, `${id}.png`);
      if (!fs.existsSync(biaSrc)) continue;
      fs.mkdirSync(biaMucDir, { recursive: true });
      const srcRgb = decodePngRgb24(biaSrc);
      const { gray, p02, p98 } = buildInkFiberMask(srcRgb);
      encodeGray8ToPng(gray, W, H, path.join(biaMucDir, `${id}.png`));
      const printRes = buildInkPrintMask(srcRgb);
      encodeGray8ToPng(printRes.gray, W, H, path.join(biaMucDir, `${id}-in.png`));
      console.log(
        `  + bia/muc/${id}.png (p02=${p02.toFixed(4)}..p98=${p98.toFixed(4)}) + bia/muc/${id}-in.png (mean=${printRes.meanMod.toFixed(3)})`
      );
    }
  }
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
    font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica Neue' },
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

function formatParams(p) {
  const parts = [];
  if (p.ah !== 1) parts.push(`αh=${p.ah.toFixed(2)}`);
  if (p.as !== 1) parts.push(`αs=${p.as.toFixed(2)}`);
  if (p.sm > 0) parts.push(`σm=${p.sm}`);
  return parts.join(', ');
}

function renderVariantThumbGrid(variants, outPath) {
  const thumbW = Math.round(W / 4); // 270
  const thumbH = Math.round(H / 4); // 480
  const cols = 5;
  const rows = 2; // row 0 = nhe, row 1 = manh
  const padX = 24;
  const padY = 24;
  const gapX = 18;
  const gapY = 22;
  const headerH = 52;
  const topLabelH = 34;
  const botLabelH = 30;
  const cardH = topLabelH + thumbH + botLabelH;

  const gridW = padX * 2 + cols * thumbW + (cols - 1) * gapX;
  const gridH = headerH + padY + rows * cardH + (rows - 1) * gapY + padY;
  const canvas = createCanvas(gridW, gridH, [244, 240, 233]);

  const ordered = [
    ...variants.filter((v) => v.level === 'nhe'),
    ...variants.filter((v) => v.level === 'manh'),
  ];

  const cardsSvg = ordered
    .map((v, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = padX + c * (thumbW + gapX);
      const y = headerH + padY + r * (cardH + gapY);
      downscaleBoxBlit(v.rgb, W, H, canvas, x, y + topLabelH, thumbW, thumbH);
      const badgeBg = v.level === 'nhe' ? '#E6F1FA' : '#FCECE3';
      const badgeFg = v.level === 'nhe' ? '#1E4E79' : '#9C421C';
      const levelVi = v.level === 'nhe' ? 'Nhẹ' : 'Mạnh';
      const botY = y + topLabelH + thumbH;
      return `
        <rect x="${x}" y="${y}" width="${thumbW}" height="${cardH}" rx="8" fill="none" stroke="#CFC6B8" stroke-width="1.2"/>
        <rect x="${x}" y="${y}" width="${thumbW}" height="${topLabelH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${y + topLabelH - 8}" width="${thumbW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 10}" y="${y + 22}" font-size="13.5" font-weight="700" fill="#2E2A26">${escapeXml(v.stem)}</text>
        <rect x="${x + thumbW - 64}" y="${y + 6}" width="56" height="22" rx="11" fill="${badgeBg}"/>
        <text x="${x + thumbW - 36}" y="${y + 21}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${badgeFg}">${levelVi}</text>
        <rect x="${x}" y="${botY}" width="${thumbW}" height="${botLabelH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${botY}" width="${thumbW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 10}" y="${botY + 20}" font-size="12" font-weight="600" fill="#4A433C">${escapeXml(v.paramStr)}</text>
      `;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gridW}" height="${gridH}" viewBox="0 0 ${gridW} ${gridH}" font-family="Helvetica Neue, Arial, sans-serif">
    <text x="${padX}" y="34" font-size="21" font-weight="700" fill="#2E2A26">TQ15b — 10 biến thể đã chỉnh (1/4 = 270×480)</text>
    <text x="${gridW - padX}" y="34" text-anchor="end" font-size="13.5" fill="#5D564E">Hàng trên: Nhẹ · Hàng dưới: Mạnh (lp σ≈40px, giữ nguyên thớ chi_tiet)</text>
    <line x1="${padX}" y1="48" x2="${gridW - padX}" y2="48" stroke="#C8BFB2" stroke-width="1.2"/>
    ${cardsSvg}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, gridW, gridH, outPath);
}

async function renderBeforeAfterOnCup32(variants, specs, outPath) {
  const cupRaw = JSON.parse(fs.readFileSync(CUP_32_PATH, 'utf8'));
  const cupProps = cupRaw.props;

  // Map keys -> PNG file paths for local static server
  const assetMap = new Map();
  for (const s of specs) {
    assetMap.set(`${s.stem}-goc`, path.resolve(ROOT, s.src));
  }
  for (const v of variants) {
    assetMap.set(`${v.stem}-${v.level}`, v.outPath);
  }

  const server = http.createServer((req, res) => {
    const key = decodeURIComponent((req.url || '/').replace(/^\//, '').replace(/\.png$/i, ''));
    const filePath = assetMap.get(key);
    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'image/png' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tq15b-c32-'));
  try {
    console.log('Đang bundle TQ15bPaperCupPreview và render Chén 32 (f=600) cho 15 ô trước/sau...');
    const serveUrl = await bundle({ entryPoint: LAB_ENTRY });

    const renderedRgb = new Map();
    for (const s of specs) {
      const levels = [
        { level: 'goc', label: 'Gốc (chưa chỉnh)' },
        { level: 'nhe', label: `Nhẹ (${formatParams(s.nhe)})` },
        { level: 'manh', label: `Mạnh (${formatParams(s.manh)})` },
      ];
      for (const lv of levels) {
        const key = `${s.stem}-${lv.level}`;
        const inputProps = {
          cupProps,
          paperUrl: `${baseUrl}/${key}.png`,
        };
        const comp = await selectComposition({
          serveUrl,
          id: 'TQ15bPaperCupPreview',
          inputProps,
          chromiumOptions: { gl: 'swangle' },
        });
        const stillOut = path.join(tmpDir, `${key}.png`);
        await renderStill({
          composition: comp,
          serveUrl,
          output: stillOut,
          frame: 600,
          inputProps,
          chromiumOptions: { gl: 'swangle' },
        });
        renderedRgb.set(key, decodePngRgb24(stillOut));
        console.log(`  [Chén 32] ${key}`);
      }
    }

    // Build 5-row x 3-col comparison sheet (360x640 per cell)
    const cellW = 360;
    const cellH = 640;
    const padX = 28;
    const padY = 26;
    const colGap = 20;
    const rowGap = 26;
    const headerH = 56;
    const rowBannerH = 30;
    const cellLabelH = 30;
    const rowTotalH = rowBannerH + cellLabelH + cellH;

    const sheetW = padX * 2 + 3 * cellW + 2 * colGap; // 1176
    const sheetH = headerH + padY + specs.length * rowTotalH + (specs.length - 1) * rowGap + padY;
    const canvas = createCanvas(sheetW, sheetH, [244, 240, 233]);

    const rowSvgParts = [];
    for (let r = 0; r < specs.length; r++) {
      const s = specs[r];
      const ry = headerH + padY + r * (rowTotalH + rowGap);
      rowSvgParts.push(`
        <text x="${padX}" y="${ry + 20}" font-size="17" font-weight="700" fill="#2E2A26">${r + 1}. ${escapeXml(s.stem)} — ${escapeXml(s.note)}</text>
        <line x1="${padX}" y1="${ry + 26}" x2="${sheetW - padX}" y2="${ry + 26}" stroke="#D8D0C2"/>
      `);
      const cols = [
        { level: 'goc', title: 'Gốc', badgeBg: '#EDE8DF', badgeFg: '#4A433C' },
        { level: 'nhe', title: `Nhẹ (${formatParams(s.nhe)})`, badgeBg: '#E6F1FA', badgeFg: '#1E4E79' },
        { level: 'manh', title: `Mạnh (${formatParams(s.manh)})`, badgeBg: '#FCECE3', badgeFg: '#9C421C' },
      ];
      for (let c = 0; c < cols.length; c++) {
        const col = cols[c];
        const cx = padX + c * (cellW + colGap);
        const labelY = ry + rowBannerH;
        const imgY = labelY + cellLabelH;
        const rgb = renderedRgb.get(`${s.stem}-${col.level}`);
        downscaleBoxBlit(rgb, W, H, canvas, cx, imgY, cellW, cellH);
        rowSvgParts.push(`
          <rect x="${cx}" y="${labelY}" width="${cellW}" height="${cellLabelH}" rx="6" fill="${col.badgeBg}"/>
          <text x="${cx + cellW / 2}" y="${labelY + 20}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${col.badgeFg}">${escapeXml(col.title)}</text>
          <rect x="${cx}" y="${imgY}" width="${cellW}" height="${cellH}" fill="none" stroke="#C8BFB2"/>
        `);
      }
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}" font-family="Helvetica Neue, Arial, sans-serif">
      <text x="${padX}" y="35" font-size="22" font-weight="700" fill="#2E2A26">TQ15b — Trước / Sau trên khung Chén 32 (Gốc · Nhẹ · Mạnh)</text>
      <text x="${sheetW - padX}" y="35" text-anchor="end" font-size="13.5" fill="#5D564E">Ghép nền = tấm, chữ nhân (multiply), sân khấu giữ nguyên (f=600)</text>
      <line x1="${padX}" y1="48" x2="${sheetW - padX}" y2="48" stroke="#C8BFB2" stroke-width="1.2"/>
      ${rowSvgParts.join('\n')}
    </svg>`;

    compositeSvgOverlay(canvas, svg);
    encodeRgb24ToPng(canvas.buf, sheetW, sheetH, outPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    server.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.mode === 'muc') {
    generateLibraryInkMasks();
    return;
  }

  if (opts.mode === 'muc-one') {
    fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
    const srcRgb = decodePngRgb24(opts.inPath, true);
    const { gray, p02, p98 } = buildInkFiberMask(srcRgb);
    encodeGray8ToPng(gray, W, H, opts.outPath);
    const printOutPath = resolvePrintMaskPath(opts.outPath);
    const printRes = buildInkPrintMask(srcRgb);
    encodeGray8ToPng(printRes.gray, W, H, printOutPath);
    console.log(
      `Đã xuất mặt nạ mực ${path.relative(ROOT, opts.outPath)} (p02=${p02.toFixed(4)}..p98=${p98.toFixed(4)}) + ${path.relative(ROOT, printOutPath)} (mean=${printRes.meanMod.toFixed(3)})`
    );
    return;
  }

  if (opts.mode === 'single') {
    fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
    const srcRgb = decodePngRgb24(opts.inPath);
    const { dstRgb, lpMed } = adjustPaperLighting(srcRgb, {
      ah: opts.ah,
      as: opts.as,
      sm: opts.sm,
    });
    encodeRgb24ToPng(dstRgb, W, H, opts.outPath);
    console.log(
      `Đã chỉnh ${path.relative(ROOT, opts.inPath)} (M=${lpMed}, ah=${opts.ah}, as=${opts.as}, sm=${opts.sm}) -> ${opts.outPath}`
    );
    return;
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const variants = [];

  console.log(`Đang tạo 10 biến thể TQ15b -> ${path.relative(ROOT, opts.outDir)} ...`);
  for (const spec of TQ15B_SPECS) {
    const absSrc = path.resolve(ROOT, spec.src);
    const srcRgb = decodePngRgb24(absSrc);
    for (const level of ['nhe', 'manh']) {
      const p = spec[level];
      const { dstRgb, lpMed } = adjustPaperLighting(srcRgb, p);
      const outName = `${spec.stem}-${level}.png`;
      const outPath = path.join(opts.outDir, outName);
      encodeRgb24ToPng(dstRgb, W, H, outPath);
      const paramStr = formatParams(p);
      variants.push({
        stem: spec.stem,
        level,
        params: p,
        paramStr,
        outName,
        outPath,
        rgb: dstRgb,
      });
      console.log(`  + ${outName.padEnd(26)} (${paramStr}, M=${lpMed})`);
    }
  }

  const thumbPath = path.join(opts.outDir, 'thumb.png');
  renderVariantThumbGrid(variants, thumbPath);
  console.log(`Đã xuất thumbnail 1/4: ${thumbPath}`);

  if (!opts.skipPreview) {
    const comparePath = path.join(opts.outDir, 'truoc-sau-tren-khung-che32.png');
    await renderBeforeAfterOnCup32(variants, TQ15B_SPECS, comparePath);
    console.log(`Đã xuất trước/sau Chén 32: ${comparePath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
