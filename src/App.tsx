import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Layers,
  Menu,
  MessageCircle,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { ClientGalleryView } from './components/ClientGalleryView';
import { GiftCartDrawer } from './components/GiftCartDrawer';
import { HistoryWorkspace } from './components/HistoryWorkspace';
import { SettingsWorkspace } from './components/SettingsWorkspace';
import { UploadWorkspace } from './components/UploadWorkspace';
import { VideoLightbox } from './components/VideoLightbox';
import type { GalleryData, GalleryVideo, HistoryEntry, ServerInfo } from './types';
import { formatWhatsAppHref } from './utils/format';

type StudioTab = 'gallery' | 'upload' | 'history' | 'settings';

export default function App() {
  const isClientRoute = useMemo(() => {
    const p = window.location.pathname.replace(/\/+$/, '');
    return p === '/g' || p === '/gallery';
  }, []);

  const [tab, setTab] = useState<StudioTab>('gallery');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [gallery, setGallery] = useState<GalleryData | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [serverInfo, setServerInfo] = useState<ServerInfo>({
    ffmpegAvailable: true,
    appUrl: window.location.origin,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [lightboxVideo, setLightboxVideo] = useState<GalleryVideo | null>(null);
  const [lightboxList, setLightboxList] = useState<GalleryVideo[]>([]);
  const [toast, setToast] = useState<string>('');
  const [adminEditMode, setAdminEditMode] = useState<boolean>(false);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [cartIdsList, setCartIdsList] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gift_cart_ids') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2600);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [gRes, infoRes, hRes] = await Promise.all([
        fetch('/api/gallery'),
        fetch('/api/info'),
        isClientRoute ? Promise.resolve(null) : fetch('/api/history'),
      ]);
      if (!gRes.ok) throw new Error('تعذر تحميل بيانات المعرض');
      const gData = (await gRes.json()) as GalleryData;
      setGallery(gData);
      document.title = gData.title || 'موقع ديزاين أحمد';

      if (infoRes.ok) {
        setServerInfo((await infoRes.json()) as ServerInfo);
      }
      if (hRes && hRes.ok) {
        setHistory((await hRes.json()) as HistoryEntry[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ في الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, [isClientRoute]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    localStorage.setItem('gift_cart_ids', JSON.stringify(cartIdsList));
  }, [cartIdsList]);

  const cartIdsSet = useMemo(() => new Set(cartIdsList), [cartIdsList]);
  const cartItems = useMemo(() => {
    if (!gallery) return [];
    const map = new Map(gallery.videos.map((v) => [v.id, v]));
    return cartIdsList.map((id) => map.get(id)).filter((v): v is GalleryVideo => Boolean(v));
  }, [gallery, cartIdsList]);

  const handleToggleCart = useCallback(
    (video: GalleryVideo) => {
      setCartIdsList((prev) => {
        if (prev.includes(video.id)) {
          notify('تمت إزالة العمل من الصندوق');
          return prev.filter((id) => id !== video.id);
        }
        notify('تمت إضافة العمل إلى الصندوق');
        return [video.id, ...prev];
      });
    },
    [notify],
  );

  const handleMoveCategory = async (id: string, category: string) => {
    const res = await fetch('/api/gallery/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, category }),
    });
    if (res.ok) {
      setGallery((prev) =>
        prev
          ? { ...prev, videos: prev.videos.map((v) => (v.id === id ? { ...v, category } : v)) }
          : prev,
      );
      notify('تم تحديث التصنيف');
    }
  };

  const handleRenameVideo = async (id: string, name: string) => {
    const res = await fetch('/api/gallery/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name }),
    });
    if (res.ok) {
      setGallery((prev) =>
        prev
          ? { ...prev, videos: prev.videos.map((v) => (v.id === id ? { ...v, name } : v)) }
          : prev,
      );
      notify('تم تعديل اسم الفيديو');
    }
  };

  const handleRemoveVideo = async (id: string) => {
    const res = await fetch('/api/gallery/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setGallery((prev) =>
        prev ? { ...prev, videos: prev.videos.filter((v) => v.id !== id) } : prev,
      );
      setCartIdsList((prev) => prev.filter((x) => x !== id));
      notify('تم حذف الفيديو من المعرض');
    }
  };

  const handleAddHistoryToGallery = async (entry: HistoryEntry) => {
    const res = await fetch('/api/gallery/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: entry.name,
        link: entry.link,
        size: entry.size,
        category: 'all',
      }),
    });
    if (res.ok) {
      const added = (await res.json()) as GalleryVideo;
      setGallery((prev) => (prev ? { ...prev, videos: [added, ...prev.videos] } : prev));
      notify('تمت إضافة الفيديو إلى المعرض');
    }
  };

  const handleClearHistory = async () => {
    const res = await fetch('/api/history/clear', { method: 'POST' });
    if (res.ok) {
      setHistory([]);
      notify('تم مسح السجل');
    }
  };

  const handleSaveSettings = async (patch: Partial<GalleryData>) => {
    const res = await fetch('/api/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated = (await res.json()) as GalleryData;
      setGallery(updated);
      document.title = updated.title || 'موقع ديزاين أحمد';
    }
  };

  const handleClearGallery = async () => {
    const res = await fetch('/api/gallery/clear', { method: 'POST' });
    if (res.ok) {
      setGallery((prev) => (prev ? { ...prev, videos: [] } : prev));
      setCartIdsList([]);
      setConfirmClearAll(false);
      notify('تم حذف جميع الفيديوهات من المعرض');
    }
  };

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: gallery?.videos.length || 0 };
    for (const v of gallery?.videos || []) {
      map[v.category] = (map[v.category] || 0) + 1;
    }
    return map;
  }, [gallery?.videos]);

  const accent = gallery?.accent || '#f5b942';
  const waHref = formatWhatsAppHref(gallery?.whatsapp || '', 'مرحبًا، أرغب في الاستفسار عن أعمال الهدايا والمونتاج');
  const clientGalleryUrl = `${window.location.origin}/g`;
  const galleryLinksSet = useMemo(
    () => new Set((gallery?.videos || []).map((v) => v.link)),
    [gallery?.videos],
  );

  const handleSidebarCategoryPick = (catId: string) => {
    setActiveCategory(catId);
    setTab('gallery');
    setMobileSidebarOpen(false);
    setTimeout(() => {
      document.getElementById('all-gifts-grid')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090d] text-zinc-400">
        <p className="text-sm">جاري تحميل المعرض...</p>
      </div>
    );
  }

  if (error || !gallery) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#09090d] px-4 text-center">
        <p className="text-sm text-rose-400">{error || 'تعذر تحميل البيانات'}</p>
        <button
          type="button"
          onClick={loadAll}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-800"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
          <a
            href={isClientRoute ? '/g' : '/'}
            onClick={(e) => {
              if (!isClientRoute) {
                e.preventDefault();
                setTab('gallery');
                setMobileSidebarOpen(false);
              }
            }}
            className="font-display text-lg font-extrabold tracking-tight text-zinc-50 whitespace-nowrap"
          >
            {gallery.title}
          </a>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 px-2 text-xs font-semibold text-zinc-400">
            <Layers className="h-3.5 w-3.5" style={{ color: accent }} />
            <span>الأقسام والتصنيفات</span>
          </div>

          <nav className="space-y-1" aria-label="تصنيفات الهدايا">
            {gallery.categories.map((cat) => {
              const active = activeCategory === cat.id && tab === 'gallery';
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSidebarCategoryPick(cat.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'font-bold text-zinc-950'
                      : 'text-zinc-300 hover:bg-zinc-900/90 hover:text-white'
                  }`}
                  style={active ? { backgroundColor: accent } : undefined}
                >
                  <span className="truncate">{cat.name}</span>
                  <span
                    className={`font-mono-num text-[11px] ${
                      active ? 'text-zinc-900/80' : 'text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
        {!isClientRoute && (
          <a
            href="/g"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>صفحة العرض للعملاء</span>
          </a>
        )}

        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            <MessageCircle className="h-4 w-4" />
            <span>تواصل واتساب</span>
          </a>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090d] text-zinc-100 flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-64 xl:w-72 shrink-0 border-l border-zinc-800/80 bg-[#0d0d13]">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="h-full w-72 border-l border-zinc-800 bg-[#0d0d13] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090d]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            {/* Zone 1: Mobile Menu + Brand Wordmark */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200 lg:hidden"
                aria-label="فتح قائمة الأقسام"
              >
                <Menu className="h-4 w-4" />
              </button>
              <a
                href={isClientRoute ? '/g' : '/'}
                onClick={(e) => {
                  if (!isClientRoute) {
                    e.preventDefault();
                    setTab('gallery');
                  }
                }}
                className="font-display text-base font-extrabold tracking-tight text-zinc-50 whitespace-nowrap shrink-0 lg:hidden"
              >
                {gallery.title}
              </a>
              <span className="hidden lg:inline-block text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0">
                {gallery.subtitle}
              </span>
            </div>

            {/* Zone 2: Clean Single-Line Nav Links / Tabs */}
            {isClientRoute ? (
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
                <a
                  href="#featured-picks"
                  className="transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  المختارات المميزة
                </a>
                <a
                  href="#all-gifts-grid"
                  className="transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  كل الهدايا
                </a>
                <a
                  href="#footer-contact"
                  className="transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  تواصل معنا
                </a>
              </nav>
            ) : (
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="أقسام الإدارة">
                {(
                  [
                    { id: 'gallery', label: 'المعرض' },
                    { id: 'upload', label: 'رفع وضغط' },
                    { id: 'history', label: 'سجل الروابط' },
                    { id: 'settings', label: 'الإعدادات' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
                      tab === item.id
                        ? 'font-bold text-white'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                    style={tab === item.id ? { borderColor: accent } : undefined}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Zone 3: 1 Primary Action (Gift Cart Drawer Button) */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: accent }}
              >
                <ShoppingBag className="h-4 w-4" />
                <span>صندوق الطلبات</span>
                <span className="font-mono-num">({cartItems.length})</span>
              </button>
            </div>
          </div>

          {!isClientRoute && (
            <div className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-zinc-800/70 px-4 py-2 text-xs font-medium">
              {(
                [
                  { id: 'gallery', label: 'المعرض' },
                  { id: 'upload', label: 'رفع وضغط' },
                  { id: 'history', label: 'السجل' },
                  { id: 'settings', label: 'الإعدادات' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-3 py-1.5 whitespace-nowrap shrink-0 ${
                    tab === item.id ? 'font-bold text-zinc-950' : 'text-zinc-400'
                  }`}
                  style={tab === item.id ? { backgroundColor: accent } : undefined}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {isClientRoute ? (
            <ClientGalleryView
              gallery={gallery}
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              cartIds={cartIdsSet}
              onToggleCart={handleToggleCart}
              adminMode={false}
              onPlayVideo={(v, list) => {
                setLightboxVideo(v);
                setLightboxList(list);
              }}
              onNotify={notify}
            />
          ) : (
            <>
              {tab === 'gallery' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-[#121218] px-4 py-3">
                    <p className="text-xs text-zinc-400">
                      وضع الإدارة: استعرض الأعمال، فعّل التعديل لفرز التصنيفات، أو امسح المنتجات دفعة واحدة.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {gallery.videos.length > 0 && (
                        confirmClearAll ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleClearGallery}
                              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                            >
                              تأكيد حذف الكل ({gallery.videos.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearAll(false)}
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClearAll(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-900/70 bg-rose-950/30 px-3.5 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-950/60 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف جميع المنتجات</span>
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => setAdminEditMode((v) => !v)}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          adminEditMode
                            ? 'border-transparent font-bold text-zinc-950'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                        }`}
                        style={adminEditMode ? { backgroundColor: accent } : undefined}
                      >
                        {adminEditMode ? 'إنهاء وضع التعديل' : 'تعديل وترتيب المعرض'}
                      </button>
                    </div>
                  </div>

                  <ClientGalleryView
                    gallery={gallery}
                    activeCategory={activeCategory}
                    onSelectCategory={setActiveCategory}
                    cartIds={cartIdsSet}
                    onToggleCart={handleToggleCart}
                    adminMode={adminEditMode}
                    onPlayVideo={(v, list) => {
                      setLightboxVideo(v);
                      setLightboxList(list);
                    }}
                    onMoveCategory={handleMoveCategory}
                    onRenameVideo={handleRenameVideo}
                    onRemoveVideo={handleRemoveVideo}
                    onNotify={notify}
                  />
                </div>
              )}

              {tab === 'upload' && (
                <UploadWorkspace
                  categories={gallery.categories}
                  accent={accent}
                  ffmpegAvailable={serverInfo.ffmpegAvailable}
                  isVercel={serverInfo.isVercel}
                  onUploaded={(entry) => setHistory((prev) => [entry, ...prev])}
                  onVideoAdded={(video) =>
                    setGallery((prev) => (prev ? { ...prev, videos: [video, ...prev.videos] } : prev))
                  }
                  onNotify={notify}
                />
              )}

              {tab === 'history' && (
                <HistoryWorkspace
                  history={history}
                  galleryLinks={galleryLinksSet}
                  accent={accent}
                  onAddToGallery={handleAddHistoryToGallery}
                  onClearHistory={handleClearHistory}
                  onPlayExternal={(v) => {
                    setLightboxVideo(v);
                    setLightboxList([v]);
                  }}
                  onNotify={notify}
                />
              )}

              {tab === 'settings' && (
                <SettingsWorkspace
                  gallery={gallery}
                  clientGalleryUrl={clientGalleryUrl}
                  onSaveSettings={handleSaveSettings}
                  onClearGallery={handleClearGallery}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>

        <footer id="footer-contact" className="border-t border-zinc-800/80 bg-[#09090d]">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-zinc-300">{gallery.title}</span>
              <span aria-hidden="true">·</span>
              <span>{gallery.subtitle}</span>
            </div>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 transition-colors hover:text-white"
              >
                تواصل مباشر عبر واتساب
              </a>
            )}
          </div>
        </footer>
      </div>

      <GiftCartDrawer
        open={cartOpen}
        items={cartItems}
        whatsapp={gallery.whatsapp}
        accent={accent}
        onClose={() => setCartOpen(false)}
        onRemoveItem={(id) => setCartIdsList((prev) => prev.filter((x) => x !== id))}
        onClearCart={() => {
          setCartIdsList([]);
          notify('تم تفريغ صندوق الطلبات');
        }}
        onPlayItem={(video) => {
          setCartOpen(false);
          setLightboxVideo(video);
          setLightboxList(cartItems);
        }}
      />

      <VideoLightbox
        video={lightboxVideo}
        videos={lightboxList}
        categories={gallery.categories}
        whatsapp={gallery.whatsapp}
        accent={accent}
        cartIds={cartIdsSet}
        onToggleCart={handleToggleCart}
        onClose={() => setLightboxVideo(null)}
        onSelect={(v) => setLightboxVideo(v)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 rounded-xl border border-zinc-700 bg-[#14141c] px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
