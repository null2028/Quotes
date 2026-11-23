import { z } from 'zod';
import {
  computeTnScore,
  TnMetricsInput,
  TnScoreResult,
} from './captionBuilder';

export const TikTokVideoSourceEnum = z.enum(['tra_nguoi', 'reference']);
export type TikTokVideoSource = z.infer<typeof TikTokVideoSourceEnum>;

export const TikTokPillarEnum = z.enum([
  'cong_so',
  'chiem_nghiem',
  'duyen_tinh',
  'van_hoc',
  'khac',
]);
export type TikTokPillar = z.infer<typeof TikTokPillarEnum>;

export const TIKTOK_PILLAR_LABELS: Record<TikTokPillar, string> = {
  cong_so: 'Công sở · Tự trào',
  chiem_nghiem: 'Chiêm nghiệm · Sống chậm',
  duyen_tinh: 'Duyên tình · Thả thính',
  van_hoc: 'Văn học nguyên tác',
  khac: 'Khác',
};

export const TikTokFetchMethodEnum = z.enum(['yt-dlp', 'oembed', 'manual']);
export type TikTokFetchMethod = z.infer<typeof TikTokFetchMethodEnum>;

export const TikTokMetricsSnapshotSchema = z.object({
  capturedAt: z.string(),
  views: z.number().min(0).optional(),
  likes: z.number().min(0).optional(),
  comments: z.number().min(0).optional(),
  shares: z.number().min(0).optional(),
  saves: z.number().min(0).optional(),
  /** Số liệu nội bộ từ TikTok Studio (chủ yếu cho Trà Nguội) */
  completionRate: z.number().min(0).max(100).optional(),
  avgWatchSec: z.number().min(0).optional(),
  retainedAt2sPct: z.number().min(0).max(100).optional(),
  fypPct: z.number().min(0).max(100).optional(),
});

export type TikTokMetricsSnapshot = z.infer<typeof TikTokMetricsSnapshotSchema>;

export const TikTokIntelRecordSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  videoId: z.string().optional(),
  source: TikTokVideoSourceEnum.default('reference'),
  linkedCupId: z.string().optional(),
  authorHandle: z.string().default(''),
  authorName: z.string().optional(),
  caption: z.string().default(''),
  hashtags: z.array(z.string()).default([]),
  durationSec: z.number().min(0).optional(),
  publishedAt: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  pillar: TikTokPillarEnum.optional(),
  hookType: z.string().optional(),
  notes: z.string().optional(),
  latest: TikTokMetricsSnapshotSchema,
  history: z.array(TikTokMetricsSnapshotSchema).default([]),
  fetchMethod: TikTokFetchMethodEnum.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type TikTokIntelRecord = z.infer<typeof TikTokIntelRecordSchema>;

export const TikTokIntelStoreSchema = z.object({
  version: z.literal(1).default(1),
  updatedAt: z.string(),
  records: z.array(TikTokIntelRecordSchema).default([]),
});

export type TikTokIntelStore = z.infer<typeof TikTokIntelStoreSchema>;

export interface TikTokFetchPreview {
  url: string;
  videoId?: string;
  source: TikTokVideoSource;
  authorHandle: string;
  authorName?: string;
  caption: string;
  hashtags: string[];
  durationSec?: number;
  publishedAt?: string;
  thumbnailUrl?: string;
  latest: TikTokMetricsSnapshot;
  fetchMethod: TikTokFetchMethod;
  warning?: string;
}

export interface DerivedTikTokRates {
  watchRatio?: number;
  shareRate?: number;
  saveRate?: number;
  commentRate?: number;
  likeRate?: number;
  tnMetrics: TnMetricsInput;
  tnResult: TnScoreResult;
  hasAnyTnMetric: boolean;
}

/**
 * Kiểm tra chuỗi URL có phải link TikTok hợp lệ hay không.
 */
export function isValidTikTokUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'tiktok.com' ||
      host === 'www.tiktok.com' ||
      host === 'm.tiktok.com' ||
      host === 'vm.tiktok.com' ||
      host === 'vt.tiktok.com'
    );
  } catch {
    return false;
  }
}

/**
 * Trích videoId số từ URL chuẩn tiktok.com/@user/video/1234567890
 */
export function extractTikTokVideoIdFromUrl(rawUrl: string): string | undefined {
  const match = (rawUrl || '').match(/\/(?:video|photo)\/(\d{8,25})/);
  return match ? match[1] : undefined;
}

/**
 * Bóc danh sách hashtag (#...) duy nhất từ caption TikTok.
 */
