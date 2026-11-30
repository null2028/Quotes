import React, { useState } from 'react';
import { X, Film, Sparkles, Check, Archive, RotateCcw, Loader2, AlertTriangle } from 'lucide-react';
import { VaultSceneMeta } from '../types';

interface Props {
  isOpen: boolean;
  scenes: VaultSceneMeta[];
  archivedScenes?: VaultSceneMeta[];
  activeSceneId?: string;
  onSelectScene: (sceneId: string) => void;
  onArchiveStageScript?: (sceneId: string) => Promise<void>;
  onRestoreStageScript?: (sceneId: string) => Promise<void>;
  onClose: () => void;
}

export const VaultExplorerModal: React.FC<Props> = ({
  isOpen,
  scenes,
  archivedScenes = [],
  activeSceneId,
  onSelectScene,
  onArchiveStageScript,
  onRestoreStageScript,
  onClose,
}) => {
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isOpen) return null;

  const displayedScenes = tab === 'archived' ? archivedScenes : scenes;

  const handleArchive = async (sceneId: string) => {
    if (!onArchiveStageScript) return;
    setBusySceneId(sceneId);
    setActionError(null);
    try {
      await onArchiveStageScript(sceneId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusySceneId(null);
    }
  };

  const handleRestore = async (sceneId: string) => {
    if (!onRestoreStageScript) return;
    setBusySceneId(sceneId);
    setActionError(null);
    try {
      await onRestoreStageScript(sceneId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusySceneId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-tea-border bg-tea-paper shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tea-border px-6 py-4 bg-tea-bg/60">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-tea-accent" />
            <h2 className="font-serif text-lg font-semibold text-tea-ink">
              Kho Cảnh Trà Nguội ({scenes.length} chính · {archivedScenes.length} lưu trữ)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-tea-border bg-white/80 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTab('active');
                  setActionError(null);
                }}
                className={`px-3 py-1 rounded-lg font-semibold transition ${
                  tab === 'active'
                    ? 'bg-tea-accent text-white'
                    : 'text-tea-muted hover:text-tea-ink'
                }`}
              >
                Kho chính ({scenes.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('archived');
                  setActionError(null);
                }}
                className={`px-3 py-1 rounded-lg font-semibold flex items-center gap-1 transition ${
                  tab === 'archived'
                    ? 'bg-tea-accent text-white'
                    : 'text-tea-muted hover:text-tea-ink'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                Lưu trữ ({archivedScenes.length})
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-tea-muted hover:bg-tea-edge/60 hover:text-tea-ink"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {actionError && (
          <div className="mx-6 mt-4 p-3 rounded-xl border border-red-500/35 bg-red-500/10 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedScenes.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm text-tea-muted">
              {tab === 'archived'
                ? 'Kho lưu trữ đang trống.'
                : 'Không có cảnh nào trong kho chính.'}
            </div>
          ) : (
            displayedScenes.map((scene) => {
              const isSelected = scene.sceneId === activeSceneId;
              const isBusy = busySceneId === scene.sceneId;
              const refs = scene.referencedBy ?? [];
              const canArchive =
                tab === 'active' &&
                scene.origin === 'script' &&
                refs.length === 0 &&
                Boolean(onArchiveStageScript);

              return (
                <div
                  key={scene.sceneId}
                  className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-tea-accent bg-tea-accent/5 shadow-sm'
                      : 'border-tea-border bg-white/75 hover:border-tea-accent/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-tea-edge/70 text-tea-muted">
                          {scene.category === 'TRAVELER'
                            ? 'Kẻ Lữ Hành'
                            : 'Đồ Vật Ẩn Dụ'}
                        </span>
                        {scene.origin === 'script' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-tea-accent/15 text-tea-accent">
                            <Sparkles className="w-3 h-3" /> Stage Script JSON
                          </span>
                        )}
                        {scene.origin === 'custom' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-tea-edge/90 text-tea-ink">
                            Code .tsx
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-tea-muted shrink-0">
                        {refs.length > 0
                          ? `Tham chiếu: ${refs.length}`
                          : tab === 'archived'
                            ? 'Đã lưu trữ'
                            : scene.origin === 'script'
                              ? 'Chưa dùng'
                              : `Đã dùng: ${scene.usageCount}`}
                      </span>
                    </div>

                    <h3 className="font-serif font-semibold text-base text-tea-ink mb-2">
                      {scene.name}
                    </h3>

                    <div className="space-y-1 text-xs text-tea-muted leading-relaxed">
                      <p>
                        <strong className="text-tea-ink">Hồi I:</strong> {scene.act1}
                      </p>
                      <p>
                        <strong className="text-tea-ink">Hồi II (Pivot):</strong>{' '}
                        {scene.act2AtPivot}
                      </p>
                      <p>
                        <strong className="text-tea-ink">Hồi III:</strong>{' '}
                        {scene.act3Afterimage}
                      </p>
                      <p className="text-tea-accent font-medium pt-0.5">
                        • Đạo cụ Đỏ: {scene.redProp}
                      </p>
                      {refs.length > 0 && (
                        <p className="text-[11px] text-emerald-700 pt-0.5">
                          • Đang tham chiếu: {refs.slice(0, 3).join(', ')}
                          {refs.length > 3 ? ` (+${refs.length - 3})` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-tea-border/60">
                    <code className="text-[11px] text-tea-muted truncate">
                      {scene.sceneId}
                    </code>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {tab === 'archived' ? (
                        <button
                          type="button"
                          disabled={isBusy || !onRestoreStageScript}
                          onClick={() => void handleRestore(scene.sceneId)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 bg-amber-600 text-white hover:bg-amber-700 transition disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          Khôi phục
                        </button>
                      ) : (
                        <>
                          {canArchive && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleArchive(scene.sceneId)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100 transition disabled:opacity-50"
                              title="Chuyển cảnh chưa ai dùng này sang data/stage-scripts-archive.json"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Archive className="w-3.5 h-3.5" />
                              )}
                              Lưu trữ
                            </button>
                          )}
                          <button
                            onClick={() => {
                              onSelectScene(scene.sceneId);
                              onClose();
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                              isSelected
                                ? 'bg-tea-accent text-white'
                                : 'bg-tea-edge/80 text-tea-ink hover:bg-tea-accent hover:text-white'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Đang chọn
                              </>
                            ) : (
                              'Chọn kịch bản này'
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
