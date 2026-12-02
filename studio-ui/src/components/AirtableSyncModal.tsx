import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Hammer,
  KeyRound,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AirtableBaseSummary,
  AirtableBridgeReceipt,
  AirtableFieldMeta,
  AirtableRecordItem,
  AirtableTableCache,
  AirtableWorkspaceCache,
  CauDaChotRecord,
  CupAirtableTrackMeta,
  CupRecord,
} from '../types';
import { studioApi } from '../api';
import { CURRENT_AIRTABLE_BATCH_JOB } from '../airtableBatchJob';
import {
  CAU_DA_CHOT_TABLE_ID,
  PUBLISH_STATUS_OPTIONS,
  QUOTE_LIBRARY_TABLE_ID,
  TRACKER_TABLE_NAME,
  TU_CHEN_TABLE_ID,
  fetchAllCauDaChotFromAirtable,
  getCauBuildState,
  loadCauDaChotFromCache,
  sortCauDaChotRecords,
  syncAllCupsToAirtableTracker,
} from '../airtableCupTracker';

export const TOKEN_STORAGE_KEY = 'tra_nguoi_airtable_pat';
export const APPLIED_BATCH_KEY = 'tra_nguoi_applied_airtable_batch';

export interface BatchJobResult {
  status: 'no_token' | 'already_done' | 'applied' | 'needs_restart' | 'error';
  message?: string;
  targetTableId?: string;
}

let inFlightBatchPromise: Promise<BatchJobResult> | null = null;

interface AirtableSyncModalProps {
  isOpen: boolean;
  cups?: CupRecord[];
  initialTableId?: string;
  highlightCauRecordId?: string | null;
  buildingCauId?: string | null;
  onClose: () => void;
  onBuildCupFromCau?: (item: CauDaChotRecord) => Promise<void>;
  onSelectCup?: (cupId: string) => void;
  onImportRecordAsCup: (params: {
    title: string;
    rawText: string;
    pivotWord?: string;
    themeId?: 'MINIMAL_LIGHT' | 'MINIMAL_DARK' | 'WARM_NOIR';
  }) => Promise<void>;
  onTrackerMapUpdated?: (map: Record<string, CupAirtableTrackMeta>) => void;
}

async function fetchAirtableViaProxy<T>(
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
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      'Chưa nhận diện được cổng proxy Airtable. Bạn hãy bấm "Tắt ngầm" rồi mở lại Trà Nguội.app 1 lần để nạp cấu hình mới nhé.'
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
    throw new Error(`Airtable từ chối (${res.status}): ${msg}`);
  }
  return data as T;
}

export async function syncFullAirtableWorkspace(
  cleanToken: string,
  preferredBaseId?: string,
  preferredTableId?: string,
  bridgeReceipt?: AirtableBridgeReceipt
): Promise<AirtableWorkspaceCache> {
  const basesRes = await fetchAirtableViaProxy<{
    bases: AirtableBaseSummary[];
  }>('/meta/bases', cleanToken);
  const bases = basesRes.bases || [];
  if (bases.length === 0) {
    throw new Error(
      'Token hợp lệ nhưng chưa có Base nào được chọn trong phần Access (+ Add a base) trên Airtable.'
    );
  }

  const targetBase =
    bases.find((b) => b.id === preferredBaseId) || bases[0];

  const schemaRes = await fetchAirtableViaProxy<{
    tables: Array<{
      id: string;
      name: string;
      primaryFieldId?: string;
      fields: AirtableFieldMeta[];
    }>;
  }>(`/meta/bases/${encodeURIComponent(targetBase.id)}/tables`, cleanToken);

  const tableSchemas = schemaRes.tables || [];
  const tablesWithRecords: AirtableTableCache[] = [];

  for (const tbl of tableSchemas) {
    const records: AirtableRecordItem[] = [];
    let offset: string | undefined;
    do {
      const qs = new URLSearchParams({ pageSize: '100' });
      if (offset) qs.set('offset', offset);
      const page = await fetchAirtableViaProxy<{
        records: AirtableRecordItem[];
        offset?: string;
      }>(
        `/${encodeURIComponent(targetBase.id)}/${encodeURIComponent(
          tbl.id
        )}?${qs.toString()}`,
        cleanToken
      );
      if (Array.isArray(page.records)) {
        records.push(...page.records);
      }
      offset = page.offset;
    } while (offset && records.length < 400);

    tablesWithRecords.push({
      ...tbl,
      records,
      recordCount: records.length,
    });
  }

  const trackerTbl = tablesWithRecords.find(
    (t) => t.name.trim().toLowerCase() === TRACKER_TABLE_NAME.toLowerCase()
  );
  const richestTable = [...tablesWithRecords].sort(
    (a, b) => b.recordCount - a.recordCount
  )[0];

  const nextTableId =
    tablesWithRecords.find((t) => t.id === preferredTableId)?.id ||
    trackerTbl?.id ||
    richestTable?.id ||
    tablesWithRecords[0]?.id ||
    '';

  const nextCache: AirtableWorkspaceCache = {
    syncedAt: new Date().toISOString(),
    selectedBaseId: targetBase.id,
    selectedBaseName: targetBase.name,
    selectedTableId: nextTableId,
    bases,
    tables: tablesWithRecords,
    ...(bridgeReceipt ? { lastBridgeReceipt: bridgeReceipt } : {}),
  };

  await studioApi.saveAirtableCache(nextCache);
  return nextCache;
}

async function persistBridgeErrorReceipt(
  batchId: string,
  mode: 'sync_only' | 'patch_and_sync',
  message: string
): Promise<void> {
  try {
    const existing = await studioApi.getAirtableCache();
    if (!existing.cache) return;
    await studioApi.saveAirtableCache({
      ...existing.cache,
      lastBridgeReceipt: {
        batchId,
        status: 'error',
        appliedAt: new Date().toISOString(),
        mode,
        updatedCount: 0,
        createdCount: 0,
        message,
      },
    });
  } catch {
    // ignore local cache write error
  }
}

