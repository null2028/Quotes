import {
  AirtableFieldMeta,
  AirtableRecordItem,
  AirtableWorkspaceCache,
  CauDaChotMeta,
  CauDaChotRecord,
  CupAirtableTrackMeta,
  CupPublishStatus,
  CupRecord,
  PublishSlot,
  TnMetrics,
} from './types';
import { VideoInputProps } from '../../src/schemas/videoSchema';
import { studioApi } from './api';
import {
  KIEU_MOI_LABELS,
  PUBLISH_SLOT_OPTIONS,
  SkillGioDang,
  SkillKieuMoi,
  computeTnScore,
  extractSkillPublishingFields,
  mapGioDangToPublishSlot,
  parsePublishSlot,
  resolveCupCaption,
} from '../../src/automation/captionBuilder';
import {
  formatCupBaseFileName,
} from '../../src/automation/fileNaming';
import {
  isLegacyPublishedCupId,
  LAYOUT_VARIANT_SHORT_LABELS,
  resolveVisualDNA,
} from '../../src/engine/visualDnaResolver';
import { resolveStageScript } from '../../src/stage/stageScriptRegistry';
import { isDarkThemePalette } from '../../src/theme/palettes';

export const AIRTABLE_PAT_KEY = 'tra_nguoi_airtable_pat';
export const DEFAULT_TRA_NGUOI_BASE_ID = 'app9rk1rYkbXuIi3e';
export const QUOTE_LIBRARY_TABLE_ID = 'tblNySzay61Opo3SL';
export const WORDPLAY_LAB_TABLE_ID = 'tblG0SqIZOVn5D2NJ';
export const TU_CHEN_TABLE_ID = 'tblUvm81GfyOYZ4jH';
export const CAU_DA_CHOT_TABLE_ID = 'tblnaZW59xuEqI1Ph';
export const TRACKER_TABLE_NAME = 'Tủ Chén & Lịch Đăng';

/** Field IDs chuẩn của bảng "Câu đã chốt" (tblnaZW59xuEqI1Ph) — luôn dùng Field ID, không dùng tên cột */
export const CAU_DA_CHOT_FIELDS = {
  tenBai: 'fldmtq73BJdaDVHF8',
  cau: 'fldhJlB3rmeJyBqFq',
  cumLat: 'fldfwSlazztIAQvam',
  vatDoGoiY: 'fldh6Zj49H9dyAbDH',
  loat: 'fldnd7uoNB9K4RCjU',
  mang: 'fldsmE04pfPsponwp',
  thuTuDang: 'fldvye5VHBFbg22pg',
  chen: 'fldBmDizG8WuZlDOP',
  tienDoChen: 'fld5fN6IsxA2cC1ZK',
  trangThaiCau: 'fldXS5oCeg43WPEmY', // KHÔNG ghi trong TK1; để tay
  // Các trường chỉ đọc phụ (ẩn trong mục "Chi tiết ▾")
  the: 'fldDQyc954ewGNzNq',
  vanCuoi: 'fldDS2L60a95KwL9y',
  dai: 'fldHz6iqMBNat2JV9',
  y: 'fldEueWqU7YFkMTk7',
  banLe: 'fldXTtt6z8qPKyBkm',
  ngayChot: 'fldETk7djIzkMZjIc',
  ghiChu: 'fldhXpiFO4SwRYBxB',
  // TK2: 4 trường phần đăng bài trên bảng Câu đã chốt
  caption: 'fldB29bRhmY25WmRP',
  hashtag: 'fldDB04iBPnth4gKt',
  binhLuanMoi: 'fldLJLwFnwXQadMOx',
  gioDang: 'fldRyukoHf3BL4YOm',
} as const;

/** Field IDs chuẩn của bảng "Tủ Chén" (tblUvm81GfyOYZ4jH) */
export const TU_CHEN_FIELDS = {
  cauDaChotLink: 'fldfxQCQlorNuBFHm',
  trangThaiChen: 'fldcsu1h5pMqa0sNv',
} as const;

const LS_TRACKER_TABLE_ID_KEY = 'tra_nguoi_cup_tracker_table_id_v1';
const LS_CUP_TRACK_MAP_KEY = 'tra_nguoi_cup_publish_track_map_v1';

export type PortfolioBucketId =
  | 'WORK_WORDPLAY'
  | 'CONTEMPLATIVE'
  | 'FLIRT_ADULT'
  | 'CLASSIC_LIT';

export interface PortfolioBucketStat {
  id: PortfolioBucketId;
  shortLabel: string;
  targetPct: number;
  actualPct: number;
  count: number;
  colorClass: string;
}

export interface ConsecutiveSomberNightWarning {
  cupA: string;
  cupB: string;
  moodA: string;
  moodB: string;
  message: string;
}

export interface VisualDnaSequenceWarning {
  code: 'CONSECUTIVE_LAYOUT' | 'MONOTONE_LIGHT_STREAK';
  cups: string[];
  message: string;
}

export const SLOT_OPTIONS = PUBLISH_SLOT_OPTIONS;

export const PUBLISH_STATUS_OPTIONS: Array<{
  value: CupPublishStatus;
  shortLabel: string;
  airtableChoice: string;
}> = [
  {
    value: 'draft',
    shortLabel: '📝 Nháp',
    airtableChoice: '📝 Bản nháp',
  },
  {
    value: 'rendered',
    shortLabel: '🎬 Đã xuất',
    airtableChoice: '🎬 Đã xuất MP4',
  },
  {
    value: 'scheduled',
    shortLabel: '⏳ Chờ đăng',
    airtableChoice: '⏳ Chờ đăng',
  },
  {
    value: 'published',
    shortLabel: '✅ Đã đăng',
    airtableChoice: '✅ Đã đăng TikTok',
  },
];