export function extractHashtagsFromCaption(caption: string): string[] {
  const found = (caption || '').match(/#[\p{L}\p{N}_]+/gu) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of found) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

/**
 * Chuẩn hóa handle về dạng "@handle" (không khoảng trắng).
 */
export function normalizeTikTokHandle(raw?: string): string {
  const clean = (raw || '').trim().replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}

/**
 * Tự nhận diện video thuộc kênh Trà Nguội (@tranguoi.15s) hay kênh tham khảo.
 */
export function detectTikTokSource(
  authorHandle?: string,
  url?: string
): TikTokVideoSource {
  const haystack = `${authorHandle || ''} ${url || ''}`.toLowerCase();
  if (
    haystack.includes('tranguoi.15s') ||
    haystack.includes('@tranguoi') ||
    haystack.includes('/@tranguoi')
  ) {
    return 'tra_nguoi';
  }
  return 'reference';
}

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

/**
 * Tự tính các tỷ lệ từ số liệu thô (views, shares, saves, comments, likes, avgWatchSec)
 * và gọi lại đúng hàm `computeTnScore()` chuẩn của hệ thống.
 */
export function deriveTikTokRates(
  latest: TikTokMetricsSnapshot,
  durationSec?: number
): DerivedTikTokRates {
  const views =
    typeof latest.views === 'number' && latest.views > 0 ? latest.views : 0;

  const shareRate =
    views > 0 && typeof latest.shares === 'number'
      ? roundTo((latest.shares / views) * 100, 2)
      : undefined;
  const saveRate =
    views > 0 && typeof latest.saves === 'number'
      ? roundTo((latest.saves / views) * 100, 2)
      : undefined;
  const commentRate =
    views > 0 && typeof latest.comments === 'number'
      ? roundTo((latest.comments / views) * 100, 2)
      : undefined;
  const likeRate =
    views > 0 && typeof latest.likes === 'number'
      ? roundTo((latest.likes / views) * 100, 2)
      : undefined;

  const watchRatio =
    typeof latest.avgWatchSec === 'number' &&
    latest.avgWatchSec > 0 &&
    typeof durationSec === 'number' &&
    durationSec > 0
      ? roundTo(latest.avgWatchSec / durationSec, 2)
      : undefined;

  const completionRate =
    typeof latest.completionRate === 'number' && latest.completionRate >= 0
      ? roundTo(latest.completionRate, 1)
      : undefined;

  const tnMetrics: TnMetricsInput = {
    ...(completionRate !== undefined ? { completionRate } : {}),
    ...(watchRatio !== undefined ? { watchRatio } : {}),
    ...(shareRate !== undefined ? { shareRate } : {}),
    ...(saveRate !== undefined ? { saveRate } : {}),
    ...(commentRate !== undefined ? { commentRate } : {}),
  };

  const hasAnyTnMetric =
    (completionRate ?? 0) > 0 ||
    (watchRatio ?? 0) > 0 ||
    (shareRate ?? 0) > 0 ||
    (saveRate ?? 0) > 0 ||
    (commentRate ?? 0) > 0;

  const tnResult = computeTnScore(tnMetrics);

  return {
    watchRatio,
    shareRate,
    saveRate,
    commentRate,
    likeRate,
    tnMetrics,
    tnResult,
    hasAnyTnMetric,
  };
}

export interface CupReportContext {
  id: string;
  cupNumber: string;
  title: string;
  syllableCount?: number;
  themeId?: string;
  pacingMode?: string;
  durationSec?: number;
}

function fmtNum(n?: number): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US');
}

function fmtPct(n?: number): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  return `${n.toFixed(2)}%`;
}

