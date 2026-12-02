import React, { useEffect, useState, useRef, useCallback } from 'react';
import { BarChart3, BookOpen, Database, Power } from 'lucide-react';
import { studioApi } from './api';
import {
  CauDaChotRecord,
  CupAirtableTrackMeta,
  CupRecord,
  RenderJobStatus,
  TnMetrics,
  VaultSceneMeta,
} from './types';
import { VideoInputProps } from '../../src/schemas/videoSchema';
import { CupQueueSidebar } from './components/CupQueueSidebar';
import { StoryDirectorDesk } from './components/StoryDirectorDesk';
import { LivePhonePreview } from './components/LivePhonePreview';
import {
  DEFAULT_PAPER_TEST,
  PaperTestOverridePayload,
  PaperTestSelection,
  clearPaperTestSelection,
  loadPaperTestSelection,
  savePaperTestSelection,
  toPaperOverridePayload,
} from './components/PaperTestPanel';
import { VaultExplorerModal } from './components/VaultExplorerModal';
import { GeminiBundleImportModal } from './components/GeminiBundleImportModal';
import { GeminiSkillInstallModal } from './components/GeminiSkillInstallModal';
import { TikTokIntelModal } from './components/TikTokIntelModal';
import { sanitizeAndNormalizeCupBundle } from '../../src/automation/geminiBundleBridge';
import {
  BundleTargetDecision,
  cupHasDirectorScript,
  resolveBundleImportTarget,
} from './utils/bundleTargetMatcher';
import {
  isEditableElement,
  isGlobalPasteImportEnabled,
  looksLikeCupBundlePaste,
} from './utils/globalPasteBundleGuard';
import {
  AirtableSyncModal,
  TOKEN_STORAGE_KEY,
  runPendingAirtableBatchJob,
  syncFullAirtableWorkspace,
} from './components/AirtableSyncModal';
import { CURRENT_AIRTABLE_BATCH_JOB } from './airtableBatchJob';
import {
  CAU_DA_CHOT_TABLE_ID,
  TRACKER_TABLE_NAME,
  buildCupPayloadFromCauDaChot,
  extractPublishingPropsFromCauDaChot,
  fetchAllCauDaChotFromAirtable,
  fetchSingleCauDaChotFromAirtable,
  fetchUnbuiltCauDaChotFromAirtable,
  filterAndSortUnbuiltCauDaChot,
  getStoredCupTrackMap,
  hasSavedAirtableToken,
  hydrateCupsWithLocalTrack,
  linkCauDaChotToTuChen,
  loadCauDaChotFromCache,
  resolveEffectiveCupTrackMeta,
  resolveExistingTuChenForRebuild,
  saveStoredCupTrackMap,
  syncAllCupsToAirtableTracker,
  upsertSingleCupOnAirtableTracker,
} from './airtableCupTracker';