export const MOOD_PRESETS: string[] = [
  'Nhẹ nhàng',
  'Thả thính',
  'Tự trào',
  'Hoài niệm',
  'Suy tư',
  'Ấm áp',
  'Trầm buồn',
  'Hài hước',
  'Thi vị',
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

export function hasSavedAirtableToken(): boolean {
  return Boolean((window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim());
}

async function callAirtableProxy<T>(
  subPath: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`/airtable-api${subPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(
      'Chưa kết nối được cổng Airtable cục bộ. Hãy kiểm tra Trà Nguội.app đang mở.'
    );
  }
  if (!res.ok) {
    const errField = data.error as
      | { message?: string; type?: string }
      | string
      | undefined;
    const msg =
      typeof errField === 'string'
        ? errField
        : errField?.message || `HTTP ${res.status}`;
    throw new Error(`Airtable (${res.status}): ${msg}`);
  }
  return data as T;
}

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,…!?""''—\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let cachedWorkspaceData: AirtableWorkspaceCache | null | undefined = undefined;

export async function loadCachedAirtableWorkspace(
  forceReload = false
): Promise<AirtableWorkspaceCache | null> {
  if (!forceReload && cachedWorkspaceData !== undefined) {
    return cachedWorkspaceData;
  }
  try {
    const res = await studioApi.getAirtableCache();
    cachedWorkspaceData = res.cache;
    return res.cache;
  } catch {
    cachedWorkspaceData = null;
    return null;
  }
}

export function slotToAirtableChoice(slot: PublishSlot): string {
  return (
    SLOT_OPTIONS.find((s) => s.value === slot)?.airtableChoice ||
    '🌤️ Trưa–Chiều'
  );
}

export function airtableChoiceToSlot(raw: unknown): PublishSlot | undefined {
  return parsePublishSlot(raw);
}

export function statusToAirtableChoice(status: CupPublishStatus): string {
  return (
    PUBLISH_STATUS_OPTIONS.find((s) => s.value === status)?.airtableChoice ||
    '📝 Bản nháp'
  );
}

export function airtableChoiceToStatus(
  raw: unknown
): CupPublishStatus | undefined {
  const text = String(raw || '').trim();
  if (!text) return undefined;
  if (/đã đăng|published/i.test(text)) return 'published';
  if (/chờ đăng|scheduled/i.test(text)) return 'scheduled';
  if (/đã xuất|mp4|rendered/i.test(text)) return 'rendered';
  if (/nháp|draft/i.test(text)) return 'draft';
  return undefined;
}

export function getStoredCupTrackMap(): Record<string, CupAirtableTrackMeta> {
  return readLocalJson<Record<string, CupAirtableTrackMeta>>(
    LS_CUP_TRACK_MAP_KEY,
    {}
  );
}

export function saveStoredCupTrackMap(
  map: Record<string, CupAirtableTrackMeta>
): void {
  writeLocalJson(LS_CUP_TRACK_MAP_KEY, map);
}

export function inferCupDefaultSlotAndMood(
  cup: CupRecord,
  cache?: AirtableWorkspaceCache | null
): { slot: PublishSlot; mood: string } {
  const stored = getStoredCupTrackMap()[cup.id];
  let slot: PublishSlot | undefined =
    stored?.slot ||
    (cup.props.gioDang ? mapGioDangToPublishSlot(cup.props.gioDang) : undefined) ||
    cup.props.publishSlot;
  let mood = (stored?.mood || cup.props.publishMood || '').trim();

  const effectiveCache = cache ?? cachedWorkspaceData;
  if ((!slot || !mood) && effectiveCache?.tables) {
    const fullQuoteNorm = normalizeForMatch(cup.props.segments.join(' '));
    const firstLineNorm = normalizeForMatch(cup.props.segments[0] || '');
    const captionFirstNorm = normalizeForMatch(
      (cup.props.customCaption || cup.captionText || '').split('\n')[0] || ''
    );

    for (const table of effectiveCache.tables) {
      if (table.name === TRACKER_TABLE_NAME) continue;
      for (const rec of table.records || []) {
        const f = rec.fields || {};
        const rawContent = String(
          f['Nội dung nguyên văn'] || f['Nội dung Trà Nguội'] || ''
        );
        const recNorm = normalizeForMatch(rawContent);
        const recCapFirst = normalizeForMatch(
          String(f['TikTok Caption'] || '').split('\n')[0] || ''
        );

        const matched =
          (recNorm &&
            firstLineNorm.length > 10 &&
            (recNorm.includes(firstLineNorm) ||
              fullQuoteNorm.includes(recNorm.slice(0, 26)))) ||
          (captionFirstNorm.length > 16 &&
            recCapFirst &&
            captionFirstNorm === recCapFirst);

        if (matched) {
          const rawSlot = airtableChoiceToSlot(f['Thời điểm phù hợp']);
          if (!slot && rawSlot) slot = rawSlot;
          if (!mood) {
            mood = String(
              f['Tone'] || f['Hiệu ứng cảm xúc'] || f['Kiểu chơi chữ'] || ''
            )
              .replace(/^\d+\s*-\s*/, '')
              .trim();
          }
          break;
        }
      }
    }
  }

  if (!slot) {
    slot =
      cup.props.themeId === 'MINIMAL_DARK' ||
      cup.props.themeId === 'WARM_NOIR'
        ? 'Night'
        : 'Anytime';
  }

  if (!mood) {
    const titleNorm = (cup.props.title || '').toLowerCase();
    if (/ký ức|kỷ niệm|cũ|nhớ/.test(titleNorm)) {
      mood = 'Hoài niệm';
    } else if (/ô|thương|duyên|say/.test(titleNorm)) {
      mood = 'Thả thính';
    } else if (/chấm công|lương|lốp/.test(titleNorm)) {
      mood = 'Tự trào';
    } else {
      mood =
        cup.props.motion.pacingMode === 'WRY_BATHOS' ? 'Tự trào' : 'Nhẹ nhàng';
    }
  }

  return { slot, mood };
}

function parseRemoteTnScoreNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const text = String(raw || '').trim();
  if (!text) return undefined;
  const m = text.match(/^(\d+(?:\.\d+)?)/);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : undefined;
}

export function formatTnScoreSummaryLine(
  tnScore?: number,
  metrics?: TnMetrics,
  promotedQCode?: string,
  kieuMoi?: SkillKieuMoi
): string {
  if (tnScore === undefined || !Number.isFinite(tnScore)) return '';
  const evalRes = metrics ? computeTnScore(metrics) : null;
  const badge =
    tnScore >= 110
      ? '🚀 Bứt phá'
      : tnScore >= 75
        ? '🌿 Giữ nhịp'
        : tnScore >= 50
          ? '🌤️ Tối ưu'
          : '⚠️ Cảnh báo';
  const metricDetail = metrics
    ? ` (C:${metrics.completionRate ?? 0}% · W:${metrics.watchRatio ?? 0}x · Sh:${metrics.shareRate ?? 0}% · Sv:${metrics.saveRate ?? 0}% · Cm:${metrics.commentRate ?? 0}%)`
    : '';
  const promotedSuffix = promotedQCode ? ` · Đã lên ${promotedQCode}` : '';
  const kieuMoiSuffix = kieuMoi ? ` · Mồi: ${KIEU_MOI_LABELS[kieuMoi]}` : '';
  const scoreFixed = (evalRes ? evalRes.totalScore : tnScore).toFixed(1);
  return `${scoreFixed}đ · ${badge}${metricDetail}${kieuMoiSuffix}${promotedSuffix}`;
}

export function resolveEffectiveCupTrackMeta(
  cup: CupRecord,
  cache?: AirtableWorkspaceCache | null
): CupAirtableTrackMeta {
  const stored = cup.publishTrack || getStoredCupTrackMap()[cup.id];
  const { slot, mood } = inferCupDefaultSlotAndMood(cup, cache);

  let publishStatus: CupPublishStatus =
    stored?.publishStatus ||
    (cup.status === 'completed' ? 'rendered' : 'draft');

  if (publishStatus === 'draft' && cup.status === 'completed') {
    publishStatus = 'rendered';
  }

  return {
    airtableRecordId: stored?.airtableRecordId,
    publishStatus,
    slot,
    gioDang: stored?.gioDang ?? cup.props.gioDang,
    kieuMoi: stored?.kieuMoi ?? cup.props.kieuMoi,
    mood,
    publishedDate: stored?.publishedDate,
    seedComment: (
      cup.props.seedComment !== undefined
        ? cup.props.seedComment
        : (stored?.seedComment ?? '')
    ).trim(),
    tnMetrics: stored?.tnMetrics,
    tnScore: stored?.tnScore,
    promotedToQ: stored?.promotedToQ,
    promotedQCode: stored?.promotedQCode,
    syncedAt: stored?.syncedAt,
  };
}

export function hydrateCupsWithLocalTrack(cups: CupRecord[]): CupRecord[] {
  return cups.map((c) => ({
    ...c,
    publishTrack: resolveEffectiveCupTrackMeta(c),
  }));
}

export function classifyCupPortfolioBucket(cup: CupRecord): PortfolioBucketId {
  if ((cup.props.author || '').trim().length > 0) {
    return 'CLASSIC_LIT';
  }
  const mood = (cup.publishTrack?.mood || cup.props.publishMood || '').toLowerCase();
  const topic = (cup.props.publishTopic || '').toLowerCase();
  const corpus = [
    cup.props.title || '',
    cup.props.pivotWord || '',
    mood,
    topic,
    ...cup.props.segments,
  ]
    .join(' ')
    .toLowerCase();

  if (
    cup.props.motion?.pacingMode === 'WRY_BATHOS' ||
    /tự trào|hài hước|chơi chữ|công sở|mưu sinh/.test(`${mood} ${topic}`) ||
    /chấm công|quẹt thẻ|lương|sếp|deadline|văn phòng|lốp dự phòng|câu đơn|cơn đau/.test(
      corpus
    )
  ) {
    return 'WORK_WORDPLAY';
  }

  if (
    /thả thính|tình yêu/.test(`${mood} ${topic}`) ||
    /chiếc ô|che nghiêng|duyên đầu|thiệp hồng|thương anh|thương em|làm rượu|người thương/.test(
      corpus
    )
  ) {
    return 'FLIRT_ADULT';
  }

  return 'CONTEMPLATIVE';
}

export function computePortfolioMixSummary(
  cups: CupRecord[]
): PortfolioBucketStat[] {
  const counts: Record<PortfolioBucketId, number> = {
    WORK_WORDPLAY: 0,
    CONTEMPLATIVE: 0,
    FLIRT_ADULT: 0,
    CLASSIC_LIT: 0,
  };

  for (const cup of cups) {
    const bucket = classifyCupPortfolioBucket(cup);
    counts[bucket] += 1;
  }

  const total = Math.max(1, cups.length);
  return [
    {
      id: 'WORK_WORDPLAY',
      shortLabel: 'Công sở·Chơi chữ',
      targetPct: 40,
      actualPct: Math.round((counts.WORK_WORDPLAY / total) * 100),
      count: counts.WORK_WORDPLAY,
      colorClass: 'bg-tea-accent',
    },
    {
      id: 'CONTEMPLATIVE',
      shortLabel: 'Chiêm nghiệm',
      targetPct: 30,
      actualPct: Math.round((counts.CONTEMPLATIVE / total) * 100),
      count: counts.CONTEMPLATIVE,
      colorClass: 'bg-emerald-600',
    },
    {
      id: 'FLIRT_ADULT',
      shortLabel: 'Thả thính',
      targetPct: 20,
      actualPct: Math.round((counts.FLIRT_ADULT / total) * 100),
      count: counts.FLIRT_ADULT,
      colorClass: 'bg-amber-500',
    },
    {
      id: 'CLASSIC_LIT',
      shortLabel: 'Văn học',
      targetPct: 10,
      actualPct: Math.round((counts.CLASSIC_LIT / total) * 100),
      count: counts.CLASSIC_LIT,
      colorClass: 'bg-sky-600',
    },
  ];
}

function isSomberMood(mood: string): boolean {
  return /trầm buồn|hoài niệm|chua chát|hoài cổ|u buồn|cô đơn/i.test(
    mood.trim()
  );
}

export function detectConsecutiveSomberNightWarning(
  cups: CupRecord[],
  options?: { onlyActiveDrafts?: boolean }
): ConsecutiveSomberNightWarning | null {
  const ordered = [...cups].sort((a, b) => {
    const na = extractCupNumberInt(a.cupNumber || a.id) ?? 999;
    const nb = extractCupNumberInt(b.cupNumber || b.id) ?? 999;
    return na - nb;
  });

  const nightCups = ordered
    .map((cup) => ({
      cup,
      meta: resolveEffectiveCupTrackMeta(cup),
    }))
    .filter((item) => item.meta.slot === 'Night');

  if (options?.onlyActiveDrafts) {
    for (let i = nightCups.length - 1; i >= 1; i--) {
      const prev = nightCups[i - 1];
      const curr = nightCups[i];
      if (
        prev.cup.status === 'completed' &&
        curr.cup.status === 'completed'
      ) {
        continue;
      }
      if (isSomberMood(prev.meta.mood) && isSomberMood(curr.meta.mood)) {
        const labelA = `Chén ${prev.cup.cupNumber}`;
        const labelB = `Chén ${curr.cup.cupNumber}`;
        return {
          cupA: labelA,
          cupB: labelB,
          moodA: prev.meta.mood,
          moodB: curr.meta.mood,
          message: `${labelA} (${prev.meta.mood}) & ${labelB} (${curr.meta.mood}) cùng khung Tối trầm — nên xen 1 Chén Tối «Ấm áp / Nhẹ nhàng» ở giữa.`,
        };
      }
    }
    return null;
  }

  for (let i = 1; i < nightCups.length; i++) {
    const prev = nightCups[i - 1];
    const curr = nightCups[i];
    if (isSomberMood(prev.meta.mood) && isSomberMood(curr.meta.mood)) {
      const labelA = `Chén ${prev.cup.cupNumber}`;
      const labelB = `Chén ${curr.cup.cupNumber}`;
      return {
        cupA: labelA,
        cupB: labelB,
        moodA: prev.meta.mood,
        moodB: curr.meta.mood,
        message: `${labelA} (${prev.meta.mood}) & ${labelB} (${curr.meta.mood}) cùng khung Tối trầm — nên xen 1 Chén Tối «Ấm áp / Nhẹ nhàng» ở giữa.`,
      };
    }
  }

  return null;
}

/**
 * Phát hiện sớm các Chén liền kề trùng bố cục hoặc lặp >=3 nền sáng liên tiếp (bỏ qua lịch sử 01–07 nội bộ).
 */
export function detectVisualDnaSequenceWarnings(
  cups: CupRecord[]
): VisualDnaSequenceWarning[] {
  const ordered = [...cups]
    .sort((a, b) => {
      const na = extractCupNumberInt(a.cupNumber || a.id) ?? 999;
      const nb = extractCupNumberInt(b.cupNumber || b.id) ?? 999;
      return na !== nb ? na - nb : a.id.localeCompare(b.id);
    })
    .map((cup) => {
      const sceneId = cup.props.motion?.sceneId || cup.props.motion?.archetype;
      const script = resolveStageScript(sceneId, cup.props.motion?.stageScript);
      const dna = resolveVisualDNA(cup.props, script);
      const isDarkContrast = isDarkThemePalette(cup.props.themeId);
      return { cup, dna, isDarkContrast };
    });

  const warnings: VisualDnaSequenceWarning[] = [];

  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const curr = ordered[i];
    if (isLegacyPublishedCupId(curr.cup.id)) continue;

    if (prev.dna.layout === curr.dna.layout) {
      const labelA = `Chén ${prev.cup.cupNumber}`;
      const labelB = `Chén ${curr.cup.cupNumber}`;
      const layoutLabel =
        LAYOUT_VARIANT_SHORT_LABELS[curr.dna.layout] || curr.dna.layout;
      warnings.push({
        code: 'CONSECUTIVE_LAYOUT',
        cups: [labelA, labelB],
        message: `${labelA} & ${labelB} trùng bố cục «${layoutLabel}» liền kề — bấm «🎲 Đảo DNA» để tránh pHash giống nhau.`,
      });
    }
  }

  let lightStreak: typeof ordered = [];
  const flushLightStreak = () => {
    if (lightStreak.length >= 3) {
      const tail = lightStreak[lightStreak.length - 1];
      if (!isLegacyPublishedCupId(tail.cup.id)) {
        const activeLabels = lightStreak
          .slice(-3)
          .map((item) => `Chén ${item.cup.cupNumber}`);
        warnings.push({
          code: 'MONOTONE_LIGHT_STREAK',
          cups: activeLabels,
          message: `${lightStreak.length} Chén nền sáng liên tiếp (${activeLabels.join(' → ')}) — nên xen 1 Chén nền đêm «Ô Long Cổ» (WARM_NOIR).`,
        });
      }
    }
    lightStreak = [];
  };

  for (const item of ordered) {
    if (!item.isDarkContrast) {
      lightStreak.push(item);
    } else {
      flushLightStreak();
    }
  }
  flushLightStreak();

  return warnings;
}

function extractCupNumberInt(cupNumberOrLabel: string): number | null {
  const m = cupNumberOrLabel.match(/(?:chén\s*)?0*(\d+)/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

let trackerSupportsExtendedCols = true;

function buildTrackerFieldsPayload(
  cup: CupRecord,
  meta: CupAirtableTrackMeta,
  includeExtendedCols = trackerSupportsExtendedCols
): Record<string, unknown> {
  const paddedNum = String(cup.cupNumber || '01').padStart(2, '0');
  const titleText = (cup.props.title || 'Trà Nguội').trim();
  const primaryLabel = `Chén ${paddedNum} — ${titleText}`;

  const captionText = resolveCupCaption(cup.id, cup.props);
  const quoteLines = cup.props.segments
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n');
  const videoScriptSummary = cup.props.pivotWord
    ? `${quoteLines}\n\n[Nhấn đỏ: ${cup.props.pivotWord}]`
    : quoteLines;

  const mp4FileName = `${formatCupBaseFileName(
    paddedNum,
    cup.props.title
  )}.mp4`;
  const audioMode = cup.props.bgm?.audioMode ?? 'PIVOT_ACCENT';
  const foleyTag =
    audioMode === 'TIKTOK_SILENT'
      ? ' · 🔇 Silent AAC'
      : audioMode === 'FOLEY_MASTER'
        ? ' · 🍵 Foley -14 LUFS'
        : ' · 🎯 Pivot Accent';
  const fileStatusText =
    cup.status === 'completed'
      ? `${mp4FileName}${foleyTag}`
      : `(Đang nháp) ${mp4FileName}${foleyTag}`;

  const fields: Record<string, unknown> = {
    'Mã Chén': primaryLabel,
    'Trạng thái': statusToAirtableChoice(meta.publishStatus),
    'Khung giờ hợp': slotToAirtableChoice(meta.slot),
    Mood: meta.mood || 'Nhẹ nhàng',
    'Caption & Hashtag': captionText,
    'Lời dẫn trong video': videoScriptSummary,
    'Tên file MP4': fileStatusText,
  };

  if (meta.publishedDate) {
    fields['Ngày đăng'] = meta.publishedDate;
  }

  if (includeExtendedCols) {
    const seedText = (meta.seedComment ?? cup.props.seedComment ?? '').trim();
    fields['Bình luận mồi'] = seedText;

    const tnSummary = formatTnScoreSummaryLine(
      meta.tnScore,
      meta.tnMetrics,
      meta.promotedQCode,
      meta.kieuMoi ?? cup.props.kieuMoi
    );
    if (tnSummary) {
      fields['TN-Score (7 ngày)'] = tnSummary;
    }
  }

  return fields;
}

async function ensureExtendedTrackerFieldsOnExistingTable(
  token: string,
  baseId: string,
  tableId: string,
  existingFields: AirtableFieldMeta[]
): Promise<void> {
  const existingNames = new Set(
    existingFields.map((f) => f.name.trim().toLowerCase())
  );

  const requiredExtra: Array<{
    name: string;
    type: string;
    description: string;
  }> = [
    {
      name: 'Bình luận mồi',
      type: 'multilineText',
      description:
        'Câu bình luận mồi Quán Trà thả ngay giây đầu sau khi đăng để kích hoạt Watch Ratio',
    },
    {
      name: 'TN-Score (7 ngày)',
      type: 'singleLineText',
      description:
        'Điểm cộng hưởng TN-Score đo sau 7 ngày đăng và trạng thái thăng hạng W -> Q',
    },
  ];

  for (const col of requiredExtra) {
    if (existingNames.has(col.name.toLowerCase())) continue;
    try {
      await callAirtableProxy(
        `/meta/bases/${encodeURIComponent(baseId)}/tables/${encodeURIComponent(tableId)}/fields`,
        token,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(col),
        }
      );
      trackerSupportsExtendedCols = true;
    } catch {
      trackerSupportsExtendedCols = false;
    }
  }
}

async function ensureCupTrackerTableId(
  token: string,
  baseId: string
): Promise<string> {
  try {
    const schemaRes = await callAirtableProxy<{
      tables: Array<{ id: string; name: string; fields?: AirtableFieldMeta[] }>;
    }>(`/meta/bases/${encodeURIComponent(baseId)}/tables`, token);

    const wanted = TRACKER_TABLE_NAME.trim().toLowerCase();
    const existing = (schemaRes.tables || []).find(
      (t) => t.id === TU_CHEN_TABLE_ID || t.name.trim().toLowerCase() === wanted
    );
    if (existing) {
      window.localStorage.setItem(LS_TRACKER_TABLE_ID_KEY, existing.id);
      await ensureExtendedTrackerFieldsOnExistingTable(
        token,
        baseId,
        existing.id,
        existing.fields || []
      );
      return existing.id;
    }
  } catch (err) {
    if (baseId === DEFAULT_TRA_NGUOI_BASE_ID) {
      return TU_CHEN_TABLE_ID;
    }
    throw err;
  }

  const baseFields = [
    {
      name: 'Mã Chén',
      type: 'singleLineText',
      description:
        'Định danh Chén hiển thị đầu thẻ trên điện thoại (VD: Chén 08 — Chiếc ô)',
    },
    {
      name: 'Trạng thái',
      type: 'singleSelect',
      description: 'Tiến độ dựng và đăng lên kênh @tranguoi.15s',
      options: {
        choices: [
          { name: '📝 Bản nháp', color: 'grayLight2' },
          { name: '🎬 Đã xuất MP4', color: 'yellowLight2' },
          { name: '⏳ Chờ đăng', color: 'cyanLight2' },
          { name: '✅ Đã đăng TikTok', color: 'greenLight2' },
        ],
      },
    },
    {
      name: 'Khung giờ hợp',
      type: 'singleSelect',
      description: 'Buổi đăng phù hợp để lọc bài nhanh trên điện thoại',
      options: {
        choices: [
          { name: '🌅 Sáng (06:30–08:30)', color: 'yellowLight2' },
          { name: '🌤️ Trưa–Chiều', color: 'greenLight2' },
          { name: '🌙 Tối muộn (21:30–23:00)', color: 'blueLight2' },
        ],
      },
    },
    {
      name: 'Mood',
      type: 'singleSelect',
      description: 'Nhãn cảm xúc để phân bổ bài không bị lặp mood liên tiếp',
      options: {
        choices: [
          { name: 'Nhẹ nhàng', color: 'greenLight2' },
          { name: 'Thả thính', color: 'redLight2' },
          { name: 'Tự trào', color: 'yellowLight2' },
          { name: 'Hoài niệm', color: 'blueLight2' },
          { name: 'Suy tư', color: 'cyanLight2' },
          { name: 'Ấm áp', color: 'tealLight2' },
          { name: 'Trầm buồn', color: 'grayLight2' },
          { name: 'Hài hước', color: 'blueLight2' },
          { name: 'Thi vị', color: 'tealLight2' },
        ],
      },
    },
    {
      name: 'Caption & Hashtag',
      type: 'multilineText',
      description:
        'Câu dẫn kèm bộ hashtag chuẩn sạch để chạm giữ copy thẳng sang TikTok',
    },
    {
      name: 'Bình luận mồi',
      type: 'multilineText',
      description:
        'Câu bình luận mồi Quán Trà thả ngay giây đầu sau khi đăng để kích hoạt Watch Ratio',
    },
    {
      name: 'Lời dẫn trong video',
      type: 'multilineText',
      description: 'Toàn bộ câu thơ/văn xuôi kèm từ khóa nhấn Đỏ Chu Sa',
    },
    {
      name: 'Tên file MP4',
      type: 'singleLineText',
      description: 'Tên file video kết xuất chuẩn SEO kèm chuẩn âm thanh Foley -14 LUFS',
    },
    {
      name: 'TN-Score (7 ngày)',
      type: 'singleLineText',
      description:
        'Điểm cộng hưởng TN-Score đo sau 7 ngày đăng và trạng thái thăng hạng W -> Q',
    },
  ];

  try {
    const created = await callAirtableProxy<{ id: string; name: string }>(
      `/meta/bases/${encodeURIComponent(baseId)}/tables`,
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: TRACKER_TABLE_NAME,
          description:
            'Bảng quản lý toàn bộ các Chén đã tạo, đã xuất MP4, bình luận mồi, điểm TN-Score và lịch đăng lên kênh @tranguoi.15s.',
          fields: [
            ...baseFields,
            {
              name: 'Ngày đăng',
              type: 'date',
              options: { dateFormat: { name: 'iso' } },
            },
          ],
        }),
      }
    );
    trackerSupportsExtendedCols = true;
    window.localStorage.setItem(LS_TRACKER_TABLE_ID_KEY, created.id);
    return created.id;
  } catch {
    const createdFallback = await callAirtableProxy<{
      id: string;
      name: string;
    }>(`/meta/bases/${encodeURIComponent(baseId)}/tables`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: TRACKER_TABLE_NAME,
        description:
          'Bảng quản lý toàn bộ các Chén đã tạo, đã xuất MP4, bình luận mồi, điểm TN-Score và lịch đăng lên kênh @tranguoi.15s.',
        fields: [
          ...baseFields,
          {
            name: 'Ngày đăng',
            type: 'singleLineText',
            description: 'Ngày lên sóng (YYYY-MM-DD)',
          },
        ],
      }),
    });
    trackerSupportsExtendedCols = true;
    window.localStorage.setItem(LS_TRACKER_TABLE_ID_KEY, createdFallback.id);
    return createdFallback.id;
  }
}

async function listAllTableRecords(
  token: string,
  baseId: string,
  tableId: string
): Promise<AirtableRecordItem[]> {
  const all: AirtableRecordItem[] = [];
  let offset: string | undefined;
  do {
    const qs = new URLSearchParams({ pageSize: '100' });
    if (offset) qs.set('offset', offset);
    const page = await callAirtableProxy<{
      records: AirtableRecordItem[];
      offset?: string;
    }>(
      `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}?${qs.toString()}`,
      token
    );
    if (Array.isArray(page.records)) {
      all.push(...page.records);
    }
    offset = page.offset;
  } while (offset && all.length < 400);
  return all;
}

let inFlightFullTrackerSync: Promise<{
  tableId: string;
  trackMap: Record<string, CupAirtableTrackMeta>;
  createdCount: number;
  updatedCount: number;
}> | null = null;

export async function syncAllCupsToAirtableTracker(
  cups: CupRecord[]
): Promise<{
  tableId: string;
  trackMap: Record<string, CupAirtableTrackMeta>;
  createdCount: number;
  updatedCount: number;
}> {
  if (inFlightFullTrackerSync) {
    return inFlightFullTrackerSync;
  }

  inFlightFullTrackerSync = (async () => {
    const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
    if (!token) {
      throw new Error(
        'Chưa có mã kết nối Airtable. Hãy bấm nút "Airtable" trên thanh công cụ để dán mã pat... trước.'
      );
    }

    const cache = await loadCachedAirtableWorkspace();
    const baseId = cache?.selectedBaseId || DEFAULT_TRA_NGUOI_BASE_ID;
    const tableId = await ensureCupTrackerTableId(token, baseId);
    const existingRecords = await listAllTableRecords(token, baseId, tableId);

    const existingByCupInt = new Map<number, AirtableRecordItem>();
    for (const rec of existingRecords) {
      const label = String(rec.fields['Mã Chén'] || '');
      const num = extractCupNumberInt(label);
      if (num !== null && !existingByCupInt.has(num)) {
        existingByCupInt.set(num, rec);
      }
    }

    const storedMap = getStoredCupTrackMap();
    const nextMap: Record<string, CupAirtableTrackMeta> = { ...storedMap };

    const toCreate: Array<{
      cup: CupRecord;
      cupId: string;
      meta: CupAirtableTrackMeta;
      fields: Record<string, unknown>;
    }> = [];
    const toPatch: Array<{
      id: string;
      cup: CupRecord;
      cupId: string;
      meta: CupAirtableTrackMeta;
      fields: Record<string, unknown>;
    }> = [];

    const sortedCups = [...cups]
      .filter((c) => !c.shelved)
      .sort((a, b) => {
        const na = extractCupNumberInt(a.cupNumber || a.id) ?? 999;
        const nb = extractCupNumberInt(b.cupNumber || b.id) ?? 999;
        return na - nb;
      });

    for (const cup of sortedCups) {
      const cupInt = extractCupNumberInt(cup.cupNumber || cup.id);
      const remoteRec =
        cupInt !== null ? existingByCupInt.get(cupInt) : undefined;
      const inferred = inferCupDefaultSlotAndMood(cup, cache);
      const prevLocal = storedMap[cup.id];

      if (remoteRec) {
        const remoteStatus = airtableChoiceToStatus(
          remoteRec.fields['Trạng thái']
        );
        const remoteSlot = airtableChoiceToSlot(
          remoteRec.fields['Khung giờ hợp']
        );
        const remoteMood = String(remoteRec.fields['Mood'] || '').trim();
        const remoteDate = remoteRec.fields['Ngày đăng']
          ? String(remoteRec.fields['Ngày đăng']).trim()
          : undefined;
        const remoteSeed = remoteRec.fields['Bình luận mồi']
          ? String(remoteRec.fields['Bình luận mồi']).trim()
          : undefined;
        const remoteTn = parseRemoteTnScoreNumber(
          remoteRec.fields['TN-Score (7 ngày)']
        );

        let mergedStatus: CupPublishStatus =
          remoteStatus ||
          prevLocal?.publishStatus ||
          (cup.status === 'completed' ? 'rendered' : 'draft');

        if (mergedStatus === 'draft' && cup.status === 'completed') {
          mergedStatus = 'rendered';
        }

        const effectiveSlot = cup.props.publishSlot || remoteSlot || inferred.slot;
        const effectiveMood = cup.props.publishMood || remoteMood || inferred.mood;

        const mergedMeta: CupAirtableTrackMeta = {
          airtableRecordId: remoteRec.id,
          publishStatus: mergedStatus,
          slot: effectiveSlot,
          gioDang: prevLocal?.gioDang ?? cup.props.gioDang,
          kieuMoi: prevLocal?.kieuMoi ?? cup.props.kieuMoi,
          mood: effectiveMood,
          publishedDate: remoteDate || prevLocal?.publishedDate,
          seedComment: (
            prevLocal?.seedComment ??
            remoteSeed ??
            cup.props.seedComment ??
            ''
          ).trim(),
          tnMetrics: prevLocal?.tnMetrics,
          tnScore: prevLocal?.tnScore ?? remoteTn,
          promotedToQ: prevLocal?.promotedToQ,
          promotedQCode: prevLocal?.promotedQCode,
          syncedAt: new Date().toISOString(),
        };

        nextMap[cup.id] = mergedMeta;
        toPatch.push({
          id: remoteRec.id,
          cup,
          cupId: cup.id,
          meta: mergedMeta,
          fields: buildTrackerFieldsPayload(cup, mergedMeta),
        });
      } else {
        const initStatus: CupPublishStatus =
          prevLocal?.publishStatus ||
          (cup.status === 'completed' ? 'rendered' : 'draft');
        const effectiveSlot = cup.props.publishSlot || inferred.slot;
        const effectiveMood = cup.props.publishMood || inferred.mood;

        const initMeta: CupAirtableTrackMeta = {
          publishStatus:
            initStatus === 'draft' && cup.status === 'completed'
              ? 'rendered'
              : initStatus,
          slot: effectiveSlot,
          gioDang: prevLocal?.gioDang ?? cup.props.gioDang,
          kieuMoi: prevLocal?.kieuMoi ?? cup.props.kieuMoi,
          mood: effectiveMood,
          publishedDate: prevLocal?.publishedDate,
          seedComment: (
            prevLocal?.seedComment ??
            cup.props.seedComment ??
            ''
          ).trim(),
          tnMetrics: prevLocal?.tnMetrics,
          tnScore: prevLocal?.tnScore,
          promotedToQ: prevLocal?.promotedToQ,
          promotedQCode: prevLocal?.promotedQCode,
          syncedAt: new Date().toISOString(),
        };

        nextMap[cup.id] = initMeta;
        toCreate.push({
          cup,
          cupId: cup.id,
          meta: initMeta,
          fields: buildTrackerFieldsPayload(cup, initMeta),
        });
      }
    }

    let createdCount = 0;
    for (let i = 0; i < toCreate.length; i += 10) {
      const chunk = toCreate.slice(i, i + 10);
      let createdRes: { records: AirtableRecordItem[] };
      try {
        createdRes = await callAirtableProxy<{
          records: AirtableRecordItem[];
        }>(
          `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
          token,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              records: chunk.map((item) => ({ fields: item.fields })),
              typecast: true,
            }),
          }
        );
      } catch {
        trackerSupportsExtendedCols = false;
        createdRes = await callAirtableProxy<{
          records: AirtableRecordItem[];
        }>(
          `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
          token,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              records: chunk.map((item) => ({
                fields: buildTrackerFieldsPayload(item.cup, item.meta, false),
              })),
              typecast: true,
            }),
          }
        );
      }

      (createdRes.records || []).forEach((rec, idx) => {
        const targetItem = chunk[idx];
        if (targetItem && rec?.id) {
          nextMap[targetItem.cupId] = {
            ...nextMap[targetItem.cupId],
            airtableRecordId: rec.id,
            syncedAt: new Date().toISOString(),
          };
        }
      });
      createdCount += chunk.length;
    }

    let updatedCount = 0;
    for (let i = 0; i < toPatch.length; i += 10) {
      const chunk = toPatch.slice(i, i + 10);
      try {
        await callAirtableProxy(
          `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
          token,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              records: chunk.map((item) => ({
                id: item.id,
                fields: item.fields,
              })),
              typecast: true,
            }),
          }
        );
      } catch {
        trackerSupportsExtendedCols = false;
        await callAirtableProxy(
          `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
          token,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              records: chunk.map((item) => ({
                id: item.id,
                fields: buildTrackerFieldsPayload(item.cup, item.meta, false),
              })),
              typecast: true,
            }),
          }
        );
      }
      updatedCount += chunk.length;
    }

    saveStoredCupTrackMap(nextMap);
    return {
      tableId,
      trackMap: nextMap,
      createdCount,
      updatedCount,
    };
  })().finally(() => {
    inFlightFullTrackerSync = null;
  });

  return inFlightFullTrackerSync;
}

export async function upsertSingleCupOnAirtableTracker(
  cup: CupRecord,
  overridePatch?: Partial<CupAirtableTrackMeta>
): Promise<CupAirtableTrackMeta> {
  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  const cache = await loadCachedAirtableWorkspace();
  const current = resolveEffectiveCupTrackMeta(cup, cache);

  const nextStatus = overridePatch?.publishStatus ?? current.publishStatus;
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextPublishedDate =
    overridePatch?.publishedDate !== undefined
      ? overridePatch.publishedDate
      : nextStatus === 'published'
        ? current.publishedDate || todayIso
        : current.publishedDate;

  const nextMeta: CupAirtableTrackMeta = {
    ...current,
    ...overridePatch,
    publishStatus: nextStatus,
    publishedDate: nextPublishedDate,
    syncedAt: new Date().toISOString(),
  };

  const map = getStoredCupTrackMap();
  map[cup.id] = nextMeta;
  saveStoredCupTrackMap(map);

  if (!token) {
    throw new Error(
      'Chưa kết nối Airtable. Hãy bấm nút "Airtable" trên thanh công cụ để dán mã pat... 1 lần.'
    );
  }

  const baseId = cache?.selectedBaseId || DEFAULT_TRA_NGUOI_BASE_ID;
  const tableId = await ensureCupTrackerTableId(token, baseId);

  let recordId = nextMeta.airtableRecordId;
  if (!recordId) {
    const existingRecords = await listAllTableRecords(token, baseId, tableId);
    const wantedNum = extractCupNumberInt(cup.cupNumber || cup.id);
    const matched = existingRecords.find(
      (r) =>
        extractCupNumberInt(String(r.fields['Mã Chén'] || '')) === wantedNum
    );
    if (matched) {
      recordId = matched.id;
    }
  }

  const writeRecord = async (includeExtended: boolean) => {
    const fields = buildTrackerFieldsPayload(cup, nextMeta, includeExtended);
    if (recordId) {
      await callAirtableProxy(
        `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
        token,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: [{ id: recordId, fields }],
            typecast: true,
          }),
        }
      );
      nextMeta.airtableRecordId = recordId;
    } else {
      const created = await callAirtableProxy<{
        records: AirtableRecordItem[];
      }>(
        `/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`,
        token,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: [{ fields }],
            typecast: true,
          }),
        }
      );
      nextMeta.airtableRecordId = created.records?.[0]?.id;
    }
  };

  try {
    await writeRecord(trackerSupportsExtendedCols);
  } catch {
    trackerSupportsExtendedCols = false;
    await writeRecord(false);
  }

  const latestMap = getStoredCupTrackMap();
  latestMap[cup.id] = nextMeta;
  saveStoredCupTrackMap(latestMap);
  return nextMeta;
}

