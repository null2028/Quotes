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

/**
 * TQ49 (04/12): Các tấm thư viện chỉ dùng để "Ép tấm" (`ts:<id>`), KHÔNG đưa vào vòng xoay `PAPER_LIBRARY_IDS`.
 */
export const PAPER_LIBRARY_FORCE_ONLY_IDS = ['b1'] as const;

export type PaperLibraryId =
  | (typeof PAPER_LIBRARY_IDS)[number]
  | (typeof PAPER_LIBRARY_FORCE_ONLY_IDS)[number];

/** Các tấm thư viện cố định hướng (lá/hoa ở một góc) — không bao giờ lật ngang (`flipX = false`). */
export const PAPER_LIBRARY_NO_FLIP_IDS: readonly PaperLibraryId[] = ['b1'] as const;

/** TQ54 (04/12): Các tấm thư viện có ảnh nền bìa riêng (`public/nen-giay/thu-vien/bia/<id>.png`) chỉ dùng cho `coverStyle='sach'`. */
export const PAPER_LIBRARY_COVER_ASSET_IDS: readonly PaperLibraryId[] = ['b1'] as const;

export const DEPRECATED_PAPER_LIBRARY_IDS = ['h5', 'g1'] as const;

export const PAPER_LIBRARY_DISPLAY_ORDER: readonly PaperLibraryId[] = [
  'g3',
  'g4',
  'g5',
  'h1',
  'h6',
  'b1',
] as const;

export const PAPER_LIBRARY_META: Record<PaperLibraryId, { label: string }> = {
  g3: { label: 'G3 rèm mỏng' },
  g4: { label: 'G4 một vệt' },
  g5: { label: 'G5 chiều muộn' },
  h1: { label: 'H1 góc chạm' },
  h6: { label: 'H6 kính mờ' },
  b1: { label: 'B1 giấy trên bàn gỗ' },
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
  'ts:b1',
] as const;

export const CUSTOM_PAPER_TEXTURE_PREFIX = 'ts:rieng:' as const;
export const CUSTOM_PAPER_ID_MAX_LEN = 40;
export type CustomPaperTextureValue = `ts:rieng:${string}`;
export type PaperTextureValue =
  | (typeof PAPER_TEXTURE_VALUES)[number]
  | CustomPaperTextureValue;

const CUSTOM_PAPER_ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/**
 * TQ16 + TQ18 (27/11) + TQ48 (04/12): Mực thấm / mép mực / in sách theo thớ giấy (chỉ có tác dụng khi nền là `ts` / `ts:<id>` / `ts:rieng:<id>`, mặc định `'off'`).
 */
export const PAPER_INK_VALUES = ['off', 'nhe', 'vua', 'mep', 'in'] as const;
export type PaperInkMode = (typeof PAPER_INK_VALUES)[number];

export const PAPER_INK_META: Record<PaperInkMode, { label: string }> = {
  off: { label: 'Tắt' },
  nhe: { label: 'Nhẹ' },
  vua: { label: 'Vừa' },
  mep: { label: 'Mép mực' },
  in: { label: 'In sách' },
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
  if (norm === 'nhe' || norm === 'vua' || norm === 'mep' || norm === 'in') {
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
  return (
    (PAPER_LIBRARY_IDS as readonly string[]).includes(value) ||
    (PAPER_LIBRARY_FORCE_ONLY_IDS as readonly string[]).includes(value)
  );
}

export function isValidCustomPaperId(id: string): boolean {
  return typeof id === 'string' && CUSTOM_PAPER_ID_RE.test(id);
}

export function isCustomTsPaperTexture(
  value: string | undefined | null
): value is CustomPaperTextureValue {
  if (typeof value !== 'string') return false;
  if (!value.startsWith(CUSTOM_PAPER_TEXTURE_PREFIX)) return false;
  return isValidCustomPaperId(value.slice(CUSTOM_PAPER_TEXTURE_PREFIX.length));
}

export function extractCustomPaperId(
  value: string | undefined | null
): string | null {
  const norm = (value ?? '').trim().toLowerCase();
  if (!isCustomTsPaperTexture(norm)) return null;
  return norm.slice(CUSTOM_PAPER_TEXTURE_PREFIX.length);
}

export function isValidPaperTextureValue(
  value: unknown
): value is PaperTextureValue {
  if (typeof value !== 'string') return false;
  return (
    (PAPER_TEXTURE_VALUES as readonly string[]).includes(value) ||
    isCustomTsPaperTexture(value)
  );
}

export function slugifyCustomPaperName(rawFileName: string): string {
  const trimmed = String(rawFileName ?? '').trim();
  if (!trimmed) {
    throw new Error('Tên file nền riêng trống.');
  }
  if (
    trimmed.includes('\0') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..')
  ) {
    throw new Error('Tên file không hợp lệ (chứa ký tự đường dẫn).');
  }
  const withoutExt = trimmed.replace(/\.(png|jpe?g|webp)$/i, '').replace(/\.[^.]+$/, '');
  const ascii = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
  const slug = ascii
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CUSTOM_PAPER_ID_MAX_LEN)
    .replace(/-+$/g, '');
  if (!slug || !isValidCustomPaperId(slug)) {
    throw new Error('Tên file sau chuẩn hoá không tạo được mã nền hợp lệ (a-z, 0-9, -).');
  }
  return slug;
}

