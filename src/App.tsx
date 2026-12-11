import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, MessageCircle, Trash2 } from 'lucide-react';
import { ClientGalleryView } from './components/ClientGalleryView';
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
      document.title = gData.title || 'معرض الأعمال';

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
      document.title = updated.title || 'معرض الأعمال';
    }
  };

  const handleClearGallery = async () => {
    const res = await fetch('/api/gallery/clear', { method: 'POST' });
    if (res.ok) {
      setGallery((prev) => (prev ? { ...prev, videos: [] } : prev));
      setConfirmClearAll(false);
      notify('تم حذف جميع الفيديوهات من المعرض');
    }
  };

  const accent = gallery?.accent || '#22d3a7';
  const waHref = formatWhatsAppHref(gallery?.whatsapp || '', 'مرحبًا، أرغب في الاستفسار عن أعمال المونتاج');
  const clientGalleryUrl = `${window.location.origin}/g`;
  const galleryLinksSet = useMemo(
    () => new Set((gallery?.videos || []).map((v) => v.link)),
    [gallery?.videos],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-zinc-400">
        <p className="text-sm">جاري تحميل المعرض...</p>
      </div>
    );
  }

  if (error || !gallery) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#09090b] px-4 text-center">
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

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href={isClientRoute ? '/g' : '/'}
            onClick={(e) => {
              if (!isClientRoute) {
                e.preventDefault();
                setTab('gallery');
              }
            }}
            className="font-display text-lg font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0"
          >
            {gallery.title}
          </a>

          {isClientRoute ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
              <a href="#portfolio-grid" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
                الأعمال
              </a>
              <a href="#portfolio-grid" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
                التصنيفات
              </a>
              <a href="#footer-contact" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
                تواصل
              </a>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="أقسام الأداة">
              {(
                [
                  { id: 'gallery', label: 'معرض الأعمال' },
                  { id: 'upload', label: 'رفع وضغط' },
                  { id: 'history', label: 'سجل الروابط' },
                  { id: 'settings', label: 'إعدادات المعرض' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'text-white font-semibold'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                  style={tab === item.id ? { borderColor: accent } : undefined}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}

          <div className="flex items-center shrink-0">
            {isClientRoute ? (
              waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: accent }}
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>تواصل واتساب</span>
                </a>
              ) : (
                <a
                  href="#portfolio-grid"
                  className="inline-flex items-center rounded-lg px-4 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: accent }}
                >
                  استعراض الأعمال
                </a>
              )
            ) : (
              <a
                href="/g"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: accent }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>صفحة العميل</span>
              </a>
            )}
          </div>
        </div>

        {!isClientRoute && (
          <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-zinc-800/70 px-4 py-2.5 text-xs font-medium">
            {(
              [
                { id: 'gallery', label: 'معرض الأعمال' },
                { id: 'upload', label: 'رفع وضغط' },
                { id: 'history', label: 'سجل الروابط' },
                { id: 'settings', label: 'الإعدادات' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  tab === item.id ? 'text-zinc-950 font-semibold' : 'text-zinc-400'
                }`}
                style={tab === item.id ? { backgroundColor: accent } : undefined}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {isClientRoute ? (
          <ClientGalleryView
            gallery={gallery}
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
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#111114] px-4 py-3">
                  <p className="text-xs text-zinc-400">
                    وضع الاستوديو: يمكنك تشغيل الفيديوهات أو تفعيل وضع التعديل لتغيير التصنيفات والأسماء أو الحذف.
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
                          ? 'border-transparent text-zinc-950 font-semibold'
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

      <footer id="footer-contact" className="border-t border-zinc-800/80 bg-[#09090b]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-zinc-300">{gallery.title}</span>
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

      <VideoLightbox
        video={lightboxVideo}
        videos={lightboxList}
        categories={gallery.categories}
        whatsapp={gallery.whatsapp}
        accent={accent}
        onClose={() => setLightboxVideo(null)}
        onSelect={(v) => setLightboxVideo(v)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
