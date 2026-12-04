import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { THEME_PALETTES } from '../src/theme/palettes';
import {
  CUSTOM_PAPER_ID_MAX_LEN,
  CUSTOM_PAPER_TEXTURE_PREFIX,
  isValidCustomPaperId,
  slugifyCustomPaperName,
} from '../src/theme/paperLibrary';
import {
  computeWcagContrastRatio,
  hexRelativeLuminance,
  resolveRemotionFfmpegBinaries,
  rgbRelativeLuminance,
} from './renderQueueService';

const PROJECT_ROOT = path.resolve(__dirname, '..');
export const CUSTOM_PAPER_DIR = path.resolve(
  PROJECT_ROOT,
  'public/nen-giay/nen-rieng'
);
export const CUSTOM_PAPER_MUC_DIR = path.resolve(CUSTOM_PAPER_DIR, 'muc');
export const CUSTOM_PAPER_META_DIR = path.resolve(CUSTOM_PAPER_DIR, '.meta');
export const MAX_CUSTOM_PAPER_BYTES = 30 * 1024 * 1024;
export const MIN_CUSTOM_PAPER_WIDTH = 1080;
export const MIN_CUSTOM_PAPER_HEIGHT = 1920;
export const TARGET_ASPECT_RATIO = 9 / 16;
export const MAX_ASPECT_DIFF_RATIO = 0.01;

export const CONTRAST_THRESHOLDS = {
  inkP1Min: 7.0,
  secondaryMedianMin: 4.5,
  accentMedianMin: 2.5,
} as const;

const COVER_W = 1080;
const COVER_H = 1920;

const CONTRAST_REGIONS = [
  { key: 'header', label: 'Header', x0: 132, x1: 948, y0: 268, y1: 320 },
  { key: 'stage', label: 'Sân khấu', x0: 132, x1: 948, y0: 342, y1: 832 },
  { key: 'quote', label: 'Khối chữ', x0: 80, x1: 880, y0: 862, y1: 1538 },
] as const;

export type CustomPaperSourceFormat = 'png' | 'jpeg' | 'webp';

export interface CustomPaperRegionContrast {
  key: 'header' | 'stage' | 'quote';
  label: string;
  inkP1: number;
  inkMedian: number;
  secondaryMedian: number;
  accentMedian: number;
  accentP1: number;
  lowInk: boolean;
  lowSecondary: boolean;
  lowAccent: boolean;
}

export interface CustomPaperContrastReport {
  regions: CustomPaperRegionContrast[];
  warnings: string[];
  hasWarnings: boolean;
}

export interface CustomPaperItem {
  id: string;
  name: string;
  fileName: string;
  originalFileName: string;
  textureValue: `${typeof CUSTOM_PAPER_TEXTURE_PREFIX}${string}`;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  sourceFormat: CustomPaperSourceFormat;
  uploadedAt: string;
  inkMaskReady: boolean;
  inkMaskWarning?: string;
  contrast: CustomPaperContrastReport;
}