export async function promoteWordplayCupToQuoteLibrary(
  cup: CupRecord,
  tnScore: number,
  metrics?: TnMetrics
): Promise<{
  qCode: string;
  updatedWordplayId?: string;
  meta: CupAirtableTrackMeta;
}> {
  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  if (!token) {
    throw new Error(
      'Chưa kết nối Airtable. Hãy bấm nút "Airtable" trên thanh công cụ để dán mã pat... trước.'
    );
  }

  const cache = await loadCachedAirtableWorkspace();
  const baseId = cache?.selectedBaseId || DEFAULT_TRA_NGUOI_BASE_ID;
  const currentMeta = resolveEffectiveCupTrackMeta(cup, cache);

  const fullQuoteText = cup.props.segments
    .map((s) => s.replace(/\*+/g, '').trim())
    .filter(Boolean)
    .join('\n');
  const firstLineNorm = normalizeForMatch(cup.props.segments[0] || '');
  const fullQuoteNorm = normalizeForMatch(fullQuoteText);

  const qRecords = await listAllTableRecords(
    token,
    baseId,
    QUOTE_LIBRARY_TABLE_ID
  );
  let maxQNum = 42;
  let existingQCode: string | undefined;

  for (const rec of qRecords) {
    const rawId = String(rec.fields['ID'] || '').trim();
    const m = rawId.match(/^Q0*(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxQNum) maxQNum = n;
    }
    const qContentNorm = normalizeForMatch(
      String(rec.fields['Nội dung nguyên văn'] || '')
    );
    if (
      qContentNorm &&
      firstLineNorm.length > 10 &&
      (qContentNorm === fullQuoteNorm || qContentNorm.includes(firstLineNorm))
    ) {
      existingQCode = rawId || `Q${String(maxQNum).padStart(3, '0')}`;
    }
  }

  let updatedWordplayId: string | undefined;
  try {
    const wRecords = await listAllTableRecords(
      token,
      baseId,
      WORDPLAY_LAB_TABLE_ID
    );
    const matchedW = wRecords.find((rec) => {
      const wContentNorm = normalizeForMatch(
        String(
          rec.fields['Nội dung Trà Nguội'] || rec.fields['Hạt nhân gốc'] || ''
        )
      );
      return (
        wContentNorm.length > 10 &&
        (wContentNorm.includes(firstLineNorm) ||
          fullQuoteNorm.includes(wContentNorm.slice(0, 24)))
      );
    });

    if (matchedW) {
      await callAirtableProxy(
        `/${encodeURIComponent(baseId)}/${encodeURIComponent(WORDPLAY_LAB_TABLE_ID)}`,
        token,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: [
              {
                id: matchedW.id,
                fields: {
                  'Trạng thái dùng': 'Đã chuyển sang Kho Q',
                },
              },
            ],
            typecast: true,
          }),
        }
      );
      updatedWordplayId = String(matchedW.fields['ID'] || matchedW.id);
    }
  } catch {
    // Không chặn luồng tạo Q nếu bảng W không khớp
  }

  let finalQCode = existingQCode;
  if (!finalQCode) {
    finalQCode = `Q${String(maxQNum + 1).padStart(3, '0')}`;
    const bucket = classifyCupPortfolioBucket(cup);
    const topicChoice =
      bucket === 'WORK_WORDPLAY'
        ? 'Mưu sinh'
        : bucket === 'FLIRT_ADULT'
          ? 'Tình yêu'
          : 'Chiêm nghiệm';
    const loaiChoice =
      cup.props.textFormat === 'POEM'
        ? bucket === 'WORK_WORDPLAY'
          ? 'Thơ hài'
          : 'Thơ'
        : 'Quote';

    await callAirtableProxy(
      `/${encodeURIComponent(baseId)}/${encodeURIComponent(QUOTE_LIBRARY_TABLE_ID)}`,
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: [
            {
              fields: {
                ID: finalQCode,
                'Nội dung nguyên văn': fullQuoteText,
                Loại: loaiChoice,
                'Chủ đề': topicChoice,
                Tone: currentMeta.mood || 'Tự trào',
                Visual: 'Cao',
                'Trạng thái': 'Đã lưu',
                'Caption Status': 'Published',
                'Thời điểm phù hợp': currentMeta.slot,
                'TikTok Caption': resolveCupCaption(cup.id, cup.props),
              },
            },
          ],
          typecast: true,
        }),
      }
    );
  }

  const syncedMeta = await upsertSingleCupOnAirtableTracker(cup, {
    tnScore,
    tnMetrics: metrics ?? currentMeta.tnMetrics,
    promotedToQ: true,
    promotedQCode: finalQCode,
  });

  return {
    qCode: finalQCode,
    updatedWordplayId,
    meta: syncedMeta,
  };
}

