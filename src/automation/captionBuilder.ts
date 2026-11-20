import {
  SkillGioDang,
  SkillKieuMoi,
  VideoInputProps,
} from '../schemas/videoSchema';
import { stripInlineMarkdown } from '../engine/timelineSync';

export type { SkillGioDang, SkillKieuMoi } from '../schemas/videoSchema';

export type PublishSlot = 'Morning' | 'Anytime' | 'Night';

export const BANNED_GENERIC_HASHTAGS = new Set([
  '#fyp',
  '#foryou',
  '#foryoupage',
  '#xuhuong',
  '#viral',
  '#trending',
]);

/**
 * Bảng ánh xạ khung giờ DUY NHẤT giữa:
 * - Skill sáng tác (`gio_dang`): 'sang' | 'trua' | 'chieu' | 'toi'
 * - Engine / Studio (`publishSlot`): 'Morning' | 'Anytime' | 'Night'
 * - Nhãn hiển thị Studio & Airtable
 *
 * Lưu ý mất độ mịn: cả `trua` và `chieu` đều ánh xạ về `Anytime` ("🌤️ Trưa–Chiều").
 * Cup luôn lưu kèm `gioDang` gốc để giữ phân biệt Trưa vs Chiều khi kiểm từ chỉ giờ.
 */
export const GIO_DANG_TO_PUBLISH_SLOT: Record<SkillGioDang, PublishSlot> = {
  sang: 'Morning',
  trua: 'Anytime',
  chieu: 'Anytime',
  toi: 'Night',
};

export const PUBLISH_SLOT_OPTIONS: Array<{
  value: PublishSlot;
  shortLabel: string;
  airtableChoice: string;
  skillGioDangValues: SkillGioDang[];
}> = [
  {
    value: 'Morning',
    shortLabel: '🌅 Sáng',
    airtableChoice: '🌅 Sáng (06:30–08:30)',
    skillGioDangValues: ['sang'],
  },
  {
    value: 'Anytime',
    shortLabel: '🌤️ Chiều',
    airtableChoice: '🌤️ Trưa–Chiều',
    skillGioDangValues: ['trua', 'chieu'],
  },
  {
    value: 'Night',
    shortLabel: '🌙 Tối',
    airtableChoice: '🌙 Tối muộn (21:30–23:00)',
    skillGioDangValues: ['toi'],
  },
];

export const GIO_DANG_LABELS: Record<SkillGioDang, string> = {
  sang: 'Sáng',
  trua: 'Trưa',
  chieu: 'Chiều',
  toi: 'Tối',
};

export const KIEU_MOI_LABELS: Record<SkillKieuMoi, string> = {
  chon_phe: 'Chọn phe',
  tag: 'Tag người',
  viet_tiep: 'Viết tiếp',
  ke_mot_cau: 'Kể một câu',
};

export const MAX_CAPTION_LINE1_WORDS = 25;
export const MAX_SEED_COMMENT_WORDS = 25;
export const RECENT_HISTORY_WINDOW = 10;
/** Ngưỡng Jaccard theo từ trên dòng 1 caption / bình luận so với ~10 Chén gần nhất */
export const RECENT_SIMILARITY_JACCARD_THRESHOLD = 0.45;

export const LEGACY_TEMPLATE_OPENERS: string[] = [
  'đôi dòng ngẫm về',
  'câu chữ nào hôm nay chạm',
  'cho những ngày muốn sống chậm',
  'góc đối chữ quán trà',
];

export interface CaptionSeoAudit {
  hashtagCount: number;
  hasBrandTag: boolean;
  bannedTags: string[];
  accentedTags: string[];
  duplicatesQuoteVerbatim: boolean;
  hookLength: number;
  isClean: boolean;
}

export type PublishingRuleCode =
  | 'empty'
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f';

export type PublishingWarningCode =
  | 'EMPTY_CAPTION'
  | 'EMPTY_SEED_COMMENT'
  | 'HASHTAG_COUNT'
  | 'MISSING_BRAND_TAG'
  | 'BANNED_HASHTAG'
  | 'ACCENTED_HASHTAG'
  | 'DUPLICATES_QUOTE'
  | 'CAPTION_LINE1_TOO_LONG'
  | 'SEED_COMMENT_TOO_LONG'
  | 'SIMILAR_RECENT_CAPTION'
  | 'SIMILAR_RECENT_SEED'
  | 'TIME_SLOT_MISMATCH'
  | 'QUESTION_MARK_COUNT';

