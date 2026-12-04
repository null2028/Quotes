import React from 'react';
import {
  AbsoluteFill,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadBeVietnamProFont } from '@remotion/google-fonts/BeVietnamPro';
import {
  ThemePalette,
  LAYOUT_TOKENS,
  isDarkThemePalette,
} from '../theme/palettes';
import {
  hashPaperSeed,
  normalizePaperTexture,
  resolveTsLibrarySheet,
  type PaperTextureValue,
} from '../theme/paperLibrary';
export { hashPaperSeed };
import { TimelineSyncResult } from '../engine/timelineSync';
import {
  LightingGobo,
  PaperMoteSpec,
  ResolvedVisualDNA,
} from '../engine/visualDnaResolver';

const { fontFamily: beVietnamProFontFamily } = loadBeVietnamProFont('normal', {
  weights: ['500', '600'],
  subsets: ['vietnamese', 'latin'],
});

const PAPER_MOTES: PaperMoteSpec[] = [
  { baseX: 198, baseY: 390, ampX: 26, ampY: 18, harmX: 1, harmY: 2, phase: 0.2, r: 1.9, alpha: 0.16 },
  { baseX: 342, baseY: 465, ampX: 32, ampY: 22, harmX: 2, harmY: 1, phase: 1.1, r: 1.5, alpha: 0.13 },
  { baseX: 518, baseY: 382, ampX: 28, ampY: 19, harmX: 1, harmY: 2, phase: 2.3, r: 2.1, alpha: 0.15 },
  { baseX: 716, baseY: 448, ampX: 30, ampY: 24, harmX: 2, harmY: 1, phase: 3.4, r: 1.7, alpha: 0.14 },
  { baseX: 828, baseY: 560, ampX: 22, ampY: 20, harmX: 1, harmY: 3, phase: 4.2, r: 1.6, alpha: 0.12 },
  { baseX: 236, baseY: 675, ampX: 29, ampY: 17, harmX: 2, harmY: 2, phase: 0.8, r: 2.2, alpha: 0.15 },
  { baseX: 462, baseY: 618, ampX: 24, ampY: 26, harmX: 1, harmY: 2, phase: 2.9, r: 1.6, alpha: 0.13, isAccent: true },
  { baseX: 668, baseY: 712, ampX: 31, ampY: 18, harmX: 2, harmY: 1, phase: 5.1, r: 1.8, alpha: 0.14 },
  { baseX: 188, baseY: 960, ampX: 25, ampY: 21, harmX: 1, harmY: 2, phase: 1.7, r: 1.7, alpha: 0.12 },
  { baseX: 408, baseY: 1085, ampX: 28, ampY: 19, harmX: 2, harmY: 1, phase: 3.9, r: 1.5, alpha: 0.11 },
  { baseX: 642, baseY: 995, ampX: 24, ampY: 23, harmX: 1, harmY: 2, phase: 4.8, r: 2.0, alpha: 0.13 },
  { baseX: 785, baseY: 1180, ampX: 22, ampY: 18, harmX: 2, harmY: 2, phase: 0.5, r: 1.6, alpha: 0.12, isAccent: true },
  { baseX: 274, baseY: 1310, ampX: 27, ampY: 16, harmX: 1, harmY: 2, phase: 2.6, r: 1.8, alpha: 0.13 },
  { baseX: 564, baseY: 1368, ampX: 30, ampY: 20, harmX: 2, harmY: 1, phase: 5.6, r: 1.5, alpha: 0.12 },
];

