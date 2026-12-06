import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia, renderStill } from '@remotion/renderer';
import { VideoInputProps, VideoInputSchema } from '../src/schemas/videoSchema';
import {
  computeCoverLayout,
  ComputedCoverLayout,
  COVER_NHAN_LAYOUT,
  CoverStyleId,
  normalizeCoverStyle,
  resolveCoverFrame,
  resolveDefaultCoverStyleForTexture,
  validateCoverLayout,
} from '../src/theme/coverLayout';
import {
  formatQuoteBlockAlignLogLine,
  formatQuoteTextStyleLogLine,
  isDarkThemePalette,
  normalizeQuoteBlockAlign,
  type QuoteBlockAlignMode,
  QuoteTextStyleConfig,
  resolveQuoteTextStyleConfig,
  THEME_PALETTES,
} from '../src/theme/palettes';
import {
  PAPER_INK_VALUES,
  QUOTE_FONT_VALUES,
  QUOTE_SIZE_MODE_VALUES,
  extractCustomPaperId,
  isCustomTsPaperTexture,
  isDeprecatedTsPaperTexture,
  isTsPaperTexture,
  normalizePaperInk,
  normalizePaperTexture,
  normalizeQuoteFont,
  normalizeQuoteSizeMode,
  PAPER_TEXTURE_VALUES,
  resolvePaperTextureFileTag,
  resolveTsLibrarySheet,
  type PaperInkMode,
  type PaperTextureValue,
  type QuoteFontId,
  type QuoteSizeMode,
  type ResolvedTsPaperSheet,
} from '../src/theme/paperLibrary';
import {
  CUSTOM_PAPER_DIR,
  CUSTOM_PAPER_MUC_DIR,
  ensureCustomPaperInkMask,
  getAvailableCustomPaperIds,
} from './customPaperService';
import {
  buildQuoteFontStack,
  computeQuoteTypographyLayout,
} from '../src/components/AdaptiveTypography';
import {
  auditVietnameseSyllables,
  computeTimelineSync,
  formatDwellLogLine,
  resolveDwellOverrideSec,
} from '../src/engine/timelineSync';
import {
  getAudioMasterFileName,
  synthesizeCupAudioByMode,
} from '../src/engine/foleyEngine';
import {
  buildCupAudioWavWithMusic,
  sanitizeMusicTrackFileName,
} from './nhacNenService';
import { validateAndNormalizeVideoProps } from '../src/automation/validator';
import { resolveCupCaption } from '../src/automation/captionBuilder';
import { formatCupBaseFileName } from '../src/automation/fileNaming';
import {
  CustomPropDefinition,
  StageScript,
  StageScriptSchema,
} from '../src/stage/stageScriptSchema';
import { incrementSceneUsage } from './sceneManagerService';
import {
  isLegacyPublishedCupId,
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../src/engine/visualDnaResolver';
import { resolveStageScript } from '../src/stage/stageScriptRegistry';
import {
  CupRecord,
  loadCups,
  saveCups,
  updateCupInStore,
} from './cupStore';

export type { CupCoverMeta, CupRecord, RenderJobStatus } from './cupStore';
export { loadCups, saveCups, updateCupInStore } from './cupStore';

/** TQ41: Công tắc tắt bước tự xuất bìa cùng mỗi lần xuất video (`TN_BIA=off` để tắt; mặc định BẬT). */
export function isAutoCoverExportEnabled(
  rawEnv: string | undefined = process.env.TN_BIA
): boolean {
  const norm = (rawEnv ?? '').trim().toLowerCase();
  return !(norm === 'off' || norm === '0' || norm === 'false');
}

const PROJECT_ROOT = path.resolve(__dirname, '..');
const STAGE_SCRIPTS_PATH = path.resolve(PROJECT_ROOT, 'data/stage-scripts.json');
const STAGE_SCRIPTS_ARCHIVE_PATH = path.resolve(
  PROJECT_ROOT,
  'data/stage-scripts-archive.json'
);
const CUSTOM_PROPS_PATH = path.resolve(PROJECT_ROOT, 'data/custom-props.json');
const PUBLIC_AUDIO_DIR = path.resolve(PROJECT_ROOT, 'public/audio');
const OUTPUT_ROOT = path.resolve(PROJECT_ROOT, 'output');
const VIDEOS_EXPORT_DIR = path.resolve(PROJECT_ROOT, 'videos');
const VIDEOS_BIA_DIR = path.resolve(VIDEOS_EXPORT_DIR, 'bia');

let cachedBundleLocation: string | null = null;
let isWorkerRunning = false;
const pendingCupQueue: string[] = [];
// TQ12: Bản đồ trong bộ nhớ giữ tuỳ chọn thử nền giấy theo cupId (mất khi khởi động lại server)
const pendingPaperOverrideByCupId = new Map<string, PaperTestOverride>();
// Nền (texture) của Chén đang xuất trong hàng đợi, để chặn gỡ nền riêng giữa chừng.
let activeRenderPaperTexture: string | null = null;

/** Nền riêng có đang được hàng đợi xuất dùng (Chén đang chờ hoặc đang xuất) không. */
export function isTextureInRenderQueue(texture: string): boolean {
  const target = texture.trim().toLowerCase();
  if (activeRenderPaperTexture && activeRenderPaperTexture.trim().toLowerCase() === target) {
    return true;
  }
  for (const id of pendingCupQueue) {
    const ov = pendingPaperOverrideByCupId.get(id);
    if (ov?.texture && String(ov.texture).trim().toLowerCase() === target) return true;
  }
  return false;
}

interface FfmpegBinaryResolution {
  ffmpegBin: string;
  ffprobeBin: string;
  env: NodeJS.ProcessEnv;
}

export function resolveRemotionFfmpegBinaries(): FfmpegBinaryResolution {
  const compositorDir = path.resolve(
    PROJECT_ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const bundledFfmpeg = path.resolve(compositorDir, 'ffmpeg');
  const bundledFfprobe = path.resolve(compositorDir, 'ffprobe');
  const hasBundled = fs.existsSync(bundledFfmpeg) && fs.existsSync(bundledFfprobe);
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (hasBundled) {
    env.DYLD_LIBRARY_PATH = env.DYLD_LIBRARY_PATH
      ? `${compositorDir}:${env.DYLD_LIBRARY_PATH}`
      : compositorDir;
    env.LD_LIBRARY_PATH = env.LD_LIBRARY_PATH
      ? `${compositorDir}:${env.LD_LIBRARY_PATH}`
      : compositorDir;
  }
  return {
    ffmpegBin: hasBundled ? bundledFfmpeg : 'ffmpeg',
    ffprobeBin: hasBundled ? bundledFfprobe : 'ffprobe',
    env,
  };
}

export function buildTraNguoiCaption(id: string, props: VideoInputProps): string {
  return resolveCupCaption(id, props);
}

export function resolveCupExportFileName(
  cupNumberOrId: string,
  title: string | undefined,
  options?: { hasMusicTrack?: boolean }
): string {
  const cupBaseName = formatCupBaseFileName(cupNumberOrId, title);
  const musicSuffix = options?.hasMusicTrack ? ' (nhac)' : '';
  return `${cupBaseName}${musicSuffix}.mp4`;
}

export function resolveCupCoverFileName(
  cupNumberOrId: string,
  title: string | undefined
): string {
  const cupBaseName = formatCupBaseFileName(cupNumberOrId, title);
  return `${cupBaseName}.png`;
}

function prepareCupAudioAsset(params: {
  timelineProps: VideoInputProps;
  syncInfo: ReturnType<typeof computeTimelineSync>;
}) {
  const { timelineProps, syncInfo } = params;
  const audioResult = synthesizeCupAudioByMode(timelineProps, syncInfo);
  const audioFileName = getAudioMasterFileName(
    timelineProps.id,
    audioResult.audioMode
  );
  const rawTrackFile = timelineProps.bgm?.trackFile?.trim();

  if (!rawTrackFile) {
    const audioBitrate: '96k' | '128k' =
      audioResult.audioMode === 'TIKTOK_SILENT' ? '96k' : '128k';
    return {
      audioResult,
      audioFileName,
      wavBuf: Buffer.from(audioResult.wavBytes),
      hasMusicTrack: false,
      audioBitrate,
      resolvedTrackMeta: null as null | {
        trackFile: string;
        trackStartSec: number;
        trackGainDb: number;
        trackMode: 'MIX' | 'ONLY';
      },
    };
  }

  const safeTrackFile = sanitizeMusicTrackFileName(rawTrackFile);
  const trackStartSec = Math.max(0, Number(timelineProps.bgm?.trackStartSec ?? 0) || 0);
  const trackGainDb = Number.isFinite(timelineProps.bgm?.trackGainDb)
    ? Number(timelineProps.bgm?.trackGainDb)
    : -18;
  const trackMode = timelineProps.bgm?.trackMode ?? 'MIX';
  const durationSec = syncInfo.durationInFrames / syncInfo.fps;

  const { ffmpegBin, ffprobeBin, env } = resolveRemotionFfmpegBinaries();
  const wavBuf = buildCupAudioWavWithMusic({
    foleyWavBytes: audioResult.wavBytes,
    durationSec,
    audioMode: audioResult.audioMode,
    bgm: {
      trackFile: safeTrackFile,
      trackStartSec,
      trackGainDb,
      trackMode,
    },
    ffmpegBin,
    ffprobeBin,
    env,
  });

  const audioBitrate: '192k' = '192k';
  return {
    audioResult,
    audioFileName,
    wavBuf,
    hasMusicTrack: true,
    audioBitrate,
    resolvedTrackMeta: {
      trackFile: safeTrackFile,
      trackStartSec,
      trackGainDb,
      trackMode,
    },
  };
}

export function prepareCupPropsForRender(props: VideoInputProps): VideoInputProps {
  return hydrateFreshStageScriptForRender(props);
}

function hydrateFreshStageScriptForRender(props: VideoInputProps): VideoInputProps {
  const activeSceneId = props.motion.sceneId || props.motion.archetype;
  if (!activeSceneId || !activeSceneId.startsWith('SCRIPT_')) {
    return props;
  }

  let scriptsMap: Record<string, StageScript> = {};
  let archiveMap: Record<string, StageScript> = {};
  try {
    scriptsMap = fs.existsSync(STAGE_SCRIPTS_PATH)
      ? (JSON.parse(fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf-8')) as Record<
          string,
          StageScript
        >)
      : {};
    archiveMap = fs.existsSync(STAGE_SCRIPTS_ARCHIVE_PATH)
      ? (JSON.parse(
          fs.readFileSync(STAGE_SCRIPTS_ARCHIVE_PATH, 'utf-8')
        ) as Record<string, StageScript>)
      : {};
  } catch {
    return props;
  }

  // TQ22: Không được render im lặng nếu cảnh đang nằm trong Lưu trữ
  if (!scriptsMap[activeSceneId] && archiveMap[activeSceneId]) {
    throw new Error(
      `Cảnh "${activeSceneId}" đang nằm trong Lưu trữ. Hãy khôi phục cảnh về kho chính trước khi xuất video.`
    );
  }

  try {
    const customPropsMap: Record<string, CustomPropDefinition> = fs.existsSync(
      CUSTOM_PROPS_PATH
    )
      ? (JSON.parse(fs.readFileSync(CUSTOM_PROPS_PATH, 'utf-8')) as Record<
          string,
          CustomPropDefinition
        >)
      : {};

    const diskScript = scriptsMap[activeSceneId] ?? props.motion.stageScript;
    if (!diskScript) return props;

    const parsed = StageScriptSchema.safeParse(diskScript);
    if (!parsed.success) return props;

    return {
      ...props,
      motion: {
        ...props.motion,
        stageScript: {
          ...parsed.data,
          sceneId: activeSceneId,
          customPropsResolved: {
            ...customPropsMap,
            ...(parsed.data.customPropsResolved ?? {}),
          },
        },
      },
    };
  } catch {
    return props;
  }
}

export type ExportProfileName = 'base' | 'hq';

export interface ExportProfileConfig {
  profile: ExportProfileName;
  crf: number;
  maxRateStr: `${number}M`;
  bufSizeStr: `${number}M`;
  x264Preset: 'medium' | 'slow';
}

/**
 * TQ4 (21/11): Giải mã biến môi trường `TN_EXPORT_PROFILE`.
 * Mặc định (không đặt biến, `base`, hoặc giá trị lạ): hồ sơ `base` (CRF 19/20, max 5M, buf 10M, preset medium).
 * Đặt `TN_EXPORT_PROFILE=hq` để thử chất lượng cao (CRF 15, max 12M, buf 24M, preset slow).
 * Hạt nền do engine vẽ bằng SVG `feTurbulence` trong `MinimalistBackground.tsx`.
 */
export function resolveExportProfileConfig(
  isDarkTheme: boolean,
  rawEnv: string | undefined = process.env.TN_EXPORT_PROFILE
): ExportProfileConfig {
  const normalized = (rawEnv ?? '').trim().toLowerCase();
  if (normalized === 'hq') {
    return {
      profile: 'hq',
      crf: 15,
      maxRateStr: '12M',
      bufSizeStr: '24M',
      x264Preset: 'slow',
    };
  }
  return {
    profile: 'base',
    crf: isDarkTheme ? 20 : 19,
    maxRateStr: '5M',
    bufSizeStr: '10M',
    x264Preset: 'medium',
  };
}

/**
 * TQ2: Đọc hệ số nhân hạt nền của engine từ `TN_GRAIN_BOOST` (mặc định 1, không đổi palettes.ts).
 */
export function resolveGrainBoost(
  rawEnv: string | undefined = process.env.TN_GRAIN_BOOST
): number {
  if (rawEnv === undefined || rawEnv.trim() === '') {
    return 1;
  }
  const parsed = Number(rawEnv.trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 1;
  }
  return Math.min(5, parsed);
}

/**
 * TQ30 + TQ32: Đọc biến môi trường `TN_KHOI=ngang|cu|ngang+khe` (mặc định `ngang` tâm x=480; đặt `TN_KHOI=cu` để quay lại trước TQ30).
 */
export function resolveQuoteBlockAlignEnv(
  rawEnv: string | undefined = process.env.TN_KHOI
): QuoteBlockAlignMode {
  return normalizeQuoteBlockAlign(rawEnv);
}

export interface PaperBgConfig {
  paperMode?: 'giay';
  paperStrength: number;
  paperTexture: PaperTextureValue;
  paperLight: 'off' | 'n3' | 'n5';
  paperTone: 'xam' | 'am' | 'giua';
  paperInk: PaperInkMode;
  quoteFont: QuoteFontId;
  quoteSizeMode: QuoteSizeMode;
}

export interface PaperTestOverride {
  texture?: PaperTextureValue;
  light?: 'off' | 'n3' | 'n5';
  tone?: 'xam' | 'am' | 'giua';
  muc?: PaperInkMode;
  font?: QuoteFontId;
  co?: QuoteSizeMode;
}

export function sanitizePaperOverride(
  raw: unknown
): PaperTestOverride | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: PaperTestOverride = {};

  if (typeof obj.texture === 'string') {
    const t = obj.texture.trim().toLowerCase();
    if (
      (PAPER_TEXTURE_VALUES as readonly string[]).includes(t) ||
      isDeprecatedTsPaperTexture(t) ||
      isCustomTsPaperTexture(t)
    ) {
      out.texture = normalizePaperTexture(t);
    }
  }
  if (typeof obj.light === 'string') {
    const l = obj.light.trim().toLowerCase();
    if (l === 'off' || l === 'n3' || l === 'n5') out.light = l;
  }
  if (typeof obj.tone === 'string') {
    const tn = obj.tone.trim().toLowerCase();
    if (tn === 'xam' || tn === 'am' || tn === 'giua') out.tone = tn;
  }
  if (typeof obj.muc === 'string') {
    const m = obj.muc.trim().toLowerCase();
    if ((PAPER_INK_VALUES as readonly string[]).includes(m)) {
      out.muc = m as PaperInkMode;
    }
  }
  if (typeof obj.font === 'string') {
    const f = obj.font.trim().toLowerCase();
    if ((QUOTE_FONT_VALUES as readonly string[]).includes(f)) {
      out.font = f as QuoteFontId;
    }
  }
  if (typeof obj.co === 'string') {
    const c = obj.co.trim().toLowerCase();
    if ((QUOTE_SIZE_MODE_VALUES as readonly string[]).includes(c)) {
      out.co = c as QuoteSizeMode;
    }
  }

  return out.texture !== undefined ||
    out.light !== undefined ||
    out.tone !== undefined ||
    out.muc !== undefined ||
    out.font !== undefined ||
    out.co !== undefined
    ? out
    : undefined;
}

export function resolvePaperBgWithOverride(
  themeId: string | undefined,
  override?: PaperTestOverride,
  cupId?: string
): { paperCfg: PaperBgConfig; appliedOverride: boolean } {
  const base = resolvePaperBgConfig(
    themeId,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    cupId
  );
  if (!override) {
    return { paperCfg: base, appliedOverride: false };
  }
  const nextFont = override.font ?? base.quoteFont;
  const nextSizeMode = override.co ?? base.quoteSizeMode;
  if (base.paperMode !== 'giay') {
    if (nextFont === base.quoteFont && nextSizeMode === base.quoteSizeMode) {
      return { paperCfg: base, appliedOverride: false };
    }
    return {
      paperCfg: {
        ...base,
        quoteFont: nextFont,
        quoteSizeMode: nextSizeMode,
      },
      appliedOverride: true,
    };
  }
  const paperTexture = override.texture ?? base.paperTexture;
  const isTs = isTsPaperTexture(paperTexture);
  const paperInk: PaperInkMode = isTs
    ? (override.muc ?? base.paperInk)
    : 'off';
  return {
    paperCfg: {
      ...base,
      paperTexture,
      paperLight: isTs ? 'off' : (override.light ?? base.paperLight),
      paperTone: isTs ? 'xam' : (override.tone ?? base.paperTone),
      paperInk,
      quoteFont: nextFont,
      quoteSizeMode: nextSizeMode,
    },
    appliedOverride: true,
  };
}

export function formatPaperOverrideSuffix(
  paperCfg: PaperBgConfig,
  cupId = ''
): string {
  const texTag = resolvePaperTextureFileTag(paperCfg.paperTexture, cupId);
  const inkPart = paperCfg.paperInk !== 'off' ? `-m${paperCfg.paperInk}` : '';
  const fontPart = paperCfg.quoteFont !== 'cu' ? `-f${paperCfg.quoteFont}` : '';
  const sizePart = paperCfg.quoteSizeMode === 'giu' ? '-cgiu' : '';
  return `-${texTag}-${paperCfg.paperLight}-${paperCfg.paperTone}${inkPart}${fontPart}${sizePart}`;
}

export function formatPaperOverrideLogLine(
  paperCfg: PaperBgConfig,
  cupId: string
): string {
  const texTag = resolvePaperTextureFileTag(paperCfg.paperTexture, cupId);
  const extras: string[] = [];
  if (paperCfg.paperInk !== 'off') extras.push(`muc=${paperCfg.paperInk}`);
  if (paperCfg.quoteFont !== 'cu') extras.push(`font=${paperCfg.quoteFont}`);
  if (paperCfg.quoteSizeMode === 'giu') extras.push(`co=giu`);
  const extraStr = extras.length > 0 ? ` · ${extras.join(' · ')}` : '';
  return `[nen-thu] ${texTag} · ${paperCfg.paperLight} · ${paperCfg.paperTone}${extraStr} (cup ${cupId})`;
}

/**
 * TQ6 + TQ11 + TQ15 + TQ16 + TQ17 + TQ18 + TQ21: Đọc công tắc nền giấy tĩnh `TN_NEN` + độ đậm `TN_NEN_STRENGTH` + chọn tấm `TN_NEN_TAM`
 * (`ts` mặc định cho `MINIMAL_LIGHT` trừ 7 Chén cũ `quote-001..007` giữ `p5`; đặt `TN_NEN_TAM=p5` để quay lại nền cũ, hoặc `p1` | `min` | `ts:<id>`)
 * + đèn chéo tĩnh `TN_NEN_SANG` (`off` | `n3` | `n5`) + tông `TN_NEN_MAU` (`xam` | `giua` | `am`),
 * cùng mực thấm / mép thớ giấy `TN_MUC` (`off` | `nhe` | `vua` | `mep`, chỉ áp cho `ts*`), thử kiểu chữ `TN_CHU_FONT` (`cu` | `bvp` | `may` | `dan` | `sach` | `bao`)
 * & giữ cỡ chữ `TN_CHU_CO` (`co` | `giu`).
 * - `MINIMAL_DARK` và `WARM_NOIR` mặc định giữ nguyên nền cũ (`paperMode=undefined`).
 */
export function resolvePaperBgConfig(
  themeId?: string,
  rawNen: string | undefined = process.env.TN_NEN,
  rawStrength: string | undefined = process.env.TN_NEN_STRENGTH,
  rawTexture: string | undefined = process.env.TN_NEN_TAM,
  rawLight: string | undefined = process.env.TN_NEN_SANG,
  rawTone: string | undefined = process.env.TN_NEN_MAU,
  rawInk: string | undefined = process.env.TN_MUC,
  rawFont: string | undefined = process.env.TN_CHU_FONT,
  rawSizeMode: string | undefined = process.env.TN_CHU_CO,
  cupId?: string
): PaperBgConfig {
  const quoteFont = normalizeQuoteFont(rawFont);
  const quoteSizeMode = normalizeQuoteSizeMode(rawSizeMode);
  const nenNorm = (rawNen ?? '').trim().toLowerCase();
  if (nenNorm === 'cu') {
    return {
      paperMode: undefined,
      paperStrength: 0.6,
      paperTexture: 'p5',
      paperLight: 'off',
      paperTone: 'xam',
      paperInk: 'off',
      quoteFont,
      quoteSizeMode,
    };
  }
  const isMinimalLight = !themeId || themeId === 'MINIMAL_LIGHT';
  const usePaper = nenNorm === 'giay' || (nenNorm === '' && isMinimalLight);
  if (!usePaper) {
    return {
      paperMode: undefined,
      paperStrength: 0.6,
      paperTexture: 'p5',
      paperLight: 'off',
      paperTone: 'xam',
      paperInk: 'off',
      quoteFont,
      quoteSizeMode,
    };
  }
  const strNorm = (rawStrength ?? '').trim().toLowerCase();
  let paperStrength = 0.6;
  if (strNorm === 'nhe') {
    paperStrength = 0.6;
  } else if (strNorm === 'vua') {
    paperStrength = 1.0;
  } else if (strNorm === 'dam') {
    paperStrength = 1.5;
  } else if (strNorm !== '') {
    const parsed = Number(strNorm);
    if (Number.isFinite(parsed) && parsed >= 0) {
      paperStrength = Math.min(2, parsed);
    }
  }
  const isLegacyCup = isLegacyPublishedCupId(cupId);
  const rawTexTrimmed = (rawTexture ?? '').trim();
  const defaultTexture: PaperTextureValue =
    isMinimalLight && !isLegacyCup ? 'ts' : 'p5';
  const paperTexture =
    rawTexTrimmed === ''
      ? defaultTexture
      : normalizePaperTexture(rawTexTrimmed, 'p5');
  const isTs = isTsPaperTexture(paperTexture);
  const lightNorm = (rawLight ?? '').trim().toLowerCase();
  const paperLight: 'off' | 'n3' | 'n5' = isTs
    ? 'off'
    : lightNorm === 'n3'
      ? 'n3'
      : lightNorm === 'n5'
        ? 'n5'
        : 'off';
  const toneNorm = (rawTone ?? '').trim().toLowerCase();
  const paperTone: 'xam' | 'am' | 'giua' = isTs
    ? 'xam'
    : toneNorm === 'am'
      ? 'am'
      : toneNorm === 'giua'
        ? 'giua'
        : 'xam';
  const paperInk: PaperInkMode = isTs ? normalizePaperInk(rawInk) : 'off';
  return {
    paperMode: 'giay',
    paperStrength,
    paperTexture,
    paperLight,
    paperTone,
    paperInk,
    quoteFont,
    quoteSizeMode,
  };
}

function syncCustomPaperIntoBundle(id: string): void {
  if (!cachedBundleLocation) return;
  const srcPng = path.resolve(CUSTOM_PAPER_DIR, `${id}.png`);
  if (!fs.existsSync(srcPng)) return;
  const bundleCustomDir = path.resolve(cachedBundleLocation, 'public/nen-giay/nen-rieng');
  fs.mkdirSync(bundleCustomDir, { recursive: true });
  fs.copyFileSync(srcPng, path.resolve(bundleCustomDir, `${id}.png`));
  const srcMuc = path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}.png`);
  const srcPrintMuc = path.resolve(CUSTOM_PAPER_MUC_DIR, `${id}-in.png`);
  if (fs.existsSync(srcMuc) || fs.existsSync(srcPrintMuc)) {
    const bundleMucDir = path.resolve(bundleCustomDir, 'muc');
    fs.mkdirSync(bundleMucDir, { recursive: true });
    if (fs.existsSync(srcMuc)) {
      fs.copyFileSync(srcMuc, path.resolve(bundleMucDir, `${id}.png`));
    }
    if (fs.existsSync(srcPrintMuc)) {
      fs.copyFileSync(srcPrintMuc, path.resolve(bundleMucDir, `${id}-in.png`));
    }
  }
}

export function resolvePaperCfgForRender(
  paperCfg: PaperBgConfig,
  cupId: string
): {
  paperCfg: PaperBgConfig;
  tsResolved: ResolvedTsPaperSheet | null;
} {
  if (paperCfg.paperMode !== 'giay' || !isTsPaperTexture(paperCfg.paperTexture)) {
    return { paperCfg, tsResolved: null };
  }
  const requestedCustomId = extractCustomPaperId(paperCfg.paperTexture);
  const availableCustomIds =
    requestedCustomId !== null ? getAvailableCustomPaperIds() : undefined;
  const tsResolved = resolveTsLibrarySheet(paperCfg.paperTexture, cupId, {
    availableCustomIds,
  });
  if (!tsResolved) {
    return { paperCfg, tsResolved: null };
  }
  if (requestedCustomId !== null && !tsResolved.isCustom) {
    return {
      paperCfg: {
        ...paperCfg,
        paperTexture: 'ts',
      },
      tsResolved,
    };
  }
  if (tsResolved.isCustom) {
    let nextInk = paperCfg.paperInk;
    if (nextInk !== 'off' && !ensureCustomPaperInkMask(tsResolved.sheetId)) {
      console.warn(
        `[nen-giay] ts:rieng:${tsResolved.sheetId} không có mặt nạ mực, dùng mực off`
      );
      nextInk = 'off';
    }
    syncCustomPaperIntoBundle(tsResolved.sheetId);
    return {
      paperCfg:
        nextInk === paperCfg.paperInk
          ? paperCfg
          : { ...paperCfg, paperInk: nextInk },
      tsResolved,
    };
  }
  return { paperCfg, tsResolved };
}

function warnKeepSizeOverflowIfNeeded(
  props: VideoInputProps,
  syncInfo: ReturnType<typeof computeTimelineSync>,
  paperCfg: PaperBgConfig,
  textStyle: QuoteTextStyleConfig
): void {
  if (paperCfg.quoteSizeMode !== 'giu') return;
  const activeSceneId = props.motion?.sceneId || props.motion?.archetype;
  const resolvedScript = resolveStageScript(
    activeSceneId,
    props.motion?.stageScript
  );
  const dna = resolveVisualDNA(props, resolvedScript);
  const geo = resolveLayoutGeometry(dna.layout, dna.brushOrientation);
  const maxAllowedHeight = geo.typographyMaxBottom - geo.typographyTop;
  const layout = computeQuoteTypographyLayout({
    segments: syncInfo.segmentTimings,
    isPoem: props.textFormat === 'POEM',
    fontSizeScale: props.fontSizeScale,
    keepFontSize: true,
    hasAuthor: (props.author ?? '').trim().length > 0,
    typographyMaxWidth: geo.typographyMaxWidth,
    maxAllowedHeight,
    serifStack: buildQuoteFontStack(paperCfg.quoteFont),
    textStyle,
  });
  if (layout.overflowBottomPx > 0) {
    console.warn(
      `[chu-co-giu] Chén ${props.id} vượt vùng an toàn đáy ~${layout.overflowBottomPx} px, cỡ chữ đang giữ (${layout.quoteFontSize}px) — vẫn xuất bình thường`
    );
  }
}

/**
 * TQ7/TQ8/TQ9 (25/11): Đọc biến môi trường `TN_CHU` (`cu` mặc định | `500` | `500s40`).
 * Không đặt, `cu` hoặc giá trị lạ => thân 400, pivot/bold 600, sàn thơ 38px; đặt `TN_CHU=500` để dùng bản đậm 500/700.
 */
export function resolveQuoteTextStyleEnv(
  rawChu: string | undefined = process.env.TN_CHU
): QuoteTextStyleConfig {
  return resolveQuoteTextStyleConfig(rawChu);
}

/**
 * TX1 (23/11): Đọc biến môi trường `TN_DUOI` (không đặt/`cu` = mặc định, số giây kẹp [1.5..5.0]).
 */
export function resolveDwellOverrideEnv(
  rawDuoi: string | undefined = process.env.TN_DUOI
): number | undefined {
  return resolveDwellOverrideSec(rawDuoi);
}

export function invalidateRemotionBundleCache(): void {
  cachedBundleLocation = null;
}

export function enqueueCupsForRender(
  cupIds: string[],
  rawPaperOverride?: unknown
): CupRecord[] {
  const cups = loadCups();
  const enqueued: CupRecord[] = [];
  const sanitizedOverride = sanitizePaperOverride(rawPaperOverride);

  for (const id of cupIds) {
    const cup = cups.find((c) => c.id === id);
    if (!cup || cup.shelved) continue;
    cup.status = 'queued';
    cup.progress = 0;
    cup.errorMessage = undefined;
    if (sanitizedOverride) {
      pendingPaperOverrideByCupId.set(id, sanitizedOverride);
    } else {
      pendingPaperOverrideByCupId.delete(id);
    }
    enqueued.push(cup);
    if (!pendingCupQueue.includes(id)) {
      pendingCupQueue.push(id);
    }
  }

  saveCups(cups);
  void processRenderQueue();
  return enqueued;
}

async function processRenderQueue(): Promise<void> {
  if (isWorkerRunning) return;
  isWorkerRunning = true;

  try {
    while (pendingCupQueue.length > 0) {
      const nextCupId = pendingCupQueue.shift()!;
      const queuedPaperOverride = pendingPaperOverrideByCupId.get(nextCupId);
      pendingPaperOverrideByCupId.delete(nextCupId);
      activeRenderPaperTexture = queuedPaperOverride?.texture
        ? String(queuedPaperOverride.texture)
        : null;
      const cups = loadCups();
      const target = cups.find((c) => c.id === nextCupId);
      if (!target) continue;

      try {
        if (!cachedBundleLocation) {
          updateCupInStore(nextCupId, (c) => ({
            ...c,
            status: 'bundling',
            progress: 5,
          }));
          cachedBundleLocation = await bundle({
            entryPoint: path.resolve(PROJECT_ROOT, 'src/index.ts'),
          });
        }

        const hydratedProps = hydrateFreshStageScriptForRender(
          VideoInputSchema.parse(target.props)
        );
        const normalizedProps = validateAndNormalizeVideoProps(hydratedProps);
        const dwellOverrideSec = resolveDwellOverrideEnv();
        console.log(formatDwellLogLine(process.env.TN_DUOI));
        const dwellProp: number | 'cu' =
          dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
        const timelineProps: VideoInputProps = {
          ...normalizedProps,
          dwellOverrideSec: dwellProp,
        };
        const syncInfo = computeTimelineSync(timelineProps);
        const syllableInfo = auditVietnameseSyllables(normalizedProps.segments);

        // Tổng hợp Audio theo 1 trong 3 chế độ + trộn/phát nhạc nền tuỳ chọn (TQ24, mặc định TẮT)
        const preparedAudio = prepareCupAudioAsset({ timelineProps, syncInfo });
        const {
          audioResult,
          audioFileName,
          wavBuf,
          hasMusicTrack,
          audioBitrate,
          resolvedTrackMeta,
        } = preparedAudio;
        const resolvedFoleyPivotStyle = audioResult.pivotStyle;

        fs.mkdirSync(PUBLIC_AUDIO_DIR, { recursive: true });
        fs.writeFileSync(path.resolve(PUBLIC_AUDIO_DIR, audioFileName), wavBuf);

        const bundleAudioDir = path.resolve(
          cachedBundleLocation,
          'public/audio'
        );
        fs.mkdirSync(bundleAudioDir, { recursive: true });
        fs.writeFileSync(path.resolve(bundleAudioDir, audioFileName), wavBuf);

        updateCupInStore(nextCupId, (c) => ({
          ...c,
          status: 'rendering',
          progress: 10,
          props: normalizedProps,
        }));

        const jobOutDir = path.resolve(OUTPUT_ROOT, normalizedProps.id);
        fs.mkdirSync(jobOutDir, { recursive: true });
        fs.mkdirSync(VIDEOS_EXPORT_DIR, { recursive: true });

        const grainBoost = resolveGrainBoost();
        const { paperCfg: rawPaperCfg, appliedOverride } =
          resolvePaperBgWithOverride(
            normalizedProps.themeId,
            queuedPaperOverride,
            normalizedProps.id
          );
        const { paperCfg, tsResolved: tsResolvedForLog } =
          resolvePaperCfgForRender(rawPaperCfg, normalizedProps.id);
        if (tsResolvedForLog) {
          console.log(
            `[nen-ts] ${normalizedProps.id} → ${
              tsResolvedForLog.isCustom
                ? `ts:rieng:${tsResolvedForLog.sheetId}`
                : `ts:${tsResolvedForLog.sheetId}`
            } (flipX=${tsResolvedForLog.flipX})`
          );
        }
        if (appliedOverride) {
          console.log(formatPaperOverrideLogLine(paperCfg, normalizedProps.id));
        }
        const textStyleCfg = resolveQuoteTextStyleEnv();
        console.log(formatQuoteTextStyleLogLine(process.env.TN_CHU));
        const quoteBlockAlign = resolveQuoteBlockAlignEnv();
        console.log(formatQuoteBlockAlignLogLine(quoteBlockAlign, normalizedProps.id));
        warnKeepSizeOverflowIfNeeded(
          normalizedProps,
          syncInfo,
          paperCfg,
          textStyleCfg
        );
        const renderInputProps: VideoInputProps = {
          ...normalizedProps,
          ...(grainBoost !== 1 ? { grainBoost } : {}),
          ...(paperCfg.paperMode
            ? {
                paperMode: paperCfg.paperMode,
                paperStrength: paperCfg.paperStrength,
                paperTexture: paperCfg.paperTexture,
                ...(paperCfg.paperLight !== 'off'
                  ? { paperLight: paperCfg.paperLight }
                  : {}),
                ...(paperCfg.paperTone !== 'xam'
                  ? { paperTone: paperCfg.paperTone }
                  : {}),
                ...(paperCfg.paperInk !== 'off'
                  ? { paperInk: paperCfg.paperInk }
                  : {}),
              }
            : {}),
          ...(paperCfg.quoteFont !== 'cu'
            ? { quoteFont: paperCfg.quoteFont }
            : {}),
          ...(paperCfg.quoteSizeMode === 'giu'
            ? { quoteSizeMode: 'giu' as const }
            : {}),
          quoteBlockAlign,
          ...(textStyleCfg.mode !== 'cu'
            ? { quoteTextStyle: textStyleCfg.mode }
            : {}),
          dwellOverrideSec: dwellProp,
        };

        const composition = await selectComposition({
          serveUrl: cachedBundleLocation,
          id: 'MinimalQuoteVideo',
          inputProps: renderInputProps,
        });

        const cupBaseName = formatCupBaseFileName(
          target.cupNumber || normalizedProps.id,
          normalizedProps.title
        );

        // TQ43: Tên file MP4 trả về "Chén XX - Title.mp4" (giữ " (nhac)" khi có nhạc nền); thông số nền giấy ghi vào metadata.json
        const paperSuffix =
          paperCfg.paperMode === 'giay' || appliedOverride
            ? formatPaperOverrideSuffix(paperCfg, normalizedProps.id)
            : undefined;
        const videoFileName = resolveCupExportFileName(
          target.cupNumber || normalizedProps.id,
          normalizedProps.title,
          { hasMusicTrack }
        );

        const videoOutPath = path.resolve(jobOutDir, videoFileName);
        const rawRenderTmpPath = path.resolve(jobOutDir, '.raw-render.mp4');
        const metaOutPath = path.resolve(jobOutDir, 'metadata.json');

        const h264Level = composition.fps > 30 ? '4.2' : '4.1';
        const isDarkTheme = isDarkThemePalette(normalizedProps.themeId);
        // TQ4: Mặc định hồ sơ `base` (CRF 19/20, 5M/10M, medium); đặt TN_EXPORT_PROFILE=hq để thử chất lượng cao
        const exportCfg = resolveExportProfileConfig(isDarkTheme);
        const targetCrf = exportCfg.crf;
        const maxRateStr = exportCfg.maxRateStr;
        const bufSizeStr = exportCfg.bufSizeStr;

        if (fs.existsSync(rawRenderTmpPath)) {
          fs.unlinkSync(rawRenderTmpPath);
        }

        await renderMedia({
          composition,
          serveUrl: cachedBundleLocation,
          codec: 'h264',
          imageFormat: 'png',
          pixelFormat: 'yuv420p',
          crf: targetCrf,
          encodingMaxRate: maxRateStr,
          encodingBufferSize: bufSizeStr,
          x264Preset: exportCfg.x264Preset,
          gopSize: composition.fps,
          colorSpace: 'bt709',
          audioCodec: 'aac',
          audioBitrate,
          sampleRate: 48000,
          enforceAudioTrack: true,
          ffmpegOverride: ({ args }) => {
            const encoderIdx = args.indexOf('libx264');
            if (encoderIdx === -1) return args;
            const next = [...args];
            const extraFlags: string[] = [];
            if (!next.includes('-profile:v')) {
              extraFlags.push('-profile:v', 'high');
            }
            if (!next.includes('-level:v') && !next.includes('-level')) {
              extraFlags.push('-level:v', h264Level);
            }
            if (!next.includes('-aq-mode')) {
              extraFlags.push('-aq-mode', '3', '-aq-strength', '1.08');
            }
            if (extraFlags.length > 0) {
              next.splice(encoderIdx + 1, 0, ...extraFlags);
            }
            return next;
          },
          outputLocation: rawRenderTmpPath,
          inputProps: renderInputProps,
          onProgress: ({ progress }) => {
            const pct = Math.min(95, Math.max(10, Math.round(10 + progress * 85)));
            updateCupInStore(nextCupId, (c) => ({
              ...c,
              status: 'rendering',
              progress: pct,
            }));
          },
        });

        // Hậu xử lý Remux siêu tốc (<80ms): Xóa sạch dấu vết Lavf / Remotion và đóng creation_time thực tế
        const { ffmpegBin, env: ffEnv } = resolveRemotionFfmpegBinaries();
        const creationIso = new Date()
          .toISOString()
          .replace(/\.\d{3}Z$/, 'Z');
        const remuxRes = spawnSync(
          ffmpegBin,
          [
            '-y',
            '-v',
            'error',
            '-i',
            rawRenderTmpPath,
            '-map',
            '0',
            '-c',
            'copy',
            '-map_metadata',
            '-1',
            '-fflags',
            '+bitexact',
            '-flags:v',
            '+bitexact',
            '-flags:a',
            '+bitexact',
            '-movflags',
            '+faststart',
            '-metadata',
            `creation_time=${creationIso}`,
            videoOutPath,
          ],
          { env: ffEnv, encoding: 'utf-8' }
        );
        if (remuxRes.status === 0 && fs.existsSync(videoOutPath)) {
          if (fs.existsSync(rawRenderTmpPath)) {
            fs.unlinkSync(rawRenderTmpPath);
          }
        } else {
          // Dự phòng an toàn nếu remux gặp lỗi bất ngờ
          fs.renameSync(rawRenderTmpPath, videoOutPath);
        }

        // Dọn các file cover PNG di sản hoặc MP4 cũ dư trong thư mục jobOutDir (không xoá bản (nhac).mp4 khi xuất bản sạch và ngược lại)
        if (!hasMusicTrack) {
          for (const existingFile of fs.readdirSync(jobOutDir)) {
            if (
              existingFile !== videoFileName &&
              existingFile !== 'metadata.json' &&
              !existingFile.endsWith(' (nhac).mp4') &&
              (existingFile.endsWith('-cover.png') || existingFile.endsWith('.mp4'))
            ) {
              try {
                fs.unlinkSync(path.resolve(jobOutDir, existingFile));
              } catch {
                // ignore cleanup error
              }
            }
          }
        }

        fs.copyFileSync(
          videoOutPath,
          path.resolve(VIDEOS_EXPORT_DIR, videoFileName)
        );

        const captionText = buildTraNguoiCaption(
          normalizedProps.id,
          normalizedProps
        );
        const activeSceneId =
          normalizedProps.motion.sceneId || normalizedProps.motion.archetype;
        const resolvedScript = resolveStageScript(
          activeSceneId,
          normalizedProps.motion.stageScript
        );
        const resolvedVisualDNA = resolveVisualDNA(normalizedProps, resolvedScript);
        const resolvedLayoutGeo = resolveLayoutGeometry(
          resolvedVisualDNA.layout,
          resolvedVisualDNA.brushOrientation
        );

        const metadata = {
          id: normalizedProps.id,
          cupBaseName,
          title: normalizedProps.title,
          textFormat: normalizedProps.textFormat,
          syllableCount: syllableInfo.count,
          syllableBand: syllableInfo.band,
          captionText,
          pivotWord: normalizedProps.pivotWord,
          pivotFrame: syncInfo.pivotFrame,
          recommendedCoverFrame: syncInfo.recommendedCoverFrame,
          recommendedCoverSeconds: Number(
            (syncInfo.recommendedCoverFrame / syncInfo.fps).toFixed(2)
          ),
          durationMode: normalizedProps.durationMode ?? 'FIXED',
          durationInFrames: syncInfo.durationInFrames,
          durationSeconds: Number(
            (syncInfo.durationInFrames / syncInfo.fps).toFixed(2)
          ),
          encodingSpec: {
            exportProfile: exportCfg.profile,
            resolution: `${composition.width}x${composition.height}`,
            fps: composition.fps,
            codec: `h264-high-L${h264Level}`,
            x264Preset: exportCfg.x264Preset,
            colorSpace: 'bt709',
            videoBitrate: `CRF ${targetCrf} (max ${maxRateStr}, buf ${bufSizeStr})`,
            audio: `aac-${audioBitrate}-48khz`,
            loudnessTarget:
              audioResult.audioMode === 'FOLEY_MASTER' || hasMusicTrack
                ? '-14.0 LUFS (-1.5 dBTP)'
                : audioResult.audioMode === 'PIVOT_ACCENT'
                  ? '-55 dBFS dither + Pivot Hit'
                  : 'Silent AAC 48kHz Stereo',
            audioMode: audioResult.audioMode,
            foleyPivotStyle: resolvedFoleyPivotStyle,
            foleyMasterWav: audioFileName,
            ...(resolvedTrackMeta
              ? {
                  trackFile: resolvedTrackMeta.trackFile,
                  trackStartSec: resolvedTrackMeta.trackStartSec,
                  trackGainDb: resolvedTrackMeta.trackGainDb,
                  trackMode: resolvedTrackMeta.trackMode,
                }
              : {}),
            backgroundMode: paperCfg.paperMode
              ? 'paper-static'
              : 'gradient-grain',
            ...(paperCfg.paperMode
              ? {
                  paperTexture: tsResolvedForLog
                    ? tsResolvedForLog.isCustom
                      ? (`ts:rieng:${tsResolvedForLog.sheetId}` as const)
                      : (`ts:${tsResolvedForLog.sheetId}` as const)
                    : paperCfg.paperTexture,
                  ...(tsResolvedForLog
                    ? tsResolvedForLog.isCustom
                      ? {
                          paperCustomFile: `${tsResolvedForLog.sheetId}.png`,
                          paperFlipX: false,
                        }
                      : {
                          paperLibrarySheet: tsResolvedForLog.sheetId,
                          paperFlipX: tsResolvedForLog.flipX,
                        }
                    : {}),
                  paperStrength: paperCfg.paperStrength,
                  ...(paperCfg.paperLight !== 'off'
                    ? { paperLight: paperCfg.paperLight }
                    : {}),
                  ...(paperCfg.paperTone !== 'xam'
                    ? { paperTone: paperCfg.paperTone }
                    : {}),
                  ...(paperCfg.paperInk !== 'off'
                    ? { paperInk: paperCfg.paperInk }
                    : {}),
                }
              : {}),
            ...(paperCfg.quoteFont !== 'cu'
              ? { quoteFont: paperCfg.quoteFont }
              : {}),
            ...(paperCfg.quoteSizeMode === 'giu'
              ? { quoteSizeMode: paperCfg.quoteSizeMode }
              : {}),
            quoteBlockAlign,
            grainSource: paperCfg.paperMode
              ? 'static-paper-png'
              : 'engine-feTurbulence',
            grainBoost: paperCfg.paperMode ? 0 : grainBoost,
            metadataSanitized: remuxRes.status === 0,
            faststart: true,
            seamlessLoop: true,
          },
          sceneId: activeSceneId,
          themeId: normalizedProps.themeId,
          visualDNA: {
            isLegacyLocked: resolvedVisualDNA.isLegacyLocked,
            layout: resolvedVisualDNA.layout,
            lightingGobo: resolvedVisualDNA.lightingGobo,
            shotMode: resolvedVisualDNA.shotMode,
            pivotMechanic: resolvedVisualDNA.pivotMechanic,
            horizonOffsetPx: resolvedVisualDNA.horizonOffsetPx,
            forceSolidStyle: resolvedVisualDNA.forceSolidStyle,
            downgradedAsymmetricThird:
              resolvedVisualDNA.downgradedAsymmetricThird,
            typographyZoneY: [
              resolvedLayoutGeo.typographyTop,
              resolvedLayoutGeo.typographyMaxBottom,
            ],
            stageZoneY: [
              resolvedLayoutGeo.stageTop,
              resolvedLayoutGeo.stageTop + resolvedLayoutGeo.stageHeight,
            ],
          },
          ...(paperSuffix ? { paperSuffix } : {}),
          ...(tsResolvedForLog?.isCustom
            ? { paperCustomFile: `${tsResolvedForLog.sheetId}.png` }
            : {}),
          videoFile: videoFileName,
        };
        const autoCoverEnabled = isAutoCoverExportEnabled();
        if (fs.existsSync(metaOutPath)) {
          try {
            const existingMeta = JSON.parse(
              fs.readFileSync(metaOutPath, 'utf-8')
            ) as Record<string, unknown>;
            if (typeof existingMeta.coverFile === 'string') {
              (metadata as Record<string, unknown>).coverFile =
                existingMeta.coverFile;
            }
            if (typeof existingMeta.coverStyle === 'string') {
              (metadata as Record<string, unknown>).coverStyle =
                existingMeta.coverStyle;
            }
            if (typeof existingMeta.coverFrame === 'number') {
              (metadata as Record<string, unknown>).coverFrame =
                existingMeta.coverFrame;
            }
            if (typeof existingMeta.coverContrastRatio === 'number') {
              (metadata as Record<string, unknown>).coverContrastRatio =
                existingMeta.coverContrastRatio;
            }
            if (typeof existingMeta.coverFootY === 'number') {
              (metadata as Record<string, unknown>).coverFootY =
                existingMeta.coverFootY;
            }
            if (existingMeta.coverSafeZone !== undefined) {
              (metadata as Record<string, unknown>).coverSafeZone =
                existingMeta.coverSafeZone;
            }
            if (!autoCoverEnabled && typeof existingMeta.coverError === 'string') {
              (metadata as Record<string, unknown>).coverError =
                existingMeta.coverError;
            }
          } catch {
            // ignore corrupted prior metadata
          }
        }
        fs.writeFileSync(metaOutPath, JSON.stringify(metadata, null, 2), 'utf-8');

        // TQ41 + TQ50: Tự xuất ảnh bìa độc lập sau khi MP4 đã hoàn tất (`sach` khi nền là `ts:b1`, còn lại `nhan`); lỗi bìa KHÔNG làm hỏng video.
        if (autoCoverEnabled) {
          const coverStartMs = Date.now();
          const autoCoverStyle = resolveDefaultCoverStyleForTexture(
            paperCfg.paperTexture
          );
          try {
            const coverRes = await renderCupCoverToFile({
              cupId: nextCupId,
              coverStyle: autoCoverStyle,
              ...(queuedPaperOverride ? { paperOverride: queuedPaperOverride } : {}),
            });
            const coverElapsedMs = Date.now() - coverStartMs;
            console.log(
              `[RenderQueue] Tự xuất bìa ${coverRes.coverFile} (style=${coverRes.coverStyle}${autoCoverStyle === 'sach' ? ' (nen b1)' : ''}, F${coverRes.coverFrame}${typeof coverRes.contrastRatio === 'number' ? `, contrast=${coverRes.contrastRatio}:1` : ''}${typeof coverRes.footScreenY === 'number' ? `, footY=${coverRes.footScreenY}px` : ''}) trong ${coverElapsedMs}ms`
            );
          } catch (coverErr: unknown) {
            const coverErrMsg =
              coverErr instanceof Error ? coverErr.message : String(coverErr);
            const coverElapsedMs = Date.now() - coverStartMs;
            console.warn(
              `[RenderQueue] Lỗi tự xuất bìa cho ${nextCupId} (${coverElapsedMs}ms) — video vẫn hoàn tất: ${coverErrMsg}`
            );
            try {
              const currentMeta = fs.existsSync(metaOutPath)
                ? (JSON.parse(
                    fs.readFileSync(metaOutPath, 'utf-8')
                  ) as Record<string, unknown>)
                : { ...metadata };
              delete currentMeta.coverFile;
              delete currentMeta.coverStyle;
              delete currentMeta.coverFrame;
              delete currentMeta.coverFootY;
              delete currentMeta.coverContrastRatio;
              delete currentMeta.coverSafeZone;
              currentMeta.coverError = coverErrMsg;
              fs.writeFileSync(
                metaOutPath,
                JSON.stringify(currentMeta, null, 2),
                'utf-8'
              );
            } catch {
              // không để lỗi ghi metadata bìa ảnh hưởng trạng thái video
            }
          }
        } else {
          console.log(
            `[RenderQueue] Bỏ qua tự xuất bìa (TN_BIA=off) cho ${nextCupId}`
          );
        }

        incrementSceneUsage(activeSceneId);

        const ts = Date.now();
        updateCupInStore(nextCupId, (c) => {
          const {
            seoFileName: _omitSeoName,
            seoVideoUrl: _omitSeoUrl,
            thumbUrl: _omitThumb,
            ...restCup
          } = c;
          return {
            ...restCup,
            status: 'completed',
            progress: 100,
            captionText,
            videoUrl: `/output/${normalizedProps.id}/${encodeURIComponent(videoFileName)}?v=${ts}`,
          };
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[RenderQueue] Lỗi khi xuất ${nextCupId}:`, msg);
        updateCupInStore(nextCupId, (c) => ({
          ...c,
          status: 'failed',
          errorMessage: msg,
        }));
      }
    }
  } finally {
    activeRenderPaperTexture = null;
    isWorkerRunning = false;
  }
}