export function isTsPaperTexture(
  value: string | undefined
): value is Extract<PaperTextureValue, 'ts' | `ts:${PaperLibraryId}` | CustomPaperTextureValue> {
  if (!value) return false;
  if (value === 'ts') return true;
  if (isCustomTsPaperTexture(value)) return true;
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
  if (isCustomTsPaperTexture(norm)) {
    return norm as CustomPaperTextureValue;
  }
  return fallback;
}

export interface ResolvedTsPaperSheet {
  sheetId: string;
  isCustom: boolean;
  flipX: boolean;
  assetRelPath: string;
  inkMaskRelPath: string;
  inkPrintMaskRelPath: string;
}

function resolveRotatedLibrarySheet(seed: number): ResolvedTsPaperSheet {
  const flipX = (seed & 1) === 1;
  const idx = (seed >>> 9) % PAPER_LIBRARY_IDS.length;
  const sheetId = PAPER_LIBRARY_IDS[idx];
  return {
    sheetId,
    isCustom: false,
    flipX,
    assetRelPath: `nen-giay/thu-vien/${sheetId}.png`,
    inkMaskRelPath: `nen-giay/thu-vien/muc/${sheetId}.png`,
    inkPrintMaskRelPath: `nen-giay/thu-vien/muc/${sheetId}-in.png`,
  };
}

export function resolveTsLibrarySheet(
  paperTexture: string | undefined,
  jobId: string,
  options?: { availableCustomIds?: ReadonlySet<string> | readonly string[] }
): ResolvedTsPaperSheet | null {
  const norm = (paperTexture ?? '').trim().toLowerCase();
  const seed = hashPaperSeed(jobId);
  if (isDeprecatedTsPaperTexture(norm)) {
    console.warn(`[nen-giay] ${norm} đã bị loại (TQ35), dùng xoay vòng`);
    return resolveRotatedLibrarySheet(seed);
  }
  const customId = extractCustomPaperId(norm);
  if (customId !== null) {
    const avail = options?.availableCustomIds;
    const hasCustom =
      avail === undefined
        ? true
        : Array.isArray(avail)
          ? avail.includes(customId)
          : (avail as ReadonlySet<string>).has(customId);
    if (!hasCustom) {
      console.warn(`[nen-giay] ts:rieng:${customId} không tìm thấy, dùng xoay vòng`);
      return resolveRotatedLibrarySheet(seed);
    }
    return {
      sheetId: customId,
      isCustom: true,
      flipX: false,
      assetRelPath: `nen-giay/nen-rieng/${customId}.png`,
      inkMaskRelPath: `nen-giay/nen-rieng/muc/${customId}.png`,
      inkPrintMaskRelPath: `nen-giay/nen-rieng/muc/${customId}-in.png`,
    };
  }
  if (!isTsPaperTexture(norm)) return null;
  if (norm === 'ts') {
    return resolveRotatedLibrarySheet(seed);
  }
  const forcedId = norm.slice(3);
  if (isPaperLibraryId(forcedId)) {
    const noFlip = (PAPER_LIBRARY_NO_FLIP_IDS as readonly string[]).includes(forcedId);
    return {
      sheetId: forcedId,
      isCustom: false,
      flipX: noFlip ? false : (seed & 1) === 1,
      assetRelPath: `nen-giay/thu-vien/${forcedId}.png`,
      inkMaskRelPath: `nen-giay/thu-vien/muc/${forcedId}.png`,
      inkPrintMaskRelPath: `nen-giay/thu-vien/muc/${forcedId}-in.png`,
    };
  }
  return resolveRotatedLibrarySheet(seed);
}

export function resolveTsCoverPaperSheet(
  tsResolved: ResolvedTsPaperSheet | null,
  coverStyle: string | undefined
): ResolvedTsPaperSheet | null {
  if (
    tsResolved &&
    !tsResolved.isCustom &&
    coverStyle === 'sach' &&
    (PAPER_LIBRARY_COVER_ASSET_IDS as readonly string[]).includes(
      tsResolved.sheetId
    )
  ) {
    return {
      ...tsResolved,
      flipX: false,
      assetRelPath: `nen-giay/thu-vien/bia/${tsResolved.sheetId}.png`,
      inkMaskRelPath: `nen-giay/thu-vien/bia/muc/${tsResolved.sheetId}.png`,
      inkPrintMaskRelPath: `nen-giay/thu-vien/bia/muc/${tsResolved.sheetId}-in.png`,
    };
  }
  return tsResolved;
}

export function resolvePaperTextureFileTag(
  paperTexture: PaperTextureValue,
  jobId: string
): string {
  const resolved = resolveTsLibrarySheet(paperTexture, jobId);
  if (resolved) {
    return resolved.isCustom
      ? `ts-rieng-${resolved.sheetId}`
      : `ts-${resolved.sheetId}`;
  }
  return paperTexture;
}
