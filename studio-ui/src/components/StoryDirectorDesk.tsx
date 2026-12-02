import React, { useState, useRef, useEffect } from 'react';
import {
  Code2,
  Volume2,
  Square,
  Plus,
  Trash2,
  RotateCcw,
  Loader2,
  Check,
  AlertCircle,
  Sliders,
  ChevronDown,
  ChevronUp,
  Italic,
  Bold,
  Target,
  Film,
  AlertTriangle,
  User,
  Package,
  Dices,
  Lock,
  Layers,
  ArrowUpRight,
  Copy,
  Archive,
  Music,
  Upload,
  RefreshCw,
} from 'lucide-react';
import {
  CupRecord,
  MusicTrackMeta,
  SceneCodeResponse,
  StageScriptResponse,
  VaultSceneMeta,
} from '../types';
import { studioApi } from '../api';
import {
  AudioMode,
  DurationMode,
  FoleyPivotStyle,
  LayoutVariant,
  LightingGobo,
  PivotMechanic,
  ShotMode,
  StageTuning,
  VideoInputProps,
  VisualDNAMode,
} from '../../../src/schemas/videoSchema';
import {
  ActorSpec,
  PropSpec,
  StageScript,
  StageScriptSchema,
  formatStageScriptZodError,
} from '../../../src/stage/stageScriptSchema';
import { resolveXCoord } from '../../../src/stage/terrainSystem';
import {
  applyAutoHeadroomFix,
  auditStageVisualLayout,
  sanitizeStageScriptObject,
} from '../../../src/automation/geminiBundleBridge';
import { THEME_PALETTES, LAYOUT_TOKENS } from '../../../src/theme/palettes';
import {
  auditVietnameseSyllables,
  computeTimelineSync,
  countQuoteBeats,
  stripInlineMarkdown,
} from '../../../src/engine/timelineSync';
import {
  canUseAsymmetricThird,
  isLegacyPublishedCupId,
  resolveVisualDNA,
  suggestDistinctVisualDNA,
} from '../../../src/engine/visualDnaResolver';
import { resolveStageScript } from '../../../src/stage/stageScriptRegistry';
import { synthesizeCupAudioByMode } from '../../../src/engine/foleyEngine';

const LAST_BGM_CHOICE_STORAGE_KEY = 'tn.bgm.lastChoice';
const AUTO_REUSE_BGM_STORAGE_KEY = 'tn.bgm.autoReuse';
const OPT_OUT_BGM_CUPS_STORAGE_KEY = 'tn.bgm.optOutCups';

interface LastBgmChoice {
  trackFile: string;
  trackMode: 'MIX' | 'ONLY';
  trackStartSec: number;
  trackGainDb: number;
}

function readAutoReuseBgm(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(AUTO_REUSE_BGM_STORAGE_KEY);
    // TQ34: Mặc định BẬT khi khoá chưa tồn tại; chỉ tắt khi người dùng bỏ tick ('0')
    return raw !== '0';
  } catch {
    return true;
  }
}

function writeAutoReuseBgm(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(AUTO_REUSE_BGM_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function readOptOutBgmCups(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(OPT_OUT_BGM_CUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim())
      )
    );
  } catch {
    return [];
  }
}

function writeOptOutBgmCups(ids: string[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      OPT_OUT_BGM_CUPS_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function normalizeBgmChoice(raw: Partial<LastBgmChoice>): LastBgmChoice | null {
  const trackFile = typeof raw.trackFile === 'string' ? raw.trackFile.trim() : '';
  if (!trackFile) return null;
  const trackMode: 'MIX' | 'ONLY' = raw.trackMode === 'ONLY' ? 'ONLY' : 'MIX';
  const startRaw = Number(raw.trackStartSec);
  const trackStartSec = Number.isFinite(startRaw) && startRaw >= 0 ? startRaw : 0;
  const gainRaw = Number(raw.trackGainDb);
  const trackGainDb =
    Number.isFinite(gainRaw) ? Math.max(-36, Math.min(0, gainRaw)) : -18;
  return { trackFile, trackMode, trackStartSec, trackGainDb };
}

function readLastBgmChoice(): LastBgmChoice | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LAST_BGM_CHOICE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastBgmChoice> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeBgmChoice(parsed);
  } catch {
    return null;
  }
}

function writeLastBgmChoice(choice: LastBgmChoice): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LAST_BGM_CHOICE_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage (tiện ích cá nhân, không chặn UI)
  }
}

interface Props {
  cup: CupRecord;
  vaultScenes: VaultSceneMeta[];
  archivedScenes?: VaultSceneMeta[];
  onUpdateProps: (nextProps: VideoInputProps) => void;
  onFetchStageScript: (sceneId: string) => Promise<StageScriptResponse>;
  onUpsertStageScript: (params: {
    sceneId?: string;
    name?: string;
    description?: string;
    script: StageScript | unknown;
    cupId?: string;
  }) => Promise<{ scene: VaultSceneMeta; script: StageScript }>;
  onFetchSceneCode: (sceneId: string) => Promise<SceneCodeResponse>;
  onUpsertSceneCode: (params: {
    sceneId: string;
    name?: string;
    description?: string;
    tsxCode: string;
    cupId?: string;
  }) => Promise<VaultSceneMeta>;
  onDeleteCustomScene: (sceneId: string) => Promise<void>;
  onArchiveStageScript?: (sceneId: string) => Promise<void>;
  onRestoreStageScript?: (sceneId: string) => Promise<void>;
  onOpenCauGoc?: (recordId: string) => void;
  onCopyCupQuote?: (cup: CupRecord) => void;
}

const THEME_META: Record<
  string,
  { label: string; hint: string; isSignature?: boolean }
> = {
  MINIMAL_LIGHT: {
    label: 'Giấy Trà Ấm',
    hint: 'Mặc định · 85% kênh',
    isSignature: true,
  },
  MINIMAL_DARK: {
    label: 'Khói Trà Chiều',
    hint: 'Trầm lắng · Đêm muộn',
  },
  WARM_NOIR: {
    label: 'Ô Long Cổ',
    hint: 'Tối ấm · Hoài niệm',
  },
};

function deriveSceneIdFromTsxCode(code: string): string {
  const m = code.match(/export\s+const\s+([A-Za-z0-9_]+)\s*(?::|\s*=)/);
  if (!m) return `CUSTOM_SCENE_${Date.now().toString().slice(-4)}`;
  const comp = m[1].replace(/Scene$/, '');
  const snake = comp
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toUpperCase()
    .replace(/^CUSTOM_+/, '');
  return `CUSTOM_${snake || 'SCENE'}`;
}