/**
 * TQ1/TQ2/TQ4: Xuất thử 1 Chén ra file MP4 riêng theo `TN_EXPORT_PROFILE` (mặc định `base`, hoặc `hq`)
 * và `TN_GRAIN_BOOST` (mặc định `1`) qua đúng pipeline renderMedia + ffmpegOverride + remux của processRenderQueue,
 * KHÔNG ghi đè video xuất chính, KHÔNG đổi trạng thái Chén trong data/cups/, KHÔNG chạm Airtable.
 */
export async function renderCupWithProfileToFile(params: {
  cupId: string;
  outVideoPath: string;
  outMetaPath?: string;
  bgmOverride?: Partial<VideoInputProps['bgm']>;
  paperOverride?: PaperTestOverride;
  quoteBlockAlign?: QuoteBlockAlignMode;
}): Promise<{
  videoPath: string;
  encodingSpec: Record<string, unknown>;
  durationSeconds: number;
  durationInFrames: number;
}> {
  const cups = loadCups();
  const target = cups.find((c) => c.id === params.cupId);
  if (!target) {
    throw new Error(`Không tìm thấy Chén "${params.cupId}"`);
  }

  if (!cachedBundleLocation) {
    cachedBundleLocation = await bundle({
      entryPoint: path.resolve(PROJECT_ROOT, 'src/index.ts'),
    });
  }

  const parsedRaw = VideoInputSchema.parse(target.props);
  const mergedBgmProps: VideoInputProps = params.bgmOverride
    ? {
        ...parsedRaw,
        bgm: {
          ...parsedRaw.bgm,
          ...params.bgmOverride,
        },
      }
    : parsedRaw;
  const hydratedProps = hydrateFreshStageScriptForRender(mergedBgmProps);
  const normalizedProps = validateAndNormalizeVideoProps(hydratedProps);
  const dwellOverrideSec = resolveDwellOverrideEnv();
  console.log(formatDwellLogLine(process.env.TN_DUOI));
  const dwellProp: number | 'cu' =
    dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
  const timelineProps: VideoInputProps = {
    ...normalizedProps,
    dwellOverrideSec: dwellProp,
  };
  const syncInfo = computeTimelineSync(timelineProps);
  const {
    audioResult,
    audioFileName,
    wavBuf,
    hasMusicTrack,
    audioBitrate,
    resolvedTrackMeta,
  } = prepareCupAudioAsset({ timelineProps, syncInfo });

  fs.mkdirSync(PUBLIC_AUDIO_DIR, { recursive: true });
  fs.writeFileSync(path.resolve(PUBLIC_AUDIO_DIR, audioFileName), wavBuf);
  const bundleAudioDir = path.resolve(cachedBundleLocation, 'public/audio');
  fs.mkdirSync(bundleAudioDir, { recursive: true });
  fs.writeFileSync(path.resolve(bundleAudioDir, audioFileName), wavBuf);

  const grainBoost = resolveGrainBoost();
  const { paperCfg: rawPaperCfg } = resolvePaperBgWithOverride(
    normalizedProps.themeId,
    params.paperOverride,
    normalizedProps.id
  );
  const { paperCfg, tsResolved: tsResolvedForLog } =
    resolvePaperCfgForRender(rawPaperCfg, normalizedProps.id);
  if (tsResolvedForLog) {
    console.log(
      `[nen-ts] ${normalizedProps.id} → ${
        tsResolvedForLog.isCustom
          ? `ts:rieng:${tsResolvedForLog.sheetId}`
          : `ts:${tsResolvedForLog.sheetId}`
      } (flipX=${tsResolvedForLog.flipX})`
    );
  }
  const textStyleCfg = resolveQuoteTextStyleEnv();
  console.log(formatQuoteTextStyleLogLine(process.env.TN_CHU));
  const quoteBlockAlign = params.quoteBlockAlign ?? resolveQuoteBlockAlignEnv();
  console.log(formatQuoteBlockAlignLogLine(quoteBlockAlign, normalizedProps.id));
  warnKeepSizeOverflowIfNeeded(
    normalizedProps,
    syncInfo,
    paperCfg,
    textStyleCfg
  );
  const renderInputProps: VideoInputProps = {
    ...normalizedProps,
    ...(grainBoost !== 1 ? { grainBoost } : {}),
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off'
            ? { paperLight: paperCfg.paperLight }
            : {}),
          ...(paperCfg.paperTone !== 'xam'
            ? { paperTone: paperCfg.paperTone }
            : {}),
          ...(paperCfg.paperInk !== 'off'
            ? { paperInk: paperCfg.paperInk }
            : {}),
        }
      : {}),
    ...(paperCfg.quoteFont !== 'cu'
      ? { quoteFont: paperCfg.quoteFont }
      : {}),
    ...(paperCfg.quoteSizeMode === 'giu'
      ? { quoteSizeMode: 'giu' as const }
      : {}),
    quoteBlockAlign,
    ...(textStyleCfg.mode !== 'cu'
      ? { quoteTextStyle: textStyleCfg.mode }
      : {}),
    dwellOverrideSec: dwellProp,
  };

  const composition = await selectComposition({
    serveUrl: cachedBundleLocation,
    id: 'MinimalQuoteVideo',
    inputProps: renderInputProps,
  });

  const outDir = path.dirname(params.outVideoPath);
  fs.mkdirSync(outDir, { recursive: true });
  const rawRenderTmpPath = path.resolve(
    outDir,
    `.raw-${path.basename(params.outVideoPath)}`
  );
  if (fs.existsSync(rawRenderTmpPath)) {
    fs.unlinkSync(rawRenderTmpPath);
  }

  const h264Level = composition.fps > 30 ? '4.2' : '4.1';
  const isDarkTheme = isDarkThemePalette(normalizedProps.themeId);
  const exportCfg = resolveExportProfileConfig(isDarkTheme);

  await renderMedia({
    composition,
    serveUrl: cachedBundleLocation,
    codec: 'h264',
    imageFormat: 'png',
    pixelFormat: 'yuv420p',
    crf: exportCfg.crf,
    encodingMaxRate: exportCfg.maxRateStr,
    encodingBufferSize: exportCfg.bufSizeStr,
    x264Preset: exportCfg.x264Preset,
    gopSize: composition.fps,
    colorSpace: 'bt709',
    audioCodec: 'aac',
    audioBitrate,
    sampleRate: 48000,
    enforceAudioTrack: true,
    ffmpegOverride: ({ args }) => {
      const encoderIdx = args.indexOf('libx264');
      if (encoderIdx === -1) return args;
      const next = [...args];
      const extraFlags: string[] = [];
      if (!next.includes('-profile:v')) {
        extraFlags.push('-profile:v', 'high');
      }
      if (!next.includes('-level:v') && !next.includes('-level')) {
        extraFlags.push('-level:v', h264Level);
      }
      if (!next.includes('-aq-mode')) {
        extraFlags.push('-aq-mode', '3', '-aq-strength', '1.08');
      }
      if (extraFlags.length > 0) {
        next.splice(encoderIdx + 1, 0, ...extraFlags);
      }
      return next;
    },
    outputLocation: rawRenderTmpPath,
    inputProps: renderInputProps,
  });

  const { ffmpegBin, env: ffEnv } = resolveRemotionFfmpegBinaries();
  const creationIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const remuxRes = spawnSync(
    ffmpegBin,
    [
      '-y',
      '-v',
      'error',
      '-i',
      rawRenderTmpPath,
      '-map',
      '0',
      '-c',
      'copy',
      '-map_metadata',
      '-1',
      '-fflags',
      '+bitexact',
      '-flags:v',
      '+bitexact',
      '-flags:a',
      '+bitexact',
      '-movflags',
      '+faststart',
      '-metadata',
      `creation_time=${creationIso}`,
      params.outVideoPath,
    ],
    { env: ffEnv, encoding: 'utf-8' }
  );
  if (remuxRes.status === 0 && fs.existsSync(params.outVideoPath)) {
    if (fs.existsSync(rawRenderTmpPath)) fs.unlinkSync(rawRenderTmpPath);
  } else {
    fs.renameSync(rawRenderTmpPath, params.outVideoPath);
  }

  const encodingSpec: Record<string, unknown> = {
    exportProfile: exportCfg.profile,
    resolution: `${composition.width}x${composition.height}`,
    fps: composition.fps,
    codec: `h264-high-L${h264Level}`,
    x264Preset: exportCfg.x264Preset,
    colorSpace: 'bt709',
    videoBitrate: `CRF ${exportCfg.crf} (max ${exportCfg.maxRateStr}, buf ${exportCfg.bufSizeStr})`,
    audio: `aac-${audioBitrate}-48khz`,
    audioMode: audioResult.audioMode,
    ...(hasMusicTrack && resolvedTrackMeta
      ? {
          trackFile: resolvedTrackMeta.trackFile,
          trackStartSec: resolvedTrackMeta.trackStartSec,
          trackGainDb: resolvedTrackMeta.trackGainDb,
          trackMode: resolvedTrackMeta.trackMode,
        }
      : {}),
    backgroundMode: paperCfg.paperMode ? 'paper-static' : 'gradient-grain',
    ...(paperCfg.paperMode
      ? {
          paperTexture: tsResolvedForLog
            ? tsResolvedForLog.isCustom
              ? (`ts:rieng:${tsResolvedForLog.sheetId}` as const)
              : (`ts:${tsResolvedForLog.sheetId}` as const)
            : paperCfg.paperTexture,
          ...(tsResolvedForLog
            ? tsResolvedForLog.isCustom
              ? {
                  paperCustomFile: `${tsResolvedForLog.sheetId}.png`,
                  paperFlipX: false,
                }
              : {
                  paperLibrarySheet: tsResolvedForLog.sheetId,
                  paperFlipX: tsResolvedForLog.flipX,
                }
            : {}),
          paperStrength: paperCfg.paperStrength,
          ...(paperCfg.paperLight !== 'off'
            ? { paperLight: paperCfg.paperLight }
            : {}),
          ...(paperCfg.paperTone !== 'xam'
            ? { paperTone: paperCfg.paperTone }
            : {}),
          ...(paperCfg.paperInk !== 'off'
            ? { paperInk: paperCfg.paperInk }
            : {}),
        }
      : {}),
    ...(paperCfg.quoteFont !== 'cu'
      ? { quoteFont: paperCfg.quoteFont }
      : {}),
    ...(paperCfg.quoteSizeMode === 'giu'
      ? { quoteSizeMode: paperCfg.quoteSizeMode }
      : {}),
    quoteBlockAlign,
    grainSource: paperCfg.paperMode
      ? 'static-paper-png'
      : 'engine-feTurbulence',
    grainBoost: paperCfg.paperMode ? 0 : grainBoost,
    quoteTextStyle: textStyleCfg.mode,
    ...(dwellOverrideSec !== undefined ? { dwellOverrideSec } : {}),
    metadataSanitized: remuxRes.status === 0,
    faststart: true,
    seamlessLoop: true,
  };

  const paperSuffix =
    paperCfg.paperMode === 'giay' || params.paperOverride
      ? formatPaperOverrideSuffix(paperCfg, normalizedProps.id)
      : undefined;

  if (params.outMetaPath) {
    fs.mkdirSync(path.dirname(params.outMetaPath), { recursive: true });
    fs.writeFileSync(
      params.outMetaPath,
      JSON.stringify(
        {
          id: normalizedProps.id,
          title: normalizedProps.title,
          themeId: normalizedProps.themeId,
          durationInFrames: syncInfo.durationInFrames,
          durationSeconds: Number((syncInfo.durationInFrames / syncInfo.fps).toFixed(2)),
          encodingSpec,
          ...(paperSuffix ? { paperSuffix } : {}),
          ...(tsResolvedForLog?.isCustom
            ? { paperCustomFile: `${tsResolvedForLog.sheetId}.png` }
            : {}),
          videoFile: path.basename(params.outVideoPath),
        },
        null,
        2
      ) + '\n',
      'utf-8'
    );
  }

  return {
    videoPath: params.outVideoPath,
    encodingSpec,
    durationSeconds: Number((syncInfo.durationInFrames / syncInfo.fps).toFixed(2)),
    durationInFrames: syncInfo.durationInFrames,
  };
}

