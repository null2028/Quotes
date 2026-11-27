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

export type TQ10cVariantId = 'A' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export interface TQ10cVariantConfig {
  id: TQ10cVariantId;
  shortTitle: string;
  description: string;
  isBaseline: boolean;
  /** Sunlit base paper RGB fill hex (target ~222, 208, 189) */
  paperBaseHex: string;
  /** Grain overlay opacity for relief tooth + fine micro-grit (target std ~9-11) */
  reliefOverlayOpacity: number;
  microGritOpacity: number;
  /** Edge vignette strength (0.06-0.10) */
  vignetteStrength: number;
  /** Directional branch & leaf shadows enabled */
  shadowsEnabled: boolean;
  /** Shadow tint at full depth in multiply blend mode */
  b1Depth: number;
  b0Depth: number;
  b2Depth: number;
  /** Gentle sway synced with integer K (f=0 === f=929) */
  animatedShadows: boolean;
  /** Mirror horizontally (x -> 1080 - x) like paperFlipX */
  flipX: boolean;
  ink: TQ10bInkParams;
}

const TQ10C_INK_I2: TQ10bInkParams = {
  mode: 'I2',
  blendMode: 'multiply',
  bodyColor: '#2E2A26',
  secondaryColor: '#5B524A',
  // Ràng buộc TQ10c: giữ nguyên chữ đỏ nhấn #C8432B (không hạ nâu sẫm như TQ10b)
  redColor: '#C8432B',
  grainOpacity: 0.06,
  bleedPx: 0.24,
  displacePx: 0.42,
  deboss: false,
  poolingStrength: 0,
};

const BASE_S_VARIANT: Omit<
  TQ10cVariantConfig,
  'id' | 'shortTitle' | 'description' | 'shadowsEnabled' | 'b1Depth' | 'b0Depth' | 'b2Depth' | 'animatedShadows' | 'flipX'
> = {
  isBaseline: false,
  paperBaseHex: '#D5C6B2',
  reliefOverlayOpacity: 0.50,
  microGritOpacity: 0.32,
  vignetteStrength: 0.16,
  ink: TQ10C_INK_I2,
};

export const TQ10C_VARIANTS: Record<TQ10cVariantId, TQ10cVariantConfig> = {
  A: {
    id: 'A',
    shortTitle: 'A · Đối chứng',
    description: 'Production gốc (p5.png 35%, nền sáng phẳng, chữ DOM gốc)',
    isBaseline: true,
    paperBaseHex: '#F1EAE0',
    reliefOverlayOpacity: 0,
    microGritOpacity: 0,
    vignetteStrength: 0,
    shadowsEnabled: false,
    b0Depth: 0,
    b1Depth: 0,
    b2Depth: 0,
    animatedShadows: false,
    flipX: false,
    ink: {
      ...DEFAULT_NORMAL_INK,
      redColor: '#C8432B',
    },
  },
  S1: {
    ...BASE_S_VARIANT,
    id: 'S1',
    shortTitle: 'S1 · Nền hạ + Hạt mạnh',
    description: 'Hạ nền ~192 + hạt lạnh std~10 + vignette 8.5%, KHÔNG bóng lá',
    shadowsEnabled: false,
    b0Depth: 0,
    b1Depth: 0,
    b2Depth: 0,
    animatedShadows: false,
    flipX: false,
  },
  S2: {
    ...BASE_S_VARIANT,
    id: 'S2',
    shortTitle: 'S2 · Bóng cành lá tĩnh',
    description: 'S1 + 3 vệt cành lá B0/B1/B2 hướng 55°, tỷ lệ bóng/sáng ~0.80',
    shadowsEnabled: true,
    b0Depth: 0.085,
    b1Depth: 0.215,
    b2Depth: 0.13,
    animatedShadows: false,
    flipX: false,
  },
  S3: {
    ...BASE_S_VARIANT,
    id: 'S3',
    shortTitle: 'S3 · Cành lá đung đưa K',
    description: 'S2 + đung đưa nhẹ <=18px theo chu kỳ nguyên K (f0==f929)',
    shadowsEnabled: true,
    b0Depth: 0.085,
    b1Depth: 0.215,
    b2Depth: 0.13,
    animatedShadows: true,
    flipX: false,
  },
  S4: {
    ...BASE_S_VARIANT,
    id: 'S4',
    shortTitle: 'S4 · Vệt đậm (0.70×)',
    description: 'S2 nhưng vệt B1 đậm hơn: tỷ lệ bóng/sáng ~0.70',
    shadowsEnabled: true,
    b0Depth: 0.105,
    b1Depth: 0.31,
    b2Depth: 0.175,
    animatedShadows: false,
    flipX: false,
  },
  S5: {
    ...BASE_S_VARIANT,
    id: 'S5',
    shortTitle: 'S5 · Hướng đối xứng (flipX)',
    description: 'S3 lật ngang (x -> 1080-x), ánh sáng từ trên-trái xuống dưới-phải',
    shadowsEnabled: true,
    b0Depth: 0.085,
    b1Depth: 0.215,
    b2Depth: 0.13,
    animatedShadows: true,
    flipX: true,
  },
};

