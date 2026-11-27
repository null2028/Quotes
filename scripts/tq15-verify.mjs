#!/usr/bin/env node
/**
 * TQ15 — Kiểm chứng engine thật (MinimalQuoteVideo):
 *   1) `--baseline-only`: chụp khung Chén 32 (f=600) mặc định TRƯỚC khi sửa src/ để đối chiếu bit-exact.
 *   2) Mặc định (full): kiểm tra bit-exact sau sửa, render 7 tấm trên Chén 32,
 *      render 12 Chén thật liên tiếp xoay vòng (quote-021..quote-032) + chứng minh cùng Chén 2 lần = 0 px diff.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { Resvg } from '@resvg/resvg-js';
import { resolvePaperBgConfig } from '../server/renderQueueService';
import { computeTimelineSync } from '../src/engine/timelineSync';
import {
  PAPER_LIBRARY_IDS,
  PAPER_LIBRARY_META,
  resolveTsLibrarySheet,
} from '../src/theme/paperLibrary';

const ROOT = process.cwd();
const W = 1080;
const H = 1920;
const N = W * H;
const ENTRY = path.resolve(ROOT, 'src/index.ts');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ15-thu-vien');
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
    const d0 = Math.abs(bufA[o] - bufB[o]);
    const d1 = Math.abs(bufA[o + 1] - bufB[o + 1]);
    const d2 = Math.abs(bufA[o + 2] - bufB[o + 2]);
    const m = Math.max(d0, d1, d2);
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

function buildInputPropsWithPaperCfg(cupProps, paperCfg) {
  return {
    ...cupProps,
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off' ? { paperLight: paperCfg.paperLight } : {}),
          ...(paperCfg.paperTone !== 'xam' ? { paperTone: paperCfg.paperTone } : {}),
        }
      : {}),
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
}

function stitchGrid({ title, subtitle, cols, tiles, cellW, cellH, outPath }) {
  const padX = 24;
  const padY = 24;
  const gapX = 18;
  const gapY = 20;
  const headerH = 54;
  const topH = 38;
  const botH = 30;
  const cardH = topH + cellH + botH;
  const rows = Math.ceil(tiles.length / cols);
  const w = padX * 2 + cols * cellW + (cols - 1) * gapX;
  const h = headerH + padY + rows * cardH + (rows - 1) * gapY + padY;
  const canvas = createCanvas(w, h, [244, 240, 233]);

  const tileSvgs = tiles
    .map((tile, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = padX + c * (cellW + gapX);
      const y = headerH + padY + r * (cardH + gapY);
      downscaleBoxBlit(tile.rgb, W, H, canvas, x, y + topH, cellW, cellH);
      const botY = y + topH + cellH;
      return `
        <rect x="${x}" y="${y}" width="${cellW}" height="${cardH}" rx="8" fill="none" stroke="#CFC6B8" stroke-width="1.2"/>
        <rect x="${x}" y="${y}" width="${cellW}" height="${topH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${y + topH - 8}" width="${cellW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 12}" y="${y + 24}" font-size="14" font-weight="700" fill="#2E2A26">${escapeXml(tile.topLeft)}</text>
        ${
          tile.badge
            ? `<rect x="${x + cellW - 88}" y="${y + 8}" width="78" height="22" rx="11" fill="${tile.badgeBg || '#E6F1FA'}"/>
               <text x="${x + cellW - 49}" y="${y + 23}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${tile.badgeFg || '#1E4E79'}">${escapeXml(tile.badge)}</text>`
            : ''
        }
        <rect x="${x}" y="${botY}" width="${cellW}" height="${botH}" rx="8" fill="#FFFFFF"/>
        <rect x="${x}" y="${botY}" width="${cellW}" height="8" fill="#FFFFFF"/>
        <text x="${x + 12}" y="${botY + 20}" font-size="12" font-weight="600" fill="#4A433C">${escapeXml(tile.bottom)}</text>
      `;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Helvetica Neue, Arial, sans-serif">
    <text x="${padX}" y="35" font-size="21" font-weight="700" fill="#2E2A26">${escapeXml(title)}</text>
    <text x="${w - padX}" y="35" text-anchor="end" font-size="13.5" fill="#5D564E">${escapeXml(subtitle)}</text>
    <line x1="${padX}" y1="48" x2="${w - padX}" y2="48" stroke="#C8BFB2" stroke-width="1.2"/>
    ${tileSvgs}
  </svg>`;

  compositeSvgOverlay(canvas, svg);
  encodeRgb24ToPng(canvas.buf, w, h, outPath);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const baselineOnly = process.argv.includes('--baseline-only');

  console.log('Đang bundle src/index.ts (MinimalQuoteVideo)...');
  const serveUrl = await bundle({ entryPoint: ENTRY });

  const cup32 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups/quote-032.json'), 'utf8')).props;
  const defaultCfg32 = resolvePaperBgConfig(cup32.themeId, undefined, undefined, undefined, undefined, undefined);
  const defaultProps32 = buildInputPropsWithPaperCfg(cup32, defaultCfg32);

  if (baselineOnly) {
    await renderCupFrame(serveUrl, defaultProps32, 600, BASELINE_PNG);
    console.log(`Baseline (TRƯỚC khi sửa src/): ${BASELINE_PNG} | sha256=${sha256File(BASELINE_PNG)}`);
    return;
  }

  // 1) Bit-exact comparison against baseline-before
  if (!fs.existsSync(BASELINE_PNG)) {
    throw new Error(`Thiếu baseline trước khi sửa: ${BASELINE_PNG}`);
  }
  await renderCupFrame(serveUrl, defaultProps32, 600, AFTER_DEFAULT_PNG);
  const baseSha = sha256File(BASELINE_PNG);
  const afterSha = sha256File(AFTER_DEFAULT_PNG);
  const defaultDiff = diffRgbFrames(decodePngRgb24(BASELINE_PNG), decodePngRgb24(AFTER_DEFAULT_PNG));
  console.log(
    `[Bit-exact] default OFF (p5/0.6): before=${baseSha.slice(0, 12)} after=${afterSha.slice(0, 12)} diffPx=${defaultDiff.diffPx} maxDiff=${defaultDiff.maxDiff}`
  );
  if (defaultDiff.diffPx !== 0) {
    throw new Error(`LỆCH BIT-EXACT MẶC ĐỊNH: diffPx=${defaultDiff.diffPx}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tq15-verify-'));
  try {
    // 2) Render 7 sheets on Chén 32 (f=600) through real MinimalQuoteVideo
    const sevenTiles = [];
    for (const id of PAPER_LIBRARY_IDS) {
      const cfg = resolvePaperBgConfig(cup32.themeId, undefined, undefined, `ts:${id}`, 'n5', 'am');
      if (cfg.paperLight !== 'off' || cfg.paperTone !== 'xam') {
        throw new Error(`ts:${id} phải ép light=off & tone=xam`);
      }
      const outPng = path.join(tmpDir, `c32-${id}.png`);
      await renderCupFrame(serveUrl, buildInputPropsWithPaperCfg(cup32, cfg), 600, outPng);
      const resolved = resolveTsLibrarySheet(`ts:${id}`, cup32.id);
      sevenTiles.push({
        rgb: decodePngRgb24(outPng),
        topLeft: `${id} · ${PAPER_LIBRARY_META[id].label}`,
        badge: resolved.flipX ? 'Lật ngang' : 'Gốc chiều',
        badgeBg: resolved.flipX ? '#FCECE3' : '#E6F1FA',
        badgeFg: resolved.flipX ? '#9C421C' : '#1E4E79',
        bottom: `TN_NEN_TAM=ts:${id} · light=off · Chén 32`,
      });
      console.log(`  [7 tấm / Chén 32] ${id} (${PAPER_LIBRARY_META[id].label}) => OK`);
    }
    const grid7Path = path.join(OUT_DIR, '7-tam-tren-che32.png');
    stitchGrid({
      title: 'TQ15 — 7 tấm thư viện trên khung Chén 32 (MinimalQuoteVideo thật)',
      subtitle: 'Chữ multiply lên tấm · sân khấu giữ nguyên · paperLight=off · paperFlipX theo jobId',
      cols: 4,
      tiles: sevenTiles,
      cellW: 320,
      cellH: 569,
      outPath: grid7Path,
    });
    console.log(`Đã xuất: ${grid7Path}`);

    // 3) Render 12 consecutive real cups (quote-021..quote-032) with TN_NEN_TAM=ts
    const cupIds = Array.from({ length: 12 }, (_, idx) => `quote-${String(21 + idx).padStart(3, '0')}`);
    const rotationRows = [];
    const rotationTiles = [];
    const seenSheets = new Set();

    for (const cupFileId of cupIds) {
      const cupJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cups', `${cupFileId}.json`), 'utf8'));
      const cupProps = cupJson.props;
      const sync = computeTimelineSync(cupProps, 60);
      // Frame cleanly inside stable hold window before outro fade
      const sampleFrame = Math.min(
        Math.max(60, sync.pivotFrame + 90),
        Math.max(60, sync.durationInFrames - 90)
      );
      const cfg = resolvePaperBgConfig(cupProps.themeId, 'giay', undefined, 'ts', undefined, undefined);
      const outPng = path.join(tmpDir, `rot-${cupProps.id}.png`);
      await renderCupFrame(serveUrl, buildInputPropsWithPaperCfg(cupProps, cfg), sampleFrame, outPng);
      const resolved = resolveTsLibrarySheet('ts', cupProps.id);
      seenSheets.add(resolved.sheetId);
      rotationRows.push({
        cupNumber: cupJson.cupNumber,
        id: cupProps.id,
        title: cupProps.title,
        sheetId: resolved.sheetId,
        label: PAPER_LIBRARY_META[resolved.sheetId].label,
        flipX: resolved.flipX,
        frame: sampleFrame,
      });
      rotationTiles.push({
        rgb: decodePngRgb24(outPng),
        topLeft: `Chén ${cupJson.cupNumber} (${cupProps.id})`,
        badge: `${resolved.sheetId}${resolved.flipX ? ' ⇄' : ''}`,
        badgeBg: resolved.flipX ? '#FCECE3' : '#E1F3E8',
        badgeFg: resolved.flipX ? '#9C421C' : '#17663A',
        bottom: `${PAPER_LIBRARY_META[resolved.sheetId].label} · lật: ${resolved.flipX ? 'Có' : 'Không'}`,
      });
      console.log(`  [Xoay vòng] ${cupProps.id} (f=${sampleFrame}) => ${resolved.sheetId} flip=${resolved.flipX}`);
    }

    if (seenSheets.size !== 7) {
      throw new Error(`12 Chén mới chỉ phủ ${seenSheets.size}/7 tấm: ${[...seenSheets].join(',')}`);
    }

    // Prove same cup rendered twice produces exact same image (0 px diff)
    const cup32SecondPng = path.join(tmpDir, 'rot-quote-032-repeat.png');
    const cfg32Ts = resolvePaperBgConfig(cup32.themeId, 'giay', undefined, 'ts', undefined, undefined);
    const sync32 = computeTimelineSync(cup32, 60);
    const sampleFrame32 = Math.min(
      Math.max(60, sync32.pivotFrame + 90),
      Math.max(60, sync32.durationInFrames - 90)
    );
    await renderCupFrame(serveUrl, buildInputPropsWithPaperCfg(cup32, cfg32Ts), sampleFrame32, cup32SecondPng);
    const repeatDiff = diffRgbFrames(
      decodePngRgb24(path.join(tmpDir, 'rot-quote-032.png')),
      decodePngRgb24(cup32SecondPng)
    );
    console.log(`[Tất định 2 lần] quote-032 => diffPx=${repeatDiff.diffPx}, all7=${[...seenSheets].join(',')}`);
    if (repeatDiff.diffPx !== 0) {
      throw new Error(`Render lại cùng Chén không khớp pixel: ${repeatDiff.diffPx}`);
    }

    const grid12Path = path.join(OUT_DIR, '12-chen-xoay-vong.png');
    stitchGrid({
      title: 'TQ15 — 12 Chén thật liên tiếp (quote-021..032) với TN_NEN_TAM=ts',
      subtitle: `Phủ đủ 7/7 tấm · Chén 32 lặp 2 lần diff=${repeatDiff.diffPx}px · ⇄ = lật gương`,
      cols: 4,
      tiles: rotationTiles,
      cellW: 290,
      cellH: 516,
      outPath: grid12Path,
    });
    console.log(`Đã xuất: ${grid12Path}`);

    const summaryPath = path.join(OUT_DIR, 'verify-summary.json');
    fs.writeFileSync(
      summaryPath,
      JSON.stringify(
        {
          bitExact: {
            beforePng: path.relative(ROOT, BASELINE_PNG),
            afterPng: path.relative(ROOT, AFTER_DEFAULT_PNG),
            beforeSha256: baseSha,
            afterSha256: afterSha,
            diffPx: defaultDiff.diffPx,
          },
          repeatSameCupCheck: {
            cupId: 'quote-032',
            diffPx: repeatDiff.diffPx,
          },
          rotation12Cups: rotationRows,
          coveredSheets: [...seenSheets],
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
