import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  MessageCircle,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { GalleryCategory, GalleryVideo } from '../types';
import { cleanVideoTitle, formatArabicDate, formatBytes, formatWhatsAppHref } from '../utils/format';

interface VideoLightboxProps {
  video: GalleryVideo | null;
  videos: GalleryVideo[];
  categories: GalleryCategory[];
  whatsapp: string;
  accent: string;
  cartIds?: Set<string>;
  onToggleCart?: (video: GalleryVideo) => void;
  onClose: () => void;
  onSelect: (video: GalleryVideo) => void;
}

export const VideoLightbox: React.FC<VideoLightboxProps> = ({
  video,
  videos,
  categories,
  whatsapp,
  accent,
  cartIds,
  onToggleCart,
  onClose,
  onSelect,
}) => {
  const [copied, setCopied] = useState(false);

  const currentIndex = video ? videos.findIndex((v) => v.id === video.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < videos.length - 1;

  useEffect(() => {
    if (!video) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && hasPrev) onSelect(videos[currentIndex - 1]);
      if (e.key === 'ArrowLeft' && hasNext) onSelect(videos[currentIndex + 1]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video, currentIndex, hasPrev, hasNext, videos, onClose, onSelect]);

  if (!video) return null;

  const catName = categories.find((c) => c.id === video.category)?.name;
  const displayTitle = cleanVideoTitle(video.name);
  const inCart = cartIds?.has(video.id) || false;
  const waHref = formatWhatsAppHref(
    whatsapp,
    `مرحبًا، أعجبني هذا العمل (${displayTitle}): ${video.link}`,
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(video.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#121218]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-bold text-zinc-100">{displayTitle}</h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              {catName && video.category !== 'all' && (
                <>
                  <span>{catName}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="font-mono-num">{formatBytes(video.size)}</span>
              {video.date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatArabicDate(video.date)}</span>
                </>
              )}
              {videos.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {currentIndex + 1} / {videos.length}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
            aria-label="إغلاق المشغل"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative bg-black">
          <video
            key={video.id}
            src={video.link}
            controls
            autoPlay
            playsInline
            className="max-h-[68vh] w-full bg-black object-contain"
          />
          {hasPrev && (
            <button
              type="button"
              onClick={() => onSelect(videos[currentIndex - 1])}
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/85"
              aria-label="الفيديو السابق"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={() => onSelect(videos[currentIndex + 1])}
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/85"
              aria-label="الفيديو التالي"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {onToggleCart && (
              <button
                type="button"
                onClick={() => onToggleCart(video)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  inCart
                    ? 'border-transparent text-zinc-950'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800'
                }`}
                style={inCart ? { backgroundColor: accent } : undefined}
              >
                {inCart ? <ShoppingBag className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                <span>{inCart ? 'في الصندوق' : 'إضافة للصندوق'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>

            <a
              href={video.link}
              target="_blank"
              rel="noopener noreferrer"
              download={video.name}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>تحميل</span>
            </a>
          </div>

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{ backgroundColor: accent }}
            >
              <MessageCircle className="h-4 w-4" />
              <span>اطلب عبر واتساب</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
