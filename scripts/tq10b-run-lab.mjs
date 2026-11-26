import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderFrames, renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { TQ10B_VARIANTS } from './tq10-variants.ts';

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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
