import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, Download, FileJson, RefreshCw, X } from 'lucide-react';
import type { GalleryCodePayload } from '../types';

interface CodeSyncModalProps {
  open: boolean;
  accent: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const CodeSyncModal: React.FC<CodeSyncModalProps> = ({
  open,
  accent,
  onClose,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<GalleryCodePayload | null>(null);
  const [viewMode, setViewMode] = useState<'ts' | 'json'>('ts');
  const [copied, setCopied] = useState(false);

  const fetchCode = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/gallery/code');
      if (res.ok) {
        const data = (await res.json()) as GalleryCodePayload;
        setPayload(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchCode();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeText = payload ? (viewMode === 'ts' ? payload.tsSnippet : payload.json) : '';

  const handleCopyCode = async () => {
    if (!activeText) return;
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      onNotify(viewMode === 'ts' ? 'تم نسخ كود المشروع المحدث' : 'تم نسخ ملف gallery.json');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('تعذر النسخ التلقائي');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تحديث الأكواد ونسخة المعرض"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#121218] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-950"
              style={{ backgroundColor: accent }}
            >
              <Code2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-zinc-50 truncate">
                تحديث الأكواد ومزامنة المعرض
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {payload
                  ? `${payload.lastChangeNote} · ${payload.count} فيديو`
                  : 'جاري قراءة آخر نسخة من بيانات المشروع...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sync Summary Banner */}
        {payload && (
          <div className="border-b border-zinc-800/80 bg-[#0d0d13] px-5 py-3.5 text-xs text-zinc-300">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-semibold text-zinc-100">
                  {payload.autoSyncedToCode
                    ? 'تم تحديث ملفات المشروع والأكواد تلقائيًا مع آخر فيديو مضاف.'
                    : 'البيانات محدثة في الجلسة الحالية؛ انسخ الكود أدناه أو صدّر الملفات لحفظها في المستودع.'}
                </p>
                <p className="text-zinc-400">
                  آخر تحديث:{' '}
                  <span className="font-mono-num text-zinc-300">
                    {new Date(payload.updatedAt).toLocaleString('ar-EG')}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="/api/gallery/export-json"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap"
                >
                  <FileJson className="h-3.5 w-3.5" style={{ color: accent }} />
                  <span>تنزيل gallery.json</span>
                </a>
                <a
                  href="/api/gallery/export"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تنزيل gallery.html</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Code Switcher & Copy Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('ts')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'ts'
                  ? 'font-bold text-zinc-950'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white'
              }`}
              style={viewMode === 'ts' ? { backgroundColor: accent } : undefined}
            >
              كود القائمة المدمجة (TypeScript)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'json'
                  ? 'font-bold text-zinc-950'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white'
              }`}
              style={viewMode === 'json' ? { backgroundColor: accent } : undefined}
            >
              بيانات JSON كاملة
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchCode}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!activeText}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
              style={{ backgroundColor: accent }}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الكود بالكامل'}</span>
            </button>
          </div>
        </div>

        {/* Code Viewer */}
        <div className="min-h-0 flex-1 overflow-auto bg-[#09090d] p-5">
          {loading && !payload ? (
            <div className="py-12 text-center text-xs text-zinc-400">جاري تجهيز الكود المحدث...</div>
          ) : (
            <pre
              dir="ltr"
              className="font-mono-num text-xs leading-relaxed text-zinc-200 whitespace-pre overflow-x-auto select-all"
            >
              {activeText}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
