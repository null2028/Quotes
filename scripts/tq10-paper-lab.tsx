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
import {
  TQ10B_VARIANTS,
  TQ10C_VARIANTS,
  TQ10D_VARIANTS,
  TQ10_VARIANTS,
  TQ13_VARIANTS,
  TQ14_VARIANTS,
  type TQ10VariantId,
  type TQ10bInkParams,
  type TQ10bReliefParams,
  type TQ10bVariantId,
  type TQ10cVariantConfig,
  type TQ10cVariantId,
  type TQ10dVariantConfig,
  type TQ10dVariantId,
  type TQ13VariantConfig,
  type TQ13VariantId,
  type TQ14VariantConfig,
  type TQ14VariantId,
} from './tq10-variants';
import { loadFont as loadBeVietnamProFont } from '@remotion/google-fonts/BeVietnamPro';
import { MinimalistBackground } from '../src/components/MinimalistBackground';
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

export interface TQ10bLabProps {
  variantId: TQ10bVariantId;
  cupProps: VideoInputProps;
}

const ReliefPaperBackground: React.FC<{
  variantId: TQ10bVariantId;
  relief: TQ10bReliefParams;
  frame: number;
  durationInFrames: number;
}> = ({ variantId, relief, frame, durationInFrames }) => {
  const filterId = `tq10b-relief-filter-${variantId}`;
  const specFilterId = `tq10b-spec-filter-${variantId}`;
  const leafBlurId = `tq10b-leaf-blur-${variantId}`;
  const beamMaskId = `tq10b-beam-mask-${variantId}`;

  // Loop phase synced with integer harmonic cycles K (f=0 === f=durationInFrames-1)
  const loopProgress =
    durationInFrames > 1 && frame > 0 && frame < durationInFrames - 1
      ? frame / (durationInFrames - 1)
      : 0;
  const tau = Math.PI * 2;
  const durationSec = durationInFrames / 60;
  const k1 = Math.max(1, Math.round(durationSec / 7.75));
  const k2 = Math.max(2, Math.round(durationSec / 5.15));

  const snapZero = (v: number) => (Math.abs(v) < 1e-6 ? 0 : v);
  const dx1 = relief.animatedLeaves ? snapZero(Math.sin(loopProgress * tau * k1) * 18) : 0;
  const dy1 = relief.animatedLeaves ? snapZero((1 - Math.cos(loopProgress * tau * k1)) * 9) : 0;
  const rot1 = relief.animatedLeaves ? snapZero(Math.sin(loopProgress * tau * k1) * 1.6) : 0;

  const dx2 = relief.animatedLeaves ? snapZero(Math.sin(loopProgress * tau * k2) * -14) : 0;
  const dy2 = relief.animatedLeaves ? snapZero((1 - Math.cos(loopProgress * tau * k2)) * 7) : 0;
  const rot2 = relief.animatedLeaves ? snapZero(Math.sin(loopProgress * tau * k2) * -1.3) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#EFE7DC' }}>
      {/* Base directional cream paper gradient + stage calm preservation */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(132deg, #FBF7F0 0%, #F4EDE2 34%, #EDE4D7 68%, #DFD4C5 100%)',
        }}
      />

      {/* Top-left raking sunlight relief layer (feTurbulence + feDiffuseLighting + feDistantLight) */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'multiply',
          opacity: 0.48,
        }}
      >
        <defs>
          <filter
            id={filterId}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={relief.grainBaseFreq}
              numOctaves={relief.grainOctaves}
              seed="19"
              result="paperTooth"
            />
            <feDiffuseLighting
              in="paperTooth"
              surfaceScale={relief.surfaceScale}
              diffuseConstant={relief.diffuseConstant}
              lightingColor="#FFFDF9"
              result="diffuseOut"
            >
              <feDistantLight
                azimuth={relief.azimuth}
                elevation={relief.elevation}
              />
            </feDiffuseLighting>
            <feComponentTransfer in="diffuseOut" result="balancedRelief">
              <feFuncR type="linear" slope="0.34" intercept="0.69" />
              <feFuncG type="linear" slope="0.34" intercept="0.68" />
              <feFuncB type="linear" slope="0.34" intercept="0.67" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect
          x="0"
          y="0"
          width="1080"
          height="1920"
          fill="#FFFFFF"
          filter={`url(#${filterId})`}
        />
      </svg>

      {/* Optional R3 directional cotton fiber ripple + gentle specular sheen */}
      {relief.fiberSpecular && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            mixBlendMode: 'screen',
            opacity: relief.fiberRippleOpacity,
          }}
        >
          <defs>
            <filter
              id={specFilterId}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.16 0.038"
                numOctaves="2"
                seed="47"
                result="fiberWaves"
              />
              <feSpecularLighting
                in="fiberWaves"
                surfaceScale="1.9"
                specularConstant={relief.specularConstant}
                specularExponent={relief.specularExponent}
                lightingColor="#FFFDF7"
                result="specOut"
              >
                <feDistantLight azimuth={38} elevation={58} />
              </feSpecularLighting>
            </filter>
          </defs>
          <rect
            x="0"
            y="0"
            width="1080"
            height="1920"
            fill="#000000"
            filter={`url(#${specFilterId})`}
          />
        </svg>
      )}

      {/* Leaf shadow & diagonal top-left sunlight pocket (soft edges, stage red-prop safe) */}
      {relief.leafShadows && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            mixBlendMode: 'multiply',
            opacity: relief.leafShadowStrength,
          }}
        >
          <defs>
            <filter id={leafBlurId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation={relief.leafBlurPx} />
            </filter>
            {/* Preserve calm bright paper under upper stage props & center quote readability */}
            <radialGradient id={beamMaskId} cx="46%" cy="35%" r="54%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#F8F3EB" />
              <stop offset="100%" stopColor="#D7CEC1" />
            </radialGradient>
            <linearGradient id={`${beamMaskId}-diag`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFDF9" />
              <stop offset="44%" stopColor="#F9F4EB" />
              <stop offset="76%" stopColor="#E4DBCE" />
              <stop offset="100%" stopColor="#D2C8BA" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="1080" height="1920" fill={`url(#${beamMaskId}-diag)`} />

          {/* Diagonal dappled leaf silhouettes entering from top-left and lower corners */}
          <g filter={`url(#${leafBlurId})`} opacity="0.62">
            <g transform={`translate(${dx1.toFixed(2)}, ${dy1.toFixed(2)}) rotate(${rot1.toFixed(2)} 180 280)`}>
              <ellipse cx="145" cy="210" rx="180" ry="62" transform="rotate(-32 145 210)" fill="#BFB4A6" />
              <ellipse cx="265" cy="360" rx="150" ry="50" transform="rotate(-24 265 360)" fill="#C6BBB0" />
              <ellipse cx="95" cy="760" rx="175" ry="64" transform="rotate(-36 95 760)" fill="#BDB1A3" />
            </g>
            <g transform={`translate(${dx2.toFixed(2)}, ${dy2.toFixed(2)}) rotate(${rot2.toFixed(2)} 920 1200)`}>
              <ellipse cx="940" cy="490" rx="190" ry="66" transform="rotate(28 940 490)" fill="#C3B8AA" />
              <ellipse cx="930" cy="1120" rx="185" ry="70" transform="rotate(-26 930 1120)" fill="#C5BAAC" />
              <ellipse cx="170" cy="1660" rx="220" ry="76" transform="rotate(22 170 1660)" fill="#BDB1A3" />
              <ellipse cx="910" cy="1720" rx="200" ry="68" transform="rotate(-19 910 1720)" fill="#C2B7A8" />
            </g>
          </g>

          {/* Soft bright spotlight recovery across center quote & upper stage */}
          <rect
            x="0"
            y="0"
            width="1080"
            height="1920"
            fill={`url(#${beamMaskId})`}
            opacity="0.72"
          />
        </svg>
      )}
    </AbsoluteFill>
  );
};

