import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  Film,
  Copy,
  Check,
  Download,
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  Search,
  Loader2,
  FileText,
  Scan,
  ChevronLeft,
  Database,
  CheckCircle2,
  ShoppingBag,
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Camera,
  LayoutGrid,
  RefreshCw,
  Link2,
  Hash,
  X,
} from 'lucide-react';
import {
  CauDaChotRecord,
  CupAirtableTrackMeta,
  CupPublishStatus,
  CupRecord,
  PublishSlot,
  TnMetrics,
  VaultSceneMeta,
} from '../types';
import { VideoInputProps } from '../../../src/schemas/videoSchema';
import {
  isTsPaperTexture,
  normalizePaperInk,
  normalizeQuoteFont,
  normalizeQuoteSizeMode,
} from '../../../src/theme/paperLibrary';
import {
  buildQuoteFontStack,
  computeQuoteTypographyLayout,
} from '../../../src/components/AdaptiveTypography';
import { QuoteVideoComposition } from '../../../src/compositions/QuoteVideoComposition';
import {
  auditVietnameseSyllables,
  computeTimelineSync,
} from '../../../src/engine/timelineSync';
import {
  isLegacyPublishedCupId,
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../../../src/engine/visualDnaResolver';
import { resolveStageScript } from '../../../src/stage/stageScriptRegistry';
import { LAYOUT_TOKENS, resolveQuoteTextStyleConfig } from '../../../src/theme/palettes';
import {
  GIO_DANG_LABELS,
  KIEU_MOI_LABELS,
  auditPublishingCopy,
  buildRecentPublishingHistory,
  computeTnScore,
  extractCaptionHashtags,
  resolveCupCaption,
} from '../../../src/automation/captionBuilder';
import {
  formatCupBaseFileName,
} from '../../../src/automation/fileNaming';
import {
  MOOD_PRESETS,
  PUBLISH_STATUS_OPTIONS,
  SLOT_OPTIONS,
  getCauBuildState,
  getStoredCupTrackMap,
  hasSavedAirtableToken,
  loadCachedAirtableWorkspace,
  promoteWordplayCupToQuoteLibrary,
  resolveEffectiveCupTrackMeta,
  saveStoredCupTrackMap,
  upsertSingleCupOnAirtableTracker,
} from '../airtableCupTracker';

import {
  DEFAULT_PAPER_TEST,
  PaperTestPanel,
  PaperTestSelection,
  isPaperEligibleForCup,
  isPaperTestDefault,
} from './PaperTestPanel';
import { studioApi } from '../api';

type SafeZoneMode = 'off' | 'organic' | 'profile34' | 'shop';

interface Props {
  cup: CupRecord;
  recentCups?: CupRecord[];
  archivedScenes?: VaultSceneMeta[];
  onRestoreStageScript?: (sceneId: string) => Promise<void>;
  onUpdateProps: (nextProps: VideoInputProps) => void;
  onRenderSingleCup: (cupId: string) => Promise<void>;
  onOpenAirtableModal?: () => void;
  onOpenCauGoc?: (recordId: string) => void;
  onCopyCupQuote?: (cup: CupRecord) => void;
  onPullFromAirtable?: (cup: CupRecord) => Promise<void>;
  pullingFromAirtable?: boolean;
  onAttachCauToCup?: (cup: CupRecord, item: CauDaChotRecord) => Promise<void>;
  onLoadAllKhoCauForPicker?: () => Promise<CauDaChotRecord[]>;
  onCupTrackUpdated?: (cupId: string, meta: CupAirtableTrackMeta) => void;
  onOpenTikTokIntel?: (cupId: string) => void;
  paperTest?: PaperTestSelection;
  onChangePaperTest?: (next: PaperTestSelection) => void;
  onResetPaperTest?: () => void;
  paperEnvNen?: string;
}

export const LivePhonePreview: React.FC<Props> = ({
  cup,
  recentCups = [],
  archivedScenes = [],
  onRestoreStageScript,
  onUpdateProps,
  onRenderSingleCup,
  onOpenAirtableModal,
  onOpenCauGoc,
  onCopyCupQuote,
  onPullFromAirtable,
  pullingFromAirtable = false,
  onAttachCauToCup,
  onLoadAllKhoCauForPicker,
  onCupTrackUpdated,
  onOpenTikTokIntel,
  paperTest,
  onChangePaperTest,
  onResetPaperTest,
  paperEnvNen,
}) => {
  // Mặc định TẮT lớp phủ Safe-Zone để xem video phẳng chuẩn 9:16 (1080×1920);
  // cho phép bật nhanh 3 chế độ: Đa Kênh, 3:4 Tường Profile, hoặc Shop/Ads
  const playerRef = useRef<PlayerRef>(null);
  const [safeZoneMode, setSafeZoneMode] = useState<SafeZoneMode>('off');
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [auditFlash, setAuditFlash] = useState<'caption' | 'seed' | null>(null);
  const [publishStatus, setPublishStatus] = useState<CupPublishStatus>('draft');
  const [publishSlot, setPublishSlot] = useState<PublishSlot>('Anytime');
  const [publishMood, setPublishMood] = useState<string>('Nhẹ nhàng');
  const [publishedDate, setPublishedDate] = useState<string | undefined>(
    undefined
  );
  const [seedComment, setSeedComment] = useState<string>('');
  const [showTnDrawer, setShowTnDrawer] = useState<boolean>(false);
  const [tnMetrics, setTnMetrics] = useState<TnMetrics>({});
  const [promotedQCode, setPromotedQCode] = useState<string | undefined>(
    undefined
  );
  const [promotingToQ, setPromotingToQ] = useState<boolean>(false);
  const [syncingTracker, setSyncingTracker] = useState(false);
  const [copiedHashtags, setCopiedHashtags] = useState(false);
  const [showAttachPicker, setShowAttachPicker] = useState(false);
  const [attachSearch, setAttachSearch] = useState('');
  const [attachItems, setAttachItems] = useState<CauDaChotRecord[]>([]);
  const [attachLoading, setAttachLoading] = useState(false);
  const [trackerNote, setTrackerNote] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setCoverExportResult(null);
    setCoverExportError(null);
  }, [cup.id]);

  useEffect(() => {
    let active = true;
    setTrackerNote(null);
    void loadCachedAirtableWorkspace().then((cache) => {
      if (!active) return;
      const meta = resolveEffectiveCupTrackMeta(cup, cache);
      setPublishStatus(meta.publishStatus);
      setPublishSlot(meta.slot);
      setPublishMood(meta.mood);
      setPublishedDate(meta.publishedDate);
      setSeedComment((meta.seedComment ?? cup.props.seedComment ?? '').trim());
      setTnMetrics(meta.tnMetrics || {});
      setPromotedQCode(meta.promotedQCode);
    });
    return () => {
      active = false;
    };
  }, [
    cup.id,
    cup.status,
    cup.publishTrack?.publishStatus,
    cup.publishTrack?.slot,
    cup.publishTrack?.mood,
    cup.publishTrack?.publishedDate,
    cup.publishTrack?.seedComment,
    cup.publishTrack?.tnScore,
    cup.publishTrack?.promotedQCode,
    cup.props.publishSlot,
    cup.props.gioDang,
    cup.props.kieuMoi,
    cup.props.seedComment,
    cup.props.publishMood,
    cup.props.themeId,
  ]);

  const sync = computeTimelineSync(cup.props, LAYOUT_TOKENS.fps);
  const activeSceneId =
    cup.props.motion?.sceneId || cup.props.motion?.archetype;
  const resolvedDna = resolveVisualDNA(
    cup.props,
    resolveStageScript(activeSceneId, cup.props.motion?.stageScript)
  );
  const layoutGeo = resolveLayoutGeometry(
    resolvedDna.layout,
    resolvedDna.brushOrientation
  );
  const coverTimeSec = (sync.recommendedCoverFrame / LAYOUT_TOKENS.fps).toFixed(
    2
  );
  const durationSecLabel = (
    sync.durationInFrames / LAYOUT_TOKENS.fps
  ).toFixed(1);
  const activeAudioMode = cup.props.bgm?.audioMode ?? 'PIVOT_ACCENT';
  const activeTrackFile = cup.props.bgm?.trackFile?.trim();
  const baseAudioOverlayLabel =
    activeAudioMode === 'TIKTOK_SILENT'
      ? '🔇 Silent AAC · Nhạc kho TikTok'
      : activeAudioMode === 'FOLEY_MASTER'
        ? '♫ Foley Master -14.0 LUFS'
        : '🎯 Nền -55dBFS + Điểm Pivot';
  const audioOverlayLabel = activeTrackFile
    ? `${baseAudioOverlayLabel} · ♪ ${activeTrackFile}`
    : baseAudioOverlayLabel;

  const handleJumpToCoverFrame = () => {
    playerRef.current?.pause();
    playerRef.current?.seekTo(sync.recommendedCoverFrame);
    setSafeZoneMode('profile34');
  };

  const syllableAudit = auditVietnameseSyllables(cup.props.segments);
  const isBusy =
    cup.status === 'queued' ||
    cup.status === 'bundling' ||
    cup.status === 'rendering';

  const activeCaption = resolveCupCaption(cup.id, cup.props);
  const activeGioDang = cup.props.gioDang ?? cup.publishTrack?.gioDang;
  const activeKieuMoi = cup.props.kieuMoi ?? cup.publishTrack?.kieuMoi;

  const [restoringScene, setRestoringScene] = useState(false);
  const [exportingCover, setExportingCover] = useState(false);
  const [coverExportResult, setCoverExportResult] = useState<{
    coverStyle: 'nhan' | 'lon';
    coverFile: string;
    coverUrl: string;
    coverFrame: number;
    contrastRatio?: number;
    warnings: string[];
  } | null>(null);
  const [coverExportError, setCoverExportError] = useState<string | null>(null);
  const activeCoverStyle: 'nhan' | 'lon' =
    cup.props.coverStyle === 'lon' ? 'lon' : 'nhan';
  const isActiveSceneArchived = Boolean(
    activeSceneId &&
      archivedScenes.some((s) => s.sceneId === activeSceneId)
  );

  const recentPublishingHistory = useMemo(
    () => buildRecentPublishingHistory(recentCups, cup.id),
    [recentCups, cup.id]
  );

  const publishingAudit = useMemo(
    () =>
      auditPublishingCopy({
        caption: activeCaption,
        seedComment,
        segments: cup.props.segments,
        gioDang: activeGioDang,
        publishSlot,
        recentEntries: recentPublishingHistory,
      }),
    [
      activeCaption,
      seedComment,
      cup.props.segments,
      activeGioDang,
      publishSlot,
      recentPublishingHistory,
    ]
  );
  const seoAudit = publishingAudit.seoAudit;
  const captionWarnings = publishingAudit.warnings.filter(
    (w) => w.target === 'caption' && w.code !== 'EMPTY_CAPTION'
  );
  const seedWarnings = publishingAudit.warnings.filter(
    (w) => w.target === 'seedComment' && w.code !== 'EMPTY_SEED_COMMENT'
  );

  const hasAnyTnInput =
    (tnMetrics.completionRate ?? 0) > 0 ||
    (tnMetrics.watchRatio ?? 0) > 0 ||
    (tnMetrics.shareRate ?? 0) > 0 ||
    (tnMetrics.saveRate ?? 0) > 0 ||
    (tnMetrics.commentRate ?? 0) > 0;
  const tnResult = computeTnScore(tnMetrics);

  const activePaperTest = paperTest ?? DEFAULT_PAPER_TEST;
  const isPaperTestActive = !isPaperTestDefault(activePaperTest);
  const paperEligible = isPaperEligibleForCup(
    cup.props.themeId,
    cup.props.paperMode,
    paperEnvNen
  );

  const [fontLoadTick, setFontLoadTick] = useState(0);
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    const onDone = () => setFontLoadTick((t) => t + 1);
    document.fonts.addEventListener?.('loadingdone', onDone);
    void document.fonts.ready.then(onDone);
    return () => {
      document.fonts.removeEventListener?.('loadingdone', onDone);
    };
  }, [activePaperTest.font]);

  const keepSizeOverflowPx = useMemo(() => {
    const sizeMode = normalizeQuoteSizeMode(activePaperTest.co);
    if (sizeMode !== 'giu') return 0;
    const fontId = normalizeQuoteFont(activePaperTest.font);
    const serifStack = buildQuoteFontStack(fontId);
    const textStyle = resolveQuoteTextStyleConfig(cup.props.quoteTextStyle);
    const maxAllowedHeight = layoutGeo.typographyMaxBottom - layoutGeo.typographyTop;
    const res = computeQuoteTypographyLayout({
      segments: sync.segmentTimings,
      isPoem: cup.props.textFormat === 'POEM',
      fontSizeScale: cup.props.fontSizeScale,
      keepFontSize: true,
      hasAuthor: (cup.props.author ?? '').trim().length > 0,
      typographyMaxWidth: layoutGeo.typographyMaxWidth,
      maxAllowedHeight,
      serifStack,
      textStyle,
    });
    return res.overflowBottomPx;
  }, [
    activePaperTest.co,
    activePaperTest.font,
    cup.props.author,
    cup.props.fontSizeScale,
    cup.props.quoteTextStyle,
    cup.props.textFormat,
    fontLoadTick,
    layoutGeo.typographyMaxBottom,
    layoutGeo.typographyMaxWidth,
    layoutGeo.typographyTop,
    sync.segmentTimings,
  ]);

  const playerInputProps = useMemo<VideoInputProps>(() => {
    const isLegacyCup = isLegacyPublishedCupId(cup.props.id);
    if (!isPaperTestActive) {
      if (paperEligible && !isLegacyCup) {
        return {
          ...cup.props,
          paperMode: 'giay',
          paperStrength: cup.props.paperStrength ?? 0.6,
          paperTexture: 'ts',
        };
      }
      if (paperEligible && isLegacyCup) {
        return {
          ...cup.props,
          paperMode: 'giay',
          paperStrength: cup.props.paperStrength ?? 0.6,
          paperTexture: 'p5',
        };
      }
      return cup.props;
    }
    const fontId = normalizeQuoteFont(activePaperTest.font);
    const sizeMode = normalizeQuoteSizeMode(activePaperTest.co);
    const fontExtra = fontId !== 'cu' ? { quoteFont: fontId } : {};
    const sizeExtra = sizeMode === 'giu' ? { quoteSizeMode: 'giu' as const } : {};
    if (!paperEligible) {
      return fontId !== 'cu' || sizeMode === 'giu'
        ? { ...cup.props, ...fontExtra, ...sizeExtra }
        : cup.props;
    }
    const isTsTex = isTsPaperTexture(activePaperTest.texture);
    const inkMode = isTsTex ? normalizePaperInk(activePaperTest.muc) : 'off';
    return {
      ...cup.props,
      paperMode: 'giay',
      paperStrength: cup.props.paperStrength ?? 0.6,
      paperTexture: activePaperTest.texture,
      ...(!isTsTex && activePaperTest.light !== 'off'
        ? { paperLight: activePaperTest.light }
        : {}),
      ...(!isTsTex && activePaperTest.tone !== 'xam'
        ? { paperTone: activePaperTest.tone }
        : {}),
      ...(inkMode !== 'off' ? { paperInk: inkMode } : {}),
      ...fontExtra,
      ...sizeExtra,
    };
  }, [cup.props, isPaperTestActive, paperEligible, activePaperTest]);

  const cupFileBase = formatCupBaseFileName(
    cup.cupNumber || cup.id,
    cup.props.title
  );
  const videoDownloadName = useMemo(() => {
    if (cup.videoUrl) {
      const pathPart = cup.videoUrl.split('?')[0];
      const lastSeg = pathPart.split('/').filter(Boolean).pop();
      if (lastSeg && lastSeg.endsWith('.mp4')) {
        try {
          return decodeURIComponent(lastSeg);
        } catch {
          return lastSeg;
        }
      }
    }
    return `${cupFileBase}.mp4`;
  }, [cup.videoUrl, cupFileBase]);
  const downloadHref = cup.videoUrl;

  const firstHookLine =
    activeCaption
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('#')) || '';

  const handleCopyCaption = async () => {
    if (!activeCaption) return;
    await navigator.clipboard.writeText(activeCaption);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  const handleCopySeedComment = async () => {
    const textToCopy = seedComment.trim();
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopiedSeed(true);
    setTimeout(() => setCopiedSeed(false), 2000);
  };

  const handleRunPublishingAudit = (source: 'caption' | 'seed') => {
    setAuditFlash(source);
    window.setTimeout(() => setAuditFlash(null), 1600);
  };

  const persistLocalTrackQuietly = (patch: Partial<CupAirtableTrackMeta>) => {
    const map = getStoredCupTrackMap();
    const current = resolveEffectiveCupTrackMeta(cup);
    const nextMeta: CupAirtableTrackMeta = {
      ...current,
      ...patch,
      syncedAt: new Date().toISOString(),
    };
    map[cup.id] = nextMeta;
    saveStoredCupTrackMap(map);
    onCupTrackUpdated?.(cup.id, nextMeta);
  };

  const syncTrackIfConnected = (patch: Partial<CupAirtableTrackMeta>) => {
    persistLocalTrackQuietly(patch);
    if (hasSavedAirtableToken()) {
      void pushTrackPatch(patch);
    }
  };

  const pushTrackPatch = async (
    patch: Partial<CupAirtableTrackMeta>,
    showSuccessToast = false
  ) => {
    setTrackerNote(null);
    setSyncingTracker(true);
    try {
      const updated = await upsertSingleCupOnAirtableTracker(cup, patch);
      setPublishStatus(updated.publishStatus);
      setPublishSlot(updated.slot);
      setPublishMood(updated.mood);
      setPublishedDate(updated.publishedDate);
      if (updated.seedComment !== undefined) setSeedComment(updated.seedComment);
      if (updated.promotedQCode) setPromotedQCode(updated.promotedQCode);
      onCupTrackUpdated?.(cup.id, updated);
      if (showSuccessToast) {
        setTrackerNote({
          tone: 'ok',
          text: `Đã cập nhật Chén ${cup.cupNumber} lên bảng "Tủ Chén & Lịch Đăng"!`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTrackerNote({ tone: 'err', text: msg });
      if (msg.includes('Chưa kết nối Airtable')) {
        onOpenAirtableModal?.();
      }
    } finally {
      setSyncingTracker(false);
    }
  };

  const handleSaveTnScore = () => {
    const computed = computeTnScore(tnMetrics);
    void pushTrackPatch(
      {
        publishStatus,
        slot: publishSlot,
        mood: publishMood,
        seedComment,
        tnMetrics,
        tnScore: computed.totalScore,
      },
      true
    );
  };

  const handlePromoteToQuoteLibrary = async () => {
    setTrackerNote(null);
    setPromotingToQ(true);
    try {
      const computed = computeTnScore(tnMetrics);
      const res = await promoteWordplayCupToQuoteLibrary(
        cup,
        computed.totalScore,
        tnMetrics
      );
      setPromotedQCode(res.qCode);
      onCupTrackUpdated?.(cup.id, res.meta);
      const wSuffix = res.updatedWordplayId
        ? ` (đã đổi ${res.updatedWordplayId} → Đã chuyển sang Kho Q)`
        : '';
      setTrackerNote({
        tone: 'ok',
        text: `Đã thăng hạng Chén ${cup.cupNumber} vào Kho Q với mã ${res.qCode}${wSuffix}!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTrackerNote({ tone: 'err', text: msg });
      if (msg.includes('Chưa kết nối Airtable')) {
        onOpenAirtableModal?.();
      }
    } finally {
      setPromotingToQ(false);
    }
  };

  const handleSelectPublishStatus = (nextStatus: CupPublishStatus) => {
    setPublishStatus(nextStatus);
    void pushTrackPatch({
      publishStatus: nextStatus,
      slot: publishSlot,
      mood: publishMood,
      seedComment,
    });
  };

  const handleChangeSlot = (nextSlot: PublishSlot) => {
    setPublishSlot(nextSlot);
    const nextGioDang =
      nextSlot === 'Morning'
        ? 'sang'
        : nextSlot === 'Night'
          ? 'toi'
          : activeGioDang === 'trua' || activeGioDang === 'chieu'
            ? activeGioDang
            : undefined;
    onUpdateProps({
      ...cup.props,
      publishSlot: nextSlot,
      gioDang: nextGioDang,
    });
    syncTrackIfConnected({
      publishStatus,
      slot: nextSlot,
      gioDang: nextGioDang,
      mood: publishMood,
      seedComment,
    });
  };

  const handleChangeMood = (nextMood: string, syncImmediately = false) => {
    setPublishMood(nextMood);
    onUpdateProps({
      ...cup.props,
      publishMood: nextMood,
    });
    if (syncImmediately) {
      void pushTrackPatch({
        publishStatus,
        slot: publishSlot,
        mood: nextMood,
        seedComment,
      });
    }
  };

  const updateSingleMetric = (field: keyof TnMetrics, rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed === '') {
      setTnMetrics((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const parsed = parseFloat(trimmed);
    if (!Number.isNaN(parsed)) {
      setTnMetrics((prev) => ({ ...prev, [field]: parsed }));
    }
  };

  // Tỷ lệ phần trăm chính xác bên trong khung chuẩn 9:16 (1080 × 1920 px):
  // - Dải xén mép iPhone 9:19.5 full-height: 97px / 1080px = 8.98% mỗi bên (vùng thấy X=[97..983])
  // - Khung SAFE ĐA KÊNH chuẩn giữ cố định ở X=[116..848] (left 10.74%, right 21.48%), Y=[180..1550] để chủ kênh thấy chỗ Khối chữ X=[80..880] lấn ra
  // - Vùng an toàn Shop / Spark Ads: X=[217..803] (left 20.09%, right 25.65%), Y=[240..1260] (top 12.50%, bottom 34.38%)
  const safeBoxStyle =
    safeZoneMode === 'shop'
      ? {
          left: '20.09%',
          right: '25.65%',
          top: '12.50%',
          bottom: '34.38%',
        }
      : {
          left: '10.74%',
          right: '21.48%',
          top: '9.38%',
          bottom: '19.27%',
        };

  return (
    <aside className="w-[405px] shrink-0 border-l border-tea-border bg-tea-paper/95 p-3 flex flex-col justify-between overflow-y-auto">
      <div className="space-y-2">
        {/* Thanh tiêu đề Preview chuẩn 9:16 + Công tắc 4 chế độ thước ngắm Safe-Zone */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-tea-ink shrink-0">
            <Film className="w-3.5 h-3.5 text-tea-accent" />
            <span>9:16</span>
          </div>

          <div
            className="inline-flex items-center rounded-full border border-tea-border bg-white p-0.5 text-[10px] font-semibold"
            title="Thước ngắm vùng an toàn nằm bên trong khung xuất chuẩn 9:16 (1080×1920)"
          >
            <button
              type="button"
              onClick={() => setSafeZoneMode('off')}
              className={`px-1.5 py-0.5 rounded-full transition ${
                safeZoneMode === 'off'
                  ? 'bg-tea-ink text-tea-paper'
                  : 'text-tea-muted hover:text-tea-ink'
              }`}
            >
              Sạch
            </button>
            <button
              type="button"
              onClick={() => setSafeZoneMode('organic')}
              className={`px-1.5 py-0.5 rounded-full flex items-center gap-0.5 transition ${
                safeZoneMode === 'organic'
                  ? 'bg-tea-accent text-white'
                  : 'text-tea-muted hover:text-tea-ink'
              }`}
              title="Vùng an toàn Đa kênh chuẩn (TikTok · Reels · Shorts): X=[116,848], Y=[180,1550] (tách riêng với khung Khối chữ)"
            >
              <Scan className="w-2.5 h-2.5" />
              Đa Kênh
            </button>
            <button
              type="button"
              onClick={() => setSafeZoneMode('profile34')}
              className={`px-1.5 py-0.5 rounded-full flex items-center gap-0.5 transition ${
                safeZoneMode === 'profile34'
                  ? 'bg-emerald-700 text-white'
                  : 'text-tea-muted hover:text-tea-ink'
              }`}
              title="Khung cắt lưới 3:4 ngoài tường Profile TikTok (1080×1440 · Xén 240px trên & 240px dưới)"
            >
              <LayoutGrid className="w-2.5 h-2.5" />
              3:4 Tường
            </button>
            <button
              type="button"
              onClick={() => setSafeZoneMode('shop')}
              className={`px-1.5 py-0.5 rounded-full flex items-center gap-0.5 transition ${
                safeZoneMode === 'shop'
                  ? 'bg-amber-600 text-white'
                  : 'text-tea-muted hover:text-tea-ink'
              }`}
              title="Vùng an toàn gắn giỏ hàng TikTok Shop / Spark Ads: X=[217,803], Y=[240,1260]"
            >
              <ShoppingBag className="w-2.5 h-2.5" />
              Shop
            </button>
          </div>
        </div>

        {/* Khung Video Chuẩn Tỷ Lệ 9:16 Tuyệt Đối (box-content 288×512 = 1080×1920) */}
        <div className="box-content relative mx-auto w-[288px] h-[512px] border border-tea-ink/20 bg-tea-bg shadow-sm overflow-hidden">
          <Player
            ref={playerRef}
            component={QuoteVideoComposition}
            inputProps={playerInputProps}
            durationInFrames={sync.durationInFrames}
            fps={LAYOUT_TOKENS.fps}
            compositionWidth={LAYOUT_TOKENS.width}
            compositionHeight={LAYOUT_TOKENS.height}
            style={{ width: '100%', height: '100%' }}
            controls
            loop
          />

          {/* Lớp phủ Lưới Tường Profile TikTok 3:4 (1080×1440 căn giữa · xén 240px trên & dưới) */}
          {safeZoneMode === 'profile34' && (
            <div className="pointer-events-none absolute inset-0 z-10">
              <div
                style={{ height: '12.5%' }}
                className="absolute inset-x-0 top-0 bg-black/62 border-b-2 border-dashed border-emerald-400 flex items-end justify-between px-2 pb-1 text-[7.5px] font-mono text-emerald-200"
              >
                <span>XÉN TRÊN LƯỚI 3:4</span>
                <span>Y = 0..240px</span>
              </div>

              <div
                style={{ top: '12.5%', bottom: '12.5%' }}
                className="absolute inset-x-0 border-x-2 border-emerald-400/75"
              >
                <div className="w-full h-full grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="border border-white/12"
                    />
                  ))}
                </div>
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-700/90 text-[7.5px] font-mono font-semibold text-white">
                  TƯỜNG PROFILE 3:4 (1080×1440) · Header Y=268 ✓
                </span>
                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/55 text-[8px] font-semibold text-white">
                  ▷ 12.8K
                </span>
              </div>

              <div
                style={{ height: '12.5%' }}
                className="absolute inset-x-0 bottom-0 bg-black/62 border-t-2 border-dashed border-emerald-400 flex items-start justify-between px-2 pt-1 text-[7.5px] font-mono text-emerald-200"
              >
                <span>XÉN DƯỚI LƯỚI 3:4</span>
                <span>Y = 1680..1920px</span>
              </div>
            </div>
          )}

          {/* Lớp phủ Thước ngắm Safe-Zone Đa kênh / Shop bên trong khung 9:16 */}
          {(safeZoneMode === 'organic' || safeZoneMode === 'shop') && (
            <div className="pointer-events-none absolute inset-0 z-10">
              {/* 1. Hai dải rìa 97px (8.98%) bị màn hình dài iPhone 9:19.5 phóng tràn viền cắt khuất */}
              <div
                style={{ width: '8.98%' }}
                className="absolute inset-y-0 left-0 bg-black/32 border-r border-dotted border-white/55"
                title="97px mép trái bị màn hình iPhone 9:19.5 cắt khuất khi phóng tràn chiều dọc"
              >
                <span className="absolute top-1/2 left-0.5 -translate-y-1/2 -rotate-90 origin-center whitespace-nowrap text-[7px] font-mono text-white/75">
                  X&lt;97px (xén 9:19.5)
                </span>
              </div>
              <div
                style={{ width: '8.98%' }}
                className="absolute inset-y-0 right-0 bg-black/32 border-l border-dotted border-white/55"
                title="97px mép phải bị màn hình iPhone 9:19.5 cắt khuất"
              />

              {/* 1b. Khung Sân khấu & Khối chữ động theo visualDNA.layout */}
              <div
                style={{
                  top: `${(layoutGeo.stageTop / 1920) * 100}%`,
                  height: `${(layoutGeo.stageHeight / 1920) * 100}%`,
                  left: `${(layoutGeo.stageLeft / 1080) * 100}%`,
                  width: `${(layoutGeo.stageWidth / 1080) * 100}%`,
                }}
                className="absolute border border-dotted border-emerald-400/80 bg-emerald-400/[0.04]"
              >
                <span className="px-1 bg-emerald-900/70 rounded-br text-[6.5px] font-mono text-emerald-100">
                  Sân khấu ({layoutGeo.stageTop}..{layoutGeo.stageTop + layoutGeo.stageHeight})
                </span>
              </div>
              <div
                style={{
                  top: `${(layoutGeo.typographyTop / 1920) * 100}%`,
                  height: `${((layoutGeo.typographyMaxBottom - layoutGeo.typographyTop) / 1920) * 100}%`,
                  left: `${(layoutGeo.typographyLeft / 1080) * 100}%`,
                  width: `${(layoutGeo.quoteBlockWidth / 1080) * 100}%`,
                }}
                className="absolute border border-dotted border-tea-accent/75 bg-tea-accent/[0.03]"
              >
                <span className="px-1 bg-black/55 rounded-br text-[6.5px] font-mono text-amber-100">
                  KHỐI CHỮ · X[{layoutGeo.typographyLeft}..{layoutGeo.typographyLeft + layoutGeo.quoteBlockWidth}] · Y[{layoutGeo.typographyTop}..{layoutGeo.typographyMaxBottom}]
                </span>
              </div>

              {/* 2. Khung chữ nhật Safe Zone chuẩn (Đa kênh giữ ở X=[116,848] Y=[180,1550] để thấy chỗ Khối chữ lấn, hoặc Shop X=[217,803] Y=[240,1260]) */}
              <div
                style={safeBoxStyle}
                className={`absolute border border-dashed rounded-sm ${
                  safeZoneMode === 'shop'
                    ? 'border-amber-300/90 bg-amber-400/[0.03]'
                    : 'border-sky-300/90 bg-sky-400/[0.02]'
                }`}
              >
                <span
                  className={`absolute -top-3.5 left-1 px-1 rounded text-[7.5px] font-mono font-semibold ${
                    safeZoneMode === 'shop'
                      ? 'bg-amber-600/90 text-white'
                      : 'bg-sky-600/90 text-white'
                  }`}
                >
                  {safeZoneMode === 'shop'
                    ? 'SHOP SAFE · X[217..803] · Y[240..1260]'
                    : `SAFE ĐA KÊNH · X[116..848] · ${resolvedDna.layout}`}
                </span>
              </div>

              {/* 3. Thanh tìm kiếm TikTok phía trên (y=0..295px = 15.36%) */}
              <div
                style={{ height: '15.36%', left: '8.98%', right: '8.98%' }}
                className="absolute top-0 bg-black/28 border-b border-dashed border-tea-accent/65 px-2 pt-2 pb-1 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-[8px] text-white/80 font-mono">
                  <span>9:16 (1080×1920)</span>
                  <span>Search UI · y=295px</span>
                </div>
                <div className="flex items-center gap-1">
                  <ChevronLeft className="w-3 h-3 text-white shrink-0" />
                  <div className="flex-1 rounded-full border border-white/50 bg-white/15 px-2 py-0.5 flex items-center justify-between text-[8px] text-white/95">
                    <span className="flex items-center gap-1 truncate">
                      <Search className="w-2.5 h-2.5 shrink-0" />
                      Tìm nội dung liên quan
                    </span>
                    <span className="font-semibold shrink-0 ml-1">Tìm</span>
                  </div>
                </div>
              </div>

              {/* 4. Cột nút tương tác phải TikTok (vùng chuẩn X=848..983px -> right 8.98%, width 12.50%) */}
              <div
                style={{
                  width: '12.50%',
                  right: '8.98%',
                  top: '44%',
                  bottom: safeZoneMode === 'shop' ? '34.38%' : '19.27%',
                }}
                className="absolute bg-black/18 border-l border-dashed border-tea-accent/60 flex flex-col items-center justify-between py-1.5 text-white drop-shadow"
              >
                <div className="w-6 h-6 rounded-full bg-tea-ink border border-white/80 flex items-center justify-center text-[6.5px] font-serif text-tea-paper">
                  Trà
                </div>
                <div className="flex flex-col items-center text-[7.5px]">
                  <Heart className="w-3.5 h-3.5 fill-white/90" />
                  <span>Tim</span>
                </div>
                <div className="flex flex-col items-center text-[7.5px]">
                  <MessageCircle className="w-3.5 h-3.5 fill-white/90" />
                  <span>Đối</span>
                </div>
                <div className="flex flex-col items-center text-[7.5px]">
                  <Bookmark className="w-3.5 h-3.5 fill-white/90" />
                  <span>Lưu</span>
                </div>
                <Share2 className="w-3 h-3" />
              </div>

              {/* 5. Thẻ Giỏ hàng TikTok Shop / CTA Spark Ads (y=1260..1460px) khi chọn chế độ Shop/Ads */}
              {safeZoneMode === 'shop' && (
                <div
                  style={{
                    top: '65.62%',
                    height: '10.42%',
                    left: '8.98%',
                    right: '8.98%',
                  }}
                  className="absolute bg-amber-950/65 border-t-2 border-dashed border-amber-400 px-2 py-1 flex items-center justify-between text-white"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShoppingBag className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[8.5px] font-semibold truncate">
                        Giỏ hàng TikTok Shop · Bộ thẻ Trà Nguội
                      </div>
                      <div className="text-[7.5px] text-amber-200 font-mono">
                        TRẦN SHOP/ADS · y=1260px
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. Vùng tên kênh + Caption + Thanh nhạc dưới đáy (y=1550..1920px = 19.27%) */}
              <div
                style={{ height: '19.27%', left: '8.98%', right: '8.98%' }}
                className="absolute bottom-0 bg-black/45 border-t-2 border-dashed border-tea-accent px-2 pt-1.5 pb-2 flex flex-col justify-between text-white"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] font-bold">@tranguoi.15s</span>
                    <span className="text-[7.5px] font-mono text-amber-200 font-semibold">
                      y=1550..1920px
                    </span>
                  </div>
                  <div className="text-[8.5px] text-white/90 line-clamp-2 leading-snug mt-0.5 pr-1">
                    {firstHookLine}{' '}
                    <span className="text-white/65 font-semibold">...thêm</span>
                  </div>
                </div>

                <div className="bg-black/55 rounded-full px-2 py-0.5 text-[7.5px] text-white/85 flex items-center justify-between border border-white/15 gap-1">
                  <span className="truncate">{audioOverlayLabel}</span>
                  <span className="text-[7px] text-white/65 shrink-0">9:19.5</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Thanh Tua Nhanh Đến Khung Cover Chống Lộ Câu Kết + Kiểm 3:4 */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 border border-tea-border text-[10.5px]">
          <span className="text-tea-muted truncate">
            Cover chống spoiler:{' '}
            <strong className="font-mono text-tea-ink">
              {coverTimeSec}s (F{sync.recommendedCoverFrame})
            </strong>
          </span>
          <button
            type="button"
            onClick={handleJumpToCoverFrame}
            className="px-2 py-0.5 rounded-lg bg-tea-ink text-tea-paper text-[10px] font-semibold hover:bg-tea-accent transition flex items-center gap-1 shrink-0"
            title="Dừng video, tua đúng đến frame Ảnh Bìa (Header sắc nét, chưa lộ câu kết) và bật khung cắt 3:4 Profile"
          >
            <Camera className="w-3 h-3" /> Xem Cover 3:4
          </button>
        </div>

        {/* Kiểu bìa & Xuất ảnh bìa + Caption TikTok neo ngay dưới Preview (không bị đẩy khuất khi mở Thử nền giấy) */}
        <div className="flex items-stretch gap-1.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-tea-border bg-white text-[11px] shrink-0">
            <label
              htmlFor="cover-style-select"
              className="text-tea-muted font-medium whitespace-nowrap"
            >
              Kiểu bìa
            </label>
            <select
              id="cover-style-select"
              data-testid="cover-style-select"
              value={activeCoverStyle}
              disabled={exportingCover}
              onChange={(e) => {
                const nextStyle: 'nhan' | 'lon' =
                  e.target.value === 'lon' ? 'lon' : 'nhan';
                onUpdateProps({
                  ...cup.props,
                  coverStyle: nextStyle,
                });
              }}
              className="bg-transparent text-tea-ink font-semibold rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tea-accent/60 cursor-pointer"
            >
              <option value="nhan">Nhãn hộp trà</option>
              <option value="lon">Tiêu đề lớn</option>
            </select>
          </div>

          <button
            type="button"
            data-testid="export-cover-btn"
            disabled={exportingCover || isActiveSceneArchived}
            onClick={async () => {
              setExportingCover(true);
              setCoverExportError(null);
              try {
                const res = await studioApi.exportCupCover(cup.id, {
                  coverStyle: activeCoverStyle,
                });
                setCoverExportResult({
                  coverStyle: res.coverStyle,
                  coverFile: res.coverFile,
                  coverUrl: res.coverUrl,
                  coverFrame: res.coverFrame,
                  contrastRatio: res.contrastRatio,
                  warnings: res.warnings || [],
                });
              } catch (err: unknown) {
                setCoverExportError(
                  err instanceof Error ? err.message : String(err)
                );
              } finally {
                setExportingCover(false);
              }
            }}
            className="flex-1 py-1.5 px-3 rounded-xl border border-tea-accent/60 bg-white text-tea-accent text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:bg-tea-accent/10 transition disabled:opacity-60"
            title="Xuất ảnh bìa PNG riêng (chen-XX-bia.png) — mặc định kiểu Nhãn hộp trà"
          >
            {exportingCover ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Đang xuất bìa...
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                Xuất bìa
              </>
            )}
          </button>
        </div>

        {coverExportError && (
          <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-[11px] text-red-700">
            {coverExportError}
          </div>
        )}

        {coverExportResult && (
          <div className="space-y-1">
            <a
              href={coverExportResult.coverUrl}
              download={coverExportResult.coverFile}
              className="w-full py-1.5 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] font-medium flex items-center justify-between gap-1.5 hover:bg-emerald-100 transition"
            >
              <span className="truncate flex items-center gap-1">
                <Download className="w-3 h-3 shrink-0" />
                {coverExportResult.coverFile} ({coverExportResult.coverStyle} ·{' '}
                {coverExportResult.coverFrame}f
                {typeof coverExportResult.contrastRatio === 'number'
                  ? ` · ${coverExportResult.contrastRatio}:1`
                  : ''}
                )
              </span>
              <span className="text-[10px] text-emerald-600 shrink-0">
                videos/bia/
              </span>
            </a>
            {coverExportResult.warnings.length > 0 && (
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-[10.5px] text-amber-900 space-y-0.5">
                {coverExportResult.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* KHUNG CAPTION TIKTOK — NHẬN TỪ SKILL SÁNG TÁC, KIỂM CẢNH BÁO VÀNG, LƯU */}
        <div
          data-testid="caption-panel"
          className="rounded-xl border border-tea-border bg-white/90 shadow-2xs p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 text-tea-accent shrink-0" />
              <span className="text-[11px] font-bold text-tea-ink truncate">
                Caption TikTok
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                  !activeCaption
                    ? 'bg-amber-500/15 text-amber-800'
                    : captionWarnings.length === 0
                      ? 'bg-emerald-500/12 text-emerald-700'
                      : 'bg-amber-500/15 text-amber-800'
                }`}
                title="Kiểm định cảnh báo vàng: 3–5 hashtag có #tranguoi không dấu/không thẻ cấm, không lặp quote, dòng 1 ≤ 25 chữ, không lặp khuôn, khớp khung giờ"
              >
                {!activeCaption
                  ? 'Trống'
                  : captionWarnings.length === 0
                    ? `Sạch · ${seoAudit.hashtagCount} thẻ`
                    : `${captionWarnings.length} cảnh báo`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="caption-check-btn"
                onClick={() => handleRunPublishingAudit('caption')}
                className="px-2 py-0.5 rounded-lg border border-tea-border bg-tea-bg/60 text-[10px] font-medium text-tea-ink hover:border-tea-accent flex items-center gap-1 transition"
                title="Kiểm tra cảnh báo vàng cho Caption & Hashtag (không chặn)"
              >
                <CheckCircle2 className="w-2.5 h-2.5 text-tea-accent" />
                {auditFlash === 'caption' ? 'Đã kiểm' : 'Kiểm'}
              </button>

              <button
                type="button"
                data-testid="copy-hashtags-btn"
                disabled={extractCaptionHashtags(activeCaption).length === 0}
                onClick={async () => {
                  const tags = extractCaptionHashtags(activeCaption).join(' ');
                  if (!tags) return;
                  await navigator.clipboard.writeText(tags);
                  setCopiedHashtags(true);
                  setTimeout(() => setCopiedHashtags(false), 1800);
                }}
                className="px-2 py-0.5 rounded-lg border border-tea-border bg-tea-bg/60 text-[10px] font-medium text-tea-ink hover:border-tea-accent flex items-center gap-1 transition disabled:opacity-40"
                title="Copy riêng danh sách hashtag"
              >
                {copiedHashtags ? (
                  <>
                    <Check className="w-2.5 h-2.5 text-emerald-600" /> Đã Copy
                  </>
                ) : (
                  <>
                    <Hash className="w-2.5 h-2.5 text-tea-accent" /> Copy
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyCaption}
                disabled={!activeCaption}
                className="px-2 py-0.5 rounded-lg bg-tea-ink text-tea-paper text-[10px] font-semibold hover:bg-tea-accent flex items-center gap-1 transition disabled:opacity-40"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-2.5 h-2.5 text-emerald-300" /> Đã Copy
                  </>
                ) : (
                  <>
                    <Copy className="w-2.5 h-2.5" /> Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            data-testid="caption-textarea"
            aria-label="Caption TikTok"
            value={cup.props.customCaption ?? ''}
            onChange={(e) =>
              onUpdateProps({
                ...cup.props,
                customCaption: e.target.value,
              })
            }
            onBlur={() =>
              syncTrackIfConnected({
                publishStatus,
                slot: publishSlot,
                gioDang: activeGioDang,
                kieuMoi: activeKieuMoi,
                mood: publishMood,
                seedComment,
              })
            }
            rows={2}
            placeholder="Dán caption 2 dòng + hashtag từ skill sáng tác..."
            className="w-full rounded-lg border border-tea-border/80 bg-tea-bg/35 px-2.5 py-1.5 text-[11px] leading-snug text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50 resize-y"
          />

          {!activeCaption ? (
            <div className="px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[10px] text-amber-900 flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
              <span>Chưa có caption/bình luận — dán từ skill sáng tác</span>
            </div>
          ) : captionWarnings.length > 0 ? (
            <div className="px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[10px] text-amber-900 space-y-0.5">
              {captionWarnings.map((w, idx) => (
                <div key={`${w.code}-${idx}`} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[10px] text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>
                Caption sạch · dòng 1: {publishingAudit.captionLine1Words}/25 chữ ·{' '}
                {seoAudit.hashtagCount} hashtag
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] text-tea-muted px-0.5">
            <span className="truncate" title={videoDownloadName}>
              File MP4: <code className="text-tea-ink">{videoDownloadName}</code>
            </span>
            <span className="shrink-0 ml-1">
              {publishingAudit.captionLine1Words} chữ dòng 1 · {activeCaption.length} ký tự
            </span>
          </div>
        </div>

        {/* TQ12: Ô Thử nền giấy (xem trước trực tiếp + xuất thử hậu tố, mặc định = như hiện tại) */}
        {onChangePaperTest && onResetPaperTest && (
          <PaperTestPanel
            value={activePaperTest}
            cupId={cup.props.id}
            isEligible={paperEligible}
            keepSizeOverflowPx={keepSizeOverflowPx}
            onChange={onChangePaperTest}
            onReset={onResetPaperTest}
          />
        )}

        {/* 4 Ô Thông số kỹ thuật: Pivot · Nhịp đọc Âm tiết · Hết chữ · Chuẩn Master */}
        <div className="grid grid-cols-4 gap-1 text-center text-[10.5px] bg-tea-bg/70 border border-tea-border rounded-xl p-1.5">
          <div>
            <div className="text-[9.5px] text-tea-muted">Pivot</div>
            <div className="font-mono font-bold text-tea-accent">
              {(sync.pivotFrame / LAYOUT_TOKENS.fps).toFixed(1)}s
            </div>
          </div>
          <div title={syllableAudit.label}>
            <div className="text-[9.5px] text-tea-muted">Nhịp đọc</div>
            <div
              className={`font-mono font-bold ${
                syllableAudit.band === 'optimal'
                  ? 'text-emerald-700'
                  : syllableAudit.band === 'overflow'
                    ? 'text-red-600'
                    : syllableAudit.band === 'long'
                      ? 'text-amber-700'
                      : 'text-sky-700'
              }`}
            >
              {syllableAudit.count} âm
            </div>
          </div>
          <div>
            <div className="text-[9.5px] text-tea-muted">Hết chữ</div>
            <div className="font-mono font-semibold text-tea-ink">
              {(sync.allTextFinishedFrame / LAYOUT_TOKENS.fps).toFixed(1)}s
            </div>
          </div>
          <div
            title={`Chuẩn kết xuất V8.5 · 1080×1920 60fps CFR · H.264 High · BT.709 · Constrained CRF (~2.5-4.2MB) · Sạch Lavf · ${activeAudioMode}`}
          >
            <div className="text-[9.5px] text-tea-muted">Master V8.5</div>
            <div className="font-mono font-semibold text-tea-ink">
              {durationSecLabel}s·CRF
            </div>
          </div>
        </div>

        {/* QUẢN LÝ TỦ CHÉN & LỊCH ĐĂNG TRÊN AIRTABLE */}
        <div className="rounded-xl border border-tea-border bg-white/90 shadow-2xs p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-tea-ink flex items-center gap-1">
              <Database className="w-3 h-3 text-tea-accent" />
              Tủ Chén &amp; Lịch Đăng (Airtable)
            </span>
            {syncingTracker ? (
              <span className="text-[10px] text-tea-accent flex items-center gap-1">
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                Đang lưu...
              </span>
            ) : publishedDate && publishStatus === 'published' ? (
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                Đăng: {publishedDate}
              </span>
            ) : (
              <span className="text-[10px] text-tea-muted">
                Đồng bộ 2 chiều ĐT
              </span>
            )}
          </div>

          {/* Huy hiệu Câu gốc / nút Lấy từ Airtable / Gắn câu cho chén cũ */}
          {cup.cauDaChot?.recordId ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="preview-cau-goc-badge"
                onClick={() => onOpenCauGoc?.(cup.cauDaChot!.recordId)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/30 text-[10.5px] font-medium text-amber-950 hover:border-tea-accent hover:text-tea-accent transition"
                title="Mở câu gốc này trong Kho câu"
              >
                <span>
                  Câu gốc: {cup.cauDaChot.tenBai || cup.cauDaChot.recordId}
                </span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              {onCopyCupQuote && (
                <button
                  type="button"
                  data-testid="preview-copy-cau-btn"
                  onClick={() => onCopyCupQuote(cup)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-tea-border text-[10.5px] font-medium text-tea-ink hover:border-tea-accent hover:text-tea-accent transition"
                  title="Chép nguyên văn câu để dán sang Gemini (không dựng lại Chén)"
                >
                  <Copy className="w-3 h-3" />
                  <span>Chép câu</span>
                </button>
              )}
              {onPullFromAirtable && (
                <button
                  type="button"
                  data-testid="pull-from-airtable-btn"
                  disabled={pullingFromAirtable}
                  onClick={() => void onPullFromAirtable(cup)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-tea-border text-[10.5px] font-medium text-tea-ink hover:border-tea-accent hover:text-tea-accent transition disabled:opacity-50"
                  title="Đọc lại Caption, Hashtag, Bình luận mồi, Giờ đăng từ bảng Câu đã chốt trên Airtable"
                >
                  {pullingFromAirtable ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  <span>Lấy từ Airtable</span>
                </button>
              )}
            </div>
          ) : (
            onAttachCauToCup &&
            onLoadAllKhoCauForPicker && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  data-testid="attach-cau-btn"
                  disabled={pullingFromAirtable}
                  onClick={async () => {
                    const nextOpen = !showAttachPicker;
                    setShowAttachPicker(nextOpen);
                    if (nextOpen) {
                      setAttachSearch('');
                      setAttachLoading(true);
                      try {
                        const list = await onLoadAllKhoCauForPicker();
                        setAttachItems(list);
                      } catch {
                        setAttachItems([]);
                      } finally {
                        setAttachLoading(false);
                      }
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-tea-border text-[10.5px] font-medium text-tea-ink hover:border-tea-accent hover:text-tea-accent transition disabled:opacity-50"
                  title="Gắn 1 câu trong Kho câu vào Chén này và tự lấy Caption / Bình luận mồi / Giờ đăng"
                >
                  <Link2 className="w-3 h-3 text-tea-accent" />
                  <span>Gắn câu từ Kho</span>
                </button>

                {showAttachPicker && (
                  <div
                    data-testid="attach-cau-picker"
                    className="rounded-lg border border-tea-border bg-tea-bg/40 p-2 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label="Tìm câu trong Kho câu để gắn vào Chén"
                        value={attachSearch}
                        onChange={(e) => setAttachSearch(e.target.value)}
                        placeholder="Tìm tên bài hoặc nội dung câu..."
                        className="flex-1 min-w-0 rounded-md border border-tea-border bg-white px-2 py-1 text-[11px] text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAttachPicker(false)}
                        className="p-1 rounded text-tea-muted hover:text-tea-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {attachLoading ? (
                      <div className="text-[10.5px] text-tea-muted py-1 flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Đang tải Kho câu...
                      </div>
                    ) : (
                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {attachItems
                          .filter((it) => {
                            const q = attachSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              it.tenBai.toLowerCase().includes(q) ||
                              it.cau.toLowerCase().includes(q) ||
                              it.loat.toLowerCase().includes(q)
                            );
                          })
                          .slice(0, 30)
                          .map((it) => {
                            const { isBuilt, isOrphanDeleted } =
                              getCauBuildState(it, recentCups);
                            return (
                              <button
                                key={it.recordId}
                                type="button"
                                disabled={pullingFromAirtable}
                                onClick={async () => {
                                  setShowAttachPicker(false);
                                  await onAttachCauToCup(cup, it);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-md bg-white border border-tea-border/70 hover:border-tea-accent transition flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-[11px] font-semibold text-tea-ink truncate">
                                    {it.tenBai || '(Không tên)'}
                                  </div>
                                  <div className="text-[10px] text-tea-muted truncate">
                                    {it.cau.replace(/\n+/g, ' / ')}
                                  </div>
                                </div>
                                {isBuilt ? (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-900 shrink-0">
                                    Đã có chén
                                  </span>
                                ) : isOrphanDeleted ? (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-900 shrink-0">
                                    Chén đã xoá
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          )}

          {/* 4 Nút trạng thái đăng bài */}
          <div className="grid grid-cols-4 gap-1">
            {PUBLISH_STATUS_OPTIONS.map((st) => {
              const active = publishStatus === st.value;
              const activeClass =
                st.value === 'published'
                  ? 'border-emerald-500 bg-emerald-500/14 text-emerald-800'
                  : st.value === 'scheduled'
                    ? 'border-sky-500 bg-sky-500/14 text-sky-800'
                    : st.value === 'rendered'
                      ? 'border-amber-500 bg-amber-500/14 text-amber-900'
                      : 'border-tea-ink bg-tea-ink text-tea-paper';
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => handleSelectPublishStatus(st.value)}
                  className={`py-1 px-1 rounded-lg text-[10px] font-semibold border transition truncate ${
                    active
                      ? activeClass
                      : 'border-tea-border bg-tea-bg/35 text-tea-muted hover:text-tea-ink'
                  }`}
                  title={st.airtableChoice}
                >
                  {st.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 3 Nút khung giờ buổi đăng */}
          <div className="grid grid-cols-3 gap-1.5">
            {SLOT_OPTIONS.map((opt) => {
              const active = publishSlot === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleChangeSlot(opt.value)}
                  className={`py-1 px-2 rounded-lg text-[10.5px] font-semibold border transition ${
                    active
                      ? 'border-tea-accent bg-tea-accent/12 text-tea-accent'
                      : 'border-tea-border bg-tea-bg/40 text-tea-muted hover:text-tea-ink'
                  }`}
                  title={opt.airtableChoice}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 1 ô Mood duy nhất (chọn nhanh preset qua datalist hoặc gõ tự do, giữ nguyên giá trị đang lưu) */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="mood-single-input"
              className="text-[10.5px] text-tea-muted shrink-0"
            >
              Mood:
            </label>
            <input
              id="mood-single-input"
              type="text"
              aria-label="Mood của Chén"
              list="tra-nguoi-mood-presets"
              data-testid="mood-single-input"
              value={publishMood}
              onChange={(e) => {
                const next = e.target.value;
                handleChangeMood(next, MOOD_PRESETS.includes(next));
              }}
              onBlur={() =>
                syncTrackIfConnected({
                  publishStatus,
                  slot: publishSlot,
                  gioDang: activeGioDang,
                  kieuMoi: activeKieuMoi,
                  mood: publishMood,
                  seedComment,
                })
              }
              placeholder="Nhẹ nhàng, Hoài niệm..."
              className="flex-1 min-w-0 rounded-lg border border-tea-border bg-tea-bg/35 px-2 py-1 text-[11px] font-medium text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
            />
            <datalist id="tra-nguoi-mood-presets">
              {MOOD_PRESETS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>

        {/* QUÁN TRÀ DƯỚI PHẦN BÌNH LUẬN — BÌNH LUẬN MỒI GIÂY ĐẦU */}
        <div
          data-testid="seed-comment-panel"
          className="rounded-xl border border-tea-border bg-white/90 shadow-2xs p-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <MessageCircle className="w-3.5 h-3.5 text-tea-accent shrink-0" />
              <span className="text-[11px] font-bold text-tea-ink truncate">
                Bình luận mồi Quán Trà
              </span>
              {activeKieuMoi && (
                <span className="px-1.5 py-0.5 rounded-full bg-tea-bg text-[9.5px] font-medium text-tea-muted border border-tea-border shrink-0">
                  {KIEU_MOI_LABELS[activeKieuMoi]}
                </span>
              )}
              {activeGioDang && (
                <span className="px-1.5 py-0.5 rounded-full bg-tea-bg text-[9.5px] font-medium text-tea-muted border border-tea-border shrink-0">
                  {GIO_DANG_LABELS[activeGioDang]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="seed-check-btn"
                onClick={() => handleRunPublishingAudit('seed')}
                className="px-2 py-0.5 rounded-lg border border-tea-border bg-tea-bg/60 text-[10px] font-medium text-tea-ink hover:border-tea-accent flex items-center gap-1 transition"
                title="Kiểm tra độ dài (≤ 25 chữ), lặp khuôn & khớp khung giờ cho bình luận mồi"
              >
                <CheckCircle2 className="w-2.5 h-2.5 text-tea-accent" />
                {auditFlash === 'seed' ? 'Đã kiểm' : 'Kiểm'}
              </button>
              <button
                type="button"
                onClick={handleCopySeedComment}
                disabled={!seedComment.trim()}
                className="px-2 py-0.5 rounded-lg bg-tea-ink text-tea-paper text-[10px] font-semibold hover:bg-tea-accent flex items-center gap-1 transition disabled:opacity-40"
                title="Copy câu bình luận mồi để thả ngay giây đầu sau khi đăng TikTok"
              >
                {copiedSeed ? (
                  <>
                    <Check className="w-2.5 h-2.5 text-emerald-300" /> Đã Copy
                  </>
                ) : (
                  <>
                    <Copy className="w-2.5 h-2.5" /> Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            data-testid="seed-comment-textarea"
            aria-label="Bình luận mồi Quán Trà"
            value={seedComment}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSeedComment(nextVal);
              persistLocalTrackQuietly({
                publishStatus,
                slot: publishSlot,
                gioDang: activeGioDang,
                kieuMoi: activeKieuMoi,
                mood: publishMood,
                seedComment: nextVal,
              });
              onUpdateProps({
                ...cup.props,
                seedComment: nextVal,
              });
            }}
            onBlur={() =>
              syncTrackIfConnected({
                publishStatus,
                slot: publishSlot,
                gioDang: activeGioDang,
                kieuMoi: activeKieuMoi,
                mood: publishMood,
                seedComment,
              })
            }
            rows={2}
            placeholder="Dán bình luận mồi từ skill sáng tác (≤ 25 chữ)..."
            className="w-full rounded-lg border border-tea-border/80 bg-tea-bg/30 px-2.5 py-1.5 text-[11px] leading-relaxed text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50 resize-y"
          />

          {!seedComment.trim() ? (
            <div className="px-2 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[10.5px] text-amber-900 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Chưa có caption/bình luận — dán từ skill sáng tác</span>
            </div>
          ) : seedWarnings.length > 0 ? (
            <div className="px-2 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[10.5px] text-amber-900 space-y-1">
              {seedWarnings.map((w, idx) => (
                <div key={`${w.code}-${idx}`} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[10px] text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>
                Bình luận sạch · {publishingAudit.seedCommentWords}/25 chữ
              </span>
            </div>
          )}

          {publishingAudit.reminders.length > 0 && (
            <div className="px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] text-slate-700 space-y-0.5">
              {publishingAudit.reminders.map((r, idx) => (
                <div key={`${r.code}-${idx}`}>{r.message}</div>
              ))}
            </div>
          )}
        </div>

        {/* THANG ĐIỂM CỘNG HƯỞNG TN-SCORE (SAU 7 NGÀY ĐĂNG) & THĂNG HẠNG W -> Q */}
        <div className="rounded-xl border border-tea-border bg-white/90 shadow-2xs p-2.5 space-y-2">
          <button
            type="button"
            onClick={() => setShowTnDrawer((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left"
          >
            <span className="text-[11px] font-bold text-tea-ink flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-tea-accent shrink-0" />
              <span>Thang điểm TN-Score (7 ngày)</span>
            </span>

            <span className="flex items-center gap-1.5 shrink-0">
              {hasAnyTnInput || cup.publishTrack?.tnScore !== undefined ? (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    tnResult.totalScore >= 110
                      ? 'bg-emerald-500/15 text-emerald-800'
                      : tnResult.totalScore >= 75
                        ? 'bg-sky-500/15 text-sky-800'
                        : tnResult.totalScore >= 50
                          ? 'bg-amber-500/15 text-amber-800'
                          : 'bg-red-500/15 text-red-700'
                  }`}
                >
                  {(hasAnyTnInput
                    ? tnResult.totalScore
                    : cup.publishTrack?.tnScore ?? 0
                  ).toFixed(1)}
                  đ
                </span>
              ) : (
                <span className="text-[10px] text-tea-muted">Chuẩn 100đ</span>
              )}
              {showTnDrawer ? (
                <ChevronUp className="w-3.5 h-3.5 text-tea-muted" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-tea-muted" />
              )}
            </span>
          </button>

          {showTnDrawer && (
            <div className="pt-1 space-y-2 border-t border-tea-border/60">
              {onOpenTikTokIntel && (
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-tea-muted">
                    Tự tính % &amp; Watch× từ link video:
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenTikTokIntel(cup.id)}
                    className="px-2 py-0.5 rounded-md border border-tea-accent/40 bg-tea-accent/10 text-tea-accent font-semibold hover:bg-tea-accent/15 transition"
                  >
                    Lấy từ link TikTok
                  </button>
                </div>
              )}
              <div className="grid grid-cols-5 gap-1 text-[10px]">
                <label className="space-y-0.5">
                  <span
                    className="block text-[9.5px] text-tea-muted truncate"
                    title="Completion Rate % (Mốc chuẩn 80% = 30đ)"
                  >
                    Compl%
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="80"
                    value={tnMetrics.completionRate ?? ''}
                    onChange={(e) =>
                      updateSingleMetric('completionRate', e.target.value)
                    }
                    className="w-full rounded-md border border-tea-border bg-tea-bg/35 px-1.5 py-1 font-mono text-[10.5px] text-tea-ink focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5">
                  <span
                    className="block text-[9.5px] text-tea-muted truncate"
                    title="Watch Ratio = Avg Watch / 15s (Mốc chuẩn 1.10x = 25đ)"
                  >
                    Watch×
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    placeholder="1.10"
                    value={tnMetrics.watchRatio ?? ''}
                    onChange={(e) =>
                      updateSingleMetric('watchRatio', e.target.value)
                    }
                    className="w-full rounded-md border border-tea-border bg-tea-bg/35 px-1.5 py-1 font-mono text-[10.5px] text-tea-ink focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5">
                  <span
                    className="block text-[9.5px] text-tea-muted truncate"
                    title="Share Rate % = Shares / Views (Mốc chuẩn 1.20% = 20đ)"
                  >
                    Share%
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    placeholder="1.20"
                    value={tnMetrics.shareRate ?? ''}
                    onChange={(e) =>
                      updateSingleMetric('shareRate', e.target.value)
                    }
                    className="w-full rounded-md border border-tea-border bg-tea-bg/35 px-1.5 py-1 font-mono text-[10.5px] text-tea-ink focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5">
                  <span
                    className="block text-[9.5px] text-tea-muted truncate"
                    title="Save Rate % = Saves / Views (Mốc chuẩn 2.50% = 15đ)"
                  >
                    Save%
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="2.50"
                    value={tnMetrics.saveRate ?? ''}
                    onChange={(e) =>
                      updateSingleMetric('saveRate', e.target.value)
                    }
                    className="w-full rounded-md border border-tea-border bg-tea-bg/35 px-1.5 py-1 font-mono text-[10.5px] text-tea-ink focus:outline-none focus:border-tea-accent"
                  />
                </label>

                <label className="space-y-0.5">
                  <span
                    className="block text-[9.5px] text-tea-muted truncate"
                    title="Comment Rate % = Comments / Views (Mốc chuẩn 0.50% = 10đ)"
                  >
                    Cmt%
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    placeholder="0.50"
                    value={tnMetrics.commentRate ?? ''}
                    onChange={(e) =>
                      updateSingleMetric('commentRate', e.target.value)
                    }
                    className="w-full rounded-md border border-tea-border bg-tea-bg/35 px-1.5 py-1 font-mono text-[10.5px] text-tea-ink focus:outline-none focus:border-tea-accent"
                  />
                </label>
              </div>

              {hasAnyTnInput && (
                <div
                  className={`p-2 rounded-lg border text-[10.5px] leading-snug space-y-1 ${
                    tnResult.band === 'breakout'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900'
                      : tnResult.band === 'steady'
                        ? 'bg-sky-500/10 border-sky-500/30 text-sky-900'
                        : tnResult.band === 'watch'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-900'
                          : 'bg-red-500/10 border-red-500/30 text-red-900'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{tnResult.bandLabel}</span>
                    <span className="font-mono">
                      {tnResult.totalScore.toFixed(2)} / 138.75đ
                    </span>
                  </div>
                  <p className="text-[10px] opacity-90">{tnResult.diagnostic}</p>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={syncingTracker || !hasAnyTnInput}
                  onClick={handleSaveTnScore}
                  className="flex-1 py-1.5 px-2.5 rounded-lg border border-tea-border bg-tea-bg/50 text-[10.5px] font-semibold text-tea-ink hover:border-tea-accent transition disabled:opacity-50"
                >
                  Lưu TN-Score lên Airtable
                </button>

                {promotedQCode ? (
                  <span className="py-1.5 px-2.5 rounded-lg bg-emerald-600/12 border border-emerald-600/30 text-emerald-800 text-[10.5px] font-semibold">
                    ✅ Kho Q ({promotedQCode})
                  </span>
                ) : (
                  tnResult.totalScore >= 110 && (
                    <button
                      type="button"
                      disabled={promotingToQ}
                      onClick={() => void handlePromoteToQuoteLibrary()}
                      className="py-1.5 px-2.5 rounded-lg bg-emerald-700 text-white text-[10.5px] font-semibold hover:bg-emerald-800 transition flex items-center gap-1 shrink-0 disabled:opacity-60"
                      title="Cập nhật bảng W sang 'Đã chuyển sang Kho Q' và tạo bản ghi mới bên bảng Q (Poetry & Quote Library)"
                    >
                      {promotingToQ ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <ArrowUpRight className="w-3 h-3" />
                      )}
                      Thăng hạng W → Kho Q
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cụm nút Xuất MP4, Tải File Master SEO & Đồng bộ lên Tủ Chén Airtable */}
      <div className="space-y-2 pt-3 border-t border-tea-border mt-3">
        {isActiveSceneArchived && (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-400 text-[11px] text-amber-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Cảnh <strong>{activeSceneId}</strong> nằm trong Lưu trữ.
              </span>
            </div>
            {onRestoreStageScript && activeSceneId && (
              <button
                type="button"
                disabled={restoringScene}
                onClick={async () => {
                  setRestoringScene(true);
                  try {
                    await onRestoreStageScript(activeSceneId);
                  } finally {
                    setRestoringScene(false);
                  }
                }}
                className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-semibold hover:bg-amber-700 shrink-0 disabled:opacity-50"
              >
                {restoringScene ? 'Đang khôi phục...' : 'Khôi phục'}
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={isBusy || isActiveSceneArchived}
          onClick={() => void onRenderSingleCup(cup.id)}
          className="w-full py-2.5 px-4 rounded-xl bg-tea-accent text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-tea-accentHover shadow-sm transition disabled:opacity-60"
        >
          {isBusy ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {cup.status === 'bundling'
                ? 'Đang đóng gói Bundle...'
                : `Đang kết xuất MP4 (${cup.progress}%)...`}
            </>
          ) : (
            <>
              <Film className="w-4 h-4" /> Xuất MP4 Chén {cup.cupNumber} (9:16 · bt709)
            </>
          )}
        </button>

        {cup.errorMessage && (
          <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-[11px] text-red-700">
            {cup.errorMessage}
          </div>
        )}

        {trackerNote && (
          <div
            className={`p-2 rounded-lg border text-[11px] flex items-center gap-1.5 ${
              trackerNote.tone === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            {trackerNote.tone === 'ok' && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            )}
            <span>{trackerNote.text}</span>
          </div>
        )}

        {cup.status === 'completed' && downloadHref ? (
          <div className="space-y-1.5">
            <a
              href={downloadHref}
              download={videoDownloadName}
              className="w-full py-2 px-2.5 rounded-xl bg-tea-ink text-tea-paper text-[11.5px] font-semibold hover:bg-tea-accent transition flex items-center justify-center gap-1.5"
              title={`Tải file video: ${videoDownloadName}`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Tải MP4 ({videoDownloadName})</span>
            </a>

            <button
              type="button"
              disabled={syncingTracker}
              onClick={() =>
                void pushTrackPatch(
                  {
                    publishStatus,
                    slot: publishSlot,
                    mood: publishMood,
                    seedComment,
                  },
                  true
                )
              }
              className="w-full py-2 px-2.5 rounded-xl border border-tea-accent/50 bg-tea-accent/10 text-tea-accent text-[11.5px] font-semibold hover:bg-tea-accent hover:text-white transition flex items-center justify-center gap-1.5 disabled:opacity-60"
              title='Cập nhật thông tin Chén này lên bảng "Tủ Chén & Lịch Đăng" trên Airtable'
            >
              {syncingTracker ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span className="truncate">Đang lưu...</span>
                </>
              ) : (
                <>
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Lưu lên Airtable</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <div className="py-1.5 px-2.5 rounded-xl border border-dashed border-tea-border text-[11px] text-tea-muted flex items-center justify-center">
              Chưa xuất MP4
            </div>

            <button
              type="button"
              disabled={syncingTracker}
              onClick={() =>
                void pushTrackPatch(
                  {
                    publishStatus,
                    slot: publishSlot,
                    mood: publishMood,
                    seedComment,
                  },
                  true
                )
              }
              className="py-1.5 px-2.5 rounded-xl border border-tea-border bg-white text-[11px] font-semibold text-tea-ink hover:border-tea-accent hover:text-tea-accent transition flex items-center justify-center gap-1 disabled:opacity-60"
            >
              <Database className="w-3 h-3 text-tea-accent shrink-0" />
              <span className="truncate">Lưu nháp Airtable</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
