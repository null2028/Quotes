import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { studioApi } from '../api';
import { CupRecord, TnMetrics } from '../types';
import {
  buildTikTokIntelMarkdownReport,
  CupReportContext,
  deriveTikTokRates,
  extractHashtagsFromCaption,
  TIKTOK_PILLAR_LABELS,
  TikTokFetchMethod,
  TikTokIntelRecord,
  TikTokPillar,
  TikTokVideoSource,
} from '../../../src/automation/tiktokIntel';
import { auditVietnameseSyllables } from '../../../src/engine/timelineSync';

interface TikTokIntelModalProps {
  isOpen: boolean;
  onClose: () => void;
  cups: CupRecord[];
  initialLinkedCupId?: string | null;
  onApplyTnScoreToCup: (
    cupId: string,
    tnMetrics: TnMetrics,
    tnScore: number
  ) => Promise<void>;
}

interface DraftFormState {
  id?: string;
  url: string;
  videoId?: string;
  source: TikTokVideoSource;
  linkedCupId: string;
  authorHandle: string;
  authorName: string;
  caption: string;
  durationSec: string;
  publishedAt: string;
  thumbnailUrl: string;
  pillar: TikTokPillar | '';
  hookType: string;
  notes: string;
  views: string;
  likes: string;
  comments: string;
  shares: string;
  saves: string;
  completionRate: string;
  avgWatchSec: string;
  retainedAt2sPct: string;
  fypPct: string;
  fetchMethod: TikTokFetchMethod;
}

function emptyDraft(initialCupId?: string | null): DraftFormState {
  return {
    id: undefined,
    url: '',
    videoId: undefined,
    source: initialCupId ? 'tra_nguoi' : 'tra_nguoi',
    linkedCupId: initialCupId || '',
    authorHandle: initialCupId ? '@tranguoi.15s' : '',
    authorName: '',
    caption: '',
    durationSec: '',
    publishedAt: '',
    thumbnailUrl: '',
    pillar: '',
    hookType: '',
    notes: '',
    views: '',
    likes: '',
    comments: '',
    shares: '',
    saves: '',
    completionRate: '',
    avgWatchSec: '',
    retainedAt2sPct: '',
    fypPct: '',
    fetchMethod: 'manual',
  };
}