export interface PublishingWarning {
  code: PublishingWarningCode;
  rule: PublishingRuleCode;
  severity: 'warning' | 'info';
  target: 'caption' | 'seedComment' | 'both';
  message: string;
}

export interface RecentPublishingEntry {
  cupId: string;
  label: string;
  caption?: string;
  seedComment?: string;
}

export interface PublishingAuditInput {
  caption: string;
  seedComment: string;
  segments: string[];
  gioDang?: SkillGioDang;
  publishSlot?: PublishSlot;
  recentEntries?: RecentPublishingEntry[];
}

export interface PublishingAuditResult {
  warnings: PublishingWarning[];
  reminders: PublishingWarning[];
  seoAudit: CaptionSeoAudit;
  captionLine1Words: number;
  seedCommentWords: number;
  questionMarkCount: number;
  maxCaptionSimilarity: { score: number; matchedLabel: string } | null;
  maxSeedSimilarity: { score: number; matchedLabel: string } | null;
  isClean: boolean;
  isEmpty: boolean;
}

export interface SkillPublishingFields {
  customCaption: string;
  seedComment: string;
  kieuMoi?: SkillKieuMoi;
  gioDang?: SkillGioDang;
  publishSlot?: PublishSlot;
}

export interface TnMetricsInput {
  completionRate?: number;
  watchRatio?: number;
  shareRate?: number;
  saveRate?: number;
  commentRate?: number;
}

export type TnScoreBand = 'breakout' | 'steady' | 'watch' | 'warning';

export interface TnScoreResult {
  totalScore: number;
  band: TnScoreBand;
  bandLabel: string;
  diagnostic: string;
  breakdown: {
    completionPts: number;
    watchRatioPts: number;
    sharePts: number;
    savePts: number;
    commentPts: number;
  };
}

/**
 * Chuẩn hóa `gio_dang` từ skill sáng tác (`sang|trua|chieu|toi`).
 * Không đoán ngầm: giá trị lạ trả `undefined`.
 */
export function normalizeGioDang(raw: unknown): SkillGioDang | undefined {
  if (typeof raw !== 'string') return undefined;
  const norm = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  if (norm === 'sang') return 'sang';
  if (norm === 'trua') return 'trua';
  if (norm === 'chieu') return 'chieu';
  if (norm === 'toi') return 'toi';
  return undefined;
}

/**
 * Chuẩn hóa `kieu_moi` từ skill sáng tác (`chon_phe|tag|viet_tiep|ke_mot_cau`).
 * Không đoán ngầm: giá trị lạ trả `undefined`.
 */
export function normalizeKieuMoi(raw: unknown): SkillKieuMoi | undefined {
  if (typeof raw !== 'string') return undefined;
  const norm = raw.trim().toLowerCase();
  if (
    norm === 'chon_phe' ||
    norm === 'tag' ||
    norm === 'viet_tiep' ||
    norm === 'ke_mot_cau'
  ) {
    return norm;
  }
  return undefined;
}

/**
 * Hàm ánh xạ DUY NHẤT từ `gio_dang` (skill) → `PublishSlot` (Studio/code/Airtable).
 * sang → Morning | trua/chieu → Anytime | toi → Night.
 */
export function mapGioDangToPublishSlot(gioDang: SkillGioDang): PublishSlot {
  return GIO_DANG_TO_PUBLISH_SLOT[gioDang];
}

/**
 * Phân giải khung giờ từ chuỗi skill (`sang|trua|chieu|toi`), mã code (`Morning|Anytime|Night`),
 * hoặc nhãn Airtable (`🌅 Sáng...`, `🌤️ Trưa–Chiều`, `🌙 Tối muộn...`).
 * Không đoán ngầm khi rỗng hoặc không nhận diện được → trả `undefined`.
 */
export function parsePublishSlot(raw: unknown): PublishSlot | undefined {
  const fromGio = normalizeGioDang(raw);
  if (fromGio) return mapGioDangToPublishSlot(fromGio);
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim();
  if (!text) return undefined;
  const lower = text.toLowerCase();
  if (lower === 'morning' || /sáng|06:30|08:30/i.test(text)) return 'Morning';
  if (lower === 'night' || /tối|đêm|khuya|21:30|23:00/i.test(text)) {
    return 'Night';
  }
  if (lower === 'anytime' || /trưa|chiều/i.test(text)) return 'Anytime';
  return undefined;
}

