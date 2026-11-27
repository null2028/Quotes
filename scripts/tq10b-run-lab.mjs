import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderFrames, renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { TQ10B_VARIANTS, TQ10C_VARIANTS, TQ10D_VARIANTS, TQ13_VARIANTS, TQ14_VARIANTS } from './tq10-variants.ts';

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
const LAB_ENTRY = path.join(ROOT, 'scripts/tq10-paper-lab.tsx');
const CUP_PATH = path.join(ROOT, 'data/cups/quote-023.json');
const OUT_DIR = path.join(ROOT, 'qa-artifacts-ci');
const RAW_DIR = path.join(OUT_DIR, 'tq10b-raw');
const CROP_DIR = path.join(OUT_DIR, 'TQ10b-cat-phong');

const COMP_ID = 'TQ10bPaperLab';
const WIDTH = 1080;
const HEIGHT = 1920;
const STILL_FRAME = 810;
const CLIP_START = 780;
const CLIP_END = 849; // 70 frames @ 60fps (> 1 full GOP @ g=60)
const CLIP_TARGET_INDEX = STILL_FRAME - CLIP_START; // n = 30 (t = 0.500000s)
const STILLS_ONLY = process.argv.includes('--stills-only');
const IS_TQ10C = process.argv.includes('--suite=tq10c');
const IS_TQ10D = process.argv.includes('--suite=tq10d');
const IS_TQ13 = process.argv.includes('--suite=tq13');
const IS_TQ14 = process.argv.includes('--suite=tq14');

const VARIANT_ORDER = [
  'A',
  'R1',
  'R2',
  'R3',
  'I1',
  'R1_I2',
  'R2_I2',
  'R1_I3',
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sha256Short(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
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
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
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
    raw[rawOff] = 0; // filter None
    rgbBuf.copy(raw, rawOff + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

function srgbToLinear(c8) {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relLuminance(r, g, b) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl) / 1.0;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function deltaE76(lab1, lab2) {
  return Math.hypot(lab1.L - lab2.L, lab1.a - lab2.a, lab1.b - lab2.b);
}

function percentile(sortedArr, p) {
  if (sortedArr.length === 0) return null;
  const idx = Math.min(
    sortedArr.length - 1,
    Math.max(0, Math.floor((sortedArr.length - 1) * p))
  );
  return sortedArr[idx];
}

function analyzeFrameMetrics(rgbBuf, baselineRedLab = null) {
  // 1) Body text lines 1-3 (dark ink): y = 970..1230, x = 100..960
  const bodyInkLums = [];
  const bodyBgLums = [];
  for (let y = 970; y < 1230; y++) {
    for (let x = 100; x < 960; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgbBuf[idx];
      const g = rgbBuf[idx + 1];
      const b = rgbBuf[idx + 2];
      const lum = relLuminance(r, g, b);
      // Core dark ink pixels (non-red, dark enough not to be shadow)
      if (lum < 0.14 && r - b < 30) {
        bodyInkLums.push(lum);
      } else if (lum >= 0.48) {
        bodyBgLums.push(lum);
      }
    }
  }
  bodyInkLums.sort((a, b) => a - b);
  bodyBgLums.sort((a, b) => a - b);
  const bodyCoreLum = percentile(bodyInkLums, 0.15) ?? 0.03;
  const bodyBgP05Lum = percentile(bodyBgLums, 0.05) ?? 0.72;
  const bodyBgMedLum = percentile(bodyBgLums, 0.5) ?? 0.80;
  const bodyMinCR = contrastRatio(bodyBgP05Lum, bodyCoreLum);
  const bodyMedCR = contrastRatio(bodyBgMedLum, bodyCoreLum);

  // 2) Line 4 red pivot text ("lech truc anh quay!"): y = 1230..1310, x = 400..940
  const redInkLums = [];
  const redBgLums = [];
  let redTextR = 0;
  let redTextG = 0;
  let redTextB = 0;
  let redTextCount = 0;
  for (let y = 1230; y < 1310; y++) {
    for (let x = 400; x < 940; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgbBuf[idx];
      const g = rgbBuf[idx + 1];
      const b = rgbBuf[idx + 2];
      const lum = relLuminance(r, g, b);
      // Red glyph core pixels: clearly red-dominant
      if (r >= 80 && r - g >= 45 && r - b >= 45 && g < 115 && lum < 0.28) {
        redInkLums.push(lum);
        redTextR += r;
        redTextG += g;
        redTextB += b;
        redTextCount++;
      } else if (lum >= 0.48) {
        redBgLums.push(lum);
      }
    }
  }
  redInkLums.sort((a, b) => a - b);
  redBgLums.sort((a, b) => a - b);
  const redCoreLum = percentile(redInkLums, 0.2) ?? 0.08;
  const redBgP05Lum = percentile(redBgLums, 0.05) ?? 0.72;
  const redBgMedLum = percentile(redBgLums, 0.5) ?? 0.80;
  const redMinCR = contrastRatio(redBgP05Lum, redCoreLum);
  const redMedCR = contrastRatio(redBgMedLum, redCoreLum);

  // 3) Red prop on stage (#D44D33): y = 320..920, x = 140..940
  let propR = 0;
  let propG = 0;
  let propB = 0;
  let propCount = 0;
  for (let y = 320; y < 920; y++) {
    for (let x = 140; x < 940; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgbBuf[idx];
      const g = rgbBuf[idx + 1];
      const b = rgbBuf[idx + 2];
      if (r >= 145 && r - g >= 85 && r - b >= 95) {
        propR += r;
        propG += g;
        propB += b;
        propCount++;
      }
    }
  }
  const propMeanRgb =
    propCount > 0
      ? [propR / propCount, propG / propCount, propB / propCount]
      : [0, 0, 0];
  const propLab = rgbToLab(propMeanRgb[0], propMeanRgb[1], propMeanRgb[2]);
  const targetPropLab = rgbToLab(212, 77, 51); // #D44D33
  const deltaEVsTarget = deltaE76(propLab, targetPropLab);
  const deltaEVsA = baselineRedLab ? deltaE76(propLab, baselineRedLab) : 0;

  // 4) Gradient smoothness on shadow/light paper strip (matches 3x crop 640..1020, 1400..1780)
  const lumaLevels = new Set();
  let flatTransitions = 0;
  let totalSteps = 0;
  for (let y = 1400; y < 1780; y++) {
    let prevY = -1;
    for (let x = 640; x < 1020; x++) {
      const idx = (y * WIDTH + x) * 3;
      const l8 = Math.round(
        0.2126 * rgbBuf[idx] + 0.7152 * rgbBuf[idx + 1] + 0.0722 * rgbBuf[idx + 2]
      );
      lumaLevels.add(l8);
      if (prevY !== -1) {
        totalSteps++;
        if (Math.abs(l8 - prevY) === 0) flatTransitions++;
      }
      prevY = l8;
    }
  }

  return {
    bodyMinCR: Number(bodyMinCR.toFixed(2)),
    bodyMedCR: Number(bodyMedCR.toFixed(2)),
    bodyInkCount: bodyInkLums.length,
    redMinCR: Number(redMinCR.toFixed(2)),
    redMedCR: Number(redMedCR.toFixed(2)),
    redTextCount,
    redTextMeanRgb:
      redTextCount > 0
        ? [
            Math.round(redTextR / redTextCount),
            Math.round(redTextG / redTextCount),
            Math.round(redTextB / redTextCount),
          ]
        : [0, 0, 0],
    propCount,
    propMeanRgb: propMeanRgb.map((v) => Number(v.toFixed(1))),
    propLab,
    deltaEVsTarget: Number(deltaEVsTarget.toFixed(2)),
    deltaEVsA: Number(deltaEVsA.toFixed(2)),
    uniqueLumaLevels: lumaLevels.size,
    flatRatioPct: Number(((flatTransitions / Math.max(1, totalSteps)) * 100).toFixed(1)),
  };
}

function compareRgbFrames(buf1, buf2) {
  let diffPx = 0;
  let maxChDiff = 0;
  const n = buf1.length / 3;
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    const d0 = Math.abs(buf1[o] - buf2[o]);
    const d1 = Math.abs(buf1[o + 1] - buf2[o + 1]);
    const d2 = Math.abs(buf1[o + 2] - buf2[o + 2]);
    const m = Math.max(d0, d1, d2);
    if (m > 0) diffPx++;
    if (m > maxChDiff) maxChDiff = m;
  }
  return { diffPx, maxChDiff };
}

function probeResvgFilterSupport() {
  const mkSvg = (body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">${body}</svg>`;

  const plain = mkSvg(`<rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><text x="16" y="72" font-size="36" fill="#2E2A26">Abc</text>`);
  const withLighting = mkSvg(
    `<defs><filter id="lit"><feTurbulence type="fractalNoise" baseFrequency="0.1" numOctaves="2" result="n"/><feDiffuseLighting in="n" surfaceScale="2" diffuseConstant="1" lighting-color="#ffffff"><feDistantLight azimuth="45" elevation="50"/></feDiffuseLighting></filter></defs><rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><rect x="0" y="0" width="120" height="120" filter="url(#lit)" opacity="0.6"/>`
  );
  const withBlur = mkSvg(
    `<defs><filter id="b"><feGaussianBlur stdDeviation="3"/></filter></defs><rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><rect x="20" y="20" width="80" height="80" fill="#2E2A26" filter="url(#b)"/>`
  );
  const withBlurPlain = mkSvg(
    `<rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><rect x="20" y="20" width="80" height="80" fill="#2E2A26"/>`
  );
  const withDisplace = mkSvg(
    `<defs><filter id="d"><feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="8"/></filter></defs><rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><rect x="30" y="30" width="60" height="60" fill="#2E2A26" filter="url(#d)"/>`
  );
  const withDisplacePlain = mkSvg(
    `<rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/><rect x="30" y="30" width="60" height="60" fill="#2E2A26"/>`
  );
  const flatRect = mkSvg(`<rect x="0" y="0" width="120" height="120" fill="#F1EAE0"/>`);

  const renderRaw = (svg) => new Resvg(svg).render().pixels;
  const countDiff = (a, b) => {
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
    }
    return diff;
  };

  const pFlat = renderRaw(flatRect);
  const pLighting = renderRaw(withLighting);
  const pBlur = renderRaw(withBlur);
  const pBlurPlain = renderRaw(withBlurPlain);
  const pDisp = renderRaw(withDisplace);
  const pDispPlain = renderRaw(withDisplacePlain);
  const pPlain = renderRaw(plain);

  const countUniqueColors = (rgba) => {
    const s = new Set();
    for (let i = 0; i < rgba.length; i += 4) {
      s.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
    }
    return s.size;
  };

  return {
    diffuseLightingChangedPx: countDiff(pFlat, pLighting),
    diffuseLightingUniqueColors: countUniqueColors(pLighting),
    gaussianBlurChangedPx: countDiff(pBlurPlain, pBlur),
    displacementMapChangedPx: countDiff(pDispPlain, pDisp),
    vectorTextRenderedBytes: pPlain.length,
  };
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
  const rendered = new Resvg(svg).render();
  const rgba = rendered.pixels;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return rgb;
}

function escapeXml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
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
      const r = srcRgb[si];
      const g = srcRgb[si + 1];
      const b = srcRgb[si + 2];
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          const di = ((y * 3 + dy) * outW + (x * 3 + dx)) * 3;
          out[di] = r;
          out[di + 1] = g;
          out[di + 2] = b;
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

function encodeH264Base(framesDir, outMp4) {
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-framerate',
      '60',
      '-start_number',
      String(CLIP_START),
      '-i',
      path.join(framesDir, 'element-%d.png'),
      '-frames:v',
      String(CLIP_END - CLIP_START + 1),
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level',
      '4.1',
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
      outMp4,
    ],
    { env: FF_ENV }
  );
}

function extractFrameFromMp4(mp4Path, frameIndex, outPng) {
  const sec = (frameIndex / 60).toFixed(6);
  execFileSync(
    FFMPEG,
    ['-y', '-v', 'error', '-i', mp4Path, '-ss', sec, '-frames:v', '1', outPng],
    { env: FF_ENV }
  );
}