async function executeAirtableBatchJobInternal(
  force: boolean
): Promise<BatchJobResult> {
  const token = (window.localStorage.getItem(TOKEN_STORAGE_KEY) || '').trim();
  if (!token) {
    return { status: 'no_token' };
  }

  const job = CURRENT_AIRTABLE_BATCH_JOB;
  if (!force && window.localStorage.getItem(APPLIED_BATCH_KEY) === job.batchId) {
    return { status: 'already_done' };
  }

  const isSyncOnly =
    job.mode === 'sync_only' ||
    (job.records.length === 0 &&
      (!job.createRecords || job.createRecords.length === 0) &&
      !job.ensureTable);
  const effectiveMode: 'sync_only' | 'patch_and_sync' = isSyncOnly
    ? 'sync_only'
    : 'patch_and_sync';

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 25000);

  try {
    if (isSyncOnly) {
      const tempMsg = `🍵 Đã làm mới trực tiếp kho Airtable (${job.description})!`;
      const receipt: AirtableBridgeReceipt = {
        batchId: job.batchId,
        status: 'applied',
        appliedAt: new Date().toISOString(),
        mode: 'sync_only',
        updatedCount: 0,
        createdCount: 0,
        message: tempMsg,
      };
      const syncedCache = await syncFullAirtableWorkspace(
        token,
        job.baseId,
        job.tableId,
        receipt
      );
      window.clearTimeout(timer);
      window.localStorage.setItem(APPLIED_BATCH_KEY, job.batchId);
      const totalRows = syncedCache.tables.reduce(
        (sum, t) => sum + t.recordCount,
        0
      );
      return {
        status: 'applied',
        message: `🍵 Đã kéo trực tiếp ${syncedCache.tables.length} bảng (${totalRows} bản ghi) mới nhất từ Airtable về máy!`,
        targetTableId: syncedCache.selectedTableId,
      };
    }

    let targetTableId = job.tableId || '';
    let createdTableFlag = false;

    if (job.ensureTable) {
      const schemaRes = await fetchAirtableViaProxy<{
        tables: Array<{ id: string; name: string }>;
      }>(
        `/meta/bases/${encodeURIComponent(job.baseId)}/tables`,
        token,
        { signal: controller.signal }
      );

      const wantedName = job.ensureTable.name.trim().toLowerCase();
      const existingTbl = (schemaRes.tables || []).find(
        (t) => t.name.trim().toLowerCase() === wantedName
      );

      if (existingTbl) {
        targetTableId = existingTbl.id;
      } else {
        try {
          const createdTbl = await fetchAirtableViaProxy<{
            id: string;
            name: string;
          }>(
            `/meta/bases/${encodeURIComponent(job.baseId)}/tables`,
            token,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                name: job.ensureTable.name,
                description: job.ensureTable.description,
                fields: job.ensureTable.fields,
              }),
              signal: controller.signal,
            }
          );
          targetTableId = createdTbl.id;
          createdTableFlag = true;
        } catch (schemaErr: unknown) {
          const rawMsg =
            schemaErr instanceof Error ? schemaErr.message : String(schemaErr);
          if (/403|permission|not authorized|invalid_permissions/i.test(rawMsg)) {
            window.clearTimeout(timer);
            const permMsg =
              'Đang chờ bật quyền schema.bases:write trên Airtable Token. Sau khi bạn tích chọn schema.bases:write và bấm Save trên trang Airtable, chỉ cần bấm "Đồng bộ mới"!';
            await persistBridgeErrorReceipt(job.batchId, effectiveMode, permMsg);
            return {
              status: 'error',
              message: permMsg,
            };
          }
          throw schemaErr;
        }
      }
    }

    const groupedPatches = new Map<
      string,
      Array<{ id: string; fields: Record<string, unknown> }>
    >();
    for (const r of job.records) {
      const resolvedTbl = r.tableId || targetTableId;
      if (!resolvedTbl) {
        throw new Error('Không xác định được tableId đích cho bản ghi PATCH.');
      }
      const safeFields = { ...r.fields };
      if (resolvedTbl === QUOTE_LIBRARY_TABLE_ID && !job.allowOriginalEdit) {
        delete safeFields['Nội dung nguyên văn'];
      }
      const list = groupedPatches.get(resolvedTbl) || [];
      list.push({ id: r.id, fields: safeFields });
      groupedPatches.set(resolvedTbl, list);
    }

    let updatedCount = 0;
    for (const [tblId, rows] of groupedPatches.entries()) {
      for (let i = 0; i < rows.length; i += 10) {
        const chunk = rows.slice(i, i + 10);
        await fetchAirtableViaProxy(
          `/${encodeURIComponent(job.baseId)}/${encodeURIComponent(tblId)}`,
          token,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              records: chunk,
              typecast: true,
            }),
            signal: controller.signal,
          }
        );
        updatedCount += chunk.length;
        if (i + 10 < rows.length) {
          await new Promise((r) => setTimeout(r, 260));
        }
      }
    }

    let createdCount = 0;
    if (Array.isArray(job.createRecords) && job.createRecords.length > 0) {
      const groupedCreates = new Map<
        string,
        Array<{ code: string; fields: Record<string, unknown> }>
      >();
      for (const item of job.createRecords) {
        const resolvedTbl = item.tableId || targetTableId;
        if (!resolvedTbl) {
          throw new Error('Không xác định được tableId đích khi thêm bản ghi.');
        }
        const list = groupedCreates.get(resolvedTbl) || [];
        list.push(item);
        groupedCreates.set(resolvedTbl, list);
      }

      for (const [tblId, items] of groupedCreates.entries()) {
        const existingCheck = await fetchAirtableViaProxy<{
          records: AirtableRecordItem[];
        }>(
          `/${encodeURIComponent(job.baseId)}/${encodeURIComponent(
            tblId
          )}?pageSize=100`,
          token,
          { signal: controller.signal }
        );
        const existingIds = new Set(
          (existingCheck.records || []).map((r) =>
            String(
              r.fields['Mã Production'] ||
                r.fields.ID ||
                r.fields['Mã Chén'] ||
                ''
            ).trim()
          )
        );
        const toCreate = items.filter((item) => !existingIds.has(item.code));

        for (let i = 0; i < toCreate.length; i += 10) {
          const chunk = toCreate.slice(i, i + 10);
          await fetchAirtableViaProxy(
            `/${encodeURIComponent(job.baseId)}/${encodeURIComponent(tblId)}`,
            token,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                records: chunk.map((r) => ({
                  fields: r.fields,
                })),
                typecast: true,
              }),
              signal: controller.signal,
            }
          );
          createdCount += chunk.length;
          if (i + 10 < toCreate.length) {
            await new Promise((r) => setTimeout(r, 260));
          }
        }
      }
    }

    window.clearTimeout(timer);

    const tableMsg = job.ensureTable
      ? createdTableFlag
        ? `Đã tạo mới bảng "${job.ensureTable.name}" và nạp ${createdCount} bản ghi lên Airtable!`
        : `Đã đồng bộ vào bảng "${job.ensureTable.name}" (thêm mới ${createdCount} bản ghi) trên Airtable!`
      : `🍵 Đã đẩy trực tiếp ${updatedCount} bản cập nhật và ${createdCount} bài mới lên Airtable!`;

    const receipt: AirtableBridgeReceipt = {
      batchId: job.batchId,
      status: 'applied',
      appliedAt: new Date().toISOString(),
      mode: 'patch_and_sync',
      updatedCount,
      createdCount,
      message: tableMsg,
    };

    window.localStorage.setItem(APPLIED_BATCH_KEY, job.batchId);
    await syncFullAirtableWorkspace(
      token,
      job.baseId,
      targetTableId || undefined,
      receipt
    );

    return {
      status: 'applied',
      message: tableMsg,
      targetTableId,
    };
  } catch (err: unknown) {
    window.clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      const timeoutMsg =
        'Kết nối Airtable quá thời gian chờ. Bạn hãy bấm "Thử lại" để đẩy lại gói dữ liệu nhé.';
      await persistBridgeErrorReceipt(job.batchId, effectiveMode, timeoutMsg);
      return {
        status: 'needs_restart',
        message: timeoutMsg,
      };
    }
    const errText = err instanceof Error ? err.message : String(err);
    await persistBridgeErrorReceipt(job.batchId, effectiveMode, errText);
    return {
      status: 'error',
      message: errText,
    };
  }
}