const InkFilterDefs: React.FC<{ filterId: string; ink: TQ10bInkParams }> = ({
  filterId,
  ink,
}) => {
  if (ink.mode === 'NORMAL') {
    return null;
  }

  const slope = (ink.grainOpacity * 2.1).toFixed(4);
  const intercept = (1 - ink.grainOpacity * 1.05).toFixed(4);

  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden
    >
      <defs>
        <filter
          id={filterId}
          x="-3%"
          y="-3%"
          width="106%"
          height="106%"
          colorInterpolationFilters="sRGB"
        >
          {/* Paper edge irregularity noise */}
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.18"
            numOctaves="1"
            seed="11"
            result="edgeNoise"
          />
          {ink.displacePx > 0 ? (
            <feDisplacementMap
              in="SourceGraphic"
              in2="edgeNoise"
              scale={ink.displacePx}
              xChannelSelector="R"
              yChannelSelector="G"
              result="displaced"
            />
          ) : (
            <feOffset in="SourceGraphic" dx="0" dy="0" result="displaced" />
          )}

          {/* Micro ink bleed 0.2-0.4px */}
          {ink.bleedPx > 0 ? (
            <feGaussianBlur
              in="displaced"
              stdDeviation={ink.bleedPx}
              result="bled"
            />
          ) : (
            <feOffset in="displaced" dx="0" dy="0" result="bled" />
          )}

          {/* I3 letterpress: inner lighter core + darker capillary pooling rim + subtle pressed shadow */}
          {ink.poolingStrength > 0 ? (
            <>
              <feMorphology
                in="bled"
                operator="erode"
                radius="0.65"
                result="innerCoreMask"
              />
              <feComposite
                in="bled"
                in2="innerCoreMask"
                operator="in"
                result="coreOnly"
              />
              <feComponentTransfer in="coreOnly" result="softCore">
                <feFuncA type="linear" slope="0.93" intercept="0" />
              </feComponentTransfer>
              <feComposite
                in="bled"
                in2="innerCoreMask"
                operator="out"
                result="rimOnly"
              />
              <feComponentTransfer in="rimOnly" result="darkRim">
                <feFuncR type="linear" slope="0.72" intercept="0" />
                <feFuncG type="linear" slope="0.72" intercept="0" />
                <feFuncB type="linear" slope="0.72" intercept="0" />
                <feFuncA
                  type="linear"
                  slope={1 + ink.poolingStrength}
                  intercept="0"
                />
              </feComponentTransfer>
              <feMerge result="pooledInk">
                <feMergeNode in="softCore" />
                <feMergeNode in="darkRim" />
              </feMerge>
            </>
          ) : (
            <feOffset in="bled" dx="0" dy="0" result="pooledInk" />
          )}

          {/* High-frequency ink grain inside ink alpha only (0 bleed outside glyphs) */}
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.48"
            numOctaves="1"
            seed="31"
            result="inkGrainRaw"
          />
          <feComponentTransfer in="inkGrainRaw" result="inkGrainTone">
            <feFuncR type="linear" slope={slope} intercept={intercept} />
            <feFuncG type="linear" slope={slope} intercept={intercept} />
            <feFuncB type="linear" slope={slope} intercept={intercept} />
          </feComponentTransfer>
          <feComposite
            in="inkGrainTone"
            in2="pooledInk"
            operator="in"
            result="clippedGrain"
          />
          <feBlend
            in="pooledInk"
            in2="clippedGrain"
            mode="multiply"
            result="grainedInk"
          />

          {/* Subtle top-left groove shadow lip when debossed */}
          {ink.deboss ? (
            <>
              <feOffset in="bled" dx="-0.45" dy="-0.55" result="grooveShift" />
              <feFlood floodColor="#1E1A16" floodOpacity="0.16" result="grooveTint" />
              <feComposite
                in="grooveTint"
                in2="grooveShift"
                operator="in"
                result="grooveLip"
              />
              <feMerge>
                <feMergeNode in="grooveLip" />
                <feMergeNode in="grainedInk" />
              </feMerge>
            </>
          ) : (
            <feOffset in="grainedInk" dx="0" dy="0" />
          )}
        </filter>
      </defs>
    </svg>
  );
};

