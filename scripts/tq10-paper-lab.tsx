import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Img,
  Solid,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { paper, type PaperParams } from '@remotion/effects/paper';
import { TQ10_VARIANTS, type TQ10VariantId } from './tq10-variants';
import { VideoInputProps } from '../src/schemas/videoSchema';
import { QuoteVideoComposition } from '../src/compositions/QuoteVideoComposition';
import { AdaptiveTypography } from '../src/components/AdaptiveTypography';
import { MotionStageRouter } from '../src/components/MotionStageRouter';
import {
  LAYOUT_TOKENS,
  THEME_PALETTES,
} from '../src/theme/palettes';
import { computeTimelineSync } from '../src/engine/timelineSync';
import {
  resolveLayoutGeometry,
  resolveVisualDNA,
} from '../src/engine/visualDnaResolver';
import { resolveStageScript } from '../src/stage/stageScriptRegistry';

/**
 * Nguyên mẫu L3: Bóng lá thật (đường SVG cành + lá viền mềm bằng feGaussianBlur),
 * đổ chéo từ trên trái xuống, trôi chậm và KHÉP VÒNG LẶP theo chu kỳ nguyên K như LightingGoboLayer.
 * Mạnh hơn ở nửa dưới/cạnh, mờ dần lên vùng sân khấu phía trên (y < 760) để không đè hình minh hoạ.
 * Giữ tông trung tính (chỉ giảm sáng nhẹ + dải sáng kem-trắng, không thêm hổ phách).
 */
const RealLeafShadowLayer: React.FC<{
  loopProgress: number;
  durationSec: number;
  leafOpacity: number;
  blurStdDev: number;
}> = ({ loopProgress, durationSec, leafOpacity, blurStdDev }) => {
  const tau = Math.PI * 2;
  const kGobo1 = Math.max(1, Math.round(durationSec / 12.0));
  const kGobo2 = Math.max(2, Math.round(durationSec / 6.0));
  const amp1Scale = kGobo1 >= 2 ? 0.75 : 1.0;
  const w1 = (1 - Math.cos(loopProgress * tau * kGobo1)) * amp1Scale;
  const w2 = 1 - Math.cos(loopProgress * tau * kGobo2);

  const dx1 = w1 * 14;
  const dy1 = w2 * 7;
  const rot1 = (w1 - amp1Scale) * 1.1;

  const dx2 = -w1 * 10;
  const dy2 = w2 * 6;
  const rot2 = (w2 - 1) * 0.9;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Dải sáng chéo mềm kem-trắng từ trên trái xuống */}
      <AbsoluteFill
        style={{
          background: [
            'linear-gradient(128deg, rgba(255,254,251,0.34) 0%, rgba(255,253,249,0.22) 24%, transparent 46%, rgba(255,254,250,0.16) 58%, transparent 74%, rgba(72,66,60,0.085) 100%)',
            'radial-gradient(ellipse 90% 80% at 32% 30%, rgba(255,254,251,0.12) 0%, transparent 60%, rgba(72,66,60,0.09) 100%)',
          ].join(', '),
        }}
      />

      {/* Bóng lá SVG thật với feGaussianBlur + mặt nạ mờ dần lên vùng sân khấu trên */}
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ position: 'absolute', inset: 0 }}
      >
        <defs>
          <filter
            id="tq10LeafBlur"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feGaussianBlur stdDeviation={blurStdDev} />
          </filter>
          {/* Mặt nạ dọc: vùng sân khấu trên (y < 760) rất nhạt (0.18), nửa dưới & mép rõ hơn (0.85..1.0) */}
          <linearGradient id="tq10StageFadeMask" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.16" />
            <stop offset="34%" stopColor="white" stopOpacity="0.22" />
            <stop offset="48%" stopColor="white" stopOpacity="0.72" />
            <stop offset="78%" stopColor="white" stopOpacity="0.96" />
            <stop offset="100%" stopColor="white" stopOpacity="1" />
          </linearGradient>
          <mask id="tq10LeafMask">
            <rect
              x={0}
              y={0}
              width={1080}
              height={1920}
              fill="url(#tq10StageFadeMask)"
            />
          </mask>
        </defs>

        <g mask="url(#tq10LeafMask)" filter="url(#tq10LeafBlur)">
          {/* Nhánh lá 1: đổ chéo từ mép trái giữa xuống vùng dưới phải */}
          <g
            transform={`translate(${dx1.toFixed(2)}, ${dy1.toFixed(2)}) rotate(${rot1.toFixed(2)}, 220, 1180)`}
            fill={`rgba(62, 58, 54, ${leafOpacity.toFixed(3)})`}
          >
            {/* Cành chính mảnh */}
            <path
              d="M -60 880 Q 160 1020 390 1190 T 860 1480"
              fill="none"
              stroke={`rgba(62, 58, 54, ${(leafOpacity * 0.85).toFixed(3)})`}
              strokeWidth={14}
              strokeLinecap="round"
            />
            {/* Các chiếc lá hình mác/bầu dục mềm bám hai bên cành */}
            <path d="M 70 960 C 125 910, 225 905, 270 945 C 220 995, 125 1002, 70 960 Z" />
            <path d="M 155 1030 C 125 1100, 155 1190, 205 1230 C 245 1165, 225 1075, 155 1030 Z" />
            <path d="M 275 1110 C 345 1055, 450 1060, 505 1105 C 445 1160, 345 1162, 275 1110 Z" />
            <path d="M 380 1195 C 345 1275, 380 1365, 435 1405 C 478 1335, 455 1245, 380 1195 Z" />
            <path d="M 520 1280 C 600 1230, 705 1240, 760 1290 C 695 1342, 590 1338, 520 1280 Z" />
            <path d="M 650 1370 C 625 1445, 665 1530, 725 1565 C 760 1495, 730 1412, 650 1370 Z" />
            <path d="M 780 1440 C 865 1395, 965 1410, 1020 1465 C 955 1515, 855 1505, 780 1440 Z" />
          </g>

          {/* Nhánh lá 2: đổ chéo nhẹ góc dưới trái & góc trên phải */}
          <g
            transform={`translate(${dx2.toFixed(2)}, ${dy2.toFixed(2)}) rotate(${rot2.toFixed(2)}, 860, 1620)`}
            fill={`rgba(58, 54, 50, ${(leafOpacity * 0.92).toFixed(3)})`}
          >
            {/* Cụm lá góc dưới trái (gợi tán lá gần, mờ hơn) */}
            <path d="M -40 1660 C 55 1580, 175 1575, 245 1625 C 180 1700, 60 1715, -40 1660 Z" />
            <path d="M 90 1760 C 175 1675, 295 1680, 365 1735 C 295 1815, 175 1825, 90 1760 Z" />
            <path d="M -20 1830 C 75 1780, 185 1795, 250 1860 C 175 1915, 65 1905, -20 1830 Z" />

            {/* Cụm lá thoáng mép phải giữa */}
            <path d="M 860 980 C 930 925, 1030 925, 1105 975 C 1035 1035, 935 1035, 860 980 Z" />
            <path d="M 920 1090 C 985 1045, 1080 1055, 1140 1110 C 1070 1160, 980 1150, 920 1090 Z" />
            {/* Cành thoáng vùng trên trái (rất nhạt nhờ mask 0.16–0.22) */}
            <path d="M -30 220 C 65 175, 175 190, 235 245 C 165 295, 55 285, -30 220 Z" />
            <path d="M 110 315 C 205 270, 315 285, 375 340 C 305 390, 195 380, 110 315 Z" />
          </g>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export interface TQ10LabProps {
  variantId: TQ10VariantId;
  cupProps: VideoInputProps;
}

