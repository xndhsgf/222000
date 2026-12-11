import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn, execSync } from 'child_process';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const TMP_DIR = path.join(ROOT, 'tmp');
const GALLERY_FILE = path.join(DATA_DIR, 'gallery.json');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const SEED_GALLERY = path.join(ROOT, 'public/assets/aistudio/gallery_779d3e35.json');
const SEED_HISTORY = path.join(ROOT, 'public/assets/aistudio/history_7aae1c25.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

if (!fs.existsSync(GALLERY_FILE) && fs.existsSync(SEED_GALLERY)) {
  fs.copyFileSync(SEED_GALLERY, GALLERY_FILE);
}
if (!fs.existsSync(HISTORY_FILE) && fs.existsSync(SEED_HISTORY)) {
  fs.copyFileSync(SEED_HISTORY, HISTORY_FILE);
}

interface GalleryCategory {
  id: string;
  name: string;
}

interface GalleryVideo {
  id: string;
  name: string;
  link: string;
  size: number;
  category: string;
  date: string;
}

interface GalleryData {
  title: string;
  subtitle: string;
  whatsapp: string;
  accent: string;
  categories: GalleryCategory[];
  videos: GalleryVideo[];
}

const DEFAULT_GALLERY: GalleryData = {
  title: 'موقع ديزاين أحمد',
  subtitle: 'معرض أعمالي — فيديوهات ومونتاج',
  whatsapp: '0021027633072',
  accent: '#22d3a7',
  categories: [{ id: 'all', name: 'الكل' }],
  videos: [],
};

function readJSON<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(file: string, data: unknown) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function readGallery(): GalleryData {
  const g = readJSON<GalleryData>(GALLERY_FILE, structuredClone(DEFAULT_GALLERY));
  if (!Array.isArray(g.categories) || !g.categories.length) {
    g.categories = [{ id: 'all', name: 'الكل' }];
  }
  if (!Array.isArray(g.videos)) {
    g.videos = [];
  }
  return g;
}

function writeGallery(g: unknown) {
  writeJSON(GALLERY_FILE, g);
}

function readHistory() {
  return readJSON<Array<{ id: string; name: string; size: number; link: string; date: string }>>(HISTORY_FILE, []);
}

function writeHistory(list: unknown[]) {
  writeJSON(HISTORY_FILE, list.slice(0, 500));
}

function hasFfmpeg(): boolean {
  try {
    execSync('which ffmpeg', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const FFMPEG_OK = hasFfmpeg();

function runFfmpeg(input: string, output: string, maxw: number, crf: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      input,
      '-vf',
      `scale='min(iw,${maxw})':-2`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
      output,
    ];
    const p = spawn('ffmpeg', args);
    let err = '';
    p.stderr.on('data', (d) => {
      err += d.toString();
    });
    p.on('error', (e) => reject(new Error('ffmpeg غير متاح: ' + e.message)));
    p.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error('فشل الضغط: ' + (err.slice(-300) || `كود ${code}`)));
    });
  });
}

async function uploadToCatbox(buf: Buffer, filename: string, mime: string, userhash: string) {
  const fd = new FormData();
  fd.append('reqtype', 'fileupload');
  if (userhash) fd.append('userhash', userhash);
  fd.append('fileToUpload', new Blob([new Uint8Array(buf)], { type: mime || 'application/octet-stream' }), filename);

  const r = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: fd,
    headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64)' },
  });

  const text = (await r.text()).trim();
  if (!r.ok || !/^https?:\/\//.test(text)) {
    if (/not signed in|invalid userhash|userhash/i.test(text)) {
      throw new Error('كود الحساب (userhash) غير صحيح أو منتهي. امسحه من إعدادات الرفع أو استخدم كودًا جديدًا.');
    }
    throw new Error(text || `فشل الرفع، كود ${r.status}`);
  }
  return text;
}