// ── TK1: Kho câu (Bảng "Câu đã chốt" tblnaZW59xuEqI1Ph — đọc theo Field ID & ghi liên kết 2 chiều) ──

function extractAirtableDisplayText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
  if (Array.isArray(raw)) {
    return raw
      .map((item) => extractAirtableDisplayText(item))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.name === 'string') return obj.name.trim();
    if (typeof obj.value === 'string') return obj.value.trim();
  }
  return '';
}

function extractAirtableLinkIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).id === 'string') {
        return String((item as Record<string, unknown>).id).trim();
      }
      return '';
    })
    .filter((id) => id.length > 0);
}

function parseOptionalOrderNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Đọc một bản ghi từ bảng "Câu đã chốt" bằng FIELD ID (returnFieldsByFieldId=true).
 * Không đọc/ghi theo tên cột; không chạm cột Trạng thái câu (fldXS5oCeg43WPEmY).
 */
export function parseCauDaChotRecord(rec: AirtableRecordItem): CauDaChotRecord {
  const f = rec.fields || {};
  const rawCau =
    typeof f[CAU_DA_CHOT_FIELDS.cau] === 'string'
      ? String(f[CAU_DA_CHOT_FIELDS.cau]).replace(/\r\n/g, '\n').trim()
      : extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.cau]);

  const rawCaption =
    typeof f[CAU_DA_CHOT_FIELDS.caption] === 'string'
      ? String(f[CAU_DA_CHOT_FIELDS.caption]).replace(/\r\n/g, '\n').trim()
      : extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.caption]);
  const rawBinhLuanMoi =
    typeof f[CAU_DA_CHOT_FIELDS.binhLuanMoi] === 'string'
      ? String(f[CAU_DA_CHOT_FIELDS.binhLuanMoi]).replace(/\r\n/g, '\n').trim()
      : extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.binhLuanMoi]);

  return {
    recordId: rec.id,
    tenBai: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.tenBai]),
    cau: rawCau,
    cumLat: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.cumLat]),
    vatDoGoiY: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.vatDoGoiY]),
    loat: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.loat]),
    mang: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.mang]),
    thuTuDang: parseOptionalOrderNumber(f[CAU_DA_CHOT_FIELDS.thuTuDang]),
    linkedCupRecordIds: extractAirtableLinkIds(f[CAU_DA_CHOT_FIELDS.chen]),
    tienDoChen: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.tienDoChen]),
    the: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.the]) || undefined,
    vanCuoi: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.vanCuoi]) || undefined,
    dai: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.dai]) || undefined,
    y: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.y]) || undefined,
    banLe: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.banLe]) || undefined,
    ngayChot: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.ngayChot]) || undefined,
    ghiChu: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.ghiChu]) || undefined,
    caption: rawCaption || undefined,
    hashtag: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.hashtag]) || undefined,
    binhLuanMoi: rawBinhLuanMoi || undefined,
    gioDang: extractAirtableDisplayText(f[CAU_DA_CHOT_FIELDS.gioDang]) || undefined,
  };
}