const LightingGoboLayer: React.FC<{
  gobo: LightingGobo;
  palette: ThemePalette;
  loopProgress: number;
  durationSec: number;
}> = ({ gobo, palette, loopProgress, durationSec }) => {
  if (gobo === 'NONE') return null;
  const tau = Math.PI * 2;
  const isDark = isDarkThemePalette(palette.id);
  // Bội số nguyên sinh học theo TNS-RES-STAGE-LIGHT-PROPS-V1.0 (8.5s–24.0s):
  // giữ vận tốc ánh sáng tự nhiên & bảo toàn tuyệt đối điểm nối vòng lặp frame[0] === frame[end]
  const kGobo1 = Math.max(1, Math.round(durationSec / 12.0));
  const kGobo2 = Math.max(2, Math.round(durationSec / 6.0));
  const amp1Scale = kGobo1 >= 2 ? 0.75 : 1.0;
  const w1 = (1 - Math.cos(loopProgress * tau * kGobo1)) * amp1Scale;
  const w2 = 1 - Math.cos(loopProgress * tau * kGobo2);

  if (gobo === 'FOLIAGE_DAPPLE') {
    const spot1X = 24 + w1 * 3.5;
    const spot1Y = 20 + w2 * 2.2;
    const spot2X = 76 - w1 * 3.0;
    const spot2Y = 58 + w1 * 2.5;
    const warmHighlight = isDark
      ? 'rgba(218, 224, 236, 0.085)'
      : 'rgba(255, 251, 240, 0.42)';
    const leafShade = isDark
      ? 'rgba(6, 8, 12, 0.24)'
      : 'rgba(32, 26, 20, 0.055)';
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill
          style={{
            background: [
              `radial-gradient(circle 420px at ${spot1X.toFixed(2)}% ${spot1Y.toFixed(2)}%, ${warmHighlight} 0%, transparent 72%)`,
              `radial-gradient(circle 360px at ${spot2X.toFixed(2)}% ${spot2Y.toFixed(2)}%, ${leafShade} 0%, transparent 74%)`,
              `linear-gradient(128deg, ${leafShade} 0%, transparent 38%, ${leafShade} 68%, transparent 100%)`,
            ].join(', '),
          }}
        />
      </AbsoluteFill>
    );
  }

  if (gobo === 'WINDOW_SLATS') {
    const shift = w1 * 2.4;
    const beam = isDark
      ? 'rgba(232, 220, 198, 0.085)'
      : 'rgba(255, 250, 236, 0.36)';
    const slat = isDark
      ? 'rgba(8, 10, 15, 0.22)'
      : 'rgba(34, 28, 22, 0.06)';
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill
          style={{
            background: `linear-gradient(118deg, ${slat} 0%, ${slat} ${(14 + shift).toFixed(2)}%, ${beam} ${(22 + shift).toFixed(2)}%, ${beam} ${(31 + shift).toFixed(2)}%, ${slat} ${(39 + shift).toFixed(2)}%, ${slat} ${(48 + shift).toFixed(2)}%, ${beam} ${(56 + shift).toFixed(2)}%, ${beam} ${(64 + shift).toFixed(2)}%, ${slat} ${(74 + shift).toFixed(2)}%, transparent 100%)`,
          }}
        />
      </AbsoluteFill>
    );
  }

  if (gobo === 'WARM_LANTERN') {
    const cx = 50 + w1 * 2.1;
    const cy = 34 + w2 * 1.6;
    const coreGlow = isDark
      ? 'rgba(236, 196, 146, 0.13)'
      : 'rgba(255, 244, 222, 0.44)';
    const midGlow = isDark
      ? 'rgba(218, 168, 114, 0.045)'
      : 'rgba(246, 230, 200, 0.16)';
    const outerShade = isDark
      ? 'rgba(8, 9, 13, 0.26)'
      : 'rgba(42, 34, 26, 0.05)';
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 68% 48% at ${cx.toFixed(2)}% ${cy.toFixed(2)}%, ${coreGlow} 0%, ${midGlow} 38%, transparent 68%, ${outerShade} 100%)`,
          }}
        />
      </AbsoluteFill>
    );
  }

  // PORCH_MIST
  const mistX = 48 + w1 * 4.0;
  const mistY = 44 + w2 * 2.0;
  const mistTone = isDark
    ? 'rgba(202, 212, 226, 0.075)'
    : 'rgba(252, 250, 245, 0.42)';
  const mistSoft = isDark
    ? 'rgba(176, 188, 206, 0.035)'
    : 'rgba(236, 232, 224, 0.22)';
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill
        style={{
          background: [
            `radial-gradient(ellipse 92% 38% at ${mistX.toFixed(2)}% ${mistY.toFixed(2)}%, ${mistTone} 0%, ${mistSoft} 45%, transparent 78%)`,
            `linear-gradient(180deg, transparent 16%, ${mistSoft} 50%, transparent 86%)`,
          ].join(', '),
        }}
      />
    </AbsoluteFill>
  );
};

export function isPaperLightFromLeft(jobId: string): boolean {
  return ((hashPaperSeed(jobId) >>> 8) & 1) === 0;
}

interface DiagonalLightStop {
  t: number;
  depth: number;
}

const TQ11_COS35 = 0.819152;
const TQ11_SIN35 = 0.573576;

// Tham số nguyên bản từ TQ10d (La: 3 dải B0/B1/B2 & Lc: 1 ô cửa chéo)
const TQ11_ANCHORS_N3: DiagonalLightStop[] = [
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

const TQ11_ANCHORS_N5: DiagonalLightStop[] = [
  { t: 0, depth: 0.065 },
  { t: 290, depth: 0.055 },
  { t: 470, depth: 0.0 },
  { t: 990, depth: 0.0 },
  { t: 1205, depth: 0.18 },
  { t: 1440, depth: 0.21 },
  { t: 1750, depth: 0.17 },
  { t: 1986, depth: 0.16 },
];

function sampleDiagonalLightDepth(
  t: number,
  anchors: DiagonalLightStop[]
): number {
  if (t <= anchors[0].t) return anchors[0].depth;
  if (t >= anchors[anchors.length - 1].t) {
    return anchors[anchors.length - 1].depth;
  }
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

/**
 * TQ11: Lớp ánh sáng chéo tĩnh (n3 = 3 dải B0/B1/B2, n5 = 1 ô cửa chéo) dùng mixBlendMode='multiply'.
 * Nhân độ sáng lên CẢ giấy lẫn mực chữ (nếu đặt trên AdaptiveTypography), KHÔNG đè lên sân khấu.
 */
export const PaperDiagonalLightOverlay: React.FC<{
  lightMode: 'n3' | 'n5';
}> = ({ lightMode }) => {
  const T_MAX = 1986;
  const xEnd = TQ11_COS35 * T_MAX;
  const yEnd = TQ11_SIN35 * T_MAX;
  const anchors = lightMode === 'n5' ? TQ11_ANCHORS_N5 : TQ11_ANCHORS_N3;
  const gradId = `tn-paper-diag-${lightMode}`;
  const rayFadeId = `tn-paper-rayfade-${lightMode}`;

  const stops: Array<{ offset: string; color: string }> = [];
  const N_STOPS = 48;
  for (let i = 0; i <= N_STOPS; i++) {
    const u = i / N_STOPS;
    const d = sampleDiagonalLightDepth(u * T_MAX, anchors);
    const k = d / 0.215;
    // Giữ đúng tỉ lệ nhân kênh từ TQ10d: R×0.795, G×0.781, B×0.771 (tránh ám hồng/tím/ô-liu)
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
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.24" />
        </linearGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width={LAYOUT_TOKENS.width}
        height={LAYOUT_TOKENS.height}
        fill={`url(#${gradId})`}
      />
      <rect
        x="0"
        y="0"
        width={LAYOUT_TOKENS.width}
        height={LAYOUT_TOKENS.height}
        fill={`url(#${rayFadeId})`}
      />
    </svg>
  );
};

