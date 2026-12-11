import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  MessageCircle,
  Play,
  Plus,
  Search,
  ShoppingBag,
} from 'lucide-react';
import type { GalleryData, GalleryVideo } from '../types';
import { cleanVideoTitle, formatBytes, formatWhatsAppHref } from '../utils/format';
import { VideoCard } from './VideoCard';

interface ClientGalleryViewProps {
  gallery: GalleryData;
  activeCategory: string;
  onSelectCategory: (id: string) => void;
  cartIds: Set<string>;
  onToggleCart: (video: GalleryVideo) => void;
  adminMode?: boolean;
  onPlayVideo: (video: GalleryVideo, filteredList: GalleryVideo[]) => void;
  onMoveCategory?: (id: string, category: string) => void;
  onRenameVideo?: (id: string, name: string) => void;
  onRemoveVideo?: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const ITEMS_PER_PAGE = 24;

export const ClientGalleryView: React.FC<ClientGalleryViewProps> = ({
  gallery,
  activeCategory,
  onSelectCategory,
  cartIds,
  onToggleCart,
  adminMode = false,
  onPlayVideo,
  onMoveCategory,
  onRenameVideo,
  onRemoveVideo,
  onNotify,
}) => {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [page, setPage] = useState<number>(1);

  const accent = gallery.accent || '#f5b942';
  const waHref = formatWhatsAppHref(gallery.whatsapp, `مرحبًا، أرغب في الاستفسار عن أعمال الهدايا والمونتاج`);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = gallery.videos.filter((v) => {
      const catMatch = activeCategory === 'all' || v.category === activeCategory;
      const textMatch = !q || v.name.toLowerCase().includes(q);
      return catMatch && textMatch;
    });

    if (sortBy === 'oldest') {
      return [...list].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
    return list;
  }, [gallery.videos, activeCategory, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const pageVideos = filteredVideos.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const featuredVideos = useMemo(() => gallery.videos.slice(0, 12), [gallery.videos]);
  const spotlightVideo = gallery.videos[0] || null;

  const scrollCarousel = (dir: 'next' | 'prev') => {
    const el = carouselRef.current;
    if (!el) return;
    const offset = dir === 'next' ? -340 : 340;
    el.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  const activeCategoryName =
    gallery.categories.find((c) => c.id === activeCategory)?.name || 'كل الهدايا';

  return (
    <div className="space-y-12">
      {/* Hero Spotlight Section */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800/80 bg-gradient-to-br from-[#14141c] via-[#101016] to-[#0a0a0f] p-6 sm:p-8 lg:p-10">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full opacity-10 blur-3xl"
          style={{ backgroundColor: accent }}
          aria-hidden="true"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Spotlight Card */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            {spotlightVideo ? (
              <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-zinc-700/70 bg-[#0b0b10] shadow-2xl">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onPlayVideo(spotlightVideo, filteredVideos.length ? filteredVideos : gallery.videos)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlayVideo(spotlightVideo, filteredVideos.length ? filteredVideos : gallery.videos);
                    }
                  }}
                  className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-black"
                >
                  <video
                    src={spotlightVideo.link}
                    preload="metadata"
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full text-zinc-950 shadow-lg transition-transform duration-200 group-hover:scale-105"
                      style={{ backgroundColor: accent }}
                    >
                      <Play className="h-5 w-5 fill-current -translate-x-[1px]" />
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[11px] font-medium text-zinc-300">أحدث تصميم مضاف</p>
                    <p className="mt-0.5 truncate font-display text-base font-bold text-white">
                      {cleanVideoTitle(spotlightVideo.name)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 px-3.5 py-2.5">
                  <span className="font-mono-num text-xs text-zinc-400">
                    {spotlightVideo.size > 0 ? formatBytes(spotlightVideo.size) : 'MP4 HD'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleCart(spotlightVideo)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accent }}
                  >
                    {cartIds.has(spotlightVideo.id) ? (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>في الصندوق</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>أضف للصندوق</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[3/4] max-w-[300px] mx-auto flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#121218] p-6 text-center">
                <Film className="h-8 w-8 text-zinc-600" />
                <p className="text-xs text-zinc-400">لا توجد أعمال مضافة بعد</p>
              </div>
            )}
          </div>

          {/* Copy & KPI Strip */}
          <div className="order-1 space-y-6 lg:order-2 lg:col-span-7">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-zinc-400">
                {gallery.subtitle}
              </p>
              <h1 className="font-display text-3xl font-extrabold leading-tight text-zinc-50 sm:text-4xl lg:text-[42px] [text-wrap:balance]">
                {gallery.title}
              </h1>
              <p className="max-w-2xl text-[15px] leading-relaxed text-zinc-300">
                مكتبة متكاملة من تأثيرات الهدايا والمونتاج الاحترافي بدقة عالية، تصفّح المعاينات الحية واجمع اختياراتك في صندوق الطلبات لإرسالها مباشرة عبر واتساب.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#all-gifts-grid"
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: accent }}
              >
                <span>استكشاف الهدايا</span>
              </a>

              <a
                href="#featured-picks"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 px-5 py-3 text-sm font-semibold text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <span>المختارات المميزة</span>
              </a>

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4" style={{ color: accent }} />
                  <span>واتساب مباشر</span>
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 divide-x divide-x-reverse divide-zinc-800/80 rounded-2xl border border-zinc-800/80 bg-[#0d0d12]/80">
              <div className="px-4 py-4 sm:px-6">
                <div className="font-mono-num text-2xl font-bold text-zinc-50">
                  {gallery.videos.length}
                </div>
                <div className="mt-0.5 text-xs text-zinc-400">إجمالي الهدايا</div>
              </div>
              <div className="px-4 py-4 sm:px-6">
                <div className="font-mono-num text-2xl font-bold text-zinc-50">
                  {gallery.categories.length}
                </div>
                <div className="mt-0.5 text-xs text-zinc-400">أقسام متخصصة</div>
              </div>
              <div className="px-4 py-4 sm:px-6">
                <div className="font-mono-num text-2xl font-bold" style={{ color: accent }}>
                  {cartIds.size}
                </div>
                <div className="mt-0.5 text-xs text-zinc-400">مختار في الصندوق</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Picks Carousel */}
      {featuredVideos.length > 0 && (
        <section id="featured-picks" className="space-y-4 scroll-mt-24">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-50 sm:text-2xl">
                المختارات المميزة
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                تشكيلة مختارة جاهزة للتنفيذ الفوري والتشغيل بدقة عالية
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollCarousel('prev')}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-[#121218] text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                aria-label="السابق"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel('next')}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-[#121218] text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                aria-label="التالي"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="flex gap-4 overflow-x-auto pb-3 scroll-smooth"
          >
            {featuredVideos.map((video, i) => (
              <div key={`feat-${video.id}`} className="w-[180px] shrink-0 sm:w-[200px]">
                <VideoCard
                  video={video}
                  indexLabel={i + 1}
                  categories={gallery.categories}
                  accent={accent}
                  inCart={cartIds.has(video.id)}
                  compact
                  onPlay={(v) => onPlayVideo(v, featuredVideos)}
                  onToggleCart={onToggleCart}
                  onNotify={onNotify}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Catalog Grid */}
      <section id="all-gifts-grid" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-[#121218] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-50">
              {activeCategoryName}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400 font-mono-num">
              {filteredVideos.length > 0
                ? `عرض ${startIndex + 1} - ${Math.min(startIndex + ITEMS_PER_PAGE, filteredVideos.length)} من أصل ${filteredVideos.length}`
                : 'لا توجد عناصر مطابقة'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="ابحث بالاسم أو الكود..."
                className="w-full rounded-xl border border-zinc-800 bg-[#0b0b10] py-2 pr-9 pl-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'newest' | 'oldest' | 'name');
                setPage(1);
              }}
              aria-label="ترتيب الأعمال"
              className="rounded-xl border border-zinc-800 bg-[#0b0b10] px-3 py-2 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="newest">الأحدث أولًا</option>
              <option value="oldest">الأقدم أولًا</option>
              <option value="name">حسب الاسم</option>
            </select>
          </div>
        </div>

        {/* Category Quick Pills (Mobile/Tablet convenience + quick switching) */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="تصفية حسب القسم">
          {gallery.categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onSelectCategory(cat.id);
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'font-bold text-zinc-950'
                    : 'border border-zinc-800 bg-[#121218] text-zinc-300 hover:border-zinc-700 hover:text-white'
                }`}
                style={active ? { backgroundColor: accent } : undefined}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {filteredVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#121218] px-6 py-16 text-center">
            <Film className="h-8 w-8 text-zinc-600" />
            <p className="text-sm font-medium text-zinc-300">لا توجد نتائج مطابقة للبحث أو التصنيف المحدد</p>
            {(activeCategory !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  setSearchQuery('');
                  setPage(1);
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                عرض جميع الأعمال
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {pageVideos.map((video, idx) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  indexLabel={startIndex + idx + 1}
                  categories={gallery.categories}
                  accent={accent}
                  inCart={cartIds.has(video.id)}
                  adminMode={adminMode}
                  onPlay={(v) => onPlayVideo(v, filteredVideos)}
                  onToggleCart={onToggleCart}
                  onMoveCategory={onMoveCategory}
                  onRename={onRenameVideo}
                  onRemove={onRemoveVideo}
                  onNotify={onNotify}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#121218] px-3 py-2 text-xs text-zinc-300 hover:border-zinc-700 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`h-9 min-w-[36px] rounded-lg px-2.5 font-mono-num text-xs font-semibold transition-colors ${
                      num === safePage
                        ? 'text-zinc-950'
                        : 'border border-zinc-800 bg-[#121218] text-zinc-300 hover:border-zinc-700'
                    }`}
                    style={num === safePage ? { backgroundColor: accent } : undefined}
                  >
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#121218] px-3 py-2 text-xs text-zinc-300 hover:border-zinc-700 disabled:opacity-40"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
