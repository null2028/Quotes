import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { isLegacyPublishedCupId } from '../../../src/engine/visualDnaResolver';
import {
  PAPER_INK_VALUES,
  PAPER_INK_META,
  PAPER_LIBRARY_DISPLAY_ORDER,
  PAPER_LIBRARY_META,
  QUOTE_FONT_VALUES,
  QUOTE_FONT_META,
  QUOTE_SIZE_MODE_VALUES,
  isTsPaperTexture,
  normalizePaperInk,
  normalizePaperTexture,
  normalizeQuoteFont,
  normalizeQuoteSizeMode,
  resolvePaperTextureFileTag,
  resolveTsLibrarySheet,
  type PaperInkMode,
  type PaperTextureValue,
  type QuoteFontId,
  type QuoteSizeMode,
} from '../../../src/theme/paperLibrary';

export type PaperTestTexture = Exclude<PaperTextureValue, 'p1'>;
export type PaperTestLight = 'off' | 'n3' | 'n5';
export type PaperTestTone = 'xam' | 'giua' | 'am';

export interface PaperTestSelection {
  texture: PaperTestTexture;
  light: PaperTestLight;
  tone: PaperTestTone;
  muc: PaperInkMode;
  font: QuoteFontId;
  co: QuoteSizeMode;
}

export interface PaperTestOverridePayload {
  texture: PaperTestTexture;
  light: PaperTestLight;
  tone: PaperTestTone;
  muc?: PaperInkMode;
  font?: QuoteFontId;
  co?: QuoteSizeMode;
}

export const DEFAULT_PAPER_TEST: PaperTestSelection = {
  texture: 'ts',
  light: 'off',
  tone: 'xam',
  muc: 'off',
  font: 'cu',
  co: 'co',
};

export const PAPER_TEST_STORAGE_KEY = 'tra-nguoi-paper-test-v1';

const LIGHT_LABELS: Record<PaperTestLight, string> = {
  off: 'tắt',
  n3: '3 dải',
  n5: '1 ô nắng',
};

const TONE_LABELS: Record<PaperTestTone, string> = {
  xam: 'xám kem',
  giua: 'giữa',
  am: 'ấm',
};

const TEXTURE_OPTIONS: Array<{ value: 'ts' | 'p5' | 'min'; label: string }> = [
  { value: 'ts', label: 'Như hiện tại' },
  { value: 'p5', label: 'Nền cũ (p5)' },
  { value: 'min', label: 'Mịn' },
];

const LIGHT_OPTIONS: Array<{ value: PaperTestLight; label: string }> = [
  { value: 'off', label: 'Tắt' },
  { value: 'n3', label: '3 dải' },
  { value: 'n5', label: '1 ô nắng' },
];

const TONE_OPTIONS: Array<{ value: PaperTestTone; label: string }> = [
  { value: 'xam', label: 'Xám kem' },
  { value: 'giua', label: 'Giữa' },
  { value: 'am', label: 'Ấm' },
];

const INK_OPTIONS: Array<{ value: PaperInkMode; label: string }> =
  PAPER_INK_VALUES.map((v) => ({
    value: v,
    label: PAPER_INK_META[v].label,
  }));

const FONT_OPTIONS: Array<{ value: QuoteFontId; label: string }> =
  QUOTE_FONT_VALUES.map((v) => ({
    value: v,
    label: QUOTE_FONT_META[v].label,
  }));

function normalizePanelSelection(sel: PaperTestSelection): PaperTestSelection {
  if (isTsPaperTexture(sel.texture)) {
    return {
      texture: sel.texture,
      light: 'off',
      tone: 'xam',
      muc: normalizePaperInk(sel.muc),
      font: normalizeQuoteFont(sel.font),
      co: normalizeQuoteSizeMode(sel.co),
    };
  }
  return {
    texture: sel.texture,
    light: sel.light,
    tone: sel.tone,
    muc: normalizePaperInk(sel.muc),
    font: normalizeQuoteFont(sel.font),
    co: normalizeQuoteSizeMode(sel.co),
  };
}

export function isPaperTestDefault(sel: PaperTestSelection): boolean {
  return (
    sel.texture === DEFAULT_PAPER_TEST.texture &&
    sel.light === DEFAULT_PAPER_TEST.light &&
    sel.tone === DEFAULT_PAPER_TEST.tone &&
    sel.muc === DEFAULT_PAPER_TEST.muc &&
    sel.font === DEFAULT_PAPER_TEST.font &&
    normalizeQuoteSizeMode(sel.co) === DEFAULT_PAPER_TEST.co
  );
}

