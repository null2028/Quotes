import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderFrames, renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { resolvePaperBgConfig } from '../server/renderQueueService.ts';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';

const ROOT = process.cwd();
const FFMPEG_DIR = path.join(ROOT, 'node_modules/@remotion/compositor-darwin-arm64');
const FFMPEG = path.join(FFMPEG_DIR, 'ffmpeg');
const FFPROBE = path.join(FFMPEG_DIR, 'ffprobe');
const FF_ENV = {
  ...process.env,
  DYLD_LIBRARY_PATH: process.env.DYLD_LIBRARY_PATH
    ? `${FFMPEG_DIR}:${process.env.DYLD_LIBRARY_PATH}`
    : FFMPEG_DIR,
};

const PROD_ENTRY = path.join(ROOT, 'src/index.ts');
const LAB_ENTRY = path.join(ROOT, 'scripts/tq10-paper-lab.tsx');
const PAPER_OUT_DIR = path.join(ROOT, 'public/nen-giay/paper-remotion');
const OUT_DIR = path.join(ROOT, 'qa-artifacts-ci');
const RAW_DIR = path.join(OUT_DIR, 'tq11-raw');
const CROP_DIR = path.join(OUT_DIR, 'TQ11-cat-phong');

const WIDTH = 1080;
const HEIGHT = 1920;
const PRE_EDIT_BASELINE_SHA =
  '448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf';

