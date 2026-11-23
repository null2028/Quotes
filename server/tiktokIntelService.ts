import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  detectTikTokSource,
  extractHashtagsFromCaption,
  extractTikTokVideoIdFromUrl,
  isValidTikTokUrl,
  normalizeTikTokHandle,
  TikTokFetchPreview,
  TikTokIntelRecord,
  TikTokIntelRecordSchema,
  TikTokIntelStore,
  TikTokIntelStoreSchema,
  TikTokMetricsSnapshot,
} from '../src/automation/tiktokIntel';

const execFileAsync = promisify(execFile);

const PROJECT_ROOT = path.resolve(__dirname, '..');
export const TIKTOK_INTEL_DATA_PATH = path.resolve(
  PROJECT_ROOT,
  'data/tiktok-intel.json'
);

export function resolveYtDlpBinary(): string | null {
  if (process.env.YT_DLP_BIN !== undefined) {
    const explicit = process.env.YT_DLP_BIN.trim();
    if (!explicit) return null;
    return fs.existsSync(explicit) ? explicit : null;
  }
  for (const cand of ['/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp']) {
    if (fs.existsSync(cand)) {
      return cand;
    }
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const full = path.join(dir, 'yt-dlp');
    if (fs.existsSync(full)) {
      return full;
    }
  }
  return null;
}

export function loadTikTokIntelStore(): TikTokIntelStore {
  if (!fs.existsSync(TIKTOK_INTEL_DATA_PATH)) {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      records: [],
    };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(TIKTOK_INTEL_DATA_PATH, 'utf-8'));
    const parsed = TikTokIntelStoreSchema.safeParse(raw);
    if (parsed.success) {
      return parsed.data;
    }
  } catch (err) {
    console.warn('[TikTokIntel] Không đọc được data/tiktok-intel.json:', err);
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    records: [],
  };
}

function saveTikTokIntelStore(store: TikTokIntelStore): void {
  const dir = path.dirname(TIKTOK_INTEL_DATA_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${TIKTOK_INTEL_DATA_PATH}.tmp-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmpPath, TIKTOK_INTEL_DATA_PATH);
}

function toFiniteNonNeg(val: unknown): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
    return undefined;
  }
  return val;
}

function formatYtDlpUploadDate(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim();
  if (/^\d{8}$/.test(clean)) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
  }
  return undefined;
}

function snapshotMetricsEqual(
  a: TikTokMetricsSnapshot,
  b: TikTokMetricsSnapshot
): boolean {
  return (
    a.views === b.views &&
    a.likes === b.likes &&
    a.comments === b.comments &&
    a.shares === b.shares &&
    a.saves === b.saves &&
    a.completionRate === b.completionRate &&
    a.avgWatchSec === b.avgWatchSec &&
    a.retainedAt2sPct === b.retainedAt2sPct &&
    a.fypPct === b.fypPct
  );
}

