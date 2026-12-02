import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Film,
  Loader2,
  X,
} from 'lucide-react';
import {
  sanitizeAndNormalizeCupBundle,
  GoiChenValidationError,
} from '../../../src/automation/geminiBundleBridge';
import { isGoiChen } from '../../../src/stage/goiChenParser';
import { CupRecord } from '../types';
import { resolveBundleImportTarget } from '../utils/bundleTargetMatcher';

interface Props {
  isOpen: boolean;
  activeCup?: CupRecord;
  initialRawText?: string;
  initialError?: string | null;
  onClose: () => void;
  onImportBundle: (params: {
    rawText: string;
    mode: 'create_new' | 'overwrite_cup';
    targetCupId?: string;
    autoFixHeadroom: boolean;
  }) => Promise<void>;
}

export const GeminiBundleImportModal: React.FC<Props> = ({
  isOpen,
  activeCup,
  initialRawText = '',
  initialError = null,
  onClose,
  onImportBundle,
}) => {
  const [rawPaste, setRawPaste] = useState('');
  const [autoFixHeadroom, setAutoFixHeadroom] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedGoiChenErrors, setCopiedGoiChenErrors] = useState(false);
  const [serverStamp, setServerStamp] = useState<{
    commit: string;
    startedAtLabel: string;
  } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRawPaste(initialRawText);
    setSubmitError(initialError);
    setShowAdvanced(false);
    const raf = requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, initialRawText, initialError]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (data.commit || data.startedAtLabel) {
          setServerStamp({
            commit: String(data.commit || 'unknown'),
            startedAtLabel: String(data.startedAtLabel || ''),
          });
        }
      })
      .catch(() => {
        // ignore health fetch errors
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const livePreviewCheck = useMemo(() => {
    if (!rawPaste.trim()) return null;
    try {
      const parsed = sanitizeAndNormalizeCupBundle(rawPaste, {
        defaultMode: 'create_new',
        targetCupId: activeCup?.id,
        fallbackCupProps: activeCup
          ? {
              title: activeCup.props.title,
              segments: activeCup.props.segments,
              pivotWord: activeCup.props.pivotWord,
              textFormat: activeCup.props.textFormat,
            }
          : undefined,
      });
      let isLegacy = false;
      try {
        const rawObj = JSON.parse(
          rawPaste
            .trim()
            .replace(/^```json\s*/, '')
            .replace(/```\s*$/, '')
        );
        if (
          rawObj &&
          typeof rawObj === 'object' &&
          !isGoiChen(rawObj) &&
          !parsed.isFreeMode
        ) {
          isLegacy = true;
        }
      } catch {
        // ignore
      }
      const target = resolveBundleImportTarget(parsed.segments, activeCup);
      return { ok: true as const, data: parsed, isLegacy, target };
    } catch (err: unknown) {
      if (err instanceof GoiChenValidationError) {
        return {
          ok: false as const,
          isGoiChenError: true as const,
          isFreeModeError: err.isFreeMode,
          goiChenErrors: err.errors,
          error: err.message,
        };
      }
      return {
        ok: false as const,
        isGoiChenError: false as const,
        isFreeModeError: false,
        goiChenErrors: [] as string[],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [rawPaste, activeCup]);

  if (!isOpen) return null;

  const recommendedMode: 'overwrite_cup' | 'create_new' =
    livePreviewCheck && livePreviewCheck.ok
      ? livePreviewCheck.target.mode
      : activeCup && activeCup.cauDaChot?.recordId
        ? 'overwrite_cup'
        : 'create_new';

  const runImport = async (chosenMode: 'overwrite_cup' | 'create_new') => {
    if (!rawPaste.trim() || submitting) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onImportBundle({
        rawText: rawPaste,
        mode: chosenMode,
        targetCupId: chosenMode === 'overwrite_cup' ? activeCup?.id : undefined,
        autoFixHeadroom,
      });
      setRawPaste('');
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    !submitting &&
    Boolean(rawPaste.trim()) &&
    Boolean(livePreviewCheck && livePreviewCheck.ok);

  const primaryLabel =
    recommendedMode === 'overwrite_cup' && activeCup
      ? `Nạp vào Chén ${activeCup.cupNumber}`
      : 'Tạo Chén mới';

  const secondaryMode: 'overwrite_cup' | 'create_new' | null =
    recommendedMode === 'overwrite_cup'
      ? 'create_new'
      : activeCup
        ? 'overwrite_cup'
        : null;

  const secondaryLabel =
    secondaryMode === 'create_new'
      ? 'Tạo Chén mới thay vì cập nhật'
      : secondaryMode === 'overwrite_cup' && activeCup
        ? `Cập nhật vào Chén ${activeCup.cupNumber} thay vì tạo mới`
        : null;

  return (
    <div
      data-testid="gemini-import-modal"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl max-h-[88vh] rounded-2xl bg-tea-paper border border-tea-border shadow-2xl flex flex-col overflow-hidden">
        {/* Header gọn */}
        <div className="px-5 py-3.5 border-b border-tea-border bg-tea-bg/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="w-4 h-4 text-tea-accent" />
            <h2 className="font-serif text-base font-bold text-tea-ink">
              Dán Gói Chén từ Gemini
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-tea-muted hover:text-tea-ink hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body — 1 việc duy nhất: dán & nạp */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          <textarea
            ref={textareaRef}
            data-testid="gemini-import-textarea"
            aria-label="Nội dung JSON Gói Chén từ Gemini"
            rows={9}
            value={rawPaste}
            onChange={(e) => {
              setRawPaste(e.target.value);
              setSubmitError(null);
            }}
            placeholder="Nhấn Cmd+V để dán khối JSON từ Gemini vào đây..."
            spellCheck={false}
            className="w-full font-mono text-xs leading-relaxed p-3 rounded-xl border border-tea-border bg-white focus:outline-none focus:border-tea-accent focus-visible:ring-2 focus-visible:ring-tea-accent/50"
          />

          {/* 1 dòng trạng thái kiểm hợp lệ */}
          {livePreviewCheck && (
            <div
              data-testid="gemini-import-status"
              className={`p-3 rounded-xl border text-xs space-y-2 ${
                livePreviewCheck.ok
                  ? 'bg-emerald-500/[0.08] border-emerald-600/30 text-tea-ink'
                  : 'bg-red-500/[0.08] border-red-500/30 text-red-900'
              }`}
            >
              {livePreviewCheck.ok ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        Hợp lệ — &ldquo;{livePreviewCheck.data.title}&rdquo; (
                        {livePreviewCheck.data.syllableCount} âm ·{' '}
                        {livePreviewCheck.target.mode === 'overwrite_cup' &&
                        activeCup
                          ? `sẽ cập nhật Chén ${activeCup.cupNumber}`
                          : 'sẽ tạo Chén mới'}
                        )
                      </span>
                    </span>
                  </div>
                  {livePreviewCheck.isLegacy && (
                    <div className="text-[11px] text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Định dạng cũ — vẫn mở được, nên dùng skill mới.</span>
                    </div>
                  )}
                  {livePreviewCheck.data.layoutWarnings.length > 0 && (
                    <div className="text-[11px] text-amber-900 space-y-0.5">
                      {livePreviewCheck.data.layoutWarnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                          <span>{w.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : livePreviewCheck.isGoiChenError ? (
                <>
                  <div className="font-bold text-red-900 flex items-center gap-1.5">
                    <X className="w-4 h-4 text-red-700 shrink-0" />
                    {livePreviewCheck.isFreeModeError
                      ? 'Kịch bản làn tự do'
                      : 'Gói Chén'}{' '}
                    có {livePreviewCheck.goiChenErrors.length} lỗi chặn nhập
                  </div>
                  <ul className="list-none space-y-1 text-[11px] font-mono">
                    {livePreviewCheck.goiChenErrors.map((e, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-red-600 shrink-0">•</span>
                        <span>{e}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={async () => {
                      const intro = livePreviewCheck.isFreeModeError
                        ? 'Kịch bản làn tự do của bạn bị tool báo các lỗi sau, hãy sửa và xuất lại toàn bộ kịch bản:'
                        : 'Gói Chén của bạn bị tool báo các lỗi sau, hãy sửa và xuất lại toàn bộ gói:';
                      const text = `${intro}\n${livePreviewCheck.goiChenErrors.map((e) => `• ${e}`).join('\n')}`;
                      await navigator.clipboard.writeText(text);
                      setCopiedGoiChenErrors(true);
                      setTimeout(() => setCopiedGoiChenErrors(false), 2400);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-700/10 border border-red-500/30 text-red-900 text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-red-700/20 transition"
                  >
                    {copiedGoiChenErrors ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Đã copy lỗi
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy lỗi cho Gemini
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="whitespace-pre-wrap font-mono text-[11px]">
                  {livePreviewCheck.error}
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div
              data-testid="gemini-import-error"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 whitespace-pre-wrap"
            >
              {submitError}
            </div>
          )}

          {/* Mục Nâng cao thu gọn (mặc định bật tự nâng headroom như cũ) */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-[11px] font-medium text-tea-muted hover:text-tea-ink inline-flex items-center gap-1"
            >
              <span>Nâng cao</span>
              {showAdvanced ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
            {showAdvanced && (
              <div className="mt-2 p-2.5 rounded-lg bg-white/70 border border-tea-border/80">
                <label className="flex items-center gap-2 text-[11px] text-tea-ink cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoFixHeadroom}
                    onChange={(e) => setAutoFixHeadroom(e.target.checked)}
                    className="accent-tea-accent rounded"
                  />
                  <span>Tự nâng mái hiên/vòm che nếu chạm đầu nhân vật</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Footer — dấu commit nhỏ bên trái, 1 nút chính + 1 nút phụ nhỏ bên phải */}
        <div className="px-5 py-3 border-t border-tea-border bg-tea-bg/60 flex flex-wrap items-center justify-between gap-2">
          <span
            className="text-[10px] font-mono text-tea-muted"
            title="Phiên bản server đang chạy"
          >
            {serverStamp
              ? `${serverStamp.commit}${serverStamp.startedAtLabel ? ` · ${serverStamp.startedAtLabel}` : ''}`
              : ''}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {secondaryMode && secondaryLabel && canSubmit && (
              <button
                type="button"
                data-testid="gemini-import-secondary-btn"
                disabled={submitting}
                onClick={() => void runImport(secondaryMode)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-tea-muted hover:text-tea-ink hover:bg-black/5 transition disabled:opacity-45"
              >
                {secondaryLabel}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl border border-tea-border bg-white text-xs font-semibold text-tea-muted hover:text-tea-ink"
            >
              Đóng
            </button>
            <button
              type="button"
              data-testid="gemini-import-primary-btn"
              disabled={!canSubmit}
              onClick={() => void runImport(recommendedMode)}
              className="px-4 py-1.5 rounded-xl bg-tea-accent text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-tea-accentHover transition disabled:opacity-45"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Film className="w-3.5 h-3.5" />
              )}
              <span>{primaryLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
