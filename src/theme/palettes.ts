export interface ThemePalette {
  id: string;
  name: string;
  background: string;       // Màu nền chính (tâm giấy sáng ấm)
  backgroundEdge: string;   // Màu chuyển êm ra 4 viền (tạo chiều sâu giấy dó & nổi bật UI trắng của TikTok)
  surfaceSubtle: string;    // Đường kẻ lưới Swiss Grid mảnh thanh lịch trên mặt giấy
  inkPrimary: string;       // Mực Tàu chính
  inkSecondary: string;     // Mực phụ cho Header CHÉN, chữ ký • TRÀ NGUỘI & chi tiết sân khấu phụ
  accent: string;           // Ấn Đỏ Chu Sa đồng họ (tương thích ngược cảnh cũ)
  accentText: string;       // Đỏ Chu Sa tối ưu độ đọc cho Text pivotWord, line cọ dọc & chấm ấn chữ
  accentProp: string;       // Đỏ Chu Sa sơn mài tối ưu sắc độ cho Đạo cụ sân khấu sau Pivot
  grainOpacity: number;
}

export type ColorPalette = ThemePalette;

/**
 * Hệ 3 Bảng Màu Signature Studio V8.5 của kênh Trà Nguội (@tranguoi.15s):
 * - 2 nền giấy dó sáng/dịu: MINIMAL_LIGHT (Giấy Trà Ấm - chủ đạo), MINIMAL_DARK (Khói Trà Chiều).
 * - 1 nền đêm tương phản cao: WARM_NOIR (Ô Long Cổ - Tối ấm).
 * - Cả 3 bảng màu đều tách riêng kênh accentText / accentProp cùng họ Đỏ Triện Chu Sa để giữ đồng nhất nhận diện trên tường kênh.
 */
export const THEME_PALETTES: Record<string, ThemePalette> = {
  MINIMAL_LIGHT: {
    id: 'MINIMAL_LIGHT',
    name: 'Giấy Trà Ấm (Signature)',
    background: '#F1EAE0',      // Tâm giấy dó kem trà ấm chuẩn nhận diện kênh
    backgroundEdge: '#DFD5C5',  // Viền trầm ấm giúp nổi rõ cột icon trắng TikTok & hòa mượt bóng đổ đáy
    surfaceSubtle: '#C9BFAEE6', // Đường rãnh kẻ mảnh thanh lịch
    inkPrimary: '#1E1B18',      // Mực đen nâu than sâu (tương phản ~14.3:1)
    inkSecondary: '#6B6259',    // Nâu xám ấm cho CHÉN & • TRÀ NGUỘI
    accent: '#CE472E',          // Đỏ Chu Sa Signature của Trà Nguội
    accentText: '#C8432B',      // Chu Sa đậm nét cho Text pivotWord & line dọc trên giấy kem
    accentProp: '#D44D33',      // Chu Sa tươi sơn mài cho Đạo cụ sân khấu
    grainOpacity: 0.055,
  },
  MINIMAL_DARK: {
    id: 'MINIMAL_DARK',
    name: 'Khói Trà Chiều (Trầm lắng)',
    background: '#E4DDD3',      // Giấy nhuộm khói chiều xám nâu ấm — trầm tĩnh ban đêm nhưng không đen kịt
    backgroundEdge: '#CFC5B6',  // Viền khói trà sâu tạo chiều sâu tĩnh mịch
    surfaceSubtle: '#B8AEA0E6', // Đường rãnh tiệp nền giấy khói
    inkPrimary: '#1C1917',      // Mực than trà đậm sắc nét
    inkSecondary: '#615951',    // Xám khói ấm
    accent: '#C54129',          // Đỏ triện chu sa trầm tiệp giấy khói chiều
    accentText: '#BF3E26',      // Chu Sa đậm tăng tương phản chữ trên giấy khói
    accentProp: '#CC4830',      // Chu Sa ấm cho Đạo cụ sân khấu
    grainOpacity: 0.058,
  },
  WARM_NOIR: {
    id: 'WARM_NOIR',
    name: 'Ô Long Cổ (Tối ấm)',
    background: '#1B1714',      // Nền nâu gỗ trà Ô Long đêm ấm
    backgroundEdge: '#120F0D',  // Viền hổ phách đêm sâu tăng chiều sâu tĩnh mịch
    surfaceSubtle: '#362E28E6', // Đường rãnh & vòm cửa sổ nâu trầm tinh tế trên nền tối ấm
    inkPrimary: '#EDE5D8',      // Mực kem ngà ấm dịu mắt ban đêm (14.25:1)
    inkSecondary: '#B5A898',    // Xám trà ấm sáng (7.65:1) rõ nét cho CHÉN & • TRÀ NGUỘI
    accent: '#DC5035',          // Đỏ Chu Sa ấm gốc trên nền đêm
    accentText: '#F06A4E',      // Chu Sa hổ phách sáng (5.83:1 WCAG AA) cho Text pivotWord & vạch cọ dọc
    accentProp: '#DF5438',      // Chu Sa sơn mài (4.63:1) nổi khối đạo cụ sân khấu ban đêm
    grainOpacity: 0.064,
  },
};