const FORCE_BAKE = process.argv.includes('--bake');
const SKIP_H264 = process.argv.includes('--stills-only');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sha256Full(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function decodePngToRgb24(pngPath, w = WIDTH, h = HEIGHT) {
  const raw = execFileSync(
    FFMPEG,
    ['-v', 'error', '-i', pngPath, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: w * h * 3 + 1024 * 1024, env: FF_ENV }
  );
  if (raw.length !== w * h * 3) {
    throw new Error(`Unexpected RGB24 size for ${pngPath}: ${raw.length} !== ${w * h * 3}`);
  }
  return raw;
}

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

function escapeXml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderResvgBadge(width, height, lines, bgHex = '#1B1917') {
  const tspans = lines
    .map(
      (line, idx) =>
        `<text x="16" y="${26 + idx * 22}" font-family="Helvetica, Arial, sans-serif" font-size="${
          idx === 0 ? 18 : 14
        }" font-weight="${idx === 0 ? 'bold' : 'normal'}" fill="${
          idx === 0 ? '#FAF5ED' : '#D4CCC0'
        }">${escapeXml(line)}</text>`
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="${bgHex}"/>
    ${tspans}
  </svg>`;
  const rgba = new Resvg(svg).render().pixels;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return rgb;
}

function downscaleRgbHalf(srcRgb, srcW, srcH) {
  const dstW = srcW >> 1;
  const dstH = srcH >> 1;
  const dst = Buffer.alloc(dstW * dstH * 3);
  for (let y = 0; y < dstH; y++) {
    const sy = y * 2;
    for (let x = 0; x < dstW; x++) {
      const sx = x * 2;
      const i0 = (sy * srcW + sx) * 3;
      const i1 = i0 + 3;
      const i2 = ((sy + 1) * srcW + sx) * 3;
      const i3 = i2 + 3;
      const di = (y * dstW + x) * 3;
      dst[di] = (srcRgb[i0] + srcRgb[i1] + srcRgb[i2] + srcRgb[i3]) >> 2;
      dst[di + 1] = (srcRgb[i0 + 1] + srcRgb[i1 + 1] + srcRgb[i2 + 1] + srcRgb[i3 + 1]) >> 2;
      dst[di + 2] = (srcRgb[i0 + 2] + srcRgb[i1 + 2] + srcRgb[i2 + 2] + srcRgb[i3 + 2]) >> 2;
    }
  }
  return { rgb: dst, w: dstW, h: dstH };
}

function cropAndScale3x(srcRgb, srcW, rx, ry, rw, rh) {
  const outW = rw * 3;
  const outH = rh * 3;
  const out = Buffer.alloc(outW * outH * 3);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const si = ((ry + y) * srcW + (rx + x)) * 3;
      const r = srcRgb[si], g = srcRgb[si + 1], b = srcRgb[si + 2];
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          const di = ((y * 3 + dy) * outW + (x * 3 + dx)) * 3;
          out[di] = r; out[di + 1] = g; out[di + 2] = b;
        }
      }
    }
  }
  return { rgb: out, w: outW, h: outH };
}

function blitRgb(dst, dstW, dstX, dstY, src, srcW, srcH) {
  for (let y = 0; y < srcH; y++) {
    const srcOff = y * srcW * 3;
    const dstOff = ((dstY + y) * dstW + dstX) * 3;
    src.copy(dst, dstOff, srcOff, srcOff + srcW * 3);
  }
}

function srgbToLinear(c8) {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function relLuminance(r, g, b) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}
function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r), gl = srgbToLinear(g), bl = srgbToLinear(b);
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}
function percentile(sortedArr, p) {
  if (!sortedArr.length) return null;
  return sortedArr[Math.min(sortedArr.length - 1, Math.max(0, Math.floor((sortedArr.length - 1) * p)))];
}

function analyzePaperStats(rgbBuf) {
  const w = WIDTH, h = HEIGHT;
  const stride = w + 1;
  const sumL = new Float64Array((w + 1) * (h + 1));
  const sumC = new Int32Array((w + 1) * (h + 1));
  const rawL = new Float32Array(w * h);
  const validMask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 3;
      const r = rgbBuf[p], g = rgbBuf[p + 1], b = rgbBuf[p + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      rawL[idx] = l;
      const inRoi = x >= 40 && x < 1040 && y >= 180 && y < 1860;
      const skipStage = x >= 200 && x <= 740 && y >= 480 && y <= 820;
      validMask[idx] = inRoi && !skipStage && l >= 118 && (r - b) <= 48 ? 1 : 0;
    }
  }
  const cleanMask = new Uint8Array(w * h);
  for (let y = 183; y < 1857; y++) {
    for (let x = 43; x < 1037; x++) {
      const idx = y * w + x;
      if (validMask[idx] && validMask[idx - 3] && validMask[idx + 3] && validMask[idx - 3 * w] && validMask[idx + 3 * w]) {
        cleanMask[idx] = 1;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    let rowSumL = 0, rowSumC = 0;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cleanMask[idx]) { rowSumL += rawL[idx]; rowSumC += 1; }
      const outIdx = (y + 1) * stride + (x + 1);
      sumL[outIdx] = sumL[y * stride + (x + 1)] + rowSumL;
      sumC[outIdx] = sumC[y * stride + (x + 1)] + rowSumC;
    }
  }
  const rad = 24;
  const lVals = [], smoothVals = [], samples = [];
  for (let y = 208; y < 1832; y += 2) {
    for (let x = 68; x < 1012; x += 2) {
      const idx = y * w + x;
      if (!cleanMask[idx]) continue;
      const xA = x - rad, yA = y - rad, xB = x + rad + 1, yB = y + rad + 1;
      const cnt = sumC[yB * stride + xB] - sumC[yA * stride + xB] - sumC[yB * stride + xA] + sumC[yA * stride + xA];
      if (cnt < 200) continue;
      const totL = sumL[yB * stride + xB] - sumL[yA * stride + xB] - sumL[yB * stride + xA] + sumL[yA * stride + xA];
      const ls = totL / cnt, l = rawL[idx];
      lVals.push(l); smoothVals.push(ls);
      const p = idx * 3;
      samples.push({ r: rgbBuf[p], g: rgbBuf[p + 1], b: rgbBuf[p + 2], l, ls });
    }
  }
  lVals.sort((a, b) => a - b); smoothVals.sort((a, b) => a - b);
  const lowP10 = percentile(smoothVals, 0.1) ?? 0;
  const lowP90 = percentile(smoothVals, 0.9) ?? 0;
  let diffSum = 0, diffSqSum = 0, bR = 0, bG = 0, bB = 0, bN = 0, sR = 0, sG = 0, sB = 0, sN = 0;
  for (const sp of samples) {
    const d = sp.l - sp.ls; diffSum += d; diffSqSum += d * d;
    if (sp.ls >= lowP90) { bR += sp.r; bG += sp.g; bB += sp.b; bN++; }
    else if (sp.ls <= lowP10) { sR += sp.r; sG += sp.g; sB += sp.b; sN++; }
  }
  const n = Math.max(1, samples.length);
  const grainStd = Math.sqrt(Math.max(0, diffSqSum / n - (diffSum / n) ** 2));
  const brightRgb = bN > 0 ? [bR / bN, bG / bN, bB / bN].map(Math.round) : [0, 0, 0];
  const shadowRgb = sN > 0 ? [sR / sN, sG / sN, sB / sN].map(Math.round) : [0, 0, 0];
  const bL = 0.2126 * brightRgb[0] + 0.7152 * brightRgb[1] + 0.0722 * brightRgb[2];
  const sL = 0.2126 * shadowRgb[0] + 0.7152 * shadowRgb[1] + 0.0722 * shadowRgb[2];
  return {
    medianL: Number((percentile(lVals, 0.5) ?? 0).toFixed(1)),
    grainStd: Number(grainStd.toFixed(2)),
    brightRgb,
    shadowRgb,
    shadowToBrightRatio: Number((sL / Math.max(1, bL)).toFixed(3)),
  };
}

function analyzeCupRenderMetrics(rgbMain, rgbCover, baselineRedLab = null) {
  const cos35 = 0.819152, sin35 = 0.573576;
  const b1Ink = [], b1Bg = [], sunInk = [], sunBg = [];
  for (let y = 960; y < 1420; y++) {
    for (let x = 100; x < 920; x++) {
      const t = cos35 * x + sin35 * y;
      const idx = (y * WIDTH + x) * 3;
      const r = rgbMain[idx], g = rgbMain[idx + 1], b = rgbMain[idx + 2];
      const lum = relLuminance(r, g, b);
      const isDark = lum < 0.14 && r - b < 32;
      const isBg = lum > 0.32 && r - b < 36;
      if (Math.abs(t - 1130) <= 85) {
        if (isDark) b1Ink.push(lum); else if (isBg) b1Bg.push(lum);
      } else if (t >= 480 && t <= 970) {
        if (isDark) sunInk.push(lum); else if (isBg) sunBg.push(lum);
      }
    }
  }
  b1Ink.sort((a, b) => a - b); b1Bg.sort((a, b) => a - b);
  sunInk.sort((a, b) => a - b); sunBg.sort((a, b) => a - b);
  const bodyInB1CR = Number(contrastRatio(percentile(b1Bg, 0.5) ?? 0.45, percentile(b1Ink, 0.15) ?? 0.02).toFixed(2));
  const bodyInSunCR = Number(contrastRatio(percentile(sunBg, 0.5) ?? 0.65, percentile(sunInk, 0.15) ?? 0.02).toFixed(2));

  // Red prop on stage y = 320..920, x = 140..940
  let pR = 0, pG = 0, pB = 0, pN = 0;
  let cR = 0, cG = 0, cB = 0, cN = 0;
  for (let y = 320; y < 920; y++) {
    for (let x = 140; x < 940; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgbMain[idx], g = rgbMain[idx + 1], b = rgbMain[idx + 2];
      if (r >= 145 && r - g >= 85 && r - b >= 95) {
        pR += r; pG += g; pB += b; pN++;
        if (r >= 175 && r - g >= 110 && r - b >= 120) {
          cR += r; cG += g; cB += b; cN++;
        }
      }
    }
  }
  const propLab = pN > 0 ? rgbToLab(pR / pN, pG / pN, pB / pN) : { L: 0, a: 0, b: 0 };
  const propCoreLab = cN > 0 ? rgbToLab(cR / cN, cG / cN, cB / cN) : propLab;
  const deltaEVsA = baselineRedLab
    ? Number(Math.hypot(propLab.L - baselineRedLab.L, propLab.a - baselineRedLab.a, propLab.b - baselineRedLab.b).toFixed(2))
    : 0;
  const deltaECoreVsA = baselineRedLab
    ? Number(Math.hypot(propCoreLab.L - baselineRedLab.L, propCoreLab.a - baselineRedLab.a, propCoreLab.b - baselineRedLab.b).toFixed(2))
    : 0;

  let headerCR = null, headerShadowDropPct = null;
  if (rgbCover) {
    const hdrInk = [], hdrBg = [], hdrLeftBg = [], sunStageBg = [];
    for (let y = 268; y < 324; y++) {
      for (let x = 128; x < 720; x++) {
        const idx = (y * WIDTH + x) * 3;
        const r = rgbCover[idx], g = rgbCover[idx + 1], b = rgbCover[idx + 2];
        const lum = relLuminance(r, g, b);
        if (lum < 0.25 && r - b < 30) hdrInk.push(lum);
        else if (lum > 0.35) { hdrBg.push(lum); if (x < 340) hdrLeftBg.push(lum); }
      }
    }
    for (let y = 360; y < 500; y++) {
      for (let x = 440; x < 680; x++) {
        const idx = (y * WIDTH + x) * 3;
        const lum = relLuminance(rgbCover[idx], rgbCover[idx + 1], rgbCover[idx + 2]);
        if (lum > 0.4) sunStageBg.push(lum);
      }
    }
    hdrInk.sort((a, b) => a - b); hdrBg.sort((a, b) => a - b);
    hdrLeftBg.sort((a, b) => a - b); sunStageBg.sort((a, b) => a - b);
    headerCR = Number(contrastRatio(percentile(hdrBg, 0.5) ?? 0.65, percentile(hdrInk, 0.15) ?? 0.08).toFixed(2));
    headerShadowDropPct = Number(
      (Math.max(0, 1 - (percentile(hdrLeftBg, 0.5) ?? 0.62) / Math.max(0.01, percentile(sunStageBg, 0.5) ?? 0.65)) * 100).toFixed(1)
    );
  }
  return { bodyInB1CR, bodyInSunCR, propLab, propCoreLab, deltaEVsA, deltaECoreVsA, headerCR, headerShadowDropPct };
}

function measurePostH264Wide(postRgb) {
  const levels = new Set();
  let flat = 0, steps = 0;
  for (let y = 1360; y < 1680; y++) {
    let prev = -1;
    for (let x = 420; x < 820; x++) {
      const i = (y * WIDTH + x) * 3;
      const y8 = Math.round(0.2126 * postRgb[i] + 0.7152 * postRgb[i + 1] + 0.0722 * postRgb[i + 2]);
      levels.add(y8);
      if (prev !== -1) { steps++; if (y8 === prev) flat++; }
      prev = y8;
    }
  }
  return { uniqueLumaLevels: levels.size, flatRatioPct: Number(((flat / Math.max(1, steps)) * 100).toFixed(1)) };
}

function encodeH264Base(framesDir, startFrame, count, outMp4) {
  execFileSync(
    FFMPEG,
    [
      '-y', '-v', 'error', '-framerate', '60', '-start_number', String(startFrame),
      '-i', path.join(framesDir, 'element-%d.png'), '-frames:v', String(count),
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-pix_fmt', 'yuv420p',
      '-crf', '19', '-maxrate', '5000k', '-bufsize', '10000k', '-preset', 'medium',
      '-g', '60', '-bf', '2', '-x264-params', 'aq-mode=3:aq-strength=1.08',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-movflags', '+faststart', outMp4,
    ],
    { env: FF_ENV }
  );
}

function extractMp4Frame(mp4Path, frameIndex, outPng) {
  execFileSync(
    FFMPEG,
    ['-y', '-v', 'error', '-i', mp4Path, '-ss', (frameIndex / 60).toFixed(6), '-frames:v', '1', outPng],
    { env: FF_ENV }
  );
}

async function bakeMinTexturesIfNeeded() {
  const tones = ['xam', 'giua', 'am'];
  const missing = tones.some((t) => !fs.existsSync(path.join(PAPER_OUT_DIR, `min-${t}.png`)));
  if (!missing && !FORCE_BAKE) {
    console.log('1) Using existing min-{xam,giua,am}.png in public/nen-giay/paper-remotion/');
    return;
  }
  console.log('1) Baking static smooth paper PNGs min-{xam,giua,am}.png...');
  ensureDir(PAPER_OUT_DIR);
  const labBundle = await bundle({ entryPoint: LAB_ENTRY });
  for (const tone of tones) {
    const outPath = path.join(PAPER_OUT_DIR, `min-${tone}.png`);
    const inputProps = { tone };
    const comp = await selectComposition({
      serveUrl: labBundle,
      id: 'TQ11MinPaperBake',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({
      composition: comp,
      serveUrl: labBundle,
      output: outPath,
      frame: 0,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    console.log(`   Baked min-${tone}.png (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
  }
}

async function main() {
  ensureDir(OUT_DIR);
  ensureDir(RAW_DIR);
  ensureDir(CROP_DIR);

  await bakeMinTexturesIfNeeded();

  console.log('2) Bundling production src/index.ts (MinimalQuoteVideo)...');
  const prodServeUrl = await bundle({ entryPoint: PROD_ENTRY });
  const props23 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups/quote-023.json'), 'utf8')).props;

  // Verify default bit-exactness with unset env vars
  const defaultCfg = resolvePaperBgConfig(props23.themeId, undefined, undefined, undefined, undefined, undefined);
  const defaultInput23 = {
    ...props23,
    ...(defaultCfg.paperMode
      ? {
          paperMode: defaultCfg.paperMode,
          paperStrength: defaultCfg.paperStrength,
          paperTexture: defaultCfg.paperTexture,
          ...(defaultCfg.paperLight !== 'off' ? { paperLight: defaultCfg.paperLight } : {}),
          ...(defaultCfg.paperTone !== 'xam' ? { paperTone: defaultCfg.paperTone } : {}),
        }
      : {}),
  };
  const defOut = path.join(RAW_DIR, 'verify-default-f810.png');
  const defComp = await selectComposition({
    serveUrl: prodServeUrl,
    id: 'MinimalQuoteVideo',
    inputProps: defaultInput23,
    chromiumOptions: { gl: 'swangle' },
  });
  await renderStill({
    composition: defComp,
    serveUrl: prodServeUrl,
    output: defOut,
    frame: 810,
    inputProps: defaultInput23,
    chromiumOptions: { gl: 'swangle' },
  });
  const postEditDefaultSha = sha256Full(defOut);
  const bitExactMatch = postEditDefaultSha === PRE_EDIT_BASELINE_SHA;
  console.log(`   Bit-exact check default unset env: ${bitExactMatch ? 'MATCH' : 'MISMATCH'} (${postEditDefaultSha})`);
  if (!bitExactMatch) {
    throw new Error(`Bit-exactness broken! Expected ${PRE_EDIT_BASELINE_SHA}, got ${postEditDefaultSha}`);
  }

  const COMBOS = [
    { id: 'A', label: 'A · Mặc định (p5, 0.6)', rawNen: undefined, rawStr: undefined, rawTam: undefined, rawSang: undefined, rawMau: undefined },
    { id: 'min_n3_xam', label: 'min + n3 + xam', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n3', rawMau: 'xam' },
    { id: 'min_n3_giua', label: 'min + n3 + giua', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n3', rawMau: 'giua' },
    { id: 'min_n3_am', label: 'min + n3 + am', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n3', rawMau: 'am' },
    { id: 'min_n5_xam', label: 'min + n5 + xam', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n5', rawMau: 'xam' },
    { id: 'min_n5_giua', label: 'min + n5 + giua', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n5', rawMau: 'giua' },
    { id: 'min_n5_am', label: 'min + n5 + am', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'n5', rawMau: 'am' },
    { id: 'min_off_giua', label: 'min + off + giua', rawNen: 'giay', rawStr: undefined, rawTam: 'min', rawSang: 'off', rawMau: 'giua' },
  ];

  console.log('3) Rendering 8 combos on Chén 23 (f=810, bìa f=425, H.264 CRF 19)...');
  const results = [];
  let baselineRedLab = null;

  for (const c of COMBOS) {
    const cfg = resolvePaperBgConfig(props23.themeId, c.rawNen, c.rawStr, c.rawTam, c.rawSang, c.rawMau);
    const inputProps = {
      ...props23,
      ...(cfg.paperMode
        ? {
            paperMode: cfg.paperMode,
            paperStrength: cfg.paperStrength,
            paperTexture: cfg.paperTexture,
            ...(cfg.paperLight !== 'off' ? { paperLight: cfg.paperLight } : {}),
            ...(cfg.paperTone !== 'xam' ? { paperTone: cfg.paperTone } : {}),
          }
        : {}),
    };
    const stillPng = path.join(RAW_DIR, `${c.id}-f810.png`);
    const coverPng = path.join(RAW_DIR, `${c.id}-f425.png`);
    const framesDir = path.join(RAW_DIR, `${c.id}-frames`);
    const clipMp4 = path.join(RAW_DIR, `${c.id}-base-crf19.mp4`);
    const postPng = path.join(RAW_DIR, `${c.id}-post810.png`);
    ensureDir(framesDir);

    const comp = await selectComposition({
      serveUrl: prodServeUrl,
      id: 'MinimalQuoteVideo',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    const t0 = Date.now();
    await renderStill({ composition: comp, serveUrl: prodServeUrl, output: stillPng, frame: 810, inputProps, chromiumOptions: { gl: 'swangle' } });
    const stillMs = Date.now() - t0;
    await renderStill({ composition: comp, serveUrl: prodServeUrl, output: coverPng, frame: 425, inputProps, chromiumOptions: { gl: 'swangle' } });

    let perFrameMs = stillMs, mp4SizeKb = 0, postPath = stillPng;
    const cStart = 792, cEnd = 827;
    if (!SKIP_H264) {
      const tClip = Date.now();
      await renderFrames({
        composition: comp,
        serveUrl: prodServeUrl,
        outputDir: framesDir,
        frameRange: [cStart, cEnd],
        inputProps,
        imageFormat: 'png',
        chromiumOptions: { gl: 'swangle' },
      });
      perFrameMs = Number(((Date.now() - tClip) / (cEnd - cStart + 1)).toFixed(1));
      encodeH264Base(framesDir, cStart, cEnd - cStart + 1, clipMp4);
      extractMp4Frame(clipMp4, 810 - cStart, postPng);
      mp4SizeKb = Number((fs.statSync(clipMp4).size / 1024).toFixed(1));
      postPath = postPng;
    }

    const rgb810 = decodePngToRgb24(stillPng);
    const rgb425 = decodePngToRgb24(coverPng);
    const postRgb = decodePngToRgb24(postPath);
    const paper = analyzePaperStats(rgb810);
    const text = analyzeCupRenderMetrics(rgb810, rgb425, baselineRedLab);
    if (c.id === 'A') { baselineRedLab = text.propLab; text.deltaEVsA = 0; }
    const postBanding = measurePostH264Wide(postRgb);

    results.push({
      id: c.id,
      label: c.label,
      stillPng,
      postPng: postPath,
      stillMs,
      perFrameMs,
      mp4SizeKb,
      paper,
      text: {
        bodyInB1CR: text.bodyInB1CR,
        bodyInSunCR: text.bodyInSunCR,
        headerCR: text.headerCR,
        headerShadowDropPct: text.headerShadowDropPct,
        deltaEVsA: text.deltaEVsA,
      },
      postBanding,
    });
    console.log(
      `   [${c.id}] medL=${paper.medianL} std=${paper.grainStd} br=${paper.brightRgb.join(',')} sh=${paper.shadowRgb.join(',')} | B1=${text.bodyInB1CR}:1 drop=${text.headerShadowDropPct}% dE=${text.deltaEVsA} | H264=${postBanding.uniqueLumaLevels} (${postBanding.flatRatioPct}% flat) | ${perFrameMs}ms/f`
    );
  }

  // Loop check f=0 vs f=929 on background corners of min+n3+giua (static paper + light)
  console.log('4) Verifying static background/light invariance f=0 vs f=929 on min_n3_giua...');
  const loopCfg = resolvePaperBgConfig(props23.themeId, 'giay', undefined, 'min', 'n3', 'giua');
  const loopInput = { ...props23, paperMode: loopCfg.paperMode, paperStrength: loopCfg.paperStrength, paperTexture: loopCfg.paperTexture, paperLight: loopCfg.paperLight, paperTone: loopCfg.paperTone };
  const loopComp = await selectComposition({ serveUrl: prodServeUrl, id: 'MinimalQuoteVideo', inputProps: loopInput, chromiumOptions: { gl: 'swangle' } });
  const lf0 = path.join(RAW_DIR, 'loop-f0.png'), lf929 = path.join(RAW_DIR, 'loop-f929.png');
  await renderStill({ composition: loopComp, serveUrl: prodServeUrl, output: lf0, frame: 0, inputProps: loopInput, chromiumOptions: { gl: 'swangle' } });
  await renderStill({ composition: loopComp, serveUrl: prodServeUrl, output: lf929, frame: 929, inputProps: loopInput, chromiumOptions: { gl: 'swangle' } });
  // Compare lower blank paper strip y=1550..1860 (where no text/motes interfere) & header-safe margins
  const r0 = decodePngToRgb24(lf0), r9 = decodePngToRgb24(lf929);
  let bgDiffPx = 0;
  for (let y = 1550; y < 1860; y++) {
    for (let x = 60; x < 1020; x++) {
      const i = (y * WIDTH + x) * 3;
      if (r0[i] !== r9[i] || r0[i + 1] !== r9[i + 1] || r0[i + 2] !== r9[i + 2]) bgDiffPx++;
    }
  }
  console.log(`   Static lower paper strip f=0 vs f=929 diffPx=${bgDiffPx}`);

  // Build TQ11-tam-so-sanh.png (4x2)
  console.log('5) Building TQ11-tam-so-sanh.png...');
  const cellW = 540, cellH = 960, labelH = 82, pad = 20;
  const sheetW = 4 * cellW + 5 * pad, sheetH = 2 * (cellH + labelH) + 3 * pad;
  const sheetBuf = Buffer.alloc(sheetW * sheetH * 3);
  for (let i = 0; i < sheetW * sheetH; i++) { sheetBuf[i * 3] = 24; sheetBuf[i * 3 + 1] = 22; sheetBuf[i * 3 + 2] = 20; }
  results.forEach((r, idx) => {
    const col = idx % 4, rowIdx = Math.floor(idx / 4);
    const x0 = pad + col * (cellW + pad), y0 = pad + rowIdx * (cellH + labelH + pad);
    const scaled = downscaleRgbHalf(decodePngToRgb24(r.stillPng), WIDTH, HEIGHT);
    blitRgb(sheetBuf, sheetW, x0, y0, scaled.rgb, cellW, cellH);
    const badge = renderResvgBadge(cellW, labelH, [
      r.label,
      `br(${r.paper.brightRgb.join(',')}) sh(${r.paper.shadowRgb.join(',')}) | B1 ${r.text.bodyInB1CR}:1 dE ${r.text.deltaEVsA}`,
    ]);
    blitRgb(sheetBuf, sheetW, x0, y0 + cellH, badge, cellW, labelH);
  });
  const sheetPath = path.join(OUT_DIR, 'TQ11-tam-so-sanh.png');
  encodeRgb24ToPng(sheetBuf, sheetW, sheetH, sheetPath);

  // Additional 2 cups: quote-002 (Ngược lối · chữ đỏ dòng 3/4) & quote-030 (Chữ ngỡ · vật đỏ thấp y=5)
  console.log('6) Rendering 2 extra cups (quote-002 f=760, quote-030 f=810) at A vs min+n3+giua...');
  const extraSpecs = [
    { cupFile: 'quote-002.json', id: 'chen02', title: 'Chén 02 (Ngược lối · chữ đỏ dòng 3/4)', frame: 760, cropY: 985 },
    { cupFile: 'quote-030.json', id: 'chen30', title: 'Chén 30 (Chữ ngỡ · vật đỏ thấp y=5)', frame: 810, cropY: 1020 },
  ];
  const extraPanels = [];
  const extraMetrics = [];
  const cropFiles = [];

  const save3x = (srcRgb, rx, ry, rw, rh, title, sub, outName) => {
    const c = cropAndScale3x(srcRgb, WIDTH, rx, ry, rw, rh);
    const b = renderResvgBadge(c.w, 60, [title, sub]);
    const canvas = Buffer.alloc(c.w * (c.h + 60) * 3);
    blitRgb(canvas, c.w, 0, 0, b, c.w, 60);
    blitRgb(canvas, c.w, 0, 60, c.rgb, c.w, c.h);
    const p = path.join(CROP_DIR, outName);
    encodeRgb24ToPng(canvas, c.w, c.h + 60, p);
    cropFiles.push(p);
  };

  for (const ex of extraSpecs) {
    const exProps = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups', ex.cupFile), 'utf8')).props;
    let exBaseLab = null;
    for (const mode of [
      { key: 'A', label: 'A (p5, 0.6)', tam: undefined, sang: undefined, mau: undefined },
      { key: 'min_n3_giua', label: 'min+n3+giua', tam: 'min', sang: 'n3', mau: 'giua' },
    ]) {
      const cfg = resolvePaperBgConfig(exProps.themeId, undefined, undefined, mode.tam, mode.sang, mode.mau);
      const inp = {
        ...exProps,
        ...(cfg.paperMode ? { paperMode: cfg.paperMode, paperStrength: cfg.paperStrength, paperTexture: cfg.paperTexture, ...(cfg.paperLight !== 'off' ? { paperLight: cfg.paperLight } : {}), ...(cfg.paperTone !== 'xam' ? { paperTone: cfg.paperTone } : {}) } : {}),
      };
      const outPng = path.join(RAW_DIR, `${ex.id}-${mode.key}.png`);
      const comp = await selectComposition({ serveUrl: prodServeUrl, id: 'MinimalQuoteVideo', inputProps: inp, chromiumOptions: { gl: 'swangle' } });
      await renderStill({ composition: comp, serveUrl: prodServeUrl, output: outPng, frame: ex.frame, inputProps: inp, chromiumOptions: { gl: 'swangle' } });
      const rgb = decodePngToRgb24(outPng);
      const m = analyzeCupRenderMetrics(rgb, null, exBaseLab);
      if (mode.key === 'A') { exBaseLab = m.propCoreLab; m.deltaEVsA = 0; m.deltaECoreVsA = 0; }
      extraMetrics.push({ cup: ex.id, mode: mode.key, frame: ex.frame, bodyInB1CR: m.bodyInB1CR, bodyInSunCR: m.bodyInSunCR, deltaEVsA: m.deltaEVsA, deltaECoreVsA: m.deltaECoreVsA });
      extraPanels.push({
        title: `${ex.title} · ${mode.label}`,
        sub: `B1=${m.bodyInB1CR}:1 | Sun=${m.bodyInSunCR}:1 | dE(lõi đỏ)=${m.deltaECoreVsA} (all ${m.deltaEVsA})`,
        rgb: downscaleRgbHalf(rgb, WIDTH, HEIGHT).rgb,
      });
      save3x(rgb, 430, ex.cropY, 410, 300, `${ex.id} · ${mode.label} · 3x Chữ trong bóng`, `CR bóng=${m.bodyInB1CR}:1 | dE lõi đỏ=${m.deltaECoreVsA}`, `${ex.id}-${mode.key}-chu-3x.png`);
    }
  }

  // Build TQ11-hai-chen-phu.png (2x2)
  const twoW = 2 * cellW + 3 * pad, twoH = 2 * (cellH + labelH) + 3 * pad;
  const twoBuf = Buffer.alloc(twoW * twoH * 3);
  for (let i = 0; i < twoW * twoH; i++) { twoBuf[i * 3] = 24; twoBuf[i * 3 + 1] = 22; twoBuf[i * 3 + 2] = 20; }
  extraPanels.forEach((p, idx) => {
    const col = idx % 2, rowIdx = Math.floor(idx / 2);
    const x0 = pad + col * (cellW + pad), y0 = pad + rowIdx * (cellH + labelH + pad);
    blitRgb(twoBuf, twoW, x0, y0, p.rgb, cellW, cellH);
    blitRgb(twoBuf, twoW, x0, y0 + cellH, renderResvgBadge(cellW, labelH, [p.title, p.sub]), cellW, labelH);
  });
  const twoPath = path.join(OUT_DIR, 'TQ11-hai-chen-phu.png');
  encodeRgb24ToPng(twoBuf, twoW, twoH, twoPath);

  // Also save Chén 23 3x crops (A vs min_n3_giua text & H264 soft gradient)
  for (const cid of ['A', 'min_n3_giua', 'min_n5_giua']) {
    const r = results.find((x) => x.id === cid);
    save3x(decodePngToRgb24(r.stillPng), 430, 985, 410, 320, `Chén 23 · ${r.label} · 3x Chữ trong bóng`, `CR B1=${r.text.bodyInB1CR}:1 | dE=${r.text.deltaEVsA}`, `chen23-${cid}-chu-3x.png`);
    save3x(decodePngToRgb24(r.postPng), 420, 1360, 400, 320, `Chén 23 · ${r.label} · 3x H.264 CRF 19`, `Luma=${r.postBanding.uniqueLumaLevels} muc | Flat=${r.postBanding.flatRatioPct}%`, `chen23-${cid}-h264-3x.png`);
  }

  const summary = {
    suite: 'tq11',
    preEditSha256: PRE_EDIT_BASELINE_SHA,
    postEditDefaultSha256: postEditDefaultSha,
    bitExactMatch,
    loopLowerStripDiffPx: bgDiffPx,
    results: results.map(({ stillPng, postPng, ...rest }) => rest),
    extraMetrics,
    sheetPath,
    twoPath,
    cropFiles,
  };
  const summaryPath = path.join(OUT_DIR, 'tq11-metrics.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`Done TQ11! Summary written to ${summaryPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
