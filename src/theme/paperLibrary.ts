/**
 * TQ15 (27/11): Thư viện 7 tấm nền giấy GPT đã lọc (mặc định TẮT).
 * Kích hoạt qua `TN_NEN_TAM=ts` (xoay vòng tất định theo mã Chén) hoặc `TN_NEN_TAM=ts:<id>` (ép 1 tấm),
 * hoặc qua ô "Thử nền giấy" trên Studio UI (`paperOverride.texture`).
 */

export const PAPER_LIBRARY_IDS = [
  'g3',
  'g5',
  'h5',
  'g1',
  'h6',
  'h1',
  'g4',
] as const;

export type PaperLibraryId = (typeof PAPER_LIBRARY_IDS)[number];

export const PAPER_LIBRARY_DISPLAY_ORDER: readonly PaperLibraryId[] = [
  'g3',
  'g4',
  'g5',
  'h5',
  'g1',
  'h1',
  'h6',
] as const;

export const PAPER_LIBRARY_META: Record<PaperLibraryId, { label: string }> = {
  g3: { label: 'G3 rèm mỏng' },
  g4: { label: 'G4 một vệt' },
  g5: { label: 'G5 chiều muộn' },
  h5: { label: 'H5 mành thưa' },
  g1: { label: 'G1 khung cửa' },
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
  'ts:h5',
  'ts:g1',
  'ts:h6',
  'ts:h1',
  'ts:g4',
] as const;

export type PaperTextureValue = (typeof PAPER_TEXTURE_VALUES)[number];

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

export function normalizePaperTexture(
  raw: string | undefined
): PaperTextureValue {
  const norm = (raw ?? '').trim().toLowerCase();
  if ((PAPER_TEXTURE_VALUES as readonly string[]).includes(norm)) {
    return norm as PaperTextureValue;
  }
  return 'p5';
}

export function resolveTsLibrarySheet(
  paperTexture: string | undefined,
  jobId: string
): { sheetId: PaperLibraryId; flipX: boolean } | null {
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