async function main() {
  ensureDir(OUT_DIR);
  ensureDir(RAW_DIR);
  ensureDir(CROP_DIR);

  const cupRaw = JSON.parse(fs.readFileSync(CUP_PATH, 'utf8'));
  const cupProps = cupRaw.props;

  console.log('1) Probing @resvg/resvg-js SVG filter support...');
  const resvgProbe = probeResvgFilterSupport();
  console.log('   Resvg probe:', JSON.stringify(resvgProbe));

  console.log('2) Bundling scripts/tq10-paper-lab.tsx...');
  const serveUrl = await bundle({ entryPoint: LAB_ENTRY });

  const results = [];
  let baselineRedLab = null;

  for (const id of VARIANT_ORDER) {
    const cfg = TQ10B_VARIANTS[id];
    const stillPng = path.join(RAW_DIR, `${id}-f810.png`);
    const framesDir = path.join(RAW_DIR, `${id}-frames`);
    const clipMp4 = path.join(RAW_DIR, `${id}-base-crf19.mp4`);
    const postPng = path.join(RAW_DIR, `${id}-post810.png`);
    ensureDir(framesDir);

    const inputProps = { variantId: id, cupProps };
    const comp = await selectComposition({
      serveUrl,
      id: COMP_ID,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const t0 = Date.now();
    await renderStill({
      composition: comp,
      serveUrl,
      output: stillPng,
      frame: STILL_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const stillMs = Date.now() - t0;

    let perFrameMs = stillMs;
    let mp4SizeKb = 0;
    let postPathForAnalysis = stillPng;

    if (!STILLS_ONLY) {
      const tClip0 = Date.now();
      await renderFrames({
        composition: comp,
        serveUrl,
        outputDir: framesDir,
        frameRange: [CLIP_START, CLIP_END],
        inputProps,
        imageFormat: 'png',
        chromiumOptions: { gl: 'swangle' },
      });
      const clipRenderMs = Date.now() - tClip0;
      perFrameMs = Number((clipRenderMs / (CLIP_END - CLIP_START + 1)).toFixed(1));

      encodeH264Base(framesDir, clipMp4);
      extractFrameFromMp4(clipMp4, CLIP_TARGET_INDEX, postPng);
      mp4SizeKb = Number((fs.statSync(clipMp4).size / 1024).toFixed(1));
      postPathForAnalysis = postPng;
    }

    const preRgb = decodePngToRgb24(stillPng);
    const postRgb = decodePngToRgb24(postPathForAnalysis);
    const preMetrics = analyzeFrameMetrics(preRgb, baselineRedLab);
    if (id === 'A') {
      baselineRedLab = preMetrics.propLab;
    }
    const postMetrics = analyzeFrameMetrics(postRgb, baselineRedLab);

    // Fix deltaEVsA for A=0
    if (id === 'A') {
      preMetrics.deltaEVsA = 0;
      postMetrics.deltaEVsA = Number(
        deltaE76(postMetrics.propLab, baselineRedLab).toFixed(2)
      );
    }

    const row = {
      id,
      shortTitle: cfg.shortTitle,
      description: cfg.description,
      stillPng,
      postPng,
      clipMp4,
      stillMs,
      perFrameMs,
      mp4SizeKb,
      preSha: sha256Short(stillPng),
      postSha: sha256Short(postPathForAnalysis),
      pre: preMetrics,
      post: postMetrics,
    };
    results.push(row);
    console.log(
      `   [${id}] still=${stillMs}ms (${perFrameMs}ms/f) | bodyCR=${preMetrics.bodyMinCR}/${preMetrics.bodyMedCR} | redCR=${preMetrics.redMinCR}/${preMetrics.redMedCR} | dE_vs_A=${preMetrics.deltaEVsA} | H264 luma=${postMetrics.uniqueLumaLevels} (${mp4SizeKb}KB)`
    );
  }

  console.log('3) Verifying seamless loop (f=0 vs f=929) for R2 & R2_I2...');
  const loopChecks = {};
  for (const id of ['R2', 'R2_I2']) {
    const f0 = path.join(RAW_DIR, `${id}-f0.png`);
    const f929 = path.join(RAW_DIR, `${id}-f929.png`);
    const loopComp = await selectComposition({
      serveUrl,
      id: COMP_ID,
      inputProps: { variantId: id, cupProps },
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({
      composition: loopComp,
      serveUrl,
      output: f0,
      frame: 0,
      inputProps: { variantId: id, cupProps },
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({
      composition: loopComp,
      serveUrl,
      output: f929,
      frame: 929,
      inputProps: { variantId: id, cupProps },
      chromiumOptions: { gl: 'swangle' },
    });
    const cmp = compareRgbFrames(decodePngToRgb24(f0), decodePngToRgb24(f929));
    loopChecks[id] = {
      f0Sha: sha256Short(f0),
      f929Sha: sha256Short(f929),
      ...cmp,
    };
    console.log(`   Loop ${id}: diffPx=${cmp.diffPx}, maxChDiff=${cmp.maxChDiff}`);
  }

  console.log('4) Building TQ10b-tam-so-sanh.png (4x2 contact sheet)...');
  const cellW = 540;
  const cellH = 960;
  const labelH = 74;
  const pad = 20;
  const sheetW = 4 * cellW + 5 * pad;
  const sheetH = 2 * (cellH + labelH) + 3 * pad;
  const sheetBuf = Buffer.alloc(sheetW * sheetH * 3);
  // Dark espresso neutral frame background
  for (let i = 0; i < sheetW * sheetH; i++) {
    sheetBuf[i * 3] = 24;
    sheetBuf[i * 3 + 1] = 22;
    sheetBuf[i * 3 + 2] = 20;
  }

  results.forEach((r, idx) => {
    const col = idx % 4;
    const rowIdx = Math.floor(idx / 4);
    const x0 = pad + col * (cellW + pad);
    const y0 = pad + rowIdx * (cellH + labelH + pad);

    const badge = renderResvgBadge(cellW, labelH, [
      r.shortTitle,
      `Body ${r.pre.bodyMinCR}:1 | Do ${r.pre.redMinCR}:1 | dE(A) ${r.pre.deltaEVsA} | ${r.perFrameMs}ms/f`,
    ]);
    blitRgb(sheetBuf, sheetW, x0, y0, badge, cellW, labelH);

    const scaled = downscaleRgbHalf(decodePngToRgb24(r.stillPng), WIDTH, HEIGHT);
    blitRgb(sheetBuf, sheetW, x0, y0 + labelH, scaled.rgb, scaled.w, scaled.h);
  });

  const sheetPath = path.join(OUT_DIR, 'TQ10b-tam-so-sanh.png');
  encodeRgb24ToPng(sheetBuf, sheetW, sheetH, sheetPath);

  console.log('5) Building 3x crops for A + top 3 (R1_I2, R2_I2, R1_I3)...');
  const cropIds = ['A', 'R1_I2', 'R2_I2', 'R1_I3'];
  const cropFiles = [];
  for (const cid of cropIds) {
    const row = results.find((x) => x.id === cid);
    const preRgb = decodePngToRgb24(row.stillPng);
    const postRgb = decodePngToRgb24(STILLS_ONLY ? row.stillPng : row.postPng);

    // Crop 1 (3x): Chu (line 4: body dark ink + red pivot ink + footer)
    const textCrop = cropAndScale3x(preRgb, WIDTH, 410, 1185, 520, 140);
    const textBadge = renderResvgBadge(textCrop.w, 60, [
      `${cid} · Soi 3x CHU IN (body ${row.pre.bodyMinCR}:1, do ${row.pre.redMinCR}:1)`,
      row.description,
    ]);
    const textCanvas = Buffer.alloc(textCrop.w * (textCrop.h + 60) * 3);
    blitRgb(textCanvas, textCrop.w, 0, 0, textBadge, textCrop.w, 60);
    blitRgb(textCanvas, textCrop.w, 0, 60, textCrop.rgb, textCrop.w, textCrop.h);
    const textOut = path.join(CROP_DIR, `${cid}-chu-3x.png`);
    encodeRgb24ToPng(textCanvas, textCrop.w, textCrop.h + 60, textOut);

    // Crop 2 (3x): Tho giay & gradient (clean shadow+grain transition, no props/text) sau nen H.264 base CRF 19
    const gradCrop = cropAndScale3x(postRgb, WIDTH, 640, 1400, 380, 380);
    const gradBadge = renderResvgBadge(gradCrop.w, 60, [
      `${cid} · Soi 3x THO GIAY & GRADIENT (H.264 CRF19)`,
      `Luma=${row.post.uniqueLumaLevels} muc | Flat=${row.post.flatRatioPct}% | ${row.mp4SizeKb}KB`,
    ]);
    const gradCanvas = Buffer.alloc(gradCrop.w * (gradCrop.h + 60) * 3);
    blitRgb(gradCanvas, gradCrop.w, 0, 0, gradBadge, gradCrop.w, 60);
    blitRgb(gradCanvas, gradCrop.w, 0, 60, gradCrop.rgb, gradCrop.w, gradCrop.h);
    const gradOut = path.join(CROP_DIR, `${cid}-tho-gradient-3x.png`);
    encodeRgb24ToPng(gradCanvas, gradCrop.w, gradCrop.h + 60, gradOut);

    cropFiles.push(textOut, gradOut);
  }

  // Probe FFmpeg codec stream info of R1_I3 clip for completeness
  const ffprobeOut = !STILLS_ONLY
    ? execFileSync(
        FFPROBE,
        [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=codec_name,profile,pix_fmt,color_space,width,height,r_frame_rate',
          '-of',
          'json',
          path.join(RAW_DIR, 'R1_I3-base-crf19.mp4'),
        ],
        { encoding: 'utf8', env: FF_ENV }
      )
    : '{}';

  const summary = {
    cupId: 'quote-023',
    stillFrame: STILL_FRAME,
    clipRange: [CLIP_START, CLIP_END],
    resvgProbe,
    loopChecks,
    ffprobeSample: JSON.parse(ffprobeOut),
    results: results.map(({ pre, post, ...rest }) => ({
      ...rest,
      pre: {
        bodyMinCR: pre.bodyMinCR,
        bodyMedCR: pre.bodyMedCR,
        redMinCR: pre.redMinCR,
        redMedCR: pre.redMedCR,
        redTextMeanRgb: pre.redTextMeanRgb,
        propMeanRgb: pre.propMeanRgb,
        deltaEVsTarget: pre.deltaEVsTarget,
        deltaEVsA: pre.deltaEVsA,
        uniqueLumaLevels: pre.uniqueLumaLevels,
      },
      post: {
        bodyMinCR: post.bodyMinCR,
        redMinCR: post.redMinCR,
        deltaEVsA: post.deltaEVsA,
        uniqueLumaLevels: post.uniqueLumaLevels,
        flatRatioPct: post.flatRatioPct,
      },
    })),
    sheetPath,
    cropFiles,
  };

  const summaryPath = path.join(OUT_DIR, 'tq10b-metrics.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`Done! Summary written to ${summaryPath}`);
}

function resizeRgbContain(srcRgb, srcW, srcH, dstW, dstH, bgRgb = [24, 22, 20]) {
  const out = Buffer.alloc(dstW * dstH * 3);
  for (let i = 0; i < dstW * dstH; i++) {
    out[i * 3] = bgRgb[0];
    out[i * 3 + 1] = bgRgb[1];
    out[i * 3 + 2] = bgRgb[2];
  }
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const fitW = Math.max(1, Math.round(srcW * scale));
  const fitH = Math.max(1, Math.round(srcH * scale));
  const ox = Math.floor((dstW - fitW) / 2);
  const oy = Math.floor((dstH - fitH) / 2);
  for (let y = 0; y < fitH; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < fitW; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x + 0.5) / scale));
      const si = (sy * srcW + sx) * 3;
      const di = ((oy + y) * dstW + (ox + x)) * 3;
      out[di] = srcRgb[si];
      out[di + 1] = srcRgb[si + 1];
      out[di + 2] = srcRgb[si + 2];
    }
  }
  return out;
}

function cropRgb(srcRgb, srcW, rx, ry, rw, rh) {
  const out = Buffer.alloc(rw * rh * 3);
  for (let y = 0; y < rh; y++) {
    const srcOff = ((ry + y) * srcW + rx) * 3;
    srcRgb.copy(out, y * rw * 3, srcOff, srcOff + rw * 3);
  }
  return out;
}

function probeImageDimensions(imgPath) {
  const out = execFileSync(
    FFPROBE,
    ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', imgPath],
    { encoding: 'utf8', env: FF_ENV }
  );
  const s = JSON.parse(out).streams[0];
  return { width: s.width, height: s.height };
}

/**
 * Unified paper & lighting metrics used across IMG_7028.png, A, R1_I2, and S1..S5.
 * Computes 49x49 masked low-pass L_smooth, grain std(L - L_smooth), p5/p50/p95,
 * low-pass p98/p5, bright vs shadow RGB/ratio, and left/right edge vignette.
 */
function analyzePaperAndLight(rgbBuf, w, h, roi, maskPixelFn) {
  const stride = w + 1;
  const sumL = new Float64Array((w + 1) * (h + 1));
  const sumC = new Int32Array((w + 1) * (h + 1));
  const rawL = new Float32Array(w * h);
  const validMask = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 3;
      const r = rgbBuf[p];
      const g = rgbBuf[p + 1];
      const b = rgbBuf[p + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      rawL[idx] = l;
      const inRoi =
        x >= roi.x0 && x < roi.x1 && y >= roi.y0 && y < roi.y1;
      const isPaper = inRoi && !maskPixelFn(x, y, r, g, b, l);
      validMask[idx] = isPaper ? 1 : 0;
    }
  }

  // Erode validMask by 3px along cardinal neighbors so anti-aliased glyph edges don't bias grain/p5
  const cleanMask = new Uint8Array(w * h);
  for (let y = roi.y0 + 3; y < roi.y1 - 3; y++) {
    for (let x = roi.x0 + 3; x < roi.x1 - 3; x++) {
      const idx = y * w + x;
      if (
        validMask[idx] &&
        validMask[idx - 3] &&
        validMask[idx + 3] &&
        validMask[idx - 3 * w] &&
        validMask[idx + 3 * w]
      ) {
        cleanMask[idx] = 1;
      }
    }
  }

  // Prefix sums for fast masked box smoothing (radius 24 => 49x49 window)
  for (let y = 0; y < h; y++) {
    let rowSumL = 0;
    let rowSumC = 0;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cleanMask[idx]) {
        rowSumL += rawL[idx];
        rowSumC += 1;
      }
      const outIdx = (y + 1) * stride + (x + 1);
      sumL[outIdx] = sumL[y * stride + (x + 1)] + rowSumL;
      sumC[outIdx] = sumC[y * stride + (x + 1)] + rowSumC;
    }
  }

  const rad = 24;
  const step = 2; // sub-sample stride 2 keeps exact statistics while cutting runtime 4x
  const lVals = [];
  const smoothVals = [];
  const samples = [];

  for (let y = roi.y0 + rad + 4; y < roi.y1 - rad - 4; y += step) {
    for (let x = roi.x0 + rad + 4; x < roi.x1 - rad - 4; x += step) {
      const idx = y * w + x;
      if (!cleanMask[idx]) continue;
      const xA = x - rad;
      const yA = y - rad;
      const xB = x + rad + 1;
      const yB = y + rad + 1;
      const cnt =
        sumC[yB * stride + xB] -
        sumC[yA * stride + xB] -
        sumC[yB * stride + xA] +
        sumC[yA * stride + xA];
      if (cnt < 200) continue;
      const totL =
        sumL[yB * stride + xB] -
        sumL[yA * stride + xB] -
        sumL[yB * stride + xA] +
        sumL[yA * stride + xA];
      const ls = totL / cnt;
      const l = rawL[idx];
      lVals.push(l);
      smoothVals.push(ls);
      const p = idx * 3;
      samples.push({ x, y, r: rgbBuf[p], g: rgbBuf[p + 1], b: rgbBuf[p + 2], l, ls });
    }
  }

  lVals.sort((a, b) => a - b);
  smoothVals.sort((a, b) => a - b);

  const p5L = percentile(lVals, 0.05) ?? 0;
  const medianL = percentile(lVals, 0.5) ?? 0;
  const p95L = percentile(lVals, 0.95) ?? 0;
  const lowP5 = percentile(smoothVals, 0.05) ?? 0;
  const lowP10 = percentile(smoothVals, 0.1) ?? 0;
  const lowP90 = percentile(smoothVals, 0.9) ?? 0;
  const lowP98 = percentile(smoothVals, 0.98) ?? 0;

  // Grain std(L - L_smooth) + bright/shadow RGB means + left/center/right vignette
  let diffSum = 0;
  let diffSqSum = 0;
  let bR = 0, bG = 0, bB = 0, bN = 0;
  let sR = 0, sG = 0, sB = 0, sN = 0;
  const leftVals = [], midVals = [], rightVals = [];
  const roiW = roi.x1 - roi.x0;

  for (const sp of samples) {
    const d = sp.l - sp.ls;
    diffSum += d;
    diffSqSum += d * d;
    if (sp.ls >= lowP90) {
      bR += sp.r; bG += sp.g; bB += sp.b; bN++;
    } else if (sp.ls <= lowP10) {
      sR += sp.r; sG += sp.g; sB += sp.b; sN++;
    }
    const relX = (sp.x - roi.x0) / roiW;
    if (relX < 0.16) leftVals.push(sp.ls);
    else if (relX > 0.84) rightVals.push(sp.ls);
    else if (relX > 0.36 && relX < 0.64) midVals.push(sp.ls);
  }

  const n = Math.max(1, samples.length);
  const meanDiff = diffSum / n;
  const grainStd = Math.sqrt(Math.max(0, diffSqSum / n - meanDiff * meanDiff));

  const brightRgb = bN > 0 ? [bR / bN, bG / bN, bB / bN].map((v) => Math.round(v)) : [0, 0, 0];
  const shadowRgb = sN > 0 ? [sR / sN, sG / sN, sB / sN].map((v) => Math.round(v)) : [0, 0, 0];
  const brightL = 0.2126 * brightRgb[0] + 0.7152 * brightRgb[1] + 0.0722 * brightRgb[2];
  const shadowL = 0.2126 * shadowRgb[0] + 0.7152 * shadowRgb[1] + 0.0722 * shadowRgb[2];

  leftVals.sort((a, b) => a - b);
  midVals.sort((a, b) => a - b);
  rightVals.sort((a, b) => a - b);
  const edgeLeft = percentile(leftVals, 0.5) ?? 0;
  const centerMid = percentile(midVals, 0.5) ?? 0;
  const edgeRight = percentile(rightVals, 0.5) ?? 0;
  const vignettePct =
    centerMid > 0
      ? Number(((1 - Math.min(edgeLeft, edgeRight) / centerMid) * 100).toFixed(1))
      : 0;

  return {
    sampleCount: samples.length,
    medianL: Number(medianL.toFixed(1)),
    p5L: Number(p5L.toFixed(1)),
    p95L: Number(p95L.toFixed(1)),
    p95ToP5: Number((p95L / Math.max(1, p5L)).toFixed(2)),
    lowPassP98ToP5: Number((lowP98 / Math.max(1, lowP5)).toFixed(2)),
    grainStd: Number(grainStd.toFixed(2)),
    brightRgb,
    shadowRgb,
    shadowToBrightRatio: Number((shadowL / Math.max(1, brightL)).toFixed(3)),
    vignettePct,
  };
}

function analyzeTq10cTextAndHeader(rgb810, rgb425, flipX, baselineRedLab) {
  const base = analyzeFrameMetrics(rgb810, baselineRedLab);

  // Measure body CR inside B1 shadow band (|t - 1130| <= 80) vs sunlit corridor (t <= 960)
  const cos35 = 0.819152;
  const sin35 = 0.573576;
  const b1Ink = [], b1Bg = [], sunInk = [], sunBg = [];
  for (let y = 970; y < 1310; y++) {
    for (let x = 100; x < 900; x++) {
      const xEff = flipX ? WIDTH - x : x;
      const t = cos35 * xEff + sin35 * y;
      const idx = (y * WIDTH + x) * 3;
      const r = rgb810[idx], g = rgb810[idx + 1], b = rgb810[idx + 2];
      const lum = relLuminance(r, g, b);
      const isDarkInk = lum < 0.14 && r - b < 32;
      const isPaper = lum > 0.32 && r - b < 36;
      if (Math.abs(t - 1130) <= 80) {
        if (isDarkInk) b1Ink.push(lum);
        else if (isPaper) b1Bg.push(lum);
      } else if (t >= 480 && t <= 960) {
        if (isDarkInk) sunInk.push(lum);
        else if (isPaper) sunBg.push(lum);
      }
    }
  }
  b1Ink.sort((a, b) => a - b); b1Bg.sort((a, b) => a - b);
  sunInk.sort((a, b) => a - b); sunBg.sort((a, b) => a - b);

  const b1InkCore = percentile(b1Ink, 0.15) ?? 0.025;
  const b1BgMed = percentile(b1Bg, 0.5) ?? 0.45;
  const sunInkCore = percentile(sunInk, 0.15) ?? 0.028;
  const sunBgMed = percentile(sunBg, 0.5) ?? 0.65;
  const bodyInB1CR = Number(contrastRatio(b1BgMed, b1InkCore).toFixed(2));
  const bodyInSunCR = Number(contrastRatio(sunBgMed, sunInkCore).toFixed(2));

  // Header at f = 425 (recommendedCoverFrame + 18f): x = 132..680, y = 268..320
  const hdrInk = [], hdrBg = [], hdrLeftBg = [], sunStageBg = [];
  for (let y = 268; y < 324; y++) {
    for (let x = 128; x < 720; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgb425[idx], g = rgb425[idx + 1], b = rgb425[idx + 2];
      const lum = relLuminance(r, g, b);
      if (lum < 0.25 && r - b < 30) hdrInk.push(lum);
      else if (lum > 0.35) {
        hdrBg.push(lum);
        if (x < 340) hdrLeftBg.push(lum);
      }
    }
  }
  for (let y = 360; y < 500; y++) {
    for (let x = 440; x < 680; x++) {
      const idx = (y * WIDTH + x) * 3;
      const lum = relLuminance(rgb425[idx], rgb425[idx + 1], rgb425[idx + 2]);
      if (lum > 0.4) sunStageBg.push(lum);
    }
  }
  hdrInk.sort((a, b) => a - b); hdrBg.sort((a, b) => a - b);
  hdrLeftBg.sort((a, b) => a - b); sunStageBg.sort((a, b) => a - b);
  const hdrInkCore = percentile(hdrInk, 0.15) ?? 0.08;
  const hdrBgMed = percentile(hdrBg, 0.5) ?? 0.65;
  const hdrLeftLum = percentile(hdrLeftBg, 0.5) ?? 0.62;
  const sunStageLum = percentile(sunStageBg, 0.5) ?? 0.65;
  const headerCR = Number(contrastRatio(hdrBgMed, hdrInkCore).toFixed(2));
  const headerShadowDropPct = Number(
    (Math.max(0, 1 - hdrLeftLum / Math.max(0.01, sunStageLum)) * 100).toFixed(1)
  );

  return {
    ...base,
    bodyInB1CR,
    bodyInSunCR,
    headerCR,
    headerShadowDropPct,
  };
}

function measurePostBandingWide(postRgb) {
  const lumaLevels = new Set();
  let flatTransitions = 0;
  let totalSteps = 0;
  // Wide soft shadow penumbra band (x=420..820, y=1360..1680) avoiding caption & props
  for (let y = 1360; y < 1680; y++) {
    let prevY = -1;
    for (let x = 420; x < 820; x++) {
      const idx = (y * WIDTH + x) * 3;
      const l8 = Math.round(
        0.2126 * postRgb[idx] + 0.7152 * postRgb[idx + 1] + 0.0722 * postRgb[idx + 2]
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
    flatRatioPct: Number(((flatTransitions / Math.max(1, totalSteps)) * 100).toFixed(1)),
  };
}

async function runTq10cSuite() {
  const OUT_C_RAW = path.join(OUT_DIR, 'tq10c-raw');
  const CROP_C_DIR = path.join(OUT_DIR, 'TQ10c-cat-phong');
  ensureDir(OUT_DIR);
  ensureDir(OUT_C_RAW);
  ensureDir(CROP_C_DIR);

  const cupRaw = JSON.parse(fs.readFileSync(CUP_PATH, 'utf8'));
  const cupProps = cupRaw.props;
  const COVER_CHECK_FRAME = 425; // recommendedCoverFrame (407) + 18f
  const ORDER_C = ['A', 'S1', 'S2', 'S3', 'S4', 'S5'];

  console.log('1) Measuring reference IMG_7028.png (paper ROI, ink & leaf masked)...');
  const refPath = path.join(ROOT, 'docs/tham-chieu/nen-giay/IMG_7028.png');
  const refDim = probeImageDimensions(refPath);
  const refRgb = decodePngToRgb24(refPath, refDim.width, refDim.height);
  const refStats = analyzePaperAndLight(
    refRgb,
    refDim.width,
    refDim.height,
    { x0: 150, x1: 1130, y0: 640, y1: 1540 },
    (x, y, _r, _g, _b, l) => {
      // Exclude foreground dark-green blurred leaf at bottom-left & ink text/underlines
      if (x < 530 && y > 1360) return true;
      return l < 125;
    }
  );
  console.log('   IMG_7028 stats:', JSON.stringify(refStats));

  // Also measure TQ10b R1_I2 baseline if present
  const r1i2Path = path.join(OUT_DIR, 'tq10b-raw/R1_I2-f810.png');
  let r1i2PaperStats = null;
  if (fs.existsSync(r1i2Path)) {
    const r1i2Rgb = decodePngToRgb24(r1i2Path);
    r1i2PaperStats = analyzePaperAndLight(
      r1i2Rgb,
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 200 && x <= 740 && y >= 480 && y <= 820) return true;
        return l < 135 || r - b > 46;
      }
    );
    console.log('   TQ10b R1_I2 stats:', JSON.stringify(r1i2PaperStats));
  }

  console.log('2) Bundling scripts/tq10-paper-lab.tsx (TQ10cPaperLab)...');
  const serveUrl = await bundle({ entryPoint: LAB_ENTRY });
  const results = [];
  let baselineRedLab = null;

  for (const id of ORDER_C) {
    const cfg = TQ10C_VARIANTS[id];
    const stillPng = path.join(OUT_C_RAW, `${id}-f810.png`);
    const coverPng = path.join(OUT_C_RAW, `${id}-f425.png`);
    const framesDir = path.join(OUT_C_RAW, `${id}-frames`);
    const clipMp4 = path.join(OUT_C_RAW, `${id}-base-crf19.mp4`);
    const postPng = path.join(OUT_C_RAW, `${id}-post810.png`);
    ensureDir(framesDir);

    const inputProps = { variantId: id, cupProps };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10cPaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    const t0 = Date.now();
    await renderStill({
      composition: comp,
      serveUrl,
      output: stillPng,
      frame: STILL_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const stillMs = Date.now() - t0;

    await renderStill({
      composition: comp,
      serveUrl,
      output: coverPng,
      frame: COVER_CHECK_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    let perFrameMs = stillMs;
    let mp4SizeKb = 0;
    let postPathForAnalysis = stillPng;
    const cStart = 792;
    const cEnd = 827; // 36 frames @ 60fps (0.6s) for H.264 base CRF 19 check; n=18 == f=810
    if (!STILLS_ONLY) {
      const tClip0 = Date.now();
      await renderFrames({
        composition: comp,
        serveUrl,
        outputDir: framesDir,
        frameRange: [cStart, cEnd],
        inputProps,
        imageFormat: 'png',
        chromiumOptions: { gl: 'swangle' },
      });
      perFrameMs = Number(((Date.now() - tClip0) / (cEnd - cStart + 1)).toFixed(1));
      execFileSync(
        FFMPEG,
        [
          '-y',
          '-v',
          'error',
          '-framerate',
          '60',
          '-start_number',
          String(cStart),
          '-i',
          path.join(framesDir, 'element-%d.png'),
          '-frames:v',
          String(cEnd - cStart + 1),
          '-c:v',
          'libx264',
          '-profile:v',
          'high',
          '-level',
          '4.1',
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
          clipMp4,
        ],
        { env: FF_ENV }
      );
      extractFrameFromMp4(clipMp4, STILL_FRAME - cStart, postPng);
      mp4SizeKb = Number((fs.statSync(clipMp4).size / 1024).toFixed(1));
      postPathForAnalysis = postPng;
    }

    const rgb810 = decodePngToRgb24(stillPng);
    const rgb425 = decodePngToRgb24(coverPng);
    const postRgb = decodePngToRgb24(postPathForAnalysis);

    const paperStats = analyzePaperAndLight(
      rgb810,
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 200 && x <= 740 && y >= 480 && y <= 820) return true;
        return l < 118 || r - b > 48;
      }
    );

    const textStats = analyzeTq10cTextAndHeader(
      rgb810,
      rgb425,
      cfg.flipX,
      baselineRedLab
    );
    if (id === 'A') {
      baselineRedLab = textStats.propLab;
      textStats.deltaEVsA = 0;
    }
    const postBanding = measurePostBandingWide(postRgb);

    results.push({
      id,
      shortTitle: cfg.shortTitle,
      description: cfg.description,
      stillPng,
      coverPng,
      postPng: postPathForAnalysis,
      stillMs,
      perFrameMs,
      mp4SizeKb,
      paper: paperStats,
      text: {
        bodyInB1CR: textStats.bodyInB1CR,
        bodyInSunCR: textStats.bodyInSunCR,
        redMinCR: textStats.redMinCR,
        redMedCR: textStats.redMedCR,
        headerCR: textStats.headerCR,
        headerShadowDropPct: textStats.headerShadowDropPct,
        deltaEVsA: textStats.deltaEVsA,
      },
      postBanding,
    });
    console.log(
      `   [${id}] medL=${paperStats.medianL} std=${paperStats.grainStd} p98/p5=${paperStats.lowPassP98ToP5} sh/br=${paperStats.shadowToBrightRatio} vig=${paperStats.vignettePct}% | bodyB1=${textStats.bodyInB1CR}:1 bodySun=${textStats.bodyInSunCR}:1 hdr=${textStats.headerCR}:1 (drop ${textStats.headerShadowDropPct}%) | dE=${textStats.deltaEVsA} | H264=${postBanding.uniqueLumaLevels} (${postBanding.flatRatioPct}% flat)`
    );
  }

  console.log('3) Verifying seamless loop (f=0 vs f=929) for S3 & S5...');
  const loopChecks = {};
  for (const id of ['S3', 'S5']) {
    const f0 = path.join(OUT_C_RAW, `${id}-f0.png`);
    const f929 = path.join(OUT_C_RAW, `${id}-f929.png`);
    const inputProps = { variantId: id, cupProps };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10cPaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({ composition: comp, serveUrl, output: f0, frame: 0, inputProps, chromiumOptions: { gl: 'swangle' } });
    await renderStill({ composition: comp, serveUrl, output: f929, frame: 929, inputProps, chromiumOptions: { gl: 'swangle' } });
    const cmp = compareRgbFrames(decodePngToRgb24(f0), decodePngToRgb24(f929));
    loopChecks[id] = { f0Sha: sha256Short(f0), f929Sha: sha256Short(f929), ...cmp };
    console.log(`   Loop ${id}: diffPx=${cmp.diffPx}, maxChDiff=${cmp.maxChDiff}`);
  }

  console.log('4) Building TQ10c-tam-so-sanh.png (4x2 with ref + layout diagram)...');
  const cellW = 540;
  const cellH = 960;
  const labelH = 80;
  const pad = 20;
  const sheetW = 4 * cellW + 5 * pad;
  const sheetH = 2 * (cellH + labelH) + 3 * pad;
  const sheetBuf = Buffer.alloc(sheetW * sheetH * 3);
  for (let i = 0; i < sheetW * sheetH; i++) {
    sheetBuf[i * 3] = 24;
    sheetBuf[i * 3 + 1] = 22;
    sheetBuf[i * 3 + 2] = 20;
  }

  const refPaperCrop = cropRgb(refRgb, refDim.width, 40, 540, 1180, 1140);
  const refPanelRgb = resizeRgbContain(refPaperCrop, 1180, 1140, cellW, cellH, [34, 30, 26]);
  const diagPath = path.join(ROOT, 'docs/tham-chieu/nen-giay/TQ10c-so-do-bo-cuc-anh-sang.png');
  const diagDim = probeImageDimensions(diagPath);
  const diagPanelRgb = resizeRgbContain(
    decodePngToRgb24(diagPath, diagDim.width, diagDim.height),
    diagDim.width,
    diagDim.height,
    cellW,
    cellH,
    [24, 22, 20]
  );

  const panels = [
    {
      title: 'Tham chiếu IMG_7028 (cắt vùng giấy)',
      sub: `medL=${refStats.medianL} | std=${refStats.grainStd} | p98/p5=${refStats.lowPassP98ToP5} | sh/br=${refStats.shadowToBrightRatio}`,
      rgb: refPanelRgb,
    },
    ...['A', 'S1', 'S2'].map((id) => {
      const r = results.find((x) => x.id === id);
      return {
        title: r.shortTitle,
        sub: `medL=${r.paper.medianL} std=${r.paper.grainStd} sh/br=${r.paper.shadowToBrightRatio} | B1=${r.text.bodyInB1CR}:1 dE=${r.text.deltaEVsA}`,
        rgb: downscaleRgbHalf(decodePngToRgb24(r.stillPng), WIDTH, HEIGHT).rgb,
      };
    }),
    {
      title: 'Sơ đồ bố cục ánh sáng 9:16 (B0/B1/B2)',
      sub: 'Hành lang sáng t in [480..1000] | B1 t=1130 (-20%) qua khối quote',
      rgb: diagPanelRgb,
    },
    ...['S3', 'S4', 'S5'].map((id) => {
      const r = results.find((x) => x.id === id);
      return {
        title: r.shortTitle,
        sub: `medL=${r.paper.medianL} std=${r.paper.grainStd} sh/br=${r.paper.shadowToBrightRatio} | B1=${r.text.bodyInB1CR}:1 dE=${r.text.deltaEVsA}`,
        rgb: downscaleRgbHalf(decodePngToRgb24(r.stillPng), WIDTH, HEIGHT).rgb,
      };
    }),
  ];

  panels.forEach((p, idx) => {
    const col = idx % 4;
    const rowIdx = Math.floor(idx / 4);
    const x0 = pad + col * (cellW + pad);
    const y0 = pad + rowIdx * (cellH + labelH + pad);
    blitRgb(sheetBuf, sheetW, x0, y0, p.rgb, cellW, cellH);
    const badge = renderResvgBadge(cellW, labelH, [p.title, p.sub]);
    blitRgb(sheetBuf, sheetW, x0, y0 + cellH, badge, cellW, labelH);
  });

  const sheetPath = path.join(OUT_DIR, 'TQ10c-tam-so-sanh.png');
  encodeRgb24ToPng(sheetBuf, sheetW, sheetH, sheetPath);

  console.log('5) Building 3x crops in TQ10c-cat-phong/...');
  const cropFiles = [];
  const save3x = (srcRgb, rx, ry, rw, rh, title, sub, outName) => {
    const c = cropAndScale3x(srcRgb, WIDTH, rx, ry, rw, rh);
    const b = renderResvgBadge(c.w, 60, [title, sub]);
    const canvas = Buffer.alloc(c.w * (c.h + 60) * 3);
    blitRgb(canvas, c.w, 0, 0, b, c.w, 60);
    blitRgb(canvas, c.w, 0, 60, c.rgb, c.w, c.h);
    const outPath = path.join(CROP_C_DIR, outName);
    encodeRgb24ToPng(canvas, c.w, c.h + 60, outPath);
    cropFiles.push(outPath);
  };

  for (const cid of ['S2', 'S3']) {
    const r = results.find((x) => x.id === cid);
    const rgb = decodePngToRgb24(r.stillPng);
    save3x(
      rgb,
      440,
      985,
      390,
      320,
      `${cid} · 3x Chữ TRONG BÓNG B1 (${r.text.bodyInB1CR}:1)`,
      'Vệt B1 t=1130 nhân vào giấy + mực chữ (#2E2A26 & đỏ #C8432B)',
      `${cid}-chu-trong-bong-3x.png`
    );
    save3x(
      rgb,
      115,
      985,
      340,
      320,
      `${cid} · 3x Chữ TRONG SÁNG (${r.text.bodyInSunCR}:1)`,
      'Nền hành lang sáng ~222,208,189 + hạt std~10',
      `${cid}-chu-trong-sang-3x.png`
    );
  }

  for (const cid of ['A', 'S2', 'S3']) {
    const r = results.find((x) => x.id === cid);
    const postRgb = decodePngToRgb24(r.postPng);
    save3x(
      postRgb,
      420,
      1360,
      400,
      320,
      `${cid} · 3x Vùng bóng mềm H.264 base CRF 19`,
      `Luma=${r.postBanding.uniqueLumaLevels} muc | Flat=${r.postBanding.flatRatioPct}%`,
      `${cid}-bong-mem-h264-3x.png`
    );
  }

  const rS2 = results.find((x) => x.id === 'S2');
  save3x(
    decodePngToRgb24(rS2.coverPng),
    116,
    248,
    580,
    96,
    `S2 · 3x Header ở ảnh bìa f=${COVER_CHECK_FRAME} (CR ${rS2.text.headerCR}:1)`,
    `Độ rớt sáng góc trái header=${rS2.text.headerShadowDropPct}% (<= 10%)`,
    'S2-header-f425-3x.png'
  );

  const summary = {
    suite: 'tq10c',
    cupId: 'quote-023',
    stillFrame: STILL_FRAME,
    coverFrame: COVER_CHECK_FRAME,
    reference: refStats,
    tq10bR1I2: r1i2PaperStats,
    loopChecks,
    results: results.map(({ stillPng, coverPng, postPng, ...rest }) => rest),
    sheetPath,
    cropFiles,
  };
  const summaryPath = path.join(OUT_DIR, 'tq10c-metrics.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`Done TQ10c! Summary written to ${summaryPath}`);
}

async function runTq10dSuite() {
  const OUT_D_RAW = path.join(OUT_DIR, 'tq10d-raw');
  const CROP_D_DIR = path.join(OUT_DIR, 'TQ10d-cat-phong');
  ensureDir(OUT_DIR);
  ensureDir(OUT_D_RAW);
  ensureDir(CROP_D_DIR);

  const cupRaw = JSON.parse(fs.readFileSync(CUP_PATH, 'utf8'));
  const cupProps = cupRaw.props;
  const COVER_CHECK_FRAME = 425; // recommendedCoverFrame (407) + 18f
  const ORDER_D = ['A', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6'];

  console.log('1) Measuring reference IMG_7028.png (paper ROI, ink & leaf masked)...');
  const refPath = path.join(ROOT, 'docs/tham-chieu/nen-giay/IMG_7028.png');
  const refDim = probeImageDimensions(refPath);
  const refRgb = decodePngToRgb24(refPath, refDim.width, refDim.height);
  const refStats = analyzePaperAndLight(
    refRgb,
    refDim.width,
    refDim.height,
    { x0: 150, x1: 1130, y0: 640, y1: 1540 },
    (x, y, _r, _g, _b, l) => {
      if (x < 530 && y > 1360) return true;
      return l < 125;
    }
  );
  console.log('   IMG_7028 stats:', JSON.stringify(refStats));

  console.log('2) Bundling scripts/tq10-paper-lab.tsx (TQ10dPaperLab)...');
  const serveUrl = await bundle({ entryPoint: LAB_ENTRY });
  const results = [];
  let baselineRedLab = null;

  for (const id of ORDER_D) {
    const cfg = TQ10D_VARIANTS[id];
    const stillPng = path.join(OUT_D_RAW, `${id}-f810.png`);
    const coverPng = path.join(OUT_D_RAW, `${id}-f425.png`);
    const framesDir = path.join(OUT_D_RAW, `${id}-frames`);
    const clipMp4 = path.join(OUT_D_RAW, `${id}-base-crf19.mp4`);
    const postPng = path.join(OUT_D_RAW, `${id}-post810.png`);
    ensureDir(framesDir);

    const inputProps = { variantId: id, cupProps };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10dPaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    const t0 = Date.now();
    await renderStill({
      composition: comp,
      serveUrl,
      output: stillPng,
      frame: STILL_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const stillMs = Date.now() - t0;

    await renderStill({
      composition: comp,
      serveUrl,
      output: coverPng,
      frame: COVER_CHECK_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    let perFrameMs = stillMs;
    let mp4SizeKb = 0;
    let postPathForAnalysis = stillPng;
    const cStart = 792;
    const cEnd = 827; // 36 frames @ 60fps; n=18 == f=810
    if (!STILLS_ONLY) {
      const tClip0 = Date.now();
      await renderFrames({
        composition: comp,
        serveUrl,
        outputDir: framesDir,
        frameRange: [cStart, cEnd],
        inputProps,
        imageFormat: 'png',
        chromiumOptions: { gl: 'swangle' },
      });
      perFrameMs = Number(((Date.now() - tClip0) / (cEnd - cStart + 1)).toFixed(1));
      execFileSync(
        FFMPEG,
        [
          '-y',
          '-v',
          'error',
          '-framerate',
          '60',
          '-start_number',
          String(cStart),
          '-i',
          path.join(framesDir, 'element-%d.png'),
          '-frames:v',
          String(cEnd - cStart + 1),
          '-c:v',
          'libx264',
          '-profile:v',
          'high',
          '-level',
          '4.1',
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
          clipMp4,
        ],
        { env: FF_ENV }
      );
      extractFrameFromMp4(clipMp4, STILL_FRAME - cStart, postPng);
      mp4SizeKb = Number((fs.statSync(clipMp4).size / 1024).toFixed(1));
      postPathForAnalysis = postPng;
    }

    const rgb810 = decodePngToRgb24(stillPng);
    const rgb425 = decodePngToRgb24(coverPng);
    const postRgb = decodePngToRgb24(postPathForAnalysis);

    const paperStats = analyzePaperAndLight(
      rgb810,
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 200 && x <= 740 && y >= 480 && y <= 820) return true;
        return l < 118 || r - b > 48;
      }
    );

    const textStats = analyzeTq10cTextAndHeader(
      rgb810,
      rgb425,
      false,
      baselineRedLab
    );
    if (id === 'A') {
      baselineRedLab = textStats.propLab;
      textStats.deltaEVsA = 0;
    }
    const postBanding = measurePostBandingWide(postRgb);

    results.push({
      id,
      grainType: cfg.grainType,
      lightType: cfg.lightType,
      shortTitle: cfg.shortTitle,
      description: cfg.description,
      stillPng,
      coverPng,
      postPng: postPathForAnalysis,
      stillMs,
      perFrameMs,
      mp4SizeKb,
      paper: paperStats,
      text: {
        bodyInB1CR: textStats.bodyInB1CR,
        bodyInSunCR: textStats.bodyInSunCR,
        redMinCR: textStats.redMinCR,
        redMedCR: textStats.redMedCR,
        headerCR: textStats.headerCR,
        headerShadowDropPct: textStats.headerShadowDropPct,
        deltaEVsA: textStats.deltaEVsA,
      },
      postBanding,
    });
    console.log(
      `   [${id}] (${cfg.grainType}+${cfg.lightType}) medL=${paperStats.medianL} std=${paperStats.grainStd} br=${paperStats.brightRgb.join(',')} sh=${paperStats.shadowRgb.join(',')} sh/br=${paperStats.shadowToBrightRatio} | bodyB1=${textStats.bodyInB1CR}:1 hdr=${textStats.headerCR}:1 (drop ${textStats.headerShadowDropPct}%) | dE=${textStats.deltaEVsA} | H264=${postBanding.uniqueLumaLevels} (${postBanding.flatRatioPct}% flat)`
    );
  }

  console.log('3) Verifying seamless loop (f=0 vs f=929) for N6...');
  const loopChecks = {};
  {
    const id = 'N6';
    const f0 = path.join(OUT_D_RAW, `${id}-f0.png`);
    const f929 = path.join(OUT_D_RAW, `${id}-f929.png`);
    const inputProps = { variantId: id, cupProps };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10dPaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({ composition: comp, serveUrl, output: f0, frame: 0, inputProps, chromiumOptions: { gl: 'swangle' } });
    await renderStill({ composition: comp, serveUrl, output: f929, frame: 929, inputProps, chromiumOptions: { gl: 'swangle' } });
    const cmp = compareRgbFrames(decodePngToRgb24(f0), decodePngToRgb24(f929));
    loopChecks[id] = { f0Sha: sha256Short(f0), f929Sha: sha256Short(f929), ...cmp };
    console.log(`   Loop ${id}: diffPx=${cmp.diffPx}, maxChDiff=${cmp.maxChDiff}`);
  }

  console.log('4) Building TQ10d-tam-so-sanh.png (4x2: Ref + A + N1..N6)...');
  const cellW = 540;
  const cellH = 960;
  const labelH = 84;
  const pad = 20;
  const sheetW = 4 * cellW + 5 * pad;
  const sheetH = 2 * (cellH + labelH) + 3 * pad;
  const sheetBuf = Buffer.alloc(sheetW * sheetH * 3);
  for (let i = 0; i < sheetW * sheetH; i++) {
    sheetBuf[i * 3] = 24;
    sheetBuf[i * 3 + 1] = 22;
    sheetBuf[i * 3 + 2] = 20;
  }

  const refPaperCrop = cropRgb(refRgb, refDim.width, 40, 540, 1180, 1140);
  const refPanelRgb = resizeRgbContain(refPaperCrop, 1180, 1140, cellW, cellH, [34, 30, 26]);

  const panels = [
    {
      title: 'Tham chiếu IMG_7028 (cắt vùng giấy)',
      sub: `medL=${refStats.medianL} std=${refStats.grainStd} | br(${refStats.brightRgb.join(',')}) sh(${refStats.shadowRgb.join(',')})`,
      rgb: refPanelRgb,
    },
    ...ORDER_D.map((id) => {
      const r = results.find((x) => x.id === id);
      return {
        title: r.shortTitle,
        sub: `medL=${r.paper.medianL} std=${r.paper.grainStd} sh/br=${r.paper.shadowToBrightRatio} | sh(${r.paper.shadowRgb.join(',')}) | B1=${r.text.bodyInB1CR}:1 dE=${r.text.deltaEVsA}`,
        rgb: downscaleRgbHalf(decodePngToRgb24(r.stillPng), WIDTH, HEIGHT).rgb,
      };
    }),
  ];

  panels.forEach((p, idx) => {
    const col = idx % 4;
    const rowIdx = Math.floor(idx / 4);
    const x0 = pad + col * (cellW + pad);
    const y0 = pad + rowIdx * (cellH + labelH + pad);
    blitRgb(sheetBuf, sheetW, x0, y0, p.rgb, cellW, cellH);
    const badge = renderResvgBadge(cellW, labelH, [p.title, p.sub]);
    blitRgb(sheetBuf, sheetW, x0, y0 + cellH, badge, cellW, labelH);
  });

  const sheetPath = path.join(OUT_DIR, 'TQ10d-tam-so-sanh.png');
  encodeRgb24ToPng(sheetBuf, sheetW, sheetH, sheetPath);

  console.log('5) Building 3x crops in TQ10d-cat-phong/...');
  const cropFiles = [];
  const save3x = (srcRgb, rx, ry, rw, rh, title, sub, outName) => {
    const c = cropAndScale3x(srcRgb, WIDTH, rx, ry, rw, rh);
    const b = renderResvgBadge(c.w, 60, [title, sub]);
    const canvas = Buffer.alloc(c.w * (c.h + 60) * 3);
    blitRgb(canvas, c.w, 0, 0, b, c.w, 60);
    blitRgb(canvas, c.w, 0, 60, c.rgb, c.w, c.h);
    const outPath = path.join(CROP_D_DIR, outName);
    encodeRgb24ToPng(canvas, c.w, c.h + 60, outPath);
    cropFiles.push(outPath);
  };

  for (const cid of ['N3', 'N5']) {
    const r = results.find((x) => x.id === cid);
    const rgb = decodePngToRgb24(r.stillPng);
    save3x(
      rgb,
      440,
      985,
      390,
      320,
      `${cid} (${r.grainType}+${r.lightType}) · 3x Chữ TRONG BÓNG (${r.text.bodyInB1CR}:1)`,
      `Giấy mịn + bóng (${r.paper.shadowRgb.join(',')}) nhân lên giấy & mực`,
      `${cid}-chu-trong-bong-3x.png`
    );
    save3x(
      rgb,
      115,
      985,
      340,
      320,
      `${cid} (${r.grainType}+${r.lightType}) · 3x Chữ TRONG SÁNG (${r.text.bodyInSunCR}:1)`,
      `Sáng kem (${r.paper.brightRgb.join(',')}) | std=${r.paper.grainStd}`,
      `${cid}-chu-trong-sang-3x.png`
    );
  }

  for (const cid of ['A', 'N3', 'N4', 'N5']) {
    const r = results.find((x) => x.id === cid);
    const postRgb = decodePngToRgb24(r.postPng);
    save3x(
      postRgb,
      420,
      1360,
      400,
      320,
      `${cid} · 3x Dải sáng mềm sau H.264 base CRF 19`,
      `Luma=${r.postBanding.uniqueLumaLevels} muc | Flat=${r.postBanding.flatRatioPct}%`,
      `${cid}-dai-sang-mem-h264-3x.png`
    );
  }

  const rN3 = results.find((x) => x.id === 'N3');
  save3x(
    decodePngToRgb24(rN3.coverPng),
    116,
    248,
    580,
    96,
    `N3 · 3x Header ở ảnh bìa f=${COVER_CHECK_FRAME} (CR ${rN3.text.headerCR}:1)`,
    `Độ rớt sáng góc trái header=${rN3.text.headerShadowDropPct}% (<= 10%)`,
    'N3-header-f425-3x.png'
  );

  const summary = {
    suite: 'tq10d',
    cupId: 'quote-023',
    stillFrame: STILL_FRAME,
    coverFrame: COVER_CHECK_FRAME,
    reference: refStats,
    loopChecks,
    results: results.map(({ stillPng, coverPng, postPng, ...rest }) => rest),
    sheetPath,
    cropFiles,
  };
  const summaryPath = path.join(OUT_DIR, 'tq10d-metrics.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`Done TQ10d! Summary written to ${summaryPath}`);
}

function boxBlurFloat2D(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const win = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;
    for (let dx = -r; dx <= r; dx++) {
      sum += src[row + Math.max(0, Math.min(w - 1, dx))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      sum +=
        src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) {
      sum += tmp[Math.max(0, Math.min(h - 1, dy)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / win;
      sum +=
        tmp[Math.min(h - 1, y + r + 1) * w + x] -
        tmp[Math.max(0, y - r) * w + x];
    }
  }
  return dst;
}

function rgbToHighPassFloat(rgb, w, h, radius = 4) {
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    lum[i] = 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2];
  }
  // Double-pass box blur approximates Gaussian low-pass, isolating pure fine fiber <= ~9px
  const low = boxBlurFloat2D(boxBlurFloat2D(lum, w, h, radius), w, h, radius);
  const hp = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    hp[i] = lum[i] - low[i];
  }
  return hp;
}

function writeHighPassPng(hpFloat, w, h, scaleMul, outPng) {
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(128 + hpFloat[i] * scaleMul)));
    rgb[i * 3] = v;
    rgb[i * 3 + 1] = v;
    rgb[i * 3 + 2] = v;
  }
  encodeRgb24ToPng(rgb, w, h, outPng);
}

/**
 * Generates high-pass grayscale fiber maps (encoded at 4x around 128 for 0 quantization banding):
 * - 2A_P1: from public/nen-giay/paper-remotion/p1.png (1080x1920)
 * - 2A_P5: from public/nen-giay/paper-remotion/p5.png (1080x1920)
 * - 2B_F : from F-chat-lieu-anh-phang.png clean inner crop (860x1592), expanded to 1080x1920
 *          via mirrored cross-faded 140px feathers (no stretching, no visible tile edge).
 */
function ensureTq13FiberMaps() {
  const dir = path.join(ROOT, 'public/nen-giay');
  ensureDir(dir);

  const p1Path = path.join(dir, 'paper-remotion/p1.png');
  const p5Path = path.join(dir, 'paper-remotion/p5.png');
  const fRefPath =
    '/Users/tbc/Documents/Codex/2026-11-26/c-docs-tham-chieu-nen-giay/outputs/nen-giay-vong-2/F-chat-lieu-anh-phang.png';

  const out2aP1 = path.join(dir, 'tq13-tho-2a-p1.png');
  const out2aP5 = path.join(dir, 'tq13-tho-2a-p5.png');
  const out2bF = path.join(dir, 'tq13-tho-2b-f.png');

  const hpP1 = rgbToHighPassFloat(decodePngToRgb24(p1Path, WIDTH, HEIGHT), WIDTH, HEIGHT, 4);
  writeHighPassPng(hpP1, WIDTH, HEIGHT, 4.0, out2aP1);

  const hpP5 = rgbToHighPassFloat(decodePngToRgb24(p5Path, WIDTH, HEIGHT), WIDTH, HEIGHT, 4);
  writeHighPassPng(hpP5, WIDTH, HEIGHT, 3.0, out2aP5);

  const fDim = probeImageDimensions(fRefPath);
  const fRgb = decodePngToRgb24(fRefPath, fDim.width, fDim.height);
  const hpFRaw = rgbToHighPassFloat(fRgb, fDim.width, fDim.height, 4);

  // Clean interior crop avoiding outer vignette (margin = 40px)
  const cw = fDim.width - 80; // 861
  const ch = fDim.height - 80; // 1592
  const cx0 = 40;
  const cy0 = 40;
  const sampleClean = (sx, sy) => {
    const rx = Math.max(0, Math.min(cw - 1, sx));
    const ry = Math.max(0, Math.min(ch - 1, sy));
    return hpFRaw[(cy0 + ry) * fDim.width + (cx0 + rx)];
  };

  // Expand horizontally from cw (861) to 1080 using mirrored opposite-side patch across 140px feather
  const wide = new Float32Array(WIDTH * ch);
  const featherX = 140;
  const joinX0 = cw - featherX;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (x < joinX0) {
        wide[y * WIDTH + x] = sampleClean(x, y);
      } else {
        // Mirror patch from left edge horizontally & shifted vertically so non-adjacent + zero seam
        const extX = Math.max(0, cw - 1 - (x - joinX0));
        const extY = (y + 397) % ch;
        const valB = sampleClean(extX, extY);
        if (x < cw) {
          const u = (x - joinX0) / featherX;
          const wB = 0.5 - 0.5 * Math.cos(Math.PI * u);
          wide[y * WIDTH + x] = sampleClean(x, y) * (1 - wB) + valB * wB;
        } else {
          wide[y * WIDTH + x] = valB;
        }
      }
    }
  }

  // Expand vertically from ch (1592) to 1920 using flipped opposite-side patch across 160px feather
  const full = new Float32Array(WIDTH * HEIGHT);
  const featherY = 160;
  const joinY0 = ch - featherY;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (y < joinY0) {
        full[y * WIDTH + x] = wide[y * WIDTH + x];
      } else {
        const extY = Math.max(0, ch - 1 - (y - joinY0));
        const extX = (x + 523) % WIDTH;
        const valB = wide[extY * WIDTH + extX];
        if (y < ch) {
          const u = (y - joinY0) / featherY;
          const wB = 0.5 - 0.5 * Math.cos(Math.PI * u);
          full[y * WIDTH + x] = wide[y * WIDTH + x] * (1 - wB) + valB * wB;
        } else {
          full[y * WIDTH + x] = valB;
        }
      }
    }
  }
  writeHighPassPng(full, WIDTH, HEIGHT, 5.5, out2bF);
  return { out2aP1, out2aP5, out2bF };
}

function measureCup32RedTextRgb(rgbBuf) {
  let rr = 0, gg = 0, bb = 0, cnt = 0;
  for (let y = 930; y < 1220; y++) {
    for (let x = 110; x < 860; x++) {
      const idx = (y * WIDTH + x) * 3;
      const r = rgbBuf[idx], g = rgbBuf[idx + 1], b = rgbBuf[idx + 2];
      const lum = relLuminance(r, g, b);
      if (r >= 80 && r - g >= 45 && r - b >= 45 && g < 115 && lum < 0.28) {
        rr += r; gg += g; bb += b; cnt++;
      }
    }
  }
  return cnt > 0
    ? [Math.round(rr / cnt), Math.round(gg / cnt), Math.round(bb / cnt)]
    : [0, 0, 0];
}

function crop1xRgb(srcRgb, srcW, rx, ry, rw, rh, title, sub, outPath) {
  const cropped = cropRgb(srcRgb, srcW, rx, ry, rw, rh);
  const badgeH = 54;
  const b = renderResvgBadge(rw, badgeH, [title, sub]);
  const canvas = Buffer.alloc(rw * (rh + badgeH) * 3);
  blitRgb(canvas, rw, 0, 0, b, rw, badgeH);
  blitRgb(canvas, rw, 0, badgeH, cropped, rw, rh);
  encodeRgb24ToPng(canvas, rw, rh + badgeH, outPath);
}

function encodeH264Clip(framesDir, cStart, count, outMp4) {
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-framerate',
      '60',
      '-start_number',
      String(cStart),
      '-i',
      path.join(framesDir, 'element-%d.png'),
      '-frames:v',
      String(count),
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level',
      '4.1',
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
      outMp4,
    ],
    { env: FF_ENV }
  );
}

