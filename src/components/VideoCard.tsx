import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Edit3, Play, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { GalleryCategory, GalleryVideo } from '../types';
import { cleanVideoTitle, formatBytes } from '../utils/format';

interface VideoCardProps {
  video: GalleryVideo;
  indexLabel?: number;
  categories: GalleryCategory[];
  accent: string;
  inCart?: boolean;
  adminMode?: boolean;
  compact?: boolean;
  onPlay: (video: GalleryVideo) => void;
  onToggleCart?: (video: GalleryVideo) => void;
  onMoveCategory?: (id: string, category: string) => void;
  onRename?: (id: string, name: string) => void;
  onRemove?: (id: string) => void;
  onNotify?: (msg: string) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  indexLabel,
  categories,
  accent,
  inCart = false,
  adminMode = false,
  compact = false,
  onPlay,
  onToggleCart,
  onMoveCategory,
  onRename,
  onRemove,
  onNotify,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(video.name);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleMouseEnter = () => {
    setHovering(true);
    const v = videoRef.current;
    if (v && inView) {
      v.play().catch(() => {});
    }
  };

  const handleMouseLeave = () => {
    setHovering(false);
    const v = videoRef.current;
    if (v) {
      v.pause();
      try {
        v.currentTime = 0;
      } catch {}
    }
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(video.link);
      setCopied(true);
      onNotify?.('تم نسخ رابط الفيديو');
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const submitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== video.name) {
      onRename?.(video.id, trimmed);
    }
    setEditing(false);
  };

  const categoryName = categories.find((c) => c.id === video.category)?.name;
  const displayTitle = cleanVideoTitle(video.name);

  return (
    <article
      ref={cardRef}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#121218] transition-all duration-200 hover:border-zinc-700"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPlay(video)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(video);
          }
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`relative w-full cursor-pointer overflow-hidden bg-[#0a0a0e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
          compact ? 'aspect-[4/5]' : 'aspect-[3/4]'
        }`}
        aria-label={`تشغيل ${displayTitle}`}
      >
        {!ready && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-zinc-900/70 via-[#101016] to-[#08080c]"
            aria-hidden="true"
          >
            <span className="text-[11px] font-medium text-zinc-500">جاري التحميل...</span>
          </div>
        )}
        {inView && (
          <video
            ref={videoRef}
            src={video.link}
            preload="metadata"
            muted
            loop
            playsInline
            onLoadedData={() => setReady(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              hovering ? 'scale-[1.04]' : 'scale-100'
            } ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
        )}

        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/25"
          aria-hidden="true"
        />

        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-[11px] font-mono-num text-zinc-200/90">
          <span>{indexLabel !== undefined ? `#${String(indexLabel).padStart(3, '0')}` : ''}</span>
          <span>{video.size > 0 ? formatBytes(video.size) : 'MP4'}</span>
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-sm transition-all duration-200 ${
              hovering ? 'scale-110 bg-black/75' : 'scale-95 opacity-85'
            }`}
            style={hovering ? { borderColor: accent, color: accent } : undefined}
          >
            <Play className="h-4 w-4 fill-current -translate-x-[1px]" />
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        <div>
          {editing ? (
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitRename();
                  if (e.key === 'Escape') {
                    setDraftName(video.name);
                    setEditing(false);
                  }
                }}
                autoFocus
                className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 focus:border-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={submitRename}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                aria-label="حفظ الاسم"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(video.name);
                  setEditing(false);
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                aria-label="إلغاء"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => onPlay(video)}
                className="truncate text-right text-sm font-semibold text-zinc-100 hover:underline focus-visible:outline-none"
                title={video.name}
              >
                {displayTitle}
              </button>
              {adminMode && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(video.name);
                    setEditing(true);
                  }}
                  className="shrink-0 rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
                  aria-label="تعديل الاسم"
                  title="تعديل الاسم"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400 truncate">
            <span>{categoryName && video.category !== 'all' ? categoryName : 'معرض الأعمال'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{video.size > 0 ? formatBytes(video.size) : 'HD'}</span>
          </div>
        </div>

        {onToggleCart && !adminMode && (
          <button
            type="button"
            onClick={() => onToggleCart(video)}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              inCart
                ? 'border-transparent text-zinc-950'
                : 'border-zinc-800 bg-zinc-900/90 text-zinc-200 hover:border-zinc-600 hover:text-white'
            }`}
            style={inCart ? { backgroundColor: accent } : undefined}
          >
            {inCart ? <ShoppingBag className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{inCart ? 'تمت الإضافة للصندوق' : 'إضافة للصندوق'}</span>
          </button>
        )}

        {adminMode && (
          <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
            <select
              value={video.category}
              onChange={(e) => onMoveCategory?.(video.id, e.target.value)}
              aria-label="تصنيف الفيديو"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>نسخ</span>
              </button>

              {confirmDelete ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onRemove?.(video.id)}
                    className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-rose-500"
                  >
                    حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg bg-zinc-800 px-2 py-1.5 text-[11px] text-zinc-300 hover:bg-zinc-700"
                  >
                    لا
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-400 hover:border-rose-900/60 hover:bg-rose-950/40 hover:text-rose-400"
                  title="حذف من المعرض"
                  aria-label="حذف من المعرض"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
