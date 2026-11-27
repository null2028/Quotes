#!/usr/bin/env node
/**
 * TQ16 — Kiểm chứng Mực thấm thớ giấy (TN_MUC) + Thử kiểu chữ (TN_CHU_FONT):
 *   1) Bit-exact mặc định TẮT (baseline-before vs after-default, diffPx === 0)
 *   2) Mực off / nhe / vua trên Chén 32 với g5 & h1 + cắt phóng 3× vùng chữ
 *   3) 5 kiểu chữ (cu / may / dan / sach / bao) trên Chén 32 & Chén 04 (dòng dài nhất 57 ký tự) + kiểm tràn X=[116..848]
 *   4) Đo rung L1 suốt 3 giây (180f @ 60fps, concurrency=4) cho `nhe` và `may` (σ ≤ 0.02px)
 *   5) Xuất MP4 thật Chén 32 (ts:g5, muc=vua, font=may) + nén kiểu TikTok ~2.5 Mbps + trích khung giữa pivot
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderFrames, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { resolvePaperBgConfig } from '../server/renderQueueService';
import { computeTimelineSync } from '../src/engine/timelineSync';
import { QUOTE_FONT_VALUES, QUOTE_FONT_META } from '../src/theme/paperLibrary';

const ROOT = process.cwd();
const W = 1080;
const H = 1920;
const N = W * H;
const ENTRY = path.resolve(ROOT, 'src/index.ts');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ16-muc-chu');
const BASELINE_PNG = path.join(OUT_DIR, 'baseline-before-c32-f600.png');
const AFTER_DEFAULT_PNG = path.join(OUT_DIR, 'after-default-c32-f600.png');

const FFMPEG_DIR = path.join(ROOT, 'node_modules/@remotion/compositor-darwin-arm64');
const FFMPEG = path.join(FFMPEG_DIR, 'ffmpeg');
const FF_ENV = {
  ...process.env,
  DYLD_LIBRARY_PATH: process.env.DYLD_LIBRARY_PATH
    ? `${FFMPEG_DIR}:${process.env.DYLD_LIBRARY_PATH}`
    : FFMPEG_DIR,
};

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function decodePngRgb24(pngPath) {
  const raw = execFileSync(
    FFMPEG,
    ['-v', 'error', '-i', pngPath, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: N * 3 + 2 * 1024 * 1024, env: FF_ENV }
  );
  if (raw.length !== N * 3) {
    throw new Error(`Unexpected RGB24 size for ${pngPath}: ${raw.length}`);
  }
  return raw;
}

function diffRgbFrames(bufA, bufB) {
  let diffPx = 0;
  let maxDiff = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    const m = Math.max(
      Math.abs(bufA[o] - bufB[o]),
      Math.abs(bufA[o + 1] - bufB[o + 1]),
      Math.abs(bufA[o + 2] - bufB[o + 2])
    );
    if (m > 0) diffPx++;
    if (m > maxDiff) maxDiff = m;
  }
  return { diffPx, maxDiff };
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

function createCanvas(w, h, bg = [244, 240, 233]) {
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

function cropMagnifyNearestBlit(srcRgb, srcW, cropX, cropY, cropW, cropH, zoom, dstCanvas, dstX, dstY) {
  for (let y = 0; y < cropH * zoom; y++) {
    const sy = cropY + Math.floor(y / zoom);
    for (let x = 0; x < cropW * zoom; x++) {
      const sx = cropX + Math.floor(x / zoom);
      const si = (sy * srcW + sx) * 3;
      const di = ((dstY + y) * dstCanvas.w + (dstX + x)) * 3;
      dstCanvas.buf[di] = srcRgb[si];
      dstCanvas.buf[di + 1] = srcRgb[si + 1];
      dstCanvas.buf[di + 2] = srcRgb[si + 2];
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

function buildInputProps(cupProps, paperCfg) {
  return {
    ...cupProps,
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off' ? { paperLight: paperCfg.paperLight } : {}),
          ...(paperCfg.paperTone !== 'xam' ? { paperTone: paperCfg.paperTone } : {}),
          ...(paperCfg.paperInk !== 'off' ? { paperInk: paperCfg.paperInk } : {}),
        }
      : {}),
    ...(paperCfg.quoteFont !== 'cu' ? { quoteFont: paperCfg.quoteFont } : {}),
  };
}

async function renderCupFrame(serveUrl, inputProps, frame, outPng) {
  const comp = await selectComposition({
    serveUrl,
    id: 'MinimalQuoteVideo',
    inputProps,
    chromiumOptions: { gl: 'swangle' },
  });
  await renderStill({
    composition: comp,
    serveUrl,
    output: outPng,
    frame,
    inputProps,
    chromiumOptions: { gl: 'swangle' },
  });
  return comp;
}

function measureInkStats(rgb) {
  // Measure dark ink pixels in Chén 32 quote text region x=[130..650], y=[1020..1400]
  const vals = [];
  for (let y = 1020; y <= 1400; y++) {
    for (let x = 130; x <= 650; x++) {
      const o = (y * W + x) * 3;
      const lum = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      if (lum < 120) vals.push(lum);
    }
  }
  const n = Math.max(1, vals.length);
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  return {
    darkInkPx: vals.length,
    meanLuma: Number(mean.toFixed(2)),
    stdLuma: Number(Math.sqrt(variance).toFixed(2)),
  };
}

function stitchInkProofSheet(sheetId, title, tiles, outPath) {
  // 3 cols: Top = 1/3 full frame (360x640), Bottom = 3x zoom crop (140..280 -> 420? Use 120x120 @ 3x = 360x360!)
  // Crop region: x=145..265 (120px wide around start of Chén 32 quote lines + red rail!), y=1040..1160 (120px high) => 360x360 @ 3x
  const cropX = 145;
  const cropY = 1055;
  const cropW = 120;
  const cropH = 120;
  const zoom = 3;
  const cellW = 360;
  const fullH = 640;
  const zoomH = cropH * zoom; // 360
  const padX = 24;
  const padY = 24;
  const gapX = 20;
  const headerH = 54;
  const topH = 36;
  const midLabelH = 26;
  const w = padX * 2 + 3 * cellW + 2 * gapX;
  const h = headerH + padY + topH + fullH + midLabelH + zoomH + padY;
  const canvas = createCanvas(w, h, [244, 240, 233]);

  const svgs = tiles
    .map((tile, idx) => {
      const x = padX + idx * (cellW + gapX);
      const imgY = headerH + padY + topH;
      const midY = imgY + fullH;
      const zY = midY + midLabelH;
      downscaleBoxBlit(tile.rgb, W, H, canvas, x, imgY, cellW, fullH);
      cropMagnifyNearestBlit(tile.rgb, W, cropX, cropY, cropW, cropH, zoom, canvas, x, zY);
      return `
        <rect x="${x}" y="${headerH + padY}" width="${cellW}" height="${topH}" rx="6" fill="#FFFFFF" stroke="#CFC6B8"/>
        <text x="${x + 12}" y="${headerH + padY + 23}" font-size="14" font-weight="700" fill="#2E2A26">${escapeXml(tile.title)}</text>
        <text x="${x + cellW - 10}" y="${headerH + padY + 22}" text-anchor="end" font-size="11.5" fill="#5D564E">mực μ=${tile.stats.meanLuma} · σ=${tile.stats.stdLuma}</text>
        <rect x="${x}" y="${imgY}" width="${cellW}" height="${fullH}" fill="none" stroke="#CFC6B8"/>
        <rect x="${x}" y="${midY}" width="${cellW}" height="${midLabelH}" fill="#EFE9DF" stroke="#CFC6B8"/>
        <text x="${x + 10}" y="${midY + 17}" font-size="11.5" font-weight="700" fill="#4A433C">Phóng 3× vùng chữ (${cropX}..${cropX + cropW}, ${cropY}..${cropY + cropH})</text>
        <rect x="${x}" y="${zY}" width="${cellW}" height="${zoomH}" fill="none" stroke="#CFC6B8"/>
      `;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Helvetica Neue, Arial, sans-serif">
    <text x="${padX}" y="34" font-size="20" font-weight="700" fill="#2E2A26">${escapeXml(title)}</text>
    <text x="${w - padX}" y="34" text-anchor="end" font-size="13" fill="#5D564E">Thớ thật từ thu-vien/muc/${sheetId}.png · tĩnh &amp; lật cùng paperFlipX</text>
    <line x1="${padX}" y1="48" x2="${w - padX}" y2="48" stroke="#C8BFB2"/>
    ${svgs}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, w, h, outPath);
}

function measureQuoteBoxGeometryFromPixels(rgb, baselineCleanMargin = false) {
  // Quote zone vertical span: y=860..1620. Background p5 lum ~ 230..240; quote text & red accent lum < 175.
  // Check strict overflow x = 849..1079 AND measure leftmost/rightmost dark pixels in x=130..848 and row bands.
  let overflowDarkPx = 0;
  let maxTextX = 0;
  let minTextX = W;
  const rowHasInk = new Uint8Array(H);

  for (let y = 860; y <= 1620; y++) {
    let hasDarkInRow = false;
    for (let x = 132; x < W; x++) {
      const o = (y * W + x) * 3;
      const lum = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      // Paper p5 darkest natural pixel around quote margin is > 195; text / red brand / seal dot is <= 180
      if (lum <= 178) {
        if (x > 848) {
          overflowDarkPx++;
        } else {
          if (x > maxTextX) maxTextX = x;
          if (x < minTextX) minTextX = x;
          hasDarkInRow = true;
        }
      }
    }
    if (hasDarkInRow) rowHasInk[y] = 1;
  }

  // Group contiguous y-bands with ink to detect quote lines + seal
  const bands = [];
  let inBand = false;
  let start = 0;
  for (let y = 860; y <= 1620; y++) {
    if (rowHasInk[y] && !inBand) {
      inBand = true;
      start = y;
    } else if (!rowHasInk[y] && inBand) {
      inBand = false;
      if (y - start >= 6) bands.push({ y0: start, y1: y - 1, h: y - start });
    }
  }
  // Note: left red accent rail is contiguous vertically through all quote lines (Lum ~ 124), so exclude x < 142 when counting separate text lines!
  const textLineBands = [];
  inBand = false;
  start = 0;
  for (let y = 860; y <= 1620; y++) {
    let rowText = false;
    for (let x = 148; x <= 848; x++) {
      const o = (y * W + x) * 3;
      const lum = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      if (lum <= 178) {
        rowText = true;
        break;
      }
    }
    if (rowText && !inBand) {
      inBand = true;
      start = y;
    } else if (!rowText && inBand) {
      inBand = false;
      if (y - start >= 12) textLineBands.push({ y0: start, y1: y - 1, h: y - start });
    }
  }

  return {
    overflowPast848Px: overflowDarkPx,
    minTextX: minTextX === W ? 0 : minTextX,
    maxTextX,
    // Last band is TRÀ NGUỘI seal; quote lines = total - 1
    visualQuoteLines: Math.max(0, textLineBands.length - 1),
    bandCount: bands.length,
    baselineCleanMargin,
  };
}

function stitchFiveFontsSheet(rows, outPath) {
  const cellW = 270;
  const cellH = 480;
  const padX = 24;
  const padY = 24;
  const gapX = 16;
  const gapY = 24;
  const headerH = 54;
  const rowBannerH = 30;
  const topLabelH = 32;
  const botLabelH = 40;
  const rowTotalH = rowBannerH + topLabelH + cellH + botLabelH;

  const w = padX * 2 + 5 * cellW + 4 * gapX;
  const h = headerH + padY + rows.length * rowTotalH + (rows.length - 1) * gapY + padY;
  const canvas = createCanvas(w, h, [244, 240, 233]);

  const svgs = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const ry = headerH + padY + r * (rowTotalH + gapY);
    svgs.push(`
      <text x="${padX}" y="${ry + 20}" font-size="16" font-weight="700" fill="#2E2A26">${escapeXml(row.title)}</text>
      <line x1="${padX}" y1="${ry + 26}" x2="${w - padX}" y2="${ry + 26}" stroke="#D8D0C2"/>
    `);
    for (let c = 0; c < row.cols.length; c++) {
      const col = row.cols[c];
      const cx = padX + c * (cellW + gapX);
      const topY = ry + rowBannerH;
      const imgY = topY + topLabelH;
      const botY = imgY + cellH;
      downscaleBoxBlit(col.rgb, W, H, canvas, cx, imgY, cellW, cellH);
      svgs.push(`
        <rect x="${cx}" y="${topY}" width="${cellW}" height="${topLabelH + cellH + botLabelH}" rx="8" fill="none" stroke="#CFC6B8"/>
        <rect x="${cx}" y="${topY}" width="${cellW}" height="${topLabelH}" rx="8" fill="#FFFFFF"/>
        <rect x="${cx}" y="${topY + topLabelH - 8}" width="${cellW}" height="8" fill="#FFFFFF"/>
        <text x="${cx + 10}" y="${topY + 21}" font-size="12.5" font-weight="700" fill="#2E2A26">${escapeXml(col.fontId)} · ${escapeXml(col.family)}</text>
        <rect x="${cx}" y="${botY}" width="${cellW}" height="${botLabelH}" rx="8" fill="#FFFFFF"/>
        <rect x="${cx}" y="${botY}" width="${cellW}" height="8" fill="#FFFFFF"/>
        <text x="${cx + 10}" y="${botY + 16}" font-size="11" font-weight="600" fill="#2E2A26">${escapeXml(col.lineInfo)}</text>
        <text x="${cx + 10}" y="${botY + 32}" font-size="11" fill="${col.geo.overflowPast848Px === 0 ? '#17663A' : '#B3261E'}">maxX=${col.geo.maxTextX}/848 · tràn=${col.geo.overflowPast848Px}px</text>
      `);
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Helvetica Neue, Arial, sans-serif">
    <text x="${padX}" y="35" font-size="21" font-weight="700" fill="#2E2A26">TQ16 — 5 kiểu chữ (cu / may / dan / sach / bao) trên Chén 32 &amp; Chén 04</text>
    <text x="${w - padX}" y="35" text-anchor="end" font-size="13" fill="#5D564E">Khối X=[116..848], sàn 38px, thụt dòng nối 1em (POEM)</text>
    <line x1="${padX}" y1="48" x2="${w - padX}" y2="48" stroke="#C8BFB2"/>
    ${svgs.join('\n')}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, w, h, outPath);
}

function measureL1CentroidY(rgb) {
  // Line 1 of Chén 32 settles cleanly by f=420..599 inside x=[148..600], y=[1055..1125]
  // Estimate background luma along clean paper strip y=1040..1048
  let bgSum = 0;
  let bgCnt = 0;
  for (let y = 1040; y <= 1046; y++) {
    for (let x = 148; x <= 600; x++) {
      const o = (y * W + x) * 3;
      bgSum += 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      bgCnt++;
    }
  }
  const bgMean = bgSum / bgCnt;
  let wSum = 0;
  let ywSum = 0;
  for (let y = 1055; y <= 1125; y++) {
    for (let x = 148; x <= 600; x++) {
      const o = (y * W + x) * 3;
      const lum = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      const delta = Math.max(0, bgMean - lum - 15);
      if (delta > 0) {
        wSum += delta;
        ywSum += y * delta;
      }
    }
  }
  return wSum > 0 ? ywSum / wSum : 0;
}

async function runJitter3sTest(serveUrl, cup32Props, label, paperCfg, tmpDir) {
  const inputProps = buildInputProps(cup32Props, paperCfg);
  const comp = await selectComposition({
    serveUrl,
    id: 'MinimalQuoteVideo',
    inputProps,
    chromiumOptions: { gl: 'swangle' },
  });
  const framesDir = path.join(tmpDir, `jitter-${label}`);
  fs.mkdirSync(framesDir, { recursive: true });
  // 180 frames = 3.0s @ 60fps during settled hold window (f=420..599)
  await renderFrames({
    composition: comp,
    serveUrl,
    outputDir: framesDir,
    frameRange: [420, 599],
    concurrency: 4,
    imageFormat: 'png',
    inputProps,
    chromiumOptions: { gl: 'swangle' },
    onFrameUpdate: () => {},
  });

  const centroids = [];
  for (let f = 420; f <= 599; f++) {
    const rgb = decodePngRgb24(path.join(framesDir, `element-${f}.png`));
    centroids.push(measureL1CentroidY(rgb));
  }
  const mean = centroids.reduce((a, b) => a + b, 0) / centroids.length;
  const variance = centroids.reduce((a, b) => a + (b - mean) ** 2, 0) / centroids.length;
  const sigma = Math.sqrt(variance);
  const span = Math.max(...centroids) - Math.min(...centroids);
  fs.rmSync(framesDir, { recursive: true, force: true });
  return {
    label,
    frames: centroids.length,
    meanY: Number(mean.toFixed(4)),
    sigmaPx: Number(sigma.toFixed(4)),
    spanPx: Number(span.toFixed(4)),
    passed: sigma <= 0.02,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log('Đang bundle src/index.ts (MinimalQuoteVideo)...');
  const serveUrl = await bundle({ entryPoint: ENTRY });

  const cup32 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups/quote-032.json'), 'utf8')).props;
  const cup04 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups/quote-004.json'), 'utf8')).props;

  // 1) Bit-exact check
  if (!fs.existsSync(BASELINE_PNG)) {
    throw new Error(`Thiếu baseline trước sửa: ${BASELINE_PNG}`);
  }
  const defCfg = resolvePaperBgConfig(cup32.themeId, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
  await renderCupFrame(serveUrl, buildInputProps(cup32, defCfg), 600, AFTER_DEFAULT_PNG);
  const baseSha = sha256File(BASELINE_PNG);
  const afterSha = sha256File(AFTER_DEFAULT_PNG);
  const defDiff = diffRgbFrames(decodePngRgb24(BASELINE_PNG), decodePngRgb24(AFTER_DEFAULT_PNG));
  console.log(`[1. Bit-exact] before=${baseSha.slice(0, 12)} after=${afterSha.slice(0, 12)} diffPx=${defDiff.diffPx}`);
  if (defDiff.diffPx !== 0) {
    throw new Error(`MẶC ĐỊNH TẮT BỊ LỆCH PIXEL: ${defDiff.diffPx}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tq16-verify-'));
  try {
    // 2) Ink absorption proof on g5 and h1 (off / nhe / vua)
    const inkProofSummary = {};
    for (const sheetId of ['g5', 'h1']) {
      const tiles = [];
      for (const inkMode of ['off', 'nhe', 'vua']) {
        const cfg = resolvePaperBgConfig(
          cup32.themeId,
          'giay',
          undefined,
          `ts:${sheetId}`,
          undefined,
          undefined,
          inkMode,
          'cu'
        );
        const pngOut = path.join(tmpDir, `muc-${sheetId}-${inkMode}.png`);
        await renderCupFrame(serveUrl, buildInputProps(cup32, cfg), 600, pngOut);
        const rgb = decodePngRgb24(pngOut);
        const stats = measureInkStats(rgb);
        tiles.push({ inkMode, title: `${sheetId} · mực=${inkMode}`, rgb, stats });
        console.log(`  [2. Mực ${sheetId}/${inkMode}] darkPx=${stats.darkInkPx} meanY=${stats.meanLuma} stdY=${stats.stdLuma}`);
      }
      inkProofSummary[sheetId] = tiles.map((t) => ({ inkMode: t.inkMode, ...t.stats }));
      stitchInkProofSheet(
        sheetId,
        `TQ16 — Mực thấm thớ giấy trên tấm ${sheetId} (Chén 32, off / nhẹ / vừa)`,
        tiles,
        path.join(OUT_DIR, `muc-${sheetId}-che32.png`)
      );
    }

    // 3) 5 fonts on Chén 32 & Chén 04 (longest line = 57 chars)
    const fontReport = { quote032: [], quote004: [] };
    const sheetRows = [];
    for (const [cupTag, cupProps, frame] of [
      ['quote032', cup32, 600],
      ['quote004', cup04, 720],
    ]) {
      const cols = [];
      for (const fontId of QUOTE_FONT_VALUES) {
        const cfg = resolvePaperBgConfig(cupProps.themeId, undefined, undefined, undefined, undefined, undefined, 'off', fontId);
        const pngOut = path.join(tmpDir, `${cupTag}-${fontId}.png`);
        await renderCupFrame(serveUrl, buildInputProps(cupProps, cfg), frame, pngOut);
        const rgb = decodePngRgb24(pngOut);
        const geo = measureQuoteBoxGeometryFromPixels(rgb);
        if (geo.overflowPast848Px > 0) {
          throw new Error(`${cupTag} font=${fontId} bị tràn khỏi X=848: ${geo.overflowPast848Px}px`);
        }
        const rawSegCount = cupProps.segments.filter((s) => s.trim().length > 0).length;
        const wrappedExtra = Math.max(0, geo.visualQuoteLines - rawSegCount);
        const lineInfo = `${geo.visualQuoteLines} dòng (${wrappedExtra > 0 ? `+${wrappedExtra} ngắt` : 'không ngắt'})`;
        fontReport[cupTag].push({
          fontId,
          family: QUOTE_FONT_META[fontId].family,
          rawSegs: rawSegCount,
          visualLines: geo.visualQuoteLines,
          wrappedExtraLines: wrappedExtra,
          minTextX: geo.minTextX,
          maxTextX: geo.maxTextX,
          overflowPast848Px: geo.overflowPast848Px,
        });
        cols.push({
          fontId,
          family: QUOTE_FONT_META[fontId].family,
          rgb,
          geo,
          lineInfo,
        });
        console.log(
          `  [3. Font ${cupTag}/${fontId}] visualLines=${geo.visualQuoteLines} (+${wrappedExtra}) maxX=${geo.maxTextX}/848 overflow=${geo.overflowPast848Px}`
        );
      }
      sheetRows.push({
        title:
          cupTag === 'quote032'
            ? 'Chén 32 (POEM, f=600) — 5 kiểu chữ'
            : 'Chén 04 (PROSE, dòng dài nhất 57 ký tự, f=720) — 5 kiểu chữ',
        cols,
      });
    }
    stitchFiveFontsSheet(sheetRows, path.join(OUT_DIR, '5-kieu-chu-che32-va-che04.png'));

    // 4) 3-second jitter test (180 frames @ concurrency=4) for `nhe` and `may`
    const cfgNhe = resolvePaperBgConfig(cup32.themeId, 'giay', undefined, 'ts:g5', undefined, undefined, 'nhe', 'cu');
    const jitterNhe = await runJitter3sTest(serveUrl, cup32, 'muc-nhe', cfgNhe, tmpDir);
    console.log(`  [4a. Rung 3s muc=nhe] sigma=${jitterNhe.sigmaPx}px span=${jitterNhe.spanPx}px pass=${jitterNhe.passed}`);

    const cfgMay = resolvePaperBgConfig(cup32.themeId, 'giay', undefined, 'ts:g5', undefined, undefined, 'off', 'may');
    const jitterMay = await runJitter3sTest(serveUrl, cup32, 'font-may', cfgMay, tmpDir);
    console.log(`  [4b. Rung 3s font=may] sigma=${jitterMay.sigmaPx}px span=${jitterMay.spanPx}px pass=${jitterMay.passed}`);

    if (!jitterNhe.passed || !jitterMay.passed) {
      throw new Error(`Vượt ngưỡng rung TF4c (0.02px): ${JSON.stringify({ jitterNhe, jitterMay })}`);
    }

    // 5) Full MP4 render (Chén 32, ts:g5, muc=vua, font=may) + TikTok ~2.5 Mbps transcode + mid-pivot frame
    const cfgMp4 = resolvePaperBgConfig(cup32.themeId, 'giay', undefined, 'ts:g5', undefined, undefined, 'vua', 'may');
    const mp4InputProps = buildInputProps(cup32, cfgMp4);
    const mp4Comp = await selectComposition({
      serveUrl,
      id: 'MinimalQuoteVideo',
      inputProps: mp4InputProps,
      chromiumOptions: { gl: 'swangle' },
    });
    const baseMp4 = path.join(OUT_DIR, 'che32-ts-g5-mvua-fmay-base.mp4');
    console.log('Đang render full MP4 Chén 32 (ts:g5, muc=vua, font=may, base CRF 19)...');
    await renderMedia({
      composition: mp4Comp,
      serveUrl,
      codec: 'h264',
      outputLocation: baseMp4,
      inputProps: mp4InputProps,
      imageFormat: 'png',
      pixelFormat: 'yuv420p',
      crf: 19,
      encodingMaxRate: '5M',
      encodingBufferSize: '10M',
      x264Preset: 'medium',
      gopSize: mp4Comp.fps,
      colorSpace: 'bt709',
      chromiumOptions: { gl: 'swangle' },
    });

    const tiktokMp4 = path.join(OUT_DIR, 'che32-ts-g5-mvua-fmay-tiktok2500k.mp4');
    execFileSync(
      FFMPEG,
      [
        '-y',
        '-v',
        'error',
        '-i',
        baseMp4,
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-level:v',
        '4.2',
        '-pix_fmt',
        'yuv420p',
        '-b:v',
        '2500k',
        '-maxrate',
        '2800k',
        '-bufsize',
        '5000k',
        '-preset',
        'medium',
        '-g',
        '60',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-movflags',
        '+faststart',
        '-an',
        tiktokMp4,
      ],
      { env: FF_ENV }
    );

    const sync32 = computeTimelineSync(cup32, mp4Comp.fps);
    const midPivotFrame = sync32.pivotFrame + 30;
    const midPivotSec = (midPivotFrame / mp4Comp.fps).toFixed(3);
    const midPivotPng = path.join(OUT_DIR, 'che32-tiktok2500k-pivot.png');
    execFileSync(
      FFMPEG,
      ['-y', '-v', 'error', '-ss', midPivotSec, '-i', tiktokMp4, '-frames:v', '1', midPivotPng],
      { env: FF_ENV }
    );

    const durSec = mp4Comp.durationInFrames / mp4Comp.fps;
    const baseBytes = fs.statSync(baseMp4).size;
    const tiktokBytes = fs.statSync(tiktokMp4).size;
    const mp4Info = {
      durationSec: durSec,
      durationInFrames: mp4Comp.durationInFrames,
      pivotFrame: sync32.pivotFrame,
      extractedFrame: midPivotFrame,
      extractedSec: Number(midPivotSec),
      baseMp4SizeBytes: baseBytes,
      baseBitrateKbps: Number(((baseBytes * 8) / durSec / 1000).toFixed(1)),
      tiktokMp4SizeBytes: tiktokBytes,
      tiktokBitrateKbps: Number(((tiktokBytes * 8) / durSec / 1000).toFixed(1)),
    };
    console.log(
      `[5. MP4] base=${mp4Info.baseBitrateKbps}kbps (${(baseBytes / 1024 / 1024).toFixed(2)}MB) | tiktok=${mp4Info.tiktokBitrateKbps}kbps (${(tiktokBytes / 1024 / 1024).toFixed(2)}MB) | pivot f=${midPivotFrame}`
    );

    fs.writeFileSync(
      path.join(OUT_DIR, 'verify-summary.json'),
      JSON.stringify(
        {
          bitExact: {
            beforePng: path.relative(ROOT, BASELINE_PNG),
            afterPng: path.relative(ROOT, AFTER_DEFAULT_PNG),
            beforeSha256: baseSha,
            afterSha256: afterSha,
            diffPx: defDiff.diffPx,
          },
          inkAbsorption: inkProofSummary,
          fontLayoutCheck: fontReport,
          jitter3s: { mucNhe: jitterNhe, fontMay: jitterMay },
          mp4Export: mp4Info,
        },
        null,
        2
      ),
      'utf8'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
