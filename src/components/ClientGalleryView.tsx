import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Film, MessageCircle, Play, Search } from 'lucide-react';
import type { GalleryData, GalleryVideo } from '../types';
import { cleanVideoTitle, formatWhatsAppHref } from '../utils/format';
import { VideoCard } from './VideoCard';

interface ClientGalleryViewProps {
  gallery: GalleryData;
  adminMode?: boolean;
  onPlayVideo: (video: GalleryVideo, filteredList: GalleryVideo[]) => void;
  onMoveCategory?: (id: string, category: string) => void;
  onRenameVideo?: (id: string, name: string) => void;
  onRemoveVideo?: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const PAGE_SIZE = 16;

export const ClientGalleryView: React.FC<ClientGalleryViewProps> = ({
  gallery,
  adminMode = false,
  onPlayVideo,
  onMoveCategory,
  onRenameVideo,
  onRemoveVideo,
  onNotify,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const accent = gallery.accent || '#22d3a7';
  const waHref = formatWhatsAppHref(gallery.whatsapp, `مرحبًا، أرغب في الاستفسار عن أعمال المونتاج والفيديو`);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: gallery.videos.length };
    for (const v of gallery.videos) {
      map[v.category] = (map[v.category] || 0) + 1;
    }
    return map;
  }, [gallery.videos]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gallery.videos.filter((v) => {
      const catMatch = activeCategory === 'all' || v.category === activeCategory;
      const textMatch = !q || v.name.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [gallery.videos, activeCategory, searchQuery]);

  const visibleVideos = filteredVideos.slice(0, visibleCount);
  const featuredVideo = gallery.videos[0] || null;

  const handleSelectCategory = (id: string) => {
    setActiveCategory(id);
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="space-y-12">
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-zinc-800/90 bg-[#111114] p-6 sm:p-8 lg:col-span-6">
          <div className="space-y-4">
            <p className="text-sm font-medium text-zinc-400">{gallery.subtitle}</p>
            <h1 className="font-display text-3xl font-bold leading-tight text-zinc-50 sm:text-4xl [text-wrap:balance]">
              {gallery.title}
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-zinc-300">
              مختارات من أعمال المونتاج والموشن جرافيك والإعلانات المرئية جاهزة للمشاهدة الفورية بجودة عالية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#portfolio-grid"
              className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{ backgroundColor: accent }}
            >
              <span>تصفح المعرض</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-4 w-4" style={{ color: accent }} />
                <span>تواصل واتساب</span>
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-6">
          {featuredVideo ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onPlayVideo(featuredVideo, filteredVideos.length ? filteredVideos : gallery.videos)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPlayVideo(featuredVideo, filteredVideos.length ? filteredVideos : gallery.videos);
                }
              }}
              className="group relative flex h-full min-h-[260px] cursor-pointer overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-950 focus-visible:outline-2 focus-visible:outline-white"
            >
              <video
                src={featuredVideo.link}
                preload="metadata"
                muted
                loop
                autoPlay
                playsInline
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-300">أحدث الأعمال</p>
                  <p className="mt-1 truncate font-display text-lg font-bold text-white">
                    {cleanVideoTitle(featuredVideo.name)}
                  </p>
                </div>
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-zinc-950 transition-transform duration-200 group-hover:scale-105"
                  style={{ backgroundColor: accent }}
                >
                  <Play className="h-5 w-5 fill-current -translate-x-[1px]" />
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#111114] p-8 text-center">
              <Film className="h-8 w-8 text-zinc-500" />
              <p className="text-sm text-zinc-400">لا توجد فيديوهات مضافة في المعرض بعد</p>
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 divide-y divide-zinc-800/90 rounded-xl border border-zinc-800/90 bg-[#111114] sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:divide-x-reverse">
        <div className="px-6 py-5">
          <div className="font-mono-num text-2xl font-bold text-zinc-50">{gallery.videos.length}</div>
          <div className="mt-1 text-xs text-zinc-400">عمل فيديو متاح للمشاهدة</div>
        </div>
        <div className="px-6 py-5">
          <div className="font-mono-num text-2xl font-bold text-zinc-50">{gallery.categories.length}</div>
          <div className="mt-1 text-xs text-zinc-400">تصنيفات متاحة في المعرض</div>
        </div>
        <div className="px-6 py-5">
          <div className="font-mono-num text-2xl font-bold text-zinc-50">MP4 HD</div>
          <div className="mt-1 text-xs text-zinc-400">تشغيل مباشر بدون تحميل مسبق</div>
        </div>
      </section>

      <section id="portfolio-grid" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col gap-4 border-b border-zinc-800/80 pb-5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="تصنيفات المعرض">
            {gallery.categories.map((cat) => {
              const active = activeCategory === cat.id;
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-zinc-950 font-semibold'
                      : 'border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white'
                  }`}
                  style={active ? { backgroundColor: accent } : undefined}
                >
                  <span>{cat.name}</span>
                  <span className={`font-mono-num text-[11px] ${active ? 'text-zinc-900/80' : 'text-zinc-500'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="ابحث باسم الفيديو..."
              className="w-full rounded-lg border border-zinc-800 bg-[#111114] py-2 pr-9 pl-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
            />
          </div>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#111114] px-6 py-16 text-center">
            <Film className="h-8 w-8 text-zinc-600" />
            <p className="text-sm font-medium text-zinc-300">لا توجد نتائج مطابقة للبحث أو التصنيف المحدد</p>
            {(activeCategory !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                عرض جميع الأعمال
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  categories={gallery.categories}
                  accent={accent}
                  adminMode={adminMode}
                  onPlay={(v) => onPlayVideo(v, filteredVideos)}
                  onMoveCategory={onMoveCategory}
                  onRename={onRenameVideo}
                  onRemove={onRemoveVideo}
                  onNotify={onNotify}
                />
              ))}
            </div>

            {visibleVideos.length < filteredVideos.length && (
              <div className="flex flex-col items-center gap-3 pt-4">
                <p className="text-xs text-zinc-400 font-mono-num">
                  عرض {visibleVideos.length} من أصل {filteredVideos.length} فيديو
                </p>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-6 py-2.5 text-sm font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800"
                >
                  عرض المزيد
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
