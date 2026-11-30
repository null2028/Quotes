import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { VideoInputProps } from '../schemas/videoSchema';
import { TimelineSyncResult } from '../engine/timelineSync';
import { evaluateMotionState } from '../engine/motionPhysics';
import { ThemePalette, LAYOUT_TOKENS } from '../theme/palettes';
import { resolveSceneComponent } from '../scenes/vaultIndex';
import { resolveStageScript } from '../stage/stageScriptRegistry';
import { DeclarativeStagePlayer } from '../stage/DeclarativeStagePlayer';
import { isPaperLightFromLeft } from './MinimalistBackground';
import { CoverStageOverride } from '../theme/coverLayout';
import {
  LayoutGeometry,
  ResolvedVisualDNA,
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../engine/visualDnaResolver';

export const MotionStageRouter: React.FC<{
  props: VideoInputProps;
  sync: TimelineSyncResult;
  palette: ThemePalette;
  visualDNA?: ResolvedVisualDNA;
  layoutGeo?: LayoutGeometry;
  coverStageOverride?: CoverStageOverride;
}> = ({ props, sync, palette, visualDNA, layoutGeo, coverStageOverride }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const evaluatedState = evaluateMotionState(
    frame,
    fps,
    sync.pivotFrame,
    sync.allTextFinishedFrame,
    sync.durationInFrames,
    props.motion
  );

  const activeSceneId = props.motion.sceneId || props.motion.archetype;
  const resolvedScript = resolveStageScript(
    activeSceneId,
    props.motion.stageScript
  );
  const SceneComponent = resolveSceneComponent(activeSceneId);

  const tuning = props.stageTuning ?? {
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    strokeScale: 1,
  };

  const isSemanticScript = Boolean(
    resolvedScript?.tags?.includes('semantic_v1')
  );
  // T8-DNA-b #5: Chén từ Gói Chén khoá scale/offset (cỡ & vị trí do engine quyết), giữ nguyên strokeScale
  const effOffsetX = isSemanticScript ? 0 : tuning.offsetX;
  const effOffsetY = isSemanticScript ? 0 : tuning.offsetY;
  const effScale = isSemanticScript ? 1 : tuning.scale;

  const tunedStrokeWidth = Number(
    (LAYOUT_TOKENS.strokeWidth * (tuning.strokeScale ?? 1)).toFixed(2)
  );

  const activeVisualDNA = visualDNA ?? resolveVisualDNA(props, resolvedScript);
  const activeGeo =
    layoutGeo ??
    resolveLayoutGeometry(
      activeVisualDNA.layout,
      activeVisualDNA.brushOrientation
    );

  const isNhanClipMode = Boolean(coverStageOverride?.clipWindow);
  const clipW = coverStageOverride?.clipWindow;

  const stageElement = (
    <div
      style={{
        position: 'absolute',
        top: coverStageOverride
          ? coverStageOverride.containerTop - (clipW ? clipW.top : 0)
          : activeGeo.stageTop,
        left: coverStageOverride
          ? coverStageOverride.containerLeft - (clipW ? clipW.left : 0)
          : activeGeo.stageLeft,
        width: coverStageOverride ? coverStageOverride.containerWidth : activeGeo.stageWidth,
        height: coverStageOverride ? coverStageOverride.containerHeight : activeGeo.stageHeight,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        overflow: coverStageOverride ? 'visible' : 'hidden',
        border: 'none',
        boxShadow: 'none',
        boxSizing: 'border-box',
      }}
    >
      {resolvedScript ? (
        /* V7.0 Universal Stage Script Engine: Không chồng cameraScale cũ; Gói Chén khoá scale/offset, chỉ giữ strokeScale */
        <div
          style={{
            transform: `translate(${effOffsetX}px, ${effOffsetY}px) scale(${effScale})`,
            transformOrigin: '50% 62.5%',
            willChange: 'transform',
          }}
        >
          <DeclarativeStagePlayer
            script={resolvedScript}
            state={evaluatedState}
            palette={palette}
            strokeWidth={tunedStrokeWidth}
            frame={frame}
            fps={fps}
            durationInFrames={sync.durationInFrames}
            timeline={sync}
            visualDNA={activeVisualDNA}
            stageBox={
              coverStageOverride
                ? {
                    width: coverStageOverride.containerWidth,
                    height: coverStageOverride.containerHeight,
                  }
                : {
                    width: activeGeo.stageWidth,
                    height: activeGeo.stageHeight,
                  }
            }
            frameMode={
              coverStageOverride ? 'NONE' : activeGeo.stageFrameMode
            }
            enablePaperShadows={props.paperMode === 'giay'}
            paperLightFromLeft={isPaperLightFromLeft(props.id)}
          />
        </div>
      ) : (
        /* Tương thích ngược 100% với 12 cảnh gốc & cảnh CUSTOM_*.tsx */
        <div
          style={{
            transform:
              coverStageOverride && coverStageOverride.footScreenY !== undefined
                ? `scale(${coverStageOverride.scale})`
                : `scale(${
                    coverStageOverride
                      ? evaluatedState.cameraScale * coverStageOverride.scale
                      : evaluatedState.cameraScale
                  }) translateY(${evaluatedState.cameraPanY}px)`,
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        >
          <div
            style={{
              transform:
                coverStageOverride && coverStageOverride.footScreenY !== undefined
                  ? 'none'
                  : `translate(${tuning.offsetX}px, ${tuning.offsetY}px) scale(${tuning.scale})`,
              transformOrigin: '50% 62.5%',
              willChange: 'transform',
            }}
          >
            <SceneComponent
              state={evaluatedState}
              palette={palette}
              strokeWidth={tunedStrokeWidth}
              frame={frame}
              fps={fps}
              durationInFrames={sync.durationInFrames}
              timeline={sync}
            />
          </div>
        </div>
      )}
    </div>
  );

  if (isNhanClipMode && clipW) {
    return (
      <div
        style={{
          position: 'absolute',
          left: clipW.left,
          top: clipW.top,
          width: clipW.width,
          height: clipW.height,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        {stageElement}
      </div>
    );
  }

  return stageElement;
};
