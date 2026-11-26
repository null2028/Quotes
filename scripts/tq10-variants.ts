export type TQ10VariantId = 'A' | 'M1' | 'M2' | 'M3' | 'L1' | 'L2' | 'L3' | 'C1';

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