export const TQ10bLabScene: React.FC<TQ10bLabProps> = ({
  variantId,
  cupProps,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const variant = TQ10B_VARIANTS[variantId] || TQ10B_VARIANTS.A;

  if (variant.isBaseline) {
    return <QuoteVideoComposition {...cupProps} />;
  }

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const inkFilterId = `tq10b-ink-filter-${variant.id}`;
  const typographyPalette = {
    ...basePalette,
    inkPrimary: variant.ink.bodyColor,
    inkSecondary: variant.ink.secondaryColor,
    accentText: variant.ink.redColor,
  };

  return (
    <AbsoluteFill>
      {variant.relief ? (
        <ReliefPaperBackground
          variantId={variant.id}
          relief={variant.relief}
          frame={frame}
          durationInFrames={durationInFrames}
        />
      ) : (
        <MinimalistBackground
          palette={basePalette}
          brandText={cupProps.brandText}
          title={cupProps.title}
          jobId={cupProps.id}
          sync={sync}
          visualDNA={visualDNA}
          grainBoost={cupProps.grainBoost}
          paperMode={cupProps.paperMode}
          paperStrength={cupProps.paperStrength}
        />
      )}

      {/* Stage props & characters keep original crisp vector rendering and palette */}
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />

      {/* Printed ink typography layer */}
      <InkFilterDefs filterId={inkFilterId} ink={variant.ink} />
      <AbsoluteFill
        style={{
          mixBlendMode: variant.ink.blendMode,
          filter: variant.ink.mode !== 'NORMAL' ? `url(#${inkFilterId})` : undefined,
        }}
      >
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const { fontFamily: tq10cBeVietnamProFont } = loadBeVietnamProFont('normal', {
  weights: ['500', '600'],
  subsets: ['vietnamese', 'latin'],
});

export interface TQ10cLabProps {
  variantId: TQ10cVariantId;
  cupProps: VideoInputProps;
}

const TQ10cPaperBase: React.FC<{ cfg: TQ10cVariantConfig }> = ({ cfg }) => {
  const reliefId = `tq10c-relief-${cfg.id}`;
  const gritId = `tq10c-grit-${cfg.id}`;
  const azimuth = cfg.flipX ? 215 : 325;
  const vEdge = cfg.vignetteStrength;
  const gradAngle = cfg.flipX ? '125deg' : '235deg';

  return (
    <AbsoluteFill style={{ backgroundColor: cfg.paperBaseHex }}>
      {/* Directional sunlit corridor highlight (~8%) + outer horizontal edge vignette 6-10% */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(${gradAngle}, rgba(255,252,246,0.08) 0%, rgba(255,252,246,0.02) 48%, rgba(44,36,28,0.05) 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, rgba(42,34,26,${(vEdge * 0.55).toFixed(
            3
          )}) 0%, rgba(0,0,0,0) 14%, rgba(0,0,0,0) 84%, rgba(42,34,26,${(
            vEdge * 0.68
          ).toFixed(3)}) 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 84% 78% at 50% 44%, rgba(0,0,0,0) 58%, rgba(42,34,26,${(
            vEdge * 0.65
          ).toFixed(3)}) 100%)`,
        }}
      />

      {/* Fine cold-press cotton paper tooth centered at neutral 0.50 in overlay blend mode */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'overlay',
          opacity: cfg.reliefOverlayOpacity,
        }}
      >
        <defs>
          <filter
            id={reliefId}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.22"
              numOctaves="3"
              seed="19"
              result="tooth"
            />
            <feDiffuseLighting
              in="tooth"
              surfaceScale="2.9"
              diffuseConstant="1.0"
              lightingColor="#FFFFFF"
              result="lit"
            >
              <feDistantLight azimuth={azimuth} elevation="44" />
            </feDiffuseLighting>
            <feComponentTransfer in="lit">
              <feFuncR type="linear" slope="0.96" intercept="-0.17" />
              <feFuncG type="linear" slope="0.96" intercept="-0.17" />
              <feFuncB type="linear" slope="0.96" intercept="-0.17" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect
          x="0"
          y="0"
          width="1080"
          height="1920"
          fill="#808080"
          filter={`url(#${reliefId})`}
        />
      </svg>

      {/* Fine high-frequency cotton fiber grit centered at 0.50 */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'overlay',
          opacity: cfg.microGritOpacity,
        }}
      >
        <defs>
          <filter
            id={gritId}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.46"
              numOctaves="1"
              seed="73"
              result="grit"
            />
            <feColorMatrix
              in="grit"
              type="saturate"
              values="0"
              result="monoGrit"
            />
            <feComponentTransfer in="monoGrit">
              <feFuncR type="linear" slope="0.82" intercept="0.09" />
              <feFuncG type="linear" slope="0.82" intercept="0.09" />
              <feFuncB type="linear" slope="0.82" intercept="0.09" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect
          x="0"
          y="0"
          width="1080"
          height="1920"
          fill="#808080"
          filter={`url(#${gritId})`}
        />
      </svg>
    </AbsoluteFill>
  );
};

/**
 * Coordinates in rotated 55-deg shadow frame:
 *   t = 0.81915*x + 0.57358*y   (constant along light direction from top-right to bottom-left)
 *   s = -0.57358*x + 0.81915*y  (distance along stripe from top-right source toward bottom-left)
 */
const COS35 = 0.819152;
const SIN35 = 0.573576;

function shadowPt(t: number, s: number): [number, number] {
  return [COS35 * t - SIN35 * s, SIN35 * t + COS35 * s];
}

function buildLeafPath(
  tCenter: number,
  sCenter: number,
  length: number,
  width: number,
  angleFromBranchDeg: number
): string {
  // Base shadow direction is +125 deg from +x in canvas coordinates (+s vector)
  const rad = ((125 + angleFromBranchDeg) * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const nx = -uy;
  const ny = ux;
  const [cx, cy] = shadowPt(tCenter, sCenter);
  const p0x = cx - ux * length * 0.42;
  const p0y = cy - uy * length * 0.42;
  const p2x = cx + ux * length * 0.58;
  const p2y = cy + uy * length * 0.58;
  const c1x = cx - ux * length * 0.06 + nx * width * 0.62;
  const c1y = cy - uy * length * 0.06 + ny * width * 0.62;
  const c2x = cx - ux * length * 0.06 - nx * width * 0.62;
  const c2y = cy - uy * length * 0.06 - ny * width * 0.62;
  return `M ${p0x.toFixed(1)} ${p0y.toFixed(1)} Q ${c1x.toFixed(1)} ${c1y.toFixed(
    1
  )} ${p2x.toFixed(1)} ${p2y.toFixed(1)} Q ${c2x.toFixed(1)} ${c2y.toFixed(
    1
  )} ${p0x.toFixed(1)} ${p0y.toFixed(1)} Z`;
}

function buildStemRibbonPath(
  tCenter: number,
  sStart: number,
  sEnd: number,
  halfWStart: number,
  halfWEnd: number,
  steps = 16
): string {
  const leftPts: [number, number][] = [];
  const rightPts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const s = sStart + (sEnd - sStart) * u;
    const meander = Math.sin(u * Math.PI * 2.6 + 0.4) * 14 + Math.cos(u * Math.PI * 1.3) * 8;
    const widthPulse = 1 + 0.18 * Math.sin(u * Math.PI * 3.4);
    const hw = (halfWStart + (halfWEnd - halfWStart) * u) * widthPulse;
    leftPts.push(shadowPt(tCenter + meander - hw, s));
    rightPts.push(shadowPt(tCenter + meander + hw, s));
  }
  const cmds = [`M ${leftPts[0][0].toFixed(1)} ${leftPts[0][1].toFixed(1)}`];
  for (let i = 1; i < leftPts.length; i++) {
    cmds.push(`L ${leftPts[i][0].toFixed(1)} ${leftPts[i][1].toFixed(1)}`);
  }
  for (let i = rightPts.length - 1; i >= 0; i--) {
    cmds.push(`L ${rightPts[i][0].toFixed(1)} ${rightPts[i][1].toFixed(1)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

interface BranchLeafSpec {
  dt: number;
  s: number;
  len: number;
  wid: number;
  ang: number;
}

const B0_LEAVES: BranchLeafSpec[] = [
  { dt: -32, s: -175, len: 112, wid: 44, ang: -34 },
  { dt: 26, s: -105, len: 102, wid: 38, ang: 28 },
  { dt: -28, s: -15, len: 118, wid: 46, ang: -26 },
  { dt: 22, s: 95, len: 92, wid: 34, ang: 24 },
];

const B1_LEAVES: BranchLeafSpec[] = [
  // Organic forked botanical cluster near top-right source (s = -240..380)
  { dt: -52, s: -215, len: 138, wid: 54, ang: -38 },
  { dt: 44, s: -170, len: 128, wid: 48, ang: 34 },
  { dt: -64, s: -85, len: 142, wid: 56, ang: -32 },
  { dt: 56, s: -15, len: 122, wid: 46, ang: 36 },
  { dt: -54, s: 75, len: 132, wid: 50, ang: -28 },
  { dt: 58, s: 155, len: 124, wid: 46, ang: 28 },
  { dt: -48, s: 255, len: 116, wid: 44, ang: -26 },
  { dt: 46, s: 345, len: 110, wid: 42, ang: 24 },
  // Forked side sprig peaking into margin of sunlit corridor without touching center prop
  { dt: -78, s: 110, len: 114, wid: 42, ang: -42 },
  { dt: -70, s: 215, len: 104, wid: 38, ang: -34 },
  // Tapered organic leaves along middle quote crossing
  { dt: -38, s: 475, len: 106, wid: 40, ang: -22 },
  { dt: 34, s: 590, len: 98, wid: 38, ang: 20 },
  { dt: -32, s: 730, len: 94, wid: 36, ang: -18 },
  { dt: 28, s: 880, len: 86, wid: 32, ang: 16 },
];

const B2_LEAVES: BranchLeafSpec[] = [
  { dt: -42, s: 205, len: 124, wid: 48, ang: -32 },
  { dt: 34, s: 295, len: 114, wid: 44, ang: 26 },
  { dt: -38, s: 410, len: 108, wid: 42, ang: -24 },
  { dt: 28, s: 530, len: 98, wid: 36, ang: 20 },
];

const TQ10cBranchShadowOverlay: React.FC<{
  cfg: TQ10cVariantConfig;
  frame: number;
  durationInFrames: number;
}> = ({ cfg, frame, durationInFrames }) => {
  if (!cfg.shadowsEnabled) {
    return null;
  }

  // Exact harmonic loop (f=0 === f=durationInFrames-1, <=18px sway)
  const loopProgress =
    durationInFrames > 1 && frame > 0 && frame < durationInFrames - 1
      ? frame / (durationInFrames - 1)
      : 0;
  const tau = Math.PI * 2;
  const snapZero = (v: number) => (Math.abs(v) < 1e-6 ? 0 : v);
  const kMain = 2;
  const kSub = 1;

  const swayB0 = cfg.animatedShadows ? snapZero(Math.sin(loopProgress * tau * kSub) * 11) : 0;
  const swayB1 = cfg.animatedShadows ? snapZero(Math.sin(loopProgress * tau * kMain) * 16) : 0;
  const swayB1s = cfg.animatedShadows ? snapZero((1 - Math.cos(loopProgress * tau * kMain)) * 6) : 0;
  const swayB2 = cfg.animatedShadows ? snapZero(Math.sin(loopProgress * tau * kMain + 0.7) * -13) : 0;

  const idPrefix = `tq10c-sh-${cfg.id}`;

  const bands = [
    {
      id: 'B0',
      t0: 330,
      sStart: -260,
      sEnd: 490,
      hwStart: 28,
      hwEnd: 36,
      depth: cfg.b0Depth,
      leaves: B0_LEAVES,
      swayT: swayB0,
      swayS: 0,
    },
    {
      id: 'B1',
      t0: 1130,
      sStart: -280,
      sEnd: 1480,
      hwStart: 34,
      hwEnd: 44,
      depth: cfg.b1Depth,
      leaves: B1_LEAVES,
      swayT: swayB1,
      swayS: swayB1s,
    },
    {
      id: 'B2',
      t0: 1450,
      sStart: 140,
      sEnd: 1360,
      hwStart: 30,
      hwEnd: 38,
      depth: cfg.b2Depth,
      leaves: B2_LEAVES,
      swayT: swayB2,
      swayS: 0,
    },
  ].map((b) => {
    const sMid = b.sStart + (b.sEnd - b.sStart) * 0.44;
    const sOverlap = b.sStart + (b.sEnd - b.sStart) * 0.62;
    const [txS, tyS] = shadowPt(b.swayT, b.swayS);
    const [txO, tyO] = shadowPt(0, 0);
    const dx = txS - txO;
    const dy = tyS - tyO;
    return {
      ...b,
      sMid,
      sOverlap,
      xform: dx !== 0 || dy !== 0 ? `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})` : undefined,
      opScale: Math.min(0.95, b.depth * 1.12),
      gNearStart: shadowPt(b.t0, b.sStart),
      gNearEnd: shadowPt(b.t0, sOverlap),
      gFarStart: shadowPt(b.t0, sMid),
      gFarEnd: shadowPt(b.t0, b.sEnd),
    };
  });

  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        mixBlendMode: 'multiply',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter
          id={`${idPrefix}-blur-near`}
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1080"
          height="1920"
        >
          <feGaussianBlur stdDeviation="11" />
        </filter>
        <filter
          id={`${idPrefix}-blur-far`}
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1080"
          height="1920"
        >
          <feGaussianBlur stdDeviation="23" />
        </filter>
        {bands.map((b) => (
          <React.Fragment key={b.id}>
            <linearGradient
              id={`${idPrefix}-gn-${b.id}`}
              gradientUnits="userSpaceOnUse"
              x1={b.gNearStart[0]}
              y1={b.gNearStart[1]}
              x2={b.gNearEnd[0]}
              y2={b.gNearEnd[1]}
            >
              <stop offset="0%" stopColor="#2B2219" stopOpacity={b.opScale.toFixed(3)} />
              <stop offset="65%" stopColor="#2B2219" stopOpacity={(b.opScale * 0.85).toFixed(3)} />
              <stop offset="100%" stopColor="#2B2219" stopOpacity="0" />
            </linearGradient>
            <linearGradient
              id={`${idPrefix}-gf-${b.id}`}
              gradientUnits="userSpaceOnUse"
              x1={b.gFarStart[0]}
              y1={b.gFarStart[1]}
              x2={b.gFarEnd[0]}
              y2={b.gFarEnd[1]}
            >
              <stop offset="0%" stopColor="#2B2219" stopOpacity={(b.opScale * 0.25).toFixed(3)} />
              <stop offset="30%" stopColor="#2B2219" stopOpacity={(b.opScale * 0.90).toFixed(3)} />
              <stop offset="100%" stopColor="#2B2219" stopOpacity={(b.opScale * 0.68).toFixed(3)} />
            </linearGradient>
          </React.Fragment>
        ))}
      </defs>

      {/* Pure white preserves sunlit corridor t in [480, 1000] at 1.0 */}
      <rect x="0" y="0" width="1080" height="1920" fill="#FFFFFF" />

      <g transform={cfg.flipX ? 'translate(1080, 0) scale(-1, 1)' : undefined}>
        {/* Single near blur pass across all 3 branches (no mask overhead) */}
        <g filter={`url(#${idPrefix}-blur-near)`}>
          {bands.map((b) => (
            <g key={`n-${b.id}`} fill={`url(#${idPrefix}-gn-${b.id})`} transform={b.xform}>
              <path d={buildStemRibbonPath(b.t0, b.sStart - 40, b.sOverlap + 80, b.hwStart, b.hwEnd * 0.9)} />
              {b.leaves.map((lf, idx) => (
                <path key={idx} d={buildLeafPath(b.t0 + lf.dt, lf.s, lf.len, lf.wid, lf.ang)} />
              ))}
            </g>
          ))}
        </g>

        {/* Single far blur pass across all 3 branches (soft 65-70px penumbra) */}
        <g filter={`url(#${idPrefix}-blur-far)`}>
          {bands.map((b) => (
            <g key={`f-${b.id}`} fill={`url(#${idPrefix}-gf-${b.id})`} transform={b.xform}>
              <path d={buildStemRibbonPath(b.t0, b.sMid - 120, b.sEnd + 80, b.hwStart * 0.92, b.hwEnd)} />
              {b.leaves.map((lf, idx) => (
                <path key={idx} d={buildLeafPath(b.t0 + lf.dt, lf.s, lf.len * 1.06, lf.wid * 1.1, lf.ang)} />
              ))}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
};

const TQ10cHeader: React.FC<{
  cupProps: VideoInputProps;
  frame: number;
  durationInFrames: number;
  fps: number;
  sync: ReturnType<typeof computeTimelineSync>;
  palette: typeof THEME_PALETTES.MINIMAL_LIGHT;
}> = ({ cupProps, frame, durationInFrames, fps, sync, palette }) => {
  const { swissGrid } = LAYOUT_TOKENS;
  const safeTotalFrames = Math.max(2, durationInFrames);
  const durationSec = safeTotalFrames / Math.max(1, fps || LAYOUT_TOKENS.fps);
  const loopProgress = (frame % safeTotalFrames) / safeTotalFrames;
  const kBreath = Math.max(2, Math.round(durationSec / 3.9));
  const breathWave = 0.5 + 0.5 * Math.cos(loopProgress * Math.PI * 2 * kBreath);
  const dotOpacity = 0.74 + breathWave * 0.26;
  const dotScale = 0.93 + breathWave * 0.13;

  let headerOpacity = 1;
  let headerLiftY = 0;
  if (frame <= sync.headerDissolveStartFrame) {
    headerOpacity = 1;
    headerLiftY = 0;
  } else if (frame < sync.headerDissolveEndFrame) {
    const span = Math.max(1, sync.headerDissolveEndFrame - sync.headerDissolveStartFrame);
    const u = Math.max(0, Math.min(1, (frame - sync.headerDissolveStartFrame) / span));
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
    headerOpacity = 1 - ease;
    headerLiftY = -3.2 * ease;
  } else if (frame < sync.loopRestoreStartFrame) {
    headerOpacity = 0;
    headerLiftY = -3.2;
  } else {
    const span = Math.max(1, safeTotalFrames - 1 - sync.loopRestoreStartFrame);
    const u = Math.max(0, Math.min(1, (frame - sync.loopRestoreStartFrame) / span));
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
    headerOpacity = ease;
    headerLiftY = 2.4 * (1 - ease);
  }

  const numMatch = (cupProps.id || '').match(/\d+/);
  const issueNumber = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '23';
  const headerLabel = cupProps.title
    ? `CHÉN ${issueNumber}  —  ${cupProps.title.toUpperCase()}`
    : `CHÉN ${issueNumber}  —  TRÀ NGUỘI`;

  return (
    <div
      style={{
        position: 'absolute',
        top: swissGrid.headerTop,
        left: swissGrid.headerLeft,
        width: swissGrid.headerWidth,
        height: swissGrid.headerHeight,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: `1.5px solid ${palette.surfaceSubtle}`,
        opacity: headerOpacity,
        transform: `translateY(${headerLiftY.toFixed(2)}px)`,
      }}
    >
      <span
        style={{
          fontFamily: `${tq10cBeVietnamProFont}, 'Be Vietnam Pro', sans-serif`,
          fontSize: 21,
          fontWeight: 500,
          letterSpacing: '0.20em',
          color: palette.inkSecondary,
          textTransform: 'uppercase',
        }}
      >
        {headerLabel}
      </span>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span
          style={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            backgroundColor: palette.accentText || palette.accent,
            display: 'inline-block',
            opacity: dotOpacity,
            transform: `scale(${dotScale.toFixed(3)})`,
          }}
        />
      </div>
    </div>
  );
};

export const TQ10cLabScene: React.FC<TQ10cLabProps> = ({
  variantId,
  cupProps,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const cfg = TQ10C_VARIANTS[variantId] || TQ10C_VARIANTS.A;

  if (cfg.isBaseline) {
    return <QuoteVideoComposition {...cupProps} />;
  }

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const inkFilterId = `tq10c-ink-filter-${cfg.id}`;
  const typographyPalette = {
    ...basePalette,
    inkPrimary: cfg.ink.bodyColor,
    inkSecondary: cfg.ink.secondaryColor,
    accentText: cfg.ink.redColor,
  };

  return (
    <AbsoluteFill>
      {/* Layer 1: Directional sunlit cotton paper + strong relief grain + vignette */}
      <TQ10cPaperBase cfg={cfg} />

      {/* Layer 2: Printed ink typography + header (multiplied onto paper BEFORE shadows) */}
      <InkFilterDefs filterId={inkFilterId} ink={cfg.ink} />
      <AbsoluteFill
        style={{
          mixBlendMode: cfg.ink.blendMode,
          filter: cfg.ink.mode !== 'NORMAL' ? `url(#${inkFilterId})` : undefined,
        }}
      >
        <TQ10cHeader
          cupProps={cupProps}
          frame={frame}
          durationInFrames={durationInFrames}
          fps={fps}
          sync={sync}
          palette={typographyPalette}
        />
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>

      {/* Layer 3: Branch/leaf shadows multiply BOTH paper and typography (NOT stage props) */}
      <TQ10cBranchShadowOverlay
        cfg={cfg}
        frame={frame}
        durationInFrames={durationInFrames}
      />

      {/* Layer 4: Stage characters & red prop sit ABOVE shadow mask (unchanged brightness/color) */}
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
    </AbsoluteFill>
  );
};

export interface TQ10dLabProps {
  variantId: TQ10dVariantId;
  cupProps: VideoInputProps;
}

const TQ10dPaperBase: React.FC<{ cfg: TQ10dVariantConfig }> = ({ cfg }) => {
  const mottleId = `tq10d-mottle-${cfg.id}`;
  const fiberAId = `tq10d-fibera-${cfg.id}`;
  const fiberBId = `tq10d-fiberb-${cfg.id}`;
  const reliefId = `tq10d-relief-${cfg.id}`;
  const ditherId = `tq10d-dither-${cfg.id}`;

  const hasFibers = cfg.grainType === 'G1' || cfg.grainType === 'G3';
  const hasRelief = cfg.grainType === 'G2' || cfg.grainType === 'G3';
  const vEdge = cfg.vignetteStrength;

  const mottleOpacity = cfg.grainType === 'G1' ? 0.44 : cfg.grainType === 'G3' ? 0.34 : 0.22;
  const reliefOpacity = cfg.grainType === 'G2' ? 0.44 : 0.34;
  const fiberAOpacity = cfg.grainType === 'G1' ? 0.28 : 0.22;
  const fiberBOpacity = cfg.grainType === 'G1' ? 0.22 : 0.16;

  return (
    <AbsoluteFill style={{ backgroundColor: cfg.paperBaseHex }}>
      {/* Slight warm sunlit highlight boost at top-right + neutral charcoal-warm 6-9% outer vignette */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(235deg, rgba(255,253,248,0.06) 0%, rgba(255,253,248,0.00) 48%, rgba(44,38,34,0.03) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, rgba(44,38,34,${(vEdge * 0.45).toFixed(
            3
          )}) 0%, rgba(0,0,0,0) 12%, rgba(0,0,0,0) 84%, rgba(44,38,34,${(
            vEdge * 0.82
          ).toFixed(3)}) 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 84% 78% at 50% 44%, rgba(0,0,0,0) 60%, rgba(44,38,34,${(
            vEdge * 0.65
          ).toFixed(3)}) 100%)`,
        }}
      />

      {/* Organic low-frequency pulp mottling (loang tự nhiên của bột giấy bông) */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'overlay',
          opacity: mottleOpacity,
        }}
      >
        <defs>
          <filter id={mottleId} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="3" seed="11" result="m" />
            <feColorMatrix in="m" type="saturate" values="0" result="mm" />
            <feComponentTransfer in="mm">
              <feFuncR type="linear" slope="0.34" intercept="0.33" />
              <feFuncG type="linear" slope="0.34" intercept="0.33" />
              <feFuncB type="linear" slope="0.34" intercept="0.33" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect x="0" y="0" width="1080" height="1920" fill="#808080" filter={`url(#${mottleId})`} />
      </svg>

      {/* Crossing fine anisotropic cotton cellulose fibers (sợi bông mịn không đều) */}
      {hasFibers && (
        <>
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              mixBlendMode: 'overlay',
              opacity: fiberAOpacity,
            }}
          >
            <defs>
              <filter id={fiberAId} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.045 0.34" numOctaves="2" seed="29" result="fa" />
                <feColorMatrix in="fa" type="saturate" values="0" result="fam" />
                <feComponentTransfer in="fam">
                  <feFuncR type="linear" slope="0.48" intercept="0.26" />
                  <feFuncG type="linear" slope="0.48" intercept="0.26" />
                  <feFuncB type="linear" slope="0.48" intercept="0.26" />
                </feComponentTransfer>
              </filter>
            </defs>
            <rect x="0" y="0" width="1080" height="1920" fill="#808080" filter={`url(#${fiberAId})`} />
          </svg>
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              mixBlendMode: 'overlay',
              opacity: fiberBOpacity,
            }}
          >
            <defs>
              <filter id={fiberBId} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.30 0.042" numOctaves="2" seed="61" result="fb" />
                <feColorMatrix in="fb" type="saturate" values="0" result="fbm" />
                <feComponentTransfer in="fbm">
                  <feFuncR type="linear" slope="0.42" intercept="0.29" />
                  <feFuncG type="linear" slope="0.42" intercept="0.29" />
                  <feFuncB type="linear" slope="0.42" intercept="0.29" />
                </feComponentTransfer>
              </filter>
            </defs>
            <rect x="0" y="0" width="1080" height="1920" fill="#808080" filter={`url(#${fiberBId})`} />
          </svg>
        </>
      )}

      {/* Feather-light high-frequency relief (surfaceScale ~ 0.48-0.52, zero orange-peel dots) */}
      {hasRelief && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            mixBlendMode: 'overlay',
            opacity: reliefOpacity,
          }}
        >
          <defs>
            <filter id={reliefId} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.26 0.34" numOctaves="3" seed="19" result="vt" />
              <feDiffuseLighting
                in="vt"
                surfaceScale={cfg.grainType === 'G2' ? '0.60' : '0.54'}
                diffuseConstant="1.0"
                lightingColor="#FFFFFF"
                result="vlit"
              >
                <feDistantLight azimuth="325" elevation="54" />
              </feDiffuseLighting>
              <feComponentTransfer in="vlit">
                <feFuncR type="linear" slope="0.82" intercept="-0.16" />
                <feFuncG type="linear" slope="0.82" intercept="-0.16" />
                <feFuncB type="linear" slope="0.82" intercept="-0.16" />
              </feComponentTransfer>
            </filter>
          </defs>
          <rect x="0" y="0" width="1080" height="1920" fill="#808080" filter={`url(#${reliefId})`} />
        </svg>
      )}

      {/* Subtle high-frequency micro-dither specifically to eliminate H.264 banding on wide soft bands */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'overlay',
          opacity: 0.30,
        }}
      >
        <defs>
          <filter id={ditherId} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="1" seed="91" result="d" />
            <feColorMatrix in="d" type="saturate" values="0" result="dm" />
            <feComponentTransfer in="dm">
              <feFuncR type="linear" slope="0.34" intercept="0.33" />
              <feFuncG type="linear" slope="0.34" intercept="0.33" />
              <feFuncB type="linear" slope="0.34" intercept="0.33" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect x="0" y="0" width="1080" height="1920" fill="#808080" filter={`url(#${ditherId})`} />
      </svg>
    </AbsoluteFill>
  );
};

interface LightStopSpec {
  t: number;
  depth: number; // 0 = sunlit (224,210,192), 0.20 = ~ -20% neutral warm shadow (178,164,148)
}

function samplePiecewiseDepth(t: number, anchors: LightStopSpec[]): number {
  if (t <= anchors[0].t) return anchors[0].depth;
  if (t >= anchors[anchors.length - 1].t) return anchors[anchors.length - 1].depth;
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (t >= a.t && t <= b.t) {
      const u = (t - a.t) / Math.max(1e-4, b.t - a.t);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      return a.depth + (b.depth - a.depth) * ease;
    }
  }
  return 0;
}

const ANCHORS_LA: LightStopSpec[] = [
  // La: 3 bands B0 (-5.5% header-safe), B1 (-21%), B2 (-12%) with ~105px cosine-soft transitions, stage corridor t in [480..980] = 0%
  { t: 0, depth: 0.01 },
  { t: 215, depth: 0.015 },
  { t: 330, depth: 0.055 },
  { t: 455, depth: 0.0 },
  { t: 970, depth: 0.0 },
  { t: 1095, depth: 0.19 },
  { t: 1145, depth: 0.215 },
  { t: 1265, depth: 0.04 },
  { t: 1335, depth: 0.035 },
  { t: 1450, depth: 0.125 },
  { t: 1585, depth: 0.05 },
  { t: 1986, depth: 0.04 },
];

const ANCHORS_LB: LightStopSpec[] = [
  // Lb: gentler contrast (B1 ~ -14%) & wider ultra-soft 155-185px penumbras
  { t: 0, depth: 0.01 },
  { t: 185, depth: 0.015 },
  { t: 330, depth: 0.045 },
  { t: 495, depth: 0.0 },
  { t: 940, depth: 0.0 },
  { t: 1130, depth: 0.145 },
  { t: 1315, depth: 0.045 },
  { t: 1455, depth: 0.095 },
  { t: 1640, depth: 0.045 },
  { t: 1986, depth: 0.04 },
];

const ANCHORS_LC: LightStopSpec[] = [
  // Lc: ONE wide window beam centered over stage corridor t in [460..1000], softly deepening across quote
  { t: 0, depth: 0.065 },
  { t: 290, depth: 0.055 },
  { t: 470, depth: 0.0 },
  { t: 990, depth: 0.0 },
  { t: 1205, depth: 0.18 },
  { t: 1440, depth: 0.21 },
  { t: 1750, depth: 0.17 },
  { t: 1986, depth: 0.16 },
];

const TQ10dDiagonalLightOverlay: React.FC<{
  cfg: TQ10dVariantConfig;
  frame: number;
  durationInFrames: number;
}> = ({ cfg, frame, durationInFrames }) => {
  const gradId = `tq10d-light-${cfg.id}`;
  const rayFadeId = `tq10d-rayfade-${cfg.id}`;
  const loopProgress =
    durationInFrames > 1 && frame > 0 && frame < durationInFrames - 1
      ? frame / (durationInFrames - 1)
      : 0;
  const snapZero = (v: number) => (Math.abs(v) < 1e-6 ? 0 : v);
  const dt = cfg.animatedLight
    ? snapZero(Math.sin(loopProgress * Math.PI * 2 * 2) * 15)
    : 0;

  const anchors =
    cfg.lightType === 'Lb'
      ? ANCHORS_LB
      : cfg.lightType === 'Lc'
      ? ANCHORS_LC
      : ANCHORS_LA;

  // Neutral-warm multiply ink-shadow tint targeting (178,164,148) over (224,210,192):
  // Exact channel ratios: R_mul = 178/224 = 0.7946, G_mul = 164/210 = 0.7810, B_mul = 148/192 = 0.7708
  // Zero pink/purple/olive shift!
  const T_MAX = 1986;
  const xEnd = COS35 * T_MAX;
  const yEnd = SIN35 * T_MAX;
  const xStartShift = COS35 * dt;
  const yStartShift = SIN35 * dt;

  const stops: Array<{ offset: string; color: string }> = [];
  const N_STOPS = 48;
  for (let i = 0; i <= N_STOPS; i++) {
    const u = i / N_STOPS;
    const tVal = u * T_MAX;
    const d = samplePiecewiseDepth(tVal, anchors);
    // At normalized d0 = 0.215 => multipliers = (0.795, 0.781, 0.771)
    const k = d / 0.215;
    const r = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.205 * k))));
    const g = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.219 * k))));
    const b = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.229 * k))));
    stops.push({
      offset: `${(u * 100).toFixed(2)}%`,
      color: `rgb(${r},${g},${b})`,
    });
  }

  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        mixBlendMode: 'multiply',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1={xStartShift.toFixed(2)}
          y1={yStartShift.toFixed(2)}
          x2={(xEnd + xStartShift).toFixed(2)}
          y2={(yEnd + yStartShift).toFixed(2)}
        >
          {stops.map((st, idx) => (
            <stop key={idx} offset={st.offset} stopColor={st.color} />
          ))}
        </linearGradient>
        {/* Subtle longitudinal fade from top-right source toward bottom-left (~25% softer far away) */}
        <linearGradient
          id={rayFadeId}
          gradientUnits="userSpaceOnUse"
          x1="980"
          y1="160"
          x2="80"
          y2="1760"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.24" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1080" height="1920" fill={`url(#${gradId})`} />
      <rect x="0" y="0" width="1080" height="1920" fill={`url(#${rayFadeId})`} />
    </svg>
  );
};

