import { stripInlineMarkdown, TimelineSyncResult } from '../engine/timelineSync';
import { ResolvedVisualDNA } from '../engine/visualDnaResolver';
import { VideoInputProps } from '../schemas/videoSchema';
import { isLegacyStageScript } from '../stage/legacySceneIds';
import { getActorWorldBBox, getPropWorldBBox } from '../stage/stageGeometry';
import { StageScript } from '../stage/stageScriptSchema';
import { getTerrainPoint } from '../stage/terrainSystem';
import { evaluateStageScriptAtFrame } from '../stage/trackCompiler';
import { LAYOUT_TOKENS, THEME_PALETTES } from './palettes';
import { QuoteFontId } from './paperLibrary';

export type CoverStyleId = 'nhan' | 'lon' | 'sach';
export const DEFAULT_COVER_STYLE: CoverStyleId = 'nhan';

export function normalizeCoverStyle(raw?: unknown): CoverStyleId {
  if (raw === 'lon') return 'lon';
  if (raw === 'sach') return 'sach';
  return 'nhan';
}

/**
 * TQ50: Chọn kiểu bìa mặc định theo nền giấy của lần xuất.
 * - Nền `ts:b1` -> `'sach'` (bỏ khung, tên lớn, phụ đề cú lật, số chén).
 * - Mọi nền khác -> `'nhan'` (giữ nguyên như cũ).
 */
export function resolveDefaultCoverStyleForTexture(
  paperTexture?: string | null
): CoverStyleId {
  const norm = (paperTexture ?? '').trim().toLowerCase();
  return norm === 'ts:b1' ? 'sach' : DEFAULT_COVER_STYLE;
}

export const COVER_LAYOUT = {
  canvasWidth: 1080,
  canvasHeight: 1920,
  /** Vùng an toàn chuẩn (tương ứng cắt 3:4 profile TikTok) */
  safeZone34: {
    left: 34,
    right: 1046,
    top: 240,
    bottom: 1680,
  },
  /** Vùng an toàn chặt hơn (nếu lưới cắt 1:1) — lưu biến sẵn để kiểm chiếu */
  safeZone11: {
    left: 34,
    right: 1046,
    top: 420,
    bottom: 1500,
  },
  /** Kẹp ngang riêng cho cụm hình cảnh để rộng thoáng cho cả tiêu đề */
  stageClampX: {
    left: 60,
    right: 1020,
  },
  stageCenterY: 740,
  stageTargetScale: 1.42,
  stageMinScale: 1.0,
  stageMaxScale: 1.5,
  cupLabel: {
    fontSize: 56,
    fontWeight: 600,
    letterSpacing: '0.18em',
    dotSize: 13,
    gapBelowStage: 42,
    height: 66,
  },
  title: {
    maxFontSize: 132,
    minFontSize: 88,
    fontStep: 2,
    maxLines: 2,
    lineHeight: 1.16,
    maxWidth: 960,
    gapBelowCupLabel: 22,
  },
} as const;

/**
 * TQ26: Hằng số cố định cho kiểu bìa mặc định "nhãn hộp trà" (`coverStyle = 'nhan'`).
 */
export const COVER_NHAN_LAYOUT = {
  frame: {
    left: 80,
    right: 1000,
    top: 470,
    bottom: 1450,
    width: 920,
    height: 980,
    outerStroke: 3,
    innerInset: 16,
    innerStroke: 1,
    lightInk: '#3C342E',
  },
  cupLabel: {
    fontSize: 36,
    fontWeight: 300,
    letterSpacing: '0.24em',
    centerY: 566,
    height: 46,
  },
  stageWindow: {
    left: 120,
    right: 960,
    top: 640,
    bottom: 985,
    width: 840,
    height: 345,
    footTargetY: 960,
    bottomPadding: 8,
    maxContentWidth: 800,
    minScale: 0.5,
    maxScale: 1.42,
  },
  title: {
    singleLineFontSize: 68,
    singleLineCenterY: 1115,
    twoLineStartFontSize: 62,
    twoLineCenterYs: [1081, 1149] as const,
    minFontSize: 50,
    fontStep: 2,
    fontWeight: 400,
    letterSpacing: '0.05em',
    letterSpacingEm: 0.05,
    lineHeight: 1.14,
    maxWidth: 800,
  },
  divider: {
    y: 1300,
    left: 450,
    right: 630,
    width: 180,
    height: 2,
  },
  brand: {
    fontSize: 22,
    fontWeight: 300,
    letterSpacing: '0.40em',
    centerY: 1355,
    dotDiameter: 10,
    dotGap: 12,
  },
  minContrastRatio: 4.5,
} as const;

/**
 * TQ50: Hằng số cố định cho kiểu bìa "sách" (`coverStyle = 'sach'`, dùng cho nền `ts:b1`).
 */
export const COVER_SACH_LAYOUT = {
  header: {
    centerY: 566,
    fontSize: 22,
    fontWeight: 300,
    letterSpacing: '0.40em',
    dotDiameter: 10,
    dotGap: 10,
  },
  stageWindow: COVER_NHAN_LAYOUT.stageWindow,
  title: {
    singleLineFontSize: 80,
    singleLineBaselineY: 1120,
    twoLineStartFontSize: 66,
    twoLineBaselineYs: [1100, 1170] as const,
    minFontSize: 52,
    fontStep: 2,
    fontWeight: 500,
    letterSpacing: '0.075em',
    letterSpacingEm: 0.075,
    lineHeight: 1.06,
    maxWidth: 760,
  },
  subtitle: {
    startFontSize: 29,
    minFontSize: 24,
    fontStep: 1,
    fontWeight: 400,
    maxWidth: 760,
    gapBelowTitleBaseline: 60,
    twoLineStepY: 34,
  },
  cupNumber: {
    fontSize: 96,
    fontWeight: 400,
    gapBelowPrevBaseline: 130,
    ruleWidth: 80,
    ruleHeight: 1.5,
    ruleGap: 40,
  },
  minContrastRatio: 4.5,
} as const;

export interface RectBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface CoverFrameResolution {
  frame: number;
  pivotFrame: number;
  isAfterPivot: boolean;
  warnings: string[];
}

export interface CoverTitleLayoutResult {
  lines: string[];
  fontSize: number;
  lineHeightPx: number;
  maxLineWidthPx: number;
  blockHeightPx: number;
  overflowedFloor: boolean;
}

export interface CoverStageOverride {
  scale: number;
  pxPerUnit: number;
  containerLeft: number;
  containerTop: number;
  containerWidth: number;
  containerHeight: number;
  worldBBox: RectBBox;
  screenBBox: RectBBox;
  clipWindow?: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  footScreenY?: number;
}

export interface ComputedCoverLayout {
  style: CoverStyleId;
  canvasWidth: number;
  canvasHeight: number;
  issueNumber: string;
  titleText: string;
  brandText: string;
  footScreenY?: number;
  stageLiftDeltaPx?: number;
  depthBelowFootPx?: number;
  nhanFrame?: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
    outerStroke: number;
    innerInset: number;
    innerStroke: number;
  };
  divider?: {
    left: number;
    right: number;
    y: number;
    width: number;
    height: number;
  };
  brand?: {
    text: string;
    centerY: number;
    fontSize: number;
    dotDiameter: number;
    dotGap: number;
  };
  /** TQ50: Phụ đề là câu lật cho kiểu bìa `'sach'` (rỗng nếu Chén không có câu lật) */
  subtitle?: {
    text: string;
    lines: string[];
    fontSize: number;
    baselineYs: number[];
    maxLineWidthPx: number;
    bbox: RectBBox;
  };
  /** TQ50: Số chén lớn (`21`) kèm 2 gạch ngang hai bên cho kiểu bìa `'sach'` */
  cupNumberBlock?: {
    text: string;
    fontSize: number;
    baselineY: number;
    ruleWidth: number;
    ruleHeight: number;
    ruleGap: number;
    bbox: RectBBox;
  };
  stage: CoverStageOverride;
  cupLabel: {
    text: string;
    top: number;
    left: number;
    width: number;
    height: number;
    fontSize: number;
    centerY?: number;
    bbox: RectBBox;
  };
  title: {
    lines: string[];
    top: number;
    left: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeightPx: number;
    maxLineWidthPx: number;
    overflowedFloor: boolean;
    lineCenterYs?: number[];
    lineBaselineYs?: number[];
    bbox: RectBBox;
  };
  safeZone34: typeof COVER_LAYOUT.safeZone34;
  safeZone11: typeof COVER_LAYOUT.safeZone11;
}

