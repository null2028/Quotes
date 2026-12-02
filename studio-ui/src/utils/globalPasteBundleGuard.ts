/**
 * Bộ lọc cho phép nhấn Cmd+V (Ctrl+V) ở bất kỳ vùng trống nào trong Studio
 * để nạp thẳng Gói Chén / kịch bản JSON từ Gemini mà không cản trở việc dán chữ
 * bình thường trong các ô nhập hay khi đang mở hộp thoại.
 */

export const PASTE_IMPORT_STORAGE_KEY = 'tn.pasteImport';

/** Kiểm tra công tắc tắt nhanh trong localStorage (`tn.pasteImport = "0"` để tắt; mặc định BẬT). */
export function isGlobalPasteImportEnabled(): boolean {
  try {
    return window.localStorage.getItem(PASTE_IMPORT_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Trả về true nếu phần tử đang là ô nhập liệu hoặc nằm trong vùng contenteditable. */
export function isEditableElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  const attr = el.getAttribute('contenteditable');
  if (attr !== null && attr !== 'false') return true;
  return Boolean(
    el.closest(
      '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]'
    )
  );
}

/**
 * Kiểm tra nhanh văn bản vừa dán có hình dạng JSON Gói Chén / StageScript hợp lệ
 * của Studio hay không để tránh chặn nhầm thao tác dán chữ thường.
 */
export function looksLikeCupBundlePaste(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;
  const looksLikeJsonStart =
    trimmed.startsWith('{') || /```(?:json|jsonc)?\s*[\s\S]*?\{/i.test(trimmed);
  if (!looksLikeJsonStart) return false;
  return /"(?:stageScript|phien_ban_goi|segments|cau|cu_lat|pivotWord|che_do|rawText|quote|timeline)"\s*:/.test(
    trimmed
  );
}
