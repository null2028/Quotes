import {
  AirtableWorkspaceCache,
  CauDaChotMeta,
  CupBundleImport,
  CupRecord,
  CustomPaperItem,
  CustomPaperUsage,
  MusicTrackMeta,
  SceneCodeResponse,
  StageScriptResponse,
  VaultSceneMeta,
} from './types';
import { VideoInputProps } from '../../src/schemas/videoSchema';
import { StageScript } from '../../src/stage/stageScriptSchema';
import {
  TikTokFetchPreview,
  TikTokIntelRecord,
} from '../../src/automation/tiktokIntel';

async function parseApiResponse<T>(res: Response, url: string): Promise<T> {
  const rawText = await res.text();
  if (!rawText.trim()) {
    throw new Error(`HTTP ${res.status}: Empty response from ${url}`);
  }
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(`HTTP ${res.status}: Non-JSON response from ${url}`);
  }
  if (!res.ok) {
    throw new Error(String(data?.error || `HTTP Error ${res.status}`));
  }
  return data as T;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  return parseApiResponse<T>(res, url);
}

export const studioApi = {
  getVault: () =>
    requestJson<{
      scenes: VaultSceneMeta[];
      archivedScenes?: VaultSceneMeta[];
    }>('/api/vault'),

  getSceneCode: (sceneId: string) =>
    requestJson<SceneCodeResponse>(
      `/api/scenes/${encodeURIComponent(sceneId)}/code`
    ),

  upsertSceneCode: (params: {
    sceneId: string;
    name?: string;
    description?: string;
    act1?: string;
    act2AtPivot?: string;
    act3Afterimage?: string;
    redProp?: string;
    tsxCode: string;
    cupId?: string;
  }) =>
    requestJson<{
      scene: VaultSceneMeta;
      scenes: VaultSceneMeta[];
      cups: CupRecord[];
    }>('/api/scenes/upsert', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  deleteScene: (sceneId: string) =>
    requestJson<{ scenes: VaultSceneMeta[]; cups: CupRecord[] }>(
      `/api/scenes/${encodeURIComponent(sceneId)}`,
      {
        method: 'DELETE',
      }
    ),

  archiveStageScript: (sceneId: string) =>
    requestJson<{
      sceneId: string;
      activeCount: number;
      archivedCount: number;
      scenes: VaultSceneMeta[];
      archivedScenes: VaultSceneMeta[];
      cups: CupRecord[];
    }>(`/api/stage-scripts/${encodeURIComponent(sceneId)}/archive`, {
      method: 'POST',
    }),

  restoreStageScript: (sceneId: string) =>
    requestJson<{
      sceneId: string;
      activeCount: number;
      archivedCount: number;
      scenes: VaultSceneMeta[];
      archivedScenes: VaultSceneMeta[];
      cups: CupRecord[];
    }>(`/api/stage-scripts/${encodeURIComponent(sceneId)}/restore`, {
      method: 'POST',
    }),

  getStageScript: (sceneId: string) =>
    requestJson<StageScriptResponse>(
      `/api/stage-scripts/${encodeURIComponent(sceneId)}`
    ),

  upsertStageScript: (params: {
    sceneId?: string;
    name?: string;
    description?: string;
    script: StageScript | unknown;
    cupId?: string;
  }) =>
    requestJson<{
      scene: VaultSceneMeta;
      script: StageScript;
      scenes: VaultSceneMeta[];
      cups: CupRecord[];
    }>('/api/stage-scripts/upsert', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  importBundle: (bundlePayload: {
    rawText?: string;
    bundle?: CupBundleImport | unknown;
    mode?: 'create_new' | 'overwrite_cup';
    targetCupId?: string;
    autoFixHeadroom?: boolean;
  } | unknown) =>
    requestJson<{
      cup: CupRecord;
      cups: CupRecord[];
      scenes: VaultSceneMeta[];
      seedComment?: string;
      kieuMoi?: VideoInputProps['kieuMoi'];
      gioDang?: VideoInputProps['gioDang'];
      layoutWarnings?: Array<{
        code: string;
        severity: 'warn' | 'info';
        targetId: string;
        message: string;
        suggestedLiftY?: number;
      }>;
      autoFixesApplied?: string[];
      preservedPublishingFields?: string[];
    }>('/api/bundles/import', {
      method: 'POST',
      body: JSON.stringify(bundlePayload),
    }),

  getCups: () => requestJson<{ cups: CupRecord[] }>('/api/cups'),

  createCup: (payload?: {
    title?: string;
    rawText?: string;
    pivotWord?: string;
    themeId?: 'MINIMAL_LIGHT' | 'MINIMAL_DARK' | 'WARM_NOIR';
    sceneId?: string;
    props?: Partial<VideoInputProps>;
    cauDaChot?: CauDaChotMeta;
    preferredCupNumber?: number;
  }) =>
    requestJson<{ cup: CupRecord; cups: CupRecord[] }>('/api/cups', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  updateCup: (
    id: string,
    props: VideoInputProps,
    options?: { resetToDraft?: boolean; cauDaChot?: CauDaChotMeta }
  ) =>
    requestJson<{ cup: CupRecord; cups?: CupRecord[] }>(
      `/api/cups/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          props,
          ...(options?.resetToDraft ? { resetToDraft: true } : {}),
          ...(options?.cauDaChot ? { cauDaChot: options.cauDaChot } : {}),
        }),
      }
    ),

  reopenCupAsDraft: (id: string) =>
    requestJson<{ cup: CupRecord; cups?: CupRecord[] }>(
      `/api/cups/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ resetToDraft: true }),
      }
    ),

  setCupShelved: (id: string, shelved: boolean) =>
    requestJson<{ cup: CupRecord; cups?: CupRecord[] }>(
      `/api/cups/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ shelved }),
      }
    ),

  deleteCup: (id: string) =>
    requestJson<{ cups: CupRecord[] }>(`/api/cups/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  enqueueRender: (cupIds: string[]) =>
    requestJson<{ enqueued: CupRecord[]; cups: CupRecord[] }>(
      '/api/render/enqueue',
      {
        method: 'POST',
        body: JSON.stringify({ cupIds }),
      }
    ),

  getRenderStatus: () =>
    requestJson<{ cups: CupRecord[] }>('/api/render/status'),

  exportCupCover: (
    cupId: string,
    options?: {
      coverStyle?: 'nhan' | 'lon' | 'sach';
      coverFrame?: number;
      titleOverride?: string;
    }
  ) =>
    requestJson<{
      ok: boolean;
      cupId: string;
      coverStyle: 'nhan' | 'lon' | 'sach';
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
      layout: unknown;
    }>(`/api/cups/${encodeURIComponent(cupId)}/cover`, {
      method: 'POST',
      body: JSON.stringify(options ?? {}),
    }),

  pushCupToTelegram: (
    cupId: string,
    options?: {
      captionOverride?: string;
      seedCommentOverride?: string;
    }
  ) =>
    requestJson<{
      ok: boolean;
      cup: CupRecord;
      cups: CupRecord[];
      telegramSentAt: string;
      fileName: string;
      sizeBytes: number;
      coverFileName?: string;
    }>(`/api/cups/${encodeURIComponent(cupId)}/push-telegram`, {
      method: 'POST',
      body: JSON.stringify(options ?? {}),
    }),

  getAirtableCache: () =>
    requestJson<{ cache: AirtableWorkspaceCache | null }>('/api/airtable/cache'),

  saveAirtableCache: (cache: AirtableWorkspaceCache) =>
    requestJson<{ ok: boolean; cache: AirtableWorkspaceCache }>(
      '/api/airtable/cache',
      {
        method: 'POST',
        body: JSON.stringify({ cache }),
      }
    ),

  getTikTokIntel: () =>
    requestJson<{
      records: TikTokIntelRecord[];
      updatedAt: string;
      ytDlpAvailable: boolean;
    }>('/api/tiktok/intel'),

  fetchTikTokUrl: (url: string) =>
    requestJson<{
      preview: TikTokFetchPreview;
      ytDlpAvailable: boolean;
    }>('/api/tiktok/fetch', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  upsertTikTokIntel: (
    record: Partial<TikTokIntelRecord> & { url: string }
  ) =>
    requestJson<{
      record: TikTokIntelRecord;
      records: TikTokIntelRecord[];
    }>('/api/tiktok/intel', {
      method: 'POST',
      body: JSON.stringify({ record }),
    }),

  deleteTikTokIntel: (id: string) =>
    requestJson<{ deleted: boolean; records: TikTokIntelRecord[] }>(
      `/api/tiktok/intel/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),

  getMusicTracks: () =>
    requestJson<{ tracks: MusicTrackMeta[] }>('/api/nhac-nen'),

  uploadMusicTrack: async (file: File) => {
    const url = `/api/nhac-nen?filename=${encodeURIComponent(file.name)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: file,
    });
    return parseApiResponse<{ track: MusicTrackMeta; tracks: MusicTrackMeta[] }>(
      res,
      url
    );
  },

  shutdownStudio: () =>
    requestJson<{ ok: boolean; message: string }>('/api/system/shutdown', {
      method: 'POST',
    }),

  getCustomPapers: () =>
    requestJson<{ items: CustomPaperItem[] }>('/api/nen-rieng'),

  uploadCustomPaper: async (file: File) => {
    const url = `/api/nen-rieng?filename=${encodeURIComponent(file.name)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: file,
    });
    return parseApiResponse<{ item: CustomPaperItem; items: CustomPaperItem[] }>(
      res,
      url
    );
  },

  getCustomPaperUsage: (id: string) =>
    requestJson<{ usage: CustomPaperUsage }>(
      `/api/nen-rieng/${encodeURIComponent(id)}/usage`
    ),

  deleteCustomPaper: (id: string, force: boolean) =>
    requestJson<{
      result: { id: string; removedAs: string; movedFiles: string[] };
      items: CustomPaperItem[];
    }>(
      `/api/nen-rieng/${encodeURIComponent(id)}?xacNhan=${encodeURIComponent(id)}${
        force ? '&force=1' : ''
      }`,
      { method: 'DELETE' }
    ),
};