async function fetchViaOembed(
  url: string,
  warning?: string
): Promise<TikTokFetchPreview> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'TraNguoiStudio/3.1',
          Accept: 'application/json',
        },
      }
    );
    if (!resp.ok) {
      throw new Error(`oEmbed HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as Record<string, unknown>;
    const caption = String(data.title || '').trim();
    const authorHandle = normalizeTikTokHandle(
      String(data.author_unique_id || '') ||
        String(data.author_url || '').split('/@')[1]?.split(/[/?#]/)[0] ||
        url.split('/@')[1]?.split(/[/?#]/)[0]
    );
    const authorName = String(data.author_name || '').trim() || undefined;
    const thumbnailUrl = String(data.thumbnail_url || '').trim() || undefined;
    const videoId =
      String(data.embed_product_id || '').trim() ||
      extractTikTokVideoIdFromUrl(url);
    return {
      url,
      videoId: videoId || undefined,
      source: detectTikTokSource(authorHandle, url),
      authorHandle,
      authorName,
      caption,
      hashtags: extractHashtagsFromCaption(caption),
      thumbnailUrl,
      latest: {
        capturedAt: new Date().toISOString(),
      },
      fetchMethod: 'oembed',
      warning:
        warning ||
        'Đã lấy metadata cơ bản qua TikTok oEmbed. Nhập nhanh Views/Likes/Shares/Saves nếu cần.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lấy metadata + số liệu công khai của 1 video TikTok.
 * Ưu tiên `yt-dlp --dump-single-json --no-download` chạy cục bộ; tự fallback sang TikTok oEmbed nếu yt-dlp chưa cài hoặc lỗi.
 */
export async function fetchTikTokMetadata(
  rawUrl: string
): Promise<TikTokFetchPreview> {
  const url = (rawUrl || '').trim();
  if (!isValidTikTokUrl(url)) {
    throw new Error(
      'Link không hợp lệ. Vui lòng dán link TikTok (tiktok.com, vt.tiktok.com, hoặc vm.tiktok.com).'
    );
  }

  const ytDlpBin = resolveYtDlpBinary();
  if (!ytDlpBin) {
    return fetchViaOembed(
      url,
      'Chưa tìm thấy yt-dlp trên máy (chạy `brew install yt-dlp` để kéo tự động views/likes/shares/thời lượng). Đã tự chuyển sang TikTok oEmbed.'
    );
  }

  try {
    const { stdout } = await execFileAsync(
      ytDlpBin,
      [
        '--dump-single-json',
        '--no-download',
        '--no-warnings',
        '--socket-timeout',
        '15',
        url,
      ],
      {
        timeout: 22000,
        maxBuffer: 8 * 1024 * 1024,
        env: {
          ...process.env,
          PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}`,
        },
      }
    );

    const parsed = JSON.parse(stdout) as Record<string, unknown>;
    const videoId =
      String(parsed.id || '').trim() || extractTikTokVideoIdFromUrl(url);
    const canonicalUrl =
      String(parsed.webpage_url || '').trim() || url;
    const urlHandle = canonicalUrl.split('/@')[1]?.split(/[/?#]/)[0] || '';
    const rawUploader = String(parsed.uploader || '').trim();
    const authorHandle = normalizeTikTokHandle(
      urlHandle ||
        (rawUploader && !/^\d+$/.test(rawUploader) ? rawUploader : '') ||
        String(parsed.creator || parsed.uploader_id || '')
    );
    const authorName =
      String(parsed.creator || parsed.uploader || '').trim() || undefined;
    const caption = String(parsed.description || parsed.title || '').trim();
    const durationSec = toFiniteNonNeg(parsed.duration);
    const publishedAt = formatYtDlpUploadDate(parsed.upload_date);
    const thumbnailUrl = String(parsed.thumbnail || '').trim() || undefined;

    const latest: TikTokMetricsSnapshot = {
      capturedAt: new Date().toISOString(),
      views: toFiniteNonNeg(parsed.view_count),
      likes: toFiniteNonNeg(parsed.like_count),
      comments: toFiniteNonNeg(parsed.comment_count),
      shares: toFiniteNonNeg(parsed.repost_count),
    };

    return {
      url: canonicalUrl,
      videoId: videoId || undefined,
      source: detectTikTokSource(authorHandle, canonicalUrl),
      authorHandle,
      authorName,
      caption,
      hashtags: extractHashtagsFromCaption(caption),
      durationSec,
      publishedAt,
      thumbnailUrl,
      latest,
      fetchMethod: 'yt-dlp',
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const shortErr = errMsg.split('\n')[0].slice(0, 140);
    return fetchViaOembed(
      url,
      `yt-dlp không kéo được lúc này (${shortErr}). Đã tự chuyển sang TikTok oEmbed — bạn có thể điền nhanh Views/Likes/Shares/Saves.`
    );
  }
}

export function upsertTikTokIntelRecord(
  input: Partial<TikTokIntelRecord> & { url: string }
): { record: TikTokIntelRecord; records: TikTokIntelRecord[] } {
  const store = loadTikTokIntelStore();
  const nowIso = new Date().toISOString();
  const cleanUrl = (input.url || '').trim();
  const videoId =
    (input.videoId || '').trim() || extractTikTokVideoIdFromUrl(cleanUrl);
  const existingIdx = store.records.findIndex(
    (r) =>
      (input.id && r.id === input.id) ||
      (videoId && r.videoId && r.videoId === videoId) ||
      r.url === cleanUrl
  );
  const existing = existingIdx >= 0 ? store.records[existingIdx] : undefined;

  const caption = String(input.caption ?? existing?.caption ?? '').trim();
  const hashtags =
    Array.isArray(input.hashtags) && input.hashtags.length > 0
      ? input.hashtags
      : extractHashtagsFromCaption(caption);
  const authorHandle = normalizeTikTokHandle(
    input.authorHandle ?? existing?.authorHandle
  );

  const incomingLatest: TikTokMetricsSnapshot = {
    ...(existing?.latest || { capturedAt: nowIso }),
    ...(input.latest || {}),
    capturedAt: input.latest?.capturedAt || nowIso,
  };

  const history: TikTokMetricsSnapshot[] = [...(existing?.history || [])];
  if (existing?.latest) {
    if (!snapshotMetricsEqual(existing.latest, incomingLatest)) {
      history.push(existing.latest);
    }
  }

  const candidate: TikTokIntelRecord = TikTokIntelRecordSchema.parse({
    id:
      existing?.id ||
      input.id ||
      (videoId ? `tiktok-${videoId}` : `tiktok-${Date.now()}`),
    url: cleanUrl,
    videoId: videoId || undefined,
    source:
      input.source ??
      existing?.source ??
      detectTikTokSource(authorHandle, cleanUrl),
    linkedCupId:
      input.linkedCupId !== undefined
        ? input.linkedCupId || undefined
        : existing?.linkedCupId,
    authorHandle,
    authorName: input.authorName ?? existing?.authorName,
    caption,
    hashtags,
    durationSec:
      input.durationSec !== undefined
        ? input.durationSec
        : existing?.durationSec,
    publishedAt: input.publishedAt ?? existing?.publishedAt,
    thumbnailUrl: input.thumbnailUrl ?? existing?.thumbnailUrl,
    pillar: input.pillar ?? existing?.pillar,
    hookType:
      input.hookType !== undefined
        ? input.hookType.trim() || undefined
        : existing?.hookType,
    notes:
      input.notes !== undefined
        ? input.notes.trim() || undefined
        : existing?.notes,
    latest: incomingLatest,
    history: history.slice(-20),
    fetchMethod: input.fetchMethod ?? existing?.fetchMethod ?? 'manual',
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  });

  if (existingIdx >= 0) {
    store.records[existingIdx] = candidate;
  } else {
    store.records.unshift(candidate);
  }
  store.updatedAt = nowIso;
  saveTikTokIntelStore(store);

  return { record: candidate, records: store.records };
}

export function deleteTikTokIntelRecord(
  id: string
): { deleted: boolean; records: TikTokIntelRecord[] } {
  const store = loadTikTokIntelStore();
  const before = store.records.length;
  store.records = store.records.filter((r) => r.id !== id);
  const deleted = store.records.length < before;
  if (deleted) {
    store.updatedAt = new Date().toISOString();
    saveTikTokIntelStore(store);
  }
  return { deleted, records: store.records };
}