export function detectImageFormatFromMagicBytes(
  buf: Buffer
): CustomPaperSourceFormat | null {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function findWebpCapableFfmpeg(): { ffmpegBin: string; ffprobeBin: string; env: NodeJS.ProcessEnv } | null {
  const candidates = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'];
  for (const bin of candidates) {
    try {
      const dec = spawnSync(bin, ['-hide_banner', '-decoders'], { encoding: 'utf8' });
      if (dec.status === 0 && /\bwebp\b/i.test(dec.stdout || '')) {
        const probeCandidate = bin.endsWith('ffmpeg')
          ? `${bin.slice(0, -6)}ffprobe`
          : 'ffprobe';
        return { ffmpegBin: bin, ffprobeBin: probeCandidate, env: process.env };
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function ensureReadablePngForDecode(
  srcPath: string,
  format: CustomPaperSourceFormat,
  tmpDir: string
): {
  decodePath: string;
  ffmpegBin: string;
  ffprobeBin: string;
  env: NodeJS.ProcessEnv;
} {
  const remotionBins = resolveRemotionFfmpegBinaries();
  if (format !== 'webp') {
    return { decodePath: srcPath, ...remotionBins };
  }
  const webpFf = findWebpCapableFfmpeg();
  if (webpFf) {
    return { decodePath: srcPath, ...webpFf };
  }
  const sipsBin = '/usr/bin/sips';
  if (fs.existsSync(sipsBin)) {
    const convPng = path.join(tmpDir, 'webp-decoded.png');
    const res = spawnSync(sipsBin, ['-s', 'format', 'png', srcPath, '--out', convPng], {
      encoding: 'utf8',
    });
    if (res.status === 0 && fs.existsSync(convPng)) {
      return { decodePath: convPng, ...remotionBins };
    }
  }
  throw new Error(
    'Không giải mã được ảnh WebP trên máy này (thiếu bộ giải mã webp).'
  );
}

function probeImageDimensions(
  filePath: string,
  ffprobeBin: string,
  env: NodeJS.ProcessEnv
): { width: number; height: number } {
  let out = '';
  try {
    out = execFileSync(
      ffprobeBin,
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height',
        '-of',
        'json',
        filePath,
      ],
      { env, encoding: 'utf8' }
    );
  } catch {
    throw new Error('Không đọc được thông số ảnh (file hỏng hoặc sai định dạng).');
  }
  let parsed: { streams?: Array<{ width?: unknown; height?: unknown }> } = {};
  try {
    parsed = JSON.parse(out) as typeof parsed;
  } catch {
    throw new Error('Không phân tích được kích thước ảnh.');
  }
  const stream = parsed.streams?.[0];
  const width = Number(stream?.width);
  const height = Number(stream?.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Không đọc được kích thước ảnh hợp lệ.');
  }
  return { width: Math.round(width), height: Math.round(height) };
}

function decodeCoverRgb24(
  filePath: string,
  ffmpegBin: string,
  env: NodeJS.ProcessEnv
): Buffer {
  try {
    const raw = execFileSync(
      ffmpegBin,
      [
        '-v',
        'error',
        '-i',
        filePath,
        '-vf',
        `scale=${COVER_W}:${COVER_H}:force_original_aspect_ratio=increase:flags=bicubic,crop=${COVER_W}:${COVER_H}`,
        '-f',
        'image2pipe',
        '-vcodec',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-',
      ],
      { env, maxBuffer: COVER_W * COVER_H * 3 + 2 * 1024 * 1024 }
    );
    if (!Buffer.isBuffer(raw) || raw.length !== COVER_W * COVER_H * 3) {
      throw new Error('Dữ liệu pixel ảnh không đủ kích thước chuẩn 1080×1920.');
    }
    return raw;
  } catch {
    throw new Error('Không giải mã được nội dung ảnh (file hỏng hoặc bị cắt cụt).');
  }
}

export function measureCustomPaperContrast(
  rgb24: Buffer
): CustomPaperContrastReport {
  const pal = THEME_PALETTES.MINIMAL_LIGHT;
  const inkLum = hexRelativeLuminance(pal.inkPrimary);
  const secLum = hexRelativeLuminance(pal.inkSecondary);
  const accLum = hexRelativeLuminance(pal.accent);

  const regions: CustomPaperRegionContrast[] = [];
  const warnings: string[] = [];

  for (const reg of CONTRAST_REGIONS) {
    const inkRatios: number[] = [];
    const secRatios: number[] = [];
    const accRatios: number[] = [];
    for (let y = reg.y0; y < reg.y1; y += 2) {
      const rowOff = y * COVER_W;
      for (let x = reg.x0; x < reg.x1; x += 2) {
        const o = (rowOff + x) * 3;
        const bgLum = rgbRelativeLuminance(rgb24[o], rgb24[o + 1], rgb24[o + 2]);
        inkRatios.push(computeWcagContrastRatio(inkLum, bgLum));
        secRatios.push(computeWcagContrastRatio(secLum, bgLum));
        accRatios.push(computeWcagContrastRatio(accLum, bgLum));
      }
    }
    inkRatios.sort((a, b) => a - b);
    secRatios.sort((a, b) => a - b);
    accRatios.sort((a, b) => a - b);

    const n = Math.max(1, inkRatios.length);
    const p1Idx = Math.min(n - 1, Math.floor(0.01 * (n - 1)));
    const medIdx = Math.min(n - 1, Math.floor(0.5 * (n - 1)));

    const inkP1 = Number((inkRatios[p1Idx] ?? 1).toFixed(2));
    const inkMedian = Number((inkRatios[medIdx] ?? 1).toFixed(2));
    const secondaryMedian = Number((secRatios[medIdx] ?? 1).toFixed(2));
    const accentMedian = Number((accRatios[medIdx] ?? 1).toFixed(2));
    const accentP1 = Number((accRatios[p1Idx] ?? 1).toFixed(2));

    const lowInk = inkP1 < CONTRAST_THRESHOLDS.inkP1Min;
    const lowSecondary = secondaryMedian < CONTRAST_THRESHOLDS.secondaryMedianMin;
    const lowAccent = accentMedian < CONTRAST_THRESHOLDS.accentMedianMin;

    if (lowInk) {
      warnings.push(
        `${reg.label}: mực chính p1 = ${inkP1}:1 (< ${CONTRAST_THRESHOLDS.inkP1Min}:1)`
      );
    }
    if (lowSecondary) {
      warnings.push(
        `${reg.label}: chữ phụ trung vị = ${secondaryMedian}:1 (< ${CONTRAST_THRESHOLDS.secondaryMedianMin}:1)`
      );
    }
    if (lowAccent) {
      warnings.push(
        `${reg.label}: đỏ chu sa trung vị = ${accentMedian}:1 (< ${CONTRAST_THRESHOLDS.accentMedianMin}:1)`
      );
    }

    regions.push({
      key: reg.key,
      label: reg.label,
      inkP1,
      inkMedian,
      secondaryMedian,
      accentMedian,
      accentP1,
      lowInk,
      lowSecondary,
      lowAccent,
    });
  }

  return {
    regions,
    warnings,
    hasWarnings: warnings.length > 0,
  };
}

export function generateCustomPaperInkMask(id: string): {
  ok: boolean;
  warning?: string;
} {
  if (!isValidCustomPaperId(id)) {
    return { ok: false, warning: `Mã nền "${id}" không hợp lệ.` };
  }
  const srcPng = path.resolve(CUSTOM_PAPER_DIR, `${id}.png`);
  const outMuc = path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}.png`);
  if (!fs.existsSync(srcPng)) {
    return { ok: false, warning: `Không tìm thấy ${id}.png để tạo mặt nạ mực.` };
  }
  fs.mkdirSync(CUSTOM_PAPER_MUC_DIR, { recursive: true });
  const scriptPath = path.resolve(PROJECT_ROOT, 'scripts/nen-chinh-tam.mjs');
  const res = spawnSync(
    process.execPath,
    [scriptPath, '--muc-one', '--in', srcPng, '--out', outMuc],
    {
      cwd: PROJECT_ROOT,
      encoding: 'utf8',
    }
  );
  if (res.status !== 0 || !fs.existsSync(outMuc)) {
    const errText = (res.stderr || res.stdout || '').trim().slice(0, 180);
    console.warn(
      `[nen-giay] Không tạo được mặt nạ mực cho ts:rieng:${id}, sẽ dùng mực off${errText ? ` (${errText})` : ''}`
    );
    return {
      ok: false,
      warning: 'Không tạo được mặt nạ mực thớ giấy — khi bật Mực sẽ tự rơi về Tắt (off).',
    };
  }
  return { ok: true };
}

export function ensureCustomPaperInkMask(id: string): boolean {
  if (!isValidCustomPaperId(id)) return false;
  const outMuc = path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}.png`);
  const outPrintMuc = path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}-in.png`);
  if (fs.existsSync(outMuc) && fs.existsSync(outPrintMuc)) return true;
  return generateCustomPaperInkMask(id).ok;
}

function allocateUniqueCustomPaperId(baseSlug: string): string {
  fs.mkdirSync(CUSTOM_PAPER_DIR, { recursive: true });
  if (!fs.existsSync(path.resolve(CUSTOM_PAPER_DIR, `${baseSlug}.png`))) {
    return baseSlug;
  }
  for (let n = 2; n <= 999; n++) {
    const suffix = `-${n}`;
    const trimmedBase = baseSlug
      .slice(0, Math.max(1, CUSTOM_PAPER_ID_MAX_LEN - suffix.length))
      .replace(/-+$/g, '');
    const candidate = `${trimmedBase}${suffix}`;
    if (!fs.existsSync(path.resolve(CUSTOM_PAPER_DIR, `${candidate}.png`))) {
      return candidate;
    }
  }
  throw new Error(`Đã có quá nhiều bản trùng mã "${baseSlug}".`);
}

function buildDisplayNameFromRaw(rawFileName: string, fallbackId: string): string {
  const clean = path
    .basename(rawFileName.trim())
    .replace(/\.(png|jpe?g|webp)$/i, '')
    .trim();
  return (clean || fallbackId).slice(0, 48);
}

function writeCustomPaperMeta(item: CustomPaperItem): void {
  fs.mkdirSync(CUSTOM_PAPER_META_DIR, { recursive: true });
  const metaPath = path.resolve(CUSTOM_PAPER_META_DIR, `${item.id}.json`);
  fs.writeFileSync(metaPath, JSON.stringify(item, null, 2) + '\n', 'utf8');
}

function buildItemFromExistingPng(id: string): CustomPaperItem {
  const pngPath = path.resolve(CUSTOM_PAPER_DIR, `${id}.png`);
  const stat = fs.statSync(pngPath);
  const mucExists = fs.existsSync(path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}.png`));
  const { ffmpegBin, ffprobeBin, env } = resolveRemotionFfmpegBinaries();
  const dims = probeImageDimensions(pngPath, ffprobeBin, env);
  const rgb24 = decodeCoverRgb24(pngPath, ffmpegBin, env);
  const contrast = measureCustomPaperContrast(rgb24);
  const item: CustomPaperItem = {
    id,
    name: id,
    fileName: `${id}.png`,
    originalFileName: `${id}.png`,
    textureValue: `${CUSTOM_PAPER_TEXTURE_PREFIX}${id}`,
    url: `/nen-giay/nen-rieng/${encodeURIComponent(`${id}.png`)}`,
    width: dims.width,
    height: dims.height,
    sizeBytes: stat.size,
    sourceFormat: 'png',
    uploadedAt: new Date(stat.mtimeMs).toISOString(),
    inkMaskReady: mucExists,
    contrast,
  };
  writeCustomPaperMeta(item);
  return item;
}