/**
 * Xác định bảng màu thuộc hệ nền tối (độ sáng tương đối < 0.25) để bật hạt nhiễu Luma/AQ chống bệt dải màu.
 */
export function isDarkThemePalette(themeId?: string): boolean {
  const pal = THEME_PALETTES[themeId ?? ''];
  if (!pal) return false;
  const hex = pal.background.replace('#', '');
  if (hex.length !== 6) return false;
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.25;
}

// SL2: Nới khối chữ rộng 800px X=[80..880] (chấp nhận lấn ngoài Safe Đa Kênh chuẩn 116..848)
const QUOTE_SAFE_LEFT = 80;
const QUOTE_SAFE_RIGHT_X = 880;
const QUOTE_BLOCK_WIDTH = QUOTE_SAFE_RIGHT_X - QUOTE_SAFE_LEFT; // 800px
const QUOTE_RAIL_OFFSET_PX = 22;

export const LAYOUT_TOKENS = {
  width: 1080,
  height: 1920,
  fps: 60,
  strokeWidth: 3.1,
  // Hệ Tọa Độ Chuẩn Thực Chiến Studio (Safe Đa Kênh chuẩn X=[116,848], Y=[180,1540] VÀ Lưới Profile 3:4 Y=[240,1680]):
  // - Header (x = 132..948, y = 268..320): Đối xứng lề trái = lề phải = 132px (rộng 816px), thẳng trục hoàn toàn với Sân khấu.
  // - Stage giữ tâm chuẩn khung 9:16 (x = 132..948, rộng 816px × cao 490px, y = 342..832) — giữ nguyên.
  // - Khối Quote + • TRÀ NGUỘI (SL2): X=[80..880] (800px, chữ rộng 778px, chủ đích nới vượt ranh Safe chuẩn 116..848), Y=[862..1538].
  swissGrid: {
    iphoneCropX: 54,
    safeTop: 268,
    safeBottom: 382,
    safeLeft: QUOTE_SAFE_LEFT,
    safeRight: 1080 - QUOTE_SAFE_RIGHT_X,
    contentWidth: QUOTE_BLOCK_WIDTH,          // Khối chữ 800px (X=[80..880])
    quoteBlockWidth: QUOTE_BLOCK_WIDTH,       // 80 + 800 = 880
    marginLeft: QUOTE_SAFE_LEFT,              // 80px
    marginRightTop: 132,                      // Cân bằng lề phải Header = lề trái = 132px
    marginRightBottom: 1080 - QUOTE_SAFE_RIGHT_X,
    headerLeft: 132,                          // Header đối xứng tâm X=[132..948] (132 + 816 + 132 = 1080)
    headerWidth: 816,
    headerTop: 268,                           // (>= 240 của lưới 3:4 + 28px lề an toàn)
    headerHeight: 52,
    stageLeft: 132,                           // Stage 816px giữ đối xứng tâm X=540 (132 + 816 + 132 = 1080)
    stageTop: 342,                            // Y = 342..832 (490px)
    stageWidth: 816,
    stageHeight: 490,
    typographyTop: 862,                       // Neo 3 (Khối Quote + Tác giả + • TRÀ NGUỘI): 862..1538 (676px)
    typographyRight: QUOTE_SAFE_RIGHT_X,      // Mép phải khối chữ (880px)
    typographyMaxBottom: 1538,                // Trần đáy khóa chặt trong Safe Zone Y <= 1540px
    typographyMaxWidth: QUOTE_BLOCK_WIDTH - QUOTE_RAIL_OFFSET_PX, // 800 - 22 = 778px
  },
  typography: {
    baseFontSize: 42,           // Cỡ chữ chuẩn mới rõ nét toàn kênh (42px ở 1.00x)
    minFontSize: 38,            // Sàn khóa cứng tối thiểu khi trích dẫn văn học cực dài chạm đáy y = 1538px
    maxFontSize: 48,            // Trần khóa cứng tối đa khi tinh chỉnh thủ công (tới 1.15x)
    maxPoemShrinkRatio: 0.06,   // SL1: Thu đều cả bài tối đa ~6% trước khi gãy dòng (vẫn kẹp >= minFontSize 38px)
    railOffsetPx: QUOTE_RAIL_OFFSET_PX, // Khoảng cách từ nét cọ Đỏ Chu Sa tới mép chữ
  },
} as const;