export function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function rgbRelativeLuminance(r: number, g: number, b: number): number {
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function hexRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.05;
  return rgbRelativeLuminance(
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  );
}

export function computeWcagContrastRatio(lumA: number, lumB: number): number {
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

function measureTitleContrastOnPng(
  pngPath: string,
  titleBBox: { x0: number; y0: number; x1: number; y1: number },
  foregroundHex: string
): number | undefined {
  try {
    const { ffmpegBin, env: ffEnv } = resolveRemotionFfmpegBinaries();
    const rawRes = spawnSync(
      ffmpegBin,
      ['-v', 'error', '-i', pngPath, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { env: ffEnv, maxBuffer: 1080 * 1920 * 3 + 2 * 1024 * 1024 }
    );
    const buf = rawRes.stdout as Buffer;
    if (!Buffer.isBuffer(buf) || buf.length < 1080 * 1920 * 3) {
      return undefined;
    }

    const fgLum = hexRelativeLuminance(foregroundHex);
    const x0 = Math.max(0, Math.min(1079, Math.floor(titleBBox.x0)));
    const x1 = Math.max(x0 + 1, Math.min(1080, Math.ceil(titleBBox.x1)));
    const y0 = Math.max(0, Math.min(1919, Math.floor(titleBBox.y0)));
    const y1 = Math.max(y0 + 1, Math.min(1920, Math.ceil(titleBBox.y1)));

    const lums: number[] = [];
    for (let y = y0; y < y1; y += 3) {
      for (let x = x0; x < x1; x += 3) {
        const o = (y * 1080 + x) * 3;
        lums.push(rgbRelativeLuminance(buf[o], buf[o + 1], buf[o + 2]));
      }
    }
    if (lums.length === 0) return undefined;
    lums.sort((a, b) => a - b);
    // Loại trừ pixel nét chữ bằng cách lấy phần vị phía nền (sáng hơn nếu chữ tối, tối hơn nếu chữ sáng)
    const pctIdx =
      fgLum < 0.35
        ? Math.min(lums.length - 1, Math.floor(lums.length * 0.65))
        : Math.max(0, Math.floor(lums.length * 0.35));
    const bgLum = lums[pctIdx];
    const ratio = computeWcagContrastRatio(fgLum, bgLum);
    return Number(ratio.toFixed(2));
  } catch {
    return undefined;
  }
}

/**
 * TQ25 + TQ26 + TQ43: Kết xuất Ảnh Bìa riêng (mặc định kiểu `'nhan'` nhãn hộp trà; hoặc `'lon'` TQ25)
 * ra `Chén XX - Title.png` tại `output/<cupId>/` và `videos/bia/`, cập nhật `metadata.json`.
 */
export async function renderCupCoverToFile(params: {
  cupId: string;
  coverStyle?: CoverStyleId;
  coverFrame?: number;
  coverLabelWeight?: 300 | 400;
  titleOverride?: string;
  quoteFontOverride?: QuoteFontId;
  paperOverride?: PaperTestOverride;
  forceRebuildBundle?: boolean;
}): Promise<{
  cupId: string;
  coverStyle: CoverStyleId;
  coverFile: string;
  coverUrl: string;
  pngPath: string;
  videosBiaPath: string;
  metadataPath: string;
  coverFrame: number;
  pivotFrame: number;
  footScreenY?: number;
  contrastRatio?: number;
  warnings: string[];
  layout: ComputedCoverLayout;
}> {
  const cups = loadCups();
  const target = cups.find((c) => c.id === params.cupId);
  if (!target) {
    const err = new Error(`Không tìm thấy Chén "${params.cupId}"`);
    (err as { statusCode?: number }).statusCode = 404;
    throw err;
  }

  const parsedRaw = VideoInputSchema.parse(target.props);
  const hydratedProps = hydrateFreshStageScriptForRender(parsedRaw);
  const normalizedProps = validateAndNormalizeVideoProps(hydratedProps);
  const dwellOverrideSec = resolveDwellOverrideEnv();
  const dwellProp: number | 'cu' =
    dwellOverrideSec === undefined ? 'cu' : dwellOverrideSec;
  const rawPaperCfg = resolvePaperBgConfig(
    normalizedProps.themeId,
    params.paperOverride ? 'giay' : undefined,
    undefined,
    params.paperOverride?.texture,
    params.paperOverride?.light,
    params.paperOverride?.tone,
    params.paperOverride?.muc,
    params.paperOverride?.font,
    params.paperOverride?.co,
    normalizedProps.id
  );
  const { paperCfg } = resolvePaperCfgForRender(rawPaperCfg, normalizedProps.id);
  const hasExplicitStyle =
    params.coverStyle !== undefined || normalizedProps.coverStyle !== undefined;
  const activeCoverStyle = hasExplicitStyle
    ? normalizeCoverStyle(params.coverStyle ?? normalizedProps.coverStyle)
    : resolveDefaultCoverStyleForTexture(paperCfg.paperTexture);

  const effectiveProps: VideoInputProps = {
    ...normalizedProps,
    ...(params.titleOverride !== undefined
      ? { title: params.titleOverride }
      : {}),
    ...(params.coverFrame !== undefined
      ? { coverFrame: params.coverFrame }
      : {}),
    dwellOverrideSec: dwellProp,
    coverMode: true,
    coverStyle: activeCoverStyle,
  };

  const syncInfo = computeTimelineSync(effectiveProps);
  const activeSceneId =
    effectiveProps.motion.sceneId || effectiveProps.motion.archetype;
  const resolvedScript = resolveStageScript(
    activeSceneId,
    effectiveProps.motion.stageScript
  );
  const visualDNA = resolveVisualDNA(effectiveProps, resolvedScript);
  const activeQuoteFont: QuoteFontId =
    params.quoteFontOverride ??
    (paperCfg.quoteFont !== 'cu'
      ? paperCfg.quoteFont
      : normalizeQuoteFont(effectiveProps.quoteFont));

  const coverFrameInfo = resolveCoverFrame(effectiveProps, syncInfo);
  const layout = computeCoverLayout({
    props: effectiveProps,
    sync: syncInfo,
    script: resolvedScript,
    visualDNA,
    coverFrame: coverFrameInfo.frame,
    quoteFontId: activeQuoteFont,
    coverStyle: activeCoverStyle,
  });

  const preValidation = validateCoverLayout(layout, coverFrameInfo);
  if (!preValidation.valid) {
    const err = new Error(preValidation.errors.join(' '));
    (err as { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (!cachedBundleLocation || params.forceRebuildBundle) {
    cachedBundleLocation = await bundle({
      entryPoint: path.resolve(PROJECT_ROOT, 'src/index.ts'),
    });
  }

  const renderInputProps: VideoInputProps = {
    ...effectiveProps,
    coverMode: true,
    coverStyle: activeCoverStyle,
    coverFrame: coverFrameInfo.frame,
    ...(params.coverLabelWeight !== undefined
      ? { coverLabelWeight: params.coverLabelWeight }
      : {}),
    ...(paperCfg.paperMode
      ? {
          paperMode: paperCfg.paperMode,
          paperStrength: paperCfg.paperStrength,
          paperTexture: paperCfg.paperTexture,
          ...(paperCfg.paperLight !== 'off'
            ? { paperLight: paperCfg.paperLight }
            : {}),
          ...(paperCfg.paperTone !== 'xam'
            ? { paperTone: paperCfg.paperTone }
            : {}),
          ...(paperCfg.paperInk !== 'off'
            ? { paperInk: paperCfg.paperInk }
            : {}),
        }
      : {}),
    ...(activeQuoteFont !== 'cu' ? { quoteFont: activeQuoteFont } : {}),
  };

  const composition = await selectComposition({
    serveUrl: cachedBundleLocation,
    id: 'MinimalQuoteVideo',
    inputProps: renderInputProps,
  });

  const cupIdentity = target.cupNumber || effectiveProps.id || params.cupId;
  const numMatch = cupIdentity.match(/\d+/);
  const cupNo = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '01';
  const legacyBiaFile = `chen-${cupNo}-bia.png`;
  const coverFile = resolveCupCoverFileName(cupIdentity, effectiveProps.title);

  const jobOutDir = path.resolve(OUTPUT_ROOT, effectiveProps.id || params.cupId);
  fs.mkdirSync(jobOutDir, { recursive: true });
  fs.mkdirSync(VIDEOS_BIA_DIR, { recursive: true });

  const pngPath = path.resolve(jobOutDir, coverFile);
  const videosBiaPath = path.resolve(VIDEOS_BIA_DIR, coverFile);

  await renderStill({
    composition,
    serveUrl: cachedBundleLocation,
    inputProps: renderInputProps,
    frame: coverFrameInfo.frame,
    imageFormat: 'png',
    output: pngPath,
  });

  // Dọn file -cover.png di sản và chen-XX-bia.png cũ của đúng Chén này trong jobOutDir (TQ43)
  for (const existingFile of fs.readdirSync(jobOutDir)) {
    if (
      existingFile !== coverFile &&
      (existingFile.endsWith('-cover.png') || existingFile === legacyBiaFile)
    ) {
      try {
        fs.unlinkSync(path.resolve(jobOutDir, existingFile));
      } catch {
        // ignore cleanup error
      }
    }
  }

  fs.copyFileSync(pngPath, videosBiaPath);

  // Dọn chen-XX-bia.png cũ của đúng Chén này trong videos/bia/ (không đụng Chén khác)
  const legacyVideosBiaPath = path.resolve(VIDEOS_BIA_DIR, legacyBiaFile);
  if (legacyBiaFile !== coverFile && fs.existsSync(legacyVideosBiaPath)) {
    try {
      fs.unlinkSync(legacyVideosBiaPath);
    } catch {
      // ignore cleanup error
    }
  }

  const pal = THEME_PALETTES[effectiveProps.themeId] ?? THEME_PALETTES.MINIMAL_LIGHT;
  const isDark = isDarkThemePalette(pal.id);
  const isMepInk =
    paperCfg.paperMode === 'giay' &&
    paperCfg.paperInk === 'mep' &&
    pal.id === 'MINIMAL_LIGHT';
  const isPrintInk =
    paperCfg.paperMode === 'giay' &&
    paperCfg.paperInk === 'in' &&
    pal.id === 'MINIMAL_LIGHT';
  const titleFgHex =
    activeCoverStyle === 'nhan'
      ? isDark
        ? pal.inkPrimary
        : isPrintInk
          ? '#241F1B'
          : isMepInk
            ? '#211912'
            : COVER_NHAN_LAYOUT.frame.lightInk
      : isPrintInk && pal.id === 'MINIMAL_LIGHT'
        ? '#241F1B'
        : isMepInk && pal.id === 'MINIMAL_LIGHT'
          ? '#211912'
          : pal.inkPrimary;
  const contrastRatio = measureTitleContrastOnPng(
    pngPath,
    layout.title.bbox,
    titleFgHex
  );
  const finalValidation = validateCoverLayout(layout, coverFrameInfo, contrastRatio);
  if (finalValidation.warnings.length > 0) {
    for (const w of finalValidation.warnings) {
      console.warn(`[xuat-bia:${effectiveProps.id}] ${w}`);
    }
  }
  console.log(
    `[xuat-bia] ${coverFile} style=${activeCoverStyle}${
      activeCoverStyle === 'sach' && paperCfg.paperTexture === 'ts:b1'
        ? ' (nen b1)'
        : ''
    }`
  );

  const metaOutPath = path.resolve(jobOutDir, 'metadata.json');
  let existingMeta: Record<string, unknown> = {};
  if (fs.existsSync(metaOutPath)) {
    try {
      existingMeta = JSON.parse(
        fs.readFileSync(metaOutPath, 'utf-8')
      ) as Record<string, unknown>;
    } catch {
      existingMeta = {};
    }
  }
  const coverSafeZone = {
    ...layout.safeZone34,
    safeZone11: layout.safeZone11,
  };
  const { coverError: _omitCoverError, ...existingWithoutCoverError } =
    existingMeta;
  const nextMeta = {
    ...existingWithoutCoverError,
    id: effectiveProps.id,
    title: layout.titleText,
    coverStyle: activeCoverStyle,
    coverFile,
    coverFrame: coverFrameInfo.frame,
    ...(typeof layout.footScreenY === 'number'
      ? { coverFootY: layout.footScreenY }
      : {}),
    ...(typeof contrastRatio === 'number'
      ? { coverContrastRatio: contrastRatio }
      : {}),
    coverSafeZone,
  };
  fs.writeFileSync(
    metaOutPath,
    JSON.stringify(nextMeta, null, 2) + '\n',
    'utf-8'
  );

  return {
    cupId: effectiveProps.id,
    coverStyle: activeCoverStyle,
    coverFile,
    coverUrl: `/output/${effectiveProps.id}/${encodeURIComponent(coverFile)}?v=${Date.now()}`,
    pngPath,
    videosBiaPath,
    metadataPath: metaOutPath,
    coverFrame: coverFrameInfo.frame,
    pivotFrame: coverFrameInfo.pivotFrame,
    ...(typeof layout.footScreenY === 'number'
      ? { footScreenY: layout.footScreenY }
      : {}),
    ...(typeof contrastRatio === 'number' ? { contrastRatio } : {}),
    warnings: finalValidation.warnings,
    layout,
  };
}