function toOptionalNum(raw: string): number | undefined {
  const clean = raw.trim().replace(/,/g, '');
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function numToStr(n?: number): string {
  return typeof n === 'number' && Number.isFinite(n) ? String(n) : '';
}

function guessCupIdFromCaption(
  caption: string,
  cups: CupRecord[]
): string | undefined {
  const norm = (caption || '').toLowerCase();
  if (!norm) return undefined;
  // Ưu tiên khớp "chén XX"
  const cupNumMatch = norm.match(/ch[eé]n\s*0*(\d{1,3})/i);
  if (cupNumMatch) {
    const targetNum = parseInt(cupNumMatch[1], 10);
    const byNum = cups.find(
      (c) => parseInt(c.cupNumber.replace(/\D/g, ''), 10) === targetNum
    );
    if (byNum) return byNum.id;
  }
  // Khớp theo tiêu đề Chén (>= 4 ký tự)
  for (const c of cups) {
    const title = (c.props.title || '').trim().toLowerCase();
    if (title.length >= 4 && norm.includes(title)) {
      return c.id;
    }
  }
  return undefined;
}

function recordToDraft(rec: TikTokIntelRecord): DraftFormState {
  return {
    id: rec.id,
    url: rec.url,
    videoId: rec.videoId,
    source: rec.source,
    linkedCupId: rec.linkedCupId || '',
    authorHandle: rec.authorHandle || '',
    authorName: rec.authorName || '',
    caption: rec.caption || '',
    durationSec: numToStr(rec.durationSec),
    publishedAt: rec.publishedAt || '',
    thumbnailUrl: rec.thumbnailUrl || '',
    pillar: rec.pillar || '',
    hookType: rec.hookType || '',
    notes: rec.notes || '',
    views: numToStr(rec.latest.views),
    likes: numToStr(rec.latest.likes),
    comments: numToStr(rec.latest.comments),
    shares: numToStr(rec.latest.shares),
    saves: numToStr(rec.latest.saves),
    completionRate: numToStr(rec.latest.completionRate),
    avgWatchSec: numToStr(rec.latest.avgWatchSec),
    retainedAt2sPct: numToStr(rec.latest.retainedAt2sPct),
    fypPct: numToStr(rec.latest.fypPct),
    fetchMethod: rec.fetchMethod || 'manual',
  };
}

export const TikTokIntelModal: React.FC<TikTokIntelModalProps> = ({
  isOpen,
  onClose,
  cups,
  initialLinkedCupId,
  onApplyTnScoreToCup,
}) => {
  const [records, setRecords] = useState<TikTokIntelRecord[]>([]);
  const [ytDlpAvailable, setYtDlpAvailable] = useState<boolean>(true);
  const [loadingList, setLoadingList] = useState(false);

  const [draft, setDraft] = useState<DraftFormState>(() =>
    emptyDraft(initialLinkedCupId)
  );
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [refetchingId, setRefetchingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyingCupId, setApplyingCupId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const [sourceFilter, setSourceFilter] = useState<
    'all' | TikTokVideoSource
  >('all');
  const [pillarFilter, setPillarFilter] = useState<'all' | TikTokPillar>('all');
  const [sortBy, setSortBy] = useState<
    'updated' | 'views' | 'tnScore' | 'completion'
  >('updated');

  const sortedCups = useMemo(() => {
    return [...cups].sort((a, b) => {
      const na = parseInt(a.cupNumber.replace(/\D/g, ''), 10) || 0;
      const nb = parseInt(b.cupNumber.replace(/\D/g, ''), 10) || 0;
      return nb - na;
    });
  }, [cups]);

  const cupsById = useMemo(() => {
    const map: Record<string, CupReportContext> = {};
    for (const c of cups) {
      map[c.id] = {
        id: c.id,
        cupNumber: c.cupNumber,
        title: c.props.title || c.id,
        syllableCount: auditVietnameseSyllables(c.props.segments).count,
        themeId: c.props.themeId,
        pacingMode: c.props.motion?.pacingMode,
        durationSec: c.props.targetDurationSeconds,
      };
    }
    return map;
  }, [cups]);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setLoadingList(true);
    studioApi
      .getTikTokIntel()
      .then((res) => {
        setRecords(res.records || []);
        setYtDlpAvailable(res.ytDlpAvailable);
        if (initialLinkedCupId) {
          const existing = (res.records || []).find(
            (r) => r.linkedCupId === initialLinkedCupId
          );
          if (existing) {
            setDraft(recordToDraft(existing));
          } else {
            setDraft(emptyDraft(initialLinkedCupId));
          }
        }
      })
      .catch((err) => {
        setStatusMsg({
          tone: 'err',
          text: err instanceof Error ? err.message : String(err),
        });
      })
      .finally(() => setLoadingList(false));
  }, [isOpen, initialLinkedCupId]);

  const liveSnapshot = useMemo(
    () => ({
      capturedAt: new Date().toISOString(),
      views: toOptionalNum(draft.views),
      likes: toOptionalNum(draft.likes),
      comments: toOptionalNum(draft.comments),
      shares: toOptionalNum(draft.shares),
      saves: toOptionalNum(draft.saves),
      completionRate: toOptionalNum(draft.completionRate),
      avgWatchSec: toOptionalNum(draft.avgWatchSec),
      retainedAt2sPct: toOptionalNum(draft.retainedAt2sPct),
      fypPct: toOptionalNum(draft.fypPct),
    }),
    [draft]
  );

  const liveRates = useMemo(
    () => deriveTikTokRates(liveSnapshot, toOptionalNum(draft.durationSec)),
    [liveSnapshot, draft.durationSec]
  );

  const filteredRecords = useMemo(() => {
    const list = records.filter((r) => {
      if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
      if (pillarFilter !== 'all' && r.pillar !== pillarFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'views') {
        return (b.latest.views ?? -1) - (a.latest.views ?? -1);
      }
      if (sortBy === 'completion') {
        return (b.latest.completionRate ?? -1) - (a.latest.completionRate ?? -1);
      }
      if (sortBy === 'tnScore') {
        const sa = deriveTikTokRates(a.latest, a.durationSec).tnResult.totalScore;
        const sb = deriveTikTokRates(b.latest, b.durationSec).tnResult.totalScore;
        return sb - sa;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [records, sourceFilter, pillarFilter, sortBy]);

  if (!isOpen) return null;

  const handleFetchUrl = async () => {
    const cleanUrl = draft.url.trim();
    if (!cleanUrl) {
      setStatusMsg({ tone: 'warn', text: 'Hãy dán link video TikTok trước.' });
      return;
    }
    setFetchingUrl(true);
    setStatusMsg(null);
    try {
      const res = await studioApi.fetchTikTokUrl(cleanUrl);
      setYtDlpAvailable(res.ytDlpAvailable);
      const p = res.preview;
      const guessedCup =
        draft.linkedCupId ||
        (p.source === 'tra_nguoi'
          ? guessCupIdFromCaption(p.caption, cups)
          : undefined) ||
        '';
      setDraft((prev) => ({
        ...prev,
        url: p.url,
        videoId: p.videoId,
        source: prev.linkedCupId ? 'tra_nguoi' : p.source,
        linkedCupId: guessedCup,
        authorHandle: p.authorHandle || prev.authorHandle,
        authorName: p.authorName || prev.authorName,
        caption: p.caption || prev.caption,
        durationSec:
          p.durationSec !== undefined
            ? String(Number(p.durationSec.toFixed(1)))
            : prev.durationSec,
        publishedAt: p.publishedAt || prev.publishedAt,
        thumbnailUrl: p.thumbnailUrl || prev.thumbnailUrl,
        views: p.latest.views !== undefined ? String(p.latest.views) : prev.views,
        likes: p.latest.likes !== undefined ? String(p.latest.likes) : prev.likes,
        comments:
          p.latest.comments !== undefined
            ? String(p.latest.comments)
            : prev.comments,
        shares:
          p.latest.shares !== undefined ? String(p.latest.shares) : prev.shares,
        fetchMethod: p.fetchMethod,
      }));
      if (p.warning) {
        setStatusMsg({ tone: 'warn', text: p.warning });
      } else {
        setStatusMsg({
          tone: 'ok',
          text: `Đã kéo tự động qua ${p.fetchMethod} (${p.authorHandle || 'TikTok'}). Bạn có thể bổ sung Saves / Completion% / Avg Watch rồi bấm Lưu.`,
        });
      }
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleSave = async (alsoApplyToCup: boolean) => {
    const cleanUrl = draft.url.trim();
    if (!cleanUrl) {
      setStatusMsg({ tone: 'warn', text: 'Cần có link video TikTok để lưu.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload: Partial<TikTokIntelRecord> & { url: string } = {
        id: draft.id,
        url: cleanUrl,
        videoId: draft.videoId,
        source: draft.source,
        linkedCupId: draft.linkedCupId || undefined,
        authorHandle: draft.authorHandle.trim(),
        authorName: draft.authorName.trim() || undefined,
        caption: draft.caption.trim(),
        hashtags: extractHashtagsFromCaption(draft.caption),
        durationSec: toOptionalNum(draft.durationSec),
        publishedAt: draft.publishedAt.trim() || undefined,
        thumbnailUrl: draft.thumbnailUrl.trim() || undefined,
        pillar: draft.pillar || undefined,
        hookType: draft.hookType.trim() || undefined,
        notes: draft.notes.trim() || undefined,
        latest: liveSnapshot,
        fetchMethod: draft.fetchMethod,
      };
      const res = await studioApi.upsertTikTokIntel(payload);
      setRecords(res.records);
      setDraft(recordToDraft(res.record));

      if (alsoApplyToCup && res.record.linkedCupId && liveRates.hasAnyTnMetric) {
        setApplyingCupId(res.record.linkedCupId);
        try {
          await onApplyTnScoreToCup(
            res.record.linkedCupId,
            liveRates.tnMetrics,
            liveRates.tnResult.totalScore
          );
          setStatusMsg({
            tone: 'ok',
            text: `Đã lưu vào kho & đổ TN-Score (${liveRates.tnResult.totalScore.toFixed(1)}đ) vào Chén ${cupsById[res.record.linkedCupId]?.cupNumber || res.record.linkedCupId}.`,
          });
        } finally {
          setApplyingCupId(null);
        }
      } else {
        setStatusMsg({
          tone: 'ok',
          text: `Đã lưu vào data/tiktok-intel.json (${res.record.authorHandle || res.record.id}).`,
        });
      }
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRefetchRow = async (rec: TikTokIntelRecord) => {
    setRefetchingId(rec.id);
    setStatusMsg(null);
    try {
      const res = await studioApi.fetchTikTokUrl(rec.url);
      const p = res.preview;
      const mergedLatest = {
        ...rec.latest,
        capturedAt: new Date().toISOString(),
        ...(p.latest.views !== undefined ? { views: p.latest.views } : {}),
        ...(p.latest.likes !== undefined ? { likes: p.latest.likes } : {}),
        ...(p.latest.comments !== undefined
          ? { comments: p.latest.comments }
          : {}),
        ...(p.latest.shares !== undefined ? { shares: p.latest.shares } : {}),
      };
      const saved = await studioApi.upsertTikTokIntel({
        ...rec,
        durationSec: p.durationSec ?? rec.durationSec,
        thumbnailUrl: p.thumbnailUrl ?? rec.thumbnailUrl,
        latest: mergedLatest,
        fetchMethod: p.fetchMethod,
      });
      setRecords(saved.records);
      setStatusMsg({
        tone: p.warning ? 'warn' : 'ok',
        text: p.warning
          ? p.warning
          : `Đã đo lại ${rec.authorHandle || rec.id} qua ${p.fetchMethod} (đã lưu snapshot lịch sử).`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setRefetchingId(null);
    }
  };

  const handleApplyRowToCup = async (rec: TikTokIntelRecord) => {
    if (!rec.linkedCupId) return;
    const rates = deriveTikTokRates(rec.latest, rec.durationSec);
    if (!rates.hasAnyTnMetric) {
      setStatusMsg({
        tone: 'warn',
        text: 'Video này chưa đủ số liệu để tính TN-Score.',
      });
      return;
    }
    setApplyingCupId(rec.linkedCupId);
    try {
      await onApplyTnScoreToCup(
        rec.linkedCupId,
        rates.tnMetrics,
        rates.tnResult.totalScore
      );
      setStatusMsg({
        tone: 'ok',
        text: `Đã đổ TN-Score (${rates.tnResult.totalScore.toFixed(1)}đ) vào Chén ${cupsById[rec.linkedCupId]?.cupNumber || rec.linkedCupId}.`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setApplyingCupId(null);
    }
  };

  const handleDeleteRow = async (id: string) => {
    try {
      const res = await studioApi.deleteTikTokIntel(id);
      setRecords(res.records);
      if (draft.id === id) {
        setDraft(emptyDraft(null));
      }
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleCopyMarkdownReport = async () => {
    const md = buildTikTokIntelMarkdownReport(filteredRecords, cupsById);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      setStatusMsg({
        tone: 'ok',
        text: `Đã chép báo cáo phân tích Markdown (${filteredRecords.length} video) vào clipboard — dán thẳng cho AI đọc định hướng!`,
      });
      window.setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      setStatusMsg({
        tone: 'err',
        text: 'Không ghi được vào clipboard trình duyệt.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-tea-border bg-tea-surface shadow-2xl overflow-hidden text-tea-ink">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-tea-border bg-tea-bg/60">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-4.5 h-4.5 text-tea-accent" />
            <div>
              <h2 className="text-sm font-bold tracking-tight">
                Phân tích Video TikTok (TikTok Intel)
              </h2>
              <p className="text-[11px] text-tea-muted">
                Dán link tự kéo qua{' '}
                <span className="font-mono font-semibold">
                  {ytDlpAvailable ? 'yt-dlp (sẵn sàng)' : 'oEmbed (chưa cài yt-dlp)'}
                </span>{' '}
                · Lưu tại <span className="font-mono">data/tiktok-intel.json</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdownReport}
              disabled={filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-tea-accent/40 bg-tea-accent/10 text-tea-accent text-xs font-semibold hover:bg-tea-accent/15 transition disabled:opacity-40"
              title="Copy bảng Markdown gồm Trà Nguội + Tham khảo để gửi Gemini/Claude phân tích định hướng"
            >
              {copiedReport ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedReport
                  ? 'Đã chép báo cáo!'
                  : `Copy báo cáo AI (${filteredRecords.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-tea-muted hover:text-tea-ink hover:bg-tea-bg transition"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Status Banner */}
          {statusMsg && (
            <div
              className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                statusMsg.tone === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900'
                  : statusMsg.tone === 'warn'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-900'
                    : 'bg-red-500/10 border-red-500/30 text-red-800'
              }`}
            >
              <span>{statusMsg.text}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="opacity-60 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Vùng 1: Form thu thập nhanh */}
          <div className="rounded-xl border border-tea-border bg-tea-bg/35 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-tea-muted">
                {draft.id ? 'Đang sửa bản ghi' : 'Thu thập video mới'}
              </span>
              {draft.id && (
                <button
                  type="button"
                  onClick={() => setDraft(emptyDraft(null))}
                  className="text-[11px] text-tea-accent hover:underline"
                >
                  + Nhập video mới
                </button>
              )}
            </div>

            {/* Row 1: Link + Fetch */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={draft.url}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, url: e.target.value }))
                }
                placeholder="Dán link TikTok (https://www.tiktok.com/@.../video/... hoặc https://vt.tiktok.com/...)"
                className="flex-1 min-w-[260px] rounded-lg border border-tea-border bg-tea-surface px-3 py-2 text-xs font-mono focus:outline-none focus:border-tea-accent"
              />
              <button
                type="button"
                onClick={handleFetchUrl}
                disabled={fetchingUrl || !draft.url.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-tea-ink text-tea-surface text-xs font-semibold hover:opacity-90 transition disabled:opacity-50"
              >
                {fetchingUrl ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{fetchingUrl ? 'Đang kéo...' : 'Lấy thông tin'}</span>
              </button>
            </div>

            {/* Row 2: Metadata & Ghép Chén */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start">
              {draft.thumbnailUrl && (
                <div className="md:col-span-1">
                  <img
                    src={draft.thumbnailUrl}
                    alt="Thumbnail"
                    className="w-12 h-20 object-cover rounded-lg border border-tea-border bg-tea-bg"
                  />
                </div>
              )}

              <div
                className={`${draft.thumbnailUrl ? 'md:col-span-11' : 'md:col-span-12'} grid grid-cols-2 md:grid-cols-6 gap-2`}
              >
                <label className="space-y-0.5">
                  <span className="block text-[10.5px] text-tea-muted">
                    Nguồn video
                  </span>
                  <select
                    value={draft.source}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        source: e.target.value as TikTokVideoSource,
                      }))
                    }
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                  >
                    <option value="tra_nguoi">Trà Nguội (@tranguoi.15s)</option>
                    <option value="reference">Kênh tham khảo / Đối thủ</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="block text-[10.5px] text-tea-muted">
                    Kênh (@handle)
                  </span>
                  <input
                    type="text"
                    value={draft.authorHandle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        authorHandle: e.target.value,
                      }))
                    }
                    placeholder="@tranguoi.15s"
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5 md:col-span-2">
                  <span className="block text-[10.5px] text-tea-muted">
                    Ghép Chén Trà Nguội (để đổ TN-Score)
                  </span>
                  <select
                    value={draft.linkedCupId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        linkedCupId: cid,
                        source: cid ? 'tra_nguoi' : prev.source,
                      }));
                    }}
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                  >
                    <option value="">— Không ghép Chén —</option>
                    {sortedCups.map((c) => (
                      <option key={c.id} value={c.id}>
                        Chén {c.cupNumber} — {c.props.title || c.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="block text-[10.5px] text-tea-muted">
                    Thời lượng (s)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={draft.durationSec}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        durationSec: e.target.value,
                      }))
                    }
                    placeholder="15.5"
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5">
                  <span className="block text-[10.5px] text-tea-muted">
                    Ngày đăng
                  </span>
                  <input
                    type="text"
                    value={draft.publishedAt}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        publishedAt: e.target.value,
                      }))
                    }
                    placeholder="2026-11-23"
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5 col-span-2 md:col-span-6">
                  <span className="block text-[10.5px] text-tea-muted">
                    Caption & Hashtag
                  </span>
                  <input
                    type="text"
                    value={draft.caption}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, caption: e.target.value }))
                    }
                    placeholder="Caption tự kéo từ TikTok..."
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2.5 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                  />
                </label>
              </div>
            </div>

            {/* Row 3: Số liệu thô + Tự tính live TN-Score */}
            <div className="grid grid-cols-3 md:grid-cols-9 gap-2">
              {(
                [
                  ['views', 'Views', '12500', '1'],
                  ['likes', 'Likes', '620', '1'],
                  ['comments', 'Comments', '45', '1'],
                  ['shares', 'Shares', '150', '1'],
                  ['saves', 'Saves', '310', '1'],
                  ['completionRate', 'Compl %', '68.5', '0.1'],
                  ['avgWatchSec', 'Avg Watch (s)', '14.2', '0.1'],
                  ['retainedAt2sPct', 'Giữ 2s %', '78', '0.1'],
                  ['fypPct', 'FYP %', '85', '0.1'],
                ] as const
              ).map(([field, label, placeholder, step]) => (
                <label key={field} className="space-y-0.5">
                  <span className="block text-[10px] text-tea-muted truncate">
                    {label}
                  </span>
                  <input
                    type="number"
                    step={step}
                    min="0"
                    value={draft[field]}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, [field]: e.target.value }))
                    }
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-tea-accent"
                  />
                </label>
              ))}
            </div>

            {/* Live computed rates + TN-Score strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-tea-border/70 bg-tea-surface text-[11px]">
              <div className="flex flex-wrap items-center gap-3 font-mono text-tea-muted">
                <span>
                  Watch×:{' '}
                  <strong className="text-tea-ink">
                    {liveRates.watchRatio !== undefined
                      ? `${liveRates.watchRatio.toFixed(2)}×`
                      : '—'}
                  </strong>
                </span>
                <span>
                  Share:{' '}
                  <strong className="text-tea-ink">
                    {liveRates.shareRate !== undefined
                      ? `${liveRates.shareRate.toFixed(2)}%`
                      : '—'}
                  </strong>
                </span>
                <span>
                  Save:{' '}
                  <strong className="text-tea-ink">
                    {liveRates.saveRate !== undefined
                      ? `${liveRates.saveRate.toFixed(2)}%`
                      : '—'}
                  </strong>
                </span>
                <span>
                  Cmt:{' '}
                  <strong className="text-tea-ink">
                    {liveRates.commentRate !== undefined
                      ? `${liveRates.commentRate.toFixed(2)}%`
                      : '—'}
                  </strong>
                </span>
                <span>
                  Like:{' '}
                  <strong className="text-tea-ink">
                    {liveRates.likeRate !== undefined
                      ? `${liveRates.likeRate.toFixed(2)}%`
                      : '—'}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-tea-accent" />
                <span className="font-semibold">TN-Score:</span>
                {liveRates.hasAnyTnMetric ? (
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono font-bold ${
                      liveRates.tnResult.totalScore >= 110
                        ? 'bg-emerald-500/15 text-emerald-800'
                        : liveRates.tnResult.totalScore >= 75
                          ? 'bg-sky-500/15 text-sky-800'
                          : liveRates.tnResult.totalScore >= 50
                            ? 'bg-amber-500/15 text-amber-800'
                            : 'bg-red-500/15 text-red-700'
                    }`}
                    title={liveRates.tnResult.diagnostic}
                  >
                    {liveRates.tnResult.totalScore.toFixed(1)}đ ·{' '}
                    {liveRates.tnResult.bandLabel}
                  </span>
                ) : (
                  <span className="text-tea-muted">Chưa đủ số liệu</span>
                )}
              </div>
            </div>

            {/* Row 4: Nhãn phân tích + Nút Lưu */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <label className="md:col-span-3 space-y-0.5">
                <span className="block text-[10.5px] text-tea-muted">
                  Mảng nội dung
                </span>
                <select
                  value={draft.pillar}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      pillar: e.target.value as TikTokPillar | '',
                    }))
                  }
                  className="w-full rounded-lg border border-tea-border bg-tea-surface px-2 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                >
                  <option value="">— Chọn mảng —</option>
                  {Object.entries(TIKTOK_PILLAR_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="md:col-span-3 space-y-0.5">
                <span className="block text-[10.5px] text-tea-muted">
                  Kiểu Hook (2s đầu)
                </span>
                <input
                  type="text"
                  value={draft.hookType}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, hookType: e.target.value }))
                  }
                  placeholder="VD: chơi chữ, câu hỏi mở, đối thoại..."
                  className="w-full rounded-lg border border-tea-border bg-tea-surface px-2.5 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                />
              </label>

              <label className="md:col-span-6 space-y-0.5">
                <span className="block text-[10.5px] text-tea-muted">
                  Ghi chú phân tích (vì sao giữ chân / tụt view)
                </span>
                <input
                  type="text"
                  value={draft.notes}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="VD: Đuôi ngắn 2.5s giúp Compl tăng mạnh; người xem bình luận tranh luận câu kết..."
                  className="w-full rounded-lg border border-tea-border bg-tea-surface px-2.5 py-1.5 text-xs focus:outline-none focus:border-tea-accent"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleSave(false)}
                disabled={saving || !draft.url.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-tea-border bg-tea-surface text-xs font-semibold hover:border-tea-accent transition disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Lưu vào kho</span>
              </button>

              {draft.linkedCupId && (
                <button
                  type="button"
                  onClick={() => void handleSave(true)}
                  disabled={
                    saving ||
                    Boolean(applyingCupId) ||
                    !draft.url.trim() ||
                    !liveRates.hasAnyTnMetric
                  }
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-tea-accent text-white text-xs font-semibold hover:opacity-95 transition disabled:opacity-50"
                  title="Lưu bản ghi và đổ ngay TN-Score vào Chén đã ghép + Airtable"
                >
                  {applyingCupId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Award className="w-3.5 h-3.5" />
                  )}
                  <span>Lưu & Đổ TN-Score vào Chén</span>
                </button>
              )}
            </div>
          </div>

          {/* Vùng 2: Bảng danh sách & so sánh */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `Tất cả (${records.length})`],
                    [
                      'tra_nguoi',
                      `Trà Nguội (${records.filter((r) => r.source === 'tra_nguoi').length})`,
                    ],
                    [
                      'reference',
                      `Tham khảo (${records.filter((r) => r.source === 'reference').length})`,
                    ],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSourceFilter(val)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      sourceFilter === val
                        ? 'bg-tea-ink text-tea-surface border-tea-ink'
                        : 'bg-tea-bg/40 text-tea-muted border-tea-border hover:text-tea-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <select
                  value={pillarFilter}
                  onChange={(e) =>
                    setPillarFilter(e.target.value as 'all' | TikTokPillar)
                  }
                  className="rounded-lg border border-tea-border bg-tea-surface px-2 py-1 text-xs text-tea-ink"
                >
                  <option value="all">Mọi mảng</option>
                  {Object.entries(TIKTOK_PILLAR_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-tea-muted">
                <span>Sắp xếp:</span>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | 'updated'
                        | 'views'
                        | 'tnScore'
                        | 'completion'
                    )
                  }
                  className="rounded-lg border border-tea-border bg-tea-surface px-2 py-1 text-xs text-tea-ink"
                >
                  <option value="updated">Mới cập nhật</option>
                  <option value="views">Views cao nhất</option>
                  <option value="tnScore">TN-Score cao nhất</option>
                  <option value="completion">Completion % cao nhất</option>
                </select>
              </div>
            </div>

            {loadingList ? (
              <div className="py-10 text-center text-xs text-tea-muted flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang tải kho dữ liệu TikTok...</span>
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="py-10 text-center text-xs text-tea-muted border border-dashed border-tea-border rounded-xl">
                Chưa có video nào trong mục này. Dán 1 link TikTok ở trên để bắt
                đầu thu thập dữ liệu thật.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-tea-border">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-tea-bg/60 text-[10.5px] uppercase tracking-wider text-tea-muted border-b border-tea-border">
                    <tr>
                      <th className="py-2 px-3">Video / Chén</th>
                      <th className="py-2 px-2 text-right">Thời lượng</th>
                      <th className="py-2 px-2 text-right">Views</th>
                      <th className="py-2 px-2 text-right">Share / Save / Cmt</th>
                      <th className="py-2 px-2 text-right">Compl / Watch</th>
                      <th className="py-2 px-2 text-right">TN-Score</th>
                      <th className="py-2 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tea-border/60 bg-tea-surface">
                    {filteredRecords.map((rec) => {
                      const rates = deriveTikTokRates(
                        rec.latest,
                        rec.durationSec
                      );
                      const cupCtx = rec.linkedCupId
                        ? cupsById[rec.linkedCupId]
                        : undefined;
                      return (
                        <tr
                          key={rec.id}
                          className="hover:bg-tea-bg/35 transition align-top"
                        >
                          <td className="py-2.5 px-3 max-w-[300px]">
                            <div className="flex items-start gap-2.5">
                              {rec.thumbnailUrl ? (
                                <img
                                  src={rec.thumbnailUrl}
                                  alt=""
                                  className="w-8 h-12 rounded object-cover border border-tea-border shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-12 rounded border border-tea-border bg-tea-bg/50 shrink-0" />
                              )}
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                      rec.source === 'tra_nguoi'
                                        ? 'bg-tea-accent/15 text-tea-accent'
                                        : 'bg-tea-bg text-tea-muted border border-tea-border'
                                    }`}
                                  >
                                    {rec.source === 'tra_nguoi'
                                      ? 'Trà Nguội'
                                      : 'Tham khảo'}
                                  </span>
                                  <span className="font-mono font-semibold text-[11px] truncate">
                                    {rec.authorHandle || '(ẩn)'}
                                  </span>
                                  {cupCtx && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-800 text-[9.5px] font-semibold">
                                      Chén {cupCtx.cupNumber}
                                    </span>
                                  )}
                                  {rec.history.length > 0 && (
                                    <span
                                      className="text-[9.5px] text-tea-muted font-mono"
                                      title={`Đã đo ${rec.history.length + 1} lần`}
                                    >
                                      · {rec.history.length + 1} mốc
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-tea-ink line-clamp-2">
                                  {rec.caption || rec.url}
                                </p>
                                {(rec.pillar || rec.hookType || rec.notes) && (
                                  <p className="text-[10px] text-tea-muted line-clamp-1">
                                    {[
                                      rec.pillar
                                        ? TIKTOK_PILLAR_LABELS[rec.pillar]
                                        : '',
                                      rec.hookType ? `Hook: ${rec.hookType}` : '',
                                      rec.notes || '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                            {rec.durationSec ? `${rec.durationSec.toFixed(1)}s` : '—'}
                          </td>

                          <td className="py-2.5 px-2 text-right font-mono font-semibold whitespace-nowrap">
                            {rec.latest.views !== undefined
                              ? rec.latest.views.toLocaleString('en-US')
                              : '—'}
                          </td>

                          <td className="py-2.5 px-2 text-right font-mono text-[11px] whitespace-nowrap">
                            <div>
                              Sh:{' '}
                              {rates.shareRate !== undefined
                                ? `${rates.shareRate.toFixed(2)}%`
                                : '—'}
                            </div>
                            <div className="text-tea-muted">
                              Sv:{' '}
                              {rates.saveRate !== undefined
                                ? `${rates.saveRate.toFixed(2)}%`
                                : '—'}{' '}
                              · Cm:{' '}
                              {rates.commentRate !== undefined
                                ? `${rates.commentRate.toFixed(2)}%`
                                : '—'}
                            </div>
                          </td>

                          <td className="py-2.5 px-2 text-right font-mono text-[11px] whitespace-nowrap">
                            <div>
                              {rates.tnMetrics.completionRate !== undefined
                                ? `${rates.tnMetrics.completionRate.toFixed(1)}%`
                                : '—'}
                            </div>
                            <div className="text-tea-muted">
                              {rates.watchRatio !== undefined
                                ? `${rates.watchRatio.toFixed(2)}×`
                                : '—'}
                            </div>
                          </td>

                          <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                            {rates.hasAnyTnMetric ? (
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                                  rates.tnResult.totalScore >= 110
                                    ? 'bg-emerald-500/15 text-emerald-800'
                                    : rates.tnResult.totalScore >= 75
                                      ? 'bg-sky-500/15 text-sky-800'
                                      : rates.tnResult.totalScore >= 50
                                        ? 'bg-amber-500/15 text-amber-800'
                                        : 'bg-red-500/15 text-red-700'
                                }`}
                              >
                                {rates.tnResult.totalScore.toFixed(1)}đ
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleRefetchRow(rec)}
                                disabled={refetchingId === rec.id}
                                className="p-1.5 rounded-md border border-tea-border hover:border-tea-accent text-tea-muted hover:text-tea-ink transition"
                                title="Đo lại số công khai qua yt-dlp (lưu lịch sử snapshot)"
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${refetchingId === rec.id ? 'animate-spin' : ''}`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDraft(recordToDraft(rec))}
                                className="p-1.5 rounded-md border border-tea-border hover:border-tea-accent text-tea-muted hover:text-tea-ink transition"
                                title="Sửa số liệu / ghi chú"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {rec.linkedCupId && rates.hasAnyTnMetric && (
                                <button
                                  type="button"
                                  onClick={() => void handleApplyRowToCup(rec)}
                                  disabled={applyingCupId === rec.linkedCupId}
                                  className="p-1.5 rounded-md border border-tea-accent/40 bg-tea-accent/10 text-tea-accent hover:bg-tea-accent/20 transition"
                                  title="Đổ TN-Score vào Chén & Airtable"
                                >
                                  <Award className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <a
                                href={rec.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-md border border-tea-border hover:border-tea-accent text-tea-muted hover:text-tea-ink transition"
                                title="Mở video trên TikTok"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => void handleDeleteRow(rec.id)}
                                className="p-1.5 rounded-md border border-tea-border hover:border-red-400 text-tea-muted hover:text-red-600 transition"
                                title="Xóa khỏi kho"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
