import React, { useEffect, useMemo, useState } from 'react';
import {
  continueRender,
  delayRender,
  useCurrentFrame,
  interpolate,
  interpolateColors,
  Easing,
} from 'remotion';
import { loadFont as loadNotoSerifFont } from '@remotion/google-fonts/NotoSerif';
import { loadFont as loadBeVietnamProFont } from '@remotion/google-fonts/BeVietnamPro';
import {
  TYPO_LOOP_FADE_SECONDS,
  TimelineSyncResult,
  stripInlineMarkdown,
} from '../engine/timelineSync';
import {
  ThemePalette,
  LAYOUT_TOKENS,
  QuoteTextStyleConfig,
  QUOTE_BLOCK_STAGE_GAP_MIN_PX,
  type QuoteBlockAlignMode,
  computeQuoteBlockPlacement,
  normalizeQuoteBlockAlign,
  resolveQuoteTextStyleConfig,
} from '../theme/palettes';
import {
  normalizeQuoteFont,
  normalizeQuoteSizeMode,
  type PaperInkMode,
  type QuoteFontId,
} from '../theme/paperLibrary';
import { VideoInputProps } from '../schemas/videoSchema';
import {
  isLegacyPublishedCupId,
  LayoutGeometry,
  ResolvedVisualDNA,
  resolveLayoutGeometry,
} from '../engine/visualDnaResolver';
import { resolveStageScript } from '../stage/stageScriptRegistry';

export const {
  fontFamily: notoSerifFontFamily,
  waitUntilDone: waitNotoSerifNormal,
} = loadNotoSerifFont('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['vietnamese', 'latin'],
});

export const { waitUntilDone: waitNotoSerifItalic } = loadNotoSerifFont('italic', {
  weights: ['400', '500', '600'],
  subsets: ['vietnamese', 'latin'],
});

export const {
  fontFamily: beVietnamProFontFamily,
  waitUntilDone: waitBeVietnamProNormal,
} = loadBeVietnamProFont('normal', {
  weights: ['500', '600'],
  subsets: ['vietnamese', 'latin'],
});

export interface LoadedExtraFontInfo {
  fontFamily: string;
  waitUntilDone: () => Promise<void>;
}

const extraFontCache = new Map<
  Exclude<QuoteFontId, 'cu'>,
  Promise<LoadedExtraFontInfo>
>();

export function loadExtraQuoteFont(
  fontId: Exclude<QuoteFontId, 'cu'>
): Promise<LoadedExtraFontInfo> {
  const cached = extraFontCache.get(fontId);
  if (cached) return cached;

  const promise = (async (): Promise<LoadedExtraFontInfo> => {
    const opts = {
      weights: ['400', '500', '600', '700'] as Array<'400' | '500' | '600' | '700'>,
      subsets: ['vietnamese', 'latin'] as Array<'vietnamese' | 'latin'>,
    };
    const italicOpts = {
      weights: ['400', '500', '600'] as Array<'400' | '500' | '600'>,
      subsets: ['vietnamese', 'latin'] as Array<'vietnamese' | 'latin'>,
    };

    if (fontId === 'bvp') {
      const norm = loadBeVietnamProFont('normal', opts);
      const ital = loadBeVietnamProFont('italic', italicOpts);
      return {
        fontFamily: norm.fontFamily,
        waitUntilDone: async () => {
          await Promise.all([
            norm.waitUntilDone().catch(() => undefined),
            ital.waitUntilDone().catch(() => undefined),
          ]);
        },
      };
    }
    if (fontId === 'may') {
      const mod = await import('@remotion/google-fonts/IBMPlexMono');
      const norm = mod.loadFont('normal', opts);
      const ital = mod.loadFont('italic', italicOpts);
      return {
        fontFamily: norm.fontFamily,
        waitUntilDone: async () => {
          await Promise.all([
            norm.waitUntilDone().catch(() => undefined),
            ital.waitUntilDone().catch(() => undefined),
          ]);
        },
      };
    }
    if (fontId === 'dan') {
      const mod = await import('@remotion/google-fonts/RobotoSlab');
      const norm = mod.loadFont('normal', opts);
      // Roboto Slab không có biến thể italic riêng
      return {
        fontFamily: norm.fontFamily,
        waitUntilDone: async () => {
          await norm.waitUntilDone().catch(() => undefined);
        },
      };
    }
    if (fontId === 'sach') {
      const mod = await import('@remotion/google-fonts/Literata');
      const norm = mod.loadFont('normal', opts);
      const ital = mod.loadFont('italic', italicOpts);
      return {
        fontFamily: norm.fontFamily,
        waitUntilDone: async () => {
          await Promise.all([
            norm.waitUntilDone().catch(() => undefined),
            ital.waitUntilDone().catch(() => undefined),
          ]);
        },
      };
    }
    const mod = await import('@remotion/google-fonts/Newsreader');
    const norm = mod.loadFont('normal', opts);
    const ital = mod.loadFont('italic', italicOpts);
    return {
      fontFamily: norm.fontFamily,
      waitUntilDone: async () => {
        await Promise.all([
          norm.waitUntilDone().catch(() => undefined),
          ital.waitUntilDone().catch(() => undefined),
        ]);
      },
    };
  })();

  extraFontCache.set(fontId, promise);
  return promise;
}

export function buildQuoteFontStack(
  fontId: QuoteFontId,
  resolvedFamily?: string
): string {
  const quoteFam = (fam: string) =>
    fam.includes('"') || fam.includes("'") ? fam : `"${fam}"`;
  if (fontId === 'bvp') {
    const f = quoteFam(resolvedFamily || beVietnamProFontFamily);
    return `${f}, "Be Vietnam Pro", system-ui, sans-serif`;
  }
  if (fontId === 'may') {
    const f = quoteFam(resolvedFamily || 'IBM Plex Mono');
    return `${f}, "IBM Plex Mono", monospace`;
  }
  if (fontId === 'dan') {
    const f = quoteFam(resolvedFamily || 'Roboto Slab');
    return `${f}, "Roboto Slab", Georgia, serif`;
  }
  if (fontId === 'sach') {
    const f = quoteFam(resolvedFamily || 'Literata');
    return `${f}, "Literata", Georgia, serif`;
  }
  if (fontId === 'bao') {
    const f = quoteFam(resolvedFamily || 'Newsreader');
    return `${f}, "Newsreader", Georgia, serif`;
  }
  const f = quoteFam(resolvedFamily || notoSerifFontFamily);
  return `${f}, "Noto Serif", Georgia, serif`;
}