export function toPaperOverridePayload(
  sel: PaperTestSelection
): PaperTestOverridePayload | undefined {
  if (isPaperTestDefault(sel)) return undefined;
  const norm = normalizePanelSelection(sel);
  const isTs = isTsPaperTexture(norm.texture);
  const effectiveMuc: PaperInkMode = isTs ? norm.muc : 'off';
  return {
    texture: norm.texture,
    light: norm.light,
    tone: norm.tone,
    ...(effectiveMuc !== 'off' ? { muc: effectiveMuc } : {}),
    ...(norm.font !== 'cu' ? { font: norm.font } : {}),
    ...(norm.co !== 'co' ? { co: norm.co } : {}),
  };
}

export function formatPaperTestBadge(
  sel: PaperTestSelection,
  cupId = 'quote-001'
): string {
  const tsResolved = resolveTsLibrarySheet(sel.texture, cupId);
  const parts: string[] = [];
  if (tsResolved) {
    const label = PAPER_LIBRARY_META[tsResolved.sheetId].label;
    const flipTag = tsResolved.flipX ? ' · lật' : '';
    parts.push(sel.texture === 'ts' ? `Thư viện → ${label}${flipTag}` : `${label}${flipTag}`);
    if (sel.muc !== 'off') parts.push(`mực ${PAPER_INK_META[sel.muc].label.toLowerCase()}`);
  } else {
    const texLabel = sel.texture === 'min' ? 'mịn' : 'nền cũ (p5)';
    parts.push(`${texLabel} · ${LIGHT_LABELS[sel.light]} · ${TONE_LABELS[sel.tone]}`);
  }
  if (sel.font !== 'cu') {
    parts.push(`chữ ${QUOTE_FONT_META[sel.font].label.toLowerCase()}`);
  }
  if (normalizeQuoteSizeMode(sel.co) === 'giu') {
    parts.push('giữ cỡ chữ');
  }
  return `Đang thử nền: ${parts.join(' · ')}`;
}

export function loadPaperTestSelection(): PaperTestSelection {
  try {
    const raw = window.localStorage.getItem(PAPER_TEST_STORAGE_KEY);
    if (!raw) return DEFAULT_PAPER_TEST;
    const parsed = JSON.parse(raw) as Partial<PaperTestSelection>;
    const normTex = normalizePaperTexture(parsed.texture);
    const texture: PaperTestTexture = normTex === 'p1' ? 'p5' : normTex;
    const muc = normalizePaperInk(parsed.muc);
    const font = normalizeQuoteFont(parsed.font);
    const co = normalizeQuoteSizeMode(parsed.co);
    if (isTsPaperTexture(texture)) {
      return { texture, light: 'off', tone: 'xam', muc, font, co };
    }
    const light: PaperTestLight =
      parsed.light === 'n3' || parsed.light === 'n5' ? parsed.light : 'off';
    const tone: PaperTestTone =
      parsed.tone === 'giua' || parsed.tone === 'am' ? parsed.tone : 'xam';
    return { texture, light, tone, muc, font, co };
  } catch {
    return DEFAULT_PAPER_TEST;
  }
}

