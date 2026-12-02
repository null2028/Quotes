/**
 * TQ15 (27/11) + TQ21 (30/11) + TQ35 (02/12): Thư viện 5 tấm nền giấy GPT đã lọc (đã loại H5 & G1 ở TQ35).
 * Kích hoạt qua `TN_NEN_TAM=ts` (xoay vòng tất định theo mã Chén) hoặc `TN_NEN_TAM=ts:<id>` (ép 1 tấm),
 * hoặc qua ô "Thử nền giấy" trên Studio UI (`paperOverride.texture`).
 */

export const PAPER_LIBRARY_IDS = [
  'g3',
  'g5',
  'h6',
  'h1',
  'g4',
] as const;

export type PaperLibraryId = (typeof PAPER_LIBRARY_IDS)[number];

export const DEPRECATED_PAPER_LIBRARY_IDS = ['h5', 'g1'] as const;

export const PAPER_LIBRARY_DISPLAY_ORDER: readonly PaperLibraryId[] = [
  'g3',
  'g4',
  'g5',
  'h1',
  'h6',
] as const;

export const PAPER_LIBRARY_META: Record<PaperLibraryId, { label: string }> = {
  g3: { label: 'G3 rèm mỏng' },
  g4: { label: 'G4 một vệt' },
  g5: { label: 'G5 chiều muộn' },
  h1: { label: 'H1 góc chạm' },
  h6: { label: 'H6 kính mờ' },
};

export const PAPER_TEXTURE_VALUES = [
  'p5',
  'p1',
  'min',
  'ts',
  'ts:g3',
  'ts:g5',
  'ts:h6',
  'ts:h1',
  'ts:g4',
] as const;

export type PaperTextureValue = (typeof PAPER_TEXTURE_VALUES)[number];

/**
 * TQ16 + TQ18 (27/11): Mực thấm / mép mực theo thớ giấy (chỉ có tác dụng khi nền là `ts` / `ts:<id>`, mặc định `'off'`).
 */
export const PAPER_INK_VALUES = ['off', 'nhe', 'vua', 'mep'] as const;
export type PaperInkMode = (typeof PAPER_INK_VALUES)[number];

export const PAPER_INK_META: Record<PaperInkMode, { label: string }> = {
  off: { label: 'Tắt' },
  nhe: { label: 'Nhẹ' },
  vua: { label: 'Vừa' },
  mep: { label: 'Mép mực' },
};

/**
 * TQ16 + TQ17 (27/11): Thử kiểu chữ quote (`cu` = Noto Serif hiện tại, mặc định; `bvp` = Be Vietnam Pro sans tròn).
 */
export const QUOTE_FONT_VALUES = ['cu', 'bvp', 'may', 'dan', 'sach', 'bao'] as const;
export type QuoteFontId = (typeof QUOTE_FONT_VALUES)[number];

export const QUOTE_FONT_META: Record<
  QuoteFontId,
  { label: string; family: string; desc: string }
> = {
  cu: { label: 'Như hiện tại', family: 'Noto Serif', desc: 'mặc định' },
  bvp: { label: 'Be Vietnam Pro (sans tròn)', family: 'Be Vietnam Pro', desc: 'sans tròn' },
  may: { label: 'Máy chữ', family: 'IBM Plex Mono', desc: 'máy chữ' },
  dan: { label: 'In tấm', family: 'Roboto Slab', desc: 'chữ in tấm, dày' },
  sach: { label: 'Sách in', family: 'Literata', desc: 'sách in' },
  bao: { label: 'Ấn phẩm báo', family: 'Newsreader', desc: 'ấn phẩm báo' },
};

/**
 * TQ17 (27/11): Công tắc giữ cỡ chữ (`co` = co vừa khung như hiện tại, mặc định; `giu` = giữ đúng 42px × scale, không co).
 */
export const QUOTE_SIZE_MODE_VALUES = ['co', 'giu'] as const;
export type QuoteSizeMode = (typeof QUOTE_SIZE_MODE_VALUES)[number];

