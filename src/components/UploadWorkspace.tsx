import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Eye,
  GitBranch,
  Link2,
  Loader2,
  Plus,
  UploadCloud,
  X,
} from 'lucide-react';
import type { GalleryCategory, GalleryVideo, GitHubSyncStatus, HistoryEntry } from '../types';
import { formatBytes } from '../utils/format';

interface QueueItem {
  localId: string;
  file: File;
  status: 'pending' | 'uploading' | 'processing' | 'done' | 'error';
  progress: number;
  message?: string;
  originalSize: number;
  finalSize?: number;
  link?: string;
  addedToGallery?: boolean;
}

interface UploadWorkspaceProps {
  categories: GalleryCategory[];
  accent: string;
  ffmpegAvailable: boolean;
  isVercel?: boolean;
  githubStatus: GitHubSyncStatus | null;
  pushingGitHub: boolean;
  autoPushGitHub: boolean;
  onToggleAutoPush: (enabled: boolean) => void;
  onPushGitHub: () => Promise<void>;
  onUploaded: (entry: HistoryEntry) => void;
  onVideoAdded: (video: GalleryVideo) => void;
  onBatchCompleted?: () => void;
  onOpenGallery?: () => void;
  onOpenCodeSync?: () => void;
  onNotify: (msg: string) => void;
}

