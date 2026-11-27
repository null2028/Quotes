import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles } from 'lucide-react';
import {
  PAPER_LIBRARY_DISPLAY_ORDER,
  PAPER_LIBRARY_META,
  isTsPaperTexture,
  normalizePaperTexture,
  resolvePaperTextureFileTag,
  resolveTsLibrarySheet,
  type PaperTextureValue,
} from '../../../src/theme/paperLibrary';

export type PaperTestTexture = Exclude<PaperTextureValue, 'p1'>;
export type PaperTestLight = 'off' | 'n3' | 'n5';
export type PaperTestTone = 'xam' | 'giua' | 'am';

export interface PaperTestSelection {
  texture: PaperTestTexture;
  light: PaperTestLight;
  tone: PaperTestTone;
}

export interface PaperTestOverridePayload {
  texture: PaperTestTexture;
  light: PaperTestLight;
  tone: PaperTestTone;
}

export const DEFAULT_PAPER_TEST: PaperTestSelection = {
  texture: 'p5',
  light: 'off',
  tone: 'xam',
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

const TEXTURE_OPTIONS: Array<{ value: 'p5' | 'min' | 'ts'; label: string }> = [
  { value: 'p5', label: 'Như hiện tại' },
  { value: 'min', label: 'Mịn' },
  { value: 'ts', label: 'Thư viện (xoay vòng)' },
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

function normalizePanelSelection(sel: PaperTestSelection): PaperTestSelection {
  if (isTsPaperTexture(sel.texture)) {
    return { texture: sel.texture, light: 'off', tone: 'xam' };
  }
  return sel;
}

export function isPaperTestDefault(sel: PaperTestSelection): boolean {
  return (
    sel.texture === DEFAULT_PAPER_TEST.texture &&
    sel.light === DEFAULT_PAPER_TEST.light &&
    sel.tone === DEFAULT_PAPER_TEST.tone
  );
}

export function toPaperOverridePayload(
  sel: PaperTestSelection
): PaperTestOverridePayload | undefined {
  if (isPaperTestDefault(sel)) return undefined;
  const norm = normalizePanelSelection(sel);
  return {
    texture: norm.texture,
    light: norm.light,
    tone: norm.tone,
  };
}

export function formatPaperTestBadge(
  sel: PaperTestSelection,
  cupId = 'quote-001'
): string {
  const tsResolved = resolveTsLibrarySheet(sel.texture, cupId);
  if (tsResolved) {
    const label = PAPER_LIBRARY_META[tsResolved.sheetId].label;
    const flipTag = tsResolved.flipX ? ' · lật' : '';
    if (sel.texture === 'ts') {
      return `Đang thử nền: Thư viện → ${label}${flipTag}`;
    }
    return `Đang thử nền: ${label}${flipTag}`;
  }
  const texLabel = sel.texture === 'min' ? 'mịn' : 'như hiện tại';
  return `Đang thử nền: ${texLabel} · ${LIGHT_LABELS[sel.light]} · ${TONE_LABELS[sel.tone]}`;
}

export function loadPaperTestSelection(): PaperTestSelection {
  try {
    const raw = window.localStorage.getItem(PAPER_TEST_STORAGE_KEY);
    if (!raw) return DEFAULT_PAPER_TEST;
    const parsed = JSON.parse(raw) as Partial<PaperTestSelection>;
    const normTex = normalizePaperTexture(parsed.texture);
    const texture: PaperTestTexture = normTex === 'p1' ? 'p5' : normTex;
    if (isTsPaperTexture(texture)) {
      return { texture, light: 'off', tone: 'xam' };
    }
    const light: PaperTestLight =
      parsed.light === 'n3' || parsed.light === 'n5' ? parsed.light : 'off';
    const tone: PaperTestTone =
      parsed.tone === 'giua' || parsed.tone === 'am' ? parsed.tone : 'xam';
    return { texture, light, tone };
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
  onChange: (next: PaperTestSelection) => void;
  onReset: () => void;
}

export const PaperTestPanel: React.FC<PaperTestPanelProps> = ({
  value,
  cupId = 'quote-001',
  isEligible,
  onChange,
  onReset,
}) => {
  const isDefault = isPaperTestDefault(value);
  const isTsMode = isTsPaperTexture(value.texture);
  const [isOpen, setIsOpen] = useState<boolean>(!isDefault);
  const fileSuffixTag = resolvePaperTextureFileTag(value.texture, cupId);
  const effectiveLight = isTsMode ? 'off' : value.light;
  const effectiveTone = isTsMode ? 'xam' : value.tone;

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
      <span className="w-9 shrink-0 text-[10px] font-semibold text-tea-muted">
        {label}
      </span>
      <div className="flex-1 grid grid-cols-3 gap-1">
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
            <Sparkles className="w-3.5 h-3.5 text-tea-accent shrink-0" />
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

      {!isDefault && (
        <div
          data-testid="paper-test-active-badge"
          className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-600/40 text-[10px] font-bold text-amber-950 flex items-center justify-between gap-1.5"
        >
          <span className="truncate">{formatPaperTestBadge(value, cupId)}</span>
          <span className="font-mono text-[9.5px] shrink-0 text-amber-900">
            -{fileSuffixTag}-{effectiveLight}-{effectiveTone}.mp4
          </span>
        </div>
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
            <span className="w-9 shrink-0 pt-1 text-[10px] font-semibold text-tea-muted">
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
                      onChange({ texture: texVal, light: 'off', tone: 'xam' })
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

          {isTsMode && (
            <div
              data-testid="paper-test-ts-note"
              className="px-2 py-1 rounded-lg bg-tea-bg/60 border border-tea-border/70 text-[9.5px] text-tea-muted"
            >
              Tấm thư viện đã có sẵn ánh sáng &amp; màu giấy (Sáng = Tắt)
            </div>
          )}

          {renderRow(
            'Sáng',
            'paper-test-light',
            effectiveLight,
            LIGHT_OPTIONS,
            (light) => onChange({ ...value, light }),
            isTsMode
          )}
          {renderRow(
            'Màu',
            'paper-test-tone',
            effectiveTone,
            TONE_OPTIONS,
            (tone) => onChange({ ...value, tone }),
            isTsMode
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[9.5px] text-tea-muted truncate">
              {isDefault
                ? 'Đang dùng mặc định kênh'
                : 'Xuất thử có hậu tố, không đè bản chính'}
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