const TQ10LabScene: React.FC<TQ10LabProps> = ({ variantId, cupProps }) => {
  const cfg = TQ10_VARIANTS[variantId] ?? TQ10_VARIANTS.A;
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  // Đối với A, L1, L2: dùng trực tiếp QuoteVideoComposition thật của hệ thống!
  if (cfg.paperSource === 'p5_default' && cfg.gobo !== 'REAL_LEAF_L3') {
    const mergedProps: VideoInputProps = {
      ...cupProps,
      paperMode: 'giay',
      paperStrength: cfg.paperStrength,
      paperTexture: 'p5',
      ...(cfg.gobo !== 'NONE'
        ? {
            visualDNA: {
              mode: 'CUSTOM',
              layout: 'CLASSIC_TOP_STAGE',
              lightingGobo: cfg.gobo,
              shotMode: 'SOLID_SCENE',
            },
          }
        : {}),
    };
    return <QuoteVideoComposition {...mergedProps} />;
  }

  // Đối với M1, M2, M3, L3, C1: dựng lớp nền giấy/ánh sáng lab + ghép nguyên trạng MotionStageRouter + AdaptiveTypography
  const palette = THEME_PALETTES[cupProps.themeId] || THEME_PALETTES.MINIMAL_LIGHT;
  const sync = computeTimelineSync(cupProps, fps);
  const resolvedStageScript = resolveStageScript(
    cupProps.motion.sceneId || cupProps.motion.archetype,
    cupProps.motion.stageScript
  );
  const visualDNA = resolveVisualDNA(cupProps, resolvedStageScript);
  const layoutGeo = resolveLayoutGeometry(
    visualDNA.layout,
    visualDNA.brushOrientation
  );

  const safeTotalFrames = Math.max(2, durationInFrames);
  const durationSec = safeTotalFrames / Math.max(1, fps || LAYOUT_TOKENS.fps);
  const loopProgress = (frame % safeTotalFrames) / safeTotalFrames;

  const isStrongM3 = cfg.diagonalLight === 'strong_m3';

  return (
    <AbsoluteFill style={{ backgroundColor: '#FAF5ED' }}>
      {/* Lớp chất liệu giấy */}
      {cfg.paperSource === 'p5_default' ? (
        <Img
          src={staticFile('nen-giay/paper-remotion/p5.png')}
          style={{
            position: 'absolute',
            left: -16,
            top: -16,
            width: LAYOUT_TOKENS.width + 32,
            height: LAYOUT_TOKENS.height + 32,
            objectFit: 'cover',
            mixBlendMode: 'multiply',
            opacity: Math.min(1, Math.max(0, 0.58 * cfg.paperStrength)),
            pointerEvents: 'none',
          }}
        />
      ) : (
        <AbsoluteFill
          style={{
            mixBlendMode: 'multiply',
            opacity: cfg.multiplyOpacity ?? 0.5,
            pointerEvents: 'none',
          }}
        >
          <Solid
            width={1080}
            height={1920}
            color={cfg.solidColor ?? '#FBF6EE'}
            effects={[paper(cfg.paperParams ?? {})]}
          />
        </AbsoluteFill>
      )}

      {/* Lớp ánh sáng chéo tĩnh & vignette (default hoặc mạnh hơn ở M3) */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: isStrongM3
            ? [
                'linear-gradient(132deg, rgba(255, 254, 250, 0.44) 0%, rgba(255, 253, 247, 0.18) 34%, transparent 56%, rgba(102, 92, 80, 0.12) 82%, rgba(82, 74, 64, 0.21) 100%)',
                'radial-gradient(ellipse 84% 78% at 44% 46%, rgba(255, 254, 250, 0.10) 0%, transparent 50%, rgba(92, 82, 70, 0.12) 82%, rgba(74, 66, 56, 0.20) 100%)',
              ].join(', ')
            : [
                'linear-gradient(132deg, rgba(255, 253, 248, 0.34) 0%, rgba(255, 252, 245, 0.12) 32%, transparent 56%, rgba(122, 104, 84, 0.085) 84%, rgba(98, 82, 64, 0.14) 100%)',
                'radial-gradient(ellipse 86% 80% at 44% 46%, rgba(255, 253, 248, 0.08) 0%, transparent 54%, rgba(108, 92, 74, 0.085) 86%, rgba(88, 74, 58, 0.135) 100%)',
              ].join(', '),
        }}
      />

      {/* Nguyên mẫu bóng lá thật L3 (khi gobo === REAL_LEAF_L3) */}
      {cfg.gobo === 'REAL_LEAF_L3' && (
        <RealLeafShadowLayer
          loopProgress={loopProgress}
          durationSec={durationSec}
          leafOpacity={cfg.leafOpacity ?? 0.145}
          blurStdDev={cfg.leafBlurStdDev ?? 18}
        />
      )}

      {/* Sân khấu nhân vật + vật đỏ (nguyên trạng Chén 23) */}
      <MotionStageRouter
        props={{
          ...cupProps,
          paperMode: 'giay',
          paperStrength: cfg.paperStrength,
        }}
        palette={palette}
        sync={sync}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />

      {/* Khối chữ quote (nguyên trạng mặc định cu 400/600 từ TQ9) */}
      <AdaptiveTypography
        props={cupProps}
        sync={sync}
        palette={palette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
    </AbsoluteFill>
  );
};

const TQ10LabRoot: React.FC = () => {
  return (
    <Composition
      id="TQ10PaperLab"
      component={TQ10LabScene as React.FC<Record<string, unknown>>}
      durationInFrames={930}
      fps={60}
      width={1080}
      height={1920}
      calculateMetadata={({ props }) => {
        const p = props as unknown as TQ10LabProps;
        if (!p?.cupProps) {
          return { durationInFrames: 930, fps: 60 };
        }
        const sync = computeTimelineSync(p.cupProps, LAYOUT_TOKENS.fps);
        return { durationInFrames: sync.durationInFrames, fps: sync.fps };
      }}
      defaultProps={{
        variantId: 'A',
        cupProps: {} as VideoInputProps,
      }}
    />
  );
};

registerRoot(TQ10LabRoot);