export function getAvailableCustomPaperIds(): Set<string> {
  const ids = new Set<string>();
  if (!fs.existsSync(CUSTOM_PAPER_DIR)) return ids;
  for (const ent of fs.readdirSync(CUSTOM_PAPER_DIR, { withFileTypes: true })) {
    if (!ent.isFile() || !ent.name.endsWith('.png') || ent.name.startsWith('.')) {
      continue;
    }
    const id = ent.name.slice(0, -4);
    if (isValidCustomPaperId(id)) {
      ids.add(id);
    }
  }
  return ids;
}

export function listCustomPapers(): CustomPaperItem[] {
  fs.mkdirSync(CUSTOM_PAPER_DIR, { recursive: true });
  const items: CustomPaperItem[] = [];
  for (const ent of fs.readdirSync(CUSTOM_PAPER_DIR, { withFileTypes: true })) {
    if (!ent.isFile() || !ent.name.endsWith('.png') || ent.name.startsWith('.')) {
      continue;
    }
    const id = ent.name.slice(0, -4);
    if (!isValidCustomPaperId(id)) continue;
    const pngPath = path.resolve(CUSTOM_PAPER_DIR, ent.name);
    const metaPath = path.resolve(CUSTOM_PAPER_META_DIR, `${id}.json`);
    const stat = fs.statSync(pngPath);
    const mucExists = fs.existsSync(path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}.png`));
    let loaded: CustomPaperItem | null = null;
    if (fs.existsSync(metaPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(metaPath, 'utf8')
        ) as CustomPaperItem;
        if (
          parsed &&
          parsed.id === id &&
          parsed.sizeBytes === stat.size &&
          parsed.contrast?.regions?.length === 3
        ) {
          loaded = {
            ...parsed,
            inkMaskReady: mucExists,
          };
        }
      } catch {
        loaded = null;
      }
    }
    if (!loaded) {
      try {
        loaded = buildItemFromExistingPng(id);
      } catch {
        continue;
      }
    }
    items.push(loaded);
  }
  items.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
  return items;
}

export function saveUploadedCustomPaper(
  rawFileName: string,
  buffer: Buffer
): CustomPaperItem {
  const trimmedName = String(rawFileName ?? '').trim();
  if (!trimmedName) {
    throw new Error('Tên file nền riêng trống.');
  }
  if (
    trimmedName.includes('\0') ||
    trimmedName.includes('/') ||
    trimmedName.includes('\\') ||
    trimmedName.includes('..')
  ) {
    throw new Error('Tên file không hợp lệ (chứa ký tự đường dẫn).');
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('File tải lên trống.');
  }
  if (buffer.length > MAX_CUSTOM_PAPER_BYTES) {
    throw new Error(
      `File vượt giới hạn ${(MAX_CUSTOM_PAPER_BYTES / (1024 * 1024)).toFixed(0)} MB.`
    );
  }

  const format = detectImageFormatFromMagicBytes(buffer);
  if (!format) {
    throw new Error(
      'Chữ ký file không phải ảnh PNG, JPG hoặc WebP hợp lệ.'
    );
  }

  const baseSlug = slugifyCustomPaperName(trimmedName);
  const id = allocateUniqueCustomPaperId(baseSlug);
  const fileName = `${id}.png`;
  const finalPngPath = path.resolve(CUSTOM_PAPER_DIR, fileName);
  if (!finalPngPath.startsWith(CUSTOM_PAPER_DIR + path.sep)) {
    throw new Error('Đường dẫn đích vượt ngoài kho nền riêng.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tn-custom-paper-'));
  try {
    const tmpUploadPath = path.join(tmpDir, `upload.${format}`);
    fs.writeFileSync(tmpUploadPath, buffer);

    const { decodePath, ffmpegBin, ffprobeBin, env } =
      ensureReadablePngForDecode(tmpUploadPath, format, tmpDir);

    const { width, height } = probeImageDimensions(decodePath, ffprobeBin, env);
    if (width < MIN_CUSTOM_PAPER_WIDTH || height < MIN_CUSTOM_PAPER_HEIGHT) {
      throw new Error(
        `Ảnh ${width}×${height} quá nhỏ, cần tối thiểu ${MIN_CUSTOM_PAPER_WIDTH}×${MIN_CUSTOM_PAPER_HEIGHT} (tỉ lệ 9:16). Gợi ý: phóng ảnh lên 2160×3840 trước khi nạp.`
      );
    }

    const actualRatio = width / height;
    const diffRatio = Math.abs(actualRatio - TARGET_ASPECT_RATIO) / TARGET_ASPECT_RATIO;
    if (diffRatio > MAX_ASPECT_DIFF_RATIO) {
      throw new Error(
        `Tỉ lệ ảnh ${width}×${height} (${actualRatio.toFixed(3)}) lệch khung dọc 9:16 (${TARGET_ASPECT_RATIO.toFixed(3)}) quá 1% (lệch ${(diffRatio * 100).toFixed(1)}%). Cần ảnh dọc 9:16 tối thiểu 1080×1920 — gợi ý chuẩn 2160×3840.`
      );
    }

    const coverRgb = decodeCoverRgb24(decodePath, ffmpegBin, env);
    const contrast = measureCustomPaperContrast(coverRgb);

    fs.mkdirSync(CUSTOM_PAPER_DIR, { recursive: true });
    if (format === 'png') {
      fs.writeFileSync(finalPngPath, buffer);
    } else {
      execFileSync(
        ffmpegBin,
        ['-v', 'error', '-y', '-i', decodePath, '-frames:v', '1', finalPngPath],
        { env }
      );
    }

    const stat = fs.statSync(finalPngPath);
    const inkMaskRes = generateCustomPaperInkMask(id);

    const item: CustomPaperItem = {
      id,
      name: buildDisplayNameFromRaw(trimmedName, id),
      fileName,
      originalFileName: path.basename(trimmedName),
      textureValue: `${CUSTOM_PAPER_TEXTURE_PREFIX}${id}`,
      url: `/nen-giay/nen-rieng/${encodeURIComponent(fileName)}`,
      width,
      height,
      sizeBytes: stat.size,
      sourceFormat: format,
      uploadedAt: new Date().toISOString(),
      inkMaskReady: inkMaskRes.ok,
      ...(inkMaskRes.warning ? { inkMaskWarning: inkMaskRes.warning } : {}),
      contrast,
    };
    writeCustomPaperMeta(item);
    return item;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
