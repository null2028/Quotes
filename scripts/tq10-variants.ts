export type TQ10VariantId = 'A' | 'M1' | 'M2' | 'M3' | 'L1' | 'L2' | 'L3' | 'C1';

export type TQ10bVariantId =
  | 'A'
  | 'R1'
  | 'R2'
  | 'R3'
  | 'I1'
  | 'R1_I2'
  | 'R2_I2'
  | 'R1_I3';

export type TQ10bInkMode = 'NORMAL' | 'I1' | 'I2' | 'I3';

export interface TQ10bReliefParams {
  useBaselineBackground: boolean;
  /** Fine paper grain baseFrequency (e.g. 0.085) */
  grainBaseFreq: string;
  grainOctaves: number;
  surfaceScale: number;
  diffuseConstant: number;
  azimuth: number;
  elevation: number;
  /** Optional directional fiber ripple / specular sheen for R3 */
  fiberSpecular: boolean;
  specularConstant: number;
  specularExponent: number;
  fiberRippleOpacity: number;
  /** Diagonal beam + leaf gobo shadow inside light mask */
  leafShadows: boolean;
  leafBlurPx: number;
  leafShadowStrength: number;
  /** True for R2/R2_I2 moving leaf loop with integer harmonic K */
  animatedLeaves: boolean;
}

export interface TQ10bInkParams {
  mode: TQ10bInkMode;
  blendMode: 'normal' | 'multiply';
  bodyColor: string;
  secondaryColor: string;
  redColor: string;
  /** Opacity of high-frequency ink grain texture clipped/composited onto ink */
  grainOpacity: number;
  /** Micro ink bleed blur in px (0.2–0.4px) */
  bleedPx: number;
  /** Micro paper-driven edge displacement in px (<= 0.5px) */
  displacePx: number;
  /** Subtle letterpress deboss highlight + ink pooling rim for I3 */
  deboss: boolean;
  poolingStrength: number;
}

export interface TQ10bVariantConfig {
  id: TQ10bVariantId;
  shortTitle: string;
  description: string;
  isBaseline: boolean;
  relief: TQ10bReliefParams | null;
  ink: TQ10bInkParams;
}

const DEFAULT_NORMAL_INK: TQ10bInkParams = {
  mode: 'NORMAL',
  blendMode: 'normal',
  bodyColor: '#1E1B18',
  secondaryColor: '#6B6259',
  redColor: '#73140D',
  grainOpacity: 0,
  bleedPx: 0,
  displacePx: 0,
  deboss: false,
  poolingStrength: 0,
};

const INK_I1: TQ10bInkParams = {
  mode: 'I1',
  blendMode: 'multiply',
  bodyColor: '#2E2A26',
  secondaryColor: '#5B524A',
  redColor: '#7D170F',
  grainOpacity: 0.06,
  bleedPx: 0,
  displacePx: 0,
  deboss: false,
  poolingStrength: 0,
};

const INK_I2: TQ10bInkParams = {
  ...INK_I1,
  mode: 'I2',
  bleedPx: 0.25,
  displacePx: 0.44,
};

const INK_I3: TQ10bInkParams = {
  ...INK_I2,
  mode: 'I3',
  bodyColor: '#332E29',
  redColor: '#7D170F',
  grainOpacity: 0.065,
  bleedPx: 0.25,
  displacePx: 0.44,
  deboss: true,
  poolingStrength: 0.30,
};

const RELIEF_R1: TQ10bReliefParams = {
  useBaselineBackground: false,
  grainBaseFreq: '0.09',
  grainOctaves: 3,
  surfaceScale: 1.65,
  diffuseConstant: 1.0,
  azimuth: 40,
  elevation: 54,
  fiberSpecular: false,
  specularConstant: 0,
  specularExponent: 24,
  fiberRippleOpacity: 0,
  leafShadows: true,
  leafBlurPx: 22,
  leafShadowStrength: 0.44,
  animatedLeaves: false,
};