export function formatPublishTimeLabel(
  gioDang?: SkillGioDang,
  publishSlot?: PublishSlot
): string {
  if (gioDang) return GIO_DANG_LABELS[gioDang];
  if (publishSlot === 'Morning') return 'Sáng';
  if (publishSlot === 'Night') return 'Tối';
  if (publishSlot === 'Anytime') return 'Trưa–Chiều';
  return 'Chưa chọn';
}

/**
 * Ghép `caption` (mảng 2 dòng hoặc chuỗi) + `hashtag[]` từ skill thành `customCaption`.
 * Nếu cả hai đều trống → trả chuỗi rỗng `""`, không tự bịa khuôn.
 */
export function composeCaptionWithHashtags(
  captionInput: unknown,
  hashtagInput?: unknown
): string {
  let bodyLines: string[] = [];
  if (Array.isArray(captionInput)) {
    bodyLines = captionInput
      .map((line) => String(line ?? '').trim())
      .filter((line) => line.length > 0);
  } else if (typeof captionInput === 'string') {
    bodyLines = captionInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  let rawTags: string[] = [];
  if (Array.isArray(hashtagInput)) {
    rawTags = hashtagInput
      .map((t) => String(t ?? '').trim())
      .filter((t) => t.length > 0);
  } else if (typeof hashtagInput === 'string' && hashtagInput.trim()) {
    rawTags = hashtagInput
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0);
  }

  const normalizedTags: string[] = [];
  const existingInBody = new Set(extractCaptionHashtags(bodyLines.join('\n')));
  const seenAdded = new Set<string>();

  for (const tag of rawTags) {
    const withHash = tag.startsWith('#') ? tag : `#${tag}`;
    const key = withHash.toLowerCase();
    if (existingInBody.has(key) || seenAdded.has(key)) continue;
    seenAdded.add(key);
    normalizedTags.push(withHash);
  }

  const parts: string[] = [...bodyLines];
  if (normalizedTags.length > 0) {
    parts.push(normalizedTags.join(' '));
  }
  return parts.join('\n').trim();
}

/**
 * Đọc các trường phần đăng bài từ JSON skill sáng tác hoặc Gói Chén / CupBundle.
 * Thiếu trường nào thì để rỗng / `undefined` — KHÔNG tự sinh khuôn.
 */
export function extractSkillPublishingFields(
  src: Record<string, unknown>
): SkillPublishingFields {
  const captionSource =
    src.caption !== undefined
      ? src.caption
      : src.customCaption !== undefined
        ? src.customCaption
        : src.captionText;
  const hashtagSource =
    src.hashtag !== undefined ? src.hashtag : src.hashtags;

  const customCaption = composeCaptionWithHashtags(
    captionSource,
    hashtagSource
  );

  const rawSeed =
    src.binh_luan !== undefined ? src.binh_luan : src.seedComment;
  const seedComment =
    typeof rawSeed === 'string' ? rawSeed.trim() : '';

  const kieuMoi = normalizeKieuMoi(
    src.kieu_moi !== undefined ? src.kieu_moi : src.kieuMoi
  );

  const gioDang = normalizeGioDang(
    src.gio_dang !== undefined ? src.gio_dang : src.gioDang
  );

  const publishSlot = gioDang
    ? mapGioDangToPublishSlot(gioDang)
    : parsePublishSlot(
        src.publishSlot !== undefined ? src.publishSlot : src.slot
      );

  return {
    customCaption,
    seedComment,
    kieuMoi,
    gioDang,
    publishSlot,
  };
}

/**
 * Trả về caption đã lưu trong `props.customCaption`.
 * Nếu chưa có → trả chuỗi rỗng `""` (engine không còn tự viết theo khuôn).
 */
export function resolveCupCaption(
  _id: string,
  props: Pick<VideoInputProps, 'customCaption'>
): string {
  return (props.customCaption ?? '').trim();
}

export function buildTraNguoiCaption(
  id: string,
  props: Pick<VideoInputProps, 'customCaption'>
): string {
  return resolveCupCaption(id, props);
}

/**
 * Thang điểm Cộng hưởng TN-Score (Chuẩn 100 Điểm | Trần tối đa 138.75 Điểm)
 * Đo sau 7 ngày đăng để định lượng quyết định thăng hạng từ bảng W -> bảng Q:
 * 1. Completion Rate (chuẩn 80%, tối đa 1.25x = 37.5đ): min(Completion% / 80, 1.25) * 30
 * 2. Watch Ratio (Avg Watch / 15s, chuẩn 1.10x, tối đa 1.35x = 33.75đ): min(WatchRatio / 1.10, 1.35) * 25
 * 3. Share Rate (chuẩn 1.20%, tối đa 1.50x = 30.0đ): min(Share% / 1.20, 1.50) * 20
 * 4. Save Rate (chuẩn 2.50%, tối đa 1.50x = 22.5đ): min(Save% / 2.50, 1.50) * 15
 * 5. Comment Rate (chuẩn 0.50%, tối đa 1.50x = 15.0đ): min(Comment% / 0.50, 1.50) * 10
 */