export const PaperHeaderOverlay: React.FC<{
  palette: ThemePalette;
  title?: string;
  jobId?: string;
  sync?: TimelineSyncResult;
  isTsPaper: boolean;
  isB1Header?: boolean;
}> = ({ palette, title, jobId = '01', sync, isTsPaper, isB1Header = false }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const { swissGrid } = LAYOUT_TOKENS;

  const safeTotalFrames = Math.max(2, durationInFrames);
  const durationSec = safeTotalFrames / Math.max(1, fps || LAYOUT_TOKENS.fps);
  const loopProgress = (frame % safeTotalFrames) / safeTotalFrames;
  const tau = Math.PI * 2;
  const kBreath = Math.max(2, Math.round(durationSec / 3.9));

  const breathWave = 0.5 + 0.5 * Math.cos(loopProgress * tau * kBreath);
  const dotOpacity = 0.74 + breathWave * 0.26;
  const dotScale = 0.93 + breathWave * 0.13;

  let headerOpacity = 1;
  let headerLiftY = 0;
  if (sync) {
    if (frame <= sync.headerDissolveStartFrame) {
      headerOpacity = 1;
      headerLiftY = 0;
    } else if (frame < sync.headerDissolveEndFrame) {
      const span = Math.max(
        1,
        sync.headerDissolveEndFrame - sync.headerDissolveStartFrame
      );
      const u = Math.max(
        0,
        Math.min(1, (frame - sync.headerDissolveStartFrame) / span)
      );
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      headerOpacity = 1 - ease;
      headerLiftY = -3.2 * ease;
    } else if (frame < sync.loopRestoreStartFrame) {
      headerOpacity = 0;
      headerLiftY = -3.2;
    } else {
      const span = Math.max(1, safeTotalFrames - 1 - sync.loopRestoreStartFrame);
      const u = Math.max(
        0,
        Math.min(1, (frame - sync.loopRestoreStartFrame) / span)
      );
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      headerOpacity = ease;
      headerLiftY = 2.4 * (1 - ease);
    }
  }

  const numMatch = jobId.match(/\d+/);
  const issueNumber = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '01';
  const headerLabel = title
    ? `CHÉN ${issueNumber}  —  ${title.toUpperCase()}`
    : `CHÉN ${issueNumber}  —  TRÀ NGUỘI`;

  if (isB1Header) {
    // TQ52: Trên nền ts:b1 — chấm đỏ treo trước chữ "CHÉN" (tâm x≈116, chữ giữ x=132),
    // gạch dưới dài đúng bề rộng dòng chữ thật (bỏ tracking thừa 0.20em cuối, tối đa x=948).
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
          opacity: headerOpacity,
          transform: `translateY(${headerLiftY.toFixed(2)}px)`,
          willChange: 'opacity, transform',
          ...(isTsPaper ? { mixBlendMode: 'multiply' as const } : {}),
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: -20.5,
            top: '50%',
            width: 9,
            height: 9,
            borderRadius: '50%',
            backgroundColor: palette.accentText || palette.accent,
            display: 'inline-block',
            opacity: dotOpacity,
            transform: `translateY(-50%) scale(${dotScale.toFixed(3)})`,
          }}
        />
        <div
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            height: '100%',
            maxWidth: swissGrid.headerWidth,
          }}
        >
          <span
            style={{
              fontFamily: `${beVietnamProFontFamily}, 'Be Vietnam Pro', sans-serif`,
              fontSize: 21,
              fontWeight: 500,
              letterSpacing: '0.20em',
              color: palette.inkSecondary,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {headerLabel}
          </span>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: '0.20em',
              bottom: 0,
              height: 1.5,
              backgroundColor: palette.inkSecondary,
            }}
          />
        </div>
      </div>
    );
  }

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
        willChange: 'opacity, transform',
        ...(isTsPaper ? { mixBlendMode: 'multiply' as const } : {}),
      }}
    >
      <span
        style={{
          fontFamily: `${beVietnamProFontFamily}, 'Be Vietnam Pro', sans-serif`,
          fontSize: 21,
          fontWeight: 500,
          letterSpacing: '0.20em',
          color: palette.inkSecondary,
          textTransform: 'uppercase',
        }}
      >
        {headerLabel}
      </span>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
        }}
      >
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

