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

/**
 * TK3 (21/11): Quy tắc chọn đích tường minh (không đoán ngầm):
 * 1. Cùng câu với Chén đang mở -> CẬP NHẬT vào Chén đang mở (giữ cauDaChot, số Chén, liên kết Airtable).
 * 2. Chén đang mở có cauDaChot mà chưa từng có kịch bản đạo diễn (mới dựng) -> CẬP NHẬT.
 * 3. Khác câu -> TẠO Chén mới (không bao giờ ghi đè Chén đã có kịch bản khác câu).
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
    return {
      mode: 'overwrite_cup',
      reason: 'fresh_kho_cau_cup',
      sameQuote: false,
      canUndo: false,
      targetCupId: activeCup.id,
    };
  }

  return {
    mode: 'create_new',
    reason: 'different_quote',
    sameQuote: false,
    canUndo: false,
  };
}