export function computeTnScore(metrics: TnMetricsInput): TnScoreResult {
  const completion = Math.max(0, Number(metrics.completionRate) || 0);
  const watchRatio = Math.max(0, Number(metrics.watchRatio) || 0);
  const share = Math.max(0, Number(metrics.shareRate) || 0);
  const save = Math.max(0, Number(metrics.saveRate) || 0);
  const comment = Math.max(0, Number(metrics.commentRate) || 0);

  const completionPts = Math.min(completion / 80, 1.25) * 30;
  const watchRatioPts = Math.min(watchRatio / 1.1, 1.35) * 25;
  const sharePts = Math.min(share / 1.2, 1.5) * 20;
  const savePts = Math.min(save / 2.5, 1.5) * 15;
  const commentPts = Math.min(comment / 0.5, 1.5) * 10;

  const rawTotal =
    completionPts + watchRatioPts + sharePts + savePts + commentPts;
  const totalScore = Math.round(rawTotal * 100) / 100;

  let band: TnScoreBand = 'steady';
  let bandLabel = '🌿 Giữ nhịp (75–109đ)';
  let diagnostic =
    'Nhóm Giữ nhịp: Duy trì sản xuất đều theo tỷ trọng 40–30–20–10.';

  if (totalScore >= 110) {
    band = 'breakout';
    bandLabel = '🚀 Bứt phá (≥110đ)';
    diagnostic =
      'Đủ chuẩn thăng hạng W → Kho Q! Nên viết thêm 3 biến thể mới cùng mô-típ chơi chữ hoặc cặp đạo cụ này cho lô tuần tới.';
  } else if (totalScore >= 75) {
    band = 'steady';
    bandLabel = '🌿 Giữ nhịp (75–109đ)';
    diagnostic =
      'Nhịp giữ chân ổn định — tiếp tục duy trì theo tỷ trọng danh mục định kỳ.';
  } else if (totalScore >= 50) {
    band = 'watch';
    bandLabel = '🌤️ Cần tối ưu (50–74đ)';
    diagnostic =
      'Nên thả bình luận mồi sớm hơn để kéo Watch Ratio vượt 1.10x và rà lại độ gãy gọn của câu mở đầu.';
  } else {
    band = 'warning';
    bandLabel = '⚠️ Cảnh báo (<50đ)';
    const lowCompletion = completion > 0 && completion < 55;
    diagnostic = lowCompletion
      ? 'Retention rơi sớm: kiểm tra tư thế đạo cụ 0.0s (mốc 1–3s) và đôn thời điểm tô đỏ pivotWord lên 5.5s–6.0s (mốc 7s). Giữ nguyên video cũ, tuyệt đối không xóa đăng lại.'
      : 'Kiểm tra biểu đồ Retention tại 1s, 3s (khung hình 0.0s) và 7s (đôn pivotWord lên 5.5s–6.0s). Giữ nguyên video trên kênh, không xóa đăng lại.';
  }

  return {
    totalScore,
    band,
    bandLabel,
    diagnostic,
    breakdown: {
      completionPts: Math.round(completionPts * 10) / 10,
      watchRatioPts: Math.round(watchRatioPts * 10) / 10,
      sharePts: Math.round(sharePts * 10) / 10,
      savePts: Math.round(savePts * 10) / 10,
      commentPts: Math.round(commentPts * 10) / 10,
    },
  };
}

