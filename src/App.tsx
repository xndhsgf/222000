import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  ExternalLink,
  GitBranch,
  Layers,
  Loader2,
  Menu,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { ClientGalleryView } from './components/ClientGalleryView';
import { CodeSyncModal } from './components/CodeSyncModal';
import { GiftCartDrawer } from './components/GiftCartDrawer';
import { HistoryWorkspace } from './components/HistoryWorkspace';
import { SettingsWorkspace } from './components/SettingsWorkspace';
import { UploadWorkspace } from './components/UploadWorkspace';
import { VideoLightbox } from './components/VideoLightbox';
import type {
  GalleryData,
  GalleryMeta,
  GalleryVideo,
  GitHubPushResult,
  GitHubSyncStatus,
  HistoryEntry,
  ServerInfo,
} from './types';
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
  const [codeModalOpen, setCodeModalOpen] = useState<boolean>(false);
  const [sessionChangeCount, setSessionChangeCount] = useState<number>(0);
  const [sessionSyncBannerOpen, setSessionSyncBannerOpen] = useState<boolean>(false);
  const [lastSessionChangeNote, setLastSessionChangeNote] = useState<string>('');
  const [remoteUpdateAvailable, setRemoteUpdateAvailable] = useState<GalleryMeta | null>(null);
  const [refreshingRemote, setRefreshingRemote] = useState<boolean>(false);
  const [githubStatus, setGithubStatus] = useState<GitHubSyncStatus | null>(null);
  const [pushingGitHub, setPushingGitHub] = useState<boolean>(false);
  const [autoPushGitHub, setAutoPushGitHub] = useState<boolean>(() => {
    try {
      return localStorage.getItem('auto_push_github') === 'true';
    } catch {
      return false;
    }
  });
  const knownVersionRef = useRef<number>(0);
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

  const handleToggleAutoPush = useCallback(
    (enabled: boolean) => {
      setAutoPushGitHub(enabled);
      try {
        localStorage.setItem('auto_push_github', String(enabled));
      } catch {}
      notify(enabled ? 'تم تفعيل الرفع التلقائي على GitHub' : 'تم إيقاف الرفع التلقائي');
    },
    [notify],
  );

  const refreshGitHubStatus = useCallback(async () => {
    if (isClientRoute) return null;
    try {
      const res = await fetch('/api/github/status');
      if (res.ok) {
        const st = (await res.json()) as GitHubSyncStatus;
        setGithubStatus(st);
        return st;
      }
    } catch {}
    return null;
  }, [isClientRoute]);

  const handlePushGitHub = useCallback(async () => {
    setPushingGitHub(true);
    try {
      const res = await fetch('/api/github/push', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as Partial<GitHubPushResult> & {
        error?: string;
        needsSetup?: boolean;
      };
      if (!res.ok) {
        if (data.needsSetup) {
          setCodeModalOpen(true);
        }
        throw new Error(data.error || 'تعذر رفع التحديث إلى GitHub');
      }
      setSessionChangeCount(0);
      setSessionSyncBannerOpen(false);
      await refreshGitHubStatus();
      notify(`تم رفع التحديث إلى ${data.repo || 'GitHub'} بنجاح`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر رفع التحديث إلى GitHub');
    } finally {
      setPushingGitHub(false);
    }
  }, [notify, refreshGitHubStatus]);

  const broadcastSync = useCallback((version: number) => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('ahmed_gallery_sync');
        ch.postMessage({ type: 'gallery-updated', version });
        ch.close();
      }
    } catch {}
  }, []);

  const notifyMutation = useCallback(
    async (note: string, triggerAutoPush = true) => {
      setSessionChangeCount((c) => c + 1);
      setLastSessionChangeNote(note);
      setSessionSyncBannerOpen(true);
      try {
        const res = await fetch('/api/gallery/meta');
        if (res.ok) {
          const meta = (await res.json()) as GalleryMeta;
          knownVersionRef.current = meta.version;
          broadcastSync(meta.version);
        } else {
          const fallbackVersion = Date.now();
          knownVersionRef.current = fallbackVersion;
          broadcastSync(fallbackVersion);
        }
      } catch {
        const fallbackVersion = Date.now();
        knownVersionRef.current = fallbackVersion;
        broadcastSync(fallbackVersion);
      }

      const st = await refreshGitHubStatus();
      if (triggerAutoPush && autoPushGitHub && st?.configured) {
        await handlePushGitHub();
      }
    },
    [autoPushGitHub, broadcastSync, handlePushGitHub, refreshGitHubStatus],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [gRes, infoRes, metaRes, hRes, ghRes] = await Promise.all([
        fetch('/api/gallery'),
        fetch('/api/info'),
        fetch('/api/gallery/meta'),
        isClientRoute ? Promise.resolve(null) : fetch('/api/history'),
        isClientRoute ? Promise.resolve(null) : fetch('/api/github/status'),
      ]);
      if (!gRes.ok) throw new Error('تعذر تحميل بيانات المعرض');
      const gData = (await gRes.json()) as GalleryData;
      setGallery(gData);
      document.title = gData.title || 'موقع ديزاين أحمد';

      if (infoRes.ok) {
        setServerInfo((await infoRes.json()) as ServerInfo);
      }
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as GalleryMeta;
        knownVersionRef.current = meta.version;
      }
      if (hRes && hRes.ok) {
        setHistory((await hRes.json()) as HistoryEntry[]);
      }
      if (ghRes && ghRes.ok) {
        setGithubStatus((await ghRes.json()) as GitHubSyncStatus);
      }
      setRemoteUpdateAvailable(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ في الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, [isClientRoute]);

  const refreshGalleryNow = useCallback(async () => {
    setRefreshingRemote(true);
    try {
      const [gRes, metaRes] = await Promise.all([
        fetch('/api/gallery'),
        fetch('/api/gallery/meta'),
      ]);
      if (gRes.ok) {
        const gData = (await gRes.json()) as GalleryData;
        setGallery(gData);
        document.title = gData.title || 'موقع ديزاين أحمد';
      }
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as GalleryMeta;
        knownVersionRef.current = meta.version;
      }
      setRemoteUpdateAvailable(null);
      notify('تم تحديث المعرض بأحدث التغييرات');
    } finally {
      setRefreshingRemote(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const checkForUpdates = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/gallery/meta');
        if (!res.ok) return;
        const meta = (await res.json()) as GalleryMeta;
        if (knownVersionRef.current > 0 && meta.version > knownVersionRef.current) {
          setRemoteUpdateAvailable(meta);
        }
      } catch {}
    };

    const timer = window.setInterval(checkForUpdates, 12000);
    window.addEventListener('focus', checkForUpdates);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('ahmed_gallery_sync');
        channel.onmessage = (ev) => {
          const nextVer = Number(ev.data?.version || 0);
          if (nextVer > knownVersionRef.current) {
            checkForUpdates();
          }
        };
      }
    } catch {}

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkForUpdates);
      try {
        channel?.close();
      } catch {}
    };
  }, []);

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
      notifyMutation('تم تعديل تصنيف فيديو');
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
      notifyMutation(`تم تعديل اسم: ${name}`);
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
      notifyMutation('تم حذف فيديو من المعرض');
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
      notifyMutation(`تمت إضافة فيديو: ${added.name}`);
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
      notifyMutation('تم تحديث إعدادات وتصنيفات المعرض');
    }
  };

  const handleClearGallery = async () => {
    const res = await fetch('/api/gallery/clear', { method: 'POST' });
    if (res.ok) {
      setGallery((prev) => (prev ? { ...prev, videos: [] } : prev));
      setCartIdsList([]);
      setConfirmClearAll(false);
      notify('تم حذف جميع الفيديوهات من المعرض');
      notifyMutation('تم تفريغ المعرض');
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
          {remoteUpdateAvailable && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-[#16151c] px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <RefreshCw className="h-4 w-4 shrink-0" style={{ color: accent }} />
                <p className="text-xs font-medium text-zinc-100 truncate">
                  يوجد تحديث جديد متاح في المعرض ({remoteUpdateAvailable.lastChangeNote} ·{' '}
                  <span className="font-mono-num">{remoteUpdateAvailable.count}</span> فيديو)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={refreshGalleryNow}
                  disabled={refreshingRemote}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  style={{ backgroundColor: accent }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingRemote ? 'animate-spin' : ''}`} />
                  <span>تحديث العرض الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRemoteUpdateAvailable(null)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                  aria-label="إغلاق تنبيه التحديث"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {!isClientRoute && sessionSyncBannerOpen && sessionChangeCount > 0 && tab !== 'upload' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-[#16151c] px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <GitBranch className="h-4 w-4 shrink-0" style={{ color: accent }} />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-100 truncate">
                    تم تعديل الكود بـ <span className="font-mono-num">{sessionChangeCount}</span> تغييرات جديدة ({lastSessionChangeNote}) — هل تريد رفع التحديث على GitHub؟
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    تم تحديث <span dir="ltr" className="font-mono-num text-amber-300">data/gallery.json</span> و{' '}
                    <span dir="ltr" className="font-mono-num text-amber-300">api/[...all].ts</span> تلقائيًا.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {githubStatus?.configured ? (
                  <button
                    type="button"
                    disabled={pushingGitHub}
                    onClick={handlePushGitHub}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                    style={{ backgroundColor: accent }}
                  >
                    {pushingGitHub ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="h-3.5 w-3.5" />
                    )}
                    <span>{pushingGitHub ? 'جاري الرفع...' : 'نعم، ارفع التحديث الآن'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCodeModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: accent }}
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>نعم، رفع التحديث / عرض الأكواد</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCodeModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500 whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>التفاصيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSessionSyncBannerOpen(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                  aria-label="إخفاء الشريط"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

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
                      وضع الإدارة: استعرض الأعمال، فعّل التعديل لفرز التصنيفات، أو استعرض تحديثات الأكواد.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCodeModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <Code2 className="h-3.5 w-3.5" style={{ color: accent }} />
                        <span>
                          تحديث الأكواد{sessionChangeCount > 0 ? ` (${sessionChangeCount})` : ''}
                        </span>
                      </button>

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
                  githubStatus={githubStatus}
                  pushingGitHub={pushingGitHub}
                  autoPushGitHub={autoPushGitHub}
                  onToggleAutoPush={handleToggleAutoPush}
                  onPushGitHub={handlePushGitHub}
                  onUploaded={(entry) => setHistory((prev) => [entry, ...prev])}
                  onVideoAdded={(video) => {
                    setGallery((prev) => (prev ? { ...prev, videos: [video, ...prev.videos] } : prev));
                    notifyMutation(`تمت إضافة فيديو: ${video.name}`, false);
                  }}
                  onBatchCompleted={() => {
                    if (autoPushGitHub && githubStatus?.configured) {
                      handlePushGitHub();
                    }
                  }}
                  onOpenGallery={() => setTab('gallery')}
                  onOpenCodeSync={() => setCodeModalOpen(true)}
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

      <CodeSyncModal
        open={codeModalOpen}
        accent={accent}
        githubStatus={githubStatus}
        pushingGitHub={pushingGitHub}
        autoPushGitHub={autoPushGitHub}
        onToggleAutoPush={handleToggleAutoPush}
        onPushGitHub={handlePushGitHub}
        onClose={() => setCodeModalOpen(false)}
        onNotify={notify}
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
