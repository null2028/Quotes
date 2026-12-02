import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Download,
  FileText,
  Package,
  X,
} from 'lucide-react';
import {
  GEMINI_SKILL_NAME,
  GEMINI_SKILL_DESCRIPTION,
} from '../../../src/automation/geminiBundleBridge';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const GeminiSkillInstallModal: React.FC<Props> = ({
  isOpen,
  onClose,
}) => {
  const [skillMdContent, setSkillMdContent] = useState<string>('Đang tải...');
  const [copiedSkillMd, setCopiedSkillMd] = useState(false);
  const [downloadedType, setDownloadedType] = useState<'zip' | 'md' | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch(`/api/skills/${GEMINI_SKILL_NAME}/SKILL.md`)
      .then((r) =>
        r.ok ? r.text() : Promise.reject('Chạy npm run gen:skill trước')
      )
      .then((txt) => {
        if (!cancelled) setSkillMdContent(txt);
      })
      .catch((e) => {
        if (!cancelled) setSkillMdContent(`Lỗi: ${e}`);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopySkillMd = async () => {
    await navigator.clipboard.writeText(skillMdContent);
    setCopiedSkillMd(true);
    setTimeout(() => setCopiedSkillMd(false), 2400);
  };

  const handleDownloadSkillZip = () => {
    const link = document.createElement('a');
    link.href = `/api/skills/${GEMINI_SKILL_NAME}.zip`;
    link.download = `${GEMINI_SKILL_NAME}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadedType('zip');
    setTimeout(() => setDownloadedType(null), 2800);
  };

  const handleDownloadSkillMd = () => {
    const blob = new Blob([skillMdContent], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SKILL.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setDownloadedType('md');
    setTimeout(() => setDownloadedType(null), 2800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[88vh] rounded-2xl bg-tea-paper border border-tea-border shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-tea-border bg-tea-bg/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-tea-accent" />
            <h2 className="font-serif text-base font-bold text-tea-ink">
              Cài Skill Gemini &ldquo;/{GEMINI_SKILL_NAME}&rdquo;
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

        <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
          <div className="p-3.5 rounded-xl bg-white border border-tea-border space-y-2.5 text-xs text-tea-ink leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-tea-ink">
                Cài đặt 1 lần lên mục &ldquo;Skills&rdquo; của Gemini Web:
              </span>
              <span className="px-2 py-0.5 rounded-md bg-tea-accent/10 text-tea-accent font-mono text-[11px] font-bold">
                /{GEMINI_SKILL_NAME}
              </span>
            </div>

            <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] text-tea-muted">
              <li>
                Bấm{' '}
                <strong className="text-tea-ink">Tải Gói Skill (.zip)</strong>{' '}
                bên dưới (đã đóng gói sẵn <code>SKILL.md</code> +{' '}
                <code>references/</code>).
              </li>
              <li>
                Mở <strong>gemini.google.com</strong> &rarr;{' '}
                <strong>More &rarr; Customize &rarr; Skills</strong> &rarr;{' '}
                <strong>Create &rarr; Upload</strong> tệp{' '}
                <code>{GEMINI_SKILL_NAME}.zip</code>.
              </li>
              <li>
                Khi chat trên Gemini, gọi{' '}
                <code className="text-tea-accent font-bold">
                  /{GEMINI_SKILL_NAME}
                </code>{' '}
                rồi copy khối JSON quay về Studio bấm{' '}
                <strong className="text-tea-ink">Dán Gói Chén</strong>.
              </li>
            </ol>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownloadSkillZip}
              className="py-2 px-3 rounded-xl bg-tea-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-tea-accentHover shadow-xs transition"
            >
              {downloadedType === 'zip' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Đã tải .zip!
                </>
              ) : (
                <>
                  <Package className="w-3.5 h-3.5" />
                  Tải Gói Skill (.zip)
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadSkillMd}
              className="py-2 px-3 rounded-xl border border-tea-border bg-white text-tea-ink text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-tea-accent transition"
            >
              {downloadedType === 'md' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Đã tải SKILL.md!
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-tea-accent" />
                  Tải Lẻ SKILL.md
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopySkillMd}
              className="py-2 px-3 rounded-xl border border-tea-border bg-white text-tea-ink text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-tea-accent transition"
            >
              {copiedSkillMd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Đã Copy!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-tea-accent" />
                  Copy SKILL.md
                </>
              )}
            </button>
          </div>

          <div className="p-3 rounded-xl bg-tea-bg/50 border border-tea-border/80 text-[11px] space-y-1">
            <div>
              <span className="text-tea-muted font-semibold">Tên định danh:</span>{' '}
              <code className="font-mono font-bold text-tea-ink">
                {GEMINI_SKILL_NAME}
              </code>
            </div>
            <div>
              <span className="text-tea-muted font-semibold">Mô tả:</span>{' '}
              <span className="text-tea-ink">{GEMINI_SKILL_DESCRIPTION}</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-tea-ink flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-tea-accent" />
                Nội dung <code>SKILL.md</code>:
              </span>
              <a
                href={`/api/skills/${GEMINI_SKILL_NAME}.zip`}
                download={`${GEMINI_SKILL_NAME}.zip`}
                className="text-[11px] font-semibold text-tea-accent hover:underline"
              >
                Link tải dự phòng (.zip)
              </a>
            </div>

            <textarea
              readOnly
              aria-label="Nội dung SKILL.md"
              rows={9}
              value={skillMdContent}
              className="w-full font-mono text-[11px] leading-relaxed p-3 rounded-xl border border-tea-border bg-white/85 text-tea-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-tea-accent/60"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-tea-border bg-tea-bg/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-tea-border bg-white text-xs font-semibold text-tea-muted hover:text-tea-ink"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