export interface CoverValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function resolveCoverFrame(
  props: VideoInputProps,
  sync: TimelineSyncResult
): CoverFrameResolution {
  const warnings: string[] = [];
  let frame = sync.recommendedCoverFrame;

  if (typeof props.coverFrame === 'number' && Number.isFinite(props.coverFrame)) {
    // Giá trị <= 25 được hiểu là giây; lớn hơn là chỉ số frame
    const rawFrame =
      props.coverFrame <= 25
        ? Math.round(props.coverFrame * sync.fps)
        : Math.round(props.coverFrame);
    frame = Math.max(0, Math.min(sync.durationInFrames - 1, rawFrame));
  }

  const isAfterPivot = frame >= sync.pivotFrame;
  if (isAfterPivot) {
    warnings.push(
      `coverFrame (${frame}f / ${(frame / sync.fps).toFixed(2)}s) nằm tại hoặc sau pivotFrame (${sync.pivotFrame}f) — có thể lộ chuyển động chốt.`
    );
  }

  return {
    frame,
    pivotFrame: sync.pivotFrame,
    isAfterPivot,
    warnings,
  };
}

export function estimateCoverTextWidthPx(
  text: string,
  fontSize: number,
  fontId: QuoteFontId = 'cu',
  letterSpacingEm = 0,
  fontWeight = 500
): number {
  const factor = fontId === 'may' ? 1.12 : fontId === 'bvp' ? 1.03 : 1.0;
  // Trọng 300 mảnh hơn ~6% và trọng 400 mảnh hơn ~3.5% so với trọng 500/600
  const weightFactor = fontWeight <= 300 ? 0.94 : fontWeight <= 400 ? 0.965 : 1.0;
  let w = 0;
  const chars = Array.from(String(text));
  for (const ch of chars) {
    if (ch === ' ') w += fontSize * 0.28;
    else if ('iIlj1!|.,:;'.includes(ch)) w += fontSize * 0.30;
    else if ('ft r'.includes(ch)) w += fontSize * 0.42;
    else if ('mMwW'.includes(ch)) w += fontSize * 0.84;
    else if ('ÔƠƯÂÊĐĂ'.includes(ch)) w += fontSize * 0.76;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) w += fontSize * 0.70;
    else w += fontSize * 0.56;
  }
  const trackingPx =
    letterSpacingEm > 0 && chars.length > 1
      ? (chars.length - 1) * letterSpacingEm * fontSize
      : 0;
  return w * factor * weightFactor + trackingPx;
}

/**
 * TQ50: Trích phụ đề = đúng đoạn chữ đỏ/pivot của câu thơ mà video đang tô đỏ.
 * Bỏ ký hiệu nhịp (`/` `+`), markdown `*`, giữ nguyên chữ thường như trong thơ, bỏ dấu chấm cuối.
 */
export function extractCoverPivotSubtitle(
  props: Pick<VideoInputProps, 'segments' | 'pivotWord'>,
  sync?: TimelineSyncResult
): string {
  let raw = '';
  if (sync?.segmentTimings) {
    const pivSeg = sync.segmentTimings.find(
      (s) =>
        s.containsPivot &&
        s.pivotCharStartIndex >= 0 &&
        s.pivotCharEndIndex > s.pivotCharStartIndex
    );
    if (pivSeg) {
      const cleanLine = stripInlineMarkdown(pivSeg.text);
      raw = cleanLine.slice(pivSeg.pivotCharStartIndex, pivSeg.pivotCharEndIndex);
    }
  }
  if (!raw && typeof props.pivotWord === 'string') {
    raw = stripInlineMarkdown(props.pivotWord);
  }
  return raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '')
    .trim();
}

/**
 * TQ50: Chia dòng tiêu đề kiểu sách (UPPERCASE Noto Serif 500, tracking 0.075em, maxWidth 760):
 * - 1 dòng 80px baseline 1120; 2 dòng 66px (baseline 1100/1170) co dần tới sàn 52px.
 */