export type QuoteTextStyleMode = 'cu' | '500' | '500s40';

export interface QuoteTextStyleConfig {
  mode: QuoteTextStyleMode;
  bodyWeight: number;
  boldWeight: number;
  poemMinFontSize: number;
}

/**
 * TQ7/TQ8/TQ9 (25/11): Nguồn chân lý duy nhất cho độ đậm chữ quote & sàn cỡ chữ thơ theo biến `TN_CHU`.
 * - Mặc định khi không đặt (`undefined`, `""`, `"cu"`, hoặc giá trị lạ): thân 400, pivot/bold 600, sàn thơ 38px (TQ9: chủ kênh thấy bản 500 hơi nặng khi xem video thật).
 * - `500`: thân 500, pivot/bold 700, sàn thơ 38px (giữ để thử nghiệm).
 * - `500s40`: thân 500, pivot/bold 700, sàn thơ 40px (giữ để thử nghiệm).
 */
export function resolveQuoteTextStyleConfig(
  rawMode?: string
): QuoteTextStyleConfig {
  const norm = (rawMode ?? '').trim().toLowerCase();
  if (norm === '500') {
    return {
      mode: '500',
      bodyWeight: 500,
      boldWeight: 700,
      poemMinFontSize: LAYOUT_TOKENS.typography.minFontSize,
    };
  }
  if (norm === '500s40') {
    return {
      mode: '500s40',
      bodyWeight: 500,
      boldWeight: 700,
      poemMinFontSize: 40,
    };
  }
  return {
    mode: 'cu',
    bodyWeight: 400,
    boldWeight: 600,
    poemMinFontSize: LAYOUT_TOKENS.typography.minFontSize,
  };
}

/**
 * TQ9 (25/11): Dòng log ngắn gọn chế độ chữ đầu mỗi lần render / preview.
 */
export function formatQuoteTextStyleLogLine(rawMode?: string): string {
  const cfg = resolveQuoteTextStyleConfig(rawMode);
  if (cfg.mode === 'cu') {
    return `Chữ: cu ${cfg.bodyWeight}/${cfg.boldWeight} sàn ${cfg.poemMinFontSize}px (mặc định) — TN_CHU=500 để dùng bản đậm`;
  }
  return `Chữ: TN_CHU=${cfg.mode} (${cfg.bodyWeight}/${cfg.boldWeight} sàn ${cfg.poemMinFontSize}px)`;
}