export const TQ10dLabScene: React.FC<TQ10dLabProps> = ({
  variantId,
  cupProps,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const cfg = TQ10D_VARIANTS[variantId] || TQ10D_VARIANTS.A;

  if (cfg.isBaseline) {
    return <QuoteVideoComposition {...cupProps} />;
  }

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const inkFilterId = `tq10d-ink-filter-${cfg.id}`;
  const typographyPalette = {
    ...basePalette,
    inkPrimary: cfg.ink.bodyColor,
    inkSecondary: cfg.ink.secondaryColor,
    accentText: cfg.ink.redColor,
  };

  return (
    <AbsoluteFill>
      {/* Layer 1: Smooth fine cotton paper + soft mottle + neutral 6-9% vignette */}
      <TQ10dPaperBase cfg={cfg} />

      {/* Layer 2: Printed ink typography + header (multiplied onto paper BEFORE diagonal light) */}
      <InkFilterDefs filterId={inkFilterId} ink={cfg.ink} />
      <AbsoluteFill
        style={{
          mixBlendMode: cfg.ink.blendMode,
          filter: cfg.ink.mode !== 'NORMAL' ? `url(#${inkFilterId})` : undefined,
        }}
      >
        <TQ10cHeader
          cupProps={cupProps}
          frame={frame}
          durationInFrames={durationInFrames}
          fps={fps}
          sync={sync}
          palette={typographyPalette}
        />
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>

      {/* Layer 3: Natural diagonal light/shadow bands (no leaves) multiplying paper & ink */}
      <TQ10dDiagonalLightOverlay
        cfg={cfg}
        frame={frame}
        durationInFrames={durationInFrames}
      />

      {/* Layer 4: Stage characters & red prop sit ABOVE shadow mask (unchanged brightness/color) */}
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
    </AbsoluteFill>
  );
};

const TQ11MinPaperBake: React.FC<{ tone: 'xam' | 'giua' | 'am' }> = ({
  tone,
}) => {
  const baseHex =
    tone === 'am' ? '#EFDAC1' : tone === 'giua' ? '#E8D6C0' : '#E0D2C0';
  return (
    <TQ10dPaperBase
      cfg={{
        ...TQ10D_VARIANTS.N1,
        id: 'N1',
        // TQ11 Section 1.1: sợi bông mảnh + loang nhẹ + nhiễu mịn khử sọc, KHÔNG relief
        grainType: 'G1',
        paperBaseHex: baseHex,
        vignetteStrength: 0.11,
      }}
    />
  );
};

export interface TQ13LabProps {
  variantId: TQ13VariantId;
  fiberSourceOverride?: '2A_P1' | '2A_P5' | '2B_F';
  cupProps: VideoInputProps;
}

const TQ13_T_MAX = 1986;

function tq13Smoothstep(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  const s = c * c * (3 - 2 * c);
  const g = 0.5 - 0.5 * Math.cos(Math.PI * c);
  return 0.72 * s + 0.28 * g;
}

/**
 * Công thức nắng thật (Trục E):
 * - Cố định 3 dải B0 (-5.5%), B1 (-21.5%), B2 (-13.5%) và hành lang sân khấu t ∈ [470, 990] như TQ10c/TQ11.
 * - Mép chuyển từ sáng sang bóng dùng penumbra smoothstep+raised-cosine có bề rộng đúng W = edgePx (18 / 40 / 80px).
 * - Chi tiết (a) phần sáng KHÔNG phẳng: từ tâm hành lang t≈720 giảm khuếch tán nhẹ ~3.5% về hai rìa mép & rọi dọc rayFade.
 */
function sampleTq13SunDepth(t: number, edgePx: number): number {
  const halfW = Math.max(4, edgePx * 0.5);
  // B0 trên cao (header-safe, ~0.052) -> hành lang sáng bắt đầu tại t = 455
  const b0Exit = tq13Smoothstep((t - (435 - halfW)) / Math.max(8, edgePx));
  const b0Depth = 0.052 * (1 - b0Exit);

  // Phần sáng không phẳng: rơi nhẹ khuếch tán tối đa +0.028 khi rời mép nắng về giữa/bờ
  const sunScatter =
    t >= 380 && t <= 1040
      ? 0.016 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 435) / 565)))
      : 0;

  // B1 chính (t ∈ [1015..1250], sâu 0.215)
  const b1Enter = tq13Smoothstep((t - (1015 - halfW)) / Math.max(8, edgePx));
  const b1Exit = tq13Smoothstep((t - (1250 - halfW)) / Math.max(8, edgePx));
  const b1Depth = 0.215 * Math.max(0, b1Enter - b1Exit);

  // Dải sáng xen giữa B1 và B2 (t ∈ [1250..1395], nền còn 0.032 dịu tự nhiên)
  const gapFloor =
    t > 1180 && t < 1460
      ? 0.032 * b1Exit * (1 - tq13Smoothstep((t - (1395 - halfW)) / Math.max(8, edgePx)))
      : 0;

  // B2 dưới quote (t ∈ [1395..1560], sâu 0.135)
  const b2Enter = tq13Smoothstep((t - (1395 - halfW)) / Math.max(8, edgePx));
  const b2Exit = tq13Smoothstep((t - (1560 - halfW)) / Math.max(8, edgePx));
  const b2Depth = 0.135 * Math.max(0, b2Enter - b2Exit);

  // Vùng chân trang dưới t > 1560 (nền bóng dịu 0.048)
  const tailDepth = 0.048 * b2Exit;

  return Math.min(0.24, Math.max(0, b0Depth + sunScatter + b1Depth + gapFloor + b2Depth + tailDepth));
}