/**
 * Sắp xếp danh sách Câu đã chốt theo Loạt → Thứ tự đăng → Tên bài.
 */
export function sortCauDaChotRecords(
  items: CauDaChotRecord[]
): CauDaChotRecord[] {
  return [...items].sort((a, b) => {
    const aHasLoat = a.loat.length > 0;
    const bHasLoat = b.loat.length > 0;
    if (aHasLoat !== bHasLoat) return aHasLoat ? -1 : 1;
    const loatCmp = a.loat.localeCompare(b.loat, 'vi', {
      numeric: true,
      sensitivity: 'base',
    });
    if (loatCmp !== 0) return loatCmp;

    if (a.thuTuDang !== null && b.thuTuDang !== null && a.thuTuDang !== b.thuTuDang) {
      return a.thuTuDang - b.thuTuDang;
    }
    if (a.thuTuDang !== null && b.thuTuDang === null) return -1;
    if (a.thuTuDang === null && b.thuTuDang !== null) return 1;

    return a.tenBai.localeCompare(b.tenBai, 'vi', {
      numeric: true,
      sensitivity: 'base',
    });
  });
}

/**
 * TK4: Tìm Chén cục bộ khớp với 1 bản ghi Câu đã chốt (theo cauDaChot.recordId hoặc airtableRecordId).
 * Nguyên tắc duy nhất: "đã dựng" = có Chén cục bộ tồn tại.
 */