export type TQ10dVariantId = 'A' | 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'N6';
export type TQ10dPaperGrainId = 'G1' | 'G2' | 'G3';
export type TQ10dLightId = 'La' | 'Lb' | 'Lc';

export interface TQ10dVariantConfig {
  id: TQ10dVariantId;
  shortTitle: string;
  description: string;
  isBaseline: boolean;
  grainType: TQ10dPaperGrainId;
  lightType: TQ10dLightId;
  /** Warm creamy ivory fill hex (sunlit ~224,210,192) */
  paperBaseHex: string;
  vignetteStrength: number;
  /** Gentle light drift <= 16px, integer cycle K, f0 === f929 */
  animatedLight: boolean;
  ink: TQ10bInkParams;
}

const TQ10D_INK_I2: TQ10bInkParams = {
  mode: 'I2',
  blendMode: 'multiply',
  bodyColor: '#2E2A26',
  secondaryColor: '#5B524A',
  // Ràng buộc TQ10d: GIỮ chữ đỏ #C8432B
  redColor: '#C8432B',
  grainOpacity: 0.055,
  bleedPx: 0.24,
  displacePx: 0.42,
  deboss: false,
  poolingStrength: 0,
};

const BASE_N_VARIANT = {
  isBaseline: false,
  paperBaseHex: '#E0D2C0', // (224, 210, 192) kem trắng ấm
  vignetteStrength: 0.11,
  animatedLight: false,
  ink: TQ10D_INK_I2,
};