export function normalizePaperInk(raw: string | undefined): PaperInkMode {
  const norm = (raw ?? '').trim().toLowerCase();
  if (norm === 'nhe' || norm === 'vua' || norm === 'mep') {
    return norm;
  }
  return 'off';
}

export function normalizeQuoteFont(raw: string | undefined): QuoteFontId {
  const norm = (raw ?? '').trim().toLowerCase();
  if (
    norm === 'bvp' ||
    norm === 'may' ||
    norm === 'dan' ||
    norm === 'sach' ||
    norm === 'bao'
  ) {
    return norm;
  }
  return 'cu';
}

export function normalizeQuoteSizeMode(raw: string | undefined): QuoteSizeMode {
  const norm = (raw ?? '').trim().toLowerCase();
  return norm === 'giu' ? 'giu' : 'co';
}

export function hashPaperSeed(jobId: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < jobId.length; i++) {
    h ^= jobId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function isPaperFlipX(jobId: string): boolean {
  return (hashPaperSeed(jobId) & 1) === 1;
}

export function isPaperLibraryId(value: string): value is PaperLibraryId {
  return (PAPER_LIBRARY_IDS as readonly string[]).includes(value);
}

export function isTsPaperTexture(
  value: string | undefined
): value is Extract<PaperTextureValue, 'ts' | `ts:${PaperLibraryId}`> {
  if (!value) return false;
  if (value === 'ts') return true;
  if (value.startsWith('ts:')) {
    return isPaperLibraryId(value.slice(3));
  }
  return false;
}

export function isDeprecatedTsPaperTexture(
  raw: string | undefined | null
): boolean {
  const norm = (raw ?? '').trim().toLowerCase();
  return (DEPRECATED_PAPER_LIBRARY_IDS as readonly string[]).some(
    (id) => norm === `ts:${id}`
  );
}

export function normalizePaperTexture(
  raw: string | undefined,
  fallback: PaperTextureValue = 'p5'
): PaperTextureValue {
  const norm = (raw ?? '').trim().toLowerCase();
  if (isDeprecatedTsPaperTexture(norm)) {
    console.warn(`[nen-giay] ${norm} đã bị loại (TQ35), dùng xoay vòng`);
    return 'ts';
  }
  if ((PAPER_TEXTURE_VALUES as readonly string[]).includes(norm)) {
    return norm as PaperTextureValue;
  }
  return fallback;
}

export function resolveTsLibrarySheet(
  paperTexture: string | undefined,
  jobId: string
): { sheetId: PaperLibraryId; flipX: boolean } | null {
  const norm = (paperTexture ?? '').trim().toLowerCase();
  if (isDeprecatedTsPaperTexture(norm)) {
    console.warn(`[nen-giay] ${norm} đã bị loại (TQ35), dùng xoay vòng`);
    const seed = hashPaperSeed(jobId);
    const flipX = (seed & 1) === 1;
    const idx = (seed >>> 9) % PAPER_LIBRARY_IDS.length;
    return { sheetId: PAPER_LIBRARY_IDS[idx], flipX };
  }
  if (!isTsPaperTexture(paperTexture)) return null;
  const seed = hashPaperSeed(jobId);
  const flipX = (seed & 1) === 1;
  if (paperTexture === 'ts') {
    const idx = (seed >>> 9) % PAPER_LIBRARY_IDS.length;
    return { sheetId: PAPER_LIBRARY_IDS[idx], flipX };
  }
  const forcedId = paperTexture.slice(3);
  if (isPaperLibraryId(forcedId)) {
    return { sheetId: forcedId, flipX };
  }
  const idx = (seed >>> 9) % PAPER_LIBRARY_IDS.length;
  return { sheetId: PAPER_LIBRARY_IDS[idx], flipX };
}

export function resolvePaperTextureFileTag(
  paperTexture: PaperTextureValue,
  jobId: string
): string {
  const resolved = resolveTsLibrarySheet(paperTexture, jobId);
  if (resolved) {
    return `ts-${resolved.sheetId}`;
  }
  return paperTexture;
}
