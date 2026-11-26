import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { TQ10_VARIANTS } from './tq10-variants.ts';
import { THEME_PALETTES } from '../src/theme/palettes.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_ROOT = path.join(ROOT, 'qa-artifacts-ci');
const VARIANTS_DIR = path.join(OUT_ROOT, 'TQ10-variants');
const CROPS_DIR = path.join(OUT_ROOT, 'TQ10-cat-phong');
const TMP_DIR = path.join(VARIANTS_DIR, '.tmp');
fs.mkdirSync(VARIANTS_DIR, { recursive: true });
fs.mkdirSync(CROPS_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

const COMP_DIR = path.join(
  ROOT,
  `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
);
const FFMPEG = fs.existsSync(path.join(COMP_DIR, 'ffmpeg'))
  ? path.join(COMP_DIR, 'ffmpeg')
  : 'ffmpeg';
const FFMPEG_ENV = {
  ...process.env,
  DYLD_LIBRARY_PATH: COMP_DIR,
  LD_LIBRARY_PATH: COMP_DIR,
};

const VARIANT_IDS = ['A', 'M1', 'M2', 'M3', 'L1', 'L2', 'L3', 'C1'];
const SAMPLE_FRAME = 810; // t = 13.5s on Chén 23 (930f): full 4 lines + red pivot + red sign, before outro dissolve

function sha16(filePath) {
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(filePath))
    .digest('hex')
    .slice(0, 16);
}

function decodePngToRgb24(pngPath) {
  return execFileSync(
    FFMPEG,
    [
      '-v',
      'error',
      '-i',
      pngPath,
      '-f',
      'image2pipe',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { env: FFMPEG_ENV, maxBuffer: 32 * 1024 * 1024 }
  );
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function srgbToLinear(c255) {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relLum(r, g, b) {
  return (
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b)
  );
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relLum(rgb1[0], rgb1[1], rgb1[2]);
  const l2 = relLum(rgb2[0], rgb2[1], rgb2[2]);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  // sRGB -> XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE76(rgb1, rgb2) {
  const lab1 = rgbToLab(rgb1[0], rgb1[1], rgb1[2]);
  const lab2 = rgbToLab(rgb2[0], rgb2[1], rgb2[2]);
  return Math.sqrt(
    (lab1[0] - lab2[0]) ** 2 +
      (lab1[1] - lab2[1]) ** 2 +
      (lab1[2] - lab2[2]) ** 2
  );
}

function analyzeFrame(pngPath, h264PngPath) {
  const W = 1080;
  const buf = decodePngToRgb24(pngPath);
  const bufComp = decodePngToRgb24(h264PngPath);

  const inkRgb = hexToRgb(THEME_PALETTES.MINIMAL_LIGHT.inkPrimary);
  const redPropRgb = hexToRgb(THEME_PALETTES.MINIMAL_LIGHT.accentProp);

  // 1. Vùng chữ (x: 116..848, y: 980..1440): lọc các pixel giấy thuần (không phải nét mực/chữ đỏ)
  const quotePaperLums = [];
  for (let y = 980; y < 1440; y += 2) {
    for (let x = 116; x < 848; x += 2) {
      const idx = (y * W + x) * 3;
      const r = buf[idx],
        g = buf[idx + 1],
        b = buf[idx + 2];
      // Bỏ pixel mực chữ tối hoặc đỏ nhấn (R - B > 35)
      if (r < 175 || g < 165 || r - b > 35) continue;
      quotePaperLums.push({ lum: relLum(r, g, b), rgb: [r, g, b] });
    }
  }
  quotePaperLums.sort((a, b) => a.lum - b.lum);
  const p01 = quotePaperLums[Math.floor(quotePaperLums.length * 0.01)] || quotePaperLums[0];
  const p99 =
    quotePaperLums[Math.floor(quotePaperLums.length * 0.99)] ||
    quotePaperLums[quotePaperLums.length - 1];
  const minContrast = contrastRatio(inkRgb, p01.rgb);
  const maxContrast = contrastRatio(inkRgb, p99.rgb);

  // 2. Vùng quanh vật đỏ (biển báo đỏ Chén 23 ở khoảng x: 460..660, y: 480..680)
  let sr = 0,
    sg = 0,
    sb = 0,
    sc = 0;
  for (let y = 480; y < 680; y += 2) {
    for (let x = 460; x < 660; x += 2) {
      const idx = (y * W + x) * 3;
      const r = buf[idx],
        g = buf[idx + 1],
        b = buf[idx + 2];
      if (r < 185 || g < 175 || r - b > 35) continue;
      sr += r;
      sg += g;
      sb += b;
      sc += 1;
    }
  }
  const meanAroundRed = sc > 0 ? [sr / sc, sg / sc, sb / sc] : [240, 233, 223];
  const redDeltaE = deltaE76(redPropRgb, meanAroundRed);

  // 3. Đo sọc bậc (banding) dọc đường gradient sạch (x = 920, y = 180..1740)
  const origLevels = new Set();
  const compLevels = new Set();
  let sumAbsDiff = 0;
  let lineCount = 0;
  for (let y = 180; y < 1740; y++) {
    const idx = (y * W + 920) * 3;
    const yOrig = Math.round(
      0.2126 * buf[idx] + 0.7152 * buf[idx + 1] + 0.0722 * buf[idx + 2]
    );
    const yComp = Math.round(
      0.2126 * bufComp[idx] +
        0.7152 * bufComp[idx + 1] +
        0.0722 * bufComp[idx + 2]
    );
    origLevels.add(yOrig);
    compLevels.add(yComp);
    sumAbsDiff += Math.abs(yOrig - yComp);
    lineCount += 1;
  }

  return {
    minContrast: Number(minContrast.toFixed(2)),
    maxContrast: Number(maxContrast.toFixed(2)),
    darkestPaperRgb: p01.rgb,
    brightestPaperRgb: p99.rgb,
    redDeltaE76: Number(redDeltaE.toFixed(2)),
    aroundRedRgb: meanAroundRed.map((v) => Math.round(v)),
    gradLevelsOrig: origLevels.size,
    gradLevelsH264: compLevels.size,
    gradMeanLumaDiff: Number((sumAbsDiff / Math.max(1, lineCount)).toFixed(2)),
  };
}

function encodeAndExtractH264(pngPath, variantId) {
  const mp4Path = path.join(TMP_DIR, `${variantId}-2s-base.mp4`);
  const outPng = path.join(TMP_DIR, `${variantId}-h264-f60.png`);
  // Hồ sơ `base` nền sáng theo AGENTS.md: CRF 19, max 5M, buf 10M, medium, gop=60, aq-mode 3, aq-strength 1.08, bt709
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
      '-t',
      '2',
      '-i',
      pngPath,
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level',
      '4.2',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '19',
      '-maxrate',
      '5M',
      '-bufsize',
      '10M',
      '-preset',
      'medium',
      '-g',
      '60',
      '-aq-mode',
      '3',
      '-aq-strength',
      '1.08',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      mp4Path,
    ],
    { env: FFMPEG_ENV }
  );
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-ss',
      '1.0',
      '-i',
      mp4Path,
      '-frames:v',
      '1',
      outPng,
    ],
    { env: FFMPEG_ENV }
  );
  return { mp4Path, h264PngPath: outPng };
}

function make3xCrop(srcPng, h264Png, outPng, cropX, cropY, cropW, cropH, title) {
  // Cắt vùng (cropW x cropH) và phóng 3x bằng nearest-neighbor/lanczos cạnh nhau: Trái = Gốc, Phải = Sau nén H.264 base
  const leftTmp = path.join(TMP_DIR, `crop_l_${path.basename(outPng)}`);
  const rightTmp = path.join(TMP_DIR, `crop_r_${path.basename(outPng)}`);
  const zW = cropW * 3;
  const zH = cropH * 3;
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-i',
      srcPng,
      '-vf',
      `crop=${cropW}:${cropH}:${cropX}:${cropY},scale=${zW}:${zH}:flags=neighbor`,
      leftTmp,
    ],
    { env: FFMPEG_ENV }
  );
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-v',
      'error',
      '-i',
      h264Png,
      '-vf',
      `crop=${cropW}:${cropH}:${cropX}:${cropY},scale=${zW}:${zH}:flags=neighbor`,
      rightTmp,
    ],
    { env: FFMPEG_ENV }
  );
  const b64L = fs.readFileSync(leftTmp).toString('base64');
  const b64R = fs.readFileSync(rightTmp).toString('base64');
  const pad = 16;
  const headerH = 44;
  const totalW = zW * 2 + pad * 3;
  const totalH = zH + headerH + pad * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}">
    <rect width="100%" height="100%" fill="#EFE9DF"/>
    <text x="${pad}" y="30" font-family="sans-serif" font-size="18" font-weight="700" fill="#1E1B18">${title} — Trái: Gốc PNG (3×) | Phải: Sau nén H.264 base CRF 19 (3×)</text>
    <image href="data:image/png;base64,${b64L}" x="${pad}" y="${headerH + pad}" width="${zW}" height="${zH}"/>
    <image href="data:image/png;base64,${b64R}" x="${pad * 2 + zW}" y="${headerH + pad}" width="${zW}" height="${zH}"/>
    <rect x="${pad}" y="${headerH + pad}" width="${zW}" height="${zH}" fill="none" stroke="#C8BFA8" stroke-width="2"/>
    <rect x="${pad * 2 + zW}" y="${headerH + pad}" width="${zW}" height="${zH}" fill="none" stroke="#C8BFA8" stroke-width="2"/>
  </svg>`;
  const pngData = new Resvg(svg).render().asPng();
  fs.writeFileSync(outPng, pngData);
}

function buildComparisonSheet(metricsById) {
  const cols = 4;
  const rows = 2;
  const tileW = 420;
  const tileH = 747; // 9:16
  const labelH = 66;
  const pad = 24;
  const topHeader = 72;
  const totalW = cols * tileW + (cols + 1) * pad;
  const totalH = topHeader + rows * (tileH + labelH) + (rows + 1) * pad;

  const tilesSvg = VARIANT_IDS.map((id, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (tileW + pad);
    const y = topHeader + pad + row * (tileH + labelH + pad);
    const imgPath = path.join(VARIANTS_DIR, `${id}.png`);
    const b64 = fs.readFileSync(imgPath).toString('base64');
    const cfg = TQ10_VARIANTS[id];
    const m = metricsById[id];
    const esc = (s) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `
      <g>
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH + labelH}" rx="10" fill="#FFFFFF" stroke="#D8CEBE" stroke-width="2"/>
        <image href="data:image/png;base64,${b64}" x="${x}" y="${y}" width="${tileW}" height="${tileH}" preserveAspectRatio="xMidYMid slice"/>
        <text x="${x + 12}" y="${y + tileH + 24}" font-family="sans-serif" font-size="16" font-weight="700" fill="#1E1B18">${esc(cfg.label)}</text>
        <text x="${x + 12}" y="${y + tileH + 46}" font-family="monospace" font-size="12.5" fill="#5A5248">CR: ${m.minContrast}–${m.maxContrast}:1 | ΔE đỏ: ${m.redDeltaE76} | Bậc: ${m.gradLevelsOrig}→${m.gradLevelsH264}</text>
      </g>
    `;
  }).join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}">
    <rect width="100%" height="100%" fill="#EAE3D7"/>
    <text x="${pad}" y="38" font-family="sans-serif" font-size="24" font-weight="700" fill="#1E1B18">TQ10 — Phòng Thử Chất Liệu &amp; Ánh Sáng Nền Giấy (Chén 23 · khung f=${SAMPLE_FRAME}/930 · 1080×1920)</text>
    <text x="${pad}" y="60" font-family="sans-serif" font-size="14" fill="#5A5248">Hàng trên: A (mặc định) · M1 (hạt nhám) · M2 (sợi thủ công) · M3 (M1 + sáng chéo mạnh)  |  Hàng dưới: L1 (WINDOW_SLATS) · L2 (FOLIAGE_DAPPLE) · L3 (bóng lá thật SVG) · C1 (M1 + L3)</text>
    ${tilesSvg}
  </svg>`;
  const outPath = path.join(OUT_ROOT, 'TQ10-tam-so-sanh.png');
  fs.writeFileSync(outPath, new Resvg(svg).render().asPng());
  return outPath;
}

async function main() {
  const raw23 = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/cups/quote-023.json'), 'utf8')
  );
  const cup23Props = raw23.props || raw23;

  console.log('Bundling scripts/tq10-paper-lab.tsx ...');
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, 'scripts/tq10-paper-lab.tsx'),
    publicDir: path.join(ROOT, 'public'),
    webpackOverride: (c) => c,
  });

  const metricsById = {};

  for (const id of VARIANT_IDS) {
    const inputProps = { variantId: id, cupProps: cup23Props };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10PaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const outPng = path.join(VARIANTS_DIR, `${id}.png`);
    await renderStill({
      composition: comp,
      serveUrl,
      output: outPng,
      frame: SAMPLE_FRAME,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });

    const { h264PngPath } = encodeAndExtractH264(outPng, id);
    const metrics = analyzeFrame(outPng, h264PngPath);
    metricsById[id] = metrics;

    // Lưu JSON thông số cạnh ảnh
    const outJson = path.join(VARIANTS_DIR, `${id}.json`);
    fs.writeFileSync(
      outJson,
      JSON.stringify(
        {
          variant: TQ10_VARIANTS[id],
          cupId: cup23Props.id,
          frame: SAMPLE_FRAME,
          resolution: '1080x1920',
          sha256_16: sha16(outPng),
          metrics,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );

    // Ảnh cắt phóng 3x: vùng chữ (x: 110..470, y: 1120..1360) và vùng gradient/bóng lá (x: 640..1000, y: 1200..1440)
    make3xCrop(
      outPng,
      h264PngPath,
      path.join(CROPS_DIR, `${id}-chu-3x.png`),
      110,
      1120,
      360,
      240,
      `${id} · Vùng chữ`
    );
    make3xCrop(
      outPng,
      h264PngPath,
      path.join(CROPS_DIR, `${id}-gradient-3x.png`),
      640,
      1200,
      360,
      240,
      `${id} · Vùng sáng-tối / gradient`
    );

    console.log(
      `[${id}] CR=${metrics.minContrast}–${metrics.maxContrast}:1 | dE76=${metrics.redDeltaE76} | grad=${metrics.gradLevelsOrig}->${metrics.gradLevelsH264}`
    );
  }

  // Kiểm tra khép vòng lặp L3 (f=0 vs f=lastFrame=929, so với A f=0 vs f=929)
  const loopCheck = {};
  for (const id of ['A', 'L3']) {
    const inputProps = { variantId: id, cupProps: cup23Props };
    const comp = await selectComposition({
      serveUrl,
      id: 'TQ10PaperLab',
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const f0 = path.join(TMP_DIR, `${id}_loop_f0.png`);
    const fEnd = path.join(TMP_DIR, `${id}_loop_f${comp.durationInFrames - 1}.png`);
    await renderStill({
      composition: comp,
      serveUrl,
      output: f0,
      frame: 0,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    await renderStill({
      composition: comp,
      serveUrl,
      output: fEnd,
      frame: comp.durationInFrames - 1,
      inputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const b0 = decodePngToRgb24(f0);
    const bE = decodePngToRgb24(fEnd);
    let diffPx = 0;
    for (let i = 0; i < b0.length; i += 3) {
      if (b0[i] !== bE[i] || b0[i + 1] !== bE[i + 1] || b0[i + 2] !== bE[i + 2]) {
        diffPx++;
      }
    }
    loopCheck[id] = {
      f0Sha: sha16(f0),
      fEndSha: sha16(fEnd),
      shaMatch: sha16(f0) === sha16(fEnd),
      diffPx,
      totalPx: 1080 * 1920,
    };
  }
  console.log('=== LOOP CHECK (f=0 vs f=929) ===');
  console.log(JSON.stringify(loopCheck, null, 2));

  const sheetPath = buildComparisonSheet(metricsById);
  console.log('Comparison sheet:', sheetPath);

  // Dọn .tmp
  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  // Lưu tóm tắt số đo
  fs.writeFileSync(
    path.join(VARIANTS_DIR, 'summary.json'),
    JSON.stringify({ sampleFrame: SAMPLE_FRAME, metricsById, loopCheck }, null, 2) + '\n',
    'utf8'
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