function buildStandaloneGalleryHtml(data: ReturnType<typeof readGallery>) {
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
  const waDigits = (data.whatsapp || '').replace(/[^\d]/g, '');
  const waHref = waDigits ? `https://wa.me/${waDigits}` : '';
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${data.title}</title>
<style>
  :root { --accent: ${data.accent || '#22d3a7'}; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif; background: #09090b; color: #f4f4f5; }
  .wrap { max-width: 1200px; margin: 0 auto; padding: 32px 20px 64px; }
  header { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; border-bottom: 1px solid #27272a; padding-bottom: 24px; margin-bottom: 24px; }
  h1 { margin: 0 0 6px; font-size: 28px; }
  p.sub { margin: 0; color: #a1a1aa; font-size: 15px; }
  .wa { display: inline-block; background: var(--accent); color: #052e23; text-decoration: none; font-weight: 700; padding: 10px 20px; border-radius: 10px; }
  .cats { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
  .cat { background: #18181b; color: #d4d4d8; border: 1px solid #27272a; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-size: 14px; }
  .cat.active { background: var(--accent); color: #052e23; border-color: var(--accent); font-weight: 700; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
  .card { background: #111114; border: 1px solid #27272a; border-radius: 12px; overflow: hidden; cursor: pointer; }
  .card video { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; background: #000; }
  .meta { padding: 12px 14px; font-size: 13px; color: #a1a1aa; display: flex; justify-content: space-between; gap: 8px; }
  .title { color: #f4f4f5; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .modal { position: fixed; inset: 0; background: rgba(0,0,0,0.88); display: none; align-items: center; justify-content: center; padding: 20px; z-index: 50; }
  .modal.open { display: flex; }
  .modal video { max-width: 960px; width: 100%; max-height: 82vh; border-radius: 12px; background: #000; }
  .close { position: fixed; top: 20px; left: 20px; background: #18181b; color: #fff; border: 1px solid #3f3f46; padding: 8px 14px; border-radius: 8px; cursor: pointer; font-size: 14px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div><h1>${data.title}</h1><p class="sub">${data.subtitle}</p></div>
    ${waHref ? `<a class="wa" href="${waHref}" target="_blank" rel="noopener">تواصل واتساب</a>` : ''}
  </header>
  <div id="cats" class="cats"></div>
  <div id="grid" class="grid"></div>
</div>
<div id="modal" class="modal" onclick="closeModal(event)">
  <button class="close" onclick="closeModal()">إغلاق</button>
  <video id="player" controls playsinline></video>
</div>
<script>
const DATA = ${safeJson};
let activeCat = 'all';
const catsEl = document.getElementById('cats');
const gridEl = document.getElementById('grid');
const modal = document.getElementById('modal');
const player = document.getElementById('player');
function render() {
  catsEl.innerHTML = DATA.categories.map(c => '<button class="cat '+(c.id===activeCat?'active':'')+'" onclick="setCat(\\''+c.id+'\\')">'+c.name+'</button>').join('');
  const list = activeCat === 'all' ? DATA.videos : DATA.videos.filter(v => v.category === activeCat);
  gridEl.innerHTML = list.map(v => '<div class="card" onclick="openVideo(\\''+v.link+'\\')"><video src="'+v.link+'" preload="metadata" muted playsinline></video><div class="meta"><span class="title">'+v.name+'</span></div></div>').join('');
}
function setCat(id){ activeCat = id; render(); }
function openVideo(src){ player.src = src; modal.classList.add('open'); player.play(); }
function closeModal(e){ if(!e || e.target===modal || e.target.classList.contains('close')){ player.pause(); player.src=''; modal.classList.remove('open'); } }
render();
</script>
</body>
</html>`;
}

async function createServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, t: Date.now(), ffmpegAvailable: FFMPEG_OK });
  });

  app.get('/api/info', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = req.headers.host || `localhost:${PORT}`;
    const appUrl = process.env.APP_URL || `${proto}://${host}`;
    res.json({ ffmpegAvailable: FFMPEG_OK, appUrl });
  });

  app.get('/api/gallery', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(readGallery());
  });

  app.post('/api/gallery', express.json({ limit: '1mb' }), (req, res) => {
    const patch = req.body || {};
    const g = readGallery();
    if (typeof patch.title === 'string') g.title = patch.title.slice(0, 120);
    if (typeof patch.subtitle === 'string') g.subtitle = patch.subtitle.slice(0, 240);
    if (typeof patch.whatsapp === 'string') g.whatsapp = patch.whatsapp.replace(/[^\d+]/g, '').slice(0, 20);
    if (typeof patch.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.accent)) g.accent = patch.accent;
    if (Array.isArray(patch.categories)) {
      const cleaned = patch.categories
        .filter((c: { id?: string; name?: string }) => c && typeof c.name === 'string' && c.name.trim() && c.id !== 'all')
        .map((c: { id?: string; name: string }, i: number) => ({
          id: c.id && String(c.id) !== 'all' ? String(c.id) : `c${i}${Date.now().toString(36)}`,
          name: c.name.trim().slice(0, 60),
        }));
      g.categories = [{ id: 'all', name: 'الكل' }, ...cleaned];
      const valid = new Set(g.categories.map((c) => c.id));
      g.videos.forEach((v: { category: string }) => {
        if (!valid.has(v.category)) v.category = 'all';
      });
    }
    writeGallery(g);
    res.json(g);
  });

  app.post('/api/gallery/add', express.json({ limit: '512kb' }), (req, res) => {
    const body = req.body || {};
    if (!body.link || !/^https?:\/\//.test(body.link)) {
      return res.status(400).json({ error: 'رابط غير صالح.' });
    }
    const g = readGallery();
    const valid = new Set(g.categories.map((c) => c.id));
    const video = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(body.name || 'فيديو').slice(0, 160),
      link: String(body.link),
      size: Number(body.size) || 0,
      category: valid.has(body.category) ? body.category : 'all',
      date: new Date().toISOString(),
    };
    g.videos.unshift(video);
    writeGallery(g);
    res.json(video);
  });

  app.post('/api/gallery/update', express.json({ limit: '128kb' }), (req, res) => {
    const body = req.body || {};
    const g = readGallery();
    const v = g.videos.find((x: { id: string }) => x.id === body.id) as
      | { id: string; name: string; category: string }
      | undefined;
    if (!v) return res.status(404).json({ error: 'الفيديو غير موجود.' });
    if (typeof body.name === 'string' && body.name.trim()) {
      v.name = body.name.trim().slice(0, 160);
    }
    if (typeof body.category === 'string' && g.categories.some((c) => c.id === body.category)) {
      v.category = body.category;
    }
    writeGallery(g);
    res.json(v);
  });

  app.post('/api/gallery/remove', express.json({ limit: '64kb' }), (req, res) => {
    const body = req.body || {};
    const g = readGallery();
    g.videos = g.videos.filter((v: { id: string }) => v.id !== body.id);
    writeGallery(g);
    res.json({ ok: true });
  });

  app.post('/api/gallery/move', express.json({ limit: '64kb' }), (req, res) => {
    const body = req.body || {};
    const g = readGallery();
    const v = g.videos.find((x: { id: string }) => x.id === body.id) as { category: string } | undefined;
    if (v && g.categories.some((c) => c.id === body.category)) {
      v.category = body.category;
    }
    writeGallery(g);
    res.json({ ok: true });
  });

  app.get('/api/gallery/export', (_req, res) => {
    const html = buildStandaloneGalleryHtml(readGallery());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="gallery.html"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
  });

  app.get('/api/history', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(readHistory());
  });

  app.post('/api/history/clear', (_req, res) => {
    writeHistory([]);
    res.json({ ok: true });
  });

  app.post(
    '/api/upload',
    express.raw({ type: '*/*', limit: '200mb' }),
    async (req, res) => {
      try {
        const name = decodeURIComponent(String(req.query.name || 'video.mp4'));
        const mime = String(req.query.type || 'application/octet-stream');
        const userhash = String(req.query.userhash || '').trim();
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (!buf.length) return res.status(400).json({ error: 'الملف فارغ.' });

        const link = await uploadToCatbox(buf, name, mime, userhash);
        const entry = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name,
          size: buf.length,
          link,
          date: new Date().toISOString(),
        };
        const history = readHistory();
        history.unshift(entry);
        writeHistory(history);
        res.json(entry);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'فشل الرفع.';
        res.status(500).json({ error: msg });
      }
    },
  );

  app.post(
    '/api/compress',
    express.raw({ type: '*/*', limit: '200mb' }),
    async (req, res) => {
      if (!FFMPEG_OK) {
        return res.status(400).json({ error: 'أداة ffmpeg غير متاحة على الخادم.' });
      }
      const maxw = Math.min(1920, Math.max(320, parseInt(String(req.query.maxw || '1280'), 10) || 1280));
      const crf = Math.min(35, Math.max(16, parseInt(String(req.query.crf || '26'), 10) || 26));
      const name = decodeURIComponent(String(req.query.name || 'video.mp4'));
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) return res.status(400).json({ error: 'الملف فارغ.' });

      const id = crypto.randomBytes(6).toString('hex');
      const inFile = path.join(TMP_DIR, `${id}-in${path.extname(name) || '.mp4'}`);
      const outFile = path.join(TMP_DIR, `${id}-out.mp4`);
      fs.writeFileSync(inFile, buf);
      try {
        await runFfmpeg(inFile, outFile, maxw, crf);
        const out = fs.readFileSync(outFile);
        const useOut = out.length > 0 && out.length < buf.length;
        const data = useOut ? out : buf;
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(data.length));
        res.setHeader('X-Original-Size', String(buf.length));
        res.setHeader('X-New-Size', String(data.length));
        res.setHeader('Cache-Control', 'no-store');
        res.send(data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'فشل الضغط.';
        res.status(500).json({ error: msg });
      } finally {
        try { fs.unlinkSync(inFile); } catch {}
        try { fs.unlinkSync(outFile); } catch {}
      }
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