function resolveTq13FiberSrc(source: '2A_P1' | '2A_P5' | '2B_F'): string {
  if (source === '2A_P5') return staticFile('nen-giay/tq13-tho-2a-p5.png');
  if (source === '2A_P1') return staticFile('nen-giay/tq13-tho-2a-p1.png');
  return staticFile('nen-giay/tq13-tho-2b-f.png');
}

const TQ13SunlightOverlay: React.FC<{
  idSuffix: string;
  edgePx: number;
  depthScale: number;
  wobbleSeed?: number;
}> = ({ idSuffix, edgePx, depthScale, wobbleSeed = 17 }) => {
  const xEnd = COS35 * TQ13_T_MAX;
  const yEnd = SIN35 * TQ13_T_MAX;
  const gradId = `tq13-sun-grad-${idSuffix}`;
  const rayFadeId = `tq13-sun-fade-${idSuffix}`;
  const wobbleId = `tq13-sun-wobble-${idSuffix}`;

  // Sample finely (every ~12px across 0..1986) so crisp 18px penumbras keep full edge fidelity
  const N_STOPS = 165;
  const stops: Array<{ offset: string; color: string }> = [];
  for (let i = 0; i <= N_STOPS; i++) {
    const u = i / N_STOPS;
    const d = sampleTq13SunDepth(u * TQ13_T_MAX, edgePx) * depthScale;
    const k = d / 0.215;
    const r = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.205 * k))));
    const g = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.219 * k))));
    const b = Math.max(0, Math.min(255, Math.round(255 * (1 - 0.229 * k))));
    stops.push({ offset: `${(u * 100).toFixed(2)}%`, color: `rgb(${r},${g},${b})` });
  }

  return (
    <svg
      width={LAYOUT_TOKENS.width}
      height={LAYOUT_TOKENS.height}
      viewBox={`0 0 ${LAYOUT_TOKENS.width} ${LAYOUT_TOKENS.height}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        mixBlendMode: 'multiply',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2={xEnd.toFixed(2)}
          y2={yEnd.toFixed(2)}
        >
          {stops.map((st, idx) => (
            <stop key={idx} offset={st.offset} stopColor={st.color} />
          ))}
        </linearGradient>
        <linearGradient
          id={rayFadeId}
          gradientUnits="userSpaceOnUse"
          x1="980"
          y1="160"
          x2="80"
          y2="1760"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity={(0.1 * depthScale).toFixed(3)} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity={(0.24 * depthScale).toFixed(3)} />
        </linearGradient>
        {/* Chi tiết (b): mép nắng lệch nhịp siêu mảnh theo nhiễu tần thấp (scale=3.4 => lệch tối đa ±1.7px <= 2px) */}
        <filter id={wobbleId} filterUnits="userSpaceOnUse" x="-16" y="-16" width="1112" height="1952">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.014"
            numOctaves="2"
            seed={wobbleSeed}
            result="edgeWave"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="edgeWave"
            scale="4.0"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g filter={`url(#${wobbleId})`}>
        <rect x="-12" y="-12" width={LAYOUT_TOKENS.width + 24} height={LAYOUT_TOKENS.height + 24} fill={`url(#${gradId})`} />
        <rect x="-12" y="-12" width={LAYOUT_TOKENS.width + 24} height={LAYOUT_TOKENS.height + 24} fill={`url(#${rayFadeId})`} />
      </g>
    </svg>
  );
};

const TQ13InkFilterDefs: React.FC<{
  filterId: string;
  inkMode: 'I0' | 'I1' | 'I2';
  fiberSrc: string;
}> = ({ filterId, inkMode, fiberSrc }) => {
  if (inkMode === 'I0') return null;

  // Bản đồ thớ mã hoá 4x quanh 0.5 (R = 0.5 + 4*Δ, vùng thực ~0.32..0.68).
  // Dùng feColorMatrix chuyển độ sáng R thành Alpha của mặt nạ để mực biến thiên đúng vị trí thớ:
  // - I1: A = 1.135 - 0.35 * R => trung bình 0.96, đỉnh thớ 0.90, khe thớ 1.00 (±5% mật độ mực theo thớ)
  // - I2: A = 1.385 - 0.95 * R => trung bình 0.91, đỉnh thớ cao 0.74 (hở vi thớ giấy cục bộ rất nhẹ)
  const isI2 = inkMode === 'I2';
  const slopeA = isI2 ? '-1.15' : '-0.48';
  const interceptA = isI2 ? '1.475' : '1.19';
  const matrixValues = `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${slopeA} 0 0 0 ${interceptA}`;

  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden
    >
      <defs>
        <filter
          id={filterId}
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1080"
          height="1920"
          colorInterpolationFilters="sRGB"
        >
          {/* Đọc đúng bản đồ thớ giấy 1080x1920 khớp toạ độ 1:1 với nền */}
          <feImage
            href={fiberSrc}
            x="0"
            y="0"
            width="1080"
            height="1920"
            preserveAspectRatio="none"
            result="paperFiberMap"
          />

          {/* Mép chữ xô siêu mảnh <= 0.35px theo đúng thớ giấy */}
          <feDisplacementMap
            in="SourceGraphic"
            in2="paperFiberMap"
            scale="0.34"
            xChannelSelector="R"
            yChannelSelector="G"
            result="fiberDisplaced"
          />

          {/* Thấm mực nhẹ vào giấy <= 0.4px (sigma = 0.24px) */}
          <feGaussianBlur
            in="fiberDisplaced"
            stdDeviation="0.24"
            result="bledInk"
          />

          {/* Mặt nạ alpha tỷ lệ nghịch với đỉnh thớ sáng -> không làm xỉn màu đỏ #C8432B */}
          <feColorMatrix
            in="paperFiberMap"
            type="matrix"
            values={matrixValues}
            result="inkFiberMask"
          />
          <feComposite
            in="bledInk"
            in2="inkFiberMask"
            operator="in"
          />
        </filter>
      </defs>
    </svg>
  );
};