export function findLocalCupForCau(
  item: CauDaChotRecord,
  localCups: CupRecord[]
): CupRecord | undefined {
  return localCups.find(
    (c) =>
      c.cauDaChot?.recordId === item.recordId ||
      (Boolean(c.publishTrack?.airtableRecordId) &&
        item.linkedCupRecordIds.includes(c.publishTrack!.airtableRecordId!))
  );
}

/**
 * TK4: Xác định trạng thái dựng của 1 câu trong Kho theo Chén cục bộ:
 * - isBuilt: có Chén cục bộ tồn tại
 * - isOrphanDeleted: Airtable còn linkedCupRecordIds nhưng Chén cục bộ đã bị xoá -> cần hiện "Chén đã xoá" + "Dựng lại"
 */
export function getCauBuildState(
  item: CauDaChotRecord,
  localCups: CupRecord[]
): {
  matchedCup?: CupRecord;
  isBuilt: boolean;
  isOrphanDeleted: boolean;
} {
  const matchedCup = findLocalCupForCau(item, localCups);
  const isBuilt = Boolean(matchedCup);
  const isOrphanDeleted = !matchedCup && item.linkedCupRecordIds.length > 0;
  return { matchedCup, isBuilt, isOrphanDeleted };
}

/**
 * Lọc câu "Chưa dựng" (gồm cả câu chưa từng dựng lẫn câu mồ côi đã xoá Chén cục bộ khi truyền `localCups`),
 * sắp theo Loạt rồi Thứ tự đăng.
 */