const CHUNK_SIZE = 3 * 1024 * 1024; // 3 MB chunks (safe under Vercel 4.5MB & Cloud Run 32MB limits)

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  categories,
  accent,
  ffmpegAvailable,
  isVercel = false,
  githubStatus,
  pushingGitHub,
  autoPushGitHub,
  onToggleAutoPush,
  onPushGitHub,
  onUploaded,
  onVideoAdded,
  onBatchCompleted,
  onOpenGallery,
  onOpenCodeSync,
  onNotify,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [compressEnabled, setCompressEnabled] = useState<boolean>(ffmpegAvailable);
  const [maxWidth, setMaxWidth] = useState<number>(1280);
  const [crf, setCrf] = useState<number>(26);
  const [autoAddGallery, setAutoAddGallery] = useState<boolean>(true);
  const [targetCategory, setTargetCategory] = useState<string>('all');
  const [showHostSettings, setShowHostSettings] = useState<boolean>(false);
  const [hostMode, setHostMode] = useState<'auto' | 'catbox'>('auto');
  const [userhash, setUserhash] = useState<string>(() => localStorage.getItem('catbox_userhash') || '');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [running, setRunning] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [directName, setDirectName] = useState('');
  const [directLink, setDirectLink] = useState('');
  const [directCategory, setDirectCategory] = useState('all');
  const [addingDirect, setAddingDirect] = useState(false);
  const [detectedUpdatesCount, setDetectedUpdatesCount] = useState(0);
  const [lastDetectedTitle, setLastDetectedTitle] = useState('');

  const updateUserhash = (val: string) => {
    setUserhash(val);
    localStorage.setItem('catbox_userhash', val.trim());
  };

  const processFiles = async (files: FileList | File[]) => {
    const picked = Array.from(files).filter((f) => f.size > 0);
    if (!picked.length) return;

    const newItems: QueueItem[] = picked.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      status: 'pending',
      progress: 0,
      originalSize: file.size,
    }));

    setQueue((prev) => [...newItems, ...prev]);
    setRunning(true);
    let batchAdded = 0;

    for (const item of newItems) {
      try {
        const shouldCompress = compressEnabled && ffmpegAvailable && item.file.type.startsWith('video/');
        const useDirectSingleRequest = isVercel || (!shouldCompress && item.file.size <= 3.5 * 1024 * 1024);

        let upData: { id: string; name: string; size: number; link: string; date: string };

        if (useDirectSingleRequest) {
          if (isVercel && item.file.size > 4.2 * 1024 * 1024) {
            throw new Error('الحد الأقصى للرفع على Vercel هو 4.2 ميجابايت للملف الواحد. اضغط الملف أولًا أو ارفعه عبر نسخة AI Studio.');
          }
          setQueue((prev) =>
            prev.map((q) => (q.localId === item.localId ? { ...q, status: 'uploading', progress: 50 } : q)),
          );
          const qs = new URLSearchParams({
            name: item.file.name,
            type: item.file.type || 'video/mp4',
            hostMode,
            userhash: userhash.trim(),
          });
          const upRes = await fetch(`/api/upload?${qs.toString()}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: item.file,
          });
          const parsed = await upRes.json().catch(() => ({}));
          if (!upRes.ok) {
            throw new Error(parsed.error || `فشل الرفع (${upRes.status})`);
          }
          upData = parsed;
        } else {
          const totalChunks = Math.max(1, Math.ceil(item.file.size / CHUNK_SIZE));
          const uploadId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

          setQueue((prev) =>
            prev.map((q) => (q.localId === item.localId ? { ...q, status: 'uploading', progress: 0 } : q)),
          );

          for (let idx = 0; idx < totalChunks; idx++) {
            const start = idx * CHUNK_SIZE;
            const end = Math.min(item.file.size, start + CHUNK_SIZE);
            const chunk = item.file.slice(start, end);

            const chunkRes = await fetch(
              `/api/upload/chunk?uploadId=${encodeURIComponent(uploadId)}&index=${idx}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: chunk,
              },
            );
            if (!chunkRes.ok) {
              const errJson = await chunkRes.json().catch(() => ({}));
              throw new Error(errJson.error || `تعذر رفع الجزء ${idx + 1}`);
            }

            const pct = Math.round(((idx + 1) / totalChunks) * 100);
            setQueue((prev) =>
              prev.map((q) => (q.localId === item.localId ? { ...q, progress: pct } : q)),
            );
          }

          setQueue((prev) =>
            prev.map((q) => (q.localId === item.localId ? { ...q, status: 'processing' } : q)),
          );

          const completeRes = await fetch('/api/upload/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              uploadId,
              totalChunks,
              name: item.file.name,
              mime: item.file.type || 'video/mp4',
              compress: shouldCompress,
              maxw: maxWidth,
              crf,
              hostMode,
              userhash: userhash.trim(),
            }),
          });

          const parsed = await completeRes.json().catch(() => ({}));
          if (!completeRes.ok) {
            throw new Error(parsed.error || 'تعذر إكمال رفع الفيديو');
          }
          upData = parsed;
        }

        const finalSize = Number(upData.size) || item.file.size;
        onUploaded({
          id: upData.id,
          name: upData.name,
          size: finalSize,
          link: upData.link,
          date: upData.date,
        });

        let added = false;
        if (autoAddGallery) {
          const addRes = await fetch('/api/gallery/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: item.file.name,
              link: upData.link,
              size: finalSize,
              category: targetCategory,
            }),
          });
          if (addRes.ok) {
            const addedVideo = (await addRes.json()) as GalleryVideo;
            onVideoAdded(addedVideo);
            added = true;
            batchAdded += 1;
            setDetectedUpdatesCount((c) => c + 1);
            setLastDetectedTitle(addedVideo.name);
          }
        }

        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? {
                  ...q,
                  status: 'done',
                  progress: 100,
                  finalSize,
                  link: upData.link,
                  addedToGallery: added,
                }
              : q,
          ),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء المعالجة';
        setQueue((prev) =>
          prev.map((q) => (q.localId === item.localId ? { ...q, status: 'error', message: msg } : q)),
        );
      }
    }

    setRunning(false);
    onNotify('اكتملت معالجة الملفات');
    if (batchAdded > 0) {
      onBatchCompleted?.();
    }
  };

  const handleManualAddToGallery = async (item: QueueItem) => {
    if (!item.link || item.addedToGallery) return;
    const res = await fetch('/api/gallery/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: item.file.name,
        link: item.link,
        size: item.finalSize || item.originalSize,
        category: targetCategory,
      }),
    });
    if (res.ok) {
      const video = (await res.json()) as GalleryVideo;
      onVideoAdded(video);
      setDetectedUpdatesCount((c) => c + 1);
      setLastDetectedTitle(video.name);
      setQueue((prev) =>
        prev.map((q) => (q.localId === item.localId ? { ...q, addedToGallery: true } : q)),
      );
      onNotify('تمت إضافة الفيديو إلى المعرض وتحديث الكود');
      onBatchCompleted?.();
    }
  };

  const handleCopy = async (id: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      onNotify('تم نسخ الرابط');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  const handleDirectAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directLink.trim()) return;
    setAddingDirect(true);
    try {
      const res = await fetch('/api/gallery/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: directName.trim() || 'فيديو جديد',
          link: directLink.trim(),
          size: 0,
          category: directCategory,
        }),
      });
      const data = (await res.json()) as GalleryVideo & { error?: string };
      if (!res.ok) throw new Error(data.error || 'تعذر إضافة الرابط');
      onVideoAdded(data);
      setDetectedUpdatesCount((c) => c + 1);
      setLastDetectedTitle(data.name);
      setDirectName('');
      setDirectLink('');
      onNotify('تمت إضافة الرابط للمعرض وتحديث الكود');
      onBatchCompleted?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر إضافة الرابط');
    } finally {
      setAddingDirect(false);
    }
  };

  return (
    <div className="space-y-6">
      {detectedUpdatesCount > 0 && (
        <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-[#16151c] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-950"
                style={{ backgroundColor: accent }}
              >
                <GitBranch className="h-4 w-4" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-sm font-bold text-zinc-50">
                  تم تعديل الكود بإضافة {detectedUpdatesCount}{' '}
                  {detectedUpdatesCount === 1 ? 'فيديو جديد' : 'فيديوهات جديدة'} — هل تريد رفع التحديث على GitHub؟
                </h3>
                <p className="text-xs text-zinc-400">
                  تم تحديث ملفات{' '}
                  <code dir="ltr" className="font-mono-num text-amber-300">data/gallery.json</code> و{' '}
                  <code dir="ltr" className="font-mono-num text-amber-300">api/[...all].ts</code>{' '}
                  بإضافة «{lastDetectedTitle}».
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {githubStatus?.configured ? (
                <button
                  type="button"
                  disabled={pushingGitHub}
                  onClick={onPushGitHub}
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  style={{ backgroundColor: accent }}
                >
                  {pushingGitHub ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>{pushingGitHub ? 'جاري الرفع إلى GitHub...' : 'نعم، ارفع التحديث الآن إلى GitHub'}</span>
                </button>
              ) : (
                onOpenCodeSync && (
                  <button
                    type="button"
                    onClick={onOpenCodeSync}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: accent }}
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>نعم، رفع التحديث / عرض التعديلات</span>
                  </button>
                )
              )}

              {onOpenGallery && (
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-500 whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>عرض في المعرض</span>
                </button>
              )}

              {githubStatus?.configured && onOpenCodeSync && (
                <button
                  type="button"
                  onClick={onOpenCodeSync}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>الأكواد</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDetectedUpdatesCount(0)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
                aria-label="إخفاء التنبيه"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {githubStatus?.configured && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5 text-[11px] text-zinc-400">
              <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-300">
                <input
                  type="checkbox"
                  checked={autoPushGitHub}
                  onChange={(e) => onToggleAutoPush(e.target.checked)}
                  className="h-3.5 w-3.5 accent-amber-400"
                />
                <span>تفعيل الرفع التلقائي إلى GitHub ({githubStatus.repo}) فور إضافة أي فيديوهات</span>
              </label>
              <span>يحدّث الموقع تلقائيًا على Vercel بدون أي أوامر</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
            dragging
              ? 'border-emerald-400 bg-emerald-950/20'
              : 'border-zinc-800 bg-[#111114] hover:border-zinc-600'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="video/*,.mp4,.mov,.webm,.mkv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                processFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
            <UploadCloud className="h-6 w-6" style={{ color: accent }} />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              اسحب الفيديوهات هنا أو اضغط للاختيار
            </h2>
            <p className="text-sm text-zinc-400">
              رفع مجزأ يدعم الفيديوهات الكبيرة مع ضغط تلقائي عبر FFmpeg وإنشاء رابط تشغيل مباشر فورًا
            </p>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold text-zinc-950"
            style={{ backgroundColor: accent }}
          >
            اختيار ملفات الفيديو
          </span>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5 text-sm text-zinc-200">
              <span>ضغط الفيديو تلقائيًا</span>
              <input
                type="checkbox"
                checked={compressEnabled}
                disabled={!ffmpegAvailable}
                onChange={(e) => setCompressEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              <span>أقصى عرض (الدقة)</span>
              <select
                value={maxWidth}
                disabled={!compressEnabled || !ffmpegAvailable}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none disabled:opacity-50"
              >
                <option value={720}>720p (حجم خفيف)</option>
                <option value={1280}>1280px HD (موصى به)</option>
                <option value={1920}>1920px Full HD</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              <span>معامل الجودة (CRF)</span>
              <select
                value={crf}
                disabled={!compressEnabled || !ffmpegAvailable}
                onChange={(e) => setCrf(Number(e.target.value))}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none disabled:opacity-50"
              >
                <option value={22}>22 (جودة عالية)</option>
                <option value={26}>26 (متوازن)</option>
                <option value={30}>30 (توفير مساحة)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              <span>التصنيف عند الإضافة</span>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-4">
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAddGallery}
                onChange={(e) => setAutoAddGallery(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
              <span>إضافة الفيديوهات المرفوعة تلقائيًا إلى المعرض</span>
            </label>

            <button
              type="button"
              onClick={() => setShowHostSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              <span>خيارات الاستضافة و Catbox</span>
              {showHostSettings ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>

          {showHostSettings && (
            <div className="mt-4 space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="radio"
                    name="hostMode"
                    checked={hostMode === 'auto'}
                    onChange={() => setHostMode('auto')}
                    className="accent-emerald-400"
                  />
                  <span>استضافة الموقع المباشرة (مضمونة ومباشرة)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="radio"
                    name="hostMode"
                    checked={hostMode === 'catbox'}
                    onChange={() => setHostMode('catbox')}
                    className="accent-emerald-400"
                  />
                  <span>Catbox (مع كود الحساب، والرجوع للموقع تلقائيًا إذا تعذر)</span>
                </label>
              </div>

              {hostMode === 'catbox' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    كود الحساب (userhash) في Catbox
                  </label>
                  <input
                    type="text"
                    value={userhash}
                    onChange={(e) => updateUserhash(e.target.value)}
                    placeholder="مثال: a1b2c3d4e5f6..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none font-mono-num"
                    dir="ltr"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {queue.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-zinc-800/90 bg-[#111114] p-5">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <h3 className="font-display text-sm font-bold text-zinc-100">
                قائمة الرفع ({queue.length})
              </h3>
              {!running && (
                <button
                  type="button"
                  onClick={() => setQueue([])}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  تفريغ القائمة
                </button>
              )}
            </div>

            <div className="divide-y divide-zinc-800/70">
              {queue.map((item) => (
                <div
                  key={item.localId}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="truncate text-sm font-medium text-zinc-100">{item.file.name}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono-num">{formatBytes(item.originalSize)}</span>
                      {item.finalSize !== undefined && item.finalSize !== item.originalSize && (
                        <>
                          <span aria-hidden="true">←</span>
                          <span className="font-mono-num text-emerald-400">
                            {formatBytes(item.finalSize)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.status === 'pending' && 'في الانتظار'}
                        {item.status === 'uploading' && `جاري الرفع (${item.progress}%)`}
                        {item.status === 'processing' && 'جاري الضغط وتجهيز الرابط...'}
                        {item.status === 'done' && 'تم التجهيز بنجاح'}
                        {item.status === 'error' && (
                          <span className="text-rose-400">{item.message || 'فشلت العملية'}</span>
                        )}
                      </span>
                    </div>

                    {item.status === 'uploading' && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full transition-all duration-200"
                          style={{ width: `${item.progress}%`, backgroundColor: accent }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(item.status === 'uploading' || item.status === 'processing') && (
                      <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                    )}
                    {item.link && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.localId, item.link!)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-700 whitespace-nowrap"
                        >
                          {copiedId === item.localId ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>نسخ الرابط</span>
                        </button>
                        {!item.addedToGallery ? (
                          <button
                            type="button"
                            onClick={() => handleManualAddToGallery(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                            style={{ backgroundColor: accent }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>إضافة للمعرض</span>
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-400">في المعرض</span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <aside className="lg:col-span-4">
        <form
          onSubmit={handleDirectAdd}
          className="space-y-4 rounded-2xl border border-zinc-800/90 bg-[#111114] p-6"
        >
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5" style={{ color: accent }} />
            <h3 className="font-display text-base font-bold text-zinc-100">إضافة رابط فيديو مباشر</h3>
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            إذا كان لديك رابط MP4 جاهز بالفعل، يمكنك إضافته مباشرة إلى المعرض بدون إعادة رفع.
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">عنوان الفيديو</label>
            <input
              type="text"
              value={directName}
              onChange={(e) => setDirectName(e.target.value)}
              placeholder="مثال: إعلان موشن جرافيك"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">رابط الفيديو (URL)</label>
            <input
              type="url"
              required
              value={directLink}
              onChange={(e) => setDirectLink(e.target.value)}
              placeholder="https://files.catbox.moe/..."
              dir="ltr"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none font-mono-num"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">التصنيف</label>
            <select
              value={directCategory}
              onChange={(e) => setDirectCategory(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={addingDirect}
            className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accent }}
          >
            {addingDirect ? 'جاري الإضافة...' : 'إضافة إلى المعرض'}
          </button>
        </form>
      </aside>
      </div>
    </div>
  );
};