export const TQ13LabScene: React.FC<TQ13LabProps> = ({
  variantId,
  fiberSourceOverride,
  cupProps,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const cfg: TQ13VariantConfig = TQ13_VARIANTS[variantId] || TQ13_VARIANTS.E2;

  if (cfg.useRealComposition === 'A') {
    return (
      <QuoteVideoComposition
        {...cupProps}
        paperMode="giay"
        paperStrength={0.6}
        paperTexture="p5"
        paperLight="off"
        paperTone="xam"
      />
    );
  }
  if (cfg.useRealComposition === 'T0') {
    return (
      <QuoteVideoComposition
        {...cupProps}
        paperMode="giay"
        paperStrength={0.6}
        paperTexture="min"
        paperLight="n3"
        paperTone="giua"
      />
    );
  }

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const fiberSource = fiberSourceOverride ?? cfg.fiberSource;
  const fiberSrc = resolveTq13FiberSrc(fiberSource);
  const inkFilterId = `tq13-ink-${cfg.id}-${cupProps.id || 'cup'}-${fiberSource}`;

  const typographyPalette = {
    ...basePalette,
    // Giữ đỏ #C8432B tương đương độ rực của A dù đang multiply trên nền giữa
    inkPrimary: cfg.inkMode === 'I0' ? basePalette.inkPrimary : '#2A2622',
    inkSecondary: cfg.inkMode === 'I0' ? basePalette.inkSecondary : '#5A5149',
    accentText: '#C8432B',
  };

  const isS1 = cfg.stageMode === 'S1';

  return (
    <AbsoluteFill style={{ backgroundColor: '#E8D6C0' }}>
      {/* Layer 1: Nền giấy mịn min-giua */}
      <Img
        src={staticFile('nen-giay/paper-remotion/min-giua.png')}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'cover',
          pointerEvents: 'none',
        }}
      />

      {/* Layer 2: Chữ in multiply lên giấy (filter I1/I2 dùng chung thớ) */}
      <TQ13InkFilterDefs
        filterId={inkFilterId}
        inkMode={cfg.inkMode}
        fiberSrc={fiberSrc}
      />
      <AbsoluteFill
        style={{
          mixBlendMode: 'multiply',
          filter: cfg.inkMode !== 'I0' ? `url(#${inkFilterId})` : undefined,
        }}
      >
        <TQ10cHeader
          cupProps={cupProps}
          frame={frame}
          durationInFrames={durationInFrames}
          fps={fps}
          sync={sync}
          palette={typographyPalette}
        />
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>

      {/* Layer 3: Nắng thật / bóng chéo nhân lên CẢ giấy & chữ */}
      <TQ13SunlightOverlay
        idSuffix={`${cfg.id}-base-${cupProps.id || 'cup'}`}
        edgePx={cfg.edgePx}
        depthScale={isS1 ? 0.68 : 1.0}
      />

      {/* Layer 4: Thớ giấy đặt SAU bước nhân bóng -> lộ ở cả vùng sáng, vùng bóng lẫn nét chữ */}
      {cfg.fiberOpacity > 0 && (
        <Img
          src={fiberSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: LAYOUT_TOKENS.width,
            height: LAYOUT_TOKENS.height,
            objectFit: 'fill',
            mixBlendMode: 'overlay',
            opacity: cfg.fiberOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Layer 5: Sân khấu (S0 giữ nguyên; S1 nhận thêm 35% bóng nắng ở lớp trên) */}
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
      {isS1 && (
        <TQ13SunlightOverlay
          idSuffix={`${cfg.id}-stage-${cupProps.id || 'cup'}`}
          edgePx={cfg.edgePx}
          depthScale={0.35}
        />
      )}
    </AbsoluteFill>
  );
};

export interface TQ14LabProps {
  variantId: TQ14VariantId;
  cupProps: VideoInputProps;
}

export const TQ14LabScene: React.FC<TQ14LabProps> = ({ variantId, cupProps }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const cfg: TQ14VariantConfig = TQ14_VARIANTS[variantId] || TQ14_VARIANTS.TQ14_A;

  if (cfg.delegateToTq13) {
    return <TQ13LabScene variantId={cfg.delegateToTq13} cupProps={cupProps} />;
  }

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const fiberSrc =
    cfg.fiberId === 'G0'
      ? staticFile('nen-giay/tq13-tho-2b-f.png')
      : staticFile(`nen-giay/tq14-lab/${cfg.fiberId}.png`);
  const baseLightSrc = staticFile(`nen-giay/tq14-lab/${cfg.lightId}-base.png`);
  const stageLightSrc = staticFile(`nen-giay/tq14-lab/${cfg.lightId}-stage.png`);
  const inkFilterId = `tq14-ink-${cfg.id}-${cupProps.id || 'cup'}`;

  const typographyPalette = {
    ...basePalette,
    inkPrimary: '#2A2622',
    inkSecondary: '#5A5149',
    accentText: '#C8432B',
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#E8D6C0' }}>
      {/* Layer 1: Nền giấy mịn min-giua */}
      <Img
        src={staticFile('nen-giay/paper-remotion/min-giua.png')}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'cover',
          pointerEvents: 'none',
        }}
      />

      {/* Layer 2: Chữ in I1 (multiply + ăn thớ + thấm nhẹ) */}
      <TQ13InkFilterDefs
        filterId={inkFilterId}
        inkMode="I1"
        fiberSrc={fiberSrc}
      />
      <AbsoluteFill
        style={{
          mixBlendMode: 'multiply',
          filter: `url(#${inkFilterId})`,
        }}
      >
        <TQ10cHeader
          cupProps={cupProps}
          frame={frame}
          durationInFrames={durationInFrames}
          fps={fps}
          sync={sync}
          palette={typographyPalette}
        />
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>

      {/* Layer 3: Bản đồ sáng sinh từ vật chắn (nhân 68% dưới sân khấu) */}
      <Img
        src={baseLightSrc}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'fill',
          mixBlendMode: 'multiply',
          pointerEvents: 'none',
        }}
      />

      {/* Layer 4: Thớ giấy không đều đặt SAU lớp nhân bóng */}
      <Img
        src={fiberSrc}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'fill',
          mixBlendMode: 'overlay',
          opacity: 0.72,
          pointerEvents: 'none',
        }}
      />

      {/* Layer 5: Sân khấu + 35% bóng nắng trên sân khấu (S1) */}
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
      <Img
        src={stageLightSrc}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'fill',
          mixBlendMode: 'multiply',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