interface StyledChar {
  ch: string;
  bold: boolean;
  italic: boolean;
}

function parseMarkdownChars(raw: string): StyledChar[] {
  const result: StyledChar[] = [];
  const tokenRegex = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const plain = raw.slice(lastIndex, match.index);
      for (const ch of plain) {
        result.push({ ch, bold: false, italic: false });
      }
    }

    if (match[2] !== undefined) {
      for (const ch of match[2]) {
        result.push({ ch, bold: true, italic: false });
      }
    } else if (match[3] !== undefined) {
      for (const ch of match[3]) {
        result.push({ ch, bold: false, italic: true });
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const tail = raw.slice(lastIndex).replace(/\*+/g, '');
    for (const ch of tail) {
      result.push({ ch, bold: false, italic: false });
    }
  }

  return result;
}

function renderFormattedLineContent(
  rawText: string,
  containsPivot: boolean,
  pivotStart: number,
  pivotEnd: number,
  pivotColor: string,
  boldWeight: number
): React.ReactNode {
  const chars = parseMarkdownChars(rawText);
  if (chars.length === 0) return null;

  interface SpanRun {
    text: string;
    bold: boolean;
    italic: boolean;
    isPivot: boolean;
  }

  const runs: SpanRun[] = [];
  for (let i = 0; i < chars.length; i++) {
    const { ch, bold, italic } = chars[i];
    const isPivot =
      containsPivot && pivotStart !== -1 && i >= pivotStart && i < pivotEnd;
    const prev = runs[runs.length - 1];
    if (
      prev &&
      prev.bold === bold &&
      prev.italic === italic &&
      prev.isPivot === isPivot
    ) {
      prev.text += ch;
    } else {
      runs.push({ text: ch, bold, italic, isPivot });
    }
  }

  return runs.map((run, idx) => {
    const style: React.CSSProperties = {};
    if (run.italic) style.fontStyle = 'italic';
    if (run.bold || run.isPivot) style.fontWeight = boldWeight;
    if (run.isPivot) style.color = pivotColor;

    return (
      <span key={idx} style={style}>
        {run.text}
      </span>
    );
  });
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;
let cachedDomMeasurer: HTMLSpanElement | null | undefined;

function getTextMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx;
  if (typeof document === 'undefined') {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cachedMeasureCtx = canvas.getContext('2d');
  } catch {
    cachedMeasureCtx = null;
  }
  return cachedMeasureCtx;
}

/**
 * Offscreen DOM span measurer dùng đúng engine layout & font subsetting (Vietnamese unicode-range)
 * của trình duyệt/Chromium, tránh sai số Canvas 2D khi @font-face chưa nạp vào canvas cache.
 */
function getDomTextMeasurer(): HTMLSpanElement | null {
  if (cachedDomMeasurer && cachedDomMeasurer.isConnected) {
    return cachedDomMeasurer;
  }
  if (typeof document === 'undefined' || !document.body) {
    return null;
  }
  try {
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.style.position = 'fixed';
    span.style.left = '-99999px';
    span.style.top = '-99999px';
    span.style.visibility = 'hidden';
    span.style.pointerEvents = 'none';
    span.style.whiteSpace = 'pre';
    span.style.margin = '0';
    span.style.padding = '0';
    span.style.border = '0';
    span.style.lineHeight = '1';
    document.body.appendChild(span);
    cachedDomMeasurer = span;
    return span;
  } catch {
    return null;
  }
}

function estimateFallbackTextWidthPx(
  text: string,
  fontSize: number,
  fontWeight: number,
  italic: boolean
): number {
  let emSum = 0;
  for (const ch of text) {
    if (ch === ' ') {
      emSum += 0.28;
    } else if ('.,;:!\'"`|iIljtf()[]{}'.includes(ch)) {
      emSum += 0.34;
    } else if ('r-–'.includes(ch)) {
      emSum += 0.42;
    } else if ('mwMWĐ…—'.includes(ch)) {
      emSum += 0.86;
    } else if (ch >= 'A' && ch <= 'Z') {
      emSum += 0.72;
    } else if (/[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯẠ-Ỹ]/.test(ch) && ch === ch.toUpperCase()) {
      emSum += 0.72;
    } else {
      emSum += 0.56;
    }
  }
  const weightMul =
    fontWeight >= 700
      ? 1.08
      : fontWeight >= 600
        ? 1.05
        : fontWeight >= 500
          ? 1.025
          : 1.0;
  const italicMul = italic ? 0.99 : 1.0;
  return emSum * fontSize * weightMul * italicMul;
}

/**
 * Đo bề rộng thật (px) của một đoạn chữ theo font đang dùng (ưu tiên DOM layout thật,
 * kế tiếp Canvas 2D measureText, fallback sang ước lượng đã hiệu chuẩn cho Noto Serif tiếng Việt).
 */
