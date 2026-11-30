import { TimelineSyncResult } from '../engine/timelineSync';
import { ResolvedVisualDNA } from '../engine/visualDnaResolver';
import { VideoInputProps } from '../schemas/videoSchema';
import { isLegacyStageScript } from '../stage/legacySceneIds';
import { getActorWorldBBox, getPropWorldBBox } from '../stage/stageGeometry';
import { StageScript } from '../stage/stageScriptSchema';
import { getTerrainPoint } from '../stage/terrainSystem';
import { evaluateStageScriptAtFrame } from '../stage/trackCompiler';
import { LAYOUT_TOKENS, THEME_PALETTES } from './palettes';
import { QuoteFontId } from './paperLibrary';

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
}

export interface ComputedCoverLayout {
  canvasWidth: number;
  canvasHeight: number;
  issueNumber: string;
  titleText: string;
  stage: CoverStageOverride;
  cupLabel: {
    text: string;
    top: number;
    left: number;
    width: number;
    height: number;
    fontSize: number;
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
  fontId: QuoteFontId = 'cu'
): number {
  const factor = fontId === 'may' ? 1.12 : fontId === 'bvp' ? 1.03 : 1.0;
  let w = 0;
  for (const ch of String(text)) {
    if (ch === ' ') w += fontSize * 0.28;
    else if ('iIlj1!|.,:;'.includes(ch)) w += fontSize * 0.30;
    else if ('ft r'.includes(ch)) w += fontSize * 0.42;
    else if ('mMwW'.includes(ch)) w += fontSize * 0.84;
    else if ('ÔƠƯÂÊĐĂ'.includes(ch)) w += fontSize * 0.76;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) w += fontSize * 0.70;
    else w += fontSize * 0.56;
  }
  return w * factor;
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

export function computeCoverLayout(params: {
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
    canvasWidth: COVER_LAYOUT.canvasWidth,
    canvasHeight: COVER_LAYOUT.canvasHeight,
    issueNumber,
    titleText,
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
  coverFrameInfo: CoverFrameResolution
): CoverValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [...coverFrameInfo.warnings];

  if (!layout.titleText) {
    errors.push('Chén chưa có tiêu đề (props.title) — không thể xuất ảnh bìa.');
  }

  const s = layout.stage.screenBBox;
  const z = layout.safeZone34;
  if (s.x0 < z.left || s.x1 > z.right || s.y0 < z.top || s.y1 > z.bottom) {
    errors.push(
      `Khung bao hình cảnh (${s.x0}..${s.x1}, ${s.y0}..${s.y1}) vượt ngoài vùng an toàn (${z.left}..${z.right}, ${z.top}..${z.bottom}).`
    );
  }

  const t = layout.title.bbox;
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

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