function getCupNumericOrder(cup: CupRecord): number {
  const match = cup.cupNumber.match(/\d+/) || cup.id.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

function isCupWorking(cup: CupRecord): boolean {
  return (
    !cup.shelved &&
    cup.publishTrack?.publishStatus !== 'published' &&
    cup.status !== 'completed'
  );
}

function pickDefaultActiveCupId(list: CupRecord[]): string {
  const nonShelved = list.filter((c) => !c.shelved);
  if (nonShelved.length === 0) return '';
  const sortedDesc = [...nonShelved].sort((a, b) => {
    const diff = getCupNumericOrder(b) - getCupNumericOrder(a);
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
  const latestWorking = sortedDesc.find(isCupWorking);
  return latestWorking?.id || sortedDesc[0]?.id || '';
}

async function enqueueRenderWithPaperOverride(
  cupIds: string[],
  paperOverride?: PaperTestOverridePayload
): Promise<{ enqueued: CupRecord[]; cups: CupRecord[] }> {
  if (!paperOverride) {
    return studioApi.enqueueRender(cupIds);
  }
  const res = await fetch('/api/render/enqueue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cupIds, paperOverride }),
  });
  const data = (await res.json()) as {
    enqueued?: CupRecord[];
    cups?: CupRecord[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(String(data?.error || `HTTP Error ${res.status}`));
  }
  return {
    enqueued: data.enqueued ?? [],
    cups: data.cups ?? [],
  };
}

export const App: React.FC = () => {
  const [cups, setCups] = useState<CupRecord[]>([]);
  const [activeCupId, setActiveCupId] = useState<string>('');
  const [isSelectionCleared, setIsSelectionCleared] = useState<boolean>(false);
  const [selectedCupIds, setSelectedCupIds] = useState<string[]>([]);
  const [justRenderedCupIds, setJustRenderedCupIds] = useState<string[]>([]);
  const [editedArchivedCupIds, setEditedArchivedCupIds] = useState<string[]>(
    []
  );

  const [vaultScenes, setVaultScenes] = useState<VaultSceneMeta[]>([]);
  const [archivedVaultScenes, setArchivedVaultScenes] = useState<
    VaultSceneMeta[]
  >([]);

  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [isGeminiImportOpen, setIsGeminiImportOpen] = useState(false);
  const [geminiModalInitialRawText, setGeminiModalInitialRawText] =
    useState('');
  const [geminiModalInitialError, setGeminiModalInitialError] = useState<
    string | null
  >(null);
  const [isSkillInstallOpen, setIsSkillInstallOpen] = useState(false);
  const [isTikTokIntelOpen, setIsTikTokIntelOpen] = useState(false);
  const [tikTokInitialCupId, setTikTokInitialCupId] = useState<string | null>(
    null
  );
  const [paperTest, setPaperTest] = useState<PaperTestSelection>(() =>
    loadPaperTestSelection()
  );
  const [paperEnvNen, setPaperEnvNen] = useState<string>('');
  const [quickPastingGemini, setQuickPastingGemini] = useState(false);
  const quickPastingGeminiRef = useRef(false);
  const [pullingFromAirtable, setPullingFromAirtable] = useState(false);
  const [isAirtableOpen, setIsAirtableOpen] = useState(false);
  const [airtableInitialTableId, setAirtableInitialTableId] = useState<
    string | undefined
  >(undefined);
  const [highlightCauRecordId, setHighlightCauRecordId] = useState<
    string | null
  >(null);
  const [isShutDown, setIsShutDown] = useState(false);
  const [khoCauItems, setKhoCauItems] = useState<CauDaChotRecord[]>([]);
  const [khoCauLoading, setKhoCauLoading] = useState(false);
  const [khoCauError, setKhoCauError] = useState<string | null>(null);
  const [khoCauActionError, setKhoCauActionError] = useState<{
    recordId: string;
    message: string;
  } | null>(null);
  const [buildingCauId, setBuildingCauId] = useState<string | null>(null);
  const [airtableBanner, setAirtableBanner] = useState<{
    tone: 'ok' | 'warn';
    text: string;
    primaryAction?: { label: string; onClick: () => void };
    secondaryAction?: { label: string; onClick: () => void };
  } | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const saveSeqRef = useRef<number>(0);
  const prevStatusMapRef = useRef<Record<string, RenderJobStatus>>({});
  const initialTrackerSyncedRef = useRef<boolean>(false);

  const applyCupTrackMeta = useCallback(
    (cupId: string, meta: CupAirtableTrackMeta) => {
      setCups((prev) =>
        prev.map((c) => (c.id === cupId ? { ...c, publishTrack: meta } : c))
      );
    },
    []
  );

  const applyFullTrackerMap = useCallback(
    (trackMap: Record<string, CupAirtableTrackMeta>) => {
      setCups((prev) =>
        prev.map((c) => ({
          ...c,
          publishTrack: trackMap[c.id] || resolveEffectiveCupTrackMeta(c),
        }))
      );
    },
    []
  );

  const syncWorkspaceData = useCallback(async (selectFirstIfEmpty = false) => {
    try {
      const [cupsRes, vaultRes] = await Promise.all([
        studioApi.getCups(),
        studioApi.getVault(),
      ]);
      const hydrated = hydrateCupsWithLocalTrack(cupsRes.cups);
      setCups(hydrated);
      for (const c of hydrated) {
        prevStatusMapRef.current[c.id] = c.status;
      }
      if (selectFirstIfEmpty && hydrated.length > 0) {
        setActiveCupId((prev) => prev || pickDefaultActiveCupId(hydrated));
      }
      setVaultScenes(vaultRes.scenes);
      setArchivedVaultScenes(vaultRes.archivedScenes ?? []);
      return hydrated;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { paperEnvNen?: string } | null) => {
        if (data && typeof data.paperEnvNen === 'string') {
          setPaperEnvNen(data.paperEnvNen);
        }
      })
      .catch(() => undefined);

    void syncWorkspaceData(true).then((loadedCups) => {
      if (
        loadedCups &&
        loadedCups.length > 0 &&
        hasSavedAirtableToken() &&
        !initialTrackerSyncedRef.current
      ) {
        initialTrackerSyncedRef.current = true;
        void syncAllCupsToAirtableTracker(loadedCups)
          .then(async (res) => {
            applyFullTrackerMap(res.trackMap);
            const pat = (
              window.localStorage.getItem(TOKEN_STORAGE_KEY) || ''
            ).trim();
            if (pat) {
              await syncFullAirtableWorkspace(pat, undefined, res.tableId).catch(
                () => undefined
              );
            }
            if (res.createdCount > 0) {
              setAirtableBanner({
                tone: 'ok',
                text: `🍵 Đã tự động khởi tạo & nạp ${loadedCups.length} Chén lên bảng "${TRACKER_TABLE_NAME}" trên Airtable!`,
              });
            }
          })
          .catch(() => undefined);
      }
    });

    void runPendingAirtableBatchJob().then((res) => {
      if (res.status === 'applied' && res.message) {
        setAirtableBanner({ tone: 'ok', text: res.message });
      } else if (
        (res.status === 'needs_restart' || res.status === 'error') &&
        res.message
      ) {
        setAirtableBanner({ tone: 'warn', text: res.message });
      }
    });

    const onFocus = () => {
      if (!saveTimerRef.current) {
        void syncWorkspaceData(false).then((freshCups) => {
          if (freshCups && freshCups.length > 0 && hasSavedAirtableToken()) {
            void syncAllCupsToAirtableTracker(freshCups)
              .then((res) => applyFullTrackerMap(res.trackMap))
              .catch(() => undefined);
          }
        });
      }
      void runPendingAirtableBatchJob(false).then((res) => {
        if (res.status === 'applied' && res.message) {
          setAirtableBanner({ tone: 'ok', text: res.message });
        }
      });
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [syncWorkspaceData, applyFullTrackerMap, CURRENT_AIRTABLE_BATCH_JOB.batchId]);

  // Polling tiến độ Render 1.2s/lần và tự động chuyển trạng thái trên Airtable sang "🎬 Đã xuất MP4" ngay khi xong
  useEffect(() => {
    const hasRunning = cups.some(
      (c) =>
        c.status === 'queued' ||
        c.status === 'bundling' ||
        c.status === 'rendering'
    );
    if (!hasRunning) {
      for (const c of cups) {
        prevStatusMapRef.current[c.id] = c.status;
      }
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        const res = await studioApi.getRenderStatus();
        const hydrated = hydrateCupsWithLocalTrack(res.cups);
        const finishedIdsInTick: string[] = [];

        for (const nextCup of hydrated) {
          const prevStatus = prevStatusMapRef.current[nextCup.id];
          prevStatusMapRef.current[nextCup.id] = nextCup.status;

          const justFinished =
            (prevStatus === 'queued' ||
              prevStatus === 'bundling' ||
              prevStatus === 'rendering') &&
            nextCup.status === 'completed';

          if (justFinished) {
            finishedIdsInTick.push(nextCup.id);
          }

          if (justFinished && hasSavedAirtableToken()) {
            const targetStatus =
              nextCup.publishTrack?.publishStatus === 'published' ||
              nextCup.publishTrack?.publishStatus === 'scheduled'
                ? nextCup.publishTrack.publishStatus
                : 'rendered';

            void upsertSingleCupOnAirtableTracker(nextCup, {
              publishStatus: targetStatus,
            })
              .then((updatedMeta) => {
                applyCupTrackMeta(nextCup.id, updatedMeta);
                setAirtableBanner({
                  tone: 'ok',
                  text: `🍵 Đã xuất xong MP4 Chén ${nextCup.cupNumber} & cập nhật trạng thái "Đã xuất MP4" lên Airtable!`,
                });
              })
              .catch(() => undefined);
          }
        }

        if (finishedIdsInTick.length > 0) {
          setJustRenderedCupIds((prev) =>
            Array.from(new Set([...prev, ...finishedIdsInTick]))
          );
          setEditedArchivedCupIds((prev) =>
            prev.filter((id) => !finishedIdsInTick.includes(id))
          );
        }

        setCups(hydrated);
      } catch {
        // ignore transient network error
      }
    }, 1200);

    return () => window.clearInterval(timer);
  }, [cups, applyCupTrackMeta]);

  const handleChangePaperTest = useCallback((next: PaperTestSelection) => {
    setPaperTest(next);
    savePaperTestSelection(next);
  }, []);

  const handleResetPaperTest = useCallback(() => {
    setPaperTest(DEFAULT_PAPER_TEST);
    clearPaperTestSelection();
  }, []);

  const nonShelvedCups = cups.filter((c) => !c.shelved);
  const activeCup = isSelectionCleared
    ? undefined
    : cups.find((c) => c.id === activeCupId) ||
      cups.find((c) => c.id === pickDefaultActiveCupId(cups)) ||
      nonShelvedCups[0];

  const handleUpdateActiveCupProps = (nextProps: VideoInputProps) => {
    if (!activeCup) return;
    if (activeCup.status === 'completed') {
      setEditedArchivedCupIds((prev) =>
        prev.includes(activeCup.id) ? prev : [...prev, activeCup.id]
      );
    }
    setCups((prev) =>
      prev.map((c) =>
        c.id === activeCup.id ? { ...c, props: nextProps } : c
      )
    );

    const reqSeq = (saveSeqRef.current += 1);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(async () => {
      saveTimerRef.current = null;
      try {
        const res = await studioApi.updateCup(activeCup.id, nextProps);
        // TF6 #3: Bỏ qua phản hồi lưu cũ nếu người dùng đã kéo/sửa tiếp (tránh ghi đè thanh cỡ chữ khi đang kéo)
        if (reqSeq !== saveSeqRef.current) return;
        setCups((prev) =>
          prev.map((c) =>
            c.id === res.cup.id
              ? {
                  ...res.cup,
                  publishTrack: resolveEffectiveCupTrackMeta({
                    ...res.cup,
                    publishTrack: c.publishTrack,
                  }),
                }
              : c
          )
        );
      } catch (err) {
        console.error('Lỗi tự động lưu Chén:', err);
      }
    }, 280);
  };

  const handleOpenAirtableModal = useCallback(
    (opts?: { tableId?: string; highlightCauId?: string | null }) => {
      setAirtableInitialTableId(opts?.tableId);
      setHighlightCauRecordId(opts?.highlightCauId ?? null);
      setIsAirtableOpen(true);
    },
    []
  );

  const handleOpenCauGocInKhoCau = useCallback(
    (recordId: string) => {
      handleOpenAirtableModal({
        tableId: CAU_DA_CHOT_TABLE_ID,
        highlightCauId: recordId,
      });
    },
    [handleOpenAirtableModal]
  );

  const handleRefreshKhoCau = useCallback(
    async (cupsOverride?: CupRecord[]) => {
      const localCups = cupsOverride ?? cups;
      setKhoCauLoading(true);
      setKhoCauError(null);
      try {
        if (hasSavedAirtableToken()) {
          const items = await fetchUnbuiltCauDaChotFromAirtable(localCups);
          setKhoCauItems(items);
        } else {
          const res = await studioApi.getAirtableCache();
          const cachedAll = loadCauDaChotFromCache(res.cache);
          setKhoCauItems(filterAndSortUnbuiltCauDaChot(cachedAll, localCups));
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setKhoCauError(msg);
        // Dự phòng hiển thị bản cache khi mạng lỗi nhưng không che giấu lỗi
        try {
          const res = await studioApi.getAirtableCache();
          const cachedAll = loadCauDaChotFromCache(res.cache);
          if (cachedAll.length > 0) {
            setKhoCauItems(filterAndSortUnbuiltCauDaChot(cachedAll, localCups));
          }
        } catch {
          // ignore cache read error
        }
      } finally {
        setKhoCauLoading(false);
      }
    },
    [cups]
  );

  const handleBuildCupFromCauDaChot = useCallback(
    async (item: CauDaChotRecord) => {
      if (buildingCauId) return;
      setBuildingCauId(item.recordId);
      setKhoCauActionError(null);
      try {
        let targetCup = cups.find(
          (c) => c.cauDaChot?.recordId === item.recordId
        );
        let createdNewCup = false;
        let filledPublishingLabels: string[] = [];
        let reusedTuChenRecordId: string | undefined;

        if (!targetCup) {
          const built = buildCupPayloadFromCauDaChot(item);
          filledPublishingLabels = built.filledPublishingLabels;

          // TK4: Nếu câu có liên kết Tủ Chén mồ côi trên Airtable → tái dùng đúng bản ghi & số Chén cũ
          let preferredCupNumber: number | undefined;
          if (item.linkedCupRecordIds.length > 0) {
            const existingTuChen = await resolveExistingTuChenForRebuild(
              item.linkedCupRecordIds
            );
            if (existingTuChen) {
              reusedTuChenRecordId = existingTuChen.airtableRecordId;
              preferredCupNumber = existingTuChen.cupNumberInt;
            }
          }

          const res = await studioApi.createCup({
            props: built.props,
            cauDaChot: built.cauDaChot,
            ...(preferredCupNumber ? { preferredCupNumber } : {}),
          });
          const hydrated = hydrateCupsWithLocalTrack(res.cups);
          setCups(hydrated);
          targetCup = hydrated.find((c) => c.id === res.cup.id) ?? res.cup;
          setActiveCupId(targetCup.id);
          createdNewCup = true;

          // Đồng bộ airtableRecordId (nếu tái dùng) + slot / gioDang / seedComment vào local publishTrack ngay
          if (
            reusedTuChenRecordId ||
            targetCup.props.publishSlot ||
            targetCup.props.gioDang ||
            targetCup.props.seedComment
          ) {
            const sm = getStoredCupTrackMap();
            const curTrack = sm[targetCup.id];
            sm[targetCup.id] = resolveEffectiveCupTrackMeta({
              ...targetCup,
              publishTrack: {
                ...curTrack,
                ...(reusedTuChenRecordId
                  ? { airtableRecordId: reusedTuChenRecordId }
                  : {}),
                publishStatus: curTrack?.publishStatus || 'draft',
                slot:
                  targetCup.props.publishSlot || curTrack?.slot || 'Anytime',
                gioDang: targetCup.props.gioDang ?? curTrack?.gioDang,
                mood: targetCup.props.publishMood || curTrack?.mood || 'Nhẹ nhàng',
                seedComment:
                  targetCup.props.seedComment ?? curTrack?.seedComment ?? '',
              },
            });
            saveStoredCupTrackMap(sm);
            const rehydrated = hydrateCupsWithLocalTrack(res.cups);
            setCups(rehydrated);
            targetCup =
              rehydrated.find((c) => c.id === res.cup.id) ?? targetCup;
          }
        } else {
          setActiveCupId(targetCup.id);
        }

        // TK3 #1: Tự chép nguyên văn trường "Câu" của Kho câu vào clipboard (giữ xuống dòng, không tiền tố)
        let copiedQuoteOk = false;
        const exactQuoteText = item.cau ?? '';
        if (exactQuoteText && navigator.clipboard?.writeText) {
          try {
            await navigator.clipboard.writeText(exactQuoteText);
            copiedQuoteOk = true;
          } catch {
            copiedQuoteOk = false;
          }
        }
        const copyPrefix = copiedQuoteOk
          ? 'Đã chép câu — dán sang Gemini. '
          : '';
        const pubNote =
          filledPublishingLabels.length > 0
            ? ` Đã lấy ${filledPublishingLabels.join(', ')} từ Kho câu.`
            : '';

        try {
          const meta = await upsertSingleCupOnAirtableTracker(targetCup, {
            ...(reusedTuChenRecordId
              ? { airtableRecordId: reusedTuChenRecordId }
              : {}),
            slot: targetCup.props.publishSlot,
            gioDang: targetCup.props.gioDang,
            seedComment: targetCup.props.seedComment,
          });
          applyCupTrackMeta(targetCup.id, meta);
          if (!meta.airtableRecordId) {
            throw new Error(
              'Không lấy được mã bản ghi Tủ Chén sau khi đồng bộ Airtable.'
            );
          }
          const linkRes = await linkCauDaChotToTuChen(
            item.recordId,
            meta.airtableRecordId
          );
          setKhoCauItems((prev) =>
            prev.filter((x) => x.recordId !== item.recordId)
          );
          setAirtableBanner({
            tone: 'ok',
            text: linkRes.alreadyLinked
              ? `${copyPrefix}Chén ${targetCup.cupNumber} — "${targetCup.props.title}" đã sẵn sàng (đã có liên kết Airtable).${pubNote}`
              : `${copyPrefix}Đã dựng Chén ${targetCup.cupNumber} — "${targetCup.props.title}" & gắn liên kết 2 chiều Airtable.${pubNote}`,
          });
          void handleRefreshKhoCau();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          const safeNotice = createdNewCup
            ? `${copyPrefix}Đã tạo Chén ${targetCup.cupNumber} cục bộ.${pubNote} (Chưa ghi liên kết Airtable: ${msg})`
            : `${copyPrefix}Chưa ghi được liên kết cho Chén ${targetCup.cupNumber}: ${msg}`;
          setKhoCauActionError({ recordId: item.recordId, message: safeNotice });
          setAirtableBanner({
            tone: copiedQuoteOk ? 'ok' : 'warn',
            text: safeNotice,
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setKhoCauActionError({
          recordId: item.recordId,
          message: `Không tạo được Chén mới: ${msg}`,
        });
        setAirtableBanner({
          tone: 'warn',
          text: `Không tạo được Chén từ "${item.tenBai}": ${msg}`,
        });
      } finally {
        setBuildingCauId(null);
      }
    },
    [buildingCauId, cups, applyCupTrackMeta, handleRefreshKhoCau]
  );

  const handleCopyCupQuote = useCallback(
    async (cup: CupRecord) => {
      const matched = cup.cauDaChot?.recordId
        ? khoCauItems.find((x) => x.recordId === cup.cauDaChot?.recordId)
        : undefined;
      const text = matched?.cau || cup.props.segments.join('\n');
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setAirtableBanner({
          tone: 'ok',
          text: `Đã chép câu — dán sang Gemini (Chén ${cup.cupNumber} — "${cup.props.title}").`,
        });
      } catch {
        setAirtableBanner({
          tone: 'warn',
          text: 'Trình duyệt chưa cấp quyền ghi Clipboard — hãy copy trực tiếp trong ô biên tập câu.',
        });
      }
    },
    [khoCauItems]
  );

  const handleOpenManualGeminiImport = useCallback(
    (initialRawText = '', initialError: string | null = null) => {
      setGeminiModalInitialRawText(initialRawText);
      setGeminiModalInitialError(initialError);
      setIsGeminiImportOpen(true);
    },
    []
  );

  const executeGeminiImport = useCallback(
    async ({
      rawText,
      mode,
      targetCupId,
      autoFixHeadroom,
      reason,
    }: {
      rawText: string;
      mode: 'create_new' | 'overwrite_cup';
      targetCupId?: string;
      autoFixHeadroom: boolean;
      reason?: BundleTargetDecision['reason'];
    }) => {
      const currentActiveCup =
        cups.find((c) => c.id === activeCupId) || cups[0];
      const prevCupForUndo =
        mode === 'overwrite_cup' && targetCupId
          ? cups.find((c) => c.id === targetCupId)
          : undefined;
      const prevPropsSnapshot: VideoInputProps | undefined = prevCupForUndo
        ? (JSON.parse(JSON.stringify(prevCupForUndo.props)) as VideoInputProps)
        : undefined;
      const storedBefore = getStoredCupTrackMap();
      const prevTrackSnapshot = prevCupForUndo
        ? storedBefore[prevCupForUndo.id]
        : undefined;
      const hadDirectorScriptBefore = cupHasDirectorScript(prevCupForUndo);

      const res = await studioApi.importBundle({
        rawText,
        mode,
        targetCupId,
        autoFixHeadroom,
      });

      const storedMap = getStoredCupTrackMap();
      const prevTrack = storedMap[res.cup.id];
      const nextTrack: CupAirtableTrackMeta = resolveEffectiveCupTrackMeta({
        ...res.cup,
        publishTrack: {
          ...prevTrack,
          publishStatus: prevTrack?.publishStatus || 'draft',
          slot: res.cup.props.publishSlot || prevTrack?.slot || 'Anytime',
          gioDang: res.gioDang ?? res.cup.props.gioDang ?? prevTrack?.gioDang,
          kieuMoi: res.kieuMoi ?? res.cup.props.kieuMoi ?? prevTrack?.kieuMoi,
          mood: res.cup.props.publishMood || prevTrack?.mood || 'Nhẹ nhàng',
          seedComment:
            res.seedComment !== undefined && res.seedComment !== ''
              ? res.seedComment
              : (res.cup.props.seedComment ?? prevTrack?.seedComment ?? ''),
        },
      });
      storedMap[res.cup.id] = nextTrack;
      saveStoredCupTrackMap(storedMap);

      setVaultScenes(res.scenes);
      const hydrated = hydrateCupsWithLocalTrack(res.cups);
      setCups(hydrated);
      setJustRenderedCupIds((prev) => prev.filter((x) => x !== res.cup.id));
      setEditedArchivedCupIds((prev) => prev.filter((x) => x !== res.cup.id));
      setActiveCupId(res.cup.id);

      const actionTag =
        mode === 'overwrite_cup'
          ? reason === 'same_quote'
            ? 'ghi vào Chén đang mở — cùng câu'
            : reason === 'fresh_kho_cau_cup'
              ? 'ghi vào Chén đang mở — mới dựng từ Kho câu'
              : 'đã cập nhật'
          : reason === 'different_quote'
            ? 'tạo mới vì khác câu Chén đang mở'
            : 'tạo mới';

      const restorePrevCup = async () => {
        if (!prevCupForUndo || !prevPropsSnapshot) return;
        const upd = await studioApi.updateCup(
          prevCupForUndo.id,
          prevPropsSnapshot
        );
        const m = getStoredCupTrackMap();
        if (prevTrackSnapshot) {
          m[prevCupForUndo.id] = prevTrackSnapshot;
        } else {
          delete m[prevCupForUndo.id];
        }
        saveStoredCupTrackMap(m);
        setCups((prev) =>
          hydrateCupsWithLocalTrack(
            prev.map((c) => (c.id === upd.cup.id ? upd.cup : c))
          )
        );
        setActiveCupId(prevCupForUndo.id);
      };

      const primaryAction =
        mode === 'overwrite_cup' && prevCupForUndo && prevPropsSnapshot
          ? {
              label: 'Đảo lại: tạo mới',
              onClick: () => {
                void (async () => {
                  await restorePrevCup();
                  await executeGeminiImport({
                    rawText,
                    mode: 'create_new',
                    autoFixHeadroom,
                  });
                })();
              },
            }
          : mode === 'create_new' &&
              currentActiveCup &&
              currentActiveCup.id !== res.cup.id
            ? {
                label: `Đảo lại: cập nhật Chén ${currentActiveCup.cupNumber}`,
                onClick: () => {
                  void (async () => {
                    await studioApi.deleteCup(res.cup.id);
                    await executeGeminiImport({
                      rawText,
                      mode: 'overwrite_cup',
                      targetCupId: currentActiveCup.id,
                      autoFixHeadroom,
                    });
                  })();
                },
              }
            : undefined;

      const secondaryAction =
        mode === 'overwrite_cup' &&
        prevCupForUndo &&
        prevPropsSnapshot &&
        hadDirectorScriptBefore
          ? {
              label: 'Hoàn tác',
              onClick: () => {
                void (async () => {
                  await restorePrevCup();
                  setAirtableBanner({
                    tone: 'ok',
                    text: `Đã hoàn tác Chén ${prevCupForUndo.cupNumber} về bản trước đó.`,
                  });
                })();
              },
            }
          : undefined;

      const preservedNote =
        res.preservedPublishingFields && res.preservedPublishingFields.length > 0
          ? ` · Giữ nguyên ${res.preservedPublishingFields.join(', ')} từ Kho câu`
          : '';

      setAirtableBanner({
        tone: 'ok',
        text: `Đã nạp vào Chén ${res.cup.cupNumber} — "${res.cup.props.title}" (${actionTag})${preservedNote}`,
        primaryAction,
        secondaryAction,
      });

      if (hasSavedAirtableToken()) {
        void upsertSingleCupOnAirtableTracker(res.cup, {
          slot: nextTrack.slot,
          mood: nextTrack.mood,
          seedComment: nextTrack.seedComment,
        })
          .then((meta) => applyCupTrackMeta(res.cup.id, meta))
          .catch(() => undefined);
      }
    },
    [cups, activeCupId, applyCupTrackMeta]
  );

  const importBundleFromText = useCallback(
    async (rawText: string) => {
      if (quickPastingGeminiRef.current) return;
      quickPastingGeminiRef.current = true;
      setQuickPastingGemini(true);
      try {
        if (!rawText.trim()) {
          handleOpenManualGeminiImport(
            '',
            'Clipboard đang trống — dán khối JSON từ Gemini vào ô bên dưới.'
          );
          return;
        }

        const currentActiveCup =
          cups.find((c) => c.id === activeCupId) || cups[0];

        let parsed;
        try {
          parsed = sanitizeAndNormalizeCupBundle(rawText, {
            defaultMode: 'create_new',
            targetCupId: currentActiveCup?.id,
            fallbackCupProps: currentActiveCup
              ? {
                  title: currentActiveCup.props.title,
                  segments: currentActiveCup.props.segments,
                  pivotWord: currentActiveCup.props.pivotWord,
                  textFormat: currentActiveCup.props.textFormat,
                }
              : undefined,
          });
        } catch {
          // Mở hộp thoại gọn kèm nội dung đã đọc để hiện rõ lỗi kiểm hợp lệ
          handleOpenManualGeminiImport(rawText, null);
          return;
        }

        const decision = resolveBundleImportTarget(
          parsed.segments,
          currentActiveCup
        );
        try {
          await executeGeminiImport({
            rawText,
            mode: decision.mode,
            targetCupId: decision.targetCupId,
            autoFixHeadroom: true,
            reason: decision.reason,
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          handleOpenManualGeminiImport(rawText, msg);
        }
      } finally {
        quickPastingGeminiRef.current = false;
        setQuickPastingGemini(false);
      }
    },
    [cups, activeCupId, handleOpenManualGeminiImport, executeGeminiImport]
  );

  const handleQuickPasteGemini = useCallback(async () => {
    if (quickPastingGeminiRef.current) return;
    let clip = '';
    try {
      clip = await navigator.clipboard.readText();
    } catch {
      handleOpenManualGeminiImport(
        '',
        'Không đọc được Clipboard tự động — nhấn Cmd+V vào ô bên dưới.'
      );
      return;
    }
    await importBundleFromText(clip);
  }, [handleOpenManualGeminiImport, importBundleFromText]);

  useEffect(() => {
    const handleWindowPaste = (event: ClipboardEvent) => {
      if (!isGlobalPasteImportEnabled()) return;
      if (
        isGeminiImportOpen ||
        isAirtableOpen ||
        isVaultOpen ||
        isSkillInstallOpen ||
        isTikTokIntelOpen ||
        isShutDown
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
        return;
      }
      if (quickPastingGeminiRef.current) return;
      if (
        isEditableElement(event.target) ||
        isEditableElement(document.activeElement)
      ) {
        return;
      }

      const text =
        event.clipboardData?.getData('text') ||
        event.clipboardData?.getData('text/plain') ||
        '';
      if (!looksLikeCupBundlePaste(text)) return;

      event.preventDefault();
      void importBundleFromText(text);
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => {
      window.removeEventListener('paste', handleWindowPaste);
    };
  }, [
    isGeminiImportOpen,
    isAirtableOpen,
    isVaultOpen,
    isSkillInstallOpen,
    isTikTokIntelOpen,
    isShutDown,
    importBundleFromText,
  ]);

  const handleLoadAllKhoCauForPicker = useCallback(async (): Promise<
    CauDaChotRecord[]
  > => {
    if (hasSavedAirtableToken()) {
      try {
        return await fetchAllCauDaChotFromAirtable();
      } catch {
        // fallback cache below
      }
    }
    const res = await studioApi.getAirtableCache();
    return loadCauDaChotFromCache(res.cache);
  }, []);

  const handlePullPublishingFromAirtable = useCallback(
    async (
      cup: CupRecord,
      preloadedRecord?: CauDaChotRecord,
      extraPrefix = ''
    ) => {
      const recordId =
        preloadedRecord?.recordId || cup.cauDaChot?.recordId || '';
      if (!recordId) return;
      setPullingFromAirtable(true);
      try {
        let sourceRec = preloadedRecord;
        let usedCacheFallback = false;
        if (!sourceRec) {
          if (hasSavedAirtableToken()) {
            sourceRec = await fetchSingleCauDaChotFromAirtable(recordId);
          } else {
            const res = await studioApi.getAirtableCache();
            sourceRec = loadCauDaChotFromCache(res.cache).find(
              (x) => x.recordId === recordId
            );
            usedCacheFallback = true;
          }
        }
        if (!sourceRec) {
          setAirtableBanner({
            tone: 'warn',
            text: `Không tìm thấy bản ghi Câu đã chốt (${recordId}) trên Airtable/cache.`,
          });
          return;
        }

        const pub = extractPublishingPropsFromCauDaChot(sourceRec);
        const curCap = (cup.props.customCaption ?? '').trim();
        const curSeed = (cup.props.seedComment ?? '').trim();
        const curGio = cup.props.gioDang;
        const curSlot = cup.props.publishSlot;

        const conflicts: string[] = [];
        if (pub.customCaption && curCap && curCap !== pub.customCaption.trim()) {
          conflicts.push('Caption');
        }
        if (pub.seedComment && curSeed && curSeed !== pub.seedComment.trim()) {
          conflicts.push('Bình luận mồi');
        }
        if (
          pub.gioDang &&
          curGio &&
          curGio !== pub.gioDang
        ) {
          conflicts.push('Giờ đăng');
        } else if (
          !curGio &&
          pub.publishSlot &&
          curSlot &&
          curSlot !== pub.publishSlot
        ) {
          conflicts.push('Giờ đăng');
        }

        let allowOverwrite = false;
        if (conflicts.length > 0) {
          allowOverwrite = window.confirm(
            `Ô ${conflicts.join(', ')} đã có nội dung khác. Ghi đè bằng dữ liệu từ Airtable?`
          );
        }

        const nextProps: VideoInputProps = { ...cup.props };
        const applied: string[] = [];

        if (
          pub.customCaption &&
          (!curCap || (allowOverwrite && curCap !== pub.customCaption.trim()))
        ) {
          nextProps.customCaption = pub.customCaption;
          applied.push('caption');
        }
        if (
          pub.seedComment &&
          (!curSeed || (allowOverwrite && curSeed !== pub.seedComment.trim()))
        ) {
          nextProps.seedComment = pub.seedComment;
          applied.push('bình luận mồi');
        }
        if (
          (pub.gioDang || pub.publishSlot) &&
          ((!curGio && !curSlot) ||
            allowOverwrite ||
            (pub.gioDang && !curGio && (!curSlot || curSlot === pub.publishSlot)))
        ) {
          if (pub.gioDang) nextProps.gioDang = pub.gioDang;
          if (pub.publishSlot) nextProps.publishSlot = pub.publishSlot;
          applied.push('giờ đăng');
        }

        if (applied.length > 0) {
          const res = await studioApi.updateCup(cup.id, nextProps);
          const sm = getStoredCupTrackMap();
          const prevTrack = sm[cup.id];
          sm[cup.id] = resolveEffectiveCupTrackMeta({
            ...res.cup,
            publishTrack: {
              ...prevTrack,
              publishStatus: prevTrack?.publishStatus || 'draft',
              slot: nextProps.publishSlot || prevTrack?.slot || 'Anytime',
              gioDang: nextProps.gioDang ?? prevTrack?.gioDang,
              mood: nextProps.publishMood || prevTrack?.mood || 'Nhẹ nhàng',
              seedComment:
                nextProps.seedComment ?? prevTrack?.seedComment ?? '',
            },
          });
          saveStoredCupTrackMap(sm);
          setCups((prev) =>
            hydrateCupsWithLocalTrack(
              res.cups ?? prev.map((c) => (c.id === res.cup.id ? res.cup : c))
            )
          );
          const cacheNote = usedCacheFallback ? ' (từ cache cục bộ)' : '';
          setAirtableBanner({
            tone: 'ok',
            text: `${extraPrefix}Đã lấy ${applied.join(', ')} từ Kho câu${cacheNote}.`,
          });
        } else {
          setAirtableBanner({
            tone: 'ok',
            text: `${extraPrefix}Không có trường mới nào cần điền từ Kho câu.`,
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setAirtableBanner({
          tone: 'warn',
          text: `Không lấy được từ Airtable: ${msg}`,
        });
      } finally {
        setPullingFromAirtable(false);
      }
    },
    []
  );

  const handleAttachCauToCup = useCallback(
    async (cup: CupRecord, item: CauDaChotRecord) => {
      setPullingFromAirtable(true);
      try {
        const cauDaChot = {
          recordId: item.recordId,
          tenBai: item.tenBai || cup.props.title || 'Trà Nguội',
        };
        const updRes = await studioApi.updateCup(cup.id, cup.props, {
          cauDaChot,
        });
        const hydrated = hydrateCupsWithLocalTrack(
          updRes.cups ??
            cups.map((c) => (c.id === updRes.cup.id ? updRes.cup : c))
        );
        setCups(hydrated);
        const updatedCup =
          hydrated.find((c) => c.id === cup.id) ?? {
            ...updRes.cup,
            cauDaChot,
          };

        let linkNote = `Đã gắn câu "${cauDaChot.tenBai}" vào Chén ${cup.cupNumber}. `;
        if (hasSavedAirtableToken()) {
          try {
            const meta = await upsertSingleCupOnAirtableTracker(updatedCup);
            applyCupTrackMeta(updatedCup.id, meta);
            if (meta.airtableRecordId) {
              const linkRes = await linkCauDaChotToTuChen(
                item.recordId,
                meta.airtableRecordId
              );
              linkNote = linkRes.alreadyLinked
                ? `Đã gắn câu "${cauDaChot.tenBai}" cục bộ (Airtable đã có liên kết sẵn, không ghi trùng). `
                : `Đã gắn câu "${cauDaChot.tenBai}" & nối liên kết 2 chiều Airtable. `;
            }
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            linkNote = `Đã gắn câu "${cauDaChot.tenBai}" cục bộ (chưa nối Airtable: ${msg}). `;
          }
        }

        await handlePullPublishingFromAirtable(updatedCup, item, linkNote);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setAirtableBanner({
          tone: 'warn',
          text: `Không gắn được câu: ${msg}`,
        });
      } finally {
        setPullingFromAirtable(false);
      }
    },
    [cups, applyCupTrackMeta, handlePullPublishingFromAirtable]
  );

  const handleReopenCupAsDraft = async (cupId: string) => {
    const res = await studioApi.reopenCupAsDraft(cupId);
    const storedMap = getStoredCupTrackMap();
    const prevTrack = storedMap[cupId];
    if (prevTrack && prevTrack.publishStatus === 'rendered') {
      storedMap[cupId] = {
        ...prevTrack,
        publishStatus: 'draft',
      };
      saveStoredCupTrackMap(storedMap);
    }
    setCups((prev) => {
      const nextRaw =
        res.cups ?? prev.map((c) => (c.id === res.cup.id ? res.cup : c));
      return hydrateCupsWithLocalTrack(nextRaw);
    });
    setJustRenderedCupIds((prev) => prev.filter((id) => id !== cupId));
    setEditedArchivedCupIds((prev) => prev.filter((id) => id !== cupId));
    setIsSelectionCleared(false);
    setActiveCupId(cupId);
  };

  const handleSetCupShelved = async (
    cupId: string,
    shelved: boolean,
    currentTab?: 'working' | 'archived' | 'shelved'
  ) => {
    const res = await studioApi.setCupShelved(cupId, shelved);
    const hydrated = hydrateCupsWithLocalTrack(
      res.cups ?? cups.map((c) => (c.id === res.cup.id ? res.cup : c))
    );
    setCups(hydrated);

    if (shelved) {
      setSelectedCupIds((prev) => prev.filter((x) => x !== cupId));
      setJustRenderedCupIds((prev) => prev.filter((x) => x !== cupId));
      setEditedArchivedCupIds((prev) => prev.filter((x) => x !== cupId));
      if (activeCupId === cupId) {
        const sortNewest = (arr: CupRecord[]) =>
          [...arr].sort((a, b) => {
            const diff = getCupNumericOrder(b) - getCupNumericOrder(a);
            return diff !== 0 ? diff : b.id.localeCompare(a.id);
          });
        const isArchivedItem = (c: CupRecord) =>
          !c.shelved &&
          (c.publishTrack?.publishStatus === 'published' || c.status === 'completed');
        const nextTabPool = sortNewest(
          hydrated.filter((c) => {
            if (c.shelved) return false;
            if (currentTab === 'archived') return isArchivedItem(c);
            return !isArchivedItem(c);
          })
        );
        if (nextTabPool.length > 0) {
          setIsSelectionCleared(false);
          setActiveCupId(nextTabPool[0].id);
        } else {
          setIsSelectionCleared(true);
          setActiveCupId('');
        }
      }
    } else {
      setIsSelectionCleared(false);
    }
  };

  if (isShutDown) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-tea-bg p-6 text-center space-y-3">
        <span className="w-3 h-3 rounded-full bg-tea-muted/50" />
        <h1 className="font-serif text-xl font-semibold text-tea-ink">
          Đã dừng tiến trình ngầm Trà Nguội Studio
        </h1>
        <p className="text-xs text-tea-muted max-w-md leading-relaxed">
          Bạn có thể đóng tab trình duyệt này. Khi cần mở lại, chỉ việc bấm vào ứng dụng{' '}
          <strong>Trà Nguội.app</strong> trên máy Mac.
        </p>
      </div>
    );
  }

  const airtableConnected = hasSavedAirtableToken();
  const publishedCount = cups.filter(
    (c) => !c.shelved && c.publishTrack?.publishStatus === 'published'
  ).length;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-tea-bg">
      {/* THANH TOPBAR TRÀ NGUỘI WORKBENCH (V8.3 · FOLEY MASTER & AIRTABLE HUB) */}
      <header className="h-14 shrink-0 border-b border-tea-border bg-tea-paper px-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-tea-accent" />
          <span className="font-sans text-sm font-bold tracking-[0.22em] uppercase text-tea-ink">
            TRÀ NGUỘI WORKBENCH
          </span>
          <span className="hidden sm:inline-block text-xs text-tea-muted border-l border-tea-border pl-3">
            Chút thơ, chút đời, chút ngẫm — @tranguoi.15s
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Nút Kho Câu & Tủ Chén Lịch Đăng Airtable */}
          <button
            type="button"
            data-testid="topbar-airtable-btn"
            onClick={() => handleOpenAirtableModal()}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
              airtableConnected
                ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900 hover:border-emerald-500'
                : 'border-tea-border bg-white/80 text-tea-ink hover:border-tea-accent'
            }`}
            title='Mở Kho Câu & Bảng "Tủ Chén & Lịch Đăng" trên Airtable'
          >
            <Database
              className={`w-3.5 h-3.5 ${
                airtableConnected ? 'text-emerald-600' : 'text-tea-accent'
              }`}
            />
            <span>
              Airtable · Kho &amp; Tủ Chén ({publishedCount}/{cups.length} đã đăng)
            </span>
            {airtableConnected && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            )}
          </button>

          {/* Nút Thu thập & Phân tích Video TikTok */}
          <button
            type="button"
            data-testid="topbar-tiktok-intel-btn"
            onClick={() => {
              setTikTokInitialCupId(null);
              setIsTikTokIntelOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-xl border border-tea-border bg-white/80 text-xs font-semibold text-tea-ink hover:border-tea-accent flex items-center gap-1.5 transition"
            title="Thu thập số liệu video TikTok (Trà Nguội & tham khảo) để phân tích định hướng nội dung"
          >
            <BarChart3 className="w-3.5 h-3.5 text-tea-accent" />
            <span>Phân tích TikTok</span>
          </button>

          {/* Nút Duyệt Kho Cảnh */}
          <button
            type="button"
            onClick={() => setIsVaultOpen(true)}
            className="px-3.5 py-1.5 rounded-xl border border-tea-border bg-white/80 text-xs font-semibold text-tea-ink hover:border-tea-accent flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5 text-tea-accent" />
            Kho Cảnh ({vaultScenes.length})
          </button>

          {/* Nút Tắt Tiến Trình Ngầm 1 Chạm */}
          <button
            type="button"
            onClick={async () => {
              try {
                await studioApi.shutdownStudio();
              } catch {
                // server exits right away
              }
              setIsShutDown(true);
            }}
            title="Tắt hoàn toàn tiến trình chạy ngầm khi nghỉ làm việc"
            className="px-3 py-1.5 rounded-xl border border-tea-border bg-white/60 text-xs font-medium text-tea-muted hover:text-red-700 hover:border-red-400/60 flex items-center gap-1.5 transition"
          >
            <Power className="w-3.5 h-3.5" />
            Tắt ngầm
          </button>
        </div>
      </header>

      {airtableBanner && (
        <div
          data-testid="studio-status-banner"
          className={`px-5 py-2 text-xs flex items-center justify-between border-b ${
            airtableBanner.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <span>{airtableBanner.text}</span>
          <div className="flex items-center gap-2.5 ml-4 shrink-0">
            {airtableBanner.secondaryAction && (
              <button
                type="button"
                data-testid="banner-undo-btn"
                onClick={airtableBanner.secondaryAction.onClick}
                className="px-2 py-0.5 rounded-md border border-current/30 bg-white/70 font-semibold hover:bg-white transition"
              >
                {airtableBanner.secondaryAction.label}
              </button>
            )}
            {airtableBanner.primaryAction && (
              <button
                type="button"
                data-testid="banner-flip-mode-btn"
                onClick={airtableBanner.primaryAction.onClick}
                className="px-2 py-0.5 rounded-md border border-current/30 bg-white/70 font-semibold hover:bg-white transition"
              >
                {airtableBanner.primaryAction.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAirtableBanner(null)}
              className="underline opacity-75 hover:opacity-100"
            >
              Ẩn
            </button>
          </div>
        </div>
      )}

      {/* KHÔNG GIAN 3 CỘT */}
      <div className="flex-1 flex min-h-0">
        <CupQueueSidebar
          cups={cups}
          activeCupId={activeCup?.id || ''}
          selectedCupIds={selectedCupIds}
          justRenderedCupIds={justRenderedCupIds}
          editedArchivedCupIds={editedArchivedCupIds}
          khoCauItems={khoCauItems}
          khoCauLoading={khoCauLoading}
          khoCauError={khoCauError}
          khoCauActionError={khoCauActionError}
          buildingCauId={buildingCauId}
          hasAirtablePat={airtableConnected}
          onSelectCup={(id) => {
            setIsSelectionCleared(false);
            setActiveCupId(id);
          }}
          onOpenGeminiImport={() => handleOpenManualGeminiImport('', null)}
          onQuickPasteGemini={() => void handleQuickPasteGemini()}
          quickPastingGemini={quickPastingGemini}
          onOpenSkillInstall={() => setIsSkillInstallOpen(true)}
          onOpenAirtableModal={() => handleOpenAirtableModal()}
          onRefreshKhoCau={handleRefreshKhoCau}
          onBuildCupFromCau={handleBuildCupFromCauDaChot}
          onDismissJustRendered={(cupId?: string) =>
            setJustRenderedCupIds((prev) =>
              cupId ? prev.filter((x) => x !== cupId) : []
            )
          }
          onReopenCupAsDraft={handleReopenCupAsDraft}
          onToggleShelveCup={handleSetCupShelved}
          onToggleBatchSelect={(id) => {
            const target = cups.find((c) => c.id === id);
            if (target?.shelved) return;
            setSelectedCupIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            );
          }}
          onCreateNewCupFromPaste={async ({
            title,
            segments,
            textFormat,
            pivotWord,
          }) => {
            const res = await studioApi.createCup({
              props: {
                textFormat,
                title,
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
            });
            const hydrated = hydrateCupsWithLocalTrack(res.cups);
            setCups(hydrated);
            setIsSelectionCleared(false);
            setActiveCupId(res.cup.id);
            if (hasSavedAirtableToken()) {
              void upsertSingleCupOnAirtableTracker(res.cup).then((meta) =>
                applyCupTrackMeta(res.cup.id, meta)
              );
            }
          }}
          onDuplicateCup={async (sourceCup) => {
            const res = await studioApi.createCup({
              props: {
                ...sourceCup.props,
                title: `${sourceCup.props.title || 'Trà Nguội'} (Bản sao)`,
              },
            });
            const hydrated = hydrateCupsWithLocalTrack(res.cups);
            setCups(hydrated);
            setIsSelectionCleared(false);
            setActiveCupId(res.cup.id);
            if (hasSavedAirtableToken()) {
              void upsertSingleCupOnAirtableTracker(res.cup).then((meta) =>
                applyCupTrackMeta(res.cup.id, meta)
              );
            }
          }}
          onDeleteCup={async (id) => {
            const res = await studioApi.deleteCup(id);
            const hydrated = hydrateCupsWithLocalTrack(res.cups);
            setCups(hydrated);
            setJustRenderedCupIds((prev) => prev.filter((x) => x !== id));
            setEditedArchivedCupIds((prev) => prev.filter((x) => x !== id));
            setSelectedCupIds((prev) => prev.filter((x) => x !== id));
            if (activeCupId === id) {
              setActiveCupId(pickDefaultActiveCupId(hydrated));
            }
            void handleRefreshKhoCau(hydrated);
          }}
          onEnqueueBatchRender={async (ids) => {
            const eligibleIds = ids.filter((id) => {
              const target = cups.find((c) => c.id === id);
              return Boolean(target && !target.shelved);
            });
            if (eligibleIds.length === 0) return;
            setJustRenderedCupIds((prev) =>
              prev.filter((x) => !eligibleIds.includes(x))
            );
            setEditedArchivedCupIds((prev) =>
              prev.filter((x) => !eligibleIds.includes(x))
            );
            const res = await enqueueRenderWithPaperOverride(
              eligibleIds,
              toPaperOverridePayload(paperTest)
            );
            setCups(hydrateCupsWithLocalTrack(res.cups));
            setSelectedCupIds([]);
          }}
        />

        {activeCup ? (
          <>
            <StoryDirectorDesk
              cup={activeCup}
              vaultScenes={vaultScenes}
              archivedScenes={archivedVaultScenes}
              onUpdateProps={handleUpdateActiveCupProps}
              onFetchStageScript={(sceneId) =>
                studioApi.getStageScript(sceneId)
              }
              onUpsertStageScript={async (params) => {
                const res = await studioApi.upsertStageScript(params);
                setVaultScenes(res.scenes);
                setCups(hydrateCupsWithLocalTrack(res.cups));
                return { scene: res.scene, script: res.script };
              }}
              onFetchSceneCode={(sceneId) => studioApi.getSceneCode(sceneId)}
              onUpsertSceneCode={async (params) => {
                const res = await studioApi.upsertSceneCode(params);
                setVaultScenes(res.scenes);
                setCups(hydrateCupsWithLocalTrack(res.cups));
                return res.scene;
              }}
              onDeleteCustomScene={async (sceneId) => {
                const res = await studioApi.deleteScene(sceneId);
                setVaultScenes(res.scenes);
                setCups(hydrateCupsWithLocalTrack(res.cups));
              }}
              onArchiveStageScript={async (sceneId) => {
                const res = await studioApi.archiveStageScript(sceneId);
                setVaultScenes(res.scenes);
                setArchivedVaultScenes(res.archivedScenes);
              }}
              onRestoreStageScript={async (sceneId) => {
                const res = await studioApi.restoreStageScript(sceneId);
                setVaultScenes(res.scenes);
                setArchivedVaultScenes(res.archivedScenes);
                try {
                  const scriptRes = await studioApi.getStageScript(sceneId);
                  if (
                    (activeCup.props.motion.sceneId ||
                      activeCup.props.motion.archetype) === sceneId
                  ) {
                    handleUpdateActiveCupProps({
                      ...activeCup.props,
                      motion: {
                        ...activeCup.props.motion,
                        sceneId,
                        archetype: sceneId,
                        stageScript: scriptRes.script,
                      },
                    });
                  }
                } catch {
                  // ignore hydrate failure
                }
              }}
              onOpenCauGoc={handleOpenCauGocInKhoCau}
              onCopyCupQuote={(cup) => void handleCopyCupQuote(cup)}
            />

            <LivePhonePreview
              cup={activeCup}
              recentCups={cups}
              archivedScenes={archivedVaultScenes}
              onRestoreStageScript={async (sceneId) => {
                const res = await studioApi.restoreStageScript(sceneId);
                setVaultScenes(res.scenes);
                setArchivedVaultScenes(res.archivedScenes);
                try {
                  const scriptRes = await studioApi.getStageScript(sceneId);
                  if (
                    (activeCup.props.motion.sceneId ||
                      activeCup.props.motion.archetype) === sceneId
                  ) {
                    handleUpdateActiveCupProps({
                      ...activeCup.props,
                      motion: {
                        ...activeCup.props.motion,
                        sceneId,
                        archetype: sceneId,
                        stageScript: scriptRes.script,
                      },
                    });
                  }
                } catch {
                  // ignore hydrate failure
                }
              }}
              onUpdateProps={handleUpdateActiveCupProps}
              onRenderSingleCup={async (cupId) => {
                const targetCup = cups.find((c) => c.id === cupId);
                if (targetCup?.shelved) return;
                setJustRenderedCupIds((prev) =>
                  prev.filter((x) => x !== cupId)
                );
                setEditedArchivedCupIds((prev) =>
                  prev.filter((x) => x !== cupId)
                );
                await studioApi.updateCup(cupId, activeCup.props);
                const res = await enqueueRenderWithPaperOverride(
                  [cupId],
                  toPaperOverridePayload(paperTest)
                );
                setCups(hydrateCupsWithLocalTrack(res.cups));
              }}
              paperTest={paperTest}
              onChangePaperTest={handleChangePaperTest}
              onResetPaperTest={handleResetPaperTest}
              paperEnvNen={paperEnvNen}
              onOpenAirtableModal={() => handleOpenAirtableModal()}
              onOpenCauGoc={handleOpenCauGocInKhoCau}
              onCopyCupQuote={(cup) => void handleCopyCupQuote(cup)}
              onPullFromAirtable={(cup) =>
                handlePullPublishingFromAirtable(cup)
              }
              pullingFromAirtable={pullingFromAirtable}
              onAttachCauToCup={handleAttachCauToCup}
              onLoadAllKhoCauForPicker={handleLoadAllKhoCauForPicker}
              onCupTrackUpdated={applyCupTrackMeta}
              onOpenTikTokIntel={(cupId) => {
                setTikTokInitialCupId(cupId);
                setIsTikTokIntelOpen(true);
              }}
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-tea-muted">
            Hãy bấm “+ Tạo Chén Mới (Paste Nhanh)” ở cột bên trái để bắt đầu.
          </div>
        )}
      </div>

      {/* HỘP THOẠI DUYỆT KHO CẢNH */}
      <VaultExplorerModal
        isOpen={isVaultOpen}
        scenes={vaultScenes}
        archivedScenes={archivedVaultScenes}
        activeSceneId={
          activeCup?.props.motion.sceneId || activeCup?.props.motion.archetype
        }
        onArchiveStageScript={async (sceneId) => {
          const res = await studioApi.archiveStageScript(sceneId);
          setVaultScenes(res.scenes);
          setArchivedVaultScenes(res.archivedScenes);
        }}
        onRestoreStageScript={async (sceneId) => {
          const res = await studioApi.restoreStageScript(sceneId);
          setVaultScenes(res.scenes);
          setArchivedVaultScenes(res.archivedScenes);
        }}
        onSelectScene={async (sceneId) => {
          if (!activeCup) return;
          if (sceneId.startsWith('SCRIPT_')) {
            try {
              const res = await studioApi.getStageScript(sceneId);
              handleUpdateActiveCupProps({
                ...activeCup.props,
                motion: {
                  ...activeCup.props.motion,
                  sceneId,
                  archetype: sceneId,
                  stageScript: res.script,
                },
              });
              return;
            } catch {
              // fallback below
            }
          }
          handleUpdateActiveCupProps({
            ...activeCup.props,
            motion: {
              ...activeCup.props.motion,
              sceneId,
              archetype: sceneId,
              stageScript: undefined,
            },
          });
        }}
        onClose={() => setIsVaultOpen(false)}
      />

      {/* HỘP THOẠI ĐỒNG BỘ DỮ LIỆU AIRTABLE & KHO CÂU / TỦ CHÉN LỊCH ĐĂNG */}
      <AirtableSyncModal
        isOpen={isAirtableOpen}
        cups={cups}
        initialTableId={airtableInitialTableId}
        highlightCauRecordId={highlightCauRecordId}
        buildingCauId={buildingCauId}
        onClose={() => {
          setIsAirtableOpen(false);
          setHighlightCauRecordId(null);
        }}
        onBuildCupFromCau={handleBuildCupFromCauDaChot}
        onSelectCup={(cupId) => setActiveCupId(cupId)}
        onImportRecordAsCup={async ({ title, rawText, pivotWord, themeId }) => {
          const res = await studioApi.createCup({
            title,
            rawText,
            pivotWord,
            themeId,
          });
          const hydrated = hydrateCupsWithLocalTrack(res.cups);
          setCups(hydrated);
          setActiveCupId(res.cup.id);
          if (hasSavedAirtableToken()) {
            void upsertSingleCupOnAirtableTracker(res.cup).then((meta) =>
              applyCupTrackMeta(res.cup.id, meta)
            );
          }
        }}
        onTrackerMapUpdated={applyFullTrackerMap}
      />

      {/* HỘP THOẠI DÁN GÓI CHÉN GỌN (chỉ mở khi cần quyết định/lỗi hoặc chọn thủ công) */}
      <GeminiBundleImportModal
        isOpen={isGeminiImportOpen}
        activeCup={activeCup}
        initialRawText={geminiModalInitialRawText}
        initialError={geminiModalInitialError}
        onClose={() => {
          setIsGeminiImportOpen(false);
          setGeminiModalInitialRawText('');
          setGeminiModalInitialError(null);
        }}
        onImportBundle={executeGeminiImport}
      />

      {/* HỘP THOẠI CÀI SKILL GEMINI RIÊNG (mở từ mục "Cài Skill Gemini" trong Tạo chén ▾) */}
      <GeminiSkillInstallModal
        isOpen={isSkillInstallOpen}
        onClose={() => setIsSkillInstallOpen(false)}
      />

      {/* HỘP THOẠI THU THẬP & PHÂN TÍCH VIDEO TIKTOK (TikTok Intel) */}
      <TikTokIntelModal
        isOpen={isTikTokIntelOpen}
        onClose={() => {
          setIsTikTokIntelOpen(false);
          setTikTokInitialCupId(null);
        }}
        cups={cups}
        initialLinkedCupId={tikTokInitialCupId}
        onApplyTnScoreToCup={async (
          cupId: string,
          tnMetrics: TnMetrics,
          tnScore: number
        ) => {
          const targetCup = cups.find((c) => c.id === cupId);
          if (!targetCup) return;
          const baseMeta = resolveEffectiveCupTrackMeta(targetCup);
          const nextMeta: CupAirtableTrackMeta = {
            ...baseMeta,
            tnMetrics,
            tnScore,
          };
          const trackMap = getStoredCupTrackMap();
          trackMap[cupId] = nextMeta;
          saveStoredCupTrackMap(trackMap);
          applyCupTrackMeta(cupId, nextMeta);

          if (hasSavedAirtableToken()) {
            const synced = await upsertSingleCupOnAirtableTracker(
              { ...targetCup, publishTrack: nextMeta },
              nextMeta
            );
            applyCupTrackMeta(cupId, synced);
          }
        }}
      />
    </div>
  );
};