export function layoutSachTitleLines(
  rawTitle: string,
  fontId: QuoteFontId = 'cu'
): CoverTitleLayoutResult {
  const upperTitle = String(rawTitle ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleUpperCase('vi');
  const {
    singleLineFontSize,
    twoLineStartFontSize,
    minFontSize,
    fontStep,
    fontWeight,
    letterSpacingEm,
    lineHeight,
    maxWidth,
  } = COVER_SACH_LAYOUT.title;

  if (!upperTitle) {
    const lh = Math.round(singleLineFontSize * lineHeight);
    return {
      lines: [],
      fontSize: singleLineFontSize,
      lineHeightPx: lh,
      maxLineWidthPx: 0,
      blockHeightPx: 0,
      overflowedFloor: false,
    };
  }

  const singleW = estimateCoverTextWidthPx(
    upperTitle,
    singleLineFontSize,
    fontId,
    letterSpacingEm,
    fontWeight
  );
  if (singleW <= maxWidth) {
    const lh = Math.round(singleLineFontSize * lineHeight);
    return {
      lines: [upperTitle],
      fontSize: singleLineFontSize,
      lineHeightPx: lh,
      maxLineWidthPx: Number(singleW.toFixed(1)),
      blockHeightPx: lh,
      overflowedFloor: false,
    };
  }

  const words = upperTitle.split(' ').filter(Boolean);
  const splitBalanced = (fs: number): { lines: string[]; maxWidthPx: number } => {
    if (words.length <= 1) {
      return {
        lines: [upperTitle],
        maxWidthPx: estimateCoverTextWidthPx(
          upperTitle,
          fs,
          fontId,
          letterSpacingEm,
          fontWeight
        ),
      };
    }
    let bestIdx = 1;
    let bestScore = Infinity;
    let bestMaxW = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = estimateCoverTextWidthPx(l1, fs, fontId, letterSpacingEm, fontWeight);
      const w2 = estimateCoverTextWidthPx(l2, fs, fontId, letterSpacingEm, fontWeight);
      const maxW = Math.max(w1, w2);
      const score = maxW + Math.abs(w1 - w2) * 0.12;
      if (score < bestScore) {
        bestScore = score;
        bestMaxW = maxW;
        bestIdx = i;
      }
    }
    return {
      lines: [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')],
      maxWidthPx: bestMaxW,
    };
  };

  const twoLineGapY =
    COVER_SACH_LAYOUT.title.twoLineBaselineYs[1] -
    COVER_SACH_LAYOUT.title.twoLineBaselineYs[0];

  for (let fs = twoLineStartFontSize; fs >= minFontSize; fs -= fontStep) {
    const split = splitBalanced(fs);
    if (split.maxWidthPx <= maxWidth) {
      const lh = Math.round(fs * lineHeight);
      return {
        lines: split.lines,
        fontSize: fs,
        lineHeightPx: lh,
        maxLineWidthPx: Number(split.maxWidthPx.toFixed(1)),
        blockHeightPx: split.lines.length > 1 ? twoLineGapY + lh : lh,
        overflowedFloor: false,
      };
    }
  }

  const floorSplit = splitBalanced(minFontSize);
  const lh = Math.round(minFontSize * lineHeight);
  return {
    lines: floorSplit.lines,
    fontSize: minFontSize,
    lineHeightPx: lh,
    maxLineWidthPx: Number(floorSplit.maxWidthPx.toFixed(1)),
    blockHeightPx: floorSplit.lines.length > 1 ? twoLineGapY + lh : lh,
    overflowedFloor: floorSplit.maxWidthPx > maxWidth,
  };
}

/**
 * TQ50: Bố trí phụ đề câu lật (Literata 400 29px, maxWidth 760):
 * - Nếu quá 760px: co dần về 24px (1 dòng); nếu vẫn quá thì chia cân 2 dòng ở 24px.
 */
export function layoutSachSubtitleLines(rawSubtitle: string): {
  lines: string[];
  fontSize: number;
  maxLineWidthPx: number;
} {
  const clean = String(rawSubtitle ?? '').replace(/\s+/g, ' ').trim();
  const { startFontSize, minFontSize, fontStep, fontWeight, maxWidth } =
    COVER_SACH_LAYOUT.subtitle;
  if (!clean) {
    return { lines: [], fontSize: startFontSize, maxLineWidthPx: 0 };
  }

  for (let fs = startFontSize; fs >= minFontSize; fs -= fontStep) {
    const w = estimateCoverTextWidthPx(clean, fs, 'sach', 0, fontWeight);
    if (w <= maxWidth) {
      return { lines: [clean], fontSize: fs, maxLineWidthPx: Number(w.toFixed(1)) };
    }
  }

  const words = clean.split(' ').filter(Boolean);
  if (words.length <= 1) {
    const w = estimateCoverTextWidthPx(clean, minFontSize, 'sach', 0, fontWeight);
    return { lines: [clean], fontSize: minFontSize, maxLineWidthPx: Number(w.toFixed(1)) };
  }

  let bestIdx = 1;
  let bestScore = Infinity;
  let bestMaxW = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const w1 = estimateCoverTextWidthPx(l1, minFontSize, 'sach', 0, fontWeight);
    const w2 = estimateCoverTextWidthPx(l2, minFontSize, 'sach', 0, fontWeight);
    const maxW = Math.max(w1, w2);
    const score = maxW + Math.abs(w1 - w2) * 0.15;
    if (score < bestScore) {
      bestScore = score;
      bestMaxW = maxW;
      bestIdx = i;
    }
  }
  return {
    lines: [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')],
    fontSize: minFontSize,
    maxLineWidthPx: Number(bestMaxW.toFixed(1)),
  };
}

/**
 * TQ26 + TQ27 + TQ28: Chia dòng tiêu đề viết hoa theo quy tắc nhãn hộp trà (trọng 400):
 * - Ở 68px vừa <= 800px -> 1 dòng tâm y=1115.
 * - Nếu > 800px -> chia 2 dòng cân ở 62px (tâm 1081 / 1149), co dần về sàn 50px.
 */
export function layoutNhanTitleLines(
  rawTitle: string,
  fontId: QuoteFontId = 'cu'
): CoverTitleLayoutResult {
  const upperTitle = String(rawTitle ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleUpperCase('vi');
  if (!upperTitle) {
    const fallbackLh = Math.round(
      COVER_NHAN_LAYOUT.title.singleLineFontSize * COVER_NHAN_LAYOUT.title.lineHeight
    );
    return {
      lines: [],
      fontSize: COVER_NHAN_LAYOUT.title.singleLineFontSize,
      lineHeightPx: fallbackLh,
      maxLineWidthPx: 0,
      blockHeightPx: 0,
      overflowedFloor: false,
    };
  }

  const {
    singleLineFontSize,
    twoLineStartFontSize,
    minFontSize,
    fontStep,
    fontWeight,
    letterSpacingEm,
    lineHeight,
    maxWidth,
  } = COVER_NHAN_LAYOUT.title;

  const singleW = estimateCoverTextWidthPx(
    upperTitle,
    singleLineFontSize,
    fontId,
    letterSpacingEm,
    fontWeight
  );
  if (singleW <= maxWidth) {
    const lh = Math.round(singleLineFontSize * lineHeight);
    return {
      lines: [upperTitle],
      fontSize: singleLineFontSize,
      lineHeightPx: lh,
      maxLineWidthPx: Number(singleW.toFixed(1)),
      blockHeightPx: lh,
      overflowedFloor: false,
    };
  }

  const words = upperTitle.split(' ').filter(Boolean);
  const splitBalanced = (
    fs: number
  ): { lines: string[]; maxWidthPx: number } => {
    if (words.length <= 1) {
      return {
        lines: [upperTitle],
        maxWidthPx: estimateCoverTextWidthPx(
          upperTitle,
          fs,
          fontId,
          letterSpacingEm,
          fontWeight
        ),
      };
    }
    let bestIdx = 1;
    let bestScore = Infinity;
    let bestMaxW = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = estimateCoverTextWidthPx(l1, fs, fontId, letterSpacingEm, fontWeight);
      const w2 = estimateCoverTextWidthPx(l2, fs, fontId, letterSpacingEm, fontWeight);
      const maxW = Math.max(w1, w2);
      // Ưu tiên bề rộng tối đa nhỏ hơn; đồng thời cân bằng độ dài ký tự hai dòng
      const score = maxW + Math.abs(w1 - w2) * 0.12;
      if (score < bestScore) {
        bestScore = score;
        bestMaxW = maxW;
        bestIdx = i;
      }
    }
    return {
      lines: [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')],
      maxWidthPx: bestMaxW,
    };
  };

  const twoLineGapY =
    COVER_NHAN_LAYOUT.title.twoLineCenterYs[1] -
    COVER_NHAN_LAYOUT.title.twoLineCenterYs[0];

  for (let fs = twoLineStartFontSize; fs >= minFontSize; fs -= fontStep) {
    const split = splitBalanced(fs);
    if (split.maxWidthPx <= maxWidth) {
      const lh = Math.round(fs * lineHeight);
      return {
        lines: split.lines,
        fontSize: fs,
        lineHeightPx: lh,
        maxLineWidthPx: Number(split.maxWidthPx.toFixed(1)),
        blockHeightPx: split.lines.length > 1 ? twoLineGapY + lh : lh,
        overflowedFloor: false,
      };
    }
  }

  const floorSplit = splitBalanced(minFontSize);
  const lh = Math.round(minFontSize * lineHeight);
  return {
    lines: floorSplit.lines,
    fontSize: minFontSize,
    lineHeightPx: lh,
    maxLineWidthPx: Number(floorSplit.maxWidthPx.toFixed(1)),
    blockHeightPx: floorSplit.lines.length > 1 ? twoLineGapY + lh : lh,
    overflowedFloor: floorSplit.maxWidthPx > maxWidth,
  };
}

export function layoutCoverTitleLines(
  rawTitle: string,
  fontId: QuoteFontId = 'cu'
): CoverTitleLayoutResult {
  const cleanTitle = String(rawTitle ?? '').replace(/\s+/g, ' ').trim();
  if (!cleanTitle) {
    return {
      lines: [],
      fontSize: COVER_LAYOUT.title.maxFontSize,
      lineHeightPx: Math.round(
        COVER_LAYOUT.title.maxFontSize * COVER_LAYOUT.title.lineHeight
      ),
      maxLineWidthPx: 0,
      blockHeightPx: 0,
      overflowedFloor: false,
    };
  }

  const words = cleanTitle.split(' ').filter(Boolean);
  const { maxFontSize, minFontSize, fontStep, lineHeight, maxWidth } =
    COVER_LAYOUT.title;

  const findBestTwoLines = (
    fontSize: number
  ): { lines: string[]; maxWidthPx: number } => {
    if (words.length <= 1) {
      const w = estimateCoverTextWidthPx(cleanTitle, fontSize, fontId);
      return { lines: [cleanTitle], maxWidthPx: w };
    }
    let bestSplit = 1;
    let bestMaxW = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = estimateCoverTextWidthPx(l1, fontSize, fontId);
      const w2 = estimateCoverTextWidthPx(l2, fontSize, fontId);
      const maxW = Math.max(w1, w2);
      if (maxW < bestMaxW) {
        bestMaxW = maxW;
        bestSplit = i;
      }
    }
    return {
      lines: [
        words.slice(0, bestSplit).join(' '),
        words.slice(bestSplit).join(' '),
      ],
      maxWidthPx: bestMaxW,
    };
  };

  for (let fs = maxFontSize; fs >= minFontSize; fs -= fontStep) {
    const singleW = estimateCoverTextWidthPx(cleanTitle, fs, fontId);
    if (singleW <= maxWidth) {
      const lineHeightPx = Math.round(fs * lineHeight);
      return {
        lines: [cleanTitle],
        fontSize: fs,
        lineHeightPx,
        maxLineWidthPx: Number(singleW.toFixed(1)),
        blockHeightPx: lineHeightPx,
        overflowedFloor: false,
      };
    }

    if (words.length >= 2) {
      const split = findBestTwoLines(fs);
      if (split.maxWidthPx <= maxWidth) {
        const lineHeightPx = Math.round(fs * lineHeight);
        return {
          lines: split.lines,
          fontSize: fs,
          lineHeightPx,
          maxLineWidthPx: Number(split.maxWidthPx.toFixed(1)),
          blockHeightPx: lineHeightPx * 2,
          overflowedFloor: false,
        };
      }
    }
  }

  // Sàn 88px vẫn tràn ngang
  const floorSplit = findBestTwoLines(minFontSize);
  const lineHeightPx = Math.round(minFontSize * lineHeight);
  return {
    lines: floorSplit.lines,
    fontSize: minFontSize,
    lineHeightPx,
    maxLineWidthPx: Number(floorSplit.maxWidthPx.toFixed(1)),
    blockHeightPx: lineHeightPx * floorSplit.lines.length,
    overflowedFloor: floorSplit.maxWidthPx > maxWidth,
  };
}

export function estimateStageWorldBBoxAtFrame(
  script: StageScript | null,
  frame: number,
  sync: TimelineSyncResult,
  visualDNA: ResolvedVisualDNA
): RectBBox {
  const fallbackBox: RectBBox = { x0: 70, y0: 150, x1: 470, y1: 365 };
  if (!script) return fallbackBox;

  try {
    const compiled = evaluateStageScriptAtFrame(
      script,
      frame,
      sync,
      THEME_PALETTES.MINIMAL_LIGHT,
      visualDNA
    );
    const isAfterPivot = frame >= sync.pivotFrame;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;

    const expand = (b: RectBBox) => {
      x0 = Math.min(x0, b.x0);
      y0 = Math.min(y0, b.y0);
      x1 = Math.max(x1, b.x1);
      y1 = Math.max(y1, b.y1);
    };

    for (const actor of compiled.actors) {
      if (actor.opacity <= 0.03) continue;
      const box = getActorWorldBBox(actor, script.customPropsResolved, isAfterPivot);
      if (box) expand(box);
    }

    for (const prop of compiled.props) {
      if (prop.opacity <= 0.03 || prop.drawProgress <= 0.03) continue;
      if (prop.layer === 'sky') continue;
      const box = getPropWorldBBox(prop, script.customPropsResolved, isAfterPivot);
      if (box) expand(box);
    }

    for (const seg of compiled.terrainSegments) {
      if (seg.opacity <= 0.05) continue;
      const sx0 = Math.max(62, Math.min(seg.startX, seg.endX));
      const sx1 = Math.min(478, Math.max(seg.startX, seg.endX));
      const midY = getTerrainPoint(compiled.terrain, (sx0 + sx1) / 2).y;
      expand({ x0: sx0, y0: midY - 6, x1: sx1, y1: midY + 8 });
    }

    if (!Number.isFinite(x0) || !Number.isFinite(y0)) {
      return fallbackBox;
    }

    // Clip theo đúng STAGE_VIEWBOX ('62 126 416 250') hoặc legacy (20..460)
    const isLegacy = isLegacyStageScript(script, script.sceneId);
    const clipX0 = isLegacy ? 20 : 62;
    const clipX1 = isLegacy ? 520 : 478;
    const clipY0 = isLegacy ? 20 : 126;
    const clipY1 = isLegacy ? 460 : 376;
    const clamped: RectBBox = {
      x0: Math.max(clipX0, Math.min(clipX1 - 40, x0)),
      y0: Math.max(clipY0, Math.min(clipY1 - 40, y0)),
      x1: Math.min(clipX1, Math.max(x0 + 40, x1)),
      y1: Math.min(clipY1, Math.max(y0 + 40, y1)),
    };
    return clamped;
  } catch {
    return fallbackBox;
  }
}

export function estimateStageFootWorldYAtFrame(
  script: StageScript | null,
  frame: number,
  sync: TimelineSyncResult,
  visualDNA: ResolvedVisualDNA
): number {
  const fallbackGroundY = 348;
  if (!script) return fallbackGroundY;

  try {
    const compiled = evaluateStageScriptAtFrame(
      script,
      frame,
      sync,
      THEME_PALETTES.MINIMAL_LIGHT,
      visualDNA
    );
    const visibleActors = compiled.actors.filter((a) => a.opacity > 0.03);
    const primary =
      visibleActors.find((a) => a.id === 'hero') ?? visibleActors[0];
    if (primary && Number.isFinite(primary.groundY)) {
      return primary.groundY;
    }
    return getTerrainPoint(compiled.terrain, 270).y;
  } catch {
    return fallbackGroundY;
  }
}

function computeNhanCoverLayout(params: {
  props: VideoInputProps;
  sync: TimelineSyncResult;
  script: StageScript | null;
  visualDNA: ResolvedVisualDNA;
  coverFrame: number;
  quoteFontId: QuoteFontId;
}): ComputedCoverLayout {
  const { props, sync, script, visualDNA, coverFrame, quoteFontId } = params;
  const numMatch = (props.id || '01').match(/\d+/);
  const issueNumber = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '01';
  const titleText = String(props.title ?? '').trim();
  const brandText = String(props.brandText ?? 'TRÀ NGUỘI')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleUpperCase('vi') || 'TRÀ NGUỘI';

  const titleLayout = layoutNhanTitleLines(titleText, quoteFontId);
  const worldBBox: RectBBox = script
    ? estimateStageWorldBBoxAtFrame(script, coverFrame, sync, visualDNA)
    : { x0: 155, y0: 255, x1: 385, y1: 356 };
  const footWorldY = estimateStageFootWorldYAtFrame(
    script,
    coverFrame,
    sync,
    visualDNA
  );

  const worldW = Math.max(80, worldBBox.x1 - worldBBox.x0);
  const vbX = 62;
  const vbY = 126;
  const vbW = 416;
  const vbH = 250;

  const win = COVER_NHAN_LAYOUT.stageWindow;
  const maxAllowedBottom = win.bottom - win.bottomPadding;

  const computeInitialScale = (): number => {
    if (script) {
      const basePxPerUnit = Math.min(
        LAYOUT_TOKENS.swissGrid.stageWidth / vbW,
        LAYOUT_TOKENS.swissGrid.stageHeight / vbH
      );
      const baseContentWidthPx = worldW * basePxPerUnit;
      const maxScaleByWidth = win.maxContentWidth / baseContentWidthPx;
      return Number(
        Math.max(win.minScale, Math.min(win.maxScale, maxScaleByWidth)).toFixed(3)
      );
    }
    const svgScale = 552 / vbW;
    const baseContentWidthPx = worldW * svgScale;
    const maxScaleByWidth = win.maxContentWidth / baseContentWidthPx;
    return Number(
      Math.max(win.minScale, Math.min(win.maxScale, maxScaleByWidth)).toFixed(3)
    );
  };

  const computePlacementForScale = (scaleValue: number) => {
    if (script) {
      const basePxPerUnit = Math.min(
        LAYOUT_TOKENS.swissGrid.stageWidth / vbW,
        LAYOUT_TOKENS.swissGrid.stageHeight / vbH
      );
      const pxPerUnitVal = basePxPerUnit * scaleValue;
      const cWidth = Math.round(vbW * pxPerUnitVal);
      const cHeight = Math.round(vbH * pxPerUnitVal);
      const worldCenterX = (worldBBox.x0 + worldBBox.x1) / 2;
      const cLeft = Math.round(
        COVER_LAYOUT.canvasWidth / 2 - (worldCenterX - vbX) * pxPerUnitVal
      );
      const cTop = Math.round(
        win.footTargetY - (footWorldY - vbY) * pxPerUnitVal
      );
      const footY = Math.round(cTop + (footWorldY - vbY) * pxPerUnitVal);
      const bbox: RectBBox = {
        x0: Math.round(cLeft + (worldBBox.x0 - vbX) * pxPerUnitVal),
        y0: Math.round(cTop + (worldBBox.y0 - vbY) * pxPerUnitVal),
        x1: Math.round(cLeft + (worldBBox.x1 - vbX) * pxPerUnitVal),
        y1: Math.round(cTop + (worldBBox.y1 - vbY) * pxPerUnitVal),
      };
      return {
        scale: scaleValue,
        pxPerUnit: pxPerUnitVal,
        containerWidth: cWidth,
        containerHeight: cHeight,
        containerLeft: cLeft,
        containerTop: cTop,
        footScreenY: footY,
        screenBBox: bbox,
      };
    }

    // Legacy TSX scenes (vd: CustomTanLaiGapDoiScene 552x498 viewBox='62 126 416 250')
    const cWidth = 552;
    const cHeight = 498;
    const svgScale = cWidth / vbW;
    const offsetYInSvg = (cHeight - vbH * svgScale) / 2;
    const pxPerUnitVal = svgScale * scaleValue;
    const unscaledCenterX = ((worldBBox.x0 + worldBBox.x1) / 2 - vbX) * svgScale;
    const cLeft = Math.round(
      COVER_LAYOUT.canvasWidth / 2 -
        cWidth / 2 -
        (unscaledCenterX - cWidth / 2) * scaleValue
    );
    const unscaledFootY = offsetYInSvg + (footWorldY - vbY) * svgScale;
    const deltaFootFromCenterY = unscaledFootY - cHeight / 2;
    const cTop = Math.round(
      win.footTargetY - cHeight / 2 - deltaFootFromCenterY * scaleValue
    );
    const footY = Math.round(
      cTop + cHeight / 2 + deltaFootFromCenterY * scaleValue
    );
    const mapLegacyPoint = (wx: number, wy: number) => {
      const ux = (wx - vbX) * svgScale;
      const uy = offsetYInSvg + (wy - vbY) * svgScale;
      return {
        x: Math.round(cLeft + cWidth / 2 + (ux - cWidth / 2) * scaleValue),
        y: Math.round(cTop + cHeight / 2 + (uy - cHeight / 2) * scaleValue),
      };
    };
    const p0 = mapLegacyPoint(worldBBox.x0, worldBBox.y0);
    const p1 = mapLegacyPoint(worldBBox.x1, worldBBox.y1);
    return {
      scale: scaleValue,
      pxPerUnit: pxPerUnitVal,
      containerWidth: cWidth,
      containerHeight: cHeight,
      containerLeft: cLeft,
      containerTop: cTop,
      footScreenY: footY,
      screenBBox: { x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y },
    };
  };

  let placement = computePlacementForScale(computeInitialScale());
  let stageLiftDeltaPx = 0;
  let depthBelowFootPx = Math.max(
    0,
    placement.screenBBox.y1 - placement.footScreenY
  );

  // TQ36: Khi cảnh có vật nằm dưới chân nhân vật (vd mái ngói, bậc thềm) khiến đáy vượt (win.bottom - 8),
  // nâng cả cảnh lên sao cho đáy <= 977; nếu chạm đỉnh win.top thì hạ scale về sàn 0.5 để thu gọn vừa cửa sổ.
  if (placement.screenBBox.y1 > maxAllowedBottom) {
    let candidate = placement;
    let delta = candidate.screenBBox.y1 - maxAllowedBottom;
    while (
      candidate.screenBBox.y0 - delta < win.top &&
      candidate.scale > win.minScale
    ) {
      const nextScale = Number(
        Math.max(win.minScale, candidate.scale - 0.02).toFixed(3)
      );
      if (nextScale === candidate.scale) break;
      candidate = computePlacementForScale(nextScale);
      delta = Math.max(0, candidate.screenBBox.y1 - maxAllowedBottom);
    }

    const maxSafeLift = Math.max(0, candidate.screenBBox.y0 - win.top);
    const appliedDelta =
      candidate.screenBBox.y0 - delta >= win.top
        ? delta
        : maxSafeLift;
    depthBelowFootPx = Math.max(0, candidate.screenBBox.y1 - candidate.footScreenY);
    stageLiftDeltaPx = appliedDelta;
    placement = {
      ...candidate,
      containerTop: candidate.containerTop - appliedDelta,
      footScreenY: candidate.footScreenY - appliedDelta,
      screenBBox: {
        ...candidate.screenBBox,
        y0: candidate.screenBBox.y0 - appliedDelta,
        y1: candidate.screenBBox.y1 - appliedDelta,
      },
    };
  }

  const clampedScale = placement.scale;
  const pxPerUnit = placement.pxPerUnit;
  const containerWidth = placement.containerWidth;
  const containerHeight = placement.containerHeight;
  const containerLeft = placement.containerLeft;
  const containerTop = placement.containerTop;
  const footScreenY = placement.footScreenY;
  const screenBBox = placement.screenBBox;

  const lineCenterYs =
    titleLayout.lines.length <= 1
      ? [COVER_NHAN_LAYOUT.title.singleLineCenterY]
      : [...COVER_NHAN_LAYOUT.title.twoLineCenterYs];
  const halfTitleH = Math.round((titleLayout.fontSize * 1.05) / 2);
  const firstLineTop = lineCenterYs[0] - halfTitleH;
  const lastLineBottom = lineCenterYs[lineCenterYs.length - 1] + halfTitleH;
  const actualTitleW = Math.min(
    COVER_NHAN_LAYOUT.title.maxWidth,
    titleLayout.maxLineWidthPx
  );
  const titleX0 = Math.round((COVER_LAYOUT.canvasWidth - actualTitleW) / 2);

  const cupLabelHalfH = Math.round(COVER_NHAN_LAYOUT.cupLabel.height / 2);
  const cupLabelTop = COVER_NHAN_LAYOUT.cupLabel.centerY - cupLabelHalfH;
  const cupLabelWidth = 520;
  const cupLabelLeft = Math.round((COVER_LAYOUT.canvasWidth - cupLabelWidth) / 2);

  return {
    style: 'nhan',
    canvasWidth: COVER_LAYOUT.canvasWidth,
    canvasHeight: COVER_LAYOUT.canvasHeight,
    issueNumber,
    titleText,
    brandText,
    footScreenY,
    ...(stageLiftDeltaPx > 0
      ? { stageLiftDeltaPx, depthBelowFootPx }
      : {}),
    nhanFrame: {
      left: COVER_NHAN_LAYOUT.frame.left,
      right: COVER_NHAN_LAYOUT.frame.right,
      top: COVER_NHAN_LAYOUT.frame.top,
      bottom: COVER_NHAN_LAYOUT.frame.bottom,
      width: COVER_NHAN_LAYOUT.frame.width,
      height: COVER_NHAN_LAYOUT.frame.height,
      outerStroke: COVER_NHAN_LAYOUT.frame.outerStroke,
      innerInset: COVER_NHAN_LAYOUT.frame.innerInset,
      innerStroke: COVER_NHAN_LAYOUT.frame.innerStroke,
    },
    divider: {
      left: COVER_NHAN_LAYOUT.divider.left,
      right: COVER_NHAN_LAYOUT.divider.right,
      y: COVER_NHAN_LAYOUT.divider.y,
      width: COVER_NHAN_LAYOUT.divider.width,
      height: COVER_NHAN_LAYOUT.divider.height,
    },
    brand: {
      text: brandText,
      centerY: COVER_NHAN_LAYOUT.brand.centerY,
      fontSize: COVER_NHAN_LAYOUT.brand.fontSize,
      dotDiameter: COVER_NHAN_LAYOUT.brand.dotDiameter,
      dotGap: COVER_NHAN_LAYOUT.brand.dotGap,
    },
    stage: {
      scale: clampedScale,
      pxPerUnit,
      containerLeft,
      containerTop,
      containerWidth,
      containerHeight,
      worldBBox,
      screenBBox,
      clipWindow: {
        left: COVER_NHAN_LAYOUT.stageWindow.left,
        top: COVER_NHAN_LAYOUT.stageWindow.top,
        width: COVER_NHAN_LAYOUT.stageWindow.width,
        height: COVER_NHAN_LAYOUT.stageWindow.height,
      },
      footScreenY,
    },
    cupLabel: {
      text: `CHÉN ${issueNumber}`,
      top: cupLabelTop,
      left: cupLabelLeft,
      width: cupLabelWidth,
      height: COVER_NHAN_LAYOUT.cupLabel.height,
      fontSize: COVER_NHAN_LAYOUT.cupLabel.fontSize,
      centerY: COVER_NHAN_LAYOUT.cupLabel.centerY,
      bbox: {
        x0: cupLabelLeft,
        y0: cupLabelTop,
        x1: cupLabelLeft + cupLabelWidth,
        y1: cupLabelTop + COVER_NHAN_LAYOUT.cupLabel.height,
      },
    },
    title: {
      lines: titleLayout.lines,
      top: firstLineTop,
      left: Math.round((COVER_LAYOUT.canvasWidth - COVER_NHAN_LAYOUT.title.maxWidth) / 2),
      width: COVER_NHAN_LAYOUT.title.maxWidth,
      height: lastLineBottom - firstLineTop,
      fontSize: titleLayout.fontSize,
      lineHeightPx: titleLayout.lineHeightPx,
      maxLineWidthPx: titleLayout.maxLineWidthPx,
      overflowedFloor: titleLayout.overflowedFloor,
      lineCenterYs,
      bbox: {
        x0: titleX0,
        y0: firstLineTop,
        x1: titleX0 + actualTitleW,
        y1: lastLineBottom,
      },
    },
    safeZone34: COVER_LAYOUT.safeZone34,
    safeZone11: COVER_LAYOUT.safeZone11,
  };
}

function computeSachCoverLayout(params: {
  props: VideoInputProps;
  sync: TimelineSyncResult;
  script: StageScript | null;
  visualDNA: ResolvedVisualDNA;
  coverFrame: number;
  quoteFontId: QuoteFontId;
}): ComputedCoverLayout {
  // Dùng chung cửa sổ sân khấu & thuật toán tự nâng TQ36 với `nhan`
  const nhanBase = computeNhanCoverLayout(params);
  const { props, sync, quoteFontId } = params;
  const issueNumber = nhanBase.issueNumber;
  const titleText = nhanBase.titleText;
  const brandText = nhanBase.brandText;

  const titleLayout = layoutSachTitleLines(titleText, quoteFontId);
  const lineBaselineYs =
    titleLayout.lines.length <= 1
      ? [COVER_SACH_LAYOUT.title.singleLineBaselineY]
      : [...COVER_SACH_LAYOUT.title.twoLineBaselineYs];
  const titleAscent = Math.round(titleLayout.fontSize * 0.78);
  const titleDescent = Math.round(titleLayout.fontSize * 0.24);
  const titleTop = lineBaselineYs[0] - titleAscent;
  const titleBottom = lineBaselineYs[lineBaselineYs.length - 1] + titleDescent;
  const actualTitleW = Math.min(
    COVER_SACH_LAYOUT.title.maxWidth,
    titleLayout.maxLineWidthPx
  );
  const titleX0 = Math.round((COVER_LAYOUT.canvasWidth - actualTitleW) / 2);

  const rawSubtitle = extractCoverPivotSubtitle(props, sync);
  const subLayout = layoutSachSubtitleLines(rawSubtitle);
  const lastTitleBaseline = lineBaselineYs[lineBaselineYs.length - 1];
  const hasSubtitle = subLayout.lines.length > 0;
  const subBaselineYs = hasSubtitle
    ? subLayout.lines.map(
        (_, i) =>
          lastTitleBaseline +
          COVER_SACH_LAYOUT.subtitle.gapBelowTitleBaseline +
          i * COVER_SACH_LAYOUT.subtitle.twoLineStepY
      )
    : [];
  const subAscent = Math.round(subLayout.fontSize * 0.78);
  const subDescent = Math.round(subLayout.fontSize * 0.26);
  const subActualW = Math.min(
    COVER_SACH_LAYOUT.subtitle.maxWidth,
    subLayout.maxLineWidthPx
  );
  const subX0 = Math.round((COVER_LAYOUT.canvasWidth - subActualW) / 2);

  const prevBaselineForNumber = hasSubtitle
    ? subBaselineYs[subBaselineYs.length - 1]
    : lastTitleBaseline;
  const numCfg = COVER_SACH_LAYOUT.cupNumber;
  const numberBaselineY = prevBaselineForNumber + numCfg.gapBelowPrevBaseline;
  const numAscent = Math.round(numCfg.fontSize * 0.72);
  const numDescent = Math.round(numCfg.fontSize * 0.14);
  const numW = Math.round(
    estimateCoverTextWidthPx(issueNumber, numCfg.fontSize, 'sach', 0, numCfg.fontWeight) +
      (numCfg.ruleWidth + numCfg.ruleGap) * 2
  );
  const numX0 = Math.round((COVER_LAYOUT.canvasWidth - numW) / 2);

  const hdr = COVER_SACH_LAYOUT.header;
  const hdrHalfH = Math.round(hdr.fontSize * 0.8);
  const hdrTop = hdr.centerY - hdrHalfH;
  const hdrW = 360;
  const hdrX0 = Math.round((COVER_LAYOUT.canvasWidth - hdrW) / 2);

  return {
    style: 'sach',
    canvasWidth: COVER_LAYOUT.canvasWidth,
    canvasHeight: COVER_LAYOUT.canvasHeight,
    issueNumber,
    titleText,
    brandText,
    footScreenY: nhanBase.footScreenY,
    ...(typeof nhanBase.stageLiftDeltaPx === 'number'
      ? {
          stageLiftDeltaPx: nhanBase.stageLiftDeltaPx,
          depthBelowFootPx: nhanBase.depthBelowFootPx,
        }
      : {}),
    brand: {
      text: brandText,
      centerY: hdr.centerY,
      fontSize: hdr.fontSize,
      dotDiameter: hdr.dotDiameter,
      dotGap: hdr.dotGap,
    },
    ...(hasSubtitle
      ? {
          subtitle: {
            text: rawSubtitle,
            lines: subLayout.lines,
            fontSize: subLayout.fontSize,
            baselineYs: subBaselineYs,
            maxLineWidthPx: subLayout.maxLineWidthPx,
            bbox: {
              x0: subX0,
              y0: subBaselineYs[0] - subAscent,
              x1: subX0 + subActualW,
              y1: subBaselineYs[subBaselineYs.length - 1] + subDescent,
            },
          },
        }
      : {}),
    cupNumberBlock: {
      text: issueNumber,
      fontSize: numCfg.fontSize,
      baselineY: numberBaselineY,
      ruleWidth: numCfg.ruleWidth,
      ruleHeight: numCfg.ruleHeight,
      ruleGap: numCfg.ruleGap,
      bbox: {
        x0: numX0,
        y0: numberBaselineY - numAscent,
        x1: numX0 + numW,
        y1: numberBaselineY + numDescent,
      },
    },
    stage: nhanBase.stage,
    cupLabel: {
      text: brandText,
      top: hdrTop,
      left: hdrX0,
      width: hdrW,
      height: hdrHalfH * 2,
      fontSize: hdr.fontSize,
      centerY: hdr.centerY,
      bbox: {
        x0: hdrX0,
        y0: hdrTop,
        x1: hdrX0 + hdrW,
        y1: hdrTop + hdrHalfH * 2,
      },
    },
    title: {
      lines: titleLayout.lines,
      top: titleTop,
      left: Math.round((COVER_LAYOUT.canvasWidth - COVER_SACH_LAYOUT.title.maxWidth) / 2),
      width: COVER_SACH_LAYOUT.title.maxWidth,
      height: titleBottom - titleTop,
      fontSize: titleLayout.fontSize,
      lineHeightPx: titleLayout.lineHeightPx,
      maxLineWidthPx: titleLayout.maxLineWidthPx,
      overflowedFloor: titleLayout.overflowedFloor,
      lineBaselineYs,
      bbox: {
        x0: titleX0,
        y0: titleTop,
        x1: titleX0 + actualTitleW,
        y1: titleBottom,
      },
    },
    safeZone34: COVER_LAYOUT.safeZone34,
    safeZone11: COVER_LAYOUT.safeZone11,
  };
}

export function computeCoverLayout(params: {
  props: VideoInputProps;
  sync: TimelineSyncResult;
  script: StageScript | null;
  visualDNA: ResolvedVisualDNA;
  coverFrame: number;
  quoteFontId: QuoteFontId;
  coverStyle?: CoverStyleId;
}): ComputedCoverLayout {
  const activeStyle = normalizeCoverStyle(
    params.coverStyle ?? params.props.coverStyle
  );
  if (activeStyle === 'nhan') {
    return computeNhanCoverLayout(params);
  }
  if (activeStyle === 'sach') {
    return computeSachCoverLayout(params);
  }

  const { props, sync, script, visualDNA, coverFrame, quoteFontId } = params;
  const numMatch = (props.id || '01').match(/\d+/);
  const issueNumber = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '01';
  const titleText = String(props.title ?? '').trim();

  const titleLayout = layoutCoverTitleLines(titleText, quoteFontId);
  const worldBBox = estimateStageWorldBBoxAtFrame(script, coverFrame, sync, visualDNA);
  const worldW = Math.max(80, worldBBox.x1 - worldBBox.x0);
  const worldH = Math.max(60, worldBBox.y1 - worldBBox.y0);

  // Tọa độ viewBox thực tế của SVG sân khấu (DeclarativeStagePlayer dùng STAGE_VIEWBOX = '62 126 416 250')
  const vbX = script ? 62 : 0;
  const vbY = script ? 126 : 0;
  const vbW = script ? 416 : 540;
  const vbH = script ? 250 : 480;

  const basePxPerUnit = Math.min(
    LAYOUT_TOKENS.swissGrid.stageWidth / vbW,
    LAYOUT_TOKENS.swissGrid.stageHeight / vbH
  );

  const stageAreaMaxWidth =
    COVER_LAYOUT.stageClampX.right - COVER_LAYOUT.stageClampX.left; // 960
  const textStackHeight =
    COVER_LAYOUT.cupLabel.gapBelowStage +
    COVER_LAYOUT.cupLabel.height +
    COVER_LAYOUT.title.gapBelowCupLabel +
    Math.max(COVER_LAYOUT.title.lineHeight * COVER_LAYOUT.title.minFontSize, titleLayout.blockHeightPx);
  const maxAllowedStageBottom =
    COVER_LAYOUT.safeZone34.bottom - textStackHeight - 20;
  const maxAllowedStageHeight = maxAllowedStageBottom - (COVER_LAYOUT.safeZone34.top + 20);

  const maxScaleByWidth = stageAreaMaxWidth / (worldW * basePxPerUnit);
  const maxScaleByHeight = maxAllowedStageHeight / (worldH * basePxPerUnit);
  const clampedScale = Number(
    Math.max(
      COVER_LAYOUT.stageMinScale,
      Math.min(
        COVER_LAYOUT.stageTargetScale,
        COVER_LAYOUT.stageMaxScale,
        maxScaleByWidth,
        maxScaleByHeight
      )
    ).toFixed(3)
  );

  const pxPerUnit = basePxPerUnit * clampedScale;
  const containerWidth = Math.round(vbW * pxPerUnit);
  const containerHeight = Math.round(vbH * pxPerUnit);

  const scaledWorldW = worldW * pxPerUnit;

  // Căn giữa cụm hình ảnh theo phương ngang trong khung 1080px, kẹp trong [60..1020]
  const rawLeft = Math.round(
    (COVER_LAYOUT.canvasWidth - scaledWorldW) / 2 - (worldBBox.x0 - vbX) * pxPerUnit
  );
  const minLeft = COVER_LAYOUT.stageClampX.left - Math.round((worldBBox.x0 - vbX) * pxPerUnit);
  const maxLeft = COVER_LAYOUT.stageClampX.right - Math.round((worldBBox.x1 - vbX) * pxPerUnit);
  const containerLeft = Math.max(minLeft, Math.min(maxLeft, rawLeft));

  // Đặt trọng tâm cụm hình ảnh quanh stageCenterY (~740), kẹp sao cho chữ + hình nằm trọn trong y 240..1680
  const worldCenterY = (worldBBox.y0 + worldBBox.y1) / 2;
  const desiredTop = Math.round(
    COVER_LAYOUT.stageCenterY - (worldCenterY - vbY) * pxPerUnit
  );
  const minTop = Math.round(
    COVER_LAYOUT.safeZone34.top + 24 - (worldBBox.y0 - vbY) * pxPerUnit
  );
  const maxTop = Math.round(
    maxAllowedStageBottom - (worldBBox.y1 - vbY) * pxPerUnit
  );
  const containerTop = Math.max(minTop, Math.min(maxTop, desiredTop));

  const screenBBox: RectBBox = {
    x0: Math.round(containerLeft + (worldBBox.x0 - vbX) * pxPerUnit),
    y0: Math.round(containerTop + (worldBBox.y0 - vbY) * pxPerUnit),
    x1: Math.round(containerLeft + (worldBBox.x1 - vbX) * pxPerUnit),
    y1: Math.round(containerTop + (worldBBox.y1 - vbY) * pxPerUnit),
  };

  const cupLabelTop = Math.round(screenBBox.y1 + COVER_LAYOUT.cupLabel.gapBelowStage);
  const cupLabelHeight = COVER_LAYOUT.cupLabel.height;
  const cupLabelWidth = 420;
  const cupLabelLeft = Math.round((COVER_LAYOUT.canvasWidth - cupLabelWidth) / 2);

  const titleTop = Math.round(
    cupLabelTop + cupLabelHeight + COVER_LAYOUT.title.gapBelowCupLabel
  );
  const titleHeight = titleLayout.blockHeightPx;
  const titleLeft = COVER_LAYOUT.safeZone34.left + 26;
  const titleBoxWidth = COVER_LAYOUT.safeZone34.right - COVER_LAYOUT.safeZone34.left - 52;
  const actualTitleW = Math.min(titleBoxWidth, titleLayout.maxLineWidthPx);
  const titleX0 = Math.round((COVER_LAYOUT.canvasWidth - actualTitleW) / 2);

  return {
    style: 'lon',
    canvasWidth: COVER_LAYOUT.canvasWidth,
    canvasHeight: COVER_LAYOUT.canvasHeight,
    issueNumber,
    titleText,
    brandText: String(props.brandText ?? 'TRÀ NGUỘI'),
    stage: {
      scale: clampedScale,
      pxPerUnit,
      containerLeft,
      containerTop,
      containerWidth,
      containerHeight,
      worldBBox,
      screenBBox,
    },
    cupLabel: {
      text: `CHÉN ${issueNumber}`,
      top: cupLabelTop,
      left: cupLabelLeft,
      width: cupLabelWidth,
      height: cupLabelHeight,
      fontSize: COVER_LAYOUT.cupLabel.fontSize,
      bbox: {
        x0: cupLabelLeft,
        y0: cupLabelTop,
        x1: cupLabelLeft + cupLabelWidth,
        y1: cupLabelTop + cupLabelHeight,
      },
    },
    title: {
      lines: titleLayout.lines,
      top: titleTop,
      left: titleLeft,
      width: titleBoxWidth,
      height: titleHeight,
      fontSize: titleLayout.fontSize,
      lineHeightPx: titleLayout.lineHeightPx,
      maxLineWidthPx: titleLayout.maxLineWidthPx,
      overflowedFloor: titleLayout.overflowedFloor,
      bbox: {
        x0: titleX0,
        y0: titleTop,
        x1: titleX0 + actualTitleW,
        y1: titleTop + titleHeight,
      },
    },
    safeZone34: COVER_LAYOUT.safeZone34,
    safeZone11: COVER_LAYOUT.safeZone11,
  };
}

export function validateCoverLayout(
  layout: ComputedCoverLayout,
  coverFrameInfo: CoverFrameResolution,
  contrastRatio?: number
): CoverValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [...coverFrameInfo.warnings];

  if (!layout.titleText) {
    errors.push('Chén chưa có tiêu đề (props.title) — không thể xuất ảnh bìa.');
  }

  const z = layout.safeZone34;
  const s = layout.stage.screenBBox;
  const t = layout.title.bbox;

  if (layout.style === 'nhan') {
    const f = layout.nhanFrame ?? COVER_NHAN_LAYOUT.frame;
    if (f.left < z.left || f.right > z.right || f.top < z.top || f.bottom > z.bottom) {
      errors.push(
        `Khung nhãn (${f.left}..${f.right}, ${f.top}..${f.bottom}) vượt ngoài vùng an toàn 3:4.`
      );
    }
    const win = COVER_NHAN_LAYOUT.stageWindow;
    if (s.x0 < win.left || s.x1 > win.right || s.y1 > win.bottom) {
      errors.push(
        `Hình cảnh (${s.x0}..${s.x1}, ${s.y0}..${s.y1}) lọt ngoài cửa sổ hình (${win.left}..${win.right}, ${win.top}..${win.bottom}).`
      );
    }
    if (typeof layout.stageLiftDeltaPx === 'number' && layout.stageLiftDeltaPx > 0) {
      const belowPx = Math.round(
        layout.depthBelowFootPx ?? Math.max(0, s.y1 - (layout.footScreenY ?? s.y1))
      );
      warnings.push(
        `Cảnh có phần dưới chân nhân vật (${belowPx}px): đã nâng cảnh ${layout.stageLiftDeltaPx}px`
      );
    }
    const innerRight = f.right - f.innerInset;
    const innerLeft = f.left + f.innerInset;
    if (t.y0 < win.bottom || t.y1 > COVER_NHAN_LAYOUT.divider.y) {
      errors.push(
        `Tiêu đề (${t.y0}..${t.y1}) đè lên cửa sổ hình hoặc đường kẻ.`
      );
    }
    if (!layout.title.overflowedFloor && (t.x0 < innerLeft || t.x1 > innerRight)) {
      errors.push(
        `Tiêu đề (${t.x0}..${t.x1}) tràn ngang ra ngoài khung nhãn (${innerLeft}..${innerRight}).`
      );
    }
    if (layout.title.overflowedFloor) {
      warnings.push(
        `Tiêu đề quá dài ngay cả ở cỡ chữ sàn ${layout.title.fontSize}px (${layout.title.maxLineWidthPx}px > ${COVER_NHAN_LAYOUT.title.maxWidth}px).`
      );
    }
    if (
      typeof contrastRatio === 'number' &&
      Number.isFinite(contrastRatio) &&
      contrastRatio < COVER_NHAN_LAYOUT.minContrastRatio
    ) {
      warnings.push(
        `Tương phản tiêu đề/nền thấp (${contrastRatio.toFixed(2)}:1 < ${COVER_NHAN_LAYOUT.minContrastRatio}:1).`
      );
    }
  } else if (layout.style === 'sach') {
    const win = COVER_SACH_LAYOUT.stageWindow;
    if (s.x0 < win.left || s.x1 > win.right || s.y1 > win.bottom) {
      errors.push(
        `Hình cảnh (${s.x0}..${s.x1}, ${s.y0}..${s.y1}) lọt ngoài cửa sổ hình (${win.left}..${win.right}, ${win.top}..${win.bottom}).`
      );
    }
    if (typeof layout.stageLiftDeltaPx === 'number' && layout.stageLiftDeltaPx > 0) {
      const belowPx = Math.round(
        layout.depthBelowFootPx ?? Math.max(0, s.y1 - (layout.footScreenY ?? s.y1))
      );
      warnings.push(
        `Cảnh có phần dưới chân nhân vật (${belowPx}px): đã nâng cảnh ${layout.stageLiftDeltaPx}px`
      );
    }
    if (t.y0 < win.bottom) {
      errors.push(
        `Tiêu đề (${t.y0}..${t.y1}) đè lên cửa sổ hình (đáy ${win.bottom}).`
      );
    }
    if (t.x0 < z.left || t.x1 > z.right || t.y1 > z.bottom) {
      errors.push(
        `Tiêu đề (${t.x0}..${t.x1}, ${t.y0}..${t.y1}) vượt ngoài vùng an toàn 3:4.`
      );
    }
    if (layout.cupNumberBlock && layout.cupNumberBlock.bbox.y1 > z.bottom) {
      errors.push(
        `Số chén (${layout.cupNumberBlock.bbox.y0}..${layout.cupNumberBlock.bbox.y1}) vượt quá đáy vùng an toàn 3:4 (${z.bottom}).`
      );
    }
    if (layout.title.overflowedFloor) {
      warnings.push(
        `Tiêu đề quá dài ngay cả ở cỡ chữ sàn ${layout.title.fontSize}px (${layout.title.maxLineWidthPx}px > ${COVER_SACH_LAYOUT.title.maxWidth}px).`
      );
    }
    if (
      typeof contrastRatio === 'number' &&
      Number.isFinite(contrastRatio) &&
      contrastRatio < COVER_SACH_LAYOUT.minContrastRatio
    ) {
      warnings.push(
        `Tương phản tiêu đề/nền thấp (${contrastRatio.toFixed(2)}:1 < ${COVER_SACH_LAYOUT.minContrastRatio}:1).`
      );
    }
  } else {
    if (s.x0 < z.left || s.x1 > z.right || s.y0 < z.top || s.y1 > z.bottom) {
      errors.push(
        `Khung bao hình cảnh (${s.x0}..${s.x1}, ${s.y0}..${s.y1}) vượt ngoài vùng an toàn (${z.left}..${z.right}, ${z.top}..${z.bottom}).`
      );
    }

    if (t.x0 < z.left || t.x1 > z.right || t.y0 < z.top || t.y1 > z.bottom) {
      errors.push(
        `Tiêu đề (${t.x0}..${t.x1}, ${t.y0}..${t.y1}) vượt ngoài vùng an toàn (${z.left}..${z.right}, ${z.top}..${z.bottom}).`
      );
    }

    if (layout.cupLabel.top < s.y1 || layout.title.top < layout.cupLabel.bbox.y1) {
      errors.push('Chữ CHÉN XX / tiêu đề bị đè lên cụm hình cảnh.');
    }

    if (layout.title.overflowedFloor) {
      warnings.push(
        `Tiêu đề quá dài ngay cả ở cỡ chữ sàn ${layout.title.fontSize}px (${layout.title.maxLineWidthPx}px > ${COVER_LAYOUT.title.maxWidth}px).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
