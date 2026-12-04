import React, { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import { isDarkThemePalette, ThemePalette } from '../theme/palettes';
import {
  ComputedCoverLayout,
  COVER_LAYOUT,
  COVER_NHAN_LAYOUT,
  COVER_SACH_LAYOUT,
} from '../theme/coverLayout';
import { normalizeQuoteFont, QuoteFontId } from '../theme/paperLibrary';
import {
  beVietnamProFontFamily,
  buildQuoteFontStack,
  loadExtraQuoteFont,
  notoSerifFontFamily,
  waitBeVietnamProNormal,
  waitNotoSerifNormal,
} from './AdaptiveTypography';

export interface CoverOverlayProps {
  layout: ComputedCoverLayout;
  palette: ThemePalette;
  quoteFont?: QuoteFontId;
  isTsPaper?: boolean;
  isMepInk?: boolean;
  isPrintInk?: boolean;
  labelWeightOverride?: 300 | 400;
}

const nhanBeVietnamCache = new Map<
  '300' | '400',
  Promise<{ fontFamily: string; waitUntilDone: () => Promise<void> }>
>();

function loadNhanBeVietnamWeight(
  weight: '300' | '400'
): Promise<{ fontFamily: string; waitUntilDone: () => Promise<void> }> {
  const cached = nhanBeVietnamCache.get(weight);
  if (cached) return cached;

  const p = (async () => {
    const mod = await import('@remotion/google-fonts/BeVietnamPro');
    const info = mod.loadFont('normal', {
      weights: [weight],
      subsets: ['vietnamese', 'latin'],
    });
    return {
      fontFamily: info.fontFamily,
      waitUntilDone: () => info.waitUntilDone().then(() => undefined).catch(() => undefined),
    };
  })();

  nhanBeVietnamCache.set(weight, p);
  return p;
}

let sachLiterata400Cache:
  | Promise<{ fontFamily: string; waitUntilDone: () => Promise<void> }>
  | null = null;
let sachNotoSerif500Cache:
  | Promise<{ fontFamily: string; waitUntilDone: () => Promise<void> }>
  | null = null;

function loadSachLiterata400(): Promise<{
  fontFamily: string;
  waitUntilDone: () => Promise<void>;
}> {
  if (sachLiterata400Cache) return sachLiterata400Cache;
  sachLiterata400Cache = (async () => {
    const mod = await import('@remotion/google-fonts/Literata');
    const info = mod.loadFont('normal', {
      weights: ['400'],
      subsets: ['vietnamese', 'latin'],
    });
    return {
      fontFamily: info.fontFamily,
      waitUntilDone: () => info.waitUntilDone().then(() => undefined).catch(() => undefined),
    };
  })();
  return sachLiterata400Cache;
}

function loadSachNotoSerif500(): Promise<{
  fontFamily: string;
  waitUntilDone: () => Promise<void>;
}> {
  if (sachNotoSerif500Cache) return sachNotoSerif500Cache;
  sachNotoSerif500Cache = (async () => {
    const mod = await import('@remotion/google-fonts/NotoSerif');
    const info = mod.loadFont('normal', {
      weights: ['500'],
      subsets: ['vietnamese', 'latin'],
    });
    return {
      fontFamily: info.fontFamily,
      waitUntilDone: () => info.waitUntilDone().then(() => undefined).catch(() => undefined),
    };
  })();
  return sachNotoSerif500Cache;
}

/**
 * TQ25 + TQ26 + TQ28: Lớp phủ Ảnh Bìa hỗ trợ 2 kiểu:
 * - `'nhan'` (mặc định): Nhãn hộp trà (`x80..1000`, `y470..1450`), viền đôi 3px/1px, CHÉN XX không chấm đỏ,
 *   tiêu đề VIẾT HOA mảnh 400, nét kẻ `y=1300`, `• TRÀ NGUỘI` kèm chấm đỏ 10px bên trái.
 * - `'lon'` (TQ25): Tiêu đề lớn tự do không khung, giữ bit-exact với TQ25.
 */
export const CoverOverlay: React.FC<CoverOverlayProps> = ({
  layout,
  palette,
  quoteFont,
  isTsPaper = false,
  isMepInk = false,
  isPrintInk = false,
  labelWeightOverride,
}) => {
  const activeQuoteFont = normalizeQuoteFont(quoteFont);
  const [loadedExtraFamily, setLoadedExtraFamily] = useState<
    Partial<Record<QuoteFontId, string>>
  >({});
  const [nhanLabelFamily, setNhanLabelFamily] = useState<string | null>(null);
  const [sachLiterataFamily, setSachLiterataFamily] = useState<string | null>(null);
  const [sachNoto500Family, setSachNoto500Family] = useState<string | null>(null);
  const activeNhanLabelWeight: 300 | 400 =
    labelWeightOverride ?? COVER_NHAN_LAYOUT.cupLabel.fontWeight;
  const isNhanStyle = layout.style === 'nhan';
  const isSachStyle = layout.style === 'sach';

  useEffect(() => {
    let active = true;
    const handle = delayRender(`CoverOverlay:waitFonts:${activeQuoteFont}:${layout.style}:${activeNhanLabelWeight}`);

    const waitTasks: Promise<unknown>[] = [
      waitBeVietnamProNormal().catch(() => undefined),
    ];

    if (isNhanStyle || isSachStyle) {
      const weightKey: '300' | '400' =
        isSachStyle ? '300' : activeNhanLabelWeight === 300 ? '300' : '400';
      waitTasks.push(
        loadNhanBeVietnamWeight(weightKey)
          .then(async (info) => {
            await info.waitUntilDone();
            if (active) {
              setNhanLabelFamily(info.fontFamily);
            }
          })
          .catch(() => undefined)
      );
    }

    if (isSachStyle) {
      waitTasks.push(
        loadSachLiterata400()
          .then(async (info) => {
            await info.waitUntilDone();
            if (active) {
              setSachLiterataFamily(info.fontFamily);
            }
          })
          .catch(() => undefined),
        loadSachNotoSerif500()
          .then(async (info) => {
            await info.waitUntilDone();
            if (active) {
              setSachNoto500Family(info.fontFamily);
            }
          })
          .catch(() => undefined)
      );
    }

    if (activeQuoteFont === 'cu') {
      waitTasks.push(waitNotoSerifNormal().catch(() => undefined));
    } else {
      waitTasks.push(
        loadExtraQuoteFont(activeQuoteFont)
          .then(async (info) => {
            await info.waitUntilDone();
            if (active) {
              setLoadedExtraFamily((prev) => ({
                ...prev,
                [activeQuoteFont]: info.fontFamily,
              }));
            }
          })
          .catch(() => undefined)
      );
    }

    Promise.all(waitTasks).finally(() => {
      continueRender(handle);
    });

    return () => {
      active = false;
      continueRender(handle);
    };
  }, [activeQuoteFont, isNhanStyle, isSachStyle, activeNhanLabelWeight, layout.style]);

  const labelFontStack = `"${
    (isNhanStyle || isSachStyle) && nhanLabelFamily
      ? nhanLabelFamily
      : beVietnamProFontFamily
  }", "Be Vietnam Pro", system-ui, sans-serif`;
  const titleFontStack = buildQuoteFontStack(
    activeQuoteFont,
    activeQuoteFont === 'cu'
      ? notoSerifFontFamily
      : loadedExtraFamily[activeQuoteFont]
  );

  const isDark = isDarkThemePalette(palette.id);

  if (layout.style === 'nhan') {
    const f = layout.nhanFrame ?? COVER_NHAN_LAYOUT.frame;
    const labelColor = isDark
      ? palette.inkPrimary
      : isPrintInk
        ? '#241F1B'
        : COVER_NHAN_LAYOUT.frame.lightInk;
    const titleColor = isDark
      ? palette.inkPrimary
      : isPrintInk
        ? '#241F1B'
        : isMepInk
          ? '#211912'
          : COVER_NHAN_LAYOUT.frame.lightInk;
    const dotColor = isDark
      ? palette.accentText || palette.accent
      : palette.accent;
    const div = layout.divider ?? COVER_NHAN_LAYOUT.divider;
    const brand = layout.brand ?? {
      text: layout.brandText || 'TRÀ NGUỘI',
      centerY: COVER_NHAN_LAYOUT.brand.centerY,
      fontSize: COVER_NHAN_LAYOUT.brand.fontSize,
      dotDiameter: COVER_NHAN_LAYOUT.brand.dotDiameter,
      dotGap: COVER_NHAN_LAYOUT.brand.dotGap,
    };
    const centerYs = layout.title.lineCenterYs ?? [
      COVER_NHAN_LAYOUT.title.singleLineCenterY,
    ];

    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          mixBlendMode: !isDark && isTsPaper ? 'multiply' : 'normal',
        }}
      >
        {/* Khung ngoài 3px (x80..1000, y470..1450) */}
        <div
          style={{
            position: 'absolute',
            left: f.left,
            top: f.top,
            width: f.width,
            height: f.height,
            border: `${f.outerStroke}px solid ${labelColor}`,
            boxSizing: 'border-box',
          }}
        >
          {/* Viền trong 1px cách vào 16px */}
          <div
            style={{
              position: 'absolute',
              left: f.innerInset - f.outerStroke,
              top: f.innerInset - f.outerStroke,
              right: f.innerInset - f.outerStroke,
              bottom: f.innerInset - f.outerStroke,
              border: `${f.innerStroke}px solid ${labelColor}`,
              opacity: 0.72,
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Hàng số Chén: CHÉN XX — Be Vietnam Pro 400 (hoặc biến thể B 300), 36px, 0.24em, tâm y=566, KHÔNG chấm đỏ */}
        <div
          style={{
            position: 'absolute',
            top: layout.cupLabel.centerY ?? COVER_NHAN_LAYOUT.cupLabel.centerY,
            left: 0,
            width: layout.canvasWidth,
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: labelFontStack,
            fontWeight: activeNhanLabelWeight,
            fontSize: layout.cupLabel.fontSize,
            lineHeight: 1,
            letterSpacing: COVER_NHAN_LAYOUT.cupLabel.letterSpacing,
            paddingLeft: COVER_NHAN_LAYOUT.cupLabel.letterSpacing,
            color: labelColor,
            textTransform: 'uppercase',
            userSelect: 'none',
          }}
        >
          {layout.cupLabel.text}
        </div>

        {/* Tiêu đề VIẾT HOA — Noto Serif (hoặc TN_CHU_FONT) trọng 500, giãn 0.04em */}
        {layout.title.lines.map((line, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: centerYs[idx] ?? centerYs[0],
              left: 0,
              width: layout.canvasWidth,
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: titleFontStack,
              fontSize: layout.title.fontSize,
              fontWeight: COVER_NHAN_LAYOUT.title.fontWeight,
              lineHeight: 1.05,
              letterSpacing: COVER_NHAN_LAYOUT.title.letterSpacing,
              paddingLeft: COVER_NHAN_LAYOUT.title.letterSpacing,
              color: titleColor,
              whiteSpace: 'nowrap',
              textAlign: 'center',
            }}
          >
            {line}
          </div>
        ))}

        {/* Nét kẻ mảnh y=1300, x=450..630 (180x2px) */}
        <div
          style={{
            position: 'absolute',
            left: div.left,
            top: div.y,
            width: div.width,
            height: div.height,
            backgroundColor: labelColor,
            opacity: 0.78,
          }}
        />

        {/* Dòng • TRÀ NGUỘI (chấm đỏ 12px bên trái, cách 14px) tại tâm y=1355 */}
        <div
          style={{
            position: 'absolute',
            top: brand.centerY,
            left: 0,
            width: layout.canvasWidth,
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            userSelect: 'none',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: brand.dotGap,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: brand.dotDiameter,
                height: brand.dotDiameter,
                borderRadius: '50%',
                backgroundColor: dotColor,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: labelFontStack,
                fontWeight: activeNhanLabelWeight,
                fontSize: brand.fontSize,
                lineHeight: 1,
                letterSpacing: COVER_NHAN_LAYOUT.brand.letterSpacing,
                marginRight: `-${COVER_NHAN_LAYOUT.brand.letterSpacing}`,
                color: labelColor,
                textTransform: 'uppercase',
              }}
            >
              {brand.text}
            </span>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  if (layout.style === 'sach') {
    const hdr = layout.brand ?? {
      text: layout.brandText || 'TRÀ NGUỘI',
      centerY: COVER_SACH_LAYOUT.header.centerY,
      fontSize: COVER_SACH_LAYOUT.header.fontSize,
      dotDiameter: COVER_SACH_LAYOUT.header.dotDiameter,
      dotGap: COVER_SACH_LAYOUT.header.dotGap,
    };
    const secondaryColor = palette.inkSecondary;
    const mainInkColor = isDark
      ? palette.inkPrimary
      : isPrintInk
        ? '#241F1B'
        : isMepInk
          ? '#211912'
          : palette.inkPrimary;
    const dotColor = isDark
      ? palette.accentText || palette.accent
      : palette.accent;
    const sachTitleFontStack =
      activeQuoteFont === 'cu'
        ? `"${sachNoto500Family || notoSerifFontFamily}", "Noto Serif", Georgia, serif`
        : titleFontStack;
    const literataStack = `"${sachLiterataFamily || 'Literata'}", "Literata", Georgia, serif`;
    const baselineYs = layout.title.lineBaselineYs ?? [
      COVER_SACH_LAYOUT.title.singleLineBaselineY,
    ];
    const numBlock = layout.cupNumberBlock;

    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          mixBlendMode: !isDark && isTsPaper ? 'multiply' : 'normal',
        }}
      >
        {/* Header • TRÀ NGUỘI tại y=566 — điểm đỏ duy nhất của bìa */}
        <div
          style={{
            position: 'absolute',
            top: hdr.centerY,
            left: 0,
            width: layout.canvasWidth,
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            userSelect: 'none',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: hdr.dotGap,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: hdr.dotDiameter,
                height: hdr.dotDiameter,
                borderRadius: '50%',
                backgroundColor: dotColor,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: labelFontStack,
                fontWeight: COVER_SACH_LAYOUT.header.fontWeight,
                fontSize: hdr.fontSize,
                lineHeight: 1,
                letterSpacing: COVER_SACH_LAYOUT.header.letterSpacing,
                marginRight: `-${COVER_SACH_LAYOUT.header.letterSpacing}`,
                color: secondaryColor,
                textTransform: 'uppercase',
              }}
            >
              {hdr.text}
            </span>
          </div>
        </div>

        {/* Tên Chén UPPERCASE — Noto Serif 500, tracking 0.075em, căn baseline */}
        {layout.title.lines.map((line, idx) => {
          const baseY = baselineYs[idx] ?? baselineYs[0];
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                top: Math.round(baseY - layout.title.fontSize * 0.78),
                left: 0,
                width: layout.canvasWidth,
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'center',
                fontFamily: sachTitleFontStack,
                fontSize: layout.title.fontSize,
                fontWeight: COVER_SACH_LAYOUT.title.fontWeight,
                lineHeight: 1,
                letterSpacing: COVER_SACH_LAYOUT.title.letterSpacing,
                paddingLeft: COVER_SACH_LAYOUT.title.letterSpacing,
                color: mainInkColor,
                whiteSpace: 'nowrap',
                textAlign: 'center',
              }}
            >
              {line}
            </div>
          );
        })}

        {/* Phụ đề = câu lật (Literata 400, 29→24px, inkSecondary, KHÔNG đỏ) */}
        {layout.subtitle &&
          layout.subtitle.lines.map((line, idx) => {
            const baseY =
              layout.subtitle!.baselineYs[idx] ?? layout.subtitle!.baselineYs[0];
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  top: Math.round(baseY - layout.subtitle!.fontSize * 0.78),
                  left: 0,
                  width: layout.canvasWidth,
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'center',
                  fontFamily: literataStack,
                  fontSize: layout.subtitle!.fontSize,
                  fontWeight: COVER_SACH_LAYOUT.subtitle.fontWeight,
                  lineHeight: 1,
                  color: secondaryColor,
                  whiteSpace: 'nowrap',
                  textAlign: 'center',
                }}
              >
                {line}
              </div>
            );
          })}

        {/* Số chén (VD: 21) — Literata 400 96px + 2 gạch ngang mảnh 80px hai bên */}
        {numBlock && (
          <div
            style={{
              position: 'absolute',
              top: Math.round(numBlock.baselineY - numBlock.fontSize * 0.78),
              left: 0,
              width: layout.canvasWidth,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              userSelect: 'none',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: numBlock.ruleGap,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: numBlock.ruleWidth,
                  height: numBlock.ruleHeight,
                  backgroundColor: secondaryColor,
                  opacity: 0.65,
                  transform: 'translateY(4px)',
                }}
              />
              <span
                style={{
                  fontFamily: literataStack,
                  fontSize: numBlock.fontSize,
                  fontWeight: COVER_SACH_LAYOUT.cupNumber.fontWeight,
                  lineHeight: 1,
                  color: mainInkColor,
                  fontVariantNumeric: 'lining-nums',
                }}
              >
                {numBlock.text}
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: numBlock.ruleWidth,
                  height: numBlock.ruleHeight,
                  backgroundColor: secondaryColor,
                  opacity: 0.65,
                  transform: 'translateY(4px)',
                }}
              />
            </div>
          </div>
        )}
      </AbsoluteFill>
    );
  }

  // Kiểu 'lon' (TQ25 bit-exact)
  const inkColor =
    isPrintInk && palette.id === 'MINIMAL_LIGHT'
      ? '#241F1B'
      : isMepInk && palette.id === 'MINIMAL_LIGHT'
        ? '#211912'
        : palette.inkPrimary;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        mixBlendMode: isTsPaper ? 'multiply' : 'normal',
      }}
    >
      {/* Nhãn CHÉN XX + chấm đỏ nhỏ */}
      <div
        style={{
          position: 'absolute',
          top: layout.cupLabel.top,
          left: 0,
          width: layout.canvasWidth,
          height: layout.cupLabel.height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          fontFamily: labelFontStack,
          fontWeight: COVER_LAYOUT.cupLabel.fontWeight,
          fontSize: layout.cupLabel.fontSize,
          lineHeight: 1.05,
          letterSpacing: COVER_LAYOUT.cupLabel.letterSpacing,
          color: inkColor,
          textTransform: 'uppercase',
          userSelect: 'none',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: COVER_LAYOUT.cupLabel.dotSize,
            height: COVER_LAYOUT.cupLabel.dotSize,
            borderRadius: '50%',
            backgroundColor: palette.accent,
            flexShrink: 0,
            transform: 'translateY(-1px)',
          }}
        />
        <span>{layout.cupLabel.text}</span>
      </div>

      {/* Tiêu đề chính (tối đa 2 dòng cân, Noto Serif hoặc TN_CHU_FONT) */}
      <div
        style={{
          position: 'absolute',
          top: layout.title.top,
          left: layout.title.left,
          width: layout.title.width,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          fontFamily: titleFontStack,
          fontSize: layout.title.fontSize,
          lineHeight: COVER_LAYOUT.title.lineHeight,
          fontWeight: 600,
          letterSpacing: '-0.015em',
          color: inkColor,
          textAlign: 'center',
          textWrap: 'balance',
        }}
      >
        {layout.title.lines.map((line, idx) => (
          <div
            key={idx}
            style={{
              whiteSpace: 'nowrap',
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
