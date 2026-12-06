import {
  AudioMode,
  DurationMode,
  FoleyPivotStyle,
  SkillGioDang,
  SkillKieuMoi,
  VideoInputProps,
  StageTuning,
  VisualDNASpec,
} from '../../src/schemas/videoSchema';
import {
  CustomPropDefinition,
  StageScript,
} from '../../src/stage/stageScriptSchema';
import { StageLayoutWarning } from '../../src/automation/geminiBundleBridge';

export type RenderJobStatus =
  | 'draft'
  | 'queued'
  | 'bundling'
  | 'rendering'
  | 'completed'
  | 'failed';

export type PublishSlot = 'Morning' | 'Anytime' | 'Night';

export type CupPublishStatus =
  | 'draft'
  | 'rendered'
  | 'scheduled'
  | 'published';

export interface TnMetrics {
  completionRate?: number;
  watchRatio?: number;
  shareRate?: number;
  saveRate?: number;
  commentRate?: number;
}

export interface CupAirtableTrackMeta {
  airtableRecordId?: string;
  publishStatus: CupPublishStatus;
  slot: PublishSlot;
  gioDang?: SkillGioDang;
  kieuMoi?: SkillKieuMoi;
  mood: string;
  publishedDate?: string;
  seedComment?: string;
  tnMetrics?: TnMetrics;
  tnScore?: number;
  promotedToQ?: boolean;
  promotedQCode?: string;
  syncedAt?: string;
}

export interface CauDaChotMeta {
  recordId: string;
  tenBai: string;
}

export interface CupCoverMeta {
  coverFile?: string;
  coverStyle?: 'nhan' | 'lon' | 'sach';
  coverFrame?: number;
  coverContrastRatio?: number;
  coverFootY?: number;
  coverError?: string;
}

export interface CauDaChotRecord {
  recordId: string;
  tenBai: string;
  cau: string;
  cumLat: string;
  vatDoGoiY: string;
  loat: string;
  mang: string;
  thuTuDang: number | null;
  linkedCupRecordIds: string[];
  tienDoChen: string;
  /** Các trường chi tiết phụ (chỉ đọc, ẩn trong mục "Chi tiết ▾") */
  the?: string;
  vanCuoi?: string;
  dai?: string;
  y?: string;
  banLe?: string;
  ngayChot?: string;
  ghiChu?: string;
  /** TK2: 4 trường phần đăng bài đọc từ bảng Câu đã chốt */
  caption?: string;
  hashtag?: string;
  binhLuanMoi?: string;
  gioDang?: string;
}

export interface CupRecord {
  id: string;
  cupNumber: string;
  status: RenderJobStatus;
  progress: number;
  videoUrl?: string;
  seoVideoUrl?: string;
  seoFileName?: string;
  thumbUrl?: string;
  captionText: string;
  errorMessage?: string;
  goiChenGoc?: unknown;
  scriptGoc?: unknown;
  cauDaChot?: CauDaChotMeta;
  publishTrack?: CupAirtableTrackMeta;
  shelved?: boolean;
  shelvedAt?: string;
  coverMeta?: CupCoverMeta;
  telegramSentAt?: string;
  props: VideoInputProps;
}

export interface VaultSceneMeta {
  sceneId: string;
  name: string;
  category: 'TRAVELER' | 'OBJECT';
  origin: 'built-in' | 'custom' | 'script';
  act1: string;
  act2AtPivot: string;
  act3Afterimage: string;
  redProp: string;
  tags: string[];
  usageCount: number;
  archived?: boolean;
  referencedBy?: string[];
}

export interface StageScriptResponse {
  sceneId: string;
  name: string;
  isScript: boolean;
  script: StageScript;
}

export interface SceneCodeResponse {
  sceneId: string;
  componentName: string;
  isCustom: boolean;
  tsxCode: string;
}