async function runTq13Suite() {
  const OUT_13_RAW = path.join(OUT_DIR, 'tq13-raw');
  const CROP_13_DIR = path.join(OUT_DIR, 'TQ13-cat-phong');
  ensureDir(OUT_DIR);
  ensureDir(OUT_13_RAW);
  ensureDir(CROP_13_DIR);

  console.log('1) Generating high-pass fiber maps (2A p1/p5 + 2B F)...');
  const fiberMaps = ensureTq13FiberMaps();
  console.log('   Saved:', fiberMaps);

  const cup32Props = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/cups/quote-032.json'), 'utf8')
  ).props;
  const cup23Props = JSON.parse(fs.readFileSync(CUP_PATH, 'utf8')).props;

  const CUP32_FULL_FRAME = 600;
  const CUP32_COVER_FRAME = 222;
  const CUP23_STILL_FRAME = 810;

  console.log('2) Measuring IMG_7028.png reference stats...');
  const refPath = path.join(ROOT, 'docs/tham-chieu/nen-giay/IMG_7028.png');
  const refDim = probeImageDimensions(refPath);
  const refRgb = decodePngToRgb24(refPath, refDim.width, refDim.height);
  const refStats = analyzePaperAndLight(
    refRgb,
    refDim.width,
    refDim.height,
    { x0: 150, x1: 1130, y0: 640, y1: 1540 },
    (x, y, _r, _g, _b, l) => {
      if (x < 530 && y > 1360) return true;
      return l < 125;
    }
  );
  console.log('   IMG_7028 stats:', JSON.stringify(refStats));

  console.log('3) Bundling scripts/tq10-paper-lab.tsx (TQ13PaperLab)...');
  const serveUrl = await bundle({ entryPoint: LAB_ENTRY });
  // Provide temporary wav inside serveUrl bundle only (never dirties repo public/audio/) so real QuoteVideoComposition (A/T0) renders frames cleanly
  const bundleAudioDir = path.join(serveUrl, 'public/audio');
  ensureDir(bundleAudioDir);
  const donorWav = path.join(ROOT, 'public/audio/pivot-accent-quote-008.wav');
  if (fs.existsSync(donorWav)) {
    fs.copyFileSync(donorWav, path.join(bundleAudioDir, 'pivot-accent-quote-032.wav'));
  }

  // First render 2A vs 2B fiber source comparison sheet (using E2 + I1 + S0 at F1 & F2)
  const renderCell = async (variantId, cupProps, frame, outPng, fiberSourceOverride) => {
    const inputProps = {
      variantId,
      cupProps,
      ...(fiberSourceOverride ? { fiberSourceOverride } : {}),
    };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ13PaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const t0 = Date.now();
    await renderStill({
      composition: comp,
      serveUrl,
      output: outPng,
      frame,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    return { comp, elapsedMs: Date.now() - t0 };
  };

  console.log('4) Comparing fiber sources 2A_P1 vs 2A_P5 vs 2B_F on Chén 32 f=600...');
  const fiberCompareRows = [];
  for (const src of ['2A_P1', '2A_P5', '2B_F']) {
    const outPng = path.join(OUT_13_RAW, `F1-${src}-f600.png`);
    await renderCell('F1', cup32Props, CUP32_FULL_FRAME, outPng, src);
    const rgb = decodePngToRgb24(outPng);
    const ps = analyzePaperAndLight(
      rgb,
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 180 && x <= 760 && y >= 480 && y <= 820) return true;
        return l < 118 || r - b > 48;
      }
    );
    fiberCompareRows.push({ src, rgb, grainStd: ps.grainStd });
    console.log(`   [Fiber ${src}] grainStd=${ps.grainStd}`);
  }
  // Build side-by-side 100% + 3x crop sheet comparing 2A_P1, 2A_P5, 2B_F
  {
    const cw = 360;
    const ch = 360;
    const badgeH = 54;
    const pad = 16;
    const w = 3 * cw + 4 * pad;
    const h = 2 * (ch + badgeH) + 3 * pad;
    const canvas = Buffer.alloc(w * h * 3, 24);
    fiberCompareRows.forEach((row, idx) => {
      const x0 = pad + idx * (cw + pad);
      // Row 1: 100% crop of sunlit->shadow transition + quote lines (x=460..820, y=940..1300)
      const c1 = cropRgb(row.rgb, WIDTH, 460, 940, cw, ch);
      const b1 = renderResvgBadge(cw, badgeH, [`${row.src} · 100% (std=${row.grainStd})`, 'Vùng chữ + ranh mép sáng/bóng']);
      blitRgb(canvas, w, x0, pad, b1, cw, badgeH);
      blitRgb(canvas, w, x0, pad + badgeH, c1, cw, ch);
      // Row 2: 3x crop of pure paper fiber (x=660..780, y=1320..1440 => 120x120 -> 360x360)
      const c3 = cropAndScale3x(row.rgb, WIDTH, 660, 1320, 120, 120);
      const b2 = renderResvgBadge(cw, badgeH, [`${row.src} · 3x Thớ giấy`, 'Vùng bóng-sáng không chữ']);
      const y2 = pad * 2 + ch + badgeH;
      blitRgb(canvas, w, x0, y2, b2, cw, badgeH);
      blitRgb(canvas, w, x0, y2 + badgeH, c3.rgb, cw, ch);
    });
    encodeRgb24ToPng(canvas, w, h, path.join(CROP_13_DIR, '2A-vs-2B-tho-giay.png'));
  }

  console.log('5) Rendering all 14 TQ13 variants on Chén 32 (f=600 & f=222)...');
  const ORDER_13 = [
    'A',
    'T0',
    'E1',
    'E2',
    'E3',
    'F0',
    'F1',
    'F2',
    'I0',
    'I1',
    'I2',
    'S1',
    'BEST1',
    'BEST2',
  ];

  const results = [];
  let baselineRedLab32 = null;

  for (const id of ORDER_13) {
    const cfg = TQ13_VARIANTS[id];
    const still600 = path.join(OUT_13_RAW, `${id}-c32-f600.png`);
    const cover222 = path.join(OUT_13_RAW, `${id}-c32-f222.png`);
    const { elapsedMs } = await renderCell(id, cup32Props, CUP32_FULL_FRAME, still600);
    await renderCell(id, cup32Props, CUP32_COVER_FRAME, cover222);

    const rgb600 = decodePngToRgb24(still600);
    const rgb222 = decodePngToRgb24(cover222);
    const paperStats = analyzePaperAndLight(
      rgb600,
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 180 && x <= 760 && y >= 480 && y <= 820) return true;
        return l < 118 || r - b > 48;
      }
    );
    const textStats = analyzeTq10cTextAndHeader(rgb600, rgb222, false, baselineRedLab32);
    if (textStats.redTextCount === 0) {
      textStats.redTextMeanRgb = measureCup32RedTextRgb(rgb600);
    }
    if (id === 'A') {
      baselineRedLab32 = textStats.propLab;
      textStats.deltaEVsA = 0;
    }

    results.push({
      id,
      rowGroup: cfg.rowGroup,
      shortTitle: cfg.shortTitle,
      description: cfg.description,
      edgeMode: cfg.edgeMode,
      edgePx: cfg.edgePx,
      fiberSource: cfg.fiberSource,
      fiberLevel: cfg.fiberLevel,
      fiberOpacity: cfg.fiberOpacity,
      inkMode: cfg.inkMode,
      stageMode: cfg.stageMode,
      still600,
      cover222,
      elapsedMs,
      paper: paperStats,
      text: {
        bodyMinCR: textStats.bodyMinCR,
        bodyMedCR: textStats.bodyMedCR,
        bodyInB1CR: textStats.bodyInB1CR,
        bodyInSunCR: textStats.bodyInSunCR,
        redMinCR: textStats.redMinCR,
        redMedCR: textStats.redMedCR,
        redTextMeanRgb: textStats.redTextMeanRgb,
        headerCR: textStats.headerCR,
        headerShadowDropPct: textStats.headerShadowDropPct,
        deltaEVsA: textStats.deltaEVsA,
      },
      h264: null,
    });
    console.log(
      `   [${id}] br=${paperStats.brightRgb.join(',')} sh=${paperStats.shadowRgb.join(',')} std=${paperStats.grainStd} | B1=${textStats.bodyInB1CR}:1 red=${textStats.redTextMeanRgb.join(',')} dE=${textStats.deltaEVsA}`
    );
  }

  // Cup 23 comparison for A, T0, BEST1, BEST2 (checks red prop / text contrast & layout portability)
  const cup23Stills = {};
  let c23BaseRedLab = null;
  const cup23Metrics = {};
  for (const id of ['A', 'T0', 'BEST1', 'BEST2']) {
    const out23 = path.join(OUT_13_RAW, `${id}-c23-f810.png`);
    await renderCell(id, cup23Props, CUP23_STILL_FRAME, out23);
    cup23Stills[id] = out23;
    const rgb23 = decodePngToRgb24(out23);
    const ts23 = analyzeTq10cTextAndHeader(rgb23, rgb23, false, c23BaseRedLab);
    if (id === 'A') {
      c23BaseRedLab = ts23.propLab;
      ts23.deltaEVsA = 0;
    }
    cup23Metrics[id] = {
      bodyInB1CR: ts23.bodyInB1CR,
      bodyInSunCR: ts23.bodyInSunCR,
      redTextMeanRgb: ts23.redTextMeanRgb,
      deltaEVsA: ts23.deltaEVsA,
    };
  }

  // H.264 CRF 19 check + 6s clip
  if (!STILLS_ONLY) {
    console.log('6) Encoding H.264 CRF 19 clips (A, T0, BEST1, BEST2) + 6s phone clip for BEST1...');
    for (const id of ['A', 'T0', 'BEST1', 'BEST2']) {
      const r = results.find((x) => x.id === id);
      const framesDir = path.join(OUT_13_RAW, `${id}-h264-frames`);
      ensureDir(framesDir);
      const cStart = 582;
      const cEnd = 617; // 36f around f=600
      const inputProps = { variantId: id, cupProps: cup32Props };
      const comp = await selectComposition({
        serveUrl,
        id: 'TQ13PaperLab',
        inputProps,
        chromiumOptions: { gl: 'swangle' },
      });
      await renderFrames({
        composition: comp,
        serveUrl,
        outputDir: framesDir,
        frameRange: [cStart, cEnd],
        inputProps,
        imageFormat: 'png',
        chromiumOptions: { gl: 'swangle' },
      });
      const clipMp4 = path.join(OUT_13_RAW, `${id}-base-crf19.mp4`);
      const postPng = path.join(OUT_13_RAW, `${id}-post600.png`);
      encodeH264Clip(framesDir, cStart, cEnd - cStart + 1, clipMp4);
      extractFrameFromMp4(clipMp4, CUP32_FULL_FRAME - cStart, postPng);
      const postRgb = decodePngToRgb24(postPng);
      r.h264 = measurePostBandingWide(postRgb);
      r.postPng = postPng;
      console.log(`   [H264 ${id}] uniqueLuma=${r.h264.uniqueLumaLevels}, flat=${r.h264.flatRatioPct}%`);
    }

    // 6-second real H.264 clip of Cup 32 BEST1 (f=390..749, 360 frames = 6.00s @ 60fps)
    const clipFramesDir = path.join(OUT_13_RAW, 'best1-6s-frames');
    ensureDir(clipFramesDir);
    const clipProps = { variantId: 'BEST1', cupProps: cup32Props };
    const clipComp = await selectComposition({
      serveUrl,
      id: 'TQ13PaperLab',
      inputProps: clipProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const t60 = Date.now();
    await renderFrames({
      composition: clipComp,
      serveUrl,
      outputDir: clipFramesDir,
      frameRange: [390, 749],
      inputProps: clipProps,
      imageFormat: 'png',
      chromiumOptions: { gl: 'swangle' },
    });
    const clip6sOut = path.join(OUT_DIR, 'TQ13-chen32-best1-6s.mp4');
    encodeH264Clip(clipFramesDir, 390, 360, clip6sOut);
    console.log(
      `   6s clip ready (${((Date.now() - t60) / 1000).toFixed(1)}s): ${clip6sOut} (${(fs.statSync(clip6sOut).size / 1024).toFixed(1)} KB)`
    );
  }

  console.log('7) Building TQ13-tam-so-sanh.png (5 axis rows on Chén 32 f=600)...');
  {
    const ROWS = [
      ['A', 'T0'],
      ['E1', 'E2', 'E3'],
      ['F0', 'F1', 'F2'],
      ['I0', 'I1', 'I2'],
      ['S1', 'BEST1', 'BEST2'],
    ];
    const cellW = 540;
    const cellH = 960;
    const labelH = 82;
    const pad = 20;
    const sheetW = 3 * cellW + 4 * pad;
    const sheetH = ROWS.length * (cellH + labelH) + (ROWS.length + 1) * pad;
    const sheet = Buffer.alloc(sheetW * sheetH * 3, 24);
    ROWS.forEach((rowIds, rIdx) => {
      const y0 = pad + rIdx * (cellH + labelH + pad);
      rowIds.forEach((id, cIdx) => {
        const r = results.find((x) => x.id === id);
        const x0 = pad + cIdx * (cellW + pad);
        const halfRgb = downscaleRgbHalf(decodePngToRgb24(r.still600), WIDTH, HEIGHT).rgb;
        blitRgb(sheet, sheetW, x0, y0, halfRgb, cellW, cellH);
        const badge = renderResvgBadge(cellW, labelH, [
          r.shortTitle,
          `std=${r.paper.grainStd} br(${r.paper.brightRgb.join(',')}) sh(${r.paper.shadowRgb.join(',')}) | B1=${r.text.bodyInB1CR}:1 dE=${r.text.deltaEVsA}`,
        ]);
        blitRgb(sheet, sheetW, x0, y0 + cellH, badge, cellW, labelH);
      });
    });
    encodeRgb24ToPng(sheet, sheetW, sheetH, path.join(OUT_DIR, 'TQ13-tam-so-sanh.png'));
  }

  console.log('8) Building TQ13-best-2chen.png (A, T0, BEST1, BEST2 across Cup 32 cover/full & Cup 23)...');
  {
    const COLS = ['A', 'T0', 'BEST1', 'BEST2'];
    const cellW = 540;
    const cellH = 960;
    const labelH = 74;
    const pad = 18;
    const sheetW = 4 * cellW + 5 * pad;
    const sheetH = 3 * (cellH + labelH) + 4 * pad;
    const sheet = Buffer.alloc(sheetW * sheetH * 3, 24);
    COLS.forEach((id, cIdx) => {
      const r = results.find((x) => x.id === id);
      const x0 = pad + cIdx * (cellW + pad);
      const rowImgs = [
        { img: r.cover222, title: `${id} · Chén 32 bìa f=222`, sub: `Header CR=${r.text.headerCR}:1 (drop ${r.text.headerShadowDropPct}%)` },
        { img: r.still600, title: `${id} · Chén 32 chữ đầy f=600`, sub: `std=${r.paper.grainStd} | B1=${r.text.bodyInB1CR}:1 red(${r.text.redTextMeanRgb.join(',')})` },
        { img: cup23Stills[id], title: `${id} · Chén 23 f=810 (vật đỏ)`, sub: `B1=${cup23Metrics[id].bodyInB1CR}:1 red=${cup23Metrics[id].redTextMeanRgb.join(',')} dE=${cup23Metrics[id].deltaEVsA}` },
      ];
      rowImgs.forEach((item, rIdx) => {
        const y0 = pad + rIdx * (cellH + labelH + pad);
        const halfRgb = downscaleRgbHalf(decodePngToRgb24(item.img), WIDTH, HEIGHT).rgb;
        blitRgb(sheet, sheetW, x0, y0, halfRgb, cellW, cellH);
        const badge = renderResvgBadge(cellW, labelH, [item.title, item.sub]);
        blitRgb(sheet, sheetW, x0, y0 + cellH, badge, cellW, labelH);
      });
    });
    encodeRgb24ToPng(sheet, sheetW, sheetH, path.join(OUT_DIR, 'TQ13-best-2chen.png'));
  }

  console.log('9) Building 100% & 3x crops + IMG_7028 side-by-side + H.264 3x crops...');
  const save3x13 = (srcRgb, rx, ry, rw, rh, title, sub, outName) => {
    const c = cropAndScale3x(srcRgb, WIDTH, rx, ry, rw, rh);
    const b = renderResvgBadge(c.w, 60, [title, sub]);
    const canvas = Buffer.alloc(c.w * (c.h + 60) * 3);
    blitRgb(canvas, c.w, 0, 0, b, c.w, 60);
    blitRgb(canvas, c.w, 0, 60, c.rgb, c.w, c.h);
    encodeRgb24ToPng(canvas, c.w, c.h + 60, path.join(CROP_13_DIR, outName));
  };

  for (const id of ['A', 'T0', 'BEST1', 'BEST2']) {
    const r = results.find((x) => x.id === id);
    const rgb600 = decodePngToRgb24(r.still600);
    const rgb23 = decodePngToRgb24(cup23Stills[id]);

    // 100% & 3x quote lines 1-3 + red "từng ghé" (Chén 32 f=600)
    crop1xRgb(
      rgb600,
      WIDTH,
      110,
      930,
      740,
      320,
      `${id} · 100% Quote Chén 32 (f=600)`,
      `std=${r.paper.grainStd} | B1 CR=${r.text.bodyInB1CR}:1 | Đỏ RGB(${r.text.redTextMeanRgb.join(',')})`,
      path.join(CROP_13_DIR, `${id}-c32-quote-100.png`)
    );
    save3x13(
      rgb600,
      360,
      950,
      400,
      260,
      `${id} · 3x Chữ in & thớ Chén 32 (B1 CR=${r.text.bodyInB1CR}:1)`,
      `Mực ${r.inkMode} + Thớ ${r.fiberLevel} (${r.fiberSource}) + Mép ${r.edgeMode}`,
      `${id}-c32-quote-3x.png`
    );

    // 100% & 3x sun-shadow penumbra edge (where sunlight meets B1 shadow across clear paper)
    crop1xRgb(
      rgb600,
      WIDTH,
      440,
      1210,
      520,
      420,
      `${id} · 100% Mép nắng-bóng (f=600)`,
      `Mép ${r.edgeMode} (~${r.edgePx}px) | br(${r.paper.brightRgb.join(',')}) -> sh(${r.paper.shadowRgb.join(',')})`,
      path.join(CROP_13_DIR, `${id}-mep-nang-100.png`)
    );
    save3x13(
      rgb600,
      540,
      1280,
      320,
      260,
      `${id} · 3x Mép nắng & thớ trong bóng (${r.edgePx}px)`,
      `Thớ lộ cả sáng lẫn bóng (std=${r.paper.grainStd})`,
      `${id}-mep-nang-3x.png`
    );

    // Chén 23 red word + ink crop (3x)
    save3x13(
      rgb23,
      450,
      1030,
      410,
      280,
      `${id} · 3x Chén 23 chữ đỏ "lệch trục anh quay!"`,
      `Đỏ RGB(${cup23Metrics[id].redTextMeanRgb.join(',')}) | B1 CR=${cup23Metrics[id].bodyInB1CR}:1 | dE prop=${cup23Metrics[id].deltaEVsA}`,
      `${id}-c23-chu-do-3x.png`
    );

    if (r.postPng && r.h264) {
      const postRgb = decodePngToRgb24(r.postPng);
      save3x13(
        postRgb,
        460,
        1290,
        380,
        300,
        `${id} · 3x H.264 CRF 19 mép nắng & giấy`,
        `Luma=${r.h264.uniqueLumaLevels} mức | Flat=${r.h264.flatRatioPct}%`,
        `${id}-h264-3x.png`
      );
    }
  }

  // Side-by-side IMG_7028 vs BEST1 vs BEST2 (matching 640x920 text + diagonal sun/shadow crop at equal display scale)
  {
    const refCropW = 740;
    const refCropH = 1040;
    const refCrop = cropRgb(refRgb, refDim.width, 190, 560, refCropW, refCropH);
    const panelW = 640;
    const panelH = 900;
    const refScaled = resizeRgbContain(refCrop, refCropW, refCropH, panelW, panelH, [24, 22, 20]);

    const rB1 = results.find((x) => x.id === 'BEST1');
    const rB2 = results.find((x) => x.id === 'BEST2');
    const cB1Raw = cropRgb(decodePngToRgb24(rB1.still600), WIDTH, 100, 720, 740, 1040);
    const cB2Raw = cropRgb(decodePngToRgb24(rB2.still600), WIDTH, 100, 720, 740, 1040);
    const cB1Scaled = resizeRgbContain(cB1Raw, 740, 1040, panelW, panelH, [24, 22, 20]);
    const cB2Scaled = resizeRgbContain(cB2Raw, 740, 1040, panelW, panelH, [24, 22, 20]);

    const pad = 20;
    const badgeH = 74;
    const w = 3 * panelW + 4 * pad;
    const h = panelH + badgeH + 2 * pad;
    const canvas = Buffer.alloc(w * h * 3, 24);
    const cols = [
      { rgb: refScaled, t: 'Tham chiếu IMG_7028.png (cùng tỷ lệ)', s: `std=${refStats.grainStd} | br(${refStats.brightRgb.join(',')}) sh(${refStats.shadowRgb.join(',')})` },
      { rgb: cB1Scaled, t: rB1.shortTitle, s: `std=${rB1.paper.grainStd} | br(${rB1.paper.brightRgb.join(',')}) sh(${rB1.paper.shadowRgb.join(',')})` },
      { rgb: cB2Scaled, t: rB2.shortTitle, s: `std=${rB2.paper.grainStd} | br(${rB2.paper.brightRgb.join(',')}) sh(${rB2.paper.shadowRgb.join(',')})` },
    ];
    cols.forEach((col, i) => {
      const x0 = pad + i * (panelW + pad);
      blitRgb(canvas, w, x0, pad, col.rgb, panelW, panelH);
      const b = renderResvgBadge(panelW, badgeH, [col.t, col.s]);
      blitRgb(canvas, w, x0, pad + panelH, b, panelW, badgeH);
    });
    encodeRgb24ToPng(canvas, w, h, path.join(OUT_DIR, 'TQ13-canh-tham-chieu.png'));
  }

  const summary = {
    suite: 'tq13',
    cup32: { fullFrame: CUP32_FULL_FRAME, coverFrame: CUP32_COVER_FRAME },
    cup23: { stillFrame: CUP23_STILL_FRAME, metrics: cup23Metrics },
    reference: refStats,
    fiberSources: fiberCompareRows.map(({ src, grainStd }) => ({ src, grainStd })),
    results: results.map(({ still600, cover222, postPng, ...rest }) => rest),
  };
  const summaryPath = path.join(OUT_DIR, 'tq13-metrics.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`Done TQ13! Summary written to ${summaryPath}`);
}

function hashSeedStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makePrng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeValueNoise2D(seed, periodPx = 280) {
  const G = 32;
  const grid = new Float32Array(G * G);
  const rng = makePrng(seed);
  for (let i = 0; i < G * G; i++) grid[i] = rng() * 2 - 1;
  return (x, y) => {
    const gx = (x / periodPx) % G;
    const gy = (y / periodPx) % G;
    const ix = Math.floor(gx < 0 ? gx + G : gx);
    const iy = Math.floor(gy < 0 ? gy + G : gy);
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const ix1 = (ix + 1) % G;
    const iy1 = (iy + 1) % G;
    const v00 = grid[iy * G + ix];
    const v10 = grid[iy * G + ix1];
    const v01 = grid[iy1 * G + ix];
    const v11 = grid[iy1 * G + ix1];
    return (v00 * (1 - ux) + v10 * ux) * (1 - uy) + (v01 * (1 - ux) + v11 * ux) * uy;
  };
}

function multiPassBoxBlur(src, w, h, sigma) {
  // Exact 3-pass separable box blur radius for Gaussian sigma: w_ideal = sqrt(12*sigma^2/n + 1)
  const nPasses = 3;
  const idealW = Math.sqrt((12 * sigma * sigma) / nPasses + 1);
  const r = Math.max(1, Math.round((idealW - 1) / 2));
  let cur = new Float32Array(src);
  for (let p = 0; p < nPasses; p++) {
    cur = boxBlurFloat2D(cur, w, h, r);
  }
  return cur;
}

function writeGrayFloatPng(bufFloat, w, h, scaleMin, scaleMax, outPath) {
  const rgb = Buffer.alloc(w * h * 3);
  const span = Math.max(1e-6, scaleMax - scaleMin);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(((bufFloat[i] - scaleMin) / span) * 255)));
    rgb[i * 3] = v;
    rgb[i * 3 + 1] = v;
    rgb[i * 3 + 2] = v;
  }
  encodeRgb24ToPng(rgb, w, h, outPath);
}