export function extractCaptionHashtags(caption: string): string[] {
  const matches = caption.match(/#[\p{L}\p{N}_]+/gu);
  return matches ? matches.map((t) => t.toLowerCase()) : [];
}

export function extractRawCaptionHashtags(caption: string): string[] {
  const matches = caption.match(/#[\p{L}\p{N}_]+/gu);
  return matches ? [...matches] : [];
}

export function countCaptionHashtags(caption: string): number {
  return extractCaptionHashtags(caption).length;
}

export function hasVietnameseAccentInHashtag(tag: string): boolean {
  const body = tag.replace(/^#/, '');
  return /[^\x00-\x7F]/.test(body);
}

export function stripBannedHashtags(caption: string): string {
  let cleaned = caption.replace(
    /(^|\s)#(fyp|foryou|foryoupage|xuhuong|viral|trending)(?=\s|$)/giu,
    ' '
  );
  cleaned = cleaned
    .split('\n')
    .map((line) => line.replace(/\s{2,}/g, ' ').trim())
    .join('\n')
    .trim();
  if (cleaned && !/#tranguoi\b/i.test(cleaned)) {
    cleaned = `${cleaned}\n#tranguoi`.trim();
  }
  return cleaned;
}

function normalizeTextCompare(s: string): string {
  return s
    .replace(/\*+/g, '')
    .toLowerCase()
    .replace(/[.,;!?…""''“”‘’()—–\-:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractFirstCaptionLine(caption: string): string {
  const nonTagLines = caption
    .split(/\r?\n/)
    .map((l) => l.replace(/#[\p{L}\p{N}_]+/gu, '').trim())
    .filter((l) => l.length > 0);
  return nonTagLines[0] || '';
}

function stripHashtagsFromText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/#[\p{L}\p{N}_]+/gu, '').trim())
    .filter((l) => l.length > 0)
    .join('\n');
}

export function countVietnameseWords(text: string): number {
  const cleaned = text
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/[^\p{L}\p{N}\s/]+/gu, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned
    .split(/\s+/)
    .filter((tok) => /[\p{L}\p{N}]/u.test(tok)).length;
}

function tokenizeWordsForJaccard(text: string): Set<string> {
  const cleaned = normalizeTextCompare(text.replace(/#[\p{L}\p{N}_]+/gu, ' '));
  if (!cleaned) return new Set();
  const tokens = cleaned
    .split(/\s+/)
    .filter((tok) => /[\p{L}\p{N}]/u.test(tok));
  return new Set(tokens);
}

/**
 * Độ giống Jaccard theo tập từ (0..1) giữa 2 đoạn câu.
 */
export function computeWordJaccardSimilarity(a: string, b: string): number {
  const setA = tokenizeWordsForJaccard(a);
  const setB = tokenizeWordsForJaccard(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function auditTikTokSeoCaption(
  caption: string,
  segments: string[]
): CaptionSeoAudit {
  const rawTags = extractRawCaptionHashtags(caption);
  const tags = rawTags.map((t) => t.toLowerCase());
  const hashtagCount = tags.length;
  const hasBrandTag = tags.includes('#tranguoi');
  const bannedTags = Array.from(
    new Set(tags.filter((t) => BANNED_GENERIC_HASHTAGS.has(t)))
  );
  const accentedTags = Array.from(
    new Set(rawTags.filter((t) => hasVietnameseAccentInHashtag(t)))
  );

  const nonTagLines = caption
    .split(/\r?\n/)
    .map((l) => l.replace(/#[\p{L}\p{N}_]+/gu, '').trim())
    .filter((l) => l.length > 0);
  const firstHook = nonTagLines[0] || '';
  const allNonTagNorm = normalizeTextCompare(nonTagLines.join(' '));
  const hookNorm = normalizeTextCompare(firstHook);

  const segNorms = segments
    .map((s) => normalizeTextCompare(stripInlineMarkdown(s)))
    .filter((s) => s.length >= 12);
  const fullQuoteNorm = normalizeTextCompare(
    segments.map((s) => stripInlineMarkdown(s)).join(' ')
  );

  const duplicatesQuoteVerbatim =
    (hookNorm.length >= 14 &&
      (hookNorm === fullQuoteNorm ||
        segNorms.some((seg) => hookNorm === seg || hookNorm.includes(seg)))) ||
    (fullQuoteNorm.length >= 14 && allNonTagNorm.includes(fullQuoteNorm));

  const isClean =
    hasBrandTag &&
    hashtagCount >= 3 &&
    hashtagCount <= 5 &&
    bannedTags.length === 0 &&
    accentedTags.length === 0 &&
    !duplicatesQuoteVerbatim &&
    firstHook.length >= 12;

  return {
    hashtagCount,
    hasBrandTag,
    bannedTags,
    accentedTags,
    duplicatesQuoteVerbatim,
    hookLength: firstHook.length,
    isClean,
  };
}

type TimeCueBucket = 'morning' | 'noon' | 'afternoon' | 'night';

const TIME_CUE_PATTERNS: Array<{
  bucket: TimeCueBucket;
  label: string;
  regex: RegExp;
}> = [
  {
    bucket: 'morning',
    label: 'buổi sáng',
    regex:
      /(?:^|[^\p{L}])(sáng giờ|sáng nay|buổi sáng|đầu sáng|sáng sớm)(?=$|[^\p{L}])/iu,
  },
  {
    bucket: 'noon',
    label: 'buổi trưa',
    regex: /(?:^|[^\p{L}])(trưa nay|buổi trưa|giờ trưa|giữa trưa)(?=$|[^\p{L}])/iu,
  },
  {
    bucket: 'afternoon',
    label: 'buổi chiều',
    regex:
      /(?:^|[^\p{L}])(chiều nay|buổi chiều|cuối chiều|chiều muộn)(?=$|[^\p{L}])/iu,
  },
  {
    bucket: 'night',
    label: 'buổi tối/đêm',
    regex:
      /(?:^|[^\p{L}])(tối nay|buổi tối|đêm nay|đêm muộn|khuya rồi|đêm khuya|nửa đêm)(?=$|[^\p{L}])/iu,
  },
];

function getAllowedTimeCueBuckets(
  gioDang?: SkillGioDang,
  publishSlot?: PublishSlot
): Set<TimeCueBucket> | null {
  if (gioDang === 'sang') return new Set(['morning']);
  if (gioDang === 'trua') return new Set(['noon']);
  if (gioDang === 'chieu') return new Set(['afternoon']);
  if (gioDang === 'toi') return new Set(['night']);
  if (publishSlot === 'Morning') return new Set(['morning']);
  if (publishSlot === 'Anytime') return new Set(['noon', 'afternoon']);
  if (publishSlot === 'Night') return new Set(['night']);
  return null;
}

/**
 * Rút ~10 Chén gần nhất (không tính Chén hiện tại) làm tập đối chiếu lặp khuôn (mục d).
 */
export function buildRecentPublishingHistory(
  cups: Array<{
    id: string;
    cupNumber?: string;
    captionText?: string;
    props?: { customCaption?: string; seedComment?: string; title?: string };
    publishTrack?: { seedComment?: string };
  }>,
  excludeCupId?: string,
  limit = RECENT_HISTORY_WINDOW
): RecentPublishingEntry[] {
  const entries: RecentPublishingEntry[] = [];
  for (let i = cups.length - 1; i >= 0 && entries.length < limit; i -= 1) {
    const c = cups[i];
    if (!c || (excludeCupId && c.id === excludeCupId)) continue;
    const caption = (c.props?.customCaption ?? c.captionText ?? '').trim();
    const seedComment = (
      c.props?.seedComment ??
      c.publishTrack?.seedComment ??
      ''
    ).trim();
    if (!caption && !seedComment) continue;
    const label = c.cupNumber ? `Chén ${c.cupNumber}` : c.id;
    entries.push({
      cupId: c.id,
      label,
      caption: caption || undefined,
      seedComment: seedComment || undefined,
    });
  }
  return entries;
}

/**
 * Bộ kiểm định CẢNH BÁO VÀNG (không bao giờ chặn) cho phần đăng bài từ skill sáng tác:
 * - Thiếu caption / bình luận → cảnh báo vàng.
 * - (a) Hashtag 3–5 thẻ, có #tranguoi, không thẻ cấm, không dấu tiếng Việt.
 * - (b) Caption không lặp nguyên văn câu quote.
 * - (c) Dòng 1 caption ≤ 25 chữ; bình luận mồi ≤ 25 chữ.
 * - (d) Giống khung (Jaccard ≥ 0.45 hoặc mẫu khuôn cũ) với ~10 caption/bình luận gần nhất.
 * - (e) Từ chỉ giờ ("sáng giờ", "buổi sáng", "khuya"…) không khớp `gio_dang` / khung giờ.
 * - (f) Tổng số dấu `?` trong caption + bình luận > 1 → chỉ nhắc (`reminders`, severity 'info').
 */
export function auditPublishingCopy(
  input: PublishingAuditInput
): PublishingAuditResult {
  const caption = (input.caption ?? '').trim();
  const seedComment = (input.seedComment ?? '').trim();
  const segments = input.segments ?? [];
  const recentEntries = (input.recentEntries ?? []).slice(
    0,
    RECENT_HISTORY_WINDOW
  );

  const warnings: PublishingWarning[] = [];
  const reminders: PublishingWarning[] = [];
  const seoAudit = auditTikTokSeoCaption(caption, segments);

  const firstLine = extractFirstCaptionLine(caption);
  const captionLine1Words = countVietnameseWords(firstLine);
  const seedCommentWords = countVietnameseWords(seedComment);

  const captionBodyNoTags = stripHashtagsFromText(caption);
  const questionMarkCount = (
    `${captionBodyNoTags} ${seedComment}`.match(/\?/g) || []
  ).length;

  let maxCaptionSimilarity: { score: number; matchedLabel: string } | null =
    null;
  let maxSeedSimilarity: { score: number; matchedLabel: string } | null = null;

  // 0. Trống caption / bình luận
  if (!caption) {
    warnings.push({
      code: 'EMPTY_CAPTION',
      rule: 'empty',
      severity: 'warning',
      target: 'caption',
      message: 'Chưa có caption — dán từ skill sáng tác',
    });
  }
  if (!seedComment) {
    warnings.push({
      code: 'EMPTY_SEED_COMMENT',
      rule: 'empty',
      severity: 'warning',
      target: 'seedComment',
      message: 'Chưa có bình luận mồi — dán từ skill sáng tác',
    });
  }

  // (a) Hashtag: 3-5 thẻ, có #tranguoi, không thẻ cấm, không dấu tiếng Việt
  if (caption) {
    if (seoAudit.hashtagCount < 3 || seoAudit.hashtagCount > 5) {
      warnings.push({
        code: 'HASHTAG_COUNT',
        rule: 'a',
        severity: 'warning',
        target: 'caption',
        message: `Có ${seoAudit.hashtagCount} hashtag (nên từ 3–5 thẻ)`,
      });
    }
    if (!seoAudit.hasBrandTag) {
      warnings.push({
        code: 'MISSING_BRAND_TAG',
        rule: 'a',
        severity: 'warning',
        target: 'caption',
        message: 'Thiếu thẻ định danh #tranguoi',
      });
    }
    if (seoAudit.bannedTags.length > 0) {
      warnings.push({
        code: 'BANNED_HASHTAG',
        rule: 'a',
        severity: 'warning',
        target: 'caption',
        message: `Có thẻ cấm: ${seoAudit.bannedTags.join(', ')}`,
      });
    }
    if (seoAudit.accentedTags.length > 0) {
      warnings.push({
        code: 'ACCENTED_HASHTAG',
        rule: 'a',
        severity: 'warning',
        target: 'caption',
        message: `Hashtag có dấu tiếng Việt: ${seoAudit.accentedTags.join(', ')} (nên viết không dấu)`,
      });
    }

    // (b) Caption không lặp nguyên văn câu quote
    if (seoAudit.duplicatesQuoteVerbatim) {
      warnings.push({
        code: 'DUPLICATES_QUOTE',
        rule: 'b',
        severity: 'warning',
        target: 'caption',
        message: 'Caption đang lặp nguyên văn câu quote trên màn hình',
      });
    }

    // (c) Dòng 1 caption ≤ 25 chữ
    if (captionLine1Words > MAX_CAPTION_LINE1_WORDS) {
      warnings.push({
        code: 'CAPTION_LINE1_TOO_LONG',
        rule: 'c',
        severity: 'warning',
        target: 'caption',
        message: `Caption dòng 1 dài ${captionLine1Words} chữ (nên ≤ ${MAX_CAPTION_LINE1_WORDS} chữ)`,
      });
    }

    // (d) Giống khung dòng 1 với ~10 caption gần nhất (Jaccard theo từ) hoặc mẫu khuôn cũ
    if (firstLine) {
      for (const entry of recentEntries) {
        if (!entry.caption) continue;
        const otherFirstLine = extractFirstCaptionLine(entry.caption);
        if (!otherFirstLine) continue;
        const score = computeWordJaccardSimilarity(firstLine, otherFirstLine);
        if (!maxCaptionSimilarity || score > maxCaptionSimilarity.score) {
          maxCaptionSimilarity = { score, matchedLabel: entry.label };
        }
      }
      const firstLineLower = firstLine.toLowerCase();
      const matchedLegacy = LEGACY_TEMPLATE_OPENERS.find((phrase) =>
        firstLineLower.includes(phrase)
      );
      if (
        maxCaptionSimilarity &&
        maxCaptionSimilarity.score >= RECENT_SIMILARITY_JACCARD_THRESHOLD
      ) {
        warnings.push({
          code: 'SIMILAR_RECENT_CAPTION',
          rule: 'd',
          severity: 'warning',
          target: 'caption',
          message: `Caption dòng 1 giống khung ${maxCaptionSimilarity.matchedLabel} (Jaccard ${Math.round(maxCaptionSimilarity.score * 100)}% ≥ ${Math.round(RECENT_SIMILARITY_JACCARD_THRESHOLD * 100)}%)`,
        });
      } else if (matchedLegacy) {
        warnings.push({
          code: 'SIMILAR_RECENT_CAPTION',
          rule: 'd',
          severity: 'warning',
          target: 'caption',
          message: `Caption dính khuôn mở cũ "${matchedLegacy}…"`,
        });
      }
    }
  }

  // (c) & (d) cho bình luận mồi
  if (seedComment) {
    if (seedCommentWords > MAX_SEED_COMMENT_WORDS) {
      warnings.push({
        code: 'SEED_COMMENT_TOO_LONG',
        rule: 'c',
        severity: 'warning',
        target: 'seedComment',
        message: `Bình luận mồi dài ${seedCommentWords} chữ (nên ≤ ${MAX_SEED_COMMENT_WORDS} chữ)`,
      });
    }

    for (const entry of recentEntries) {
      if (!entry.seedComment) continue;
      const score = computeWordJaccardSimilarity(
        seedComment,
        entry.seedComment
      );
      if (!maxSeedSimilarity || score > maxSeedSimilarity.score) {
        maxSeedSimilarity = { score, matchedLabel: entry.label };
      }
    }
    const seedLower = seedComment.toLowerCase();
    const matchedLegacySeed = LEGACY_TEMPLATE_OPENERS.find((phrase) =>
      seedLower.includes(phrase)
    );
    if (
      maxSeedSimilarity &&
      maxSeedSimilarity.score >= RECENT_SIMILARITY_JACCARD_THRESHOLD
    ) {
      warnings.push({
        code: 'SIMILAR_RECENT_SEED',
        rule: 'd',
        severity: 'warning',
        target: 'seedComment',
        message: `Bình luận mồi giống khung ${maxSeedSimilarity.matchedLabel} (Jaccard ${Math.round(maxSeedSimilarity.score * 100)}% ≥ ${Math.round(RECENT_SIMILARITY_JACCARD_THRESHOLD * 100)}%)`,
      });
    } else if (matchedLegacySeed) {
      warnings.push({
        code: 'SIMILAR_RECENT_SEED',
        rule: 'd',
        severity: 'warning',
        target: 'seedComment',
        message: `Bình luận mồi dính khuôn cũ "${matchedLegacySeed}…"`,
      });
    }
  }

  // (e) Từ chỉ giờ không khớp gio_dang / khung giờ đăng
  const allowedBuckets = getAllowedTimeCueBuckets(
    input.gioDang,
    input.publishSlot
  );
  if (allowedBuckets) {
    const slotLabel = formatPublishTimeLabel(input.gioDang, input.publishSlot);
    const checkTimeMismatch = (
      text: string,
      target: 'caption' | 'seedComment',
      fieldName: string
    ) => {
      if (!text) return;
      for (const cue of TIME_CUE_PATTERNS) {
        if (allowedBuckets.has(cue.bucket)) continue;
        const m = text.match(cue.regex);
        if (m && m[1]) {
          warnings.push({
            code: 'TIME_SLOT_MISMATCH',
            rule: 'e',
            severity: 'warning',
            target,
            message: `${fieldName} nhắc "${m[1]}" (${cue.label}) nhưng khung đăng là ${slotLabel}`,
          });
          break;
        }
      }
    };
    checkTimeMismatch(captionBodyNoTags, 'caption', 'Caption');
    checkTimeMismatch(seedComment, 'seedComment', 'Bình luận mồi');
  }

  // (f) Số dấu hỏi trong caption + bình luận > 1 (chỉ nhắc, không tính là cảnh báo)
  if (questionMarkCount > 1) {
    reminders.push({
      code: 'QUESTION_MARK_COUNT',
      rule: 'f',
      severity: 'info',
      target: 'both',
      message: `Nhắc: có ${questionMarkCount} dấu hỏi (?) trong caption + bình luận (chỉ nhắc để giữ gọn nhịp hỏi)`,
    });
  }

  return {
    warnings,
    reminders,
    seoAudit,
    captionLine1Words,
    seedCommentWords,
    questionMarkCount,
    maxCaptionSimilarity,
    maxSeedSimilarity,
    isClean: warnings.length === 0,
    isEmpty: !caption && !seedComment,
  };
}
