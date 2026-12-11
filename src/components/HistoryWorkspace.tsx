import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { GalleryVideo, HistoryEntry } from '../types';
import { formatArabicDate, formatBytes } from '../utils/format';

interface HistoryWorkspaceProps {
  history: HistoryEntry[];
  galleryLinks: Set<string>;
  accent: string;
  onAddToGallery: (entry: HistoryEntry) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onPlayExternal: (video: GalleryVideo) => void;
  onNotify: (msg: string) => void;
}

export const HistoryWorkspace: React.FC<HistoryWorkspaceProps> = ({
  history,
  galleryLinks,
  accent,
  onAddToGallery,
  onClearHistory,
  onPlayExternal,
  onNotify,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleCopy = async (id: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      onNotify('تم نسخ الرابط');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h2 className="font-display text-xl font-bold text-zinc-100">سجل الروابط المرفوعة</h2>
          <p className="mt-1 text-sm text-zinc-400">
            كل الملفات التي تم رفعها مؤخرًا عبر الأداة ({history.length})
          </p>
        </div>

        {history.length > 0 && (
          <div>
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  تأكيد مسح السجل
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-900/60 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
                <span>مسح السجل</span>
              </button>
            )}
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-16 text-center text-sm text-zinc-400">
          لا توجد روابط مرفوعة في السجل بعد.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]">
          <div className="divide-y divide-zinc-800/70">
            {history.map((item) => {
              const inGallery = galleryLinks.has(item.link);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <button
                      type="button"
                      onClick={() =>
                        onPlayExternal({
                          id: item.id,
                          name: item.name,
                          link: item.link,
                          size: item.size,
                          category: 'all',
                          date: item.date,
                        })
                      }
                      className="truncate text-right text-sm font-semibold text-zinc-100 hover:underline"
                    >
                      {item.name}
                    </button>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono-num">{formatBytes(item.size)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatArabicDate(item.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="truncate max-w-[260px] font-mono-num text-zinc-500">
                        {item.link}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, item.link)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-700 whitespace-nowrap"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>نسخ الرابط</span>
                    </button>

                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح</span>
                    </a>

                    {inGallery ? (
                      <span className="px-2.5 py-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
                        مضاف للمعرض
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToGallery(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                        style={{ backgroundColor: accent }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>إضافة للمعرض</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