export const StoryDirectorDesk: React.FC<Props> = ({
  cup,
  vaultScenes,
  archivedScenes = [],
  onUpdateProps,
  onFetchStageScript,
  onUpsertStageScript,
  onFetchSceneCode,
  onUpsertSceneCode,
  onDeleteCustomScene,
  onArchiveStageScript,
  onRestoreStageScript,
  onOpenCauGoc,
  onCopyCupQuote,
}) => {
  const { props } = cup;
  const activeSceneId = props.motion.sceneId || props.motion.archetype;
  const activeSceneMeta = vaultScenes.find((s) => s.sceneId === activeSceneId);
  const archivedSceneMeta = archivedScenes.find(
    (s) => s.sceneId === activeSceneId
  );
  const isArchivedSceneMissingFromMain =
    Boolean(archivedSceneMeta) && !activeSceneMeta;
  const [restoringArchivedScene, setRestoringArchivedScene] = useState(false);
  const isCustomOrScriptScene =
    activeSceneMeta?.origin === 'custom' ||
    activeSceneMeta?.origin === 'script' ||
    activeSceneId.startsWith('CUSTOM_') ||
    activeSceneId.startsWith('SCRIPT_');
  const isGoiChenCup = Boolean(
    (cup as { goiChenGoc?: unknown }).goiChenGoc ||
      props.motion?.stageScript?.tags?.includes('semantic_v1') ||
      activeSceneId.startsWith('SCRIPT_GOICHEN_') ||
      activeSceneId.startsWith('GOICHEN_')
  );

  const tuning: StageTuning = props.stageTuning ?? {
    offsetX: 0,
    offsetY: 0,
    scale: 1.0,
    strokeScale: 1.0,
  };

  const sync = computeTimelineSync(props, LAYOUT_TOKENS.fps);
  const totalDurSec = sync.durationInFrames / LAYOUT_TOKENS.fps;
  const pivotTimeNum = sync.pivotFrame / LAYOUT_TOKENS.fps;
  const pivotTimeSec = pivotTimeNum.toFixed(1);
  const syllableAudit = auditVietnameseSyllables(props.segments);
  const pivotRatio = pivotTimeNum / Math.max(1, totalDurSec);
  const dwellAfterPivotSec = totalDurSec - pivotTimeNum;
  const isPivotOptimal =
    pivotRatio >= 0.3 && pivotRatio <= 0.72 && dwellAfterPivotSec >= 3.0;

  const quoteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const unifiedQuoteText = props.segments.join('\n');
  const fontSizeScale = props.fontSizeScale ?? 1.0;
  const baseFontPx = LAYOUT_TOKENS.typography.baseFontSize;
  const committedFontPx = Math.max(
    38,
    Math.min(48, Math.round(baseFontPx * fontSizeScale))
  );
  const [dragFontPx, setDragFontPx] = useState<number | null>(null);
  const activeFontPx = dragFontPx ?? committedFontPx;
  const quoteBeatCount = countQuoteBeats(props.segments);

  useEffect(() => {
    setDragFontPx(null);
  }, [cup.id]);

  // TQ24 + TQ33 + TQ34: Danh sách nhạc nền tuỳ chọn trong nhac-nen/ (nhớ lựa chọn cuối + mặc định BẬT tự dùng lại cho Chén mới chưa render)
  const [musicTracks, setMusicTracks] = useState<MusicTrackMeta[]>([]);
  const [loadingMusicTracks, setLoadingMusicTracks] = useState(false);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);
  const [lastBgmChoice, setLastBgmChoice] = useState<LastBgmChoice | null>(() =>
    readLastBgmChoice()
  );
  const [autoReuseBgm, setAutoReuseBgm] = useState<boolean>(() =>
    readAutoReuseBgm()
  );
  const [bgmOptOutCups, setBgmOptOutCups] = useState<string[]>(() =>
    readOptOutBgmCups()
  );
  const [autoAppliedCupIds, setAutoAppliedCupIds] = useState<Record<string, boolean>>(
    {}
  );
  const musicUploadInputRef = useRef<HTMLInputElement | null>(null);

  const rememberBgmChoice = (choice: LastBgmChoice) => {
    const clean = normalizeBgmChoice(choice);
    if (!clean) return;
    writeLastBgmChoice(clean);
    setLastBgmChoice(clean);
  };

  const applyBgmChoiceToCup = (
    choice: LastBgmChoice,
    remember = true,
    fromAutoReuse = false
  ) => {
    onUpdateProps({
      ...props,
      bgm: {
        audioMode: props.bgm?.audioMode ?? 'PIVOT_ACCENT',
        foleyPivotStyle: props.bgm?.foleyPivotStyle ?? 'AUTO',
        trackFile: choice.trackFile,
        trackStartSec: choice.trackStartSec,
        trackGainDb: choice.trackGainDb,
        trackMode: choice.trackMode,
      },
    });
    if (remember) {
      rememberBgmChoice(choice);
    }
    if (fromAutoReuse) {
      setAutoAppliedCupIds((prev) =>
        prev[cup.id] ? prev : { ...prev, [cup.id]: true }
      );
    } else {
      setBgmOptOutCups((prev) => {
        if (!prev.includes(cup.id)) return prev;
        const next = prev.filter((id) => id !== cup.id);
        writeOptOutBgmCups(next);
        return next;
      });
      setAutoAppliedCupIds((prev) => {
        if (!prev[cup.id]) return prev;
        const next = { ...prev };
        delete next[cup.id];
        return next;
      });
    }
  };

  const resolveDefaultsForSelectedTrack = (chosenFile: string): LastBgmChoice => {
    const hasExistingTrack = Boolean(props.bgm?.trackFile);
    return {
      trackFile: chosenFile,
      trackStartSec: hasExistingTrack
        ? (props.bgm?.trackStartSec ?? lastBgmChoice?.trackStartSec ?? 0)
        : (lastBgmChoice?.trackStartSec ?? props.bgm?.trackStartSec ?? 0),
      trackGainDb: hasExistingTrack
        ? (props.bgm?.trackGainDb ?? lastBgmChoice?.trackGainDb ?? -18)
        : (lastBgmChoice?.trackGainDb ?? props.bgm?.trackGainDb ?? -18),
      trackMode: hasExistingTrack
        ? (props.bgm?.trackMode ?? lastBgmChoice?.trackMode ?? 'MIX')
        : (lastBgmChoice?.trackMode ?? props.bgm?.trackMode ?? 'MIX'),
    };
  };

  const clearCupBgmTrackOnly = () => {
    const {
      trackFile: _omitF,
      trackStartSec: _omitS,
      trackGainDb: _omitG,
      trackMode: _omitM,
      ...restBgm
    } = props.bgm ?? {
      audioMode: 'PIVOT_ACCENT',
      foleyPivotStyle: 'AUTO',
    };
    onUpdateProps({ ...props, bgm: restBgm });
    setBgmOptOutCups((prev) => {
      const next = prev.includes(cup.id) ? prev : [...prev, cup.id];
      writeOptOutBgmCups(next);
      return next;
    });
    setAutoAppliedCupIds((prev) => {
      if (!prev[cup.id]) return prev;
      const next = { ...prev };
      delete next[cup.id];
      return next;
    });
  };

  useEffect(() => {
    if (!autoReuseBgm || !lastBgmChoice) return;
    if (props.bgm?.trackFile) return;
    if (cup.status === 'completed') return;
    if (bgmOptOutCups.includes(cup.id)) return;
    if (!musicTracks.some((t) => t.fileName === lastBgmChoice.trackFile)) return;
    applyBgmChoiceToCup(lastBgmChoice, false, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cup.id,
    cup.status,
    autoReuseBgm,
    lastBgmChoice,
    props.bgm?.trackFile,
    bgmOptOutCups,
    musicTracks,
  ]);

  const refreshMusicTracks = async () => {
    setLoadingMusicTracks(true);
    try {
      const res = await studioApi.getMusicTracks();
      setMusicTracks(res.tracks);
      setMusicError(null);
    } catch (err) {
      setMusicError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMusicTracks(false);
    }
  };

  useEffect(() => {
    void refreshMusicTracks();
  }, []);

  const [isScriptOpen, setIsScriptOpen] = useState(false);
  const [isCreatingBlankScript, setIsCreatingBlankScript] = useState(false);
  const [loadingScript, setLoadingScript] = useState(false);
  const [savingScript, setSavingScript] = useState(false);
  const [scriptSceneId, setScriptSceneId] = useState(
    activeSceneId.startsWith('SCRIPT_') ? activeSceneId : ''
  );
  const [scriptSceneName, setScriptSceneName] = useState(
    activeSceneMeta?.name || ''
  );
  const [scriptJsonText, setScriptJsonText] = useState('');
  const [scriptNotice, setScriptNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [selectedElementKey, setSelectedElementKey] = useState<string>('');
  const scriptAutoSaveTimerRef = useRef<number | null>(null);
  const [dnaSalt, setDnaSalt] = useState(1);

  const resolvedScriptForDna = resolveStageScript(
    activeSceneId,
    props.motion.stageScript
  );
  const resolvedDna = resolveVisualDNA(props, resolvedScriptForDna);
  const asymmetricGuard = canUseAsymmetricThird(
    resolvedScriptForDna,
    resolvedDna.shotMode,
    syllableAudit.count
  );
  const activeDnaMode: VisualDNAMode =
    props.visualDNA?.mode ??
    (isLegacyPublishedCupId(props.id) ? 'LEGACY_LOCK' : 'AUTO');

  const applyCustomDnaPatch = (
    patch: Partial<NonNullable<VideoInputProps['visualDNA']>>
  ) => {
    onUpdateProps({
      ...props,
      visualDNA: {
        mode: 'CUSTOM',
        layout: resolvedDna.layout,
        lightingGobo: resolvedDna.lightingGobo,
        shotMode: resolvedDna.shotMode,
        pivotMechanic: resolvedDna.pivotMechanic,
        horizonOffsetPx: resolvedDna.horizonOffsetPx,
        forceSolidStyle: resolvedDna.forceSolidStyle,
        ...patch,
      },
    });
  };

  const activeStageScript = activeSceneId.startsWith('SCRIPT_')
    ? props.motion.stageScript
    : undefined;

  const layoutWarnings = activeStageScript
    ? auditStageVisualLayout(
        activeStageScript,
        activeStageScript.customPropsResolved
      )
    : [];
  const hasHeadroomWarning = layoutWarnings.some(
    (w) => w.code === 'HEADROOM_OVERLAP'
  );

  useEffect(() => {
    if (!activeStageScript) return;
    const actors = activeStageScript.actors ?? [];
    const stageProps = activeStageScript.props ?? [];
    const allKeys = [
      ...actors.map((a) => `actor:${a.id}`),
      ...stageProps.map((p) => `prop:${p.id}`),
    ];
    if (allKeys.length > 0 && !allKeys.includes(selectedElementKey)) {
      setSelectedElementKey(allKeys[0]);
    }
  }, [activeStageScript, selectedElementKey]);

  useEffect(() => {
    return () => {
      if (scriptAutoSaveTimerRef.current) {
        window.clearTimeout(scriptAutoSaveTimerRef.current);
      }
    };
  }, []);

  const applyLiveStageScriptMutation = (
    mutator: (prev: StageScript) => StageScript
  ) => {
    if (!activeStageScript) return;
    const nextScript = mutator(activeStageScript);
    const { customPropsResolved: _omit, ...cleanNext } = nextScript;
    setScriptJsonText(JSON.stringify(cleanNext, null, 2));

    onUpdateProps({
      ...props,
      motion: {
        ...props.motion,
        sceneId: activeSceneId,
        archetype: activeSceneId,
        stageScript: nextScript,
      },
    });

    if (scriptAutoSaveTimerRef.current) {
      window.clearTimeout(scriptAutoSaveTimerRef.current);
    }
    scriptAutoSaveTimerRef.current = window.setTimeout(() => {
      scriptAutoSaveTimerRef.current = null;
      void onUpsertStageScript({
        sceneId: nextScript.sceneId || activeSceneId,
        name:
          nextScript.name ||
          scriptSceneName.trim() ||
          activeSceneMeta?.name ||
          activeSceneId,
        script: cleanNext,
        cupId: cup.id,
      }).catch(() => undefined);
    }, 700);
  };

  const handleAutoFixHeadroom = () => {
    if (!activeStageScript || !hasHeadroomWarning) return;
    applyLiveStageScriptMutation((prev) =>
      applyAutoHeadroomFix(prev, layoutWarnings)
    );
  };

  const selectedActor: ActorSpec | undefined =
    activeStageScript && selectedElementKey.startsWith('actor:')
      ? (activeStageScript.actors ?? []).find(
          (a) => `actor:${a.id}` === selectedElementKey
        )
      : undefined;

  const selectedProp: PropSpec | undefined =
    activeStageScript && selectedElementKey.startsWith('prop:')
      ? (activeStageScript.props ?? []).find(
          (p) => `prop:${p.id}` === selectedElementKey
        )
      : undefined;

  useEffect(() => {
    if (isCreatingBlankScript) return;
    if (props.motion.stageScript && activeSceneId.startsWith('SCRIPT_')) {
      setScriptSceneId(props.motion.stageScript.sceneId || activeSceneId);
      setScriptSceneName(
        props.motion.stageScript.name || activeSceneMeta?.name || activeSceneId
      );
      if (!isScriptOpen || !scriptJsonText) {
        const { customPropsResolved: _omit, ...cleanScript } =
          props.motion.stageScript;
        setScriptJsonText(JSON.stringify(cleanScript, null, 2));
      }
      setScriptNotice(null);
      return;
    }

    const targetToFetch = activeSceneId.startsWith('SCRIPT_')
      ? activeSceneId
      : 'SCRIPT_THIEP_HONG_NGUOI_XUA';
    let cancelled = false;
    setLoadingScript(true);
    void onFetchStageScript(targetToFetch)
      .then((res) => {
        if (cancelled) return;
        setScriptSceneId(
          activeSceneId.startsWith('SCRIPT_') ? res.sceneId : ''
        );
        setScriptSceneName(
          activeSceneId.startsWith('SCRIPT_')
            ? res.name
            : props.title
              ? `Kịch Bản — ${props.title}`
              : ''
        );
        const { customPropsResolved: _omit, ...cleanScript } = res.script;
        setScriptJsonText(JSON.stringify(cleanScript, null, 2));
        if (activeSceneId.startsWith('SCRIPT_') && !props.motion.stageScript) {
          onUpdateProps({
            ...props,
            motion: {
              ...props.motion,
              stageScript: res.script,
            },
          });
        }
      })
      .catch(() => {
        // ignore fallback load error
      })
      .finally(() => {
        if (!cancelled) setLoadingScript(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSceneId, cup.id, isCreatingBlankScript, props.motion.stageScript, isScriptOpen]);

  const handleStartBlankStageScript = () => {
    setIsCreatingBlankScript(true);
    setIsScriptOpen(true);
    setIsCodeOpen(false);
    const suggestedName = props.title
      ? `Kịch Bản — ${props.title}`
      : 'Kịch Bản Sân Khấu Mới';
    setScriptSceneId('');
    setScriptSceneName(suggestedName);
    const starter: StageScript = {
      name: suggestedName,
      description: 'Kịch bản JSON khai báo V7.0',
      terrain: { type: 'flat', y: 352 },
      atmosphere: [
        {
          type: 'wind',
          direction: 'left',
          count: 4,
          leaveAt: 'pivot',
          fadeDuration: 1.5,
        },
        {
          type: 'crescent',
          x: 'far_right',
          y: 208,
          radius: 16,
          colorRole: 'accent',
          enterAt: 'pivot',
          fadeDuration: 1.8,
        },
      ],
      actors: [
        {
          id: 'hero',
          x: 'left',
          facing: 'right',
          pose: 'walk',
          colorRole: 'ink',
          scale: 1.2,
          yOffset: 0,
          leanDeg: 0,
          sitProgress: 0,
          opacity: 1,
          showTeaCup: 0,
          dissolveToCloud: 0,
          layer: 'mid',
          fadeDuration: 1.2,
        },
      ],
      props: [
        {
          id: 'bench1',
          type: 'bench',
          x: 'center_right',
          y: 0,
          follow: null,
          layer: 'mid',
          scale: 1,
          rotate: 0,
          opacity: 1,
          colorRole: 'ink',
          drawProgress: 1,
          morphProgress: 0,
          splitProgress: 0,
          floatAwayProgress: 0,
          fadeDuration: 1.2,
        },
      ],
      timeline: [
        {
          at: 'start',
          duration: 2.6,
          target: 'hero',
          toX: 'center_right',
        },
        {
          at: 'pivot',
          duration: 2.2,
          target: 'hero',
          sitProgress: 1,
          leanDeg: -8,
          showTeaCup: 1,
        },
      ],
    };
    setScriptJsonText(
      JSON.stringify(
        {
          name: starter.name,
          terrain: starter.terrain,
          atmosphere: starter.atmosphere,
          actors: [
            {
              id: 'hero',
              x: 'left',
              scale: 1.2,
              facing: 'right',
              pose: 'walk',
            },
          ],
          props: [
            {
              id: 'bench1',
              type: 'bench',
              x: 'center_right',
              y: 0,
            },
          ],
          timeline: starter.timeline,
        },
        null,
        2
      )
    );
    setScriptNotice(null);
  };

  const handleSaveAndApplyStageScript = async () => {
    setSavingScript(true);
    setScriptNotice(null);
    try {
      let rawParsed: unknown;
      try {
        rawParsed = JSON.parse(scriptJsonText);
      } catch (e: unknown) {
        throw new Error(
          `Lỗi cú pháp JSON: ${e instanceof Error ? e.message : String(e)}`
        );
      }

      const sanitizedScript =
        rawParsed && typeof rawParsed === 'object' && !Array.isArray(rawParsed)
          ? sanitizeStageScriptObject(rawParsed as Record<string, unknown>)
          : (() => {
              const zodCheck = StageScriptSchema.safeParse(rawParsed);
              if (!zodCheck.success) {
                throw new Error(
                  `Lỗi cấu trúc StageScript (Zod):\n${formatStageScriptZodError(
                    zodCheck.error
                  )}`
                );
              }
              return zodCheck.data;
            })();

      const res = await onUpsertStageScript({
        sceneId: scriptSceneId.trim() || sanitizedScript.sceneId,
        name:
          scriptSceneName.trim() ||
          sanitizedScript.name ||
          (props.title ? `Kịch Bản — ${props.title}` : undefined),
        script: sanitizedScript,
        cupId: cup.id,
      });

      onUpdateProps({
        ...props,
        motion: {
          ...props.motion,
          sceneId: res.scene.sceneId,
          archetype: res.scene.sceneId,
          stageScript: res.script,
        },
      });

      setIsCreatingBlankScript(false);
      setScriptSceneId(res.scene.sceneId);
      setScriptSceneName(res.scene.name);
      const { customPropsResolved: _omit, ...cleanSaved } = res.script;
      setScriptJsonText(JSON.stringify(cleanSaved, null, 2));
      setScriptNotice({
        type: 'ok',
        text: `Đã lưu & áp dụng tức thì kịch bản ${res.scene.sceneId} lên <Player> (0.01s)!`,
      });
    } catch (err: unknown) {
      setScriptNotice({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingScript(false);
    }
  };

  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [isCreatingBlankScene, setIsCreatingBlankScene] = useState(false);
  const [loadingCode, setLoadingCode] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [deletingScene, setDeletingScene] = useState(false);
  const [editorSceneId, setEditorSceneId] = useState(activeSceneId);
  const [editorSceneName, setEditorSceneName] = useState(
    activeSceneMeta?.name || ''
  );
  const [editorSceneDesc, setEditorSceneDesc] = useState(
    activeSceneMeta?.act1 || ''
  );
  const [editorTsxCode, setEditorTsxCode] = useState('');
  const [codeNotice, setCodeNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isCodeOpen || isCreatingBlankScene) return;
    let cancelled = false;
    setLoadingCode(true);
    setCodeNotice(null);
    void onFetchSceneCode(activeSceneId)
      .then((res) => {
        if (cancelled) return;
        setEditorSceneId(res.sceneId);
        setEditorSceneName(
          activeSceneMeta?.name ||
            (res.isCustom ? res.sceneId : `${props.title || 'Cảnh Mới'} (Custom)`)
        );
        setEditorSceneDesc(activeSceneMeta?.act1 || '');
        setEditorTsxCode(res.tsxCode);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCodeNotice({
          type: 'err',
          text: err instanceof Error ? err.message : String(err),
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingCode(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isCodeOpen, activeSceneId, isCreatingBlankScene]);

  const handleStartBlankCustomScene = () => {
    setIsCreatingBlankScene(true);
    setIsCodeOpen(true);
    setEditorSceneId('');
    setEditorSceneName('');
    setEditorSceneDesc('');
    setEditorTsxCode('');
    setCodeNotice(null);
  };

  const handleUnifiedQuoteChange = (rawText: string) => {
    const rawLines = rawText.split(/\r?\n/);
    const nextSegments =
      rawLines.length > 0 ? rawLines.slice(0, 12) : [''];

    const nonEmptyClean = nextSegments
      .map((s) => stripInlineMarkdown(s).trim())
      .filter((s) => s.length > 0);

    const inferredFormat: 'POEM' | 'PROSE' =
      nonEmptyClean.length >= 2 &&
      nonEmptyClean.every((s) => s.split(/\s+/).length <= 10 && s.length <= 52)
        ? 'POEM'
        : 'PROSE';

    const cleanCurrentPivot = stripInlineMarkdown(props.pivotWord)
      .trim()
      .toLowerCase();
    const stillHasPivot =
      cleanCurrentPivot.length > 0 &&
      nonEmptyClean.some((line) =>
        line.toLowerCase().includes(cleanCurrentPivot)
      );

    let nextPivot = props.pivotWord;
    if (!stillHasPivot && nonEmptyClean.length > 0) {
      const lastLine = nonEmptyClean[nonEmptyClean.length - 1];
      const words = lastLine
        .replace(/[.,;!?…""''()]/g, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      nextPivot = words.slice(-2).join(' ') || props.pivotWord;
    }

    onUpdateProps({
      ...props,
      segments: nextSegments,
      textFormat: inferredFormat,
      pivotWord: nextPivot,
    });
  };

  const wrapSelectionWithMarkdown = (marker: '*' | '**') => {
    const el = quoteTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const currentText = unifiedQuoteText;

    if (start === end) {
      const sample = marker === '**' ? 'chữ đậm' : 'chữ nghiêng';
      const nextText =
        currentText.slice(0, start) +
        `${marker}${sample}${marker}` +
        currentText.slice(end);
      handleUnifiedQuoteChange(nextText);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(
          start + marker.length,
          start + marker.length + sample.length
        );
      });
      return;
    }

    const selected = currentText.slice(start, end);
    const nextText =
      currentText.slice(0, start) +
      `${marker}${selected}${marker}` +
      currentText.slice(end);
    handleUnifiedQuoteChange(nextText);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + marker.length, end + marker.length);
    });
  };

  const handleSetSelectionAsPivotWord = () => {
    const el = quoteTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const rawSelected = unifiedQuoteText.slice(start, end);
    const cleaned = stripInlineMarkdown(rawSelected)
      .replace(/^[.,;!?…""''()\s]+|[.,;!?…""''()\s]+$/g, '')
      .trim();
    if (!cleaned) return;
    onUpdateProps({
      ...props,
      pivotWord: cleaned,
    });
  };

  const [isPreviewingFoley, setIsPreviewingFoley] = useState(false);
  const foleyPreviewRef = useRef<HTMLAudioElement | null>(null);
  const foleyTimerRef = useRef<number | null>(null);

  const nonEmptySegments = props.segments
    .map((s) => stripInlineMarkdown(s).trim())
    .filter((s) => s.length > 0);
  const candidateSegments = nonEmptySegments.slice(-2);
  const wordChips: string[] = [];
  for (const seg of candidateSegments) {
    const cleanWords = seg
      .replace(/[.,;!?…""'']/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    for (let i = 0; i < cleanWords.length; i++) {
      if (i < cleanWords.length - 1) {
        const pair = `${cleanWords[i]} ${cleanWords[i + 1]}`;
        if (seg.includes(pair) && !wordChips.includes(pair)) {
          wordChips.push(pair);
        }
      }
    }
  }

  const updateTuning = (partial: Partial<StageTuning>) => {
    const safePartial: Partial<StageTuning> = isGoiChenCup
      ? {
          offsetX: 0,
          offsetY: 0,
          scale: 1.0,
          ...(partial.strokeScale !== undefined
            ? { strokeScale: partial.strokeScale }
            : {}),
        }
      : partial;
    onUpdateProps({
      ...props,
      stageTuning: {
        ...tuning,
        ...safePartial,
      },
    });
  };

  const resetAllTuning = () => {
    onUpdateProps({
      ...props,
      stageTuning: {
        offsetX: 0,
        offsetY: 0,
        scale: 1.0,
        strokeScale: 1.0,
      },
    });
  };

  const handleSaveAndCompileScene = async () => {
    setSavingCode(true);
    setCodeNotice(null);
    try {
      const autoSceneId =
        editorSceneId.trim() || deriveSceneIdFromTsxCode(editorTsxCode);
      const autoSceneName =
        editorSceneName.trim() ||
        (props.title ? `Cảnh — ${props.title}` : autoSceneId);

      const saved = await onUpsertSceneCode({
        sceneId: autoSceneId,
        name: autoSceneName,
        description: editorSceneDesc,
        tsxCode: editorTsxCode,
        cupId: cup.id,
      });
      onUpdateProps({
        ...props,
        motion: {
          ...props.motion,
          sceneId: saved.sceneId,
          archetype: saved.sceneId,
        },
      });
      setIsCreatingBlankScene(false);
      setEditorSceneId(saved.sceneId);
      setEditorSceneName(saved.name);
      setCodeNotice({
        type: 'ok',
        text: `Đã biên dịch tsc --noEmit thành công & áp dụng cảnh ${saved.sceneId} cho Chén này!`,
      });
    } catch (err: unknown) {
      setCodeNotice({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingCode(false);
    }
  };

  const handleDeleteCurrentCustomScene = async () => {
    if (!isCustomOrScriptScene) return;
    setDeletingScene(true);
    setCodeNotice(null);
    setScriptNotice(null);
    try {
      await onDeleteCustomScene(activeSceneId);
      onUpdateProps({
        ...props,
        motion: {
          ...props.motion,
          sceneId: 'BOULDER_TO_BENCH',
          archetype: 'BOULDER_TO_BENCH',
          stageScript: undefined,
        },
      });
    } catch (err: unknown) {
      setScriptNotice({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setDeletingScene(false);
    }
  };

  const toggleFoleyPivotPreview = () => {
    if (isPreviewingFoley) {
      if (foleyPreviewRef.current) {
        foleyPreviewRef.current.pause();
      }
      if (foleyTimerRef.current) {
        window.clearTimeout(foleyTimerRef.current);
      }
      setIsPreviewingFoley(false);
      return;
    }

    const { wavBytes, audioMode } = synthesizeCupAudioByMode(props, sync);
    if (audioMode === 'TIKTOK_SILENT') {
      return;
    }
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], {
      type: 'audio/wav',
    });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    foleyPreviewRef.current = audio;
    audio.currentTime = Math.max(0, pivotTimeNum - 1.3);
    void audio.play();
    setIsPreviewingFoley(true);

    foleyTimerRef.current = window.setTimeout(() => {
      audio.pause();
      URL.revokeObjectURL(url);
      setIsPreviewingFoley(false);
    }, 4500);
  };

  return (
    <main className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* =====================================================================
          NGĂN 1: Ô SOẠN THẢO QUOTE HỢP NHẤT (WYSIWYG), TÁC GIẢ & TỪ KHÓA PIVOT WORD
         ===================================================================== */}
      <section className="rounded-2xl border border-tea-border bg-tea-paper p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-tea-muted">
              Ngăn 1 · Biên Tập Câu Chữ Hợp Nhất (WYSIWYG) &amp; Điểm Rơi
            </span>
            <h2 className="font-serif text-lg font-semibold text-tea-ink">
              CHÉN {cup.cupNumber} — {props.title || 'TRÀ NGUỘI'}
            </h2>
            {cup.cauDaChot?.recordId && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="desk-cau-goc-badge"
                  onClick={() => onOpenCauGoc?.(cup.cauDaChot!.recordId)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/30 text-[11px] font-medium text-amber-950 hover:border-tea-accent hover:text-tea-accent transition"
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
                    data-testid="desk-copy-cau-btn"
                    onClick={() => onCopyCupQuote(cup)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-tea-border text-[11px] font-medium text-tea-ink hover:border-tea-accent hover:text-tea-accent transition"
                    title="Chép nguyên văn câu để dán sang Gemini (không dựng lại Chén)"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Chép câu</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full border ${
                syllableAudit.band === 'optimal'
                  ? 'bg-emerald-500/12 text-emerald-800 border-emerald-500/35'
                  : syllableAudit.band === 'concise'
                    ? 'bg-sky-500/12 text-sky-800 border-sky-500/35'
                    : syllableAudit.band === 'long'
                      ? 'bg-amber-500/15 text-amber-800 border-amber-500/40'
                      : syllableAudit.band === 'overflow'
                        ? 'bg-red-500/15 text-red-700 border-red-500/40'
                        : 'bg-tea-bg text-tea-muted border-tea-border'
              }`}
              title="4 dải ước nhịp: S 6–13 · M 14–28 · L 29–42 · XL 43–58 âm (trần khung chữ: 48 tự sáng tác / 58 có tác giả)"
            >
              {syllableAudit.count} âm tiết · {syllableAudit.label}
            </span>

            <span
              className={`text-[11px] font-mono font-semibold px-3 py-1 rounded-full border ${
                isPivotOptimal
                  ? 'text-tea-accent bg-tea-accent/10 border-tea-accent/30'
                  : 'text-amber-800 bg-amber-500/12 border-amber-500/35'
              }`}
              title={`Dải ${sync.durationBand.replace('_', '-')} (${totalDurSec.toFixed(1)}s · ${sync.effectiveCps} CPS · hậu vị ${dwellAfterPivotSec.toFixed(1)}s)`}
            >
              {sync.durationBand.replace('_', '-')} {totalDurSec.toFixed(1)}s · Hồi II tại {pivotTimeSec}s
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-tea-muted mb-1">
              Tiêu đề Chén (CHÉN {cup.cupNumber} — ...)
            </label>
            <input
              type="text"
              value={props.title || ''}
              onChange={(e) =>
                onUpdateProps({ ...props, title: e.target.value })
              }
              placeholder="Thiệp hồng, Rượu mây, Nghỉ..."
              className="w-full text-sm px-3 py-2 rounded-xl border border-tea-border bg-white focus:outline-none focus:border-tea-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-tea-muted mb-1">
              Tác giả (Tùy chọn — hiện nghiêng dưới đuôi Quote)
            </label>
            <input
              type="text"
              value={props.author || ''}
              onChange={(e) =>
                onUpdateProps({ ...props, author: e.target.value })
              }
              placeholder="VD: Nguyễn Bính, Lưu Quang Vũ... — Để trống nếu không có"
              className="w-full font-serif italic text-sm px-3 py-2 rounded-xl border border-tea-border bg-white focus:outline-none focus:border-tea-accent"
            />
          </div>
        </div>

        <div className="rounded-xl border border-tea-border bg-white overflow-hidden focus-within:border-tea-accent transition">
          <div className="px-3 py-2 border-b border-tea-border/80 bg-tea-bg/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => wrapSelectionWithMarkdown('*')}
                className="px-2.5 py-1 rounded-lg border border-tea-border bg-white text-xs font-serif italic text-tea-ink hover:border-tea-accent flex items-center gap-1 transition"
                title="Bôi đen chữ rồi bấm để in nghiêng (*...*)"
              >
                <Italic className="w-3.5 h-3.5 text-tea-muted" />
                I Nghiêng
              </button>

              <button
                type="button"
                onClick={() => wrapSelectionWithMarkdown('**')}
                className="px-2.5 py-1 rounded-lg border border-tea-border bg-white text-xs font-semibold text-tea-ink hover:border-tea-accent flex items-center gap-1 transition"
                title="Bôi đen chữ rồi bấm để in đậm (**...**)"
              >
                <Bold className="w-3.5 h-3.5 text-tea-muted" />
                B Đậm
              </button>

              <button
                type="button"
                onClick={handleSetSelectionAsPivotWord}
                className="px-2.5 py-1 rounded-lg border border-tea-accent/50 bg-tea-accent/10 text-xs font-semibold text-tea-accent hover:bg-tea-accent hover:text-white flex items-center gap-1 transition"
                title="Bôi đen từ/cụm từ trong ô Quote rồi bấm để đặt làm pivotWord"
              >
                <Target className="w-3.5 h-3.5" />
                🎯 Đặt vùng bôi đen làm pivotWord
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              <span className="text-tea-muted font-medium whitespace-nowrap">
                Cỡ chữ:{' '}
                <strong className="font-mono tabular-nums inline-block w-10 text-right text-tea-ink">
                  {activeFontPx}px
                </strong>
              </span>
              <input
                type="range"
                min={38}
                max={48}
                step={1}
                value={activeFontPx}
                onPointerDown={() => setDragFontPx(activeFontPx)}
                onChange={(e) => {
                  const nextPx = Math.max(
                    38,
                    Math.min(48, Math.round(Number(e.target.value)))
                  );
                  setDragFontPx(nextPx);
                  onUpdateProps({
                    ...props,
                    fontSizeScale: Number((nextPx / baseFontPx).toFixed(4)),
                  });
                }}
                onPointerUp={() => setDragFontPx(null)}
                onPointerCancel={() => setDragFontPx(null)}
                onBlur={() => setDragFontPx(null)}
                className="w-24 accent-tea-accent cursor-pointer"
                title="Cỡ chữ chuẩn 42px, tinh chỉnh từng bước 1px trong biên độ 38px–48px"
              />
              <button
                type="button"
                disabled={activeFontPx === baseFontPx}
                onClick={() => {
                  setDragFontPx(null);
                  onUpdateProps({ ...props, fontSizeScale: 1.0 });
                }}
                className={`w-[54px] shrink-0 text-center px-1.5 py-0.5 rounded font-mono text-[10px] transition ${
                  activeFontPx === baseFontPx
                    ? 'bg-tea-edge/30 text-tea-muted/45 cursor-default'
                    : 'bg-tea-edge/70 text-tea-muted hover:text-tea-ink hover:bg-tea-edge cursor-pointer'
                }`}
                title={`Đặt lại cỡ chữ chuẩn ${baseFontPx}px`}
              >
                ↺ {baseFontPx}px
              </button>
            </div>
          </div>

          <textarea
            ref={quoteTextareaRef}
            aria-label="Nội dung câu thơ hoặc quote của Chén"
            rows={Math.max(5, Math.min(10, props.segments.length + 1))}
            value={unifiedQuoteText}
            onChange={(e) => handleUnifiedQuoteChange(e.target.value)}
            placeholder={
              'Gõ hoặc dán nguyên đoạn thơ / quote vào đây...\n• Dòng 1 hiện rõ ngay tại 0.0s (OCR Hook).\n• Để 1 dòng trống (Enter 2 lần) -> tạo khoảng thoáng tách khổ 20px.'
            }
            className="w-full font-serif text-base leading-relaxed p-4 bg-white text-tea-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-tea-accent/60 resize-y"
          />

          <div className="px-3.5 py-1.5 bg-tea-bg/30 border-t border-tea-border/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-tea-muted">
            <span>
              Nhập sao lên hình đúng vậy: <code>Enter</code> tách dòng ·{' '}
              <code>Enter 2 lần</code> tách khổ · <code>*nghiêng*</code> ·{' '}
              <code>**đậm**</code> · <code> / </code> tách nhịp ·{' '}
              <code>+</code> đầu dòng nối nhịp
            </span>
            <span className="font-mono flex items-center gap-2">
              <span>{nonEmptySegments.length} dòng</span>
              <span>·</span>
              <span title="Tổng số nhịp hiện chữ (chia đều theo ký hiệu + và / )">
                {quoteBeatCount} nhịp
              </span>
              <span>·</span>
              <span title="Thời gian đọc ngẫm ước tính">
                Đọc ngẫm ~{syllableAudit.contemplateSeconds}s
              </span>
            </span>
          </div>
        </div>

        {syllableAudit.band === 'overflow' && (
          <div className="px-3.5 py-2 rounded-xl border border-red-500/35 bg-red-500/10 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              Đang ở mức <strong>{syllableAudit.count} âm tiết</strong> (vượt trần khung chữ 48 tự sáng tác / 58 có tác giả). Cân nhắc nén gọn để khối chữ không chạm đáy khung.
            </span>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-white/80 border border-tea-border space-y-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-tea-muted shrink-0">
              Từ khóa Bẻ lái (`pivotWord` — tô Đỏ Chu Sa &amp; mở Hồi II):
            </label>
            <input
              type="text"
              value={props.pivotWord}
              onChange={(e) =>
                onUpdateProps({ ...props, pivotWord: e.target.value })
              }
              className="flex-1 min-w-[180px] text-xs font-semibold text-tea-accent px-3 py-1.5 rounded-lg border border-tea-accent/50 bg-tea-accent/5 focus:outline-none focus:border-tea-accent"
            />
          </div>

          {wordChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-tea-muted mr-1">
                Chạm nhanh ở câu kết:
              </span>
              {wordChips.slice(0, 12).map((chip) => {
                const active =
                  stripInlineMarkdown(props.pivotWord).trim().toLowerCase() ===
                  chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onUpdateProps({ ...props, pivotWord: chip })}
                    className={`px-2.5 py-1 rounded-full text-xs font-serif transition border ${
                      active
                        ? 'border-tea-accent bg-tea-accent text-white font-semibold'
                        : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          NGĂN 2: KỊCH BẢN ĐẠO DIỄN (STAGE SCRIPT JSON V7.0), 4 THANH TRƯỢT & CODE .TSX
         ===================================================================== */}
      <section className="rounded-2xl border border-tea-border bg-tea-paper p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-tea-muted">
              Ngăn 2 · Kịch bản sân khấu · Phóng nhẹ tại Pivot (+4.8%) · Vòng lặp liền mạch
            </span>
            <h2 className="font-serif text-lg font-semibold text-tea-ink">
              🎬 Kịch Bản Đạo Diễn (Stage Script JSON) &amp; Sân Khấu
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStartBlankStageScript}
              className="px-3.5 py-1.5 rounded-xl bg-tea-accent text-white text-xs font-semibold hover:bg-tea-accentHover shadow-xs flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />+ Tạo Cảnh Kịch Bản Mới
            </button>

            <button
              type="button"
              onClick={() => {
                setIsCreatingBlankScript(false);
                setIsScriptOpen(!isScriptOpen);
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                isScriptOpen
                  ? 'border-tea-ink bg-tea-ink text-tea-paper'
                  : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
              }`}
            >
              <Film className="w-3.5 h-3.5 text-tea-accent" />
              🎬 Xem / Sửa JSON gốc
              {isScriptOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsCreatingBlankScene(false);
                setIsCodeOpen(!isCodeOpen);
              }}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium flex items-center gap-1 transition ${
                isCodeOpen
                  ? 'border-tea-ink bg-tea-ink text-tea-paper'
                  : 'border-tea-border/80 bg-white/70 text-tea-muted hover:text-tea-ink'
              }`}
              title="Mở trình biên tập Code .tsx nâng cao cho trường hợp đặc biệt"
            >
              <Code2 className="w-3 h-3" />
              &lt;/&gt; Code .tsx Nâng Cao
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white/80 border border-tea-border space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-tea-muted shrink-0">
              Cảnh đang áp dụng:
            </label>
            <select
              value={activeSceneId}
              onChange={(e) => {
                const nextId = e.target.value;
                setIsCreatingBlankScene(false);
                setIsCreatingBlankScript(false);
                if (nextId.startsWith('SCRIPT_')) {
                  void onFetchStageScript(nextId).then((res) => {
                    onUpdateProps({
                      ...props,
                      motion: {
                        ...props.motion,
                        sceneId: nextId,
                        archetype: nextId,
                        stageScript: res.script,
                      },
                    });
                  });
                } else {
                  onUpdateProps({
                    ...props,
                    motion: {
                      ...props.motion,
                      sceneId: nextId,
                      archetype: nextId,
                      stageScript: undefined,
                    },
                  });
                }
              }}
              className="flex-1 text-xs font-semibold px-3 py-2 rounded-xl border border-tea-border bg-white text-tea-ink focus:outline-none focus:border-tea-accent"
            >
              {vaultScenes.map((s) => (
                <option key={s.sceneId} value={s.sceneId}>
                  [
                  {s.origin === 'script'
                    ? 'SCRIPT JSON'
                    : s.origin === 'custom'
                      ? 'CUSTOM .TSX'
                      : 'CHUẨN'}
                  ] {s.name} ({s.sceneId})
                </option>
              ))}
              {!vaultScenes.some((s) => s.sceneId === activeSceneId) && (
                <option value={activeSceneId}>{activeSceneId}</option>
              )}
            </select>

            {isCustomOrScriptScene && (
              <button
                type="button"
                disabled={deletingScene}
                onClick={handleDeleteCurrentCustomScene}
                className="px-3 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-700 text-xs font-semibold hover:bg-red-500/20 flex items-center gap-1 transition disabled:opacity-50"
                title="Xóa cảnh SCRIPT_* hoặc CUSTOM_* này khỏi hệ thống"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingScene ? 'Đang xóa...' : 'Xóa Cảnh'}
              </button>
            )}

            {activeSceneMeta?.origin === 'script' &&
              (activeSceneMeta.referencedBy?.length ?? 0) === 0 &&
              onArchiveStageScript && (
                <button
                  type="button"
                  disabled={deletingScene}
                  onClick={async () => {
                    setDeletingScene(true);
                    setScriptNotice(null);
                    try {
                      await onArchiveStageScript(activeSceneId);
                    } catch (err) {
                      setScriptNotice({
                        type: 'err',
                        text: err instanceof Error ? err.message : String(err),
                      });
                    } finally {
                      setDeletingScene(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 flex items-center gap-1 transition disabled:opacity-50"
                  title="Chuyển cảnh chưa ai dùng sang Lưu trữ"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Lưu trữ
                </button>
              )}
          </div>

          {isArchivedSceneMissingFromMain && (
            <div className="p-2.5 rounded-xl border border-amber-500/50 bg-amber-50 text-xs text-amber-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Cảnh <strong>{activeSceneId}</strong> nằm trong Lưu trữ — hãy khôi phục trước khi render.
                </span>
              </div>
              {onRestoreStageScript && (
                <button
                  type="button"
                  disabled={restoringArchivedScene}
                  onClick={async () => {
                    setRestoringArchivedScene(true);
                    try {
                      await onRestoreStageScript(activeSceneId);
                    } finally {
                      setRestoringArchivedScene(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 flex items-center gap-1 shrink-0 disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  {restoringArchivedScene ? 'Đang khôi phục...' : 'Khôi phục'}
                </button>
              )}
            </div>
          )}

          {activeSceneMeta && (
            <div className="text-[11px] text-tea-muted space-y-0.5 pt-1 border-t border-tea-border/60">
              <p>
                <strong className="text-tea-ink">Diễn biến:</strong>{' '}
                {activeSceneMeta.act1} → {activeSceneMeta.act2AtPivot}
              </p>
              <p className="text-tea-accent font-medium">
                • Điểm nhấn Đỏ Chu Sa: {activeSceneMeta.redProp}
              </p>
            </div>
          )}
        </div>

        {/* VI CHỈNH TỪNG NHÂN VẬT & ĐẠO CỤ (KÉO TRỰC TIẾP 60FPS — KHÔNG CẦN SỬA JSON) */}
        {activeStageScript &&
          ((activeStageScript.actors?.length ?? 0) > 0 ||
            (activeStageScript.props?.length ?? 0) > 0) && (
            <div className="p-4 rounded-xl bg-white/95 border border-tea-accent/35 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-tea-ink">
                  Vi Chỉnh Từng Nhân Vật &amp; Đạo Cụ (Kéo 60fps · Tự lưu không cần sửa JSON)
                </div>
                <span className="text-[10.5px] text-tea-muted">
                  Chọn thẻ bên dưới để dời vị trí X/Y, cỡ hoặc hướng nhìn
                </span>
              </div>

              {layoutWarnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300/80 text-xs text-amber-950 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2 flex-1 min-w-[220px]">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        {layoutWarnings.map((w, idx) => (
                          <p key={`${w.targetId}-${idx}`} className="leading-relaxed">
                            {w.message}
                          </p>
                        ))}
                      </div>
                    </div>
                    {hasHeadroomWarning && (
                      <button
                        type="button"
                        onClick={handleAutoFixHeadroom}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 flex items-center gap-1 shrink-0 shadow-2xs"
                      >
                        Tự nâng thoáng đầu nhân vật
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Dải Pill chọn Nhân vật / Đạo cụ */}
              <div className="flex flex-wrap gap-1.5">
                {(activeStageScript.actors ?? []).map((actor) => {
                  const key = `actor:${actor.id}`;
                  const isActive = selectedElementKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedElementKey(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                        isActive
                          ? 'bg-tea-ink text-tea-paper border-tea-ink shadow-2xs'
                          : 'bg-tea-bg/50 text-tea-ink border-tea-border hover:border-tea-accent'
                      }`}
                    >
                      <User className="w-3 h-3 text-tea-accent" />
                      <span>Nhân vật: {actor.id}</span>
                    </button>
                  );
                })}
                {(activeStageScript.props ?? []).map((propItem) => {
                  const key = `prop:${propItem.id}`;
                  const isActive = selectedElementKey === key;
                  const isAccent = propItem.colorRole === 'accent';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedElementKey(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                        isActive
                          ? 'bg-tea-accent text-white border-tea-accent shadow-2xs'
                          : 'bg-white text-tea-ink border-tea-border hover:border-tea-accent'
                      }`}
                    >
                      <Package
                        className={`w-3 h-3 ${
                          isActive
                            ? 'text-white'
                            : isAccent
                              ? 'text-tea-accent'
                              : 'text-tea-muted'
                        }`}
                      />
                      <span>
                        Đạo cụ: {propItem.id}
                        {propItem.type ? ` (${propItem.type})` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Thanh trượt cho Nhân vật đang chọn */}
              {selectedActor && (() => {
                const actorX = Math.round(resolveXCoord(selectedActor.x, 270));
                const actorYOffset = Math.round(selectedActor.yOffset ?? 0);
                const actorScale = Number((selectedActor.scale ?? 1.16).toFixed(2));
                const actorLean = Math.round(selectedActor.leanDeg ?? 0);
                const actorFacing = selectedActor.facing ?? 'right';

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Vị trí Ngang X (cả đường đi):
                        </span>
                        <span className="font-mono font-bold text-tea-ink">
                          {actorX}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={95}
                        max={445}
                        step={1}
                        value={actorX}
                        onChange={(e) => {
                          const nextX = Number(e.target.value);
                          const dx = nextX - actorX;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            actors: (prev.actors ?? []).map((a) =>
                              a.id === selectedActor.id ? { ...a, x: nextX } : a
                            ),
                            timeline: (prev.timeline ?? []).map((c) => {
                              if (c.target !== selectedActor.id) return c;
                              if (c.toX === undefined && c.x === undefined) return c;
                              return {
                                ...c,
                                ...(c.toX !== undefined
                                  ? {
                                      toX: Math.max(
                                        80,
                                        Math.min(
                                          460,
                                          Math.round(resolveXCoord(c.toX, actorX) + dx)
                                        )
                                      ),
                                    }
                                  : {}),
                                ...(c.x !== undefined
                                  ? {
                                      x: Math.max(
                                        80,
                                        Math.min(
                                          460,
                                          Math.round(resolveXCoord(c.x, actorX) + dx)
                                        )
                                      ),
                                    }
                                  : {}),
                              };
                            }),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Cao độ chân (Y Offset):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-tea-ink">
                            {actorYOffset > 0 ? `+${actorYOffset}` : actorYOffset}px
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const dy = 0 - actorYOffset;
                              applyLiveStageScriptMutation((prev) => ({
                                ...prev,
                                actors: (prev.actors ?? []).map((a) =>
                                  a.id === selectedActor.id
                                    ? { ...a, yOffset: 0 }
                                    : a
                                ),
                                timeline: (prev.timeline ?? []).map((c) =>
                                  c.target === selectedActor.id &&
                                  c.yOffset !== undefined
                                    ? { ...c, yOffset: Math.round(c.yOffset + dy) }
                                    : c
                                ),
                              }));
                            }}
                            className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink"
                          >
                            0
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={-60}
                        max={40}
                        step={1}
                        value={actorYOffset}
                        onChange={(e) => {
                          const nextY = Number(e.target.value);
                          const dy = nextY - actorYOffset;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            actors: (prev.actors ?? []).map((a) =>
                              a.id === selectedActor.id
                                ? { ...a, yOffset: nextY }
                                : a
                            ),
                            timeline: (prev.timeline ?? []).map((c) =>
                              c.target === selectedActor.id && c.yOffset !== undefined
                                ? { ...c, yOffset: Math.round(c.yOffset + dy) }
                                : c
                            ),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Kích cỡ nhân vật (Scale):
                        </span>
                        <span className="font-mono font-bold text-tea-accent">
                          {actorScale.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.8}
                        step={0.02}
                        value={actorScale}
                        onChange={(e) => {
                          const nextS = Number(e.target.value);
                          const ratio = actorScale > 0.1 ? nextS / actorScale : 1;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            actors: (prev.actors ?? []).map((a) =>
                              a.id === selectedActor.id ? { ...a, scale: nextS } : a
                            ),
                            timeline: (prev.timeline ?? []).map((c) =>
                              c.target === selectedActor.id && c.scale !== undefined
                                ? {
                                    ...c,
                                    scale:
                                      Math.round(c.scale * ratio * 100) / 100,
                                  }
                                : c
                            ),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Độ nghiêng ({actorLean}°) &amp; Hướng nhìn:
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              applyLiveStageScriptMutation((prev) => ({
                                ...prev,
                                actors: (prev.actors ?? []).map((a) =>
                                  a.id === selectedActor.id
                                    ? { ...a, facing: 'left' }
                                    : a
                                ),
                              }))
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              actorFacing === 'left'
                                ? 'bg-tea-ink text-white border-tea-ink'
                                : 'bg-white text-tea-muted border-tea-border'
                            }`}
                          >
                            ← Trái
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              applyLiveStageScriptMutation((prev) => ({
                                ...prev,
                                actors: (prev.actors ?? []).map((a) =>
                                  a.id === selectedActor.id
                                    ? { ...a, facing: 'right' }
                                    : a
                                ),
                              }))
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              actorFacing === 'right'
                                ? 'bg-tea-ink text-white border-tea-ink'
                                : 'bg-white text-tea-muted border-tea-border'
                            }`}
                          >
                            Phải →
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={-25}
                        max={25}
                        step={1}
                        value={actorLean}
                        onChange={(e) => {
                          const nextLean = Number(e.target.value);
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            actors: (prev.actors ?? []).map((a) =>
                              a.id === selectedActor.id
                                ? { ...a, leanDeg: nextLean }
                                : a
                            ),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Thanh trượt cho Đạo cụ đang chọn */}
              {selectedProp && (() => {
                const isFollowing = Boolean(selectedProp.follow);
                const isSky = selectedProp.layer === 'sky';
                const propX = isFollowing
                  ? Math.round(
                      typeof selectedProp.x === 'number' ? selectedProp.x : 0
                    )
                  : Math.round(resolveXCoord(selectedProp.x, 270));
                const propY = Math.round(
                  selectedProp.y ?? (isSky ? 200 : 0)
                );
                const propScale = Number((selectedProp.scale ?? 1.0).toFixed(2));
                const propOpacity = Number(
                  (selectedProp.opacity ?? 1.0).toFixed(2)
                );

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          {isFollowing
                            ? `Lệch Ngang theo "${selectedProp.follow}":`
                            : 'Vị trí Ngang X:'}
                        </span>
                        <span className="font-mono font-bold text-tea-ink">
                          {propX}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={isFollowing ? -80 : 80}
                        max={isFollowing ? 80 : 460}
                        step={1}
                        value={propX}
                        onChange={(e) => {
                          const nextX = Number(e.target.value);
                          const dx = nextX - propX;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            props: (prev.props ?? []).map((p) =>
                              p.id === selectedProp.id ? { ...p, x: nextX } : p
                            ),
                            timeline: isFollowing
                              ? prev.timeline
                              : (prev.timeline ?? []).map((c) => {
                                  if (c.target !== selectedProp.id) return c;
                                  if (c.toX === undefined && c.x === undefined) {
                                    return c;
                                  }
                                  return {
                                    ...c,
                                    ...(c.toX !== undefined
                                      ? {
                                          toX: Math.round(
                                            resolveXCoord(c.toX, propX) + dx
                                          ),
                                        }
                                      : {}),
                                    ...(c.x !== undefined
                                      ? {
                                          x: Math.round(
                                            resolveXCoord(c.x, propX) + dx
                                          ),
                                        }
                                      : {}),
                                  };
                                }),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          {isSky
                            ? 'Cao độ Trời Y:'
                            : 'Cao độ Y (âm = nâng lên cao):'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-tea-ink">
                            {!isSky && propY > 0 ? `+${propY}` : propY}px
                          </span>
                          {!isSky && (
                            <button
                              type="button"
                              onClick={() => {
                                const dy = 0 - propY;
                                applyLiveStageScriptMutation((prev) => ({
                                  ...prev,
                                  props: (prev.props ?? []).map((p) =>
                                    p.id === selectedProp.id ? { ...p, y: 0 } : p
                                  ),
                                  timeline: (prev.timeline ?? []).map((c) => {
                                    if (c.target !== selectedProp.id) return c;
                                    if (c.toY === undefined && c.y === undefined) {
                                      return c;
                                    }
                                    return {
                                      ...c,
                                      ...(c.toY !== undefined
                                        ? { toY: Math.round(c.toY + dy) }
                                        : {}),
                                      ...(c.y !== undefined
                                        ? { y: Math.round(c.y + dy) }
                                        : {}),
                                    };
                                  }),
                                }));
                              }}
                              className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink"
                            >
                              0
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="range"
                        min={isSky ? 130 : -90}
                        max={isSky ? 280 : 40}
                        step={1}
                        value={propY}
                        onChange={(e) => {
                          const nextY = Number(e.target.value);
                          const dy = nextY - propY;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            props: (prev.props ?? []).map((p) =>
                              p.id === selectedProp.id ? { ...p, y: nextY } : p
                            ),
                            timeline: (prev.timeline ?? []).map((c) => {
                              if (c.target !== selectedProp.id) return c;
                              if (c.toY === undefined && c.y === undefined) {
                                return c;
                              }
                              return {
                                ...c,
                                ...(c.toY !== undefined
                                  ? { toY: Math.round(c.toY + dy) }
                                  : {}),
                                ...(c.y !== undefined
                                  ? { y: Math.round(c.y + dy) }
                                  : {}),
                              };
                            }),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Kích cỡ đạo cụ (Scale):
                        </span>
                        <span className="font-mono font-bold text-tea-accent">
                          {propScale.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.4}
                        max={2.2}
                        step={0.02}
                        value={propScale}
                        onChange={(e) => {
                          const nextS = Number(e.target.value);
                          const ratio = propScale > 0.1 ? nextS / propScale : 1;
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            props: (prev.props ?? []).map((p) =>
                              p.id === selectedProp.id ? { ...p, scale: nextS } : p
                            ),
                            timeline: (prev.timeline ?? []).map((c) =>
                              c.target === selectedProp.id && c.scale !== undefined
                                ? {
                                    ...c,
                                    scale:
                                      Math.round(c.scale * ratio * 100) / 100,
                                  }
                                : c
                            ),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-tea-bg/40 border border-tea-border/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-tea-muted">
                          Độ rõ ban đầu (Opacity):
                        </span>
                        <span className="font-mono font-bold text-tea-ink">
                          {Math.round(propOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={propOpacity}
                        onChange={(e) => {
                          const nextOp = Number(e.target.value);
                          applyLiveStageScriptMutation((prev) => ({
                            ...prev,
                            props: (prev.props ?? []).map((p) =>
                              p.id === selectedProp.id
                                ? { ...p, opacity: nextOp }
                                : p
                            ),
                          }));
                        }}
                        className="w-full accent-tea-accent"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

        {isScriptOpen && (
          <div className="p-4 rounded-xl border border-tea-accent/45 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-tea-ink flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-tea-accent" />
                {isCreatingBlankScript
                  ? 'Tạo Cảnh Kịch Bản Mới (Dán hoặc gõ StageScript JSON -> Lưu & Xem Ngay 0.01s)'
                  : '🎬 Kịch Bản Đạo Diễn (Stage Script JSON · Phản hồi 0.01s không cần biên dịch tsc)'}
              </span>

              <div className="flex items-center gap-2">
                {loadingScript && (
                  <span className="text-xs text-tea-muted flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tải...
                  </span>
                )}
                {!isCreatingBlankScript && (
                  <button
                    type="button"
                    onClick={handleStartBlankStageScript}
                    className="text-xs font-semibold text-tea-accent hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Làm mới mẫu JSON
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="stage-script-scene-name"
                  className="block text-[11px] font-semibold text-tea-muted mb-1"
                >
                  Tên Cảnh Kịch Bản (Hiển thị trong Kho Cảnh)
                </label>
                <input
                  id="stage-script-scene-name"
                  type="text"
                  value={scriptSceneName}
                  onChange={(e) => setScriptSceneName(e.target.value)}
                  placeholder={`VD: Kịch Bản — ${props.title || 'Thiệp Hồng'}`}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-tea-border bg-tea-bg/30 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                />
              </div>

              <div>
                <label
                  htmlFor="stage-script-scene-id"
                  className="block text-[11px] font-semibold text-tea-muted mb-1"
                >
                  Mã Cảnh `SCRIPT_*` (Để trống tự tạo từ Tên Cảnh)
                </label>
                <input
                  id="stage-script-scene-id"
                  type="text"
                  value={scriptSceneId}
                  onChange={(e) => setScriptSceneId(e.target.value)}
                  placeholder="VD: SCRIPT_THIEP_HONG_NGUOI_XUA"
                  className="w-full font-mono text-xs px-3 py-2 rounded-lg border border-tea-border bg-tea-bg/30 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                />
              </div>
            </div>

            <textarea
              rows={15}
              aria-label="Nội dung JSON kịch bản sân khấu"
              value={scriptJsonText}
              onChange={(e) => {
                const val = e.target.value;
                setScriptJsonText(val);
                try {
                  const parsed = StageScriptSchema.safeParse(JSON.parse(val));
                  if (parsed.success && activeSceneId.startsWith('SCRIPT_')) {
                    setScriptNotice(null);
                  }
                } catch {
                  // chờ người dùng bấm Lưu & Xem Ngay để báo lỗi chi tiết
                }
              }}
              placeholder={`{\n  "name": "Tên cảnh",\n  "terrain": "flat",\n  "actors": [{ "id": "hero", "x": "left", "facing": "right", "pose": "walk" }],\n  "props": [{ "id": "jar", "type": "wine_jar", "x": "center", "y": 0 }],\n  "timeline": [\n    { "at": "pivot", "duration": 2.2, "target": "hero", "toX": "center_left", "sitProgress": 1, "showTeaCup": 1 }\n  ]\n}`}
              spellCheck={false}
              className="w-full font-mono text-xs leading-relaxed p-3 rounded-xl border border-tea-border bg-tea-bg/20 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
            />

            {scriptNotice && (
              <div
                className={`p-3 rounded-xl border text-xs whitespace-pre-wrap font-mono flex items-start gap-2 ${
                  scriptNotice.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-600/30 text-emerald-900'
                    : 'bg-red-500/10 border-red-500/30 text-red-800'
                }`}
              >
                {scriptNotice.type === 'ok' ? (
                  <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="overflow-x-auto">{scriptNotice.text}</div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-tea-muted">
                Hỗ trợ 25 đạo cụ dựng sẵn + vẽ inline <code>shapes</code> (thêm{' '}
                <code>&quot;saveAs&quot;: &quot;ten_prop&quot;</code> để lưu kho tự động).
              </span>

              <button
                type="button"
                disabled={savingScript || !scriptJsonText.trim()}
                onClick={handleSaveAndApplyStageScript}
                className="px-4 py-2 rounded-xl bg-tea-accent text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-tea-accentHover shadow-xs disabled:opacity-50 shrink-0"
              >
                {savingScript ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang lưu...
                  </>
                ) : (
                  <>
                    <Film className="w-3.5 h-3.5" /> Lưu &amp; Xem Ngay (0.01s)
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <div className="p-4 rounded-xl bg-tea-bg/60 border border-tea-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-tea-ink">
              <Sliders className="w-3.5 h-3.5 text-tea-accent" />
              Vi Chỉnh Bố Cục Trực Tiếp Trên &lt;Player&gt; (60fps · Đồng bộ 100% khi Render MP4)
            </div>
            <button
              type="button"
              onClick={resetAllTuning}
              className="text-[11px] font-semibold text-tea-muted hover:text-tea-accent flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Đặt lại mặc định
            </button>
          </div>

          {isGoiChenCup && (
            <div className="text-[11px] text-tea-muted bg-tea-edge/40 border border-tea-border/70 rounded-lg px-2.5 py-1.5">
              🔒 Gói Chén: <strong>cỡ do engine quyết</strong> — khoá Offset X, Offset Y, Scale để không đè lên tỷ lệ thật và cú lật. Thanh <strong>Độ Đậm Nét (Stroke)</strong> vẫn chỉnh bình thường.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className={`p-3 rounded-xl bg-white border border-tea-border/80 space-y-1.5 ${isGoiChenCup ? 'opacity-55' : ''}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-tea-muted">
                  Dịch Ngang (Offset X):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-tea-ink">
                    {isGoiChenCup
                      ? '0px (cỡ do engine quyết)'
                      : `${tuning.offsetX > 0 ? `+${tuning.offsetX}` : tuning.offsetX}px`}
                  </span>
                  <button
                    type="button"
                    disabled={isGoiChenCup}
                    onClick={() => updateTuning({ offsetX: 0 })}
                    className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink disabled:cursor-not-allowed"
                    title={isGoiChenCup ? 'Khoá với Gói Chén (cỡ do engine quyết)' : 'Reset về 0px'}
                  >
                    0
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={-120}
                max={120}
                step={1}
                disabled={isGoiChenCup}
                value={isGoiChenCup ? 0 : tuning.offsetX}
                onChange={(e) =>
                  updateTuning({ offsetX: Number(e.target.value) })
                }
                className="w-full accent-tea-accent disabled:cursor-not-allowed"
              />
            </div>

            <div className={`p-3 rounded-xl bg-white border border-tea-border/80 space-y-1.5 ${isGoiChenCup ? 'opacity-55' : ''}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-tea-muted">
                  Dịch Dọc (Offset Y):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-tea-ink">
                    {isGoiChenCup
                      ? '0px (cỡ do engine quyết)'
                      : `${tuning.offsetY > 0 ? `+${tuning.offsetY}` : tuning.offsetY}px`}
                  </span>
                  <button
                    type="button"
                    disabled={isGoiChenCup}
                    onClick={() => updateTuning({ offsetY: 0 })}
                    className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink disabled:cursor-not-allowed"
                    title={isGoiChenCup ? 'Khoá với Gói Chén (cỡ do engine quyết)' : 'Reset về 0px'}
                  >
                    0
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={-80}
                max={80}
                step={1}
                disabled={isGoiChenCup}
                value={isGoiChenCup ? 0 : tuning.offsetY}
                onChange={(e) =>
                  updateTuning({ offsetY: Number(e.target.value) })
                }
                className="w-full accent-tea-accent disabled:cursor-not-allowed"
              />
            </div>

            <div className={`p-3 rounded-xl bg-white border border-tea-border/80 space-y-1.5 ${isGoiChenCup ? 'opacity-55' : ''}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-tea-muted">
                  Thu Phóng Cảnh (Scale):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-tea-accent">
                    {isGoiChenCup ? '1.00x (cỡ do engine quyết)' : `${tuning.scale.toFixed(2)}x`}
                  </span>
                  <button
                    type="button"
                    disabled={isGoiChenCup}
                    onClick={() => updateTuning({ scale: 1.0 })}
                    className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink disabled:cursor-not-allowed"
                    title={isGoiChenCup ? 'Khoá với Gói Chén (cỡ do engine quyết)' : 'Reset về 1.00x'}
                  >
                    1.0x
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.5}
                step={0.02}
                disabled={isGoiChenCup}
                value={isGoiChenCup ? 1.0 : tuning.scale}
                onChange={(e) =>
                  updateTuning({ scale: Number(e.target.value) })
                }
                className="w-full accent-tea-accent disabled:cursor-not-allowed"
              />
            </div>

            <div className="p-3 rounded-xl bg-white border border-tea-border/80 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-tea-muted">
                  Độ Đậm Nét (Stroke):
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-tea-ink">
                    {tuning.strokeScale.toFixed(2)}x
                  </span>
                  <button
                    type="button"
                    onClick={() => updateTuning({ strokeScale: 1.0 })}
                    className="px-1.5 py-0.5 rounded bg-tea-edge/60 text-[10px] font-mono text-tea-muted hover:text-tea-ink"
                    title="Reset về 1.00x"
                  >
                    1.0x
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={tuning.strokeScale}
                onChange={(e) =>
                  updateTuning({ strokeScale: Number(e.target.value) })
                }
                className="w-full accent-tea-accent"
              />
            </div>
          </div>
        </div>

        {isCodeOpen && (
          <div className="p-4 rounded-xl border border-tea-accent/40 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-tea-ink">
                {isCreatingBlankScene
                  ? 'Tạo Cảnh Mới Từ Code .tsx (Chỉ cần Paste code .tsx rồi bấm Lưu & Áp Dụng)'
                  : '</> Trình Biên Tập Code Cảnh .tsx (Tự động kiểm tra tsc --noEmit & HMR)'}
              </span>
              <div className="flex items-center gap-2">
                {loadingCode && (
                  <span className="text-xs text-tea-muted flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tải...
                  </span>
                )}
                {!isCreatingBlankScene && (
                  <button
                    type="button"
                    onClick={handleStartBlankCustomScene}
                    className="text-xs font-semibold text-tea-accent hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Làm trống để tạo Cảnh mới
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="custom-tsx-scene-id"
                  className="block text-[11px] font-semibold text-tea-muted mb-1"
                >
                  Mã Cảnh (Để trống sẽ tự lấy theo tên `export const ...Scene`)
                </label>
                <input
                  id="custom-tsx-scene-id"
                  type="text"
                  value={editorSceneId}
                  onChange={(e) => setEditorSceneId(e.target.value)}
                  placeholder="VD: CUSTOM_VE_NHA_ME (Tùy chọn)"
                  className="w-full font-mono text-xs px-3 py-2 rounded-lg border border-tea-border bg-tea-bg/30 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-tsx-scene-name"
                  className="block text-[11px] font-semibold text-tea-muted mb-1"
                >
                  Tên hiển thị trong Kho Cảnh (Tùy chọn)
                </label>
                <input
                  id="custom-tsx-scene-name"
                  type="text"
                  value={editorSceneName}
                  onChange={(e) => setEditorSceneName(e.target.value)}
                  placeholder={`VD: Cảnh — ${props.title || 'Mới'}`}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-tea-border bg-tea-bg/30 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
                />
              </div>
            </div>

            <textarea
              rows={15}
              aria-label="Mã nguồn TSX cho cảnh tuỳ biến"
              value={editorTsxCode}
              onChange={(e) => setEditorTsxCode(e.target.value)}
              placeholder={`Paste toàn bộ code file .tsx vào đây...`}
              spellCheck={false}
              className="w-full font-mono text-xs leading-relaxed p-3 rounded-xl border border-tea-border bg-tea-bg/20 focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
            />

            {codeNotice && (
              <div
                className={`p-3 rounded-xl border text-xs whitespace-pre-wrap font-mono flex items-start gap-2 ${
                  codeNotice.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-600/30 text-emerald-900'
                    : 'bg-red-500/10 border-red-500/30 text-red-800'
                }`}
              >
                {codeNotice.type === 'ok' ? (
                  <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="overflow-x-auto">{codeNotice.text}</div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsCodeOpen(false);
                  setIsCreatingBlankScene(false);
                }}
                className="px-3.5 py-2 rounded-xl border border-tea-border text-xs font-semibold text-tea-muted hover:text-tea-ink"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={savingCode || !editorTsxCode.trim()}
                onClick={handleSaveAndCompileScene}
                className="px-4 py-2 rounded-xl bg-tea-accent text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-tea-accentHover shadow-xs disabled:opacity-50"
              >
                {savingCode ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang kiểm tra tsc &amp; Lưu...
                  </>
                ) : (
                  <>
                    <Code2 className="w-3.5 h-3.5" /> Lưu &amp; Áp Dụng Cho Chén Này
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          NGĂN 3: BẢNG MÀU GIẤY DÓ, THỜI LƯỢNG & ÂM THANH GỐC FOLEY -14.0 LUFS
         ===================================================================== */}
      <section className="rounded-2xl border border-tea-border bg-tea-paper p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-tea-muted">
              Ngăn 3 · Không Gian Giấy Trà &amp; Âm Thanh Gốc Foley (-14.0 LUFS)
            </span>
            <h2 className="font-serif text-lg font-semibold text-tea-ink">
              Bảng Màu Giấy Dó, Thời Lượng &amp; Foley Master Sạch Bản Quyền
            </h2>
          </div>
          <span className="text-[11px] font-medium text-tea-muted">
            2 nền giấy sáng · 1 nền đêm Ô Long Cổ
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              'MINIMAL_LIGHT',
              'MINIMAL_DARK',
              'WARM_NOIR',
            ] as const
          ).map((tid) => {
            const pal = THEME_PALETTES[tid];
            const meta = THEME_META[tid];
            const selected = props.themeId === tid;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => onUpdateProps({ ...props, themeId: tid })}
                className={`p-2.5 rounded-xl border text-left transition ${
                  selected
                    ? 'border-tea-accent ring-2 ring-tea-accent/20 bg-white shadow-2xs'
                    : 'border-tea-border bg-white/60 hover:border-tea-accent/40'
                }`}
              >
                <div
                  className="h-10 rounded-lg mb-2 flex items-center justify-between px-3 border border-black/10"
                  style={{
                    background: `radial-gradient(circle, ${pal.background} 0%, ${pal.backgroundEdge} 100%)`,
                  }}
                >
                  <span
                    className="text-xs font-serif font-semibold"
                    style={{ color: pal.inkPrimary }}
                  >
                    Trà Nguội
                  </span>
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: pal.accent }}
                  />
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11.5px] font-semibold text-tea-ink truncate">
                    {meta?.label || pal.name}
                  </span>
                  {meta?.isSignature && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase bg-tea-accent/12 text-tea-accent shrink-0">
                      ★ Signature
                    </span>
                  )}
                </div>

                {meta?.hint && (
                  <div className="text-[10px] text-tea-muted truncate mt-0.5">
                    {meta.hint}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* MODULE 6: BẢNG ĐẠO DIỄN VISUAL DNA — ĐỘC BẢN TRONG KHUÔN KHỔ (4 TRỤC CHỐNG TRÙNG pHash) */}
        <div className="p-4 rounded-xl bg-white/85 border border-tea-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-tea-ink flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-tea-accent" />
                Visual DNA · Độc Bản Trong Khuôn Khổ (4 Trục Chống Trùng pHash)
              </div>
              <div className="text-[11px] text-tea-muted">
                {resolvedDna.isLegacyLocked
                  ? 'Đang khóa nguyên bản Chén 01–07 (Legacy Lock A.2) để giữ 100% thiết kế đã xuất.'
                  : `Đang chạy: ${resolvedDna.layout} · ${resolvedDna.lightingGobo} · ${resolvedDna.shotMode} · ${resolvedDna.pivotMechanic}`}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextSalt = dnaSalt + 1;
                setDnaSalt(nextSalt);
                const suggested = suggestDistinctVisualDNA(
                  props,
                  resolvedScriptForDna,
                  [resolvedDna.layout],
                  [resolvedDna.lightingGobo],
                  dnaSalt
                );
                onUpdateProps({
                  ...props,
                  visualDNA: suggested,
                });
              }}
              className="px-3 py-1.5 rounded-xl bg-tea-ink text-tea-paper text-[11px] font-semibold hover:bg-tea-accent transition flex items-center gap-1.5 shrink-0"
              title="Sinh ngẫu nhiên có kiểm soát 1 tổ hợp Visual DNA khác với cấu hình hiện tại (giữ nguyên Ràng buộc B.3)"
            >
              <Dices className="w-3.5 h-3.5" /> Đảo DNA Khác
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-tea-paper/80 p-1 border border-tea-border">
            {(
              [
                {
                  id: 'AUTO' as VisualDNAMode,
                  label: '🎲 Tự động Seed',
                },
                {
                  id: 'CUSTOM' as VisualDNAMode,
                  label: '🎛️ Chỉnh tay 4 Trục',
                },
                {
                  id: 'LEGACY_LOCK' as VisualDNAMode,
                  label: '🔒 Khóa nguyên bản',
                },
              ]
            ).map((modeOpt) => {
              const active = activeDnaMode === modeOpt.id;
              return (
                <button
                  key={modeOpt.id}
                  type="button"
                  onClick={() => {
                    if (modeOpt.id === 'AUTO') {
                      onUpdateProps({
                        ...props,
                        visualDNA: {
                          mode: 'AUTO',
                          forceSolidStyle: true,
                        },
                      });
                    } else if (modeOpt.id === 'CUSTOM') {
                      applyCustomDnaPatch({});
                    } else {
                      onUpdateProps({
                        ...props,
                        visualDNA: {
                          mode: 'LEGACY_LOCK',
                        },
                      });
                    }
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1 ${
                    active
                      ? 'bg-tea-ink text-tea-paper shadow-2xs'
                      : 'text-tea-muted hover:text-tea-ink'
                  }`}
                >
                  {modeOpt.id === 'LEGACY_LOCK' && (
                    <Lock className="w-3 h-3 shrink-0" />
                  )}
                  <span className="truncate">{modeOpt.label}</span>
                </button>
              );
            })}
          </div>

          {resolvedDna.downgradedAsymmetricThird && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Ràng buộc B.3: Cảnh có {asymmetricGuard.actorCount} nhân vật cách xa (
                {asymmetricGuard.actorSpanX}px) nên bố cục{' '}
                <code>ASYMMETRIC_THIRD</code> đã tự chuyển về{' '}
                <code>WINDOW_FRAME</code> để tránh nhân vật bị thu nhỏ li ti. Bấm{' '}
                <strong>1/3 Độc bản</strong> hoặc bật <strong>Cận đạo cụ (MACRO_PROP)</strong> nếu muốn ép khung 1/3.
              </span>
            </div>
          )}

          <div
            className={`space-y-3 transition-opacity ${
              resolvedDna.isLegacyLocked ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {/* Trục 1: Bố cục Khung (Layout Variant) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-tea-ink">
                  Trục 1 · Bố cục khung (Safe Đa Kênh · Chống trùng pHash)
                </span>
                <span className="font-mono text-[10px] text-tea-muted">
                  Line Đỏ Chu Sa dọc theo chữ
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      id: 'CLASSIC_TOP_STAGE' as LayoutVariant,
                      title: 'Cổ điển',
                      sub: 'Tranh trên · Chữ dưới',
                    },
                    {
                      id: 'SKY_QUOTE_BOTTOM_STAGE' as LayoutVariant,
                      title: 'Chân mây',
                      sub: 'Chữ trên · Tranh dưới',
                    },
                    {
                      id: 'WINDOW_FRAME' as LayoutVariant,
                      title: 'Cửa sổ Á Đông',
                      sub: 'Khung vòm tĩnh tại',
                    },
                    {
                      id: 'ASYMMETRIC_THIRD' as LayoutVariant,
                      title: '1/3 Độc bản',
                      sub: asymmetricGuard.allowed
                        ? 'Khung lệch 1/3 gọn'
                        : 'Kèm Cận MACRO_PROP',
                    },
                  ]
                ).map((item) => {
                  const active = resolvedDna.layout === item.id;
                  const needsMacroForB3 =
                    item.id === 'ASYMMETRIC_THIRD' && !asymmetricGuard.allowed;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        applyCustomDnaPatch(
                          needsMacroForB3
                            ? {
                                layout: 'ASYMMETRIC_THIRD',
                                shotMode: 'MACRO_PROP',
                              }
                            : { layout: item.id }
                        )
                      }
                      title={
                        needsMacroForB3
                          ? `Cảnh có ${asymmetricGuard.actorCount} nhân vật cách ${asymmetricGuard.actorSpanX}px — bấm sẽ tự bật kèm MACRO_PROP theo Ràng buộc B.3`
                          : item.sub
                      }
                      className={`p-2 rounded-xl border text-left transition ${
                        active
                          ? 'border-tea-accent bg-tea-accent/10 ring-1 ring-tea-accent/25'
                          : 'border-tea-border bg-white hover:border-tea-accent/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-tea-ink truncate">
                          {item.title}
                        </span>
                        {needsMacroForB3 && (
                          <span className="px-1 rounded bg-amber-500/15 text-amber-800 text-[9px] font-mono shrink-0">
                            B.3
                          </span>
                        )}
                      </div>
                      <div className="text-[9.5px] text-tea-muted truncate mt-0.5">
                        {item.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trục 2: Ánh sáng Gobo (Gradient thuần 60fps - B.2) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-tea-ink">
                Trục 2 · Ánh sáng Gobo (Gradient mượt 60fps · Zero-Blur)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'NONE' as LightingGobo, label: 'Phẳng tịnh' },
                    { id: 'FOLIAGE_DAPPLE' as LightingGobo, label: '🍃 Bóng lá' },
                    { id: 'WINDOW_SLATS' as LightingGobo, label: '🪟 Nan cửa' },
                    { id: 'WARM_LANTERN' as LightingGobo, label: '🏮 Đèn lồng' },
                    { id: 'PORCH_MIST' as LightingGobo, label: '🌫️ Sương hiên' },
                  ]
                ).map((g) => {
                  const active = resolvedDna.lightingGobo === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        applyCustomDnaPatch({ lightingGobo: g.id })
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        active
                          ? 'border-tea-accent bg-tea-accent text-white'
                          : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trục 3 & Trục 4: Góc quay, Mảng đặc & Cú máy Pivot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-tea-border/60">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-tea-ink">
                  Trục 3 · Góc quay &amp; Nét nhân vật
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'SOLID_SCENE' as ShotMode, label: 'Toàn cảnh' },
                      { id: 'BRUSH_DRAW' as ShotMode, label: 'Vẽ nét Hồi I' },
                      { id: 'MACRO_PROP' as ShotMode, label: 'Cận đạo cụ' },
                    ]
                  ).map((sh) => {
                    const active = resolvedDna.shotMode === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() =>
                          applyCustomDnaPatch({ shotMode: sh.id })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition ${
                          active
                            ? 'border-tea-ink bg-tea-ink text-tea-paper'
                            : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
                        }`}
                      >
                        {sh.label}
                      </button>
                    );
                  })}
                </div>
                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-[11px] text-tea-ink">
                  <input
                    type="checkbox"
                    checked={resolvedDna.forceSolidStyle}
                    onChange={(e) =>
                      applyCustomDnaPatch({
                        forceSolidStyle: e.target.checked,
                      })
                    }
                    className="accent-tea-accent rounded"
                  />
                  <span>Ưu tiên Mảng Đặc (Solid Silhouette) nổi khối</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-tea-ink">
                    Trục 4 · Cú máy Pivot &amp; Chân trời
                  </span>
                  <span className="font-mono text-[10.5px] font-bold text-tea-accent">
                    {resolvedDna.horizonOffsetPx >= 0
                      ? `+${resolvedDna.horizonOffsetPx}`
                      : resolvedDna.horizonOffsetPx}
                    px
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      {
                        id: 'PARALLAX_DRIFT' as PivotMechanic,
                        label: 'Trượt sâu',
                      },
                      {
                        id: 'PULLBACK_REVEAL' as PivotMechanic,
                        label: 'Kéo rộng',
                      },
                      {
                        id: 'ACCENT_PUSH_IN' as PivotMechanic,
                        label: 'Đẩy cận',
                      },
                      {
                        id: 'SPOTLIGHT_DIM' as PivotMechanic,
                        label: 'Tụ sáng',
                      },
                    ]
                  ).map((pm) => {
                    const active = resolvedDna.pivotMechanic === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() =>
                          applyCustomDnaPatch({ pivotMechanic: pm.id })
                        }
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border transition ${
                          active
                            ? 'border-tea-accent bg-tea-accent text-white'
                            : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
                        }`}
                      >
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="range"
                    min={-24}
                    max={24}
                    step={2}
                    value={resolvedDna.horizonOffsetPx}
                    onChange={(e) =>
                      applyCustomDnaPatch({
                        horizonOffsetPx: Number(e.target.value),
                      })
                    }
                    className="flex-1 accent-tea-accent"
                  />
                  <button
                    type="button"
                    onClick={() => applyCustomDnaPatch({ horizonOffsetPx: 0 })}
                    className="px-1.5 py-0.5 rounded bg-tea-paper border border-tea-border text-[9.5px] font-mono text-tea-muted hover:text-tea-ink"
                  >
                    0px
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white/75 border border-tea-border space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-tea-ink">
                Thời lượng &amp; Phá chữ ký 15.0s (`{(sync.durationInFrames / sync.fps).toFixed(2)}s · {sync.durationInFrames} frames`)
              </div>
              <div className="text-[11px] text-tea-muted">
                Tự động giãn theo trọng số âm tiết từng nhịp (4 dải 8.5–24.0s, né mốc cứng 15.0s) và giữ đủ khoảng lắng hậu vị + vòng lặp liền mạch
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-tea-border bg-tea-paper p-0.5 text-[11px] font-semibold shrink-0">
              {(
                [
                  { id: 'AUTO_SEED' as DurationMode, label: '🎲 Đàn hồi (8.5–24s)' },
                  { id: 'FIXED' as DurationMode, label: '📌 Cố định' },
                ]
              ).map((dm) => {
                const active = (props.durationMode ?? 'FIXED') === dm.id;
                return (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() =>
                      onUpdateProps({
                        ...props,
                        durationMode: dm.id,
                      })
                    }
                    className={`px-2.5 py-1 rounded-md transition ${
                      active
                        ? 'bg-tea-ink text-tea-paper shadow-2xs'
                        : 'text-tea-muted hover:text-tea-ink'
                    }`}
                  >
                    {dm.label}
                  </button>
                );
              })}
            </div>
          </div>

          {props.durationMode !== 'AUTO_SEED' && (
            <div className="flex items-center justify-end gap-3 pt-1.5 border-t border-tea-border/50">
              <span className="text-[11px] text-tea-muted">Thời lượng cố định:</span>
              <input
                type="range"
                min={8.5}
                max={24}
                step={0.5}
                value={props.targetDurationSeconds ?? 15}
                onChange={(e) =>
                  onUpdateProps({
                    ...props,
                    durationMode: 'FIXED',
                    targetDurationSeconds: Number(e.target.value),
                  })
                }
                className="w-32 accent-tea-accent"
              />
              <span className="w-14 text-right font-mono text-xs font-bold text-tea-accent">
                {props.targetDurationSeconds ?? 15}s
              </span>
            </div>
          )}
        </div>

        {/* Kiến trúc Âm thanh 3 Chế Độ (Siêu nhẹ Pivot Accent / Im lặng ghép nhạc TikTok / Foley Đầy đủ) */}
        <div className="p-4 rounded-xl bg-white/85 border border-tea-accent/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-tea-ink flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-tea-accent" />
                Âm Thanh Xuất Video — 3 Chế Độ Tinh Gọn (48 kHz AAC)
              </div>
              <div className="text-[11px] text-tea-muted">
                {props.bgm?.audioMode === 'TIKTOK_SILENT'
                  ? 'Mode 1: Rãnh AAC im lặng siêu nhẹ — ghép 100% nhạc xu hướng trực tiếp trên TikTok/Reels'
                  : props.bgm?.audioMode === 'FOLEY_MASTER'
                    ? `Mode 3: Foley Đầy đủ -14.0 LUFS · Điểm thanh âm tại Pivot (${pivotTimeSec}s)`
                    : `Mode 2 (Mặc định): Nền dither tĩnh -55 dBFS + Đúng 1 tiếng điểm Pivot (${pivotTimeSec}s)`}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/12 text-emerald-800 border border-emerald-500/30">
              {props.bgm?.audioMode ?? 'PIVOT_ACCENT'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'PIVOT_ACCENT' as AudioMode,
                  title: '🎯 Mode 2 · Điểm Pivot',
                  desc: 'Nền -55dBFS + 1 tiếng chạm tại Pivot (Nhẹ & giữ điểm nhấn)',
                },
                {
                  id: 'TIKTOK_SILENT' as AudioMode,
                  title: '🔇 Mode 1 · Im Lặng',
                  desc: 'Chỉ xuất AAC rỗng để lồng 100% nhạc kho TikTok',
                },
                {
                  id: 'FOLEY_MASTER' as AudioMode,
                  title: '🍵 Mode 3 · Foley Đầy Đủ',
                  desc: 'Trọn bộ trà, cọ giấy, mưa & -14 LUFS cho Shorts độc lập',
                },
              ]
            ).map((m) => {
              const curMode: AudioMode = props.bgm?.audioMode ?? 'PIVOT_ACCENT';
              const active = curMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateProps({
                      ...props,
                      bgm: {
                        ...props.bgm,
                        audioMode: m.id,
                        foleyPivotStyle: props.bgm?.foleyPivotStyle ?? 'AUTO',
                      },
                    })
                  }
                  className={`p-2 rounded-xl border text-left transition ${
                    active
                      ? 'border-tea-accent bg-tea-accent/8 ring-1 ring-tea-accent/25'
                      : 'border-tea-border bg-white/70 hover:border-tea-accent/40'
                  }`}
                >
                  <div className="text-[11.5px] font-semibold text-tea-ink">
                    {m.title}
                  </div>
                  <div className="text-[10px] text-tea-muted leading-snug mt-0.5">
                    {m.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {(props.bgm?.audioMode ?? 'PIVOT_ACCENT') !== 'TIKTOK_SILENT' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tea-border/60">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-tea-muted mr-1">
                  Tiếng điểm Hồi II:
                </span>
                {(
                  [
                    { id: 'AUTO' as FoleyPivotStyle, label: 'Tự động theo Mood' },
                    { id: 'TEA_CUP' as FoleyPivotStyle, label: '🍵 Chén sứ khay gỗ' },
                    { id: 'WIND_CHIME' as FoleyPivotStyle, label: '🎐 Chuông đồng trầm' },
                    { id: 'WOOD_SEAL' as FoleyPivotStyle, label: '🟥 Đóng triện gỗ' },
                  ]
                ).map((st) => {
                  const cur = props.bgm?.foleyPivotStyle ?? 'AUTO';
                  const active = cur === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        onUpdateProps({
                          ...props,
                          bgm: {
                            ...props.bgm,
                            audioMode: props.bgm?.audioMode ?? 'PIVOT_ACCENT',
                            foleyPivotStyle: st.id,
                          },
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        active
                          ? 'border-tea-accent bg-tea-accent text-white'
                          : 'border-tea-border bg-white text-tea-ink hover:border-tea-accent'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleFoleyPivotPreview}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition ${
                  isPreviewingFoley
                    ? 'bg-tea-accent text-white'
                    : 'bg-tea-ink text-tea-paper hover:bg-tea-accent'
                }`}
                title="Nghe thử âm thanh quanh giây Pivot theo chế độ đang chọn"
              >
                {isPreviewingFoley ? (
                  <>
                    <Square className="w-3 h-3 fill-current" /> Dừng Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Nghe thử quanh Pivot
                  </>
                )}
              </button>
            </div>
          )}

          <div className="text-[10.5px] text-tea-muted bg-tea-bg/45 rounded-lg px-2.5 py-1.5 border border-tea-border/60">
            Xuất MP4 Constrained CRF (~2.5–4.0 MB, sạch metadata `Lavf`). Chế độ <strong>Mode 2 (Pivot Accent)</strong> giữ 1 nhịp chạm Đỏ Chu Sa rõ nét ngay cả khi lót nhạc kho TikTok/Reels.
          </div>

          {/* TQ24: Chọn file nhạc nền tuỳ chọn (Shorts / Reels — mặc định TẮT) */}
          <div
            data-testid="bgm-music-panel"
            className="pt-2.5 border-t border-tea-border/70 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-tea-ink">
                <Music className="w-3.5 h-3.5 text-tea-accent" />
                Nhạc nền tuỳ chọn (YouTube Shorts · Instagram · mặc định TẮT)
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  ref={musicUploadInputRef}
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp4,audio/x-m4a"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingMusic(true);
                    setMusicError(null);
                    try {
                      const res = await studioApi.uploadMusicTrack(file);
                      setMusicTracks(res.tracks);
                      applyBgmChoiceToCup(
                        resolveDefaultsForSelectedTrack(res.track.fileName)
                      );
                    } catch (err) {
                      setMusicError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setUploadingMusic(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingMusic}
                  onClick={() => musicUploadInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-tea-border bg-white text-[11px] font-semibold text-tea-ink hover:border-tea-accent flex items-center gap-1 disabled:opacity-50"
                >
                  {uploadingMusic ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Upload className="w-3 h-3" />
                  )}
                  Tải file lên
                </button>
                <button
                  type="button"
                  data-testid="bgm-refresh-btn"
                  disabled={loadingMusicTracks}
                  onClick={() => void refreshMusicTracks()}
                  className="p-1.5 rounded-lg border border-tea-border bg-white text-tea-muted hover:text-tea-ink"
                  title="Quét lại thư mục nhac-nen/"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${loadingMusicTracks ? 'animate-spin' : ''}`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                data-testid="bgm-track-select"
                value={props.bgm?.trackFile ?? ''}
                onChange={(e) => {
                  const chosen = e.target.value;
                  if (!chosen) {
                    clearCupBgmTrackOnly();
                    return;
                  }
                  applyBgmChoiceToCup(resolveDefaultsForSelectedTrack(chosen));
                }}
                className="flex-1 min-w-[220px] text-xs px-2.5 py-1.5 rounded-lg border border-tea-border bg-white text-tea-ink focus:outline-none focus:border-tea-accent"
              >
                <option value="">-- Không dùng nhạc (mặc định sạch TikTok) --</option>
                {musicTracks.map((t) => (
                  <option key={t.fileName} value={t.fileName}>
                    {t.fileName} (
                    {t.durationSec !== null ? `${t.durationSec.toFixed(1)}s` : '?s'})
                  </option>
                ))}
                {props.bgm?.trackFile &&
                  !musicTracks.some((t) => t.fileName === props.bgm?.trackFile) && (
                    <option value={props.bgm.trackFile}>
                      {props.bgm.trackFile} (chưa thấy trong nhac-nen/)
                    </option>
                  )}
              </select>

              {props.bgm?.trackFile && (
                <button
                  type="button"
                  data-testid="bgm-track-clear"
                  onClick={clearCupBgmTrackOnly}
                  className="px-2.5 py-1.5 rounded-lg border border-tea-border bg-tea-bg/60 text-[11px] font-semibold text-tea-ink hover:bg-tea-edge"
                >
                  Không dùng nhạc
                </button>
              )}
            </div>

            {lastBgmChoice && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  data-testid="bgm-auto-reuse-label"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-tea-ink cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    data-testid="bgm-auto-reuse-checkbox"
                    checked={autoReuseBgm}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAutoReuseBgm(next);
                      writeAutoReuseBgm(next);
                    }}
                    className="accent-tea-accent rounded cursor-pointer"
                  />
                  <span>Tự dùng nhạc lần trước cho Chén mới</span>
                </label>

                {!props.bgm?.trackFile &&
                  musicTracks.some((t) => t.fileName === lastBgmChoice.trackFile) && (
                    <button
                      type="button"
                      data-testid="bgm-reuse-last"
                      onClick={() => applyBgmChoiceToCup(lastBgmChoice, false)}
                      className="px-2.5 py-1 rounded-lg border border-tea-accent/40 bg-tea-accent/5 text-[11px] font-semibold text-tea-ink hover:bg-tea-accent/15 hover:border-tea-accent transition-colors"
                      title="Áp dụng lại lựa chọn nhạc nền cuối cùng của bạn cho Chén này"
                    >
                      Dùng lại: {lastBgmChoice.trackFile} · {lastBgmChoice.trackMode}
                      {lastBgmChoice.trackStartSec > 0
                        ? ` · ${lastBgmChoice.trackStartSec}s`
                        : ''}{' '}
                      · {lastBgmChoice.trackGainDb} dB
                    </button>
                  )}
              </div>
            )}

            {props.bgm?.trackFile && (() => {
              const activeTrackFile = props.bgm.trackFile;
              const curTrackMeta = musicTracks.find(
                (t) => t.fileName === activeTrackFile
              );
              const curStart = props.bgm?.trackStartSec ?? 0;
              const curGain = props.bgm?.trackGainDb ?? -18;
              const curTrackMode = props.bgm?.trackMode ?? 'MIX';
              const availDur =
                curTrackMeta?.durationSec !== null &&
                curTrackMeta?.durationSec !== undefined
                  ? curTrackMeta.durationSec - curStart
                  : null;
              const isShort = availDur !== null && availDur < totalDurSec - 0.05;
              const isAutoApplied = Boolean(autoAppliedCupIds[cup.id]);

              return (
                <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-500/30 space-y-2 text-[11px]">
                  {isAutoApplied && (
                    <div
                      data-testid="bgm-auto-applied-note"
                      className="text-[10.5px] font-semibold text-amber-900 bg-amber-200/50 border border-amber-500/30 rounded px-2 py-0.5"
                    >
                      tự áp từ lần trước · bấm "Không dùng nhạc" để gỡ
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-tea-muted">Chế độ:</span>
                      {(['MIX', 'ONLY'] as const).map((tm) => (
                        <button
                          key={tm}
                          type="button"
                          data-testid={`bgm-mode-${tm}`}
                          onClick={() =>
                            applyBgmChoiceToCup({
                              trackFile: activeTrackFile,
                              trackStartSec: curStart,
                              trackGainDb: curGain,
                              trackMode: tm,
                            })
                          }
                          className={`px-2 py-0.5 rounded-md font-semibold border ${
                            curTrackMode === tm
                              ? 'border-tea-accent bg-tea-accent text-white'
                              : 'border-tea-border bg-white text-tea-ink'
                          }`}
                        >
                          {tm === 'MIX' ? 'MIX (Nhạc + Foley)' : 'ONLY (Chỉ nhạc)'}
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center gap-1.5 text-tea-ink">
                      <span className="font-semibold text-tea-muted">Bắt đầu (s):</span>
                      <input
                        data-testid="bgm-start-input"
                        type="number"
                        min={0}
                        step={0.5}
                        value={curStart}
                        onChange={(e) =>
                          applyBgmChoiceToCup({
                            trackFile: activeTrackFile,
                            trackStartSec: Math.max(
                              0,
                              Number.parseFloat(e.target.value) || 0
                            ),
                            trackGainDb: curGain,
                            trackMode: curTrackMode,
                          })
                        }
                        className="w-16 px-1.5 py-0.5 rounded border border-tea-border bg-white text-xs font-mono"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-tea-muted shrink-0">
                      Âm lượng nhạc:
                    </span>
                    <input
                      data-testid="bgm-gain-input"
                      type="range"
                      min={-36}
                      max={0}
                      step={1}
                      value={curGain}
                      onChange={(e) =>
                        applyBgmChoiceToCup({
                          trackFile: activeTrackFile,
                          trackStartSec: curStart,
                          trackGainDb: Number(e.target.value),
                          trackMode: curTrackMode,
                        })
                      }
                      className="flex-1 accent-tea-accent"
                    />
                    <span className="w-14 text-right font-mono font-semibold text-tea-ink">
                      {curGain} dB
                    </span>
                  </div>

                  <div className="text-[10.5px] text-tea-muted flex flex-wrap items-center justify-between gap-1">
                    <span>
                      Xuất riêng ra <code>(nhac).mp4</code> (192k AAC · fade vào 0.4s / ra 1.2s, không đè bản sạch).
                    </span>
                    {isShort && availDur !== null && (
                      <span className="text-red-700 font-semibold">
                        ⚠️ Thiếu độ dài ({availDur.toFixed(1)}s &lt; {totalDurSec.toFixed(1)}s cần)!
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {musicError && (
              <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
                {musicError}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};
