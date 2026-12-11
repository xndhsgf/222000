import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import type { GalleryCategory, GalleryData } from '../types';

interface SettingsWorkspaceProps {
  gallery: GalleryData;
  clientGalleryUrl: string;
  onSaveSettings: (patch: Partial<GalleryData>) => Promise<void>;
  onClearGallery: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const ACCENT_PRESETS = ['#f5b942', '#e11d48', '#8b5cf6', '#38bdf8', '#22d3a7'];

export const SettingsWorkspace: React.FC<SettingsWorkspaceProps> = ({
  gallery,
  clientGalleryUrl,
  onSaveSettings,
  onClearGallery,
  onNotify,
}) => {
  const [title, setTitle] = useState(gallery.title);
  const [subtitle, setSubtitle] = useState(gallery.subtitle);
  const [whatsapp, setWhatsapp] = useState(gallery.whatsapp);
  const [accent, setAccent] = useState(gallery.accent || '#22d3a7');
  const [categories, setCategories] = useState<GalleryCategory[]>(
    gallery.categories.filter((c) => c.id !== 'all'),
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setCategories((prev) => [
      ...prev,
      { id: `c${Date.now().toString(36)}`, name: trimmed },
    ]);
    setNewCategoryName('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        title: title.trim() || 'معرض الأعمال',
        subtitle: subtitle.trim(),
        whatsapp: whatsapp.trim(),
        accent,
        categories,
      });
      onNotify('تم حفظ إعدادات المعرض');
    } finally {
      setSaving(false);
    }
  };

  const copyClientUrl = async () => {
    try {
      await navigator.clipboard.writeText(clientGalleryUrl);
      setCopiedUrl(true);
      onNotify('تم نسخ رابط المعرض للعميل');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-zinc-800/90 bg-[#111114] p-6 sm:p-8 lg:col-span-8"
      >
        <div className="border-b border-zinc-800/80 pb-4">
          <h2 className="font-display text-xl font-bold text-zinc-100">إعدادات المعرض والهوية</h2>
          <p className="mt-1 text-sm text-zinc-400">
            تظهر هذه البيانات للعملاء في صفحة المعرض العامة وملف HTML المصدر.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">اسم الموقع / المعرض</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">رقم الواتساب (بالكود الدولي)</label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="00201027633072"
              dir="ltr"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none font-mono-num"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">الوصف الفرعي</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-zinc-600 focus:outline-none"
          />
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-zinc-300">اللون المميز</label>
          <div className="flex flex-wrap items-center gap-3">
            {ACCENT_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setAccent(color)}
                aria-label={`اختيار اللون ${color}`}
                className={`h-9 w-9 rounded-lg border-2 transition-transform ${
                  accent.toLowerCase() === color.toLowerCase()
                    ? 'scale-105 border-white'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950 p-1"
              aria-label="لون مخصص"
            />
            <span className="font-mono-num text-xs text-zinc-400">{accent}</span>
          </div>
        </div>

        <div className="space-y-3 border-t border-zinc-800/80 pt-5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">التصنيفات المخصصة</label>
            <span className="text-xs text-zinc-500">تصنيف «الكل» ثابت تلقائيًا</span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              placeholder="أضف تصنيفًا جديدًا (مثلاً: ريلز، إعلانات)..."
              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة</span>
            </button>
          </div>

          {categories.length > 0 && (
            <div className="divide-y divide-zinc-800/70 rounded-xl border border-zinc-800 bg-zinc-950/60">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      setCategories((prev) =>
                        prev.map((c) => (c.id === cat.id ? { ...c, name: e.target.value } : c)),
                      )
                    }
                    className="flex-1 bg-transparent text-sm text-zinc-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCategories((prev) => prev.filter((c) => c.id !== cat.id))}
                    className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                    aria-label="حذف التصنيف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accent }}
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </div>
      </form>

      <aside className="space-y-5 lg:col-span-4">
        <div className="space-y-4 rounded-2xl border border-zinc-800/90 bg-[#111114] p-6">
          <h3 className="font-display text-base font-bold text-zinc-100">مشاركة المعرض مع العميل</h3>
          <p className="text-xs leading-relaxed text-zinc-400">
            يفتح هذا الرابط صفحة المعرض النظيفة للعملاء بدون لوحة التحكم أو أدوات الرفع.
          </p>

          <div
            dir="ltr"
            className="truncate rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 font-mono-num text-xs text-zinc-300"
          >
            {clientGalleryUrl}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyClientUrl}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap"
            >
              {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>نسخ الرابط</span>
            </button>

            <a
              href="/g"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap"
              style={{ backgroundColor: accent }}
            >
              <ExternalLink className="h-4 w-4" />
              <span>فتح صفحة العميل</span>
            </a>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-zinc-800/90 bg-[#111114] p-6">
          <h3 className="font-display text-base font-bold text-zinc-100">تصدير صفحة مستقلة</h3>
          <p className="text-xs leading-relaxed text-zinc-400">
            تنزيل ملف HTML واحد يحتوي على كامل بيانات المعرض والفيديوهات لرفعه أو إرساله مباشرة.
          </p>
          <a
            href="/api/gallery/export"
            download="gallery.html"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
          >
            <Download className="h-4 w-4" />
            <span>تحميل gallery.html</span>
          </a>
        </div>

        <div className="space-y-3 rounded-2xl border border-rose-900/50 bg-[#111114] p-6">
          <h3 className="font-display text-base font-bold text-rose-300">إدارة محتوى المعرض</h3>
          <p className="text-xs leading-relaxed text-zinc-400">
            حذف جميع الفيديوهات والمنتجات الحالية ({gallery.videos.length}) لتبدأ بتعبئة المعرض من جديد.
          </p>
          {confirmClearAll ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={clearingAll}
                onClick={async () => {
                  setClearingAll(true);
                  try {
                    await onClearGallery();
                    setConfirmClearAll(false);
                  } finally {
                    setClearingAll(false);
                  }
                }}
                className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {clearingAll ? 'جاري الحذف...' : 'تأكيد حذف الكل نهائيًا'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={gallery.videos.length === 0}
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-900/70 bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-950/60 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              <span>حذف جميع الفيديوهات ({gallery.videos.length})</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