function writeMultiplyTintPng(shadowFloat, w, h, depthScale, outPath) {
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    // Neutral-warm channel multipliers matching TQ11/TQ13 (R x 0.795, G x 0.781, B x 0.771 at full B1 depth)
    const d = Math.max(0, Math.min(1.15, shadowFloat[i] * depthScale));
    const r = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.205 * d))));
    const g = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.219 * d))));
    const b = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.229 * d))));
    rgb[i * 3] = r;
    rgb[i * 3 + 1] = g;
    rgb[i * 3 + 2] = b;
  }
  encodeRgb24ToPng(rgb, w, h, outPath);
}

function generateTq14Maps(cupId) {
  const labTexDir = path.join(ROOT, 'public/nen-giay/tq14-lab');
  const mapOutDir = path.join(OUT_DIR, 'TQ14-ban-do');
  ensureDir(labTexDir);
  ensureDir(mapOutDir);

  const seed = hashSeedStr(cupId);
  const cos35 = 0.819152;
  const sin35 = 0.573576;
  const N = WIDTH * HEIGHT;

  // 1) Distance map D(x, y) from top-right window along ray (-sin35, cos35)
  const Dmap = new Float32Array(N);
  let dMax = 1;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      // Top-right corner (1080, 0) -> s_tr = -620; bottom-left (0, 1920) -> s_bl = +1573
      const s = -sin35 * x + cos35 * y;
      const d = Math.max(20, (s + 640) * 0.65);
      Dmap[y * WIDTH + x] = d;
      if (d > dMax) dMax = d;
    }
  }
  writeGrayFloatPng(Dmap, WIDTH, HEIGHT, 0, dMax, path.join(mapOutDir, 'D-khoang-cach.png'));

  // Low-freq glass wobble noises (wavelengths ~350-560px)
  const wob1 = makeValueNoise2D(seed + 101, 380);
  const wob2 = makeValueNoise2D(seed + 202, 520);
  const difN1 = makeValueNoise2D(seed + 303, 460);
  const difN2 = makeValueNoise2D(seed + 404, 240);

  // Occluder geometry constants:
  // L1 & L2 share asymmetric window frame + 2 mullions + 1 transom + 1 soft outer curtain/door mass
  // L3 is an ajar door leaf + 1 architectural cross-bar
  const buildLightMap = (mode) => {
    const binNear = new Float32Array(N); // mullions / door / transom (closer glass plane)
    const binFar = new Float32Array(N);  // secondary drape/curtain edge (farther + softer)

    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const idx = y * WIDTH + x;
        const d = Dmap[idx];
        const wAmp = 3.0 + 0.0036 * d; // 3..8px organic edge waviness growing with D
        const dw = (wob1(x, y) * 0.68 + wob2(x + 170, y + 90) * 0.32) * wAmp;

        const t = cos35 * x + sin35 * y;
        const s = -sin35 * x + cos35 * y;

        let occNear = 0;
        let occFar = 0;

        if (mode === 'L1' || mode === 'L2') {
          // Outer top-left window frame tilted -1.8 deg (shadow depth gentler in B0 region, handled via partial transmission)
          const tTopFrame = 285 + (s * -0.031) + dw * 0.7;
          if (t < tTopFrame) occNear = Math.max(occNear, 0.28);

          // Mullion 1: 46px wide at t ≈ 1045, tilted +1.6 deg
          const tM1 = 1045 + s * 0.028 + dw;
          if (Math.abs(t - tM1) <= 23) occNear = Math.max(occNear, 1.0);

          // Mullion 2: 38px wide at t ≈ 1415, tilted -2.1 deg
          const tM2 = 1415 + s * -0.037 + dw * 1.1;
          if (Math.abs(t - tM2) <= 19) occNear = Math.max(occNear, 0.74);

          // Horizontal transom bar across lower-right panes: 52px wide, tilted +2.4 deg around s = 460 (active for t > 980)
          const sTrans = 460 + (t - 1080) * 0.042 + dw * 0.8;
          if (t > 970 && Math.abs(s - sTrans) <= 26) occNear = Math.max(occNear, 0.86);

          // Secondary occluder mass: angled ajar curtain/door edge encroaching on lower-right corner
          const xCurEdge = 955 - y * 0.085 + dw * 1.3;
          if (x > xCurEdge) occFar = Math.max(occFar, 0.92);
        } else {
          // L3: Completely distinct geometry — ajar door leaf + 1 angled architectural cross-bar
          // Door leaf shadows lower-right diagonal (t > 1135, tilted -2.4 deg) with a 26px jamb step
          const tDoor = 1135 + s * -0.042 + dw * 1.15;
          if (t > tDoor) occNear = Math.max(occNear, 1.0);
          else if (t > tDoor - 26) occNear = Math.max(occNear, 0.42); // jamb reveal step

          // Single cross-bar (48px wide) crossing lower-left region tilted -14 deg (t < 1160)
          const sCross = 900 + (t - 600) * -0.249 + dw;
          if (t < 1180 && Math.abs(s - sCross) <= 24) occFar = Math.max(occFar, 0.64);
        }

        binNear[idx] = occNear;
        binFar[idx] = occFar;
      }
    }

    // Distance-dependent penumbra blur scales σ ∈ [4, 10, 22, 48, 100]
    const SIGMAS = [4, 10, 22, 48, 100];
    const pyrNear = SIGMAS.map((sg) => multiPassBoxBlur(binNear, WIDTH, HEIGHT, sg));
    const pyrFar = SIGMAS.map((sg) => multiPassBoxBlur(binFar, WIDTH, HEIGHT, sg));

    const samplePyr = (pyr, idx, sigmaTarget) => {
      if (sigmaTarget <= SIGMAS[0]) return pyr[0][idx];
      if (sigmaTarget >= SIGMAS[SIGMAS.length - 1]) return pyr[pyr.length - 1][idx];
      for (let k = 0; k < SIGMAS.length - 1; k++) {
        if (sigmaTarget >= SIGMAS[k] && sigmaTarget <= SIGMAS[k + 1]) {
          const u = (sigmaTarget - SIGMAS[k]) / (SIGMAS[k + 1] - SIGMAS[k]);
          return pyr[k][idx] * (1 - u) + pyr[k + 1][idx] * u;
        }
      }
      return 0;
    };

    const lightDepth = new Float32Array(N); // 0 = bright sunlit, 1.0 = full B1 shadow depth
    const foldN = makeValueNoise2D(seed + 505, 290);
    const σ0 = 2.4; // w0 ≈ 6px
    const kSigma = 0.031; // k ≈ 0.08 on 10->90% width

    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const idx = y * WIDTH + x;
        const d = Dmap[idx];
        const sigNear = σ0 + kSigma * d;
        const sigFar = σ0 + kSigma * (d + 320);

        const sNear = samplePyr(pyrNear, idx, sigNear);
        const sFar = samplePyr(pyrFar, idx, sigFar);
        let sh = Math.min(1.0, Math.max(sNear, sFar * 0.92));

        // Subtle indirect bounce on shadow rim (L2 & L3): borders ~1.5% lighter than shadow core
        if ((mode === 'L2' || mode === 'L3') && sh > 0.05 && sh < 0.95) {
          const rimLift = 0.14 * sh * (1 - sh); // peaks ~0.035 -> ~1.5% bounce lift
          sh = Math.max(0, sh - rimLift);
        }

        // Non-flat sunlit area: asymmetric ±3% diffuse falloff + gentle longitudinal distance softening
        const rayU = Math.max(0, Math.min(1, (-x * 0.45 + y * 0.89) / (HEIGHT * 0.89)));
        const difRaw = difN1(x, y) * 0.65 + difN2(x, y) * 0.35;
        const sunFalloff = Math.max(0, (difRaw * 0.075 + 0.045) + rayU * 0.07);

        // Soft curtain fold transmission modulation (±3% along ~8 deg tilted fold axis, wavelength ~260-320px) on L2/L3
        let curtainMod = 0;
        if (mode === 'L2' || mode === 'L3') {
          const foldCoord = x * 0.99 - y * 0.14;
          curtainMod =
            (Math.sin((foldCoord / 280) * Math.PI * 2) * 0.55 + foldN(x * 0.8, y * 0.25) * 0.45) * 0.065;
        }

        // Combined shadow fraction in [0 .. ~1.05] (1.0 => R*0.795, G*0.781, B*0.771 => ~186,169,150 over min-giua)
        const totalDepth = Math.max(0, Math.min(1.06, sh * (0.94 - rayU * 0.10) + (1 - sh) * (sunFalloff + curtainMod)));
        lightDepth[idx] = totalDepth;
      }
    }

    writeMultiplyTintPng(lightDepth, WIDTH, HEIGHT, 0.68, path.join(labTexDir, `${mode}-base.png`));
    writeMultiplyTintPng(lightDepth, WIDTH, HEIGHT, 0.35, path.join(labTexDir, `${mode}-stage.png`));
    return lightDepth;
  };

  const depthL1 = buildLightMap('L1');
  const depthL2 = buildLightMap('L2');
  const depthL3 = buildLightMap('L3');

  // Save grayscale 1.0x light maps for L2 and L3 (before multiplying onto paper)
  {
    const saveGrayLight = (depthArr, outFile) => {
      const lumArr = new Float32Array(N);
      for (let i = 0; i < N; i++) lumArr[i] = Math.max(0, Math.min(1, 1 - 0.215 * depthArr[i]));
      writeGrayFloatPng(lumArr, WIDTH, HEIGHT, 0.72, 1.02, outFile);
    };
    saveGrayLight(depthL2, path.join(mapOutDir, 'L2-ban-do-sang.png'));
    saveGrayLight(depthL3, path.join(mapOutDir, 'L3-ban-do-sang.png'));
  }

  // 2) Regional fiber amplitude A(x, y) mapping [0.58 .. 1.42] (mean ~1.00) + pulp cloud (±1%)
  const ampN1 = makeValueNoise2D(seed + 707, 360);
  const ampN2 = makeValueNoise2D(seed + 808, 250);
  const cloudN = makeValueNoise2D(seed + 909, 270);

  const Amap = new Float32Array(N);
  let sumA = 0;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const idx = y * WIDTH + x;
      const v = ampN1(x, y) * 0.68 + ampN2(x + 95, y + 60) * 0.32;
      Amap[idx] = v;
      sumA += v;
    }
  }
  const meanRawA = sumA / N;
  for (let i = 0; i < N; i++) {
    const centered = Amap[i] - meanRawA;
    // Maps roughly within [0.58, 1.42] around 1.00
    Amap[i] = Math.max(0.55, Math.min(1.45, 1.0 + centered * 0.68));
  }
  writeGrayFloatPng(Amap, WIDTH, HEIGHT, 0.5, 1.5, path.join(mapOutDir, 'A-bien-do-tho.png'));

  // Load base high-pass fiber map from TQ13 (tq13-tho-2b-f.png)
  const baseFiberRgb = decodePngToRgb24(path.join(ROOT, 'public/nen-giay/tq13-tho-2b-f.png'), WIDTH, HEIGHT);
  const hpBase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    hpBase[i] = baseFiberRgb[i * 3] - 128;
  }

  // G1 = A(x, y) * hpBase + low-freq pulp cloud (±1% ≈ ±2.6 out of 255 -> ±3.8 inside overlay 0.72)
  const g1Float = new Float32Array(N);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const idx = y * WIDTH + x;
      const c = cloudN(x, y) * 3.6;
      g1Float[idx] = 128 + hpBase[idx] * Amap[idx] + c;
    }
  }
  {
    const rgb = Buffer.alloc(N * 3);
    for (let i = 0; i < N; i++) {
      const v = Math.max(0, Math.min(255, Math.round(g1Float[i])));
      rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = v;
    }
    encodeRgb24ToPng(rgb, WIDTH, HEIGHT, path.join(labTexDir, 'G1.png'));
  }

  // Helper to build G2 for a given light depth array (adds shadow-edge +35% fiber boost + 42 clustered stray fibers + sparse flecks)
  const buildG2 = (depthArr, outName) => {
    const grad = new Float32Array(N);
    for (let y = 2; y < HEIGHT - 2; y++) {
      for (let x = 2; x < WIDTH - 2; x++) {
        const idx = y * WIDTH + x;
        const gx = depthArr[idx + 2] - depthArr[idx - 2];
        const gy = depthArr[idx + 2 * WIDTH] - depthArr[idx - 2 * WIDTH];
        grad[idx] = Math.min(1, Math.hypot(gx, gy) * 16.0);
      }
    }
    const edgeSmooth = multiPassBoxBlur(grad, WIDTH, HEIGHT, 16); // ~40px zone around shadow edges
    let maxE = 0.01;
    for (let i = 0; i < N; i++) if (edgeSmooth[i] > maxE) maxE = edgeSmooth[i];

    const outF = new Float32Array(N);
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const idx = y * WIDTH + x;
        const edgeBoost = 1.0 + 0.38 * Math.min(1, edgeSmooth[idx] / Math.max(0.15, maxE * 0.65));
        const c = cloudN(x, y) * 3.6;
        outF[idx] = 128 + hpBase[idx] * Amap[idx] * edgeBoost + c;
      }
    }

    // 42 curved short stray fibers (4..14px, 1px, clustered across 6 regions) + 18 sparse 1-2px flecks
    const rng = makePrng(seed + 1414);
    const clusters = [];
    for (let k = 0; k < 6; k++) {
      clusters.push({ cx: 120 + rng() * 840, cy: 180 + rng() * 1560 });
    }
    const addDot = (px, py, delta) => {
      const ix = Math.round(px);
      const iy = Math.round(py);
      if (ix < 0 || ix >= WIDTH || iy < 0 || iy >= HEIGHT) return;
      outF[iy * WIDTH + ix] += delta;
    };

    for (let f = 0; f < 42; f++) {
      const cl = clusters[f % clusters.length];
      const fx0 = cl.cx + (rng() - 0.5) * 280;
      const fy0 = cl.cy + (rng() - 0.5) * 280;
      const len = 4 + rng() * 10; // 4..14px
      // Predominantly horizontal fiber angle ±22 deg
      const ang = (rng() - 0.5) * 0.78;
      const bend = (rng() - 0.5) * 2.4;
      const isDark = f % 2 === 0;
      // 5-10% opacity -> roughly ±14..22 in overlay 0.72
      const delta = isDark ? -(14 + rng() * 8) : 12 + rng() * 7;
      const steps = Math.ceil(len * 2);
      for (let st = 0; st <= steps; st++) {
        const u = st / steps;
        const along = (u - 0.5) * len;
        const perp = 4 * u * (1 - u) * bend;
        const px = fx0 + along * Math.cos(ang) - perp * Math.sin(ang);
        const py = fy0 + along * Math.sin(ang) + perp * Math.cos(ang);
        addDot(px, py, delta);
      }
    }

    for (let sp = 0; sp < 18; sp++) {
      const cl = clusters[sp % clusters.length];
      const sx = cl.cx + (rng() - 0.5) * 340;
      const sy = cl.cy + (rng() - 0.5) * 340;
      const delta = -(15 + rng() * 8);
      addDot(sx, sy, delta);
      if (sp % 3 === 0) addDot(sx + 1, sy + (rng() > 0.5 ? 1 : 0), delta * 0.7);
    }

    const rgb = Buffer.alloc(N * 3);
    for (let i = 0; i < N; i++) {
      const v = Math.max(0, Math.min(255, Math.round(outF[i])));
      rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = v;
    }
    encodeRgb24ToPng(rgb, WIDTH, HEIGHT, path.join(labTexDir, outName));
  };

  buildG2(depthL2, 'G2_L2.png');
  buildG2(depthL3, 'G2_L3.png');

  return { labTexDir, mapOutDir };
}