export function filterAndSortUnbuiltCauDaChot(
  items: CauDaChotRecord[],
  localCups?: CupRecord[]
): CauDaChotRecord[] {
  if (localCups) {
    return sortCauDaChotRecords(
      items.filter((item) => !findLocalCupForCau(item, localCups))
    );
  }
  return sortCauDaChotRecords(
    items.filter((item) => item.linkedCupRecordIds.length === 0)
  );
}

/**
 * Đọc bảng "Câu đã chốt" từ cache cục bộ (chỉ dùng dự phòng khi chưa có PAT),
 * tự ánh xạ tên cột sang Field ID từ metadata `table.fields` để tái dùng đúng `parseCauDaChotRecord`.
 */
export function loadCauDaChotFromCache(
  cache: AirtableWorkspaceCache | null
): CauDaChotRecord[] {
  if (!cache?.tables) return [];
  const table = cache.tables.find((t) => t.id === CAU_DA_CHOT_TABLE_ID);
  if (!table) return [];
  const nameToId = new Map<string, string>();
  for (const field of table.fields || []) {
    nameToId.set(field.name, field.id);
  }
  const normalized: AirtableRecordItem[] = (table.records || []).map((rec) => {
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec.fields || {})) {
      if (k.startsWith('fld')) {
        mapped[k] = v;
      } else {
        const fid = nameToId.get(k);
        if (fid) mapped[fid] = v;
      }
    }
    return { ...rec, fields: mapped };
  });
  return sortCauDaChotRecords(normalized.map(parseCauDaChotRecord));
}

/**
 * TK2: Chuyển 4 trường phần đăng bài từ bản ghi Câu đã chốt sang đúng chuẩn TC1
 * (dùng chung `extractSkillPublishingFields`, `mapGioDangToPublishSlot` — không tạo bộ chuẩn hoá thứ hai).
 */
export function extractPublishingPropsFromCauDaChot(item: CauDaChotRecord): {
  customCaption?: string;
  seedComment?: string;
  gioDang?: SkillGioDang;
  publishSlot?: PublishSlot;
  filledLabels: string[];
} {
  const extracted = extractSkillPublishingFields({
    caption: item.caption,
    hashtag: item.hashtag,
    binh_luan: item.binhLuanMoi,
    gio_dang: item.gioDang,
  });
  const filledLabels: string[] = [];
  if (extracted.customCaption) filledLabels.push('caption');
  if (extracted.seedComment) filledLabels.push('bình luận mồi');
  if (extracted.gioDang || extracted.publishSlot) filledLabels.push('giờ đăng');

  return {
    ...(extracted.customCaption ? { customCaption: extracted.customCaption } : {}),
    ...(extracted.seedComment ? { seedComment: extracted.seedComment } : {}),
    ...(extracted.gioDang ? { gioDang: extracted.gioDang } : {}),
    ...(extracted.publishSlot ? { publishSlot: extracted.publishSlot } : {}),
    filledLabels,
  };
}

/**
 * Chuyển 1 câu đã chốt thành payload tạo Chén mới theo đúng đường tạo Chén hiện có:
 * điền sẵn `segments[]` (tách dòng từ Câu), `pivotWord` (từ Cụm lật), 4 trường đăng bài (TK2) và metadata `cauDaChot`.
 * KHÔNG đụng schema Gói Chén / StageScript.
 */