export function runPendingAirtableBatchJob(force = false): Promise<BatchJobResult> {
  if (inFlightBatchPromise) {
    return inFlightBatchPromise;
  }
  inFlightBatchPromise = executeAirtableBatchJobInternal(force).finally(() => {
    inFlightBatchPromise = null;
  });
  return inFlightBatchPromise;
}

function isAirtableErrorObject(val: unknown): boolean {
  return Boolean(
    val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      (val as Record<string, unknown>).state === 'error'
  );
}

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (isAirtableErrorObject(val)) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (isAirtableErrorObject(item)) return '';
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'name' in item) {
          return String((item as { name: unknown }).name);
        }
        return '';
      })
      .filter(Boolean)
      .join(', ');
  }
  if (typeof val === 'object' && 'name' in (val as Record<string, unknown>)) {
    return String((val as { name: unknown }).name);
  }
  return '';
}

function isErrorOnlyTable(tbl: AirtableTableCache): boolean {
  if (tbl.name.trim().toLowerCase() === 'table 1') return true;
  if (!tbl.records || tbl.records.length === 0) return false;
  return tbl.records.every((rec) =>
    Object.values(rec.fields || {}).every(
      (v) => formatCellValue(v).length === 0
    )
  );
}

function splitCaptionAndHashtags(raw: string): {
  captionBody: string;
  hashtagsLine: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { captionBody: '', hashtagsLine: '' };
  const tags = trimmed.match(/#[\p{L}\p{N}_]+/gu) || [];
  const bodyLines = trimmed
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/#[\p{L}\p{N}_]+/gu, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
    )
    .filter((line) => line.length > 0);
  return {
    captionBody: bodyLines.join('\n'),
    hashtagsLine: tags.join(' '),
  };
}

function extractRecordForCup(
  record: AirtableRecordItem,
  fieldsMeta: AirtableFieldMeta[]
): {
  title: string;
  content: string;
  pivotWord?: string;
  themeId?: 'MINIMAL_LIGHT' | 'MINIMAL_DARK' | 'WARM_NOIR';
} {
  const entries = Object.entries(record.fields)
    .map(([k, v]) => ({ key: k, text: formatCellValue(v) }))
    .filter((e) => e.text.length > 0);

  const exactTraNguoiContent =
    formatCellValue(record.fields['Nội dung Trà Nguội']) ||
    formatCellValue(record.fields['Nội dung nguyên văn']) ||
    formatCellValue(record.fields['Lời dẫn trong video']);

  const contentCandidate = exactTraNguoiContent
    ? { key: 'Nội dung', text: exactTraNguoiContent }
    : entries.find((e) =>
        /(nội dung|noi dung|thơ|tho|bài viết|bai viet|quote|content|lyrics|text|lời)/i.test(
          e.key
        )
      ) || [...entries].sort((a, b) => b.text.length - a.text.length)[0];

  const motifTitle = formatCellValue(record.fields['Cặp khóa / Mô-típ']);
  const primaryFieldName = fieldsMeta[0]?.name;
  const primaryCode = primaryFieldName
    ? formatCellValue(record.fields[primaryFieldName])
    : '';

  const fallbackTitleCandidate =
    entries.find(
      (e) =>
        e.key !== contentCandidate?.key &&
        /(mã chén|cặp khóa|mô-típ|tiêu đề|tieu de|tên|ten|chủ đề|chu de|title|name|chén|chen)/i.test(
          e.key
        )
    ) ||
    (primaryCode && primaryFieldName !== contentCandidate?.key
      ? { key: primaryFieldName || 'ID', text: primaryCode }
      : undefined);

  const resolvedTitle = motifTitle
    ? primaryCode
      ? `${primaryCode} · ${motifTitle}`
      : motifTitle
    : fallbackTitleCandidate?.text?.slice(0, 60) || 'Chén từ Airtable';

  const rawPivot = formatCellValue(record.fields['Pivot Word (Đỏ Chu Sa)']);
  const slot = formatCellValue(record.fields['Thời điểm phù hợp']);
  const themeId: 'MINIMAL_LIGHT' | 'MINIMAL_DARK' | 'WARM_NOIR' | undefined =
    slot === 'Night'
      ? 'WARM_NOIR'
      : slot
        ? 'MINIMAL_LIGHT'
        : undefined;

  return {
    title: resolvedTitle.slice(0, 60),
    content: contentCandidate?.text || '',
    pivotWord: rawPivot || undefined,
    themeId,
  };
}

