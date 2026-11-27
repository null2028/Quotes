import React from 'react';
import { AbsoluteFill, staticFile, useVideoConfig } from 'remotion';
import { VideoInputProps } from '../schemas/videoSchema';
import { THEME_PALETTES, LAYOUT_TOKENS } from '../theme/palettes';
import {
  isTsPaperTexture,
  normalizePaperInk,
  resolveTsLibrarySheet,
} from '../theme/paperLibrary';
import { computeTimelineSync } from '../engine/timelineSync';
import {
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../engine/visualDnaResolver';
import { resolveStageScript } from '../stage/stageScriptRegistry';
import {
  MinimalistBackground,
  PaperDiagonalLightOverlay,
} from '../components/MinimalistBackground';
import { MotionStageRouter } from '../components/MotionStageRouter';
import { AdaptiveTypography } from '../components/AdaptiveTypography';
import { BgmController } from '../components/BgmController';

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
  const hasDiagonalLight =
    props.paperMode === 'giay' &&
    !isTsPaper &&
    (props.paperLight === 'n3' || props.paperLight === 'n5');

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
