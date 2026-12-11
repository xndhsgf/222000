import React from 'react';
import { MessageCircle, ShoppingBag, Trash2, X } from 'lucide-react';
import type { GalleryVideo } from '../types';
import { cleanVideoTitle, formatBytes, formatWhatsAppHref } from '../utils/format';

interface GiftCartDrawerProps {
  open: boolean;
  items: GalleryVideo[];
  whatsapp: string;
  accent: string;
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onPlayItem: (video: GalleryVideo) => void;
}

export const GiftCartDrawer: React.FC<GiftCartDrawerProps> = ({
  open,
  items,
  whatsapp,
  accent,
  onClose,
  onRemoveItem,
  onClearCart,
  onPlayItem,
}) => {
  if (!open) return null;

  const summaryLines = items
    .map((v, idx) => `${idx + 1}. ${cleanVideoTitle(v.name)} — ${v.link}`)
    .join('\n');
  const waHref = formatWhatsAppHref(
    whatsapp,
    items.length
      ? `مرحبًا، أرغب في طلب الأعمال التالية من المعرض:\n${summaryLines}`
      : 'مرحبًا، أرغب في الاستفسار عن أعمال الهدايا والمونتاج',
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="صندوق الهدايا المختارة"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-r border-zinc-800 bg-[#101015] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800/90 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5" style={{ color: accent }} />
            <h2 className="font-display text-base font-bold text-zinc-100">
              صندوق الطلبات
            </h2>
            <span className="font-mono-num text-xs text-zinc-400">({items.length})</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
            aria-label="إغلاق الصندوق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <ShoppingBag className="h-10 w-10 text-zinc-700" />
              <p className="text-sm font-medium text-zinc-300">صندوق الطلبات فارغ</p>
              <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
                اضغط على «إضافة للصندوق» أسفل أي عمل لتجميع اختياراتك وإرسالها دفعة واحدة عبر واتساب.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-zinc-800/90 bg-[#16161d] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onPlayItem(item)}
                    className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-black"
                    aria-label={`معاينة ${cleanVideoTitle(item.name)}`}
                  >
                    <video
                      src={item.link}
                      preload="metadata"
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onPlayItem(item)}
                      className="block w-full truncate text-right text-sm font-semibold text-zinc-100 hover:underline"
                    >
                      {cleanVideoTitle(item.name)}
                    </button>
                    <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400 font-mono-num">
                      <span>#{idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(item.size)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-rose-400"
                    aria-label="إزالة من الصندوق"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 border-t border-zinc-800/90 p-5">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-zinc-950 transition-opacity hover:opacity-90"
              style={{ backgroundColor: accent }}
            >
              <MessageCircle className="h-4 w-4" />
              <span>
                {items.length > 0
                  ? `إرسال الطلب عبر واتساب (${items.length})`
                  : 'تواصل مباشر عبر واتساب'}
              </span>
            </a>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
            >
              تفريغ الصندوق
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