export const TQ10B_VARIANTS: Record<TQ10bVariantId, TQ10bVariantConfig> = {
  A: {
    id: 'A',
    shortTitle: 'A · Đối chứng',
    description: 'Production gốc (p5.png 35%, chữ DOM mặc định)',
    isBaseline: true,
    relief: null,
    ink: {
      ...DEFAULT_NORMAL_INK,
      redColor: '#C8432B',
    },
  },
  R1: {
    id: 'R1',
    shortTitle: 'R1 · Giấy Relief tĩnh',
    description: 'feDiffuseLighting hạt nổi + vệt nắng & bóng lá tĩnh + chữ thường',
    isBaseline: false,
    relief: RELIEF_R1,
    ink: DEFAULT_NORMAL_INK,
  },
  R2: {
    id: 'R2',
    shortTitle: 'R2 · Giấy Relief + Lá rung K',
    description: 'R1 + bóng lá đung đưa dịu mắt lặp khít chu kỳ nguyên K',
    isBaseline: false,
    relief: {
      ...RELIEF_R1,
      animatedLeaves: true,
    },
    ink: DEFAULT_NORMAL_INK,
  },
  R3: {
    id: 'R3',
    shortTitle: 'R3 · Giấy Relief + Thớ sợi',
    description: 'R1 + gợn thớ sợi ngang mảnh & feSpecularLighting nhẹ bắt sáng',
    isBaseline: false,
    relief: {
      ...RELIEF_R1,
      fiberSpecular: true,
      specularConstant: 0.26,
      specularExponent: 24,
      fiberRippleOpacity: 0.14,
    },
    ink: DEFAULT_NORMAL_INK,
  },
  I1: {
    id: 'I1',
    shortTitle: 'I1 · Nền A + Mực thấm cơ bản',
    description: 'Giữ nền A + chữ multiply màu #2E2A26/#8B1E14 + hạt mực 5.5%',
    isBaseline: false,
    relief: null,
    ink: INK_I1,
  },
  R1_I2: {
    id: 'R1_I2',
    shortTitle: 'R1+I2 · Relief + Mực nhòe/xô nhẹ',
    description: 'Nền R1 + I1 + nhòe mép 0.24px + xô hạt 0.42px',
    isBaseline: false,
    relief: RELIEF_R1,
    ink: INK_I2,
  },
  R2_I2: {
    id: 'R2_I2',
    shortTitle: 'R2+I2 · Lá rung K + Mực I2',
    description: 'Nền R2 lá rung chu kỳ K + chữ mực I2 thấm giấy',
    isBaseline: false,
    relief: {
      ...RELIEF_R1,
      animatedLeaves: true,
    },
    ink: INK_I2,
  },
  R1_I3: {
    id: 'R1_I3',
    shortTitle: 'R1+I3 · Relief + Mực lún/viền đậm',
    description: 'Nền R1 + I2 + lún chữ letterpress + viền mực đậm hơn lõi',
    isBaseline: false,
    relief: RELIEF_R1,
    ink: INK_I3,
  },
};

export interface TQ10PaperParams {
  amount?: number;
  colorFront?: string;
  colorBack?: string;
  contrast?: number;
  roughness?: number;
  fiber?: number;
  fiberSize?: number;
  crumples?: number;
  crumpleSize?: number;
  folds?: number;
  foldCount?: number;
  drops?: number;
  fade?: number;
  scale?: number;
  seed?: number;
}

export interface TQ10VariantConfig {
  id: TQ10VariantId;
  label: string;
  description: string;
  paperSource: 'p5_default' | 'remotion_paper';
  paperStrength: number;
  solidColor?: string;
  paperParams?: TQ10PaperParams;
  multiplyOpacity?: number;
  diagonalLight: 'default' | 'strong_m3';
  gobo: 'NONE' | 'WINDOW_SLATS' | 'FOLIAGE_DAPPLE' | 'REAL_LEAF_L3';
  leafOpacity?: number;
  leafBlurStdDev?: number;
}