export const TQ10D_VARIANTS: Record<TQ10dVariantId, TQ10dVariantConfig> = {
  A: {
    id: 'A',
    shortTitle: 'A · Đối chứng',
    description: 'Production gốc (p5.png 35%, nền sáng phẳng, chữ DOM gốc)',
    isBaseline: true,
    grainType: 'G1',
    lightType: 'La',
    paperBaseHex: '#F1EAE0',
    vignetteStrength: 0,
    animatedLight: false,
    ink: {
      ...DEFAULT_NORMAL_INK,
      redColor: '#C8432B',
    },
  },
  N1: {
    ...BASE_N_VARIANT,
    id: 'N1',
    shortTitle: 'N1 · G1+La (Sợi+loang, 3 dải mềm)',
    description: 'Giấy G1 sợi bông mịn + loang nhẹ (0 relief) + La 3 dải 80-140px',
    grainType: 'G1',
    lightType: 'La',
  },
  N2: {
    ...BASE_N_VARIANT,
    id: 'N2',
    shortTitle: 'N2 · G2+La (Relief siêu nhẹ)',
    description: 'Giấy G2 relief nhẹ scale 0.50 tần số cao + La 3 dải 80-140px',
    grainType: 'G2',
    lightType: 'La',
  },
  N3: {
    ...BASE_N_VARIANT,
    id: 'N3',
    shortTitle: 'N3 · G3+La (G2 + Sợi G1 + 3 dải)',
    description: 'Giấy mịn G3 (relief rất nhẹ + sợi bông) + La 3 dải 80-140px',
    grainType: 'G3',
    lightType: 'La',
  },
  N4: {
    ...BASE_N_VARIANT,
    id: 'N4',
    shortTitle: 'N4 · G3+Lb (Siêu mềm 140-200px)',
    description: 'Giấy mịn G3 + Lb 3 dải siêu mềm 140-200px, độ sâu ~ -14%',
    grainType: 'G3',
    lightType: 'Lb',
  },
  N5: {
    ...BASE_N_VARIANT,
    id: 'N5',
    shortTitle: 'N5 · G3+Lc (1 ô cửa chéo rộng)',
    description: 'Giấy mịn G3 + Lc 1 dải nắng rộng qua sân khấu, dịu dần còn lại',
    grainType: 'G3',
    lightType: 'Lc',
  },
  N6: {
    ...BASE_N_VARIANT,
    id: 'N6',
    shortTitle: 'N6 · N3 + Nắng trôi nhẹ K',
    description: 'N3 + nắng trôi <= 16px theo chu kỳ nguyên K (f0==f929 0 px)',
    grainType: 'G3',
    lightType: 'La',
    animatedLight: true,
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

export type TQ13VariantId =
  | 'A'
  | 'T0'
  | 'E1'
  | 'E2'
  | 'E3'
  | 'F0'
  | 'F1'
  | 'F2'
  | 'I0'
  | 'I1'
  | 'I2'
  | 'S1'
  | 'BEST1'
  | 'BEST2';

export type TQ13EdgeWidth = 'E1' | 'E2' | 'E3';
export type TQ13FiberLevel = 'F0' | 'F1' | 'F2';
export type TQ13FiberSource = '2A_P1' | '2A_P5' | '2B_F';
export type TQ13InkMode = 'I0' | 'I1' | 'I2';
export type TQ13StageMode = 'S0' | 'S1';

export interface TQ13VariantConfig {
  id: TQ13VariantId;
  rowGroup: 'baseline' | 'edge' | 'fiber' | 'ink' | 'stage' | 'best';
  shortTitle: string;
  description: string;
  useRealComposition?: 'A' | 'T0';
  edgeMode: TQ13EdgeWidth;
  edgePx: number;
  fiberSource: TQ13FiberSource;
  fiberLevel: TQ13FiberLevel;
  /** Soft-light opacity for the 4x-encoded high-pass fiber map */
  fiberOpacity: number;
  inkMode: TQ13InkMode;
  stageMode: TQ13StageMode;
}

const FIBER_OPACITY_BY_LEVEL: Record<TQ13FiberLevel, number> = {
  F0: 0,
  F1: 0.44,
  F2: 0.72,
};

const EDGE_PX_BY_MODE: Record<TQ13EdgeWidth, number> = {
  E1: 18,
  E2: 40,
  E3: 80,
};

const TQ13_COMMON = {
  edgeMode: 'E2' as TQ13EdgeWidth,
  edgePx: EDGE_PX_BY_MODE.E2,
  fiberSource: '2B_F' as TQ13FiberSource,
  fiberLevel: 'F1' as TQ13FiberLevel,
  fiberOpacity: FIBER_OPACITY_BY_LEVEL.F1,
  inkMode: 'I1' as TQ13InkMode,
  stageMode: 'S0' as TQ13StageMode,
};

export const TQ13_VARIANTS: Record<TQ13VariantId, TQ13VariantConfig> = {
  A: {
    ...TQ13_COMMON,
    id: 'A',
    rowGroup: 'baseline',
    shortTitle: 'A · Mặc định p5',
    description: 'Production gốc (p5.png × 0.6, chữ DOM cu)',
    useRealComposition: 'A',
    edgeMode: 'E3',
    edgePx: 105,
    fiberLevel: 'F0',
    fiberOpacity: 0,
    inkMode: 'I0',
  },
  T0: {
    ...TQ13_COMMON,
    id: 'T0',
    rowGroup: 'baseline',
    shortTitle: 'T0 · min+n3+giua (TQ11)',
    description: 'TQ11 min-giua + n3 cosin ~105px + chữ I0',
    useRealComposition: 'T0',
    edgeMode: 'E3',
    edgePx: 105,
    fiberLevel: 'F0',
    fiberOpacity: 0,
    inkMode: 'I0',
  },
  E1: {
    ...TQ13_COMMON,
    id: 'E1',
    rowGroup: 'edge',
    shortTitle: 'E1 · Mép 18px (F1,I1,S0)',
    description: 'Mép bán ảnh gọn ~18px + lệch nhịp ≤2px + F1 + I1',
    edgeMode: 'E1',
    edgePx: EDGE_PX_BY_MODE.E1,
  },
  E2: {
    ...TQ13_COMMON,
    id: 'E2',
    rowGroup: 'edge',
    shortTitle: 'E2 · Mép 40px (F1,I1,S0)',
    description: 'Mép bán ảnh vừa ~40px + lệch nhịp ≤2px + F1 + I1',
    edgeMode: 'E2',
    edgePx: EDGE_PX_BY_MODE.E2,
  },
  E3: {
    ...TQ13_COMMON,
    id: 'E3',
    rowGroup: 'edge',
    shortTitle: 'E3 · Mép 80px (F1,I1,S0)',
    description: 'Mép chuyển rộng ~80px (đối chứng) + F1 + I1',
    edgeMode: 'E3',
    edgePx: EDGE_PX_BY_MODE.E3,
  },
  F0: {
    ...TQ13_COMMON,
    id: 'F0',
    rowGroup: 'fiber',
    shortTitle: 'F0 · Không thớ (E2,I1,S0)',
    description: 'E2 + min-giua trơn + mực I1',
    fiberLevel: 'F0',
    fiberOpacity: FIBER_OPACITY_BY_LEVEL.F0,
  },
  F1: {
    ...TQ13_COMMON,
    id: 'F1',
    rowGroup: 'fiber',
    shortTitle: 'F1 · Thớ vừa 100% (E2,I1,S0)',
    description: 'E2 + thớ bông mảnh sau lớp bóng (F1) + mực I1',
    fiberLevel: 'F1',
    fiberOpacity: FIBER_OPACITY_BY_LEVEL.F1,
  },
  F2: {
    ...TQ13_COMMON,
    id: 'F2',
    rowGroup: 'fiber',
    shortTitle: 'F2 · Thớ rõ ngưỡng mịn (E2,I1,S0)',
    description: 'E2 + thớ bông rõ hơn (F2, không sần) + mực I1',
    fiberLevel: 'F2',
    fiberOpacity: FIBER_OPACITY_BY_LEVEL.F2,
  },
  I0: {
    ...TQ13_COMMON,
    id: 'I0',
    rowGroup: 'ink',
    shortTitle: 'I0 · Mực thường (E2,F1,S0)',
    description: 'E2 + F1 + chữ DOM chuẩn',
    inkMode: 'I0',
  },
  I1: {
    ...TQ13_COMMON,
    id: 'I1',
    rowGroup: 'ink',
    shortTitle: 'I1 · Mực ăn thớ + thấm (E2,F1,S0)',
    description: 'E2 + F1 + mực nhân điều biến ±5% theo thớ + thấm 0.25px',
    inkMode: 'I1',
  },
  I2: {
    ...TQ13_COMMON,
    id: 'I2',
    rowGroup: 'ink',
    shortTitle: 'I2 · I1 + mất mực đỉnh thớ (E2,F1,S0)',
    description: 'E2 + F1 + mực I1 + hở vi thớ giấy rất nhẹ trong nét chữ',
    inkMode: 'I2',
  },
  S1: {
    ...TQ13_COMMON,
    id: 'S1',
    rowGroup: 'stage',
    shortTitle: 'S1 · Sân khấu ăn 35% nắng (E2,F1,I1)',
    description: 'E2 + F1 + I1 + nhân 35% bóng nắng lên sân khấu',
    stageMode: 'S1',
  },
  BEST1: {
    ...TQ13_COMMON,
    id: 'BEST1',
    rowGroup: 'best',
    shortTitle: 'BEST1 · E1+F2+I1+S1 (Nắng thật+bám)',
    description: 'Mép nắng 18px + thớ 2B_F rõ mịn F2 + mực thấm I1 + sân khấu S1 35%',
    edgeMode: 'E1',
    edgePx: EDGE_PX_BY_MODE.E1,
    fiberLevel: 'F2',
    fiberOpacity: FIBER_OPACITY_BY_LEVEL.F2,
    inkMode: 'I1',
    stageMode: 'S1',
  },
  BEST2: {
    ...TQ13_COMMON,
    id: 'BEST2',
    rowGroup: 'best',
    shortTitle: 'BEST2 · E2+F1+I2+S0 (Mềm+chữ typo)',
    description: 'Mép nắng 40px dịu + thớ 2B_F vừa F1 + mực I2 hở vi thớ + sân khấu S0',
    edgeMode: 'E2',
    edgePx: EDGE_PX_BY_MODE.E2,
    fiberLevel: 'F1',
    fiberOpacity: FIBER_OPACITY_BY_LEVEL.F1,
    inkMode: 'I2',
    stageMode: 'S0',
  },
};

export type TQ14VariantId =
  | 'A'
  | 'BEST1'
  | 'L1'
  | 'L2'
  | 'L3'
  | 'G0'
  | 'G1'
  | 'G2'
  | 'TQ14_A'
  | 'TQ14_B';

export interface TQ14VariantConfig {
  id: TQ14VariantId;
  shortTitle: string;
  description: string;
  delegateToTq13?: 'A' | 'BEST1';
  lightId: 'L1' | 'L2' | 'L3';
  fiberId: 'G0' | 'G1' | 'G2_L2' | 'G2_L3';
}

export const TQ14_VARIANTS: Record<TQ14VariantId, TQ14VariantConfig> = {
  A: {
    id: 'A',
    shortTitle: 'A · Mặc định p5',
    description: 'Production gốc (p5.png × 0.6)',
    delegateToTq13: 'A',
    lightId: 'L1',
    fiberId: 'G0',
  },
  BEST1: {
    id: 'BEST1',
    shortTitle: 'BEST1 (TQ13) · Dải 18px',
    description: 'TQ13 (E1 + F2 đều + I1 + S1)',
    delegateToTq13: 'BEST1',
    lightId: 'L1',
    fiberId: 'G0',
  },
  L1: {
    id: 'L1',
    shortTitle: 'L1 · Khung cửa 2 thanh+ngang (G0)',
    description: 'Vật chắn 46/38/52px + mảng rèm + σ(D) + truyền 1 phần + G0',
    lightId: 'L1',
    fiberId: 'G0',
  },
  L2: {
    id: 'L2',
    shortTitle: 'L2 · L1 + Rèm & Sáng gián tiếp (G0)',
    description: 'L1 + nếp rèm ±3% (240–360px) + sáng gián tiếp mép +1.5% + G0',
    lightId: 'L2',
    fiberId: 'G0',
  },
  L3: {
    id: 'L3',
    shortTitle: 'L3 · Cánh cửa hé + Thanh ngang (G0)',
    description: 'Vật chắn khác hẳn: cánh cửa hé + hèm 26px + thanh ngang + G0',
    lightId: 'L3',
    fiberId: 'G0',
  },
  G0: {
    id: 'G0',
    shortTitle: 'G0 · Thớ đều F2 (cùng L2)',
    description: 'L2 + thớ 2B_F đều từ TQ13',
    lightId: 'L2',
    fiberId: 'G0',
  },
  G1: {
    id: 'G1',
    shortTitle: 'G1 · Vùng A(x,y) + Mây ±1% (cùng L2)',
    description: 'L2 + biên độ thớ đổi [0.58..1.42] + mây mật độ ±1%',
    lightId: 'L2',
    fiberId: 'G1',
  },
  G2: {
    id: 'G2',
    shortTitle: 'G2 · + Sợi lẻ + Nổi mép bóng (cùng L2)',
    description: 'L2 + G1 + 42 sợi lẻ 4–14px + thớ +35% sát mép bóng',
    lightId: 'L2',
    fiberId: 'G2_L2',
  },
  TQ14_A: {
    id: 'TQ14_A',
    shortTitle: 'TQ14-A · L2 + G2 (Khung cửa+rèm)',
    description: 'Tổ hợp khung cửa sổ rèm mỏng L2 + thớ không đều G2',
    lightId: 'L2',
    fiberId: 'G2_L2',
  },
  TQ14_B: {
    id: 'TQ14_B',
    shortTitle: 'TQ14-B · L3 + G2 (Cửa hé+thanh)',
    description: 'Tổ hợp cánh cửa hé L3 + thớ không đều G2',
    lightId: 'L3',
    fiberId: 'G2_L3',
  },
};