// TQ30 + TQ31 + TQ32 + TQ45: Căn khối chữ ngang theo bề rộng thực W; TQ45 chốt mặc định 'co' (khung mặc định Chén 10 W<=732 giữ left=132,
// câu dài 732..800 giãn mượt tuyến tính từ left=132..80 giữ mép phải <=880; hết giãn mới co chữ; 'ngang' tâm 480, 'cu' trước TQ30, 'ngang+khe' vẫn chọn được qua TN_KHOI)
export const QUOTE_BLOCK_ALIGN_VALUES = ['cu', 'co', 'ngang', 'ngang+khe'] as const;
export type QuoteBlockAlignMode = (typeof QUOTE_BLOCK_ALIGN_VALUES)[number];
export const DEFAULT_QUOTE_BLOCK_ALIGN: QuoteBlockAlignMode = 'co';

export const QUOTE_BLOCK_DEFAULT_LEFT_PX = 132;
export const QUOTE_BLOCK_DEFAULT_WIDTH_PX = 732;
export const QUOTE_BLOCK_TARGET_CENTER_X =
  (LAYOUT_TOKENS.swissGrid.marginLeft + LAYOUT_TOKENS.swissGrid.typographyRight) /
  2;
export const QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX = 110;
export const QUOTE_BLOCK_STAGE_GAP_MIN_PX = 40;
const QUOTE_CONTAINER_PADDING_TOP_PX = 4;

export function normalizeQuoteBlockAlign(
  rawMode?: string | null
): QuoteBlockAlignMode {
  const norm = (rawMode ?? '').trim().toLowerCase();
  if (norm === 'cu') return 'cu';
  if (norm === 'co') return 'co';
  if (norm === 'ngang') return 'ngang';
  if (norm === 'ngang+khe') return 'ngang+khe';
  return DEFAULT_QUOTE_BLOCK_ALIGN;
}

export function formatQuoteBlockAlignLogLine(
  mode: QuoteBlockAlignMode,
  cupId: string
): string {
  return `[khoi-chu] TN_KHOI=${mode} (cup ${cupId})`;
}

export interface QuoteBlockPlacementParams {
  mode: QuoteBlockAlignMode;
  isEligible: boolean;
  maxVisualLineWidthPx: number;
  railOffsetPx?: number;
  marginLeft?: number;
  typographyRight?: number;
  quoteBlockWidth?: number;
  stageTop?: number;
  stageHeight?: number;
  typographyTop?: number;
  typographyMaxBottom?: number;
  estimatedBlockHeightPx: number;
}

export interface QuoteBlockPlacementResult {
  appliedMode: QuoteBlockAlignMode;
  blockWidthPx: number;
  containerWidthPx: number;
  left: number;
  containerTop: number;
  firstLineTop: number;
  maxAllowedHeight: number;
  stageGapPx: number | null;
  useFlexTopSpacer: boolean;
}