export const TQ10_VARIANTS: Record<TQ10VariantId, TQ10VariantConfig> = {
  A: {
    id: 'A',
    label: 'A — Mặc định hiện tại (p5 × 0.6)',
    description:
      'Đối chứng: nền giấy nhẹ TQ6 mặc định cho MINIMAL_LIGHT (p5.png, strength 0.6, ánh sáng chéo tĩnh, không gobo).',
    paperSource: 'p5_default',
    paperStrength: 0.6,
    diagonalLight: 'default',
    gobo: 'NONE',
  },
  M1: {
    id: 'M1',
    label: 'M1 — Hạt nhám nổi (relief)',
    description:
      'Chất liệu giấy bông hạt nhám rõ hơn dưới ánh sáng chéo (tăng roughness/contrast, giảm nếp gấp), giữ kem trung tính.',
    paperSource: 'remotion_paper',
    paperStrength: 0.86,
    solidColor: '#FBF6EE',
    multiplyOpacity: 0.5,
    paperParams: {
      amount: 0.38,
      colorFront: '#EFE8DC',
      colorBack: '#FFFFFF',
      contrast: 0.36,
      roughness: 0.22,
      fiber: 0.42,
      fiberSize: 0.12,
      crumples: 0.14,
      crumpleSize: 0.55,
      folds: 0.04,
      foldCount: 1,
      drops: 0.16,
      fade: 0.58,
      scale: 0.92,
      seed: 251,
    },
    diagonalLight: 'default',
    gobo: 'NONE',
  },
  M2: {
    id: 'M2',
    label: 'M2 — Sợi thủ công & loang nhẹ',
    description:
      'Sợi giấy thủ công rõ hơn (fiber 0.78, fiberSize 0.16) kèm vết loang nhẹ (drops 0.34), giảm nếp gấp.',
    paperSource: 'remotion_paper',
    paperStrength: 0.83,
    solidColor: '#FBF6EE',
    multiplyOpacity: 0.48,
    paperParams: {
      amount: 0.36,
      colorFront: '#EFE8DC',
      colorBack: '#FFFFFF',
      contrast: 0.32,
      roughness: 0.14,
      fiber: 0.78,
      fiberSize: 0.16,
      crumples: 0.18,
      crumpleSize: 0.62,
      folds: 0.05,
      foldCount: 1,
      drops: 0.34,
      fade: 0.62,
      scale: 0.88,
      seed: 137,
    },
    diagonalLight: 'default',
    gobo: 'NONE',
  },
  M3: {
    id: 'M3',
    label: 'M3 — M1 + sáng chéo & vignette rõ hơn',
    description:
      'Chất liệu M1 kết hợp dải sáng chéo và vignette góc mạnh hơn bản hiện tại (giữ tông kem trung tính, không hổ phách).',
    paperSource: 'remotion_paper',
    paperStrength: 0.86,
    solidColor: '#FBF6EE',
    multiplyOpacity: 0.5,
    paperParams: {
      amount: 0.38,
      colorFront: '#EFE8DC',
      colorBack: '#FFFFFF',
      contrast: 0.36,
      roughness: 0.22,
      fiber: 0.42,
      fiberSize: 0.12,
      crumples: 0.14,
      crumpleSize: 0.55,
      folds: 0.04,
      foldCount: 1,
      drops: 0.16,
      fade: 0.58,
      scale: 0.92,
      seed: 251,
    },
    diagonalLight: 'strong_m3',
    gobo: 'NONE',
  },
  L1: {
    id: 'L1',
    label: 'L1 — WINDOW_SLATS trên nền A',
    description: 'Bật gobo nan cửa WINDOW_SLATS có sẵn trên nền giấy nhẹ A.',
    paperSource: 'p5_default',
    paperStrength: 0.6,
    diagonalLight: 'default',
    gobo: 'WINDOW_SLATS',
  },
  L2: {
    id: 'L2',
    label: 'L2 — FOLIAGE_DAPPLE trên nền A',
    description:
      'Bật gobo bóng tán lá FOLIAGE_DAPPLE có sẵn (gradient tròn) trên nền giấy nhẹ A.',
    paperSource: 'p5_default',
    paperStrength: 0.6,
    diagonalLight: 'default',
    gobo: 'FOLIAGE_DAPPLE',
  },
  L3: {
    id: 'L3',
    label: 'L3 — Bóng lá thật (SVG blur) trên nền A',
    description:
      'Nguyên mẫu lab: bóng lá thật (SVG path + feGaussianBlur) đổ chéo, trôi chậm khép vòng lặp chu kỳ nguyên K, mờ dần lên vùng sân khấu trên, tông trung tính.',
    paperSource: 'p5_default',
    paperStrength: 0.6,
    diagonalLight: 'default',
    gobo: 'REAL_LEAF_L3',
    leafOpacity: 0.145,
    leafBlurStdDev: 18,
  },
  C1: {
    id: 'C1',
    label: 'C1 — Kết hợp M1 + L3 (Đề xuất)',
    description:
      'Kết hợp chất liệu giấy bông nhám M1 và ánh sáng bóng lá thật L3 khép vòng lặp, giữ tông kem trung tính & tương phản chữ/vật đỏ cao.',
    paperSource: 'remotion_paper',
    paperStrength: 0.86,
    solidColor: '#FBF6EE',
    multiplyOpacity: 0.5,
    paperParams: {
      amount: 0.38,
      colorFront: '#EFE8DC',
      colorBack: '#FFFFFF',
      contrast: 0.36,
      roughness: 0.22,
      fiber: 0.42,
      fiberSize: 0.12,
      crumples: 0.14,
      crumpleSize: 0.55,
      folds: 0.04,
      foldCount: 1,
      drops: 0.16,
      fade: 0.58,
      scale: 0.92,
      seed: 251,
    },
    diagonalLight: 'default',
    gobo: 'REAL_LEAF_L3',
    leafOpacity: 0.145,
    leafBlurStdDev: 18,
  },
};