function avgOf(values: Array<number | undefined>): number | undefined {
  const valid = values.filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  if (valid.length === 0) return undefined;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function truncateText(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

/**
 * Tạo báo cáo Markdown chuẩn để chủ kênh 1 bấm copy gửi Gemini / Claude phân tích định hướng nội dung.
 */
export function buildTikTokIntelMarkdownReport(
  records: TikTokIntelRecord[],
  cupsById: Record<string, CupReportContext> = {}
): string {
  const traNguoi = records.filter((r) => r.source === 'tra_nguoi');
  const reference = records.filter((r) => r.source === 'reference');

  const lines: string[] = [];
  lines.push('# Báo Cáo Dữ Liệu Video TikTok — Trà Nguội Studio');
  lines.push('');
  lines.push(
    `- **Ngày xuất**: ${new Date().toISOString().slice(0, 10)} · **Tổng video**: ${records.length} (Trà Nguội: ${traNguoi.length} · Kênh tham khảo: ${reference.length})`
  );
  lines.push('');

  const renderGroup = (
    heading: string,
    items: TikTokIntelRecord[],
    includeCupMeta: boolean
  ) => {
    lines.push(`## ${heading} (${items.length} video)`);
    lines.push('');
    if (items.length === 0) {
      lines.push('_Chưa có dữ liệu._');
      lines.push('');
      return;
    }

    if (includeCupMeta) {
      lines.push(
        '| Video / Chén | Mảng | Thời lượng | Views | Like% | Share% | Save% | Cmt% | Compl% | Watch× | TN-Score | Hook / Ghi chú |'
      );
      lines.push(
        '| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |'
      );
    } else {
      lines.push(
        '| Kênh & Caption | Mảng | Thời lượng | Views | Like% | Share% | Save% | Cmt% | TN-Score | Hook / Ghi chú |'
      );
      lines.push(
        '| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |'
      );
    }

    const ratesList = items.map((r) => ({
      rec: r,
      rates: deriveTikTokRates(r.latest, r.durationSec),
    }));

    for (const { rec, rates } of ratesList) {
      const cup = rec.linkedCupId ? cupsById[rec.linkedCupId] : undefined;
      const pillarLabel = rec.pillar ? TIKTOK_PILLAR_LABELS[rec.pillar] : '—';
      const durStr =
        typeof rec.durationSec === 'number' && rec.durationSec > 0
          ? `${rec.durationSec.toFixed(1)}s`
          : '—';
      const scoreStr = rates.hasAnyTnMetric
        ? `**${rates.tnResult.totalScore.toFixed(1)}đ**`
        : '—';
      const noteParts = [
        rec.hookType ? `[Hook: ${rec.hookType}]` : '',
        rec.notes ? truncateText(rec.notes, 90) : '',
      ].filter(Boolean);
      const noteCell = noteParts.join(' ') || '—';

      if (includeCupMeta) {
        const cupLabel = cup
          ? `**Chén ${cup.cupNumber}** (${cup.title}${cup.syllableCount ? ` · ${cup.syllableCount} âm` : ''})`
          : `${rec.authorHandle || '@tranguoi.15s'} · ${truncateText(rec.caption, 42)}`;
        const complStr =
          rates.tnMetrics.completionRate !== undefined
            ? `${rates.tnMetrics.completionRate.toFixed(1)}%`
            : '—';
        const watchStr =
          rates.watchRatio !== undefined ? `${rates.watchRatio.toFixed(2)}×` : '—';
        lines.push(
          `| ${cupLabel} | ${pillarLabel} | ${durStr} | ${fmtNum(rec.latest.views)} | ${fmtPct(rates.likeRate)} | ${fmtPct(rates.shareRate)} | ${fmtPct(rates.saveRate)} | ${fmtPct(rates.commentRate)} | ${complStr} | ${watchStr} | ${scoreStr} | ${noteCell} |`
        );
      } else {
        const refLabel = `**${rec.authorHandle || '(ẩn)'}**: ${truncateText(rec.caption, 50)}`;
        lines.push(
          `| ${refLabel} | ${pillarLabel} | ${durStr} | ${fmtNum(rec.latest.views)} | ${fmtPct(rates.likeRate)} | ${fmtPct(rates.shareRate)} | ${fmtPct(rates.saveRate)} | ${fmtPct(rates.commentRate)} | ${scoreStr} | ${noteCell} |`
        );
      }
    }

    const avgViews = avgOf(items.map((r) => r.latest.views));
    const avgShare = avgOf(ratesList.map((x) => x.rates.shareRate));
    const avgSave = avgOf(ratesList.map((x) => x.rates.saveRate));
    const avgCompl = avgOf(
      ratesList.map((x) => x.rates.tnMetrics.completionRate)
    );
    const avgWatch = avgOf(ratesList.map((x) => x.rates.watchRatio));
    const avgScore = avgOf(
      ratesList
        .filter((x) => x.rates.hasAnyTnMetric)
        .map((x) => x.rates.tnResult.totalScore)
    );

    lines.push('');
    lines.push(
      `> **Trung bình nhóm**: Views \`${avgViews !== undefined ? fmtNum(Math.round(avgViews)) : '—'}\` · Share \`${fmtPct(avgShare)}\` · Save \`${fmtPct(avgSave)}\`${
        includeCupMeta
          ? ` · Compl \`${avgCompl !== undefined ? `${avgCompl.toFixed(1)}%` : '—'}\` · Watch \`${avgWatch !== undefined ? `${avgWatch.toFixed(2)}×` : '—'}\``
          : ''
      } · TN-Score \`${avgScore !== undefined ? `${avgScore.toFixed(1)}đ` : '—'}\``
    );
    lines.push('');
  };

  renderGroup('1. Video Trà Nguội (@tranguoi.15s)', traNguoi, true);
  renderGroup('2. Video Kênh Tham Khảo / Đối Thủ', reference, false);

  lines.push('## 3. Câu hỏi gợi ý để AI phân tích định hướng');
  lines.push(
    '1. Dựa trên số liệu thật ở bảng trên, **mảng nội dung** và **độ dài video (giây)** nào đang có `Completion%`, `Share%`, `Save%` cao nhất?'
  );
  lines.push(
    '2. So với các video tham khảo có tỷ lệ chia sẻ/lưu cao, video Trà Nguội đang mạnh ở điểm nào và hụt ở điểm nào (hook 2 giây đầu, nhịp đọc, cú lật, hay phần lắng cuối)?'
  );
  lines.push(
    '3. Đề xuất 3 thử nghiệm cụ thể (có thể đo được sau 7 ngày) cho 5 Chén tiếp theo.'
  );

  return lines.join('\n') + '\n';
}