export function computeQuoteBlockPlacement(
  params: QuoteBlockPlacementParams
): QuoteBlockPlacementResult {
  const {
    mode,
    isEligible,
    maxVisualLineWidthPx,
    railOffsetPx = LAYOUT_TOKENS.typography.railOffsetPx,
    marginLeft = LAYOUT_TOKENS.swissGrid.marginLeft,
    typographyRight = LAYOUT_TOKENS.swissGrid.typographyRight,
    quoteBlockWidth = LAYOUT_TOKENS.swissGrid.quoteBlockWidth,
    stageTop = LAYOUT_TOKENS.swissGrid.stageTop,
    stageHeight = LAYOUT_TOKENS.swissGrid.stageHeight,
    typographyTop = LAYOUT_TOKENS.swissGrid.typographyTop,
    typographyMaxBottom = LAYOUT_TOKENS.swissGrid.typographyMaxBottom,
    estimatedBlockHeightPx,
  } = params;

  const defaultMaxAllowedHeight = typographyMaxBottom - typographyTop;
  if (mode === 'cu' || !isEligible) {
    return {
      appliedMode: 'cu',
      blockWidthPx: quoteBlockWidth,
      containerWidthPx: quoteBlockWidth,
      left: marginLeft,
      containerTop: typographyTop,
      firstLineTop: typographyTop,
      maxAllowedHeight: defaultMaxAllowedHeight,
      stageGapPx: null,
      useFlexTopSpacer: true,
    };
  }

  const blockWidthPx = Math.min(
    quoteBlockWidth,
    Math.max(railOffsetPx, Math.ceil(maxVisualLineWidthPx) + railOffsetPx)
  );

  if (mode === 'co') {
    // TQ45: Khung mặc định Chén 10 W<=732 giữ left=132; câu dài 732..800 giãn tuyến tính về left=80 (mép phải 864..880).
    const defaultWidth = Math.min(quoteBlockWidth, QUOTE_BLOCK_DEFAULT_WIDTH_PX);
    const defaultLeft = Math.max(
      marginLeft,
      Math.min(QUOTE_BLOCK_DEFAULT_LEFT_PX, typographyRight - defaultWidth)
    );
    const expandSpanW = quoteBlockWidth - defaultWidth;
    const expandSpanLeft = defaultLeft - marginLeft;
    const rawLeft =
      blockWidthPx <= defaultWidth || expandSpanW <= 0
        ? defaultLeft
        : defaultLeft -
          ((blockWidthPx - defaultWidth) * expandSpanLeft) / expandSpanW;
    const maxLeft = Math.max(marginLeft, typographyRight - blockWidthPx);
    const left = Math.round(Math.max(marginLeft, Math.min(maxLeft, rawLeft)));
    const containerWidthPx = Math.min(
      quoteBlockWidth,
      Math.max(blockWidthPx, typographyRight - left)
    );
    return {
      appliedMode: 'co',
      blockWidthPx,
      containerWidthPx,
      left,
      containerTop: typographyTop,
      firstLineTop: typographyTop,
      maxAllowedHeight: defaultMaxAllowedHeight,
      stageGapPx: null,
      useFlexTopSpacer: true,
    };
  }

  // TQ31: Tâm mục tiêu nằm giữa vùng chữ [marginLeft..typographyRight] (480px trên [80..880]),
  // nên với W <= typographyRight - marginLeft thì mép phải không bao giờ vượt typographyRight.
  const targetCenterX = (marginLeft + typographyRight) / 2;
  const unclampedLeft = targetCenterX - blockWidthPx / 2;
  const maxLeft = Math.max(marginLeft, typographyRight - blockWidthPx);
  const left = Math.round(Math.max(marginLeft, Math.min(maxLeft, unclampedLeft)));
  // Giữ bề rộng vùng chứa tới đúng mép phải cho phép (880) để không bẻ gãy dòng sớm nếu sai lệch font ~1px,
  // trong khi mép phải chữ luôn bị khóa <= typographyRight.
  const containerWidthPx = Math.min(
    quoteBlockWidth,
    Math.max(blockWidthPx, typographyRight - left)
  );

  if (mode === 'ngang') {
    return {
      appliedMode: 'ngang',
      blockWidthPx,
      containerWidthPx,
      left,
      containerTop: typographyTop,
      firstLineTop: typographyTop,
      maxAllowedHeight: defaultMaxAllowedHeight,
      stageGapPx: null,
      useFlexTopSpacer: true,
    };
  }

  // mode === 'ngang+khe': mép trên dòng chữ đầu tiên cách đáy sân khấu mặc định 110px (tối thiểu 40px trước khi co chữ)
  const stageBottom = stageTop + stageHeight;
  const availAtDefault =
    typographyMaxBottom -
    (stageBottom + QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX - QUOTE_CONTAINER_PADDING_TOP_PX);
  const overflowAtDefault = Math.max(0, estimatedBlockHeightPx - availAtDefault);
  const stageGapPx =
    overflowAtDefault <= 0
      ? QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX
      : Math.max(
          QUOTE_BLOCK_STAGE_GAP_MIN_PX,
          QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX - Math.ceil(overflowAtDefault)
        );
  const firstLineTop = stageBottom + stageGapPx;
  const containerTop = firstLineTop - QUOTE_CONTAINER_PADDING_TOP_PX;

  return {
    appliedMode: 'ngang+khe',
    blockWidthPx,
    containerWidthPx,
    left,
    containerTop,
    firstLineTop,
    maxAllowedHeight: typographyMaxBottom - containerTop,
    stageGapPx,
    useFlexTopSpacer: false,
  };
}