interface TQ15bPaperCupPreviewProps {
  cupProps: VideoInputProps;
  paperUrl: string;
}

const TQ15bPaperCupPreviewScene: React.FC<TQ15bPaperCupPreviewProps> = ({
  cupProps,
  paperUrl,
}) => {
  loadBeVietnamProFont();
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const sync = computeTimelineSync(cupProps, LAYOUT_TOKENS.fps);
  const basePalette =
    THEME_PALETTES[cupProps.themeId || 'MINIMAL_LIGHT'] ||
    THEME_PALETTES.MINIMAL_LIGHT;
  const visualDNA = resolveVisualDNA(cupProps);
  const layoutGeo = resolveLayoutGeometry(visualDNA);

  const typographyPalette = {
    ...basePalette,
    inkPrimary: '#2A2622',
    inkSecondary: '#5A5149',
    accentText: '#C8432B',
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#E8D6C0' }}>
      <Img
        src={paperUrl}
        style={{
          position: 'absolute',
          inset: 0,
          width: LAYOUT_TOKENS.width,
          height: LAYOUT_TOKENS.height,
          objectFit: 'cover',
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill style={{ mixBlendMode: 'multiply' }}>
        <TQ10cHeader
          cupProps={cupProps}
          frame={frame}
          durationInFrames={durationInFrames}
          fps={fps}
          sync={sync}
          palette={typographyPalette}
        />
        <AdaptiveTypography
          props={cupProps}
          sync={sync}
          palette={typographyPalette}
          visualDNA={visualDNA}
          layoutGeo={layoutGeo}
        />
      </AbsoluteFill>
      <MotionStageRouter
        props={cupProps}
        sync={sync}
        palette={basePalette}
        visualDNA={visualDNA}
        layoutGeo={layoutGeo}
      />
    </AbsoluteFill>
  );
};

const TQ10LabRoot: React.FC = () => {
  return (
    <>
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
      <Composition
        id="TQ10bPaperLab"
        component={TQ10bLabScene as React.FC<Record<string, unknown>>}
        durationInFrames={930}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ10bLabProps;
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
      <Composition
        id="TQ10cPaperLab"
        component={TQ10cLabScene as React.FC<Record<string, unknown>>}
        durationInFrames={930}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ10cLabProps;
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
      <Composition
        id="TQ10dPaperLab"
        component={TQ10dLabScene as React.FC<Record<string, unknown>>}
        durationInFrames={930}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ10dLabProps;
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
      <Composition
        id="TQ11MinPaperBake"
        component={TQ11MinPaperBake as React.FC<Record<string, unknown>>}
        durationInFrames={1}
        fps={60}
        width={1080}
        height={1920}
        defaultProps={{
          tone: 'xam',
        }}
      />
      <Composition
        id="TQ13PaperLab"
        component={TQ13LabScene as React.FC<Record<string, unknown>>}
        durationInFrames={750}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ13LabProps;
          if (!p?.cupProps?.segments) {
            return { durationInFrames: 750, fps: 60 };
          }
          const sync = computeTimelineSync(p.cupProps, LAYOUT_TOKENS.fps);
          return { durationInFrames: sync.durationInFrames, fps: sync.fps };
        }}
        defaultProps={{
          variantId: 'E2',
          cupProps: {} as VideoInputProps,
        }}
      />
      <Composition
        id="TQ15bPaperCupPreview"
        component={TQ15bPaperCupPreviewScene as React.FC<Record<string, unknown>>}
        durationInFrames={750}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ15bPaperCupPreviewProps;
          if (!p?.cupProps?.segments) {
            return { durationInFrames: 750, fps: 60 };
          }
          const sync = computeTimelineSync(p.cupProps, LAYOUT_TOKENS.fps);
          return { durationInFrames: sync.durationInFrames, fps: sync.fps };
        }}
        defaultProps={{
          cupProps: {} as VideoInputProps,
          paperUrl: '',
        }}
      />
      <Composition
        id="TQ14PaperLab"
        component={TQ14LabScene as React.FC<Record<string, unknown>>}
        durationInFrames={750}
        fps={60}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const p = props as unknown as TQ14LabProps;
          if (!p?.cupProps?.segments) {
            return { durationInFrames: 750, fps: 60 };
          }
          const sync = computeTimelineSync(p.cupProps, LAYOUT_TOKENS.fps);
          return { durationInFrames: sync.durationInFrames, fps: sync.fps };
        }}
        defaultProps={{
          variantId: 'TQ14_A',
          cupProps: {} as VideoInputProps,
        }}
      />
    </>
  );
};

registerRoot(TQ10LabRoot);