export function buildCupPayloadFromCauDaChot(item: CauDaChotRecord): {
  props: Omit<VideoInputProps, 'id'>;
  cauDaChot: CauDaChotMeta;
  filledPublishingLabels: string[];
} {
  const rawLines = item.cau
    .replace(/^\s*\r?\n+|\r?\n+\s*$/g, '')
    .split(/\r?\n/)
    .map((line) => line.trim());

  const normalizedLines: string[] = [];
  for (const line of rawLines) {
    if (line === '' && normalizedLines[normalizedLines.length - 1] === '') {
      continue;
    }
    normalizedLines.push(line);
  }

  const segments =
    normalizedLines.filter((l) => l.length > 0).length > 0
      ? normalizedLines.slice(0, 12)
      : [item.tenBai || 'Dòng thơ mới...'];

  const nonEmpty = segments.filter(
    (s) => s.replace(/\*+/g, '').trim().length > 0
  );
  const isPoem =
    nonEmpty.length >= 2 &&
    nonEmpty.every((s) => s.split(/\s+/).length <= 10 && s.length <= 54);

  const fallbackPivot = (() => {
    const lastSeg = (nonEmpty[nonEmpty.length - 1] || '').replace(/\*+/g, '');
    const words = lastSeg
      .replace(/[.,;!?…""''()]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return words.length >= 2 ? words.slice(-2).join(' ') : lastSeg.trim();
  })();

  const pivotWord = item.cumLat.trim() || fallbackPivot || 'trà nguội';
  const title = item.tenBai.trim() || 'Trà Nguội';
  const pub = extractPublishingPropsFromCauDaChot(item);

  return {
    props: {
      textFormat: isPoem ? 'POEM' : 'PROSE',
      title,
      ...(pub.customCaption ? { customCaption: pub.customCaption } : {}),
      ...(pub.seedComment ? { seedComment: pub.seedComment } : {}),
      ...(pub.gioDang ? { gioDang: pub.gioDang } : {}),
      ...(pub.publishSlot ? { publishSlot: pub.publishSlot } : {}),
      segments,
      pivotWord,
      highlightStyle: 'BOTH',
      durationMode: 'AUTO_SEED',
      targetDurationSeconds: 15,
      typingSpeedMsPerChar: 55,
      holdAfterFinishSeconds: 5.5,
      themeId: 'MINIMAL_LIGHT',
      stageTuning: {
        offsetX: 0,
        offsetY: 0,
        scale: 1,
        strokeScale: 1,
      },
      motion: {
        sceneId: 'BOULDER_TO_BENCH',
        archetype: 'BOULDER_TO_BENCH',
        pacingMode: 'CONTEMPLATIVE',
        stateA: { intensity: 0.85, spread: 0.25, tiltDeg: -14 },
        stateB: { intensity: 0.05, spread: 0.65, tiltDeg: 0 },
      },
      bgm: {
        audioMode: 'PIVOT_ACCENT',
        foleyPivotStyle: 'AUTO',
      },
      brandText: 'TRÀ NGUỘI',
    },
    cauDaChot: {
      recordId: item.recordId,
      tenBai: title,
    },
    filledPublishingLabels: pub.filledLabels,
  };
}

/**
 * TK2: Đọc tươi 1 bản ghi "Câu đã chốt" theo recordId (returnFieldsByFieldId=true).
 */
export async function fetchSingleCauDaChotFromAirtable(
  recordId: string
): Promise<CauDaChotRecord> {
  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  if (!token) {
    throw new Error(
      'Chưa có mã Airtable PAT. Bấm nút "Airtable" trên thanh công cụ để dán mã pat... trước.'
    );
  }
  const baseId = DEFAULT_TRA_NGUOI_BASE_ID;
  const rec = await callAirtableProxy<AirtableRecordItem>(
    `/${encodeURIComponent(baseId)}/${encodeURIComponent(CAU_DA_CHOT_TABLE_ID)}/${encodeURIComponent(recordId.trim())}?returnFieldsByFieldId=true`,
    token
  );
  return parseCauDaChotRecord(rec);
}

/**
 * Đọc TẤT CẢ bản ghi bảng "Câu đã chốt" (tblnaZW59xuEqI1Ph) tươi từ Airtable qua `/airtable-api`
 * với `returnFieldsByFieldId=true`, sắp theo Loạt → Thứ tự đăng.
 */
export async function fetchAllCauDaChotFromAirtable(): Promise<
  CauDaChotRecord[]
> {
  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  if (!token) {
    throw new Error(
      'Chưa có mã Airtable PAT. Bấm nút "Airtable" trên thanh công cụ để dán mã pat... trước.'
    );
  }

  const baseId = DEFAULT_TRA_NGUOI_BASE_ID;
  const all: AirtableRecordItem[] = [];
  let offset: string | undefined;

  do {
    const qs = new URLSearchParams({
      pageSize: '100',
      returnFieldsByFieldId: 'true',
    });
    if (offset) qs.set('offset', offset);
    const page = await callAirtableProxy<{
      records: AirtableRecordItem[];
      offset?: string;
    }>(
      `/${encodeURIComponent(baseId)}/${encodeURIComponent(CAU_DA_CHOT_TABLE_ID)}?${qs.toString()}`,
      token
    );
    if (Array.isArray(page.records)) {
      all.push(...page.records);
    }
    offset = page.offset;
  } while (offset && all.length < 500);

  return sortCauDaChotRecords(all.map(parseCauDaChotRecord));
}

/**
 * TK4: Kiểm tra bản ghi Tủ Chén liên kết sẵn (nếu có) trước khi dựng lại câu mồ côi:
 * - Nếu bản ghi còn tồn tại trên Airtable (hoặc cache khi thiếu PAT) → trả lại đúng `airtableRecordId`
 *   và `cupNumberInt` cũ để tái dùng (không tạo bản ghi Tủ Chén thứ hai, không cấp số mới).
 * - Nếu bản ghi đã bị xoá trên Airtable (404/lỗi) → trả `null` để tạo mới như thường.
 */
export async function resolveExistingTuChenForRebuild(
  linkedCupRecordIds: string[]
): Promise<{ airtableRecordId: string; cupNumberInt?: number } | null> {
  const firstId = (linkedCupRecordIds || []).find((id) => id.trim().length > 0);
  if (!firstId) return null;

  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  const baseId = DEFAULT_TRA_NGUOI_BASE_ID;

  if (token) {
    try {
      const rec = await callAirtableProxy<AirtableRecordItem>(
        `/${encodeURIComponent(baseId)}/${encodeURIComponent(TU_CHEN_TABLE_ID)}/${encodeURIComponent(firstId.trim())}`,
        token
      );
      if (rec && rec.id) {
        const maChen = extractAirtableDisplayText(
          rec.fields?.['Mã Chén'] ?? rec.fields?.['Ma Chen']
        );
        const num = extractCupNumberInt(maChen);
        return {
          airtableRecordId: rec.id,
          ...(num !== null && num > 0 ? { cupNumberInt: num } : {}),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Không có PAT: thử đọc số Chén cũ từ cache cục bộ (không gọi mạng)
  const cache = await loadCachedAirtableWorkspace();
  const trackerTable = cache?.tables?.find(
    (t) => t.id === TU_CHEN_TABLE_ID || t.name === TRACKER_TABLE_NAME
  );
  const cachedRec = trackerTable?.records?.find((r) => r.id === firstId.trim());
  if (!cachedRec) return null;
  const maChen = extractAirtableDisplayText(
    cachedRec.fields?.['Mã Chén'] ?? cachedRec.fields?.['Ma Chen']
  );
  const num = extractCupNumberInt(maChen);
  return {
    airtableRecordId: cachedRec.id,
    ...(num !== null && num > 0 ? { cupNumberInt: num } : {}),
  };
}

/**
 * Đọc toàn bộ câu chưa có chén từ bảng "Câu đã chốt" (tblnaZW59xuEqI1Ph) qua proxy `/airtable-api`
 * và PAT trong localStorage (cùng đường Airtable hiện có, dùng returnFieldsByFieldId=true).
 */
export async function fetchUnbuiltCauDaChotFromAirtable(
  localCups?: CupRecord[]
): Promise<CauDaChotRecord[]> {
  const all = await fetchAllCauDaChotFromAirtable();
  return filterAndSortUnbuiltCauDaChot(all, localCups);
}

export interface LinkCauDaChotResult {
  cauRecordId: string;
  tuChenRecordId: string;
  alreadyLinked: boolean;
  linkedCupRecordIds: string[];
  reverseLinkedCauIds: string[];
}

/**
 * Ghi liên kết 2 chiều giữa "Câu đã chốt" (fldBmDizG8WuZlDOP) ↔ "Tủ Chén" (fldfxQCQlorNuBFHm).
 * Idempotent: kiểm bản ghi thật trên Airtable trước khi ghi — nếu đã có link thì bỏ qua không nhân đôi.
 * TUYỆT ĐỐI KHÔNG ghi trường Trạng thái câu (fldXS5oCeg43WPEmY).
 */
export async function linkCauDaChotToTuChen(
  cauRecordId: string,
  tuChenRecordId: string
): Promise<LinkCauDaChotResult> {
  const cleanCauId = cauRecordId.trim();
  const cleanCupRecId = tuChenRecordId.trim();
  if (!cleanCauId || !cleanCupRecId) {
    throw new Error('Thiếu mã bản ghi Câu đã chốt hoặc Tủ Chén để ghi liên kết.');
  }

  const token = (window.localStorage.getItem(AIRTABLE_PAT_KEY) || '').trim();
  if (!token) {
    throw new Error(
      'Chưa có mã Airtable PAT. Bấm nút "Airtable" trên thanh công cụ để dán mã pat... rồi bấm lại để gắn liên kết.'
    );
  }

  const baseId = DEFAULT_TRA_NGUOI_BASE_ID;

  // 1. Kiểm bản ghi Câu đã chốt trước khi ghi (returnFieldsByFieldId=true)
  const existingCau = await callAirtableProxy<AirtableRecordItem>(
    `/${encodeURIComponent(baseId)}/${encodeURIComponent(CAU_DA_CHOT_TABLE_ID)}/${encodeURIComponent(cleanCauId)}?returnFieldsByFieldId=true`,
    token
  );
  const existingCupIds = extractAirtableLinkIds(
    existingCau.fields?.[CAU_DA_CHOT_FIELDS.chen]
  );

  let alreadyLinked = existingCupIds.includes(cleanCupRecId);
  let linkedCupRecordIds = existingCupIds;

  // 2. Chỉ PATCH khi chưa có liên kết — tránh nhân đôi / ghi thừa
  if (!alreadyLinked) {
    const mergedCupIds = Array.from(new Set([...existingCupIds, cleanCupRecId]));
    const patchedCau = await callAirtableProxy<AirtableRecordItem>(
      `/${encodeURIComponent(baseId)}/${encodeURIComponent(CAU_DA_CHOT_TABLE_ID)}/${encodeURIComponent(cleanCauId)}?returnFieldsByFieldId=true`,
      token,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            [CAU_DA_CHOT_FIELDS.chen]: mergedCupIds,
          },
        }),
      }
    );
    linkedCupRecordIds = extractAirtableLinkIds(
      patchedCau.fields?.[CAU_DA_CHOT_FIELDS.chen]
    );
  }

  // 3. Đối chiếu liên kết ngược ở bảng Tủ Chén (fldfxQCQlorNuBFHm)
  const tuChenRec = await callAirtableProxy<AirtableRecordItem>(
    `/${encodeURIComponent(baseId)}/${encodeURIComponent(TU_CHEN_TABLE_ID)}/${encodeURIComponent(cleanCupRecId)}?returnFieldsByFieldId=true`,
    token
  );
  const reverseLinkedCauIds = extractAirtableLinkIds(
    tuChenRec.fields?.[TU_CHEN_FIELDS.cauDaChotLink]
  );

  return {
    cauRecordId: cleanCauId,
    tuChenRecordId: cleanCupRecId,
    alreadyLinked,
    linkedCupRecordIds,
    reverseLinkedCauIds,
  };
}
