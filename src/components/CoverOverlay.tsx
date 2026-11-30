import React, { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import { ThemePalette } from '../theme/palettes';
import { ComputedCoverLayout, COVER_LAYOUT } from '../theme/coverLayout';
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
}

/**
 * TQ25: Lớp chữ tối giản dành riêng cho chế độ Ảnh Bìa (`coverMode`).
 * Chỉ hiển thị "CHÉN XX" + chấm đỏ nhỏ + `props.title` (tối đa 2 dòng cân),
 * tuyệt đối không hiện nội dung thơ, con dấu "• TRÀ NGUỘI" hay header cũ.
 */
export const CoverOverlay: React.FC<CoverOverlayProps> = ({
  layout,
  palette,
  quoteFont,
  isTsPaper = false,
  isMepInk = false,
}) => {
  const activeQuoteFont = normalizeQuoteFont(quoteFont);
  const [loadedExtraFamily, setLoadedExtraFamily] = useState<
    Partial<Record<QuoteFontId, string>>
  >({});

  useEffect(() => {
    let active = true;
    const handle = delayRender(`CoverOverlay:waitFonts:${activeQuoteFont}`);

    const waitTasks: Promise<unknown>[] = [
      waitBeVietnamProNormal().catch(() => undefined),
    ];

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
  }, [activeQuoteFont]);

  const labelFontStack = `"${beVietnamProFontFamily}", "Be Vietnam Pro", system-ui, sans-serif`;
  const titleFontStack = buildQuoteFontStack(
    activeQuoteFont,
    activeQuoteFont === 'cu'
      ? notoSerifFontFamily
      : loadedExtraFamily[activeQuoteFont]
  );

  const inkColor =
    isMepInk && palette.id === 'MINIMAL_LIGHT' ? '#211912' : palette.inkPrimary;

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