function measureTextRunWidthPx(
  text: string,
  fontSize: number,
  fontFamily: string,
  fontWeight = 400,
  italic = false
): number {
  if (!text) return 0;
  const domEl = getDomTextMeasurer();
  if (domEl) {
    domEl.style.fontFamily = fontFamily;
    domEl.style.fontSize = `${fontSize}px`;
    domEl.style.fontWeight = String(fontWeight);
    domEl.style.fontStyle = italic ? 'italic' : 'normal';
    domEl.textContent = text;
    const rectW = domEl.getBoundingClientRect().width;
    if (Number.isFinite(rectW) && rectW > 0) {
      return rectW;
    }
  }
  const ctx = getTextMeasureContext();
  if (ctx) {
    ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${fontSize}px ${fontFamily}`;
    const metrics = ctx.measureText(text);
    const bboxWidth =
      typeof metrics.actualBoundingBoxLeft === 'number' &&
      typeof metrics.actualBoundingBoxRight === 'number'
        ? Math.abs(metrics.actualBoundingBoxLeft) + metrics.actualBoundingBoxRight
        : 0;
    const measured = Math.max(metrics.width, bboxWidth);
    if (Number.isFinite(measured) && measured > 0) {
      return measured;
    }
  }
  return estimateFallbackTextWidthPx(text, fontSize, fontWeight, italic);
}

interface MeasureStyledLineParams {
  rawText: string;
  fontSize: number;
  fontFamily: string;
  bodyWeight: number;
  boldWeight: number;
  containsPivot?: boolean;
  pivotStart?: number;
  pivotEnd?: number;
}

function measureStyledLineWidthPx(params: MeasureStyledLineParams): number {
  const {
    rawText,
    fontSize,
    fontFamily,
    bodyWeight,
    boldWeight,
    containsPivot = false,
    pivotStart = -1,
    pivotEnd = -1,
  } = params;
  const chars = parseMarkdownChars(rawText);
  if (chars.length === 0) return 0;

  let totalWidth = 0;
  let runText = '';
  let runWeight = bodyWeight;
  let runItalic = false;

  const flush = () => {
    if (!runText) return;
    totalWidth += measureTextRunWidthPx(
      runText,
      fontSize,
      fontFamily,
      runWeight,
      runItalic
    );
    runText = '';
  };

  for (let i = 0; i < chars.length; i++) {
    const { ch, bold, italic } = chars[i];
    const isPivot =
      containsPivot && pivotStart !== -1 && i >= pivotStart && i < pivotEnd;
    const w = bold || isPivot ? boldWeight : bodyWeight;
    if (runText && (w !== runWeight || italic !== runItalic)) {
      flush();
    }
    runWeight = w;
    runItalic = italic;
    runText += ch;
  }
  flush();
  return totalWidth;
}

/**
 * Đếm chính xác số dòng thị giác khi xuống dòng theo từ bằng độ rộng thật của font.
 * Hỗ trợ thụt lề dòng nối (`hangingIndentPx`, VD 1em cho dòng thơ tràn ở sàn cỡ chữ).
 */
interface WrappedVisualMetrics {
  lineCount: number;
  maxVisualLineWidthPx: number;
}

function measureWrappedVisualMetrics(params: {
  rawText: string;
  maxWidthPx: number;
  fontSize: number;
  fontFamily: string;
  bodyWeight: number;
  boldWeight: number;
  containsPivot?: boolean;
  pivotStart?: number;
  pivotEnd?: number;
  hangingIndentPx?: number;
}): WrappedVisualMetrics {
  const {
    rawText,
    maxWidthPx,
    fontSize,
    fontFamily,
    bodyWeight,
    boldWeight,
    containsPivot = false,
    pivotStart = -1,
    pivotEnd = -1,
    hangingIndentPx = 0,
  } = params;
  const clean = stripInlineMarkdown(rawText).trim();
  if (clean.length === 0) return { lineCount: 0, maxVisualLineWidthPx: 0 };

  const fullWidth = measureStyledLineWidthPx({
    rawText,
    fontSize,
    fontFamily,
    bodyWeight,
    boldWeight,
    containsPivot,
    pivotStart,
    pivotEnd,
  });
  if (fullWidth <= maxWidthPx) {
    return { lineCount: 1, maxVisualLineWidthPx: fullWidth };
  }

  // Khi có đậm/pivot, cộng nhẹ biên an toàn theo tỷ lệ đậm thật của cả dòng
  const plainFullWidth = measureTextRunWidthPx(
    clean,
    fontSize,
    fontFamily,
    bodyWeight,
    false
  );
  const styleFactor =
    plainFullWidth > 0 ? Math.max(1, fullWidth / plainFullWidth) : 1;

  const tokens = clean.split(/(\s+)/).filter((t) => t.length > 0);
  let lineCount = 1;
  let currentLineText = '';
  let maxVisualLineWidthPx = 0;

  const limitForLine = (lineNum: number) =>
    Math.max(
      fontSize * 3,
      lineNum === 1 ? maxWidthPx : maxWidthPx - hangingIndentPx
    );

  const recordLineWidth = (lineText: string, lineNum: number) => {
    const trimmed = lineText.trimEnd();
    if (!trimmed) return;
    const rawW =
      measureTextRunWidthPx(trimmed, fontSize, fontFamily, bodyWeight, false) *
      styleFactor;
    const indent = lineNum >= 2 ? hangingIndentPx : 0;
    const visualW = Math.min(maxWidthPx, rawW + indent);
    if (visualW > maxVisualLineWidthPx) {
      maxVisualLineWidthPx = visualW;
    }
  };

  for (const tok of tokens) {
    const isSpace = /^\s+$/.test(tok);
    if (!currentLineText && isSpace) continue;
    const candidate = currentLineText + tok;
    const candidateWidth =
      measureTextRunWidthPx(candidate, fontSize, fontFamily, bodyWeight, false) *
      styleFactor;
    if (currentLineText && !isSpace && candidateWidth > limitForLine(lineCount)) {
      recordLineWidth(currentLineText, lineCount);
      lineCount += 1;
      currentLineText = tok;
    } else {
      currentLineText = candidate;
    }
  }
  recordLineWidth(currentLineText, lineCount);

  return {
    lineCount: Math.max(1, lineCount),
    maxVisualLineWidthPx,
  };
}

function countWrappedVisualLines(params: {
  rawText: string;
  maxWidthPx: number;
  fontSize: number;
  fontFamily: string;
  bodyWeight: number;
  boldWeight: number;
  containsPivot?: boolean;
  pivotStart?: number;
  pivotEnd?: number;
  hangingIndentPx?: number;
}): number {
  return measureWrappedVisualMetrics(params).lineCount;
}

function estimateBottomBlockHeightPx(params: {
  segments: Array<{
    text: string;
    containsPivot: boolean;
    pivotCharStartIndex: number;
    pivotCharEndIndex: number;
  }>;
  quoteFontSize: number;
  fontFamily: string;
  bodyWeight: number;
  boldWeight: number;
  lineHeight: number;
  rowGapPx: number;
  maxTextWidthPx: number;
  isPoem: boolean;
  hasAuthor: boolean;
  authorFontSize: number;
  sealMarginTop: number;
}): number {
  const {
    segments,
    quoteFontSize,
    fontFamily,
    bodyWeight,
    boldWeight,
    lineHeight,
    rowGapPx,
    maxTextWidthPx,
    isPoem,
    hasAuthor,
    authorFontSize,
    sealMarginTop,
  } = params;

  let quoteBlockHeight = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const clean = stripInlineMarkdown(seg.text).trim();
    if (clean.length === 0) {
      quoteBlockHeight += Math.max(10, 22 - rowGapPx);
    } else {
      const wrappedCount = countWrappedVisualLines({
        rawText: seg.text,
        maxWidthPx: maxTextWidthPx,
        fontSize: quoteFontSize,
        fontFamily,
        bodyWeight,
        boldWeight,
        containsPivot: seg.containsPivot,
        pivotStart: seg.pivotCharStartIndex,
        pivotEnd: seg.pivotCharEndIndex,
        hangingIndentPx: isPoem ? quoteFontSize : 0,
      });
      quoteBlockHeight += wrappedCount * quoteFontSize * lineHeight;
    }
    if (i < segments.length - 1) {
      quoteBlockHeight += rowGapPx;
    }
  }

  const authorBlockHeight = hasAuthor ? 16 + authorFontSize * 1.4 : 0;
  const sealBlockHeight = sealMarginTop + 28;
  const topPadding = 8;

  return topPadding + quoteBlockHeight + authorBlockHeight + sealBlockHeight;
}

export interface ComputedQuoteTypographyLayout {
  requestedFontSize: number;
  quoteFontSize: number;
  lineHeight: number;
  rowGapPx: number;
  sealMarginTop: number;
  authorFontSize: number;
  poemLineOverflows: boolean[];
  lineWeights: number[];
  totalVisualLines: number;
  maxVisualLineWidthPx: number;
  estimatedBlockHeightPx: number;
  exceedsBottomCeiling: boolean;
  overflowBottomPx: number;
}

export function computeQuoteTypographyLayout(params: {
  segments: Array<{
    text: string;
    containsPivot: boolean;
    pivotCharStartIndex: number;
    pivotCharEndIndex: number;
  }>;
  isPoem: boolean;
  fontSizeScale?: number;
  keepFontSize?: boolean;
  hasAuthor: boolean;
  typographyMaxWidth: number;
  maxAllowedHeight: number;
  serifStack: string;
  textStyle: QuoteTextStyleConfig;
}): ComputedQuoteTypographyLayout {
  const {
    segments,
    isPoem,
    fontSizeScale,
    keepFontSize = false,
    hasAuthor,
    typographyMaxWidth,
    maxAllowedHeight,
    serifStack,
    textStyle,
  } = params;
  const { typography } = LAYOUT_TOKENS;
  const { bodyWeight, boldWeight, poemMinFontSize } = textStyle;

  const effectiveScale = Math.max(0.88, Math.min(1.15, fontSizeScale ?? 1.0));
  const activeMinFontSize = isPoem ? poemMinFontSize : typography.minFontSize;
  const requestedFontSize = Math.round(typography.baseFontSize * effectiveScale);
  let qFontSize = keepFontSize
    ? requestedFontSize
    : Math.max(
        activeMinFontSize,
        Math.min(typography.maxFontSize, requestedFontSize)
      );
  let lHeight = 1.52;
  let rGapPx = 16;
  let sMarginTop = 34;

  // SL1: Thu đều cả bài tối đa ~6% (không xuống dưới sàn poemMinFontSize 38px/40px);
  // nếu vẫn không vừa thì gãy dòng + thụt lề 1em như hiện tại.
  // TQ17: Khi keepFontSize=true (TN_CHU_CO=giu), bỏ bước co cỡ để giữ nguyên cỡ yêu cầu, câu dài tự xuống dòng + thụt lề 1em.
  const poemFitWidthPx = Math.max(100, typographyMaxWidth - 6);
  const measureMaxLineWidthAt = (fontSize: number): number => {
    let maxW = 0;
    for (const seg of segments) {
      if (stripInlineMarkdown(seg.text).trim().length === 0) continue;
      const w = measureStyledLineWidthPx({
        rawText: seg.text,
        fontSize,
        fontFamily: serifStack,
        bodyWeight,
        boldWeight,
        containsPivot: seg.containsPivot,
        pivotStart: seg.pivotCharStartIndex,
        pivotEnd: seg.pivotCharEndIndex,
      });
      if (w > maxW) maxW = w;
    }
    return maxW;
  };

  if (isPoem && !keepFontSize) {
    const poemCapFloor = Math.max(
      poemMinFontSize,
      Math.round(qFontSize * (1 - typography.maxPoemShrinkRatio))
    );
    while (
      qFontSize > poemCapFloor &&
      measureMaxLineWidthAt(qFontSize) > poemFitWidthPx
    ) {
      qFontSize -= 1;
    }
  }

  let aFontSize = Math.max(23, Math.round(qFontSize * 0.66));

  // Tầng A: Nếu đoạn trích dẫn dài chạm trần đáy Safe Zone, ưu tiên co nhẹ khoảng thưa dọc TRƯỚC
  while (
    (rGapPx > 10 || sMarginTop > 22 || lHeight > 1.42) &&
    estimateBottomBlockHeightPx({
      segments,
      quoteFontSize: qFontSize,
      fontFamily: serifStack,
      bodyWeight,
      boldWeight,
      lineHeight: lHeight,
      rowGapPx: rGapPx,
      maxTextWidthPx: typographyMaxWidth,
      isPoem,
      hasAuthor,
      authorFontSize: aFontSize,
      sealMarginTop: sMarginTop,
    }) > maxAllowedHeight
  ) {
    if (rGapPx > 10) {
      rGapPx = Math.max(10, rGapPx - 2);
    } else if (sMarginTop > 22) {
      sMarginTop = Math.max(22, sMarginTop - 4);
    } else {
      lHeight = Math.max(1.42, Number((lHeight - 0.03).toFixed(2)));
    }
  }

  // Tầng B: Chỉ khi trích dẫn văn học siêu dài vẫn vượt trần mới giảm từng 1px tới sàn tuyệt đối (bỏ qua nếu keepFontSize=true)
  if (!keepFontSize) {
    while (
      qFontSize > activeMinFontSize &&
      estimateBottomBlockHeightPx({
        segments,
        quoteFontSize: qFontSize,
        fontFamily: serifStack,
        bodyWeight,
        boldWeight,
        lineHeight: lHeight,
        rowGapPx: rGapPx,
        maxTextWidthPx: typographyMaxWidth,
        isPoem,
        hasAuthor,
        authorFontSize: aFontSize,
        sealMarginTop: sMarginTop,
      }) > maxAllowedHeight
    ) {
      qFontSize -= 1;
      aFontSize = Math.max(22, Math.round(qFontSize * 0.66));
    }
  }

  const pOverflows = segments.map((seg) => {
    if (!isPoem) return false;
    if (stripInlineMarkdown(seg.text).trim().length === 0) return false;
    return (
      measureStyledLineWidthPx({
        rawText: seg.text,
        fontSize: qFontSize,
        fontFamily: serifStack,
        bodyWeight,
        boldWeight,
        containsPivot: seg.containsPivot,
        pivotStart: seg.pivotCharStartIndex,
        pivotEnd: seg.pivotCharEndIndex,
      }) > poemFitWidthPx
    );
  });

  let maxVisualLineWidthPx = 0;
  const weights = segments.map((seg, idx) => {
    if (stripInlineMarkdown(seg.text).trim().length === 0) return 0;
    const metrics = measureWrappedVisualMetrics({
      rawText: seg.text,
      maxWidthPx: typographyMaxWidth,
      fontSize: qFontSize,
      fontFamily: serifStack,
      bodyWeight,
      boldWeight,
      containsPivot: seg.containsPivot,
      pivotStart: seg.pivotCharStartIndex,
      pivotEnd: seg.pivotCharEndIndex,
      hangingIndentPx: isPoem && pOverflows[idx] ? qFontSize : 0,
    });
    if (metrics.maxVisualLineWidthPx > maxVisualLineWidthPx) {
      maxVisualLineWidthPx = metrics.maxVisualLineWidthPx;
    }
    if (isPoem && !pOverflows[idx]) return 1;
    return metrics.lineCount;
  });

  const estimatedBlockHeightPx = estimateBottomBlockHeightPx({
    segments,
    quoteFontSize: qFontSize,
    fontFamily: serifStack,
    bodyWeight,
    boldWeight,
    lineHeight: lHeight,
    rowGapPx: rGapPx,
    maxTextWidthPx: typographyMaxWidth,
    isPoem,
    hasAuthor,
    authorFontSize: aFontSize,
    sealMarginTop: sMarginTop,
  });

  return {
    requestedFontSize,
    quoteFontSize: qFontSize,
    lineHeight: lHeight,
    rowGapPx: rGapPx,
    sealMarginTop: sMarginTop,
    authorFontSize: aFontSize,
    poemLineOverflows: pOverflows,
    lineWeights: weights,
    totalVisualLines: Math.max(
      1,
      weights.reduce((a, b) => a + b, 0)
    ),
    maxVisualLineWidthPx,
    estimatedBlockHeightPx,
    exceedsBottomCeiling: estimatedBlockHeightPx > maxAllowedHeight,
    overflowBottomPx: Math.max(
      0,
      Math.ceil(estimatedBlockHeightPx - maxAllowedHeight)
    ),
  };
}

export const AdaptiveTypography: React.FC<{
  props: VideoInputProps;
  sync: TimelineSyncResult;
  palette: ThemePalette;
  visualDNA?: ResolvedVisualDNA;
  layoutGeo?: LayoutGeometry;
  inkSoftMode?: PaperInkMode;
}> = ({
  props,
  sync,
  palette,
  visualDNA,
  layoutGeo,
  inkSoftMode = 'off',
}) => {
  const frame = useCurrentFrame();
  const [fontMeasureTick, setFontMeasureTick] = useState(0);
  const activeQuoteFont = normalizeQuoteFont(props.quoteFont);
  const keepFontSize = normalizeQuoteSizeMode(props.quoteSizeMode) === 'giu';
  const [loadedExtraFamily, setLoadedExtraFamily] = useState<
    Partial<Record<QuoteFontId, string>>
  >({});

  useEffect(() => {
    let active = true;
    const fontSet = typeof document !== 'undefined' ? document.fonts : undefined;
    const onFontsDone = () => {
      if (active) {
        setFontMeasureTick((t) => t + 1);
      }
    };
    fontSet?.addEventListener?.('loadingdone', onFontsDone);
    void fontSet?.ready?.then(onFontsDone);

    if (activeQuoteFont === 'cu') {
      const handle = delayRender('AdaptiveTypography:waitNotoSerif');
      Promise.all([
        waitNotoSerifNormal().catch(() => undefined),
        waitNotoSerifItalic().catch(() => undefined),
      ]).then(() => {
        if (active) {
          setFontMeasureTick((t) => t + 1);
        }
        continueRender(handle);
      });
      return () => {
        active = false;
        fontSet?.removeEventListener?.('loadingdone', onFontsDone);
        continueRender(handle);
      };
    }

    const handle = delayRender(`AdaptiveTypography:waitFont:${activeQuoteFont}`);
    loadExtraQuoteFont(activeQuoteFont)
      .then(async (info) => {
        await info.waitUntilDone();
        if (active) {
          setLoadedExtraFamily((prev) => ({
            ...prev,
            [activeQuoteFont]: info.fontFamily,
          }));
          setFontMeasureTick((t) => t + 1);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        continueRender(handle);
      });

    return () => {
      active = false;
      fontSet?.removeEventListener?.('loadingdone', onFontsDone);
      continueRender(handle);
    };
  }, [activeQuoteFont]);

  const { typography } = LAYOUT_TOKENS;
  const activeGeo =
    layoutGeo ??
    resolveLayoutGeometry(
      visualDNA?.layout ?? 'CLASSIC_TOP_STAGE',
      visualDNA?.brushOrientation
    );

  const safeDuration = Math.max(2, sync.durationInFrames);
  // Hướng 1 Seamless Loop: Từ 14.20s -> 15.00s (Frame 852 -> 899 @ 60fps), toàn bộ khối chữ tan êm về 0
  const typoLoopWindow = Math.min(
    Math.round(TYPO_LOOP_FADE_SECONDS * sync.fps),
    Math.floor(safeDuration * 0.18)
  );
  const typoLoopStart = Math.max(1, safeDuration - typoLoopWindow);
  const rawLoopU =
    frame >= typoLoopStart
      ? Math.max(
          0,
          Math.min(
            1,
            (frame - typoLoopStart) /
              Math.max(1, safeDuration - 1 - typoLoopStart)
          )
        )
      : 0;
  const activeSceneId = props.motion?.sceneId || props.motion?.archetype;
  const resolvedStageScript = resolveStageScript(
    activeSceneId,
    props.motion?.stageScript
  );
  const isSemanticStage = Boolean(
    resolvedStageScript?.tags?.includes('semantic_v1')
  );
  // T8-DNA-a #4: Với Gói Chén (`semantic_v1`), 0.8s cuối chỉ vùng hình mờ dần về giấy, khối chữ GIỮ NGUYÊN
  const typoLoopBlend = isSemanticStage
    ? 0
    : 0.5 - 0.5 * Math.cos(Math.PI * rawLoopU);

  const serifStack = buildQuoteFontStack(
    activeQuoteFont,
    activeQuoteFont === 'cu'
      ? notoSerifFontFamily
      : loadedExtraFamily[activeQuoteFont]
  );
  const effectiveInkPrimary =
    inkSoftMode === 'mep' && palette.id === 'MINIMAL_LIGHT'
      ? '#211912'
      : palette.inkPrimary;
  const inkEdgeTextShadow =
    inkSoftMode === 'vua'
      ? '0 0 0.85px color-mix(in srgb, currentColor 28%, transparent)'
      : inkSoftMode === 'nhe'
        ? '0 0 0.55px color-mix(in srgb, currentColor 18%, transparent)'
        : undefined;
  const isPoem = props.textFormat === 'POEM';
  // TQ53: Chỉ áp căn chỉnh chữ ký kênh "• TRÀ NGUỘI" khi nền là ts:b1 (đồng bộ với header TQ52)
  const isB1Seal =
    props.paperMode === 'giay' &&
    (props.paperTexture ?? '').trim().toLowerCase() === 'ts:b1';

  const rawAuthor = (props.author ?? '').trim();
  const hasAuthor = rawAuthor.length > 0;
  const formattedAuthor = hasAuthor
    ? /^[—–-]/.test(rawAuthor)
      ? rawAuthor.replace(/^[-–]\s*/, '— ')
      : `— ${rawAuthor}`
    : '';

  const activeLayout =
    visualDNA?.layout ?? props.visualDNA?.layout ?? 'CLASSIC_TOP_STAGE';
  const requestedBlockAlign = normalizeQuoteBlockAlign(props.quoteBlockAlign);
  const isEligibleForBlockAlign =
    requestedBlockAlign !== 'cu' &&
    activeLayout === 'CLASSIC_TOP_STAGE' &&
    activeGeo.typographyLeft === LAYOUT_TOKENS.swissGrid.marginLeft &&
    !isLegacyPublishedCupId(props.id);
  const effectiveBlockAlign: QuoteBlockAlignMode = isEligibleForBlockAlign
    ? requestedBlockAlign
    : 'cu';

  const maxAllowedHeight =
    effectiveBlockAlign === 'ngang+khe'
      ? activeGeo.typographyMaxBottom -
        (activeGeo.stageTop +
          activeGeo.stageHeight +
          QUOTE_BLOCK_STAGE_GAP_MIN_PX -
          4)
      : activeGeo.typographyMaxBottom - activeGeo.typographyTop;

  const textStyle = resolveQuoteTextStyleConfig(props.quoteTextStyle);

  // TF4c: Khóa tính cỡ chữ/hình học thành hàm tất định 1 lần theo (câu chữ, font, hình học khối),
  // không đo lại DOM trên mỗi khung hình.
  const segmentsLayoutKey = sync.segmentTimings
    .map(
      (s) =>
        `${s.text}|${s.containsPivot ? 1 : 0}|${s.pivotCharStartIndex}|${s.pivotCharEndIndex}`
    )
    .join('\n');

  const computedLayout = useMemo(
    () =>
      computeQuoteTypographyLayout({
        segments: sync.segmentTimings,
        isPoem,
        fontSizeScale: props.fontSizeScale,
        keepFontSize,
        hasAuthor,
        typographyMaxWidth: activeGeo.typographyMaxWidth,
        maxAllowedHeight,
        serifStack,
        textStyle,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      segmentsLayoutKey,
      isPoem,
      props.fontSizeScale,
      keepFontSize,
      hasAuthor,
      activeGeo.typographyMaxWidth,
      maxAllowedHeight,
      serifStack,
      fontMeasureTick,
      textStyle.bodyWeight,
      textStyle.boldWeight,
      textStyle.poemMinFontSize,
    ]
  );

  const {
    quoteFontSize,
    lineHeight,
    rowGapPx,
    sealMarginTop,
    authorFontSize,
    poemLineOverflows,
    lineWeights,
    totalVisualLines,
  } = computedLayout;

  // PA-B (TNS-RES-TYPO-ELASTIC-V1.0): Dùng Ease-Out Cubic đúng thời gian thấm mực từng chế độ
  // để chữ đạt >75% độ nét ngay ~0.30s đầu (bảo toàn vùng nhìn ngoại vi 14-15 ký tự).
  // Giữ nguyên Cosine S-Curve + 0.35s cho 7 Chén cũ (sync.isLegacyTiming).
  const revealEasing = sync.isLegacyTiming
    ? Easing.inOut(Easing.sin)
    : Easing.out(Easing.cubic);
  const revealTailPadFrames = sync.isLegacyTiming
    ? Math.round(0.35 * sync.fps)
    : 0;

  const revealProgresses = sync.segmentTimings.map((seg) => {
    const firstEnd = seg.chunks?.[0]?.endTypingFrame ?? seg.endTypingFrame;
    return interpolate(
      frame,
      [
        seg.startFrame,
        Math.max(seg.startFrame + 1, firstEnd + revealTailPadFrames),
      ],
      [0, 1],
      {
        easing: revealEasing,
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );
  });

  const lineProgresses = revealProgresses.map(
    (revealP) => revealP * (1 - typoLoopBlend)
  );

  const activeRailScaleY = lineProgresses.reduce(
    (sum, prog, idx) => sum + prog * (lineWeights[idx] / totalVisualLines),
    0
  );

  const authorStartFrame =
    sync.allTextFinishedFrame + Math.round(0.25 * sync.fps);
  const rawAuthorProgress = hasAuthor
    ? interpolate(
        frame,
        [authorStartFrame, authorStartFrame + Math.round(0.6 * sync.fps)],
        [0, 1],
        {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }
      )
    : 0;
  const authorProgress = rawAuthorProgress * (1 - typoLoopBlend);
  const authorTranslateY =
    interpolate(rawAuthorProgress, [0, 1], [6, 0]) - typoLoopBlend * 2;
  const authorBlurPx = Math.max(
    interpolate(rawAuthorProgress, [0, 1], [5, 0]),
    typoLoopBlend * 3
  );

  const sealStartFrame = hasAuthor
    ? authorStartFrame + Math.round(0.35 * sync.fps)
    : Math.max(
        sync.introBufferFrames,
        sync.allTextFinishedFrame - Math.round(0.2 * sync.fps)
      );
  const rawSealProgress = interpolate(
    frame,
    [sealStartFrame, sealStartFrame + Math.round(0.6 * sync.fps)],
    [0, 1],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );
  const sealProgress = rawSealProgress * (1 - typoLoopBlend);
  const sealTranslateY =
    interpolate(rawSealProgress, [0, 1], [8, 0]) - typoLoopBlend * 2;

  const railToTextOffsetPx = typography.railOffsetPx;
  const blockPlacement = computeQuoteBlockPlacement({
    mode: effectiveBlockAlign,
    isEligible: isEligibleForBlockAlign,
    maxVisualLineWidthPx: computedLayout.maxVisualLineWidthPx,
    railOffsetPx: railToTextOffsetPx,
    marginLeft: LAYOUT_TOKENS.swissGrid.marginLeft,
    typographyRight: LAYOUT_TOKENS.swissGrid.typographyRight,
    quoteBlockWidth: activeGeo.quoteBlockWidth,
    stageTop: activeGeo.stageTop,
    stageHeight: activeGeo.stageHeight,
    typographyTop: activeGeo.typographyTop,
    typographyMaxBottom: activeGeo.typographyMaxBottom,
    estimatedBlockHeightPx: computedLayout.estimatedBlockHeightPx,
  });
  const containerTop =
    effectiveBlockAlign === 'cu'
      ? activeGeo.typographyTop
      : blockPlacement.containerTop;
  const containerLeft =
    effectiveBlockAlign === 'cu'
      ? activeGeo.typographyLeft
      : blockPlacement.left;
  const containerWidth =
    effectiveBlockAlign === 'cu'
      ? activeGeo.quoteBlockWidth
      : blockPlacement.containerWidthPx;
  const containerHeight =
    effectiveBlockAlign === 'cu'
      ? maxAllowedHeight
      : blockPlacement.maxAllowedHeight;

  return (
    <div
      style={{
        position: 'absolute',
        top: containerTop,
        left: containerLeft,
        width: containerWidth,
        height: containerHeight,
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 4,
        paddingBottom: 4,
        boxSizing: 'border-box',
        overflow: keepFontSize || isB1Seal ? 'visible' : 'hidden',
      }}
    >
      {/* Đệm đàn hồi phía trên theo Archetype layout để giữ liên kết sân khấu (bỏ khi ngang+khe chốt khe dưới sân khấu) */}
      {blockPlacement.useFlexTopSpacer && (
        <div
          style={{
            flexGrow: activeGeo.topSpacerFlexGrow,
            flexShrink: 1,
            flexBasis: 0,
            maxHeight: activeGeo.topSpacerMaxPx,
          }}
        />
      )}

      {/* Nguyên khối [Quote + Tác giả + • TRÀ NGUỘI] tự cân bằng trên–dưới mượt mà, cố định chiều cao từ 0.0s */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 'fit-content',
            maxWidth: activeGeo.quoteBlockWidth,
          }}
        >
        <div
          style={{
            position: 'relative',
            paddingLeft: railToTextOffsetPx,
            maxWidth: activeGeo.quoteBlockWidth,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            rowGap: rowGapPx,
          }}
        >
          {/* Line Đỏ Chu Sa dọc 1 nét liền đều từ đầu đến cuối, chạy dài theo sự xuất hiện của từng dòng quote */}
          <div
            style={{
              position: 'absolute',
              left: 2,
              top: 6,
              width: 3.2,
              height: `calc((100% - 12px) * ${Math.max(0, Math.min(1, activeRailScaleY)).toFixed(4)})`,
              backgroundColor: palette.accentText || palette.accent,
              pointerEvents: 'none',
              opacity:
                activeRailScaleY > 0.004
                  ? Math.min(1, activeRailScaleY * 4) * (1 - typoLoopBlend)
                  : 0,
            }}
          />

          {sync.segmentTimings.map((seg, idx) => {
            const cleanText = stripInlineMarkdown(seg.text).trim();
            if (cleanText.length === 0) {
              return (
                <div
                  key={seg.index}
                  style={{ height: Math.max(10, 22 - rowGapPx) }}
                />
              );
            }

            const revealP = revealProgresses[idx];
            const lineProgress = lineProgresses[idx];
            const translateY =
              interpolate(revealP, [0, 1], [10, 0]) - typoLoopBlend * 2.5;
            const entranceBlurPx = interpolate(revealP, [0, 1], [5.2, 0]);
            const exitBlurPx = typoLoopBlend * 3.2;
            const blurPx = Math.max(entranceBlurPx, exitBlurPx);

            const useAccentColor =
              props.highlightStyle === 'ACCENT_COLOR' ||
              props.highlightStyle === 'BOTH';

            const pivotRevealP = interpolate(
              frame,
              [
                Math.max(0, sync.pivotFrame - 6),
                sync.pivotFrame + Math.round(0.28 * sync.fps),
              ],
              [0, 1],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );

            const pivotColor = useAccentColor
              ? interpolateColors(
                  pivotRevealP,
                  [0.15, 0.85],
                  [effectiveInkPrimary, palette.accentText || palette.accent]
                )
              : effectiveInkPrimary;

            const hasSplitChunks = Boolean(seg.chunks && seg.chunks.length > 1);
            const isOverflowingPoemLine = isPoem && poemLineOverflows[idx];
            const lineWrapStyle: React.CSSProperties = isPoem
              ? isOverflowingPoemLine
                ? {
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'break-word',
                    wordBreak: 'normal',
                    paddingLeft: '1em',
                    textIndent: '-1em',
                    boxSizing: 'border-box',
                  }
                : {
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'break-word',
                    wordBreak: 'normal',
                  }
              : {
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'break-word',
                  wordBreak: 'normal',
                  textWrap: 'pretty',
                };

            if (hasSplitChunks && seg.chunks) {
              const splitTranslateY = -typoLoopBlend * 2.5;
              return (
                <div
                  key={seg.index}
                  style={{
                    maxWidth: activeGeo.typographyMaxWidth,
                    opacity: 1 - typoLoopBlend,
                    transform:
                      Math.abs(splitTranslateY) >= 0.01
                        ? `translateY(${splitTranslateY.toFixed(2)}px)`
                        : undefined,
                    filter:
                      exitBlurPx > 0.05
                        ? `blur(${exitBlurPx.toFixed(2)}px)`
                        : undefined,
                    fontFamily: serifStack,
                    fontWeight: textStyle.bodyWeight,
                    fontSize: quoteFontSize,
                    lineHeight,
                    color: effectiveInkPrimary,
                    textAlign: 'left',
                    ...(inkEdgeTextShadow ? { textShadow: inkEdgeTextShadow } : {}),
                    ...lineWrapStyle,
                  }}
                >
                  {seg.chunks.map((chunk, ci) => {
                    const chunkRevealP = interpolate(
                      frame,
                      [
                        chunk.startFrame,
                        Math.max(
                          chunk.startFrame + 1,
                          chunk.endTypingFrame + revealTailPadFrames
                        ),
                      ],
                      [0, 1],
                      {
                        easing: revealEasing,
                        extrapolateLeft: 'clamp',
                        extrapolateRight: 'clamp',
                      }
                    );
                    const chunkBlur = interpolate(chunkRevealP, [0, 1], [5.2, 0]);
                    const localPivStart = seg.containsPivot
                      ? Math.max(0, seg.pivotCharStartIndex - chunk.cleanCharOffset)
                      : -1;
                    const localPivEnd = seg.containsPivot
                      ? Math.min(
                          chunk.cleanText.length,
                          seg.pivotCharEndIndex - chunk.cleanCharOffset
                        )
                      : -1;
                    const chunkHasOverlapPivot =
                      seg.containsPivot && localPivEnd > localPivStart;
                    return (
                      <span
                        key={ci}
                        style={{
                          opacity: chunkRevealP,
                          filter:
                            chunkBlur > 0.05
                              ? `blur(${chunkBlur.toFixed(2)}px)`
                              : undefined,
                        }}
                      >
                        {ci > 0 ? ' ' : null}
                        {renderFormattedLineContent(
                          chunk.rawText,
                          chunkHasOverlapPivot,
                          chunkHasOverlapPivot ? localPivStart : -1,
                          chunkHasOverlapPivot ? localPivEnd : -1,
                          pivotColor,
                          textStyle.boldWeight
                        )}
                      </span>
                    );
                  })}
                </div>
              );
            }

            return (
              <div
                key={seg.index}
                style={{
                  maxWidth: activeGeo.typographyMaxWidth,
                  opacity: lineProgress,
                  transform:
                    Math.abs(translateY) >= 0.01
                      ? `translateY(${translateY.toFixed(2)}px)`
                      : undefined,
                  filter:
                    blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
                  fontFamily: serifStack,
                  fontWeight: textStyle.bodyWeight,
                  fontSize: quoteFontSize,
                  lineHeight,
                  color: effectiveInkPrimary,
                  textAlign: 'left',
                  ...(inkEdgeTextShadow ? { textShadow: inkEdgeTextShadow } : {}),
                  ...lineWrapStyle,
                }}
              >
                {renderFormattedLineContent(
                  seg.text,
                  seg.containsPivot,
                  seg.pivotCharStartIndex,
                  seg.pivotCharEndIndex,
                  pivotColor,
                  textStyle.boldWeight
                )}
              </div>
            );
          })}
        </div>

        {hasAuthor && (
          <div
            style={{
              alignSelf: 'flex-end',
              marginTop: 16,
              paddingLeft: railToTextOffsetPx,
              paddingRight: 4,
              fontFamily: serifStack,
              fontStyle: 'italic',
              fontWeight: 400,
              fontSize: authorFontSize,
              lineHeight: 1.4,
              color: palette.inkSecondary,
              opacity: authorProgress * 0.85,
              transform:
                Math.abs(authorTranslateY) >= 0.01
                  ? `translateY(${authorTranslateY.toFixed(2)}px)`
                  : undefined,
              filter:
                authorBlurPx > 0.05
                  ? `blur(${authorBlurPx.toFixed(2)}px)`
                  : undefined,
            }}
          >
            {formattedAuthor}
          </div>
        )}
      </div>

        <div
          style={{
            position: isB1Seal ? 'relative' : undefined,
            marginTop: sealMarginTop,
            paddingLeft: railToTextOffsetPx,
            display: 'flex',
            alignItems: 'center',
            gap: isB1Seal ? undefined : 12,
            opacity: sealProgress * 0.88,
            transform:
              Math.abs(sealTranslateY) >= 0.01
                ? `translateY(${sealTranslateY.toFixed(2)}px)`
                : undefined,
          }}
        >
          <span
            style={
              isB1Seal
                ? {
                    position: 'absolute',
                    left: -0.9,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    backgroundColor: palette.accentText || palette.accent,
                    display: 'inline-block',
                  }
                : {
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    backgroundColor: palette.accentText || palette.accent,
                    display: 'inline-block',
                  }
            }
          />
          <span
            style={{
              fontFamily: `${beVietnamProFontFamily}, 'Be Vietnam Pro', sans-serif`,
              fontSize: 20,
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: palette.inkSecondary,
              fontWeight: 500,
            }}
          >
            {props.brandText}
          </span>
        </div>
      </div>

      {/* Đệm đàn hồi phía dưới */}
      <div
        style={{
          flexGrow: activeGeo.bottomSpacerFlexGrow,
          flexShrink: 1,
          flexBasis: 0,
        }}
      />
    </div>
  );
};