export function savePaperTestSelection(sel: PaperTestSelection): void {
  try {
    if (isPaperTestDefault(sel)) {
      window.localStorage.removeItem(PAPER_TEST_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PAPER_TEST_STORAGE_KEY, JSON.stringify(sel));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearPaperTestSelection(): void {
  try {
    window.localStorage.removeItem(PAPER_TEST_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Khớp điều kiện bật nền giấy của `resolvePaperBgConfig` trên server.
 */
export function isPaperEligibleForCup(
  themeId: string | undefined,
  cupPaperMode: string | undefined,
  paperEnvNen?: string
): boolean {
  const nenNorm = (paperEnvNen ?? '').trim().toLowerCase();
  if (nenNorm === 'cu') return false;
  if (nenNorm === 'giay' || cupPaperMode === 'giay') return true;
  return !themeId || themeId === 'MINIMAL_LIGHT';
}

interface PaperTestPanelProps {
  value: PaperTestSelection;
  cupId?: string;
  isEligible: boolean;
  keepSizeOverflowPx?: number;
  onChange: (next: PaperTestSelection) => void;
  onReset: () => void;
}

export const PaperTestPanel: React.FC<PaperTestPanelProps> = ({
  value,
  cupId = 'quote-001',
  isEligible,
  keepSizeOverflowPx = 0,
  onChange,
  onReset,
}) => {
  const isDefault = isPaperTestDefault(value);
  const isTsMode = isTsPaperTexture(value.texture);
  const isLegacyCup = isLegacyPublishedCupId(cupId);
  const resolvedTs = resolveTsLibrarySheet(value.texture, cupId);
  const [isOpen, setIsOpen] = useState<boolean>(!isDefault);
  const fileSuffixTag = resolvePaperTextureFileTag(value.texture, cupId);
  const effectiveLight = isTsMode ? 'off' : value.light;
  const effectiveTone = isTsMode ? 'xam' : value.tone;
  const effectiveMuc: PaperInkMode = isTsMode ? value.muc : 'off';
  const isKeepSize = normalizeQuoteSizeMode(value.co) === 'giu';
  const suffixMuc = effectiveMuc !== 'off' ? `-m${effectiveMuc}` : '';
  const suffixFont = value.font !== 'cu' ? `-f${value.font}` : '';
  const suffixCo = isKeepSize ? '-cgiu' : '';
  const showMucTsHint = value.muc !== 'off' && !isTsMode;
  const showKeepSizeOverflow = isKeepSize && keepSizeOverflowPx > 0;

  const renderRow = <T extends string>(
    label: string,
    groupTestId: string,
    current: T,
    options: Array<{ value: T; label: string }>,
    onPick: (next: T) => void,
    disabled = false
  ) => (
    <div
      className={`flex items-center gap-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}
      data-testid={groupTestId}
    >
      <span className="w-14 shrink-0 text-[10px] font-semibold text-tea-muted whitespace-nowrap">
        {label}
      </span>
      <div className={`flex-1 grid ${options.length === 4 ? 'grid-cols-4' : 'grid-cols-3'} gap-1`}>
        {options.map((opt) => {
          const active = current === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              data-testid={`${groupTestId}-${opt.value}`}
              aria-pressed={active}
              onClick={() => onPick(opt.value)}
              className={`px-1.5 py-1 rounded-md border text-[10px] font-semibold transition truncate ${
                active
                  ? 'border-tea-accent bg-tea-accent text-white shadow-2xs'
                  : 'border-tea-border bg-tea-bg/45 text-tea-ink hover:border-tea-accent/60'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="paper-test-panel"
      className={`rounded-xl border shadow-2xs p-2.5 space-y-2 ${
        isDefault
          ? 'border-tea-border bg-white/90'
          : 'border-amber-500/70 bg-amber-50/75'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          data-testid="paper-test-toggle"
          onClick={() => setIsOpen((v) => !v)}
          className="flex-1 min-w-0 flex items-center justify-between gap-1.5 text-left"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-bold text-tea-ink truncate">
              Thử nền giấy
            </span>
          </span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-tea-muted shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-tea-muted shrink-0" />
          )}
        </button>
      </div>

      {!isDefault ? (
        <div
          data-testid="paper-test-active-badge"
          className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-600/40 text-[10px] font-bold text-amber-950 flex items-center justify-between gap-1.5"
        >
          <span className="truncate">{formatPaperTestBadge(value, cupId)}</span>
          <span
            className="font-mono text-[9.5px] shrink-0 text-amber-900"
            title="Thông số nền giấy được lưu vào metadata.json (tên file vẫn là Chén XX - Title.mp4)"
          >
            {fileSuffixTag}-{effectiveLight}-{effectiveTone}{suffixMuc}{suffixFont}{suffixCo}
          </span>
        </div>
      ) : (
        isEligible && (
          <div
            data-testid="paper-test-default-ts-badge"
            className="px-2 py-1 rounded-lg bg-tea-bg/65 border border-tea-border/75 text-[10px] text-tea-muted flex items-center justify-between gap-1.5"
          >
            {isLegacyCup ? (
              <span>Mặc định Chén cũ (001–007): nền cũ (p5)</span>
            ) : resolvedTs ? (
              <>
                <span className="truncate">
                  Mặc định thư viện:{' '}
                  <strong className="text-tea-ink">
                    {PAPER_LIBRARY_META[resolvedTs.sheetId].label}
                    {resolvedTs.flipX ? ' · lật' : ''}
                  </strong>
                </span>
                <span className="font-mono text-[9.5px] shrink-0 text-tea-ink">
                  ts:{resolvedTs.sheetId}
                </span>
              </>
            ) : null}
          </div>
        )
      )}

      {isOpen && (
        <div className="pt-1.5 border-t border-tea-border/60 space-y-1.5">
          {!isEligible && (
            <div
              data-testid="paper-test-ineligible-note"
              className="px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[10px] text-amber-950"
            >
              Chén này đang dùng nền cũ, tuỳ chọn không áp dụng
            </div>
          )}

          {renderRow(
            'Giấy',
            'paper-test-texture',
            value.texture,
            TEXTURE_OPTIONS,
            (texture) =>
              onChange(
                normalizePanelSelection({
                  ...value,
                  texture,
                })
              )
          )}

          <div
            className="flex items-start gap-1.5"
            data-testid="paper-test-library-forced"
          >
            <span className="w-14 shrink-0 pt-1 text-[10px] font-semibold text-tea-muted whitespace-nowrap">
              Ép tấm
            </span>
            <div className="flex-1 flex flex-wrap gap-1">
              {PAPER_LIBRARY_DISPLAY_ORDER.map((id) => {
                const texVal = `ts:${id}` as PaperTestTexture;
                const active = value.texture === texVal;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`paper-test-texture-${texVal}`}
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        ...value,
                        texture: texVal,
                        light: 'off',
                        tone: 'xam',
                      })
                    }
                    className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-semibold transition ${
                      active
                        ? 'border-tea-accent bg-tea-accent text-white shadow-2xs'
                        : 'border-tea-border bg-tea-bg/45 text-tea-ink hover:border-tea-accent/60'
                    }`}
                  >
                    {PAPER_LIBRARY_META[id].label}
                  </button>
                );
              })}
            </div>
          </div>

          {isTsMode ? (
            <div
              data-testid="paper-test-ts-note"
              className="px-2 py-1 rounded-lg bg-tea-bg/60 border border-tea-border/70 text-[9.5px] text-tea-muted"
            >
              Sáng &amp; Màu: đã khoá theo nền ts (Tắt · Xám kem)
            </div>
          ) : (
            <>
              {renderRow(
                'Sáng',
                'paper-test-light',
                effectiveLight,
                LIGHT_OPTIONS,
                (light) => onChange({ ...value, light })
              )}
              {renderRow(
                'Màu',
                'paper-test-tone',
                effectiveTone,
                TONE_OPTIONS,
                (tone) => onChange({ ...value, tone })
              )}
            </>
          )}

          {renderRow(
            'Mực',
            'paper-test-ink',
            value.muc,
            INK_OPTIONS,
            (muc) => onChange({ ...value, muc })
          )}
          {showMucTsHint && (
            <div
              data-testid="paper-test-muc-note"
              className="px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[9.5px] text-amber-950"
            >
              Mực chỉ áp cho nền thư viện
            </div>
          )}

          <div
            className="flex items-start gap-1.5"
            data-testid="paper-test-font"
          >
            <span className="w-14 shrink-0 pt-1 text-[10px] font-semibold text-tea-muted whitespace-nowrap">
              Kiểu chữ
            </span>
            <div className="flex-1 flex flex-wrap gap-1">
              {FONT_OPTIONS.map((opt) => {
                const active = value.font === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-testid={`paper-test-font-${opt.value}`}
                    aria-pressed={active}
                    onClick={() => onChange({ ...value, font: opt.value })}
                    className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-semibold transition ${
                      active
                        ? 'border-tea-accent bg-tea-accent text-white shadow-2xs'
                        : 'border-tea-border bg-tea-bg/45 text-tea-ink hover:border-tea-accent/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex items-center gap-1.5"
            data-testid="paper-test-size-mode"
          >
            <span className="w-14 shrink-0 text-[10px] font-semibold text-tea-muted whitespace-nowrap">
              Cỡ chữ
            </span>
            <div className="flex-1 flex flex-wrap items-center gap-1">
              <button
                type="button"
                data-testid="paper-test-size-giu"
                aria-pressed={isKeepSize}
                onClick={() =>
                  onChange({
                    ...value,
                    co: isKeepSize ? 'co' : 'giu',
                  })
                }
                className={`px-2 py-0.5 rounded-md border text-[9.5px] font-semibold transition ${
                  isKeepSize
                    ? 'border-tea-accent bg-tea-accent text-white shadow-2xs'
                    : 'border-tea-border bg-tea-bg/45 text-tea-ink hover:border-tea-accent/60'
                }`}
              >
                Giữ cỡ chữ (không co)
              </button>
            </div>
          </div>
          {showKeepSizeOverflow && (
            <div
              data-testid="paper-test-size-overflow-warning"
              className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/45 text-[9.5px] font-semibold text-amber-950"
            >
              Chén này vượt vùng an toàn {Math.round(keepSizeOverflowPx)} px, cỡ chữ đang giữ
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[9.5px] text-tea-muted truncate">
              {isDefault
                ? 'Đang dùng mặc định kênh'
                : 'Ghi thông số nền vào metadata.json'}
            </span>
            <button
              type="button"
              data-testid="paper-test-reset"
              disabled={isDefault}
              onClick={onReset}
              className="px-2 py-1 rounded-lg border border-tea-border bg-white text-[10px] font-semibold text-tea-ink hover:border-tea-accent transition flex items-center gap-1 shrink-0 disabled:opacity-45"
            >
              <RotateCcw className="w-3 h-3" />
              Về như hiện tại
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
