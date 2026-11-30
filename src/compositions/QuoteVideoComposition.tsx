import React from 'react';
import {
  AbsoluteFill,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { VideoInputProps } from '../schemas/videoSchema';
import { THEME_PALETTES, ThemePalette, LAYOUT_TOKENS } from '../theme/palettes';
import {
  isTsPaperTexture,
  normalizePaperInk,
  normalizeQuoteFont,
  resolveTsLibrarySheet,
} from '../theme/paperLibrary';
import { computeTimelineSync, TimelineSyncResult } from '../engine/timelineSync';
import {
  LayoutGeometry,
  ResolvedVisualDNA,
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../engine/visualDnaResolver';
import { resolveStageScript } from '../stage/stageScriptRegistry';
import { StageScript } from '../stage/stageScriptSchema';
import {
  MinimalistBackground,
  PaperDiagonalLightOverlay,
} from '../components/MinimalistBackground';
import { MotionStageRouter } from '../components/MotionStageRouter';
import { AdaptiveTypography } from '../components/AdaptiveTypography';
import { BgmController } from '../components/BgmController';
import { CoverOverlay } from '../components/CoverOverlay';
import { computeCoverLayout, normalizeCoverStyle } from '../theme/coverLayout';

const CoverCompositionView: React.FC<{
  props: VideoInputProps;
  sync: TimelineSyncResult;
  palette: ThemePalette;
  resolvedScript: StageScript | null;
  visualDNA: ResolvedVisualDNA;
  layoutGeo: LayoutGeometry;
  isTsPaper: boolean;
  isMepInk: boolean;
  hasDiagonalLight: boolean;
}> = ({
  props,
  sync,
  palette,
  resolvedScript,
  visualDNA,
  layoutGeo,
  isTsPaper,
  isMepInk,
  hasDiagonalLight,
}) => {
  const frame = useCurrentFrame();
  const coverLayout = computeCoverLayout({
    props,
    sync,
    script: resolvedScript,
    visualDNA,
    coverFrame: frame,
    quoteFontId: normalizeQuoteFont(props.quoteFont),
    coverStyle: normalizeCoverStyle(props.coverStyle),
  });

  return (
    <AbsoluteFill>
      <MinimalistBackground
        palette={palette}
        brandText={props.brandText}
        title={props.title}
        jobId={props.id}
        sync={sync}
        visualDNA={visualDNA}
        grainBoost={props.grainBoost}
        paperMode={props.paperMode}
        paperStrength={props.paperStrength}
        paperTexture={props.paperTexture}
        paperTone={props.paperTone}
        hideHeader={true}
      />
      {hasDiagonalLight && (
        <PaperDiagonalLightOverlay
          lightMode={props.paperLight as 'n3' | 'n5'}
        />
      )}
      <MotionStageRouter
        props={props}
        sync={sync}
        palette={palette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
        coverStageOverride={coverLayout.stage}
      />
      <CoverOverlay
        layout={coverLayout}
        palette={palette}
        quoteFont={normalizeQuoteFont(props.quoteFont)}
        isTsPaper={isTsPaper}
        isMepInk={isMepInk}
        labelWeightOverride={props.coverLabelWeight}
      />
    </AbsoluteFill>
  );
};

export const QuoteVideoComposition: React.FC<VideoInputProps> = (props) => {
  const { fps } = useVideoConfig();
  const palette = THEME_PALETTES[props.themeId] ?? THEME_PALETTES.MINIMAL_LIGHT;
  const sync = computeTimelineSync(props, fps);
  const activeSceneId = props.motion.sceneId || props.motion.archetype;
  const resolvedScript = resolveStageScript(
    activeSceneId,
    props.motion.stageScript
  );
  const visualDNA = resolveVisualDNA(props, resolvedScript);
  const layoutGeo = resolveLayoutGeometry(
    visualDNA.layout,
    visualDNA.brushOrientation
  );

  const tsResolved =
    props.paperMode === 'giay'
      ? resolveTsLibrarySheet(props.paperTexture, props.id || '01')
      : null;
  const isTsPaper =
    tsResolved !== null ||
    (props.paperMode === 'giay' && isTsPaperTexture(props.paperTexture));
  const activePaperInk = tsResolved ? normalizePaperInk(props.paperInk) : 'off';
  const inkMaskId = tsResolved
    ? `tq16-ink-${tsResolved.sheetId}-${activePaperInk}`
    : '';
  const inkEdgeFilterId = tsResolved
    ? `tq18-mep-${tsResolved.sheetId}`
    : '';
  const hasDiagonalLight =
    props.paperMode === 'giay' &&
    !isTsPaper &&
    (props.paperLight === 'n3' || props.paperLight === 'n5');

  if (props.coverMode === true) {
    return (
      <CoverCompositionView
        props={props}
        sync={sync}
        palette={palette}
        resolvedScript={resolvedScript}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
        isTsPaper={isTsPaper}
        isMepInk={activePaperInk === 'mep'}
        hasDiagonalLight={hasDiagonalLight}
      />
    );
  }

  return (
    <AbsoluteFill>
      {/* 1. Lớp nền Swiss Editorial Grid, Ánh sáng Gobo, Vi hạt bụi trà & Header tự tan mực */}
      <MinimalistBackground
        palette={palette}
        brandText={props.brandText}
        title={props.title}
        jobId={props.id}
        sync={sync}
        visualDNA={visualDNA}
        grainBoost={props.grainBoost}
        paperMode={props.paperMode}
        paperStrength={props.paperStrength}
        paperTexture={props.paperTexture}
        paperTone={props.paperTone}
      />

      {hasDiagonalLight ? (
        <>
          {/* 2. Chữ thấm mực multiply + ánh sáng chéo nhân lên CẢ giấy & chữ, giữ sân khấu nguyên sắc */}
          <AbsoluteFill style={{ mixBlendMode: 'multiply' }}>
            <AdaptiveTypography
              props={props}
              sync={sync}
              palette={palette}
              visualDNA={visualDNA}
              layoutGeo={layoutGeo}
            />
          </AbsoluteFill>
          <PaperDiagonalLightOverlay
            lightMode={props.paperLight as 'n3' | 'n5'}
          />
          <MotionStageRouter
            props={props}
            sync={sync}
            palette={palette}
            visualDNA={visualDNA}
            layoutGeo={layoutGeo}
          />
        </>
      ) : isTsPaper && tsResolved && activePaperInk === 'mep' ? (
        <>
          {/* 2. TQ18: Mép mực thật — đổi hình dạng bờ nét <=0.75px + đọng mực không đều + lỗ li ti ~2-4% + nâu đen, KHÔNG làm nhạt lõi chữ */}
          <svg
            width={0}
            height={0}
            aria-hidden="true"
            style={{ position: 'absolute', pointerEvents: 'none' }}
          >
            <defs>
              <filter
                id={inkEdgeFilterId}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={LAYOUT_TOKENS.width}
                height={LAYOUT_TOKENS.height}
                colorInterpolationFilters="sRGB"
              >
                <feImage
                  href={staticFile(
                    `nen-giay/thu-vien/muc/${tsResolved.sheetId}.png`
                  )}
                  x={0}
                  y={0}
                  width={LAYOUT_TOKENS.width}
                  height={LAYOUT_TOKENS.height}
                  preserveAspectRatio="none"
                  result="fiber"
                />
                {/* Kênh R = fiber, G = fiber dịch (dx=3, dy=5) tạo nhiễu 2D đẳng hướng cho bờ nét */}
                <feColorMatrix
                  in="fiber"
                  type="matrix"
                  values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1"
                  result="fiberR"
                />
                <feOffset in="fiber" dx={3} dy={5} result="fiberShift" />
                <feColorMatrix
                  in="fiberShift"
                  type="matrix"
                  values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1"
                  result="fiberG"
                />
                <feComposite
                  in="fiberR"
                  in2="fiberG"
                  operator="arithmetic"
                  k1={0}
                  k2={1}
                  k3={1}
                  k4={0}
                  result="dispMap"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="dispMap"
                  scale={1.2}
                  xChannelSelector="R"
                  yChannelSelector="G"
                  result="roughInk"
                />
                {/* Đậm không đều trong lòng nét ở rãnh giấy tối (alpha giữ nguyên 1) */}
                <feComponentTransfer in="fiber" result="poolRGB">
                  <feFuncR
                    type="table"
                    tableValues="1 1 1 1 1 0.98 0.94 0.89 0.84 0.78 0.72"
                  />
                  <feFuncG
                    type="table"
                    tableValues="1 1 1 1 1 0.98 0.94 0.89 0.84 0.78 0.72"
                  />
                  <feFuncB
                    type="table"
                    tableValues="1 1 1 1 1 0.98 0.94 0.89 0.84 0.78 0.72"
                  />
                  <feFuncA type="discrete" tableValues="1" />
                </feComponentTransfer>
                <feComposite
                  in="roughInk"
                  in2="poolRGB"
                  operator="arithmetic"
                  k1={1}
                  k2={0}
                  k3={0}
                  k4={0}
                  result="pooledInk"
                />
                {/* Lỗ li ti ~2-3.5% tại đỉnh sợi giấy sáng nhất (fiber <= 0.05), phần lõi còn lại giữ alpha = 1 */}
                <feColorMatrix
                  in="fiber"
                  type="matrix"
                  values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1 0 0 0 0"
                  result="fiberAsAlpha"
                />
                <feComponentTransfer in="fiberAsAlpha" result="pinholeMask">
                  <feFuncA
                    type="table"
                    tableValues="0.38 0.88 0.95 0.98 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1"
                  />
                </feComponentTransfer>
                <feComposite
                  in="pooledInk"
                  in2="pinholeMask"
                  operator="in"
                />
              </filter>
            </defs>
          </svg>
          <AbsoluteFill style={{ mixBlendMode: 'multiply' }}>
            <AbsoluteFill
              style={{
                filter: `url(#${inkEdgeFilterId})`,
                ...(tsResolved.flipX ? { transform: 'scaleX(-1)' } : {}),
              }}
            >
              <AbsoluteFill
                style={
                  tsResolved.flipX ? { transform: 'scaleX(-1)' } : undefined
                }
              >
                <AdaptiveTypography
                  props={props}
                  sync={sync}
                  palette={palette}
                  visualDNA={visualDNA}
                  layoutGeo={layoutGeo}
                  inkSoftMode="mep"
                />
              </AbsoluteFill>
            </AbsoluteFill>
          </AbsoluteFill>
          <MotionStageRouter
            props={props}
            sync={sync}
            palette={palette}
            visualDNA={visualDNA}
            layoutGeo={layoutGeo}
          />
        </>
      ) : isTsPaper ? (
        <>
          {/* 2. TQ15/TQ16: Tấm thư viện đã có sẵn ánh sáng, chữ nhân multiply lên tấm; nếu bật TN_MUC áp mặt nạ thớ giấy tĩnh */}
          {tsResolved && activePaperInk !== 'off' && (
            <svg
              width={0}
              height={0}
              aria-hidden="true"
              style={{ position: 'absolute', pointerEvents: 'none' }}
            >
              <defs>
                <mask
                  id={inkMaskId}
                  maskUnits="userSpaceOnUse"
                  maskContentUnits="userSpaceOnUse"
                  x={0}
                  y={0}
                  width={LAYOUT_TOKENS.width}
                  height={LAYOUT_TOKENS.height}
                  style={{ maskType: 'luminance' }}
                >
                  <rect
                    x={0}
                    y={0}
                    width={LAYOUT_TOKENS.width}
                    height={LAYOUT_TOKENS.height}
                    fill="#ffffff"
                  />
                  <image
                    href={staticFile(
                      `nen-giay/thu-vien/muc/${tsResolved.sheetId}.png`
                    )}
                    x={0}
                    y={0}
                    width={LAYOUT_TOKENS.width}
                    height={LAYOUT_TOKENS.height}
                    preserveAspectRatio="none"
                    transform={
                      tsResolved.flipX
                        ? `translate(${LAYOUT_TOKENS.width} 0) scale(-1 1)`
                        : undefined
                    }
                    opacity={activePaperInk === 'vua' ? 0.15 : 0.08}
                  />
                </mask>
              </defs>
            </svg>
          )}
          <AbsoluteFill
            style={{
              mixBlendMode: 'multiply',
              ...(tsResolved && activePaperInk !== 'off'
                ? {
                    mask: `url(#${inkMaskId})`,
                    WebkitMask: `url(#${inkMaskId})`,
                  }
                : {}),
            }}
          >
            <AdaptiveTypography
              props={props}
              sync={sync}
              palette={palette}
              visualDNA={visualDNA}
              layoutGeo={layoutGeo}
              inkSoftMode={activePaperInk}
            />
          </AbsoluteFill>
          <MotionStageRouter
            props={props}
            sync={sync}
            palette={palette}
            visualDNA={visualDNA}
            layoutGeo={layoutGeo}
          />
        </>
      ) : (
        <>
          {/* 2. Sân khấu Animation theo Archetype Bố cục & 4 Cơ chế Điểm Lật Pivot */}
          <MotionStageRouter
            props={props}
            sync={sync}
            palette={palette}
            visualDNA={visualDNA}
            layoutGeo={layoutGeo}
          />

          {/* 3. Sân khấu Chữ tự thích ứng (Cọ dọc / Cọ ngang & Vùng chữ biến thiên theo visualDNA) */}
          <AdaptiveTypography
            props={props}
            sync={sync}
            palette={palette}
            visualDNA={visualDNA}
            layoutGeo={layoutGeo}
          />
        </>
      )}

      {/* 4. Âm thanh Gốc Foley Stereo -14.0 LUFS khớp từng frame Pivot */}
      <BgmController videoProps={props} sync={sync} />
    </AbsoluteFill>
  );
};