async function runTq14Suite() {
  const OUT_14_RAW = path.join(OUT_DIR, 'tq14-raw');
  ensureDir(OUT_DIR);
  ensureDir(OUT_14_RAW);

  const cup32Props = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/cups/quote-032.json'), 'utf8')
  ).props;

  console.log('1) Generating TQ14 physical occluder light maps & non-uniform fiber maps...');
  const { labTexDir, mapOutDir } = generateTq14Maps(cup32Props.id);
  console.log('   Maps generated in:', mapOutDir);

  console.log('2) Measuring IMG_7028.png reference stats...');
  const refPath = path.join(ROOT, 'docs/tham-chieu/nen-giay/IMG_7028.png');
  const refDim = probeImageDimensions(refPath);
  const refRgb = decodePngToRgb24(refPath, refDim.width, refDim.height);
  const refStats = analyzePaperAndLight(
    refRgb,
    refDim.width,
    refDim.height,
    { x0: 150, x1: 1130, y0: 640, y1: 1540 },
    (x, y, _r, _g, _b, l) => {
      if (x < 530 && y > 1360) return true;
      return l < 125;
    }
  );

  console.log('3) Bundling scripts/tq10-paper-lab.tsx (TQ14PaperLab)...');
  const serveUrl = await bundle({ entryPoint: LAB_ENTRY });

  const ORDER_14 = ['A', 'BEST1', 'L1', 'L2', 'L3', 'G0', 'G1', 'G2', 'TQ14_A', 'TQ14_B'];
  const renderedByKey = new Map();
  const stillPaths = {};

  for (const id of ORDER_14) {
    const cfg = TQ14_VARIANTS[id];
    const cacheKey = cfg.delegateToTq13
      ? `TQ13:${cfg.delegateToTq13}`
      : `TQ14:${cfg.lightId}:${cfg.fiberId}`;
    const outPng = path.join(OUT_14_RAW, `${id}-c32-f600.png`);
    if (renderedByKey.has(cacheKey)) {
      fs.copyFileSync(renderedByKey.get(cacheKey), outPng);
    } else {
      const inputProps = { variantId: id, cupProps: cup32Props };
      const comp = await selectComposition({
        serveUrl,
        id: 'TQ14PaperLab',
        inputProps,
        chromiumOptions: { gl: 'swangle' },
      });
      await renderStill({
        composition: comp,
        serveUrl,
        output: outPng,
        frame: 600,
        inputProps,
        chromiumOptions: { gl: 'swangle' },
      });
      renderedByKey.set(cacheKey, outPng);
    }
    stillPaths[id] = outPng;
    const ps = analyzePaperAndLight(
      decodePngToRgb24(outPng),
      WIDTH,
      HEIGHT,
      { x0: 40, x1: 1040, y0: 180, y1: 1860 },
      (x, y, r, _g, b, l) => {
        if (x >= 180 && x <= 760 && y >= 480 && y <= 820) return true;
        return l < 118 || r - b > 48;
      }
    );
    console.log(
      `   [${id}] std=${ps.grainStd} br(${ps.brightRgb.join(',')}) sh(${ps.shadowRgb.join(',')}) sh/br=${ps.shadowToBrightRatio}`
    );
  }

  console.log('4) Building TQ14-tam-so-sanh.png (2x5 grid covering all 10 labeled variants)...');
  {
    const COLS = 5;
    const ROWS = 2;
    const cellW = 540;
    const cellH = 960;
    const labelH = 74;
    const pad = 20;
    const sheetW = COLS * cellW + (COLS + 1) * pad;
    const sheetH = ROWS * (cellH + labelH) + (ROWS + 1) * pad;
    const sheet = Buffer.alloc(sheetW * sheetH * 3, 24);
    ORDER_14.forEach((id, idx) => {
      const cfg = TQ14_VARIANTS[id];
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const x0 = pad + col * (cellW + pad);
      const y0 = pad + row * (cellH + labelH + pad);
      const halfRgb = downscaleRgbHalf(decodePngToRgb24(stillPaths[id]), WIDTH, HEIGHT).rgb;
      blitRgb(sheet, sheetW, x0, y0, halfRgb, cellW, cellH);
      const badge = renderResvgBadge(cellW, labelH, [cfg.shortTitle, cfg.description]);
      blitRgb(sheet, sheetW, x0, y0 + cellH, badge, cellW, labelH);
    });
    encodeRgb24ToPng(sheet, sheetW, sheetH, path.join(OUT_DIR, 'TQ14-tam-so-sanh.png'));
  }

  console.log('5) Building TQ14-canh-tham-chieu.png (IMG_7028 + TQ14-A + TQ14-B)...');
  {
    const refCropW = 740;
    const refCropH = 1040;
    const refCrop = cropRgb(refRgb, refDim.width, 190, 560, refCropW, refCropH);
    const panelW = 640;
    const panelH = 900;
    const refScaled = resizeRgbContain(refCrop, refCropW, refCropH, panelW, panelH, [24, 22, 20]);
    const cA = resizeRgbContain(
      cropRgb(decodePngToRgb24(stillPaths.TQ14_A), WIDTH, 100, 720, 740, 1040),
      740,
      1040,
      panelW,
      panelH,
      [24, 22, 20]
    );
    const cB = resizeRgbContain(
      cropRgb(decodePngToRgb24(stillPaths.TQ14_B), WIDTH, 100, 720, 740, 1040),
      740,
      1040,
      panelW,
      panelH,
      [24, 22, 20]
    );
    const pad = 20;
    const badgeH = 74;
    const w = 3 * panelW + 4 * pad;
    const h = panelH + badgeH + 2 * pad;
    const canvas = Buffer.alloc(w * h * 3, 24);
    const cols = [
      { rgb: refScaled, t: 'Tham chiếu IMG_7028.png (cùng tỷ lệ)', s: `std=${refStats.grainStd} | br(${refStats.brightRgb.join(',')}) sh(${refStats.shadowRgb.join(',')})` },
      { rgb: cA, t: 'TQ14-A · L2 + G2 (Khung cửa 2 thanh+ngang+rèm)', s: 'Vật chắn σ(D) + rèm ±3% + sáng gián tiếp + thớ không đều G2' },
      { rgb: cB, t: 'TQ14-B · L3 + G2 (Cánh cửa hé + thanh ngang)', s: 'Vật chắn cửa hé + hèm + thanh ngang + thớ không đều G2' },
    ];
    cols.forEach((col, i) => {
      const x0 = pad + i * (panelW + pad);
      blitRgb(canvas, w, x0, pad, col.rgb, panelW, panelH);
      const b = renderResvgBadge(panelW, badgeH, [col.t, col.s]);
      blitRgb(canvas, w, x0, pad + panelH, b, panelW, badgeH);
    });
    encodeRgb24ToPng(canvas, w, h, path.join(OUT_DIR, 'TQ14-canh-tham-chieu.png'));
  }

  console.log('Done TQ14! Temporary maps remain in public/nen-giay/tq14-lab/ for re-runs unless removed.');
}

const entryPromise = IS_TQ14
  ? runTq14Suite()
  : IS_TQ13
  ? runTq13Suite()
  : IS_TQ10D
  ? runTq10dSuite()
  : IS_TQ10C
  ? runTq10cSuite()
  : main();
entryPromise.catch((err) => {
  console.error(err);
  process.exit(1);
});