export const MinimalistBackground: React.FC<{
  palette: ThemePalette;
  brandText?: string;
  title?: string;
  jobId?: string;
  sync?: TimelineSyncResult;
  visualDNA?: ResolvedVisualDNA;
  grainBoost?: number;
  paperMode?: 'giay';
  paperStrength?: number;
  paperTexture?: PaperTextureValue;
  paperTone?: 'xam' | 'am' | 'giua';
  hideHeader?: boolean;
  tsAssetRelPathOverride?: string;
}> = ({
  palette,
  title,
  jobId = '01',
  sync,
  visualDNA,
  grainBoost,
  paperMode,
  paperStrength,
  paperTexture,
  paperTone,
  hideHeader = false,
  tsAssetRelPathOverride,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const { swissGrid } = LAYOUT_TOKENS;

  const safeTotalFrames = Math.max(2, durationInFrames);
  const durationSec = safeTotalFrames / Math.max(1, fps || LAYOUT_TOKENS.fps);
  const loopProgress = (frame % safeTotalFrames) / safeTotalFrames;
  const tau = Math.PI * 2;

  // Lượng tử hóa bội số nguyên chu kỳ sinh học (8.5s–24.0s): bảo toàn Seamless Loop ở mọi dải thời lượng
  const kBreath = Math.max(2, Math.round(durationSec / 3.9));
  const moteHarmScale = Math.max(1, Math.round(durationSec / 14.0));

  const vc = visualDNA?.vignetteCenter ?? {
    xPct: 50,
    yPct: 44,
    ampXPct: 1.4,
    ampYPct: 1.1,
  };
  const bgCenterX = vc.xPct + (1 - Math.cos(loopProgress * tau)) * vc.ampXPct;
  const bgCenterY =
    vc.yPct + (1 - Math.cos(loopProgress * tau * 2)) * vc.ampYPct;
  const isDark = isDarkThemePalette(palette.id);

  const grainShiftX = (1 - Math.cos(loopProgress * tau * 2)) * 18;
  const grainShiftY = (1 - Math.cos(loopProgress * tau * 3)) * 16;
  const effectiveGrainBoost =
    typeof grainBoost === 'number' && Number.isFinite(grainBoost) && grainBoost >= 0
      ? Math.min(5, grainBoost)
      : 1;
  const effectiveGrainOpacity = Math.min(
    1,
    Math.max(0, palette.grainOpacity * effectiveGrainBoost)
  );

  const breathWave = 0.5 + 0.5 * Math.cos(loopProgress * tau * kBreath);
  const dotOpacity = 0.74 + breathWave * 0.26;
  const dotScale = 0.93 + breathWave * 0.13;

  // Ràng buộc B.1: Header CHÉN XX giữ sắc nét qua mốc Ảnh Bìa 3:4 (recommendedCoverFrame + 18f),
  // tan mực hoàn toàn trước pivotFrame, và thu hồi khớp frame[0] === frame[end].
  let headerOpacity = 1;
  let headerLiftY = 0;
  if (sync) {
    if (frame <= sync.headerDissolveStartFrame) {
      headerOpacity = 1;
      headerLiftY = 0;
    } else if (frame < sync.headerDissolveEndFrame) {
      const span = Math.max(
        1,
        sync.headerDissolveEndFrame - sync.headerDissolveStartFrame
      );
      const u = Math.max(
        0,
        Math.min(1, (frame - sync.headerDissolveStartFrame) / span)
      );
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      headerOpacity = 1 - ease;
      headerLiftY = -3.2 * ease;
    } else if (frame < sync.loopRestoreStartFrame) {
      headerOpacity = 0;
      headerLiftY = -3.2;
    } else {
      const span = Math.max(1, safeTotalFrames - 1 - sync.loopRestoreStartFrame);
      const u = Math.max(
        0,
        Math.min(1, (frame - sync.loopRestoreStartFrame) / span)
      );
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      headerOpacity = ease;
      headerLiftY = 2.4 * (1 - ease);
    }
  }

  const numMatch = jobId.match(/\d+/);
  const issueNumber = numMatch ? numMatch[0].slice(-2).padStart(2, '0') : '01';
  const headerLabel = title
    ? `CHÉN ${issueNumber}  —  ${title.toUpperCase()}`
    : `CHÉN ${issueNumber}  —  TRÀ NGUỘI`;

  const isPaperMode = paperMode === 'giay';
  const effectivePaperStrength =
    typeof paperStrength === 'number' && Number.isFinite(paperStrength)
      ? Math.min(2, Math.max(0, paperStrength))
      : 1;
  const activePaperTexture = normalizePaperTexture(paperTexture);
  const activePaperTone: 'xam' | 'am' | 'giua' =
    paperTone === 'am' ? 'am' : paperTone === 'giua' ? 'giua' : 'xam';
  const isMinPaper = activePaperTexture === 'min';
  const tsResolved = resolveTsLibrarySheet(activePaperTexture, jobId);
  const isTsPaper = tsResolved !== null;
  const paperSeed = hashPaperSeed(jobId);
  const paperFlipX = (paperSeed & 1) === 1;
  const paperShiftX = ((paperSeed >>> 1) % 17) - 8;
  const paperShiftY = ((paperSeed >>> 5) % 17) - 8;
  const lightFromLeft = isPaperLightFromLeft(jobId);
  const paperLightAngleDeg = lightFromLeft ? 132 : 228;
  const paperSrc = staticFile(
    tsResolved
      ? tsAssetRelPathOverride || tsResolved.assetRelPath
      : isMinPaper
      ? `nen-giay/paper-remotion/min-${activePaperTone}.png`
      : `nen-giay/paper-remotion/${activePaperTexture}.png`
  );
  // Nền dưới tấm giấy: nâng nhẹ kem nền sáng để bù độ tối của multiply, giữ tương phản chữ >= nền cũ
  const paperBaseColor = isDark ? palette.background : '#FAF5ED';
  const paperImgOpacity = isDark
    ? Math.min(0.45, Math.max(0, 0.2 * effectivePaperStrength))
    : Math.min(1, Math.max(0, 0.58 * effectivePaperStrength));

  return (
    <AbsoluteFill
      style={{
        background: isPaperMode
          ? isTsPaper
            ? '#E8D6C0'
            : isMinPaper
            ? activePaperTone === 'am'
              ? '#EFDAC1'
              : activePaperTone === 'giua'
              ? '#E8D6C0'
              : '#E0D2C0'
            : paperBaseColor
          : `radial-gradient(ellipse at ${bgCenterX.toFixed(2)}% ${bgCenterY.toFixed(2)}%, ${palette.background} 0%, ${palette.backgroundEdge} 100%)`,
      }}
    >
      {isPaperMode && isTsPaper && (
        <Img
          src={paperSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: LAYOUT_TOKENS.width,
            height: LAYOUT_TOKENS.height,
            objectFit: 'cover',
            transform: tsResolved.flipX ? 'scaleX(-1)' : undefined,
            pointerEvents: 'none',
          }}
        />
      )}
      {isPaperMode && isMinPaper && !isTsPaper && (
        <Img
          src={paperSrc}
          style={{
            position: 'absolute',
            inset: 0,
            width: LAYOUT_TOKENS.width,
            height: LAYOUT_TOKENS.height,
            objectFit: 'cover',
            pointerEvents: 'none',
          }}
        />
      )}
      {isPaperMode && !isMinPaper && !isTsPaper && (
        <>
          {/* TQ3: Tấm chất liệu giấy tĩnh nướng sẵn (p5 chính / p1 nhẹ), lật/dịch tĩnh theo seed, KHÔNG willChange */}
          <Img
            src={paperSrc}
            style={{
              position: 'absolute',
              left: -16,
              top: -16,
              width: LAYOUT_TOKENS.width + 32,
              height: LAYOUT_TOKENS.height + 32,
              objectFit: 'cover',
              transform: `translate(${paperShiftX}px, ${paperShiftY}px)${paperFlipX ? ' scaleX(-1)' : ''}`,
              mixBlendMode: isDark ? 'soft-light' : 'multiply',
              opacity: paperImgOpacity,
              pointerEvents: 'none',
            }}
          />
          {/* TQ3: Ánh sáng chéo TĨNH + vignette góc ~8–12% (quyết định cảm giác giấy thật trên khung điện thoại) */}
          <AbsoluteFill
            style={{
              pointerEvents: 'none',
              background: isDark
                ? [
                    `linear-gradient(${paperLightAngleDeg}deg, rgba(236, 228, 214, 0.085) 0%, rgba(236, 228, 214, 0.02) 38%, rgba(6, 7, 10, 0.04) 68%, rgba(4, 5, 8, 0.18) 100%)`,
                    `radial-gradient(ellipse 84% 78% at ${lightFromLeft ? 44 : 56}% 46%, transparent 48%, rgba(4, 5, 8, 0.22) 100%)`,
                  ].join(', ')
                : [
                    `linear-gradient(${paperLightAngleDeg}deg, rgba(255, 253, 248, 0.34) 0%, rgba(255, 252, 245, 0.12) 32%, transparent 56%, rgba(122, 104, 84, 0.085) 84%, rgba(98, 82, 64, 0.14) 100%)`,
                    `radial-gradient(ellipse 86% 80% at ${lightFromLeft ? 44 : 56}% 46%, rgba(255, 253, 248, 0.08) 0%, transparent 54%, rgba(108, 92, 74, 0.085) 86%, rgba(88, 74, 58, 0.135) 100%)`,
                  ].join(', '),
            }}
          />
        </>
      )}
      {!isPaperMode && isDark && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(circle 460px at ${bgCenterX.toFixed(2)}% ${bgCenterY.toFixed(2)}%, rgba(234, 230, 223, 0.048) 0%, rgba(223, 84, 56, 0.018) 38%, transparent 74%)`,
          }}
        />
      )}
      <LightingGoboLayer
        gobo={visualDNA?.lightingGobo ?? 'NONE'}
        palette={palette}
        loopProgress={loopProgress}
        durationSec={durationSec}
      />
      {/* TQ3: Tắt hạt động feTurbulence cũ khi bật nền giấy tĩnh (không chồng hai lớp hạt) */}
      {!isPaperMode && (
        <div
          style={{
            position: 'absolute',
            left: -48,
            top: -48,
            width: LAYOUT_TOKENS.width + 96,
            height: LAYOUT_TOKENS.height + 96,
            transform: `translate3d(${grainShiftX.toFixed(2)}px, ${grainShiftY.toFixed(2)}px, 0)`,
            opacity: effectiveGrainOpacity,
            pointerEvents: 'none',
            willChange: 'transform',
          }}
        >
          <svg width="100%" height="100%">
            <filter id="minimal-grain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.8"
                numOctaves={3}
                stitchTiles="stitch"
              />
            </filter>
            <rect width="100%" height="100%" filter="url(#minimal-grain)" />
          </svg>
        </div>
      )}

      <svg
        width={LAYOUT_TOKENS.width}
        height={LAYOUT_TOKENS.height}
        viewBox={`0 0 ${LAYOUT_TOKENS.width} ${LAYOUT_TOKENS.height}`}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
        }}
      >
        {(visualDNA?.motes ?? PAPER_MOTES).map((m, idx) => {
          const thetaX = loopProgress * tau * (m.harmX * moteHarmScale) + m.phase;
          const thetaY =
            loopProgress * tau * (m.harmY * moteHarmScale) + m.phase * 1.3;
          const cx = m.baseX + Math.sin(thetaX) * m.ampX;
          const cy = m.baseY + Math.cos(thetaY) * m.ampY;
          const shimmer = 0.72 + 0.28 * Math.cos(thetaX + thetaY);
          return (
            <circle
              key={idx}
              cx={cx.toFixed(2)}
              cy={cy.toFixed(2)}
              r={m.r}
              fill={
                m.isAccent
                  ? palette.accentProp || palette.accent
                  : palette.inkSecondary
              }
              opacity={(m.alpha * shimmer).toFixed(3)}
            />
          );
        })}
      </svg>

      {!hideHeader && (
        <PaperHeaderOverlay
          palette={palette}
          title={title}
          jobId={jobId}
          sync={sync}
          isTsPaper={isTsPaper}
          isB1Header={
            isPaperMode &&
            (paperTexture ?? '').trim().toLowerCase() === 'ts:b1'
          }
        />
      )}
    </AbsoluteFill>
  );
};