export const AirtableSyncModal: React.FC<AirtableSyncModalProps> = ({
  isOpen,
  cups = [],
  initialTableId,
  highlightCauRecordId,
  buildingCauId = null,
  onClose,
  onBuildCupFromCau,
  onSelectCup,
  onImportRecordAsCup,
  onTrackerMapUpdated,
}) => {
  const [tokenInput, setTokenInput] = useState<string>(
    () => window.localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  );
  const [cache, setCache] = useState<AirtableWorkspaceCache | null>(null);
  const [activeTableId, setActiveTableId] = useState<string>('');
  const [showOtherSources, setShowOtherSources] = useState<boolean>(false);
  const [khoCauFilter, setKhoCauFilter] = useState<'all' | 'unbuilt' | 'built'>(
    'all'
  );
  const [liveKhoCau, setLiveKhoCau] = useState<CauDaChotRecord[] | null>(null);
  const [khoCauFetchedAt, setKhoCauFetchedAt] = useState<string | null>(null);
  const [loadingFreshKhoCau, setLoadingFreshKhoCau] = useState<boolean>(false);
  const [freshKhoCauError, setFreshKhoCauError] = useState<string>('');
  const [expandedDetailIds, setExpandedDetailIds] = useState<
    Record<string, boolean>
  >({});
  const [copiedBlockKey, setCopiedBlockKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSyncingTracker, setIsSyncingTracker] = useState<boolean>(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const highlightCardRef = useRef<HTMLDivElement | null>(null);

  const refreshLiveKhoCau = useCallback(async () => {
    const cleanToken = (
      window.localStorage.getItem(TOKEN_STORAGE_KEY) || ''
    ).trim();
    if (!cleanToken) {
      setLiveKhoCau(null);
      setKhoCauFetchedAt(null);
      setFreshKhoCauError('');
      return;
    }
    setLoadingFreshKhoCau(true);
    setFreshKhoCauError('');
    try {
      const fresh = await fetchAllCauDaChotFromAirtable();
      setLiveKhoCau(fresh);
      setKhoCauFetchedAt(new Date().toISOString());
    } catch (err: unknown) {
      setFreshKhoCauError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingFreshKhoCau(false);
    }
  }, []);

  // Tự tắt thông báo thành công sau 5 giây
  useEffect(() => {
    if (!successMsg) return;
    const t = window.setTimeout(() => setSuccessMsg(''), 5000);
    return () => window.clearTimeout(t);
  }, [successMsg]);

  // Nạp cache + ưu tiên mở tab Kho câu (hoặc initialTableId)
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setTokenInput(window.localStorage.getItem(TOKEN_STORAGE_KEY) || '');
    if (highlightCauRecordId) {
      setKhoCauFilter('all');
    }
    void studioApi
      .getAirtableCache()
      .then((res) => {
        if (res.cache) {
          setCache(res.cache);
          const validTables = res.cache.tables.filter(
            (t) => !isErrorOnlyTable(t)
          );
          const khoCauTbl = validTables.find(
            (t) => t.id === CAU_DA_CHOT_TABLE_ID
          );
          const trackerTbl = validTables.find(
            (t) =>
              t.id === TU_CHEN_TABLE_ID ||
              t.name.trim().toLowerCase() === TRACKER_TABLE_NAME.toLowerCase()
          );
          const requestedTbl = initialTableId
            ? validTables.find((t) => t.id === initialTableId)
            : undefined;
          setActiveTableId(
            requestedTbl?.id ||
              khoCauTbl?.id ||
              trackerTbl?.id ||
              validTables[0]?.id ||
              ''
          );
        }
      })
      .catch(() => {});
  }, [isOpen, initialTableId, highlightCauRecordId]);

  // Khi mở tab Kho câu mà đã có PAT → đọc tươi trực tiếp từ Airtable
  useEffect(() => {
    if (!isOpen) return;
    if (activeTableId === CAU_DA_CHOT_TABLE_ID) {
      void refreshLiveKhoCau();
    }
  }, [isOpen, activeTableId, refreshLiveKhoCau]);

  // Cuộn tới thẻ câu gốc khi mở từ huy hiệu "Câu gốc: <Tên bài> ↗"
  useEffect(() => {
    if (
      isOpen &&
      highlightCauRecordId &&
      activeTableId === CAU_DA_CHOT_TABLE_ID &&
      highlightCardRef.current
    ) {
      highlightCardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [isOpen, highlightCauRecordId, activeTableId, liveKhoCau, cache]);

  const handleSelectTab = (tableId: string) => {
    setActiveTableId(tableId);
    setSuccessMsg('');
    setErrorMsg('');
  };

  const handleCopyText = async (blockKey: string, text: string) => {
    if (!text.trim()) return;
    await navigator.clipboard.writeText(text.trim());
    setCopiedBlockKey(blockKey);
    window.setTimeout(() => {
      setCopiedBlockKey((prev) => (prev === blockKey ? null : prev));
    }, 1600);
  };

  const handleSyncAirtable = async (preferredBaseId?: string) => {
    const cleanToken = tokenInput.trim();
    if (!cleanToken) {
      setErrorMsg('Vui lòng dán mã Personal Access Token (pat...) trước.');
      return;
    }

    setIsSyncing(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, cleanToken);

      let batchAppliedMsg = '';
      let targetTblFromBatch: string | undefined;
      if (
        window.localStorage.getItem(APPLIED_BATCH_KEY) !==
        CURRENT_AIRTABLE_BATCH_JOB.batchId
      ) {
        const batchRes = await runPendingAirtableBatchJob(true);
        if (batchRes.status === 'applied') {
          batchAppliedMsg = batchRes.message || '';
          targetTblFromBatch = batchRes.targetTableId;
        } else if (batchRes.status === 'error' && batchRes.message) {
          setErrorMsg(batchRes.message);
        }
      }

      if (cups.length > 0) {
        const trackerRes = await syncAllCupsToAirtableTracker(cups);
        onTrackerMapUpdated?.(trackerRes.trackMap);
      }

      const nextCache = await syncFullAirtableWorkspace(
        cleanToken,
        preferredBaseId || cache?.selectedBaseId,
        targetTblFromBatch || activeTableId
      );
      setCache(nextCache);
      const nextValid = nextCache.tables.filter((t) => !isErrorOnlyTable(t));
      const keepActive = nextValid.find((t) => t.id === activeTableId);
      setActiveTableId(
        keepActive?.id ||
          nextValid.find((t) => t.id === CAU_DA_CHOT_TABLE_ID)?.id ||
          nextValid[0]?.id ||
          ''
      );
      await refreshLiveKhoCau();

      const totalRows = nextValid.reduce((sum, t) => sum + t.recordCount, 0);
      setSuccessMsg(
        batchAppliedMsg ||
          `Đã đồng bộ ${nextValid.length} bảng (${totalRows} bản ghi) từ "${nextCache.selectedBaseName}"!`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncCupTrackerNow = async () => {
    const cleanToken = tokenInput.trim();
    if (!cleanToken) {
      setErrorMsg('Vui lòng dán mã Personal Access Token (pat...) trước.');
      return;
    }

    setIsSyncingTracker(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, cleanToken);
      const res = await syncAllCupsToAirtableTracker(cups);
      onTrackerMapUpdated?.(res.trackMap);

      const nextCache = await syncFullAirtableWorkspace(
        cleanToken,
        cache?.selectedBaseId,
        res.tableId
      );
      setCache(nextCache);
      setActiveTableId(res.tableId);
      setSuccessMsg(
        `Đã đồng bộ ${cups.length} Chén Studio (thêm mới ${res.createdCount}, cập nhật ${res.updatedCount}) vào bảng "${TRACKER_TABLE_NAME}"!`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSyncingTracker(false);
    }
  };

  const validTables = useMemo(
    () => (cache?.tables || []).filter((t) => !isErrorOnlyTable(t)),
    [cache]
  );

  const khoCauTable = useMemo(
    () => validTables.find((t) => t.id === CAU_DA_CHOT_TABLE_ID) || null,
    [validTables]
  );

  const trackerTable = useMemo(
    () =>
      validTables.find(
        (t) =>
          t.id === TU_CHEN_TABLE_ID ||
          t.name.trim().toLowerCase() === TRACKER_TABLE_NAME.toLowerCase()
      ) || null,
    [validTables]
  );

  const otherTables = useMemo(
    () =>
      validTables.filter(
        (t) => t.id !== khoCauTable?.id && t.id !== trackerTable?.id
      ),
    [validTables, khoCauTable, trackerTable]
  );

  const activeTable = useMemo(() => {
    if (validTables.length === 0) return null;
    return (
      validTables.find((t) => t.id === activeTableId) ||
      khoCauTable ||
      trackerTable ||
      validTables[0] ||
      null
    );
  }, [validTables, activeTableId, khoCauTable, trackerTable]);

  const isKhoCauActive = Boolean(
    activeTable && activeTable.id === CAU_DA_CHOT_TABLE_ID
  );
  const isTrackerTableActive = Boolean(
    activeTable &&
      (activeTable.id === TU_CHEN_TABLE_ID ||
        activeTable.name.trim().toLowerCase() ===
          TRACKER_TABLE_NAME.toLowerCase())
  );
  const activeOtherTable = useMemo(
    () => otherTables.find((t) => t.id === activeTable?.id) || null,
    [otherTables, activeTable]
  );

  // Dữ liệu Kho câu: ưu tiên bản đọc tươi khi có PAT, dự phòng cache khi offline/thiếu PAT
  const allKhoCauRecords = useMemo(() => {
    if (liveKhoCau) return sortCauDaChotRecords(liveKhoCau);
    return loadCauDaChotFromCache(cache);
  }, [liveKhoCau, cache]);

  const khoCauCounts = useMemo(() => {
    let built = 0;
    let unbuilt = 0;
    for (const item of allKhoCauRecords) {
      // TK4: "đã dựng" = có Chén cục bộ tồn tại; liên kết Airtable mồ côi tính vào "Chưa dựng"
      const { isBuilt } = getCauBuildState(item, cups);
      if (isBuilt) built += 1;
      else unbuilt += 1;
    }
    return { all: allKhoCauRecords.length, unbuilt, built };
  }, [allKhoCauRecords, cups]);

  const filteredKhoCauRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allKhoCauRecords.filter((item) => {
      const { isBuilt } = getCauBuildState(item, cups);
      if (khoCauFilter === 'unbuilt' && isBuilt) return false;
      if (khoCauFilter === 'built' && !isBuilt) return false;
      if (!q) return true;
      const haystack = [
        item.tenBai,
        item.cau,
        item.cumLat,
        item.vatDoGoiY,
        item.loat,
        item.mang,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allKhoCauRecords, khoCauFilter, searchQuery, cups]);

  const filteredRecords = useMemo(() => {
    if (!activeTable || isKhoCauActive) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeTable.records;
    return activeTable.records.filter((rec) =>
      Object.values(rec.fields).some((v) =>
        formatCellValue(v).toLowerCase().includes(q)
      )
    );
  }, [activeTable, isKhoCauActive, searchQuery]);

  if (!isOpen) return null;

  const trackerDisplayCount = trackerTable?.recordCount ?? cups.length;
  const formatCupStatusLabel = (cup: CupRecord): string => {
    const st = cup.publishTrack?.publishStatus;
    if (st) {
      const match = PUBLISH_STATUS_OPTIONS.find((o) => o.value === st);
      if (match) return match.airtableChoice;
    }
    return cup.status === 'completed' ? '🎬 Đã xuất MP4' : '📝 Bản nháp';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        data-testid="airtable-modal"
        className="bg-tea-paper border border-tea-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-3.5 border-b border-tea-border flex items-center justify-between bg-white/60">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-tea-accent" />
            <div>
              <h2 className="font-serif text-base font-semibold text-tea-ink">
                Kho Câu &amp; Tủ Chén Lịch Đăng (Airtable)
              </h2>
              <p className="text-[11px] text-tea-muted">
                Chọn câu từ Kho câu để dựng chén có liên kết 2 chiều, quản lý Tủ Chén đăng bài và tra cứu nguồn tham khảo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-tea-muted hover:text-tea-ink hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thanh nhập Token & Đồng bộ */}
        <div className="px-6 py-3 border-b border-tea-border bg-tea-bg/60 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[210px]">
              <KeyRound className="w-3.5 h-3.5 text-tea-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                aria-label="Mã Personal Access Token Airtable"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Dán mã Personal Access Token (pat...) của Airtable vào đây"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-tea-border bg-white text-xs text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
              />
            </div>

            {cache && cache.bases.length > 1 && (
              <select
                value={cache.selectedBaseId}
                onChange={(e) => void handleSyncAirtable(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-tea-border bg-white text-xs text-tea-ink"
              >
                {cache.bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    Base: {b.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={isSyncingTracker || isSyncing || cups.length === 0}
              onClick={() => void handleSyncCupTrackerNow()}
              className="px-3 py-1.5 rounded-xl bg-tea-ink text-tea-paper text-xs font-semibold hover:bg-tea-accent disabled:opacity-50 flex items-center gap-1.5 transition"
              title={`Đồng bộ ${cups.length} Chén trên Studio vào bảng "${TRACKER_TABLE_NAME}" (Airtable hiện có ${trackerDisplayCount} bản ghi)`}
            >
              <ListChecks
                className={`w-3.5 h-3.5 ${isSyncingTracker ? 'animate-pulse' : ''}`}
              />
              {isSyncingTracker
                ? 'Đang đẩy Tủ Chén...'
                : `Đồng bộ Tủ Chén (${trackerDisplayCount})`}
            </button>

            <button
              type="button"
              disabled={isSyncing || isSyncingTracker}
              onClick={() => void handleSyncAirtable()}
              className="px-3 py-1.5 rounded-xl bg-tea-accent text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              {isSyncing
                ? 'Đang tải...'
                : cache
                  ? 'Làm mới toàn bộ'
                  : 'Kết nối & Đồng bộ'}
            </button>

            {tokenInput && (
              <button
                type="button"
                title="Xoá mã Token khỏi trình duyệt"
                onClick={() => {
                  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
                  setTokenInput('');
                  setLiveKhoCau(null);
                  setKhoCauFetchedAt(null);
                }}
                className="p-1.5 rounded-xl border border-tea-border bg-white/70 text-tea-muted hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{successMsg}</span>
              </span>
              <button
                type="button"
                onClick={() => setSuccessMsg('')}
                className="text-[10px] underline opacity-75 hover:opacity-100"
              >
                Đóng
              </button>
            </div>
          )}
        </div>

        {/* Phân vai Tab: Hàng 1 (Kho câu · Tủ Chén) + Hàng 2 thu gọn (Nguồn khác ▾) */}
        {cache && activeTable ? (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-6 py-2.5 border-b border-tea-border bg-white/60 space-y-2">
              {/* Hàng 1: 2 tab chính + ô tìm kiếm */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {khoCauTable && (
                    <button
                      type="button"
                      data-testid="modal-tab-kho-cau"
                      onClick={() => handleSelectTab(khoCauTable.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${
                        isKhoCauActive
                          ? 'bg-tea-ink text-tea-paper border-tea-ink shadow-2xs'
                          : 'bg-white text-tea-ink border-tea-border hover:border-tea-accent'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Kho câu ({khoCauCounts.all})</span>
                    </button>
                  )}

                  {trackerTable && (
                    <button
                      type="button"
                      data-testid="modal-tab-tu-chen"
                      onClick={() => handleSelectTab(trackerTable.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${
                        isTrackerTableActive
                          ? 'bg-tea-ink text-tea-paper border-tea-ink shadow-2xs'
                          : 'bg-white text-tea-ink border-tea-border hover:border-tea-accent'
                      }`}
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>
                        {TRACKER_TABLE_NAME} ({trackerTable.recordCount})
                      </span>
                    </button>
                  )}

                  {otherTables.length > 0 && (
                    <button
                      type="button"
                      data-testid="modal-other-sources-btn"
                      onClick={() => setShowOtherSources((v) => !v)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1 transition ${
                        activeOtherTable
                          ? 'bg-tea-ink text-tea-paper border-tea-ink shadow-2xs'
                          : 'bg-tea-bg/80 text-tea-muted border-tea-border hover:text-tea-ink hover:border-tea-accent'
                      }`}
                    >
                      <span>
                        {activeOtherTable
                          ? `Nguồn khác: ${activeOtherTable.name} (${activeOtherTable.recordCount})`
                          : `Nguồn khác (${otherTables.length})`}
                      </span>
                      {showOtherSources ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-tea-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label={
                      isKhoCauActive
                        ? 'Tìm kiếm trong Kho câu'
                        : 'Tìm kiếm trong bảng Airtable'
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isKhoCauActive
                        ? 'Tìm tên bài, câu thơ, loạt...'
                        : 'Tìm theo mã chén, câu chữ...'
                    }
                    className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-tea-border bg-white text-xs text-tea-ink focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                  />
                </div>
              </div>

              {/* Hàng 2 thu gọn: Nguồn khác (Poetry, Wordplay, Production Library) */}
              {showOtherSources && otherTables.length > 0 && (
                <div
                  data-testid="modal-other-sources-row"
                  className="pt-1.5 border-t border-tea-border/60 flex items-center gap-1.5 flex-wrap"
                >
                  <span className="text-[10.5px] font-medium text-tea-muted mr-1">
                    Nguồn tham khảo:
                  </span>
                  {otherTables.map((tbl) => {
                    const selected = tbl.id === activeTable.id;
                    return (
                      <button
                        key={tbl.id}
                        type="button"
                        data-testid={`modal-other-tab-${tbl.id}`}
                        onClick={() => handleSelectTab(tbl.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                          selected
                            ? 'bg-tea-ink text-tea-paper border-tea-ink'
                            : 'bg-white text-tea-ink border-tea-border hover:border-tea-accent'
                        }`}
                      >
                        {tbl.name} ({tbl.recordCount})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Thanh lọc cho Kho câu: Tất cả · Chưa có chén · Đã có chén + trạng thái đọc tươi */}
              {isKhoCauActive && (
                <div
                  data-testid="modal-kho-cau-filters"
                  className="pt-1.5 border-t border-tea-border/60 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'all', label: `Tất cả (${khoCauCounts.all})` },
                        {
                          id: 'unbuilt',
                          label: `Chưa có chén (${khoCauCounts.unbuilt})`,
                        },
                        {
                          id: 'built',
                          label: `Đã có chén (${khoCauCounts.built})`,
                        },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        data-testid={`kho-cau-filter-${chip.id}`}
                        onClick={() => setKhoCauFilter(chip.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          khoCauFilter === chip.id
                            ? 'bg-tea-ink text-tea-paper'
                            : 'bg-tea-bg text-tea-muted hover:text-tea-ink'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-[10.5px] text-tea-muted">
                    <span>
                      {loadingFreshKhoCau
                        ? 'Đang đọc tươi từ Airtable...'
                        : liveKhoCau && khoCauFetchedAt
                          ? `Đọc tươi lúc ${new Date(khoCauFetchedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
                          : `Dữ liệu cache · ${new Date(cache.syncedAt).toLocaleString('vi-VN')}`}
                    </span>
                    <button
                      type="button"
                      disabled={loadingFreshKhoCau}
                      onClick={() => void refreshLiveKhoCau()}
                      className="px-2 py-0.5 rounded-md border border-tea-border bg-white text-tea-ink hover:border-tea-accent flex items-center gap-1 font-medium disabled:opacity-50"
                      title="Đọc tươi lại bảng Câu đã chốt từ Airtable"
                    >
                      <RefreshCw
                        className={`w-2.5 h-2.5 text-tea-accent ${
                          loadingFreshKhoCau ? 'animate-spin' : ''
                        }`}
                      />
                      Làm mới
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Vùng danh sách thẻ */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {isKhoCauActive ? (
                <>
                  {freshKhoCauError && (
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>
                        Không đọc tươi được từ Airtable ({freshKhoCauError}) — đang hiển thị bản cache.
                      </span>
                    </div>
                  )}

                  {filteredKhoCauRecords.length === 0 ? (
                    <div className="text-center py-10 text-xs text-tea-muted">
                      Không có câu nào khớp bộ lọc hiện tại.
                    </div>
                  ) : (
                    filteredKhoCauRecords.map((item) => {
                      const { matchedCup, isOrphanDeleted } = getCauBuildState(
                        item,
                        cups
                      );
                      const isBuilding = buildingCauId === item.recordId;
                      const isExpanded = Boolean(
                        expandedDetailIds[item.recordId]
                      );
                      const isHighlighted =
                        highlightCauRecordId === item.recordId;

                      const hasExtraDetails = Boolean(
                        item.the ||
                          item.vanCuoi ||
                          item.dai ||
                          item.ngayChot ||
                          item.y ||
                          item.banLe ||
                          item.ghiChu
                      );

                      return (
                        <div
                          key={item.recordId}
                          ref={isHighlighted ? highlightCardRef : undefined}
                          data-testid="modal-kho-cau-card"
                          data-record-id={item.recordId}
                          className={`p-4 rounded-xl border transition space-y-2.5 ${
                            isHighlighted
                              ? 'border-tea-accent bg-tea-accent/5 ring-1 ring-tea-accent/30'
                              : 'border-tea-border bg-white/90 hover:border-tea-accent/50'
                          }`}
                        >
                          {/* Hàng đầu: Tên bài + Huy hiệu Loạt + Trạng thái / Nút Dựng chén */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              <h3 className="font-serif text-sm font-semibold text-tea-ink">
                                {item.tenBai || '(Chưa đặt tên bài)'}
                              </h3>
                              {item.loat && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/25 text-[10.5px] font-medium text-amber-900">
                                  Loạt: {item.loat}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {matchedCup ? (
                                <button
                                  type="button"
                                  data-testid="modal-jump-cup-btn"
                                  onClick={() => {
                                    onSelectCup?.(matchedCup.id);
                                    onClose();
                                  }}
                                  className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-300 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 flex items-center gap-1 transition"
                                  title="Bấm để nhảy tới Chén này trên bàn làm việc"
                                >
                                  <span>
                                    Chén {matchedCup.cupNumber} ·{' '}
                                    {formatCupStatusLabel(matchedCup)}
                                  </span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </button>
                              ) : (
                                <>
                                  {isOrphanDeleted ? (
                                    <span
                                      data-testid="modal-orphan-badge"
                                      className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[10.5px] font-medium text-amber-900"
                                    >
                                      Chén đã xoá
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-tea-bg border border-tea-border text-[10.5px] font-medium text-tea-muted">
                                      Chưa có chén
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    data-testid="modal-build-cup-btn"
                                    disabled={
                                      isBuilding || Boolean(buildingCauId)
                                    }
                                    onClick={() => {
                                      void onBuildCupFromCau?.(item);
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-tea-accent text-white text-xs font-bold hover:bg-tea-accentHover flex items-center gap-1.5 transition disabled:opacity-50"
                                  >
                                    {isBuilding ? (
                                      <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>Đang dựng...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Hammer className="w-3.5 h-3.5" />
                                        <span>
                                          {isOrphanDeleted
                                            ? 'Dựng lại'
                                            : 'Dựng chén'}
                                        </span>
                                      </>
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Thân: trọn bài giữ xuống dòng */}
                          <div className="rounded-lg border border-tea-border/60 bg-tea-bg/35 px-3 py-2.5 font-serif text-[13px] leading-relaxed text-tea-ink whitespace-pre-line select-text">
                            {item.cau || '(Trống nội dung câu)'}
                          </div>

                          {/* Hàng phụ nhỏ: Cụm lật · Vật đỏ gợi ý · Mảng · Thứ tự đăng */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-tea-muted">
                            <span>
                              Cụm lật:{' '}
                              <strong className="text-tea-accent">
                                {item.cumLat || '—'}
                              </strong>
                            </span>
                            <span>·</span>
                            <span>
                              Vật đỏ gợi ý:{' '}
                              <strong className="text-tea-ink font-medium">
                                {item.vatDoGoiY || '—'}
                              </strong>
                            </span>
                            {item.mang && (
                              <>
                                <span>·</span>
                                <span>
                                  Mảng:{' '}
                                  <strong className="text-tea-ink font-medium">
                                    {item.mang}
                                  </strong>
                                </span>
                              </>
                            )}
                            {item.thuTuDang !== null && (
                              <>
                                <span>·</span>
                                <span>
                                  Thứ tự đăng:{' '}
                                  <strong className="font-mono text-tea-ink">
                                    #{item.thuTuDang}
                                  </strong>
                                </span>
                              </>
                            )}
                          </div>

                          {/* Chi tiết phụ thu gọn (Vần / Dải / Ý / Bản lề / Ngày chốt) */}
                          {hasExtraDetails && (
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDetailIds((prev) => ({
                                    ...prev,
                                    [item.recordId]: !prev[item.recordId],
                                  }))
                                }
                                className="text-[10.5px] font-medium text-tea-muted hover:text-tea-ink inline-flex items-center gap-1"
                              >
                                <span>Chi tiết</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>

                              {isExpanded && (
                                <div className="mt-1.5 p-2.5 rounded-lg bg-tea-bg/50 border border-tea-border/60 text-[11px] text-tea-muted space-y-1">
                                  <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                                    {item.the && (
                                      <span>
                                        Thể:{' '}
                                        <strong className="text-tea-ink font-medium">
                                          {item.the}
                                        </strong>
                                      </span>
                                    )}
                                    {item.vanCuoi && (
                                      <span>
                                        Vần cuối:{' '}
                                        <strong className="text-tea-ink font-medium">
                                          {item.vanCuoi}
                                        </strong>
                                      </span>
                                    )}
                                    {item.dai && (
                                      <span>
                                        Dải:{' '}
                                        <strong className="text-tea-ink font-medium">
                                          {item.dai}
                                        </strong>
                                      </span>
                                    )}
                                    {item.ngayChot && (
                                      <span>
                                        Ngày chốt:{' '}
                                        <strong className="text-tea-ink font-medium">
                                          {item.ngayChot}
                                        </strong>
                                      </span>
                                    )}
                                  </div>
                                  {item.y && (
                                    <div>
                                      Ý:{' '}
                                      <span className="text-tea-ink">
                                        {item.y}
                                      </span>
                                    </div>
                                  )}
                                  {item.banLe && (
                                    <div>
                                      Bản lề:{' '}
                                      <span className="text-tea-ink">
                                        {item.banLe}
                                      </span>
                                    </div>
                                  )}
                                  {item.ghiChu && (
                                    <div>
                                      Ghi chú:{' '}
                                      <span className="text-tea-ink">
                                        {item.ghiChu}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </>
              ) : isTrackerTableActive ? (
                filteredRecords.length === 0 ? (
                  <div className="text-center py-10 text-xs text-tea-muted">
                    Không có bản ghi Tủ Chén nào khớp từ khoá tìm kiếm.
                  </div>
                ) : (
                  filteredRecords.map((rec) => {
                    const maChen =
                      formatCellValue(rec.fields['Mã Chén']) || rec.id;
                    const trangThai = formatCellValue(rec.fields['Trạng thái']);
                    const khungGio = formatCellValue(
                      rec.fields['Khung giờ hợp']
                    );
                    const mood = formatCellValue(rec.fields['Mood']);
                    const tnScore = formatCellValue(
                      rec.fields['TN-Score (7 ngày)']
                    );
                    const rawCapHash = formatCellValue(
                      rec.fields['Caption & Hashtag']
                    );
                    const { captionBody, hashtagsLine } =
                      splitCaptionAndHashtags(rawCapHash);
                    const seedCommentText = formatCellValue(
                      rec.fields['Bình luận mồi']
                    );
                    const quoteText = formatCellValue(
                      rec.fields['Lời dẫn trong video']
                    );

                    const copyBlocks: Array<{
                      key: string;
                      label: string;
                      value: string;
                      mono?: boolean;
                    }> = [
                      {
                        key: `${rec.id}:caption`,
                        label: 'Caption',
                        value: captionBody,
                      },
                      {
                        key: `${rec.id}:hashtag`,
                        label: 'Hashtag',
                        value: hashtagsLine,
                        mono: true,
                      },
                      {
                        key: `${rec.id}:seed`,
                        label: 'Bình luận mồi',
                        value: seedCommentText,
                      },
                    ];

                    return (
                      <div
                        key={rec.id}
                        data-testid="modal-tu-chen-card"
                        className="p-4 rounded-xl border border-tea-border bg-white/90 space-y-3"
                      >
                        {/* Hàng tiêu đề: Mã Chén + chip nhỏ chỉ cho Trạng thái / Khung giờ / Mood */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <h3 className="font-serif text-sm font-semibold text-tea-ink">
                            {maChen}
                          </h3>
                          <div className="flex items-center gap-1.5 flex-wrap text-[10.5px]">
                            {trangThai && (
                              <span className="px-2 py-0.5 rounded-full bg-tea-bg border border-tea-border font-medium text-tea-ink">
                                {trangThai}
                              </span>
                            )}
                            {khungGio && (
                              <span className="px-2 py-0.5 rounded-full bg-tea-bg border border-tea-border text-tea-muted">
                                {khungGio}
                              </span>
                            )}
                            {mood && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-900">
                                {mood}
                              </span>
                            )}
                            {tnScore && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-emerald-800">
                                {tnScore}
                              </span>
                            )}
                          </div>
                        </div>

                        {quoteText && (
                          <p className="font-serif text-xs text-tea-muted whitespace-pre-line leading-relaxed border-l-2 border-tea-accent/40 pl-2.5">
                            {quoteText}
                          </p>
                        )}

                        {/* 3 khối rõ ràng: Caption · Hashtag · Bình luận mồi (mỗi khối 1 nút Copy) */}
                        <div className="grid grid-cols-1 gap-2">
                          {copyBlocks.map((blk) => (
                            <div
                              key={blk.key}
                              className="rounded-lg border border-tea-border/70 bg-tea-bg/35 px-3 py-2 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10.5px] font-bold uppercase tracking-wider text-tea-muted">
                                  {blk.label}
                                </span>
                                <button
                                  type="button"
                                  disabled={!blk.value}
                                  onClick={() =>
                                    void handleCopyText(blk.key, blk.value)
                                  }
                                  className="px-2 py-0.5 rounded-md border border-tea-border bg-white text-[10.5px] font-semibold text-tea-ink hover:border-tea-accent flex items-center gap-1 transition disabled:opacity-35"
                                >
                                  {copiedBlockKey === blk.key ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>Đã copy</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <div
                                className={`text-xs leading-relaxed whitespace-pre-line ${
                                  blk.value
                                    ? blk.mono
                                      ? 'font-mono text-tea-accent'
                                      : 'text-tea-ink'
                                    : 'italic text-tea-muted/70'
                                }`}
                              >
                                {blk.value || '(Trống)'}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )
              ) : filteredRecords.length === 0 ? (
                <div className="text-center py-10 text-xs text-tea-muted">
                  Không có bản ghi nào khớp từ khoá tìm kiếm.
                </div>
              ) : filteredRecords.every((rec) =>
                  Object.values(rec.fields || {}).every(
                    (v) => formatCellValue(v).length === 0
                  )
                ) ? (
                <div className="text-center py-10 text-xs text-tea-muted">
                  Bảng này chưa có dữ liệu hợp lệ.
                </div>
              ) : (
                filteredRecords.map((rec, idx) => {
                  const { title, content, pivotWord, themeId } =
                    extractRecordForCup(rec, activeTable.fields);
                  if (!content && !title) return null;
                  const extraPairs = Object.entries(rec.fields)
                    .map(([k, v]) => ({ k, v: formatCellValue(v) }))
                    .filter(
                      (x) =>
                        x.v.length > 0 &&
                        x.v !== content &&
                        x.v !== title &&
                        x.k !== 'Cặp khóa / Mô-típ' &&
                        x.k !== 'TikTok Caption' &&
                        x.k !== 'Caption & Hashtag' &&
                        x.k !== 'Hạt nhân gốc'
                    )
                    .slice(0, 4);

                  return (
                    <div
                      key={rec.id}
                      data-testid="modal-other-source-card"
                      className="p-3.5 rounded-xl border border-tea-border bg-white/85 hover:border-tea-accent/50 transition flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-tea-bg text-tea-muted">
                            #{idx + 1}
                          </span>
                          <span className="font-serif text-xs font-semibold text-tea-ink">
                            {title}
                          </span>
                          {extraPairs.map((p) => (
                            <span
                              key={p.k}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-tea-bg text-tea-muted"
                            >
                              {p.k}: {p.v}
                            </span>
                          ))}
                        </div>
                        {content && (
                          <p className="font-serif text-xs text-tea-ink/90 whitespace-pre-line leading-relaxed">
                            {content}
                          </p>
                        )}
                      </div>

                      {content && (
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <button
                            type="button"
                            disabled={importingId === rec.id}
                            onClick={async () => {
                              setImportingId(rec.id);
                              try {
                                await onImportRecordAsCup({
                                  title,
                                  rawText: content,
                                  pivotWord,
                                  themeId,
                                });
                                onClose();
                              } finally {
                                setImportingId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl border border-tea-border bg-tea-bg hover:border-tea-accent hover:text-tea-accent text-xs font-semibold text-tea-ink flex items-center gap-1 transition"
                            title="Nhập từ nguồn tham khảo cũ (không nối với bảng Câu đã chốt)"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {importingId === rec.id
                              ? 'Đang tạo...'
                              : 'Đẩy vào Chén'}
                          </button>
                          <span className="text-[9.5px] text-tea-muted">
                            chưa nối câu gốc
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-6 py-2.5 border-t border-tea-border bg-white/60 text-[11px] text-tea-muted flex items-center justify-between">
              <span>
                Base đang chọn: <strong>{cache.selectedBaseName}</strong>
              </span>
              <span>
                Đồng bộ toàn bộ lần cuối:{' '}
                {new Date(cache.syncedAt).toLocaleString('vi-VN')}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs text-tea-muted max-w-md mx-auto leading-relaxed">
              Dán mã <strong>pat...</strong> của bạn lên ô phía trên và bấm{' '}
              <strong>Kết nối &amp; Đồng bộ</strong> để tải bảng{' '}
              <strong>Câu đã chốt</strong> và đồng bộ hai chiều{' '}
              <strong>"{TRACKER_TABLE_NAME}"</strong>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
