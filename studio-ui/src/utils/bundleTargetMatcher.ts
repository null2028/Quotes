import { CupRecord } from '../types';

/**
 * Chuẩn hoá nội dung câu để so sánh cùng câu / khác câu giữa JSON Gemini và Chén đang mở:
 * bỏ ký hiệu nhịp (`+` đầu dòng, `" / "` ngắt nhịp cùng dòng), bỏ markdown `*`, dấu câu,
 * gộp khoảng trắng và đưa về chữ thường tiếng Việt.
 */
export function normalizeQuoteForComparison(segments: string[]): string {
  const joined = segments
    .map((line) =>
      String(line || '')
        .replace(/^\s*\+\s*/, '')
        .replace(/\s*\/\s*/g, ' ')
        .replace(/\*+/g, '')
    )
    .join(' ');
  return joined
    .replace(/[.,;!?…""''“”‘’()[\]{}—–\-•/\\|:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('vi');
}

/**
 * Kiểm tra Chén đã từng có kịch bản đạo diễn (Gói Chén / Làn tự do / StageScript / SCRIPT_*) hay chưa.
 * Chén mới dựng từ Kho câu chỉ có scene mặc định `BOULDER_TO_BENCH` nên trả `false`.
 */
export function cupHasDirectorScript(cup?: CupRecord): boolean {
  if (!cup) return false;
  if (cup.goiChenGoc || cup.scriptGoc) return true;
  if (cup.props.motion?.stageScript) return true;
  const sceneId = cup.props.motion?.sceneId || cup.props.motion?.archetype || '';
  if (sceneId.startsWith('SCRIPT_') || sceneId.startsWith('CUSTOM_')) {
    return true;
  }
  return false;
}

export interface BundleTargetDecision {
  mode: 'overwrite_cup' | 'create_new';
  reason: 'same_quote' | 'fresh_kho_cau_cup' | 'different_quote' | 'no_active_cup';
  sameQuote: boolean;
  canUndo: boolean;
  targetCupId?: string;
}

export const FRESH_CUP_WORD_OVERLAP_THRESHOLD = 0.6;

/**
 * Tính tỷ lệ từ (có tính bội số) của câu Chén đang mở xuất hiện trong câu JSON nạp vào.
 * Dùng cho nhánh `fresh_kho_cau_cup` để chỉ cập nhật khi câu gần giống (>= 60%).
 */
export function computeWordOverlapRatio(
  activeNorm: string,
  incomingNorm: string
): number {
  const activeWords = activeNorm ? activeNorm.split(' ').filter(Boolean) : [];
  if (activeWords.length === 0) return 0;
  const incomingWords = incomingNorm
    ? incomingNorm.split(' ').filter(Boolean)
    : [];
  if (incomingWords.length === 0) return 0;

  const incomingCounts = new Map<string, number>();
  for (const w of incomingWords) {
    incomingCounts.set(w, (incomingCounts.get(w) ?? 0) + 1);
  }
  let matched = 0;
  for (const w of activeWords) {
    const rem = incomingCounts.get(w) ?? 0;
    if (rem > 0) {
      matched += 1;
      incomingCounts.set(w, rem - 1);
    }
  }
  return matched / activeWords.length;
}

/**
 * TK3 (21/11): Quy tắc chọn đích tường minh (không đoán ngầm):
 * 1. Cùng câu với Chén đang mở -> CẬP NHẬT vào Chén đang mở (giữ cauDaChot, số Chén, liên kết Airtable).
 * 2. Chén đang mở có cauDaChot mà chưa từng có kịch bản đạo diễn (mới dựng) VÀ câu JSON gần giống
 *    (>= 60% từ của câu Chén xuất hiện trong câu JSON) -> CẬP NHẬT.
 * 3. Khác câu (< 60% trên Chén mới dựng, hoặc khác câu trên Chén đã có kịch bản) -> TẠO Chén mới.
 */
export function resolveBundleImportTarget(
  incomingSegments: string[],
  activeCup?: CupRecord
): BundleTargetDecision {
  if (!activeCup) {
    return {
      mode: 'create_new',
      reason: 'no_active_cup',
      sameQuote: false,
      canUndo: false,
    };
  }

  const normIncoming = normalizeQuoteForComparison(incomingSegments);
  const normActive = normalizeQuoteForComparison(activeCup.props.segments);
  const hasScript = cupHasDirectorScript(activeCup);

  if (normIncoming.length > 0 && normIncoming === normActive) {
    return {
      mode: 'overwrite_cup',
      reason: 'same_quote',
      sameQuote: true,
      canUndo: hasScript,
      targetCupId: activeCup.id,
    };
  }

  if (Boolean(activeCup.cauDaChot?.recordId) && !hasScript) {
    const overlap = computeWordOverlapRatio(normActive, normIncoming);
    if (overlap >= FRESH_CUP_WORD_OVERLAP_THRESHOLD) {
      return {
        mode: 'overwrite_cup',
        reason: 'fresh_kho_cau_cup',
        sameQuote: false,
        canUndo: false,
        targetCupId: activeCup.id,
      };
    }
  }

  return {
    mode: 'create_new',
    reason: 'different_quote',
    sameQuote: false,
    canUndo: false,
  };
}