export interface CupBundleImport {
  bundleVersion?: string;
  mode?: 'create_new' | 'overwrite_cup';
  targetCupId?: string;
  cupId?: string;
  title?: string;
  author?: string;
  fontSizeScale?: number;
  textFormat?: 'POEM' | 'PROSE';
  segments: string[];
  pivotWord?: string;
  customCaption?: string;
  caption?: string | string[];
  hashtag?: string[];
  seedComment?: string;
  binh_luan?: string;
  kieuMoi?: SkillKieuMoi;
  kieu_moi?: SkillKieuMoi;
  gioDang?: SkillGioDang;
  gio_dang?: SkillGioDang;
  publishSlot?: PublishSlot | string;
  publishMood?: string;
  publishTopic?: string;
  sourceRecordId?: string;
  pacingMode?: 'CONTEMPLATIVE' | 'WRY_BATHOS';
  themeVariant?: string;
  themeId?: string;
  durationMode?: DurationMode;
  targetDurationSeconds?: number;
  stageTuning?: StageTuning;
  visualDNA?: VisualDNASpec;
  bgm?: {
    audioMode?: AudioMode;
    foleyPivotStyle?: FoleyPivotStyle;
  };
  customProps?: Record<string, CustomPropDefinition>;
  stageScript?: StageScript;
  layoutWarnings?: StageLayoutWarning[];
  sceneId?: string;
  scene?: {
    sceneId: string;
    name?: string;
    description?: string;
    act1?: string;
    act2AtPivot?: string;
    act3Afterimage?: string;
    redProp?: string;
    tsxCode?: string;
  };
}

export interface AirtableBaseSummary {
  id: string;
  name: string;
  permissionLevel: string;
}

export interface AirtableFieldMeta {
  id: string;
  name: string;
  type: string;
}

export interface AirtableRecordItem {
  id: string;
  createdTime: string;
  fields: Record<string, unknown>;
}

export interface AirtableTableCache {
  id: string;
  name: string;
  primaryFieldId?: string;
  fields: AirtableFieldMeta[];
  records: AirtableRecordItem[];
  recordCount: number;
}

export interface AirtableBridgeReceipt {
  batchId: string;
  status: 'applied' | 'error';
  appliedAt: string;
  mode: 'sync_only' | 'patch_and_sync';
  updatedCount: number;
  createdCount: number;
  message: string;
}

export interface AirtableWorkspaceCache {
  syncedAt: string;
  selectedBaseId: string;
  selectedBaseName: string;
  selectedTableId: string;
  bases: AirtableBaseSummary[];
  tables: AirtableTableCache[];
  lastBridgeReceipt?: AirtableBridgeReceipt;
}

export interface MusicTrackMeta {
  fileName: string;
  sizeBytes: number;
  durationSec: number | null;
  url: string;
}

export interface CustomPaperRegionContrast {
  key: 'header' | 'stage' | 'quote';
  label: string;
  inkP1: number;
  inkMedian: number;
  secondaryMedian: number;
  accentMedian: number;
  accentP1: number;
  lowInk: boolean;
  lowSecondary: boolean;
  lowAccent: boolean;
}

export interface CustomPaperContrastReport {
  regions: CustomPaperRegionContrast[];
  warnings: string[];
  hasWarnings: boolean;
}

export interface CustomPaperItem {
  id: string;
  name: string;
  fileName: string;
  originalFileName: string;
  textureValue: `ts:rieng:${string}`;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  sourceFormat: 'png' | 'jpeg' | 'webp';
  uploadedAt: string;
  inkMaskReady: boolean;
  inkMaskWarning?: string;
  contrast: CustomPaperContrastReport;
}

export interface CustomPaperUsage {
  id: string;
  exists: boolean;
  exportedCups: Array<{ cupId: string; title?: string }>;
  envPinned: boolean;
  isB1Source: boolean;
  inRenderQueue: boolean;
  warnings: string[];
}
