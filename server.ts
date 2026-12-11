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
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const TMP_DIR = path.join(ROOT, 'tmp');
const GALLERY_FILE = path.join(DATA_DIR, 'gallery.json');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const SEED_GALLERY = path.join(ROOT, 'public/assets/aistudio/gallery_779d3e35.json');
const SEED_HISTORY = path.join(ROOT, 'public/assets/aistudio/history_7aae1c25.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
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

function getRequestBaseUrl(req: express.Request): string {
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host;
  if (host) {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  return `http://localhost:${PORT}`;
}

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
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });

  const text = (await r.text()).trim();
  if (!r.ok || !/^https?:\/\//.test(text)) {
    throw new Error(text || `فشل الرفع، كود ${r.status}`);
  }
  return text;
}

function saveLocalUpload(filePathOrBuffer: string | Buffer, originalName: string, baseUrl: string) {
  const ext = path.extname(originalName).toLowerCase() || '.mp4';
  const safeExt = /\.(mp4|mov|webm|mkv|m4v)$/.test(ext) ? ext : '.mp4';
  const storedName = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}${safeExt}`;
  const destPath = path.join(UPLOADS_DIR, storedName);
  if (Buffer.isBuffer(filePathOrBuffer)) {
    fs.writeFileSync(destPath, filePathOrBuffer);
  } else {
    fs.copyFileSync(filePathOrBuffer, destPath);
  }
  const size = fs.statSync(destPath).size;
  return {
    link: `${baseUrl}/uploads/${storedName}`,
    size,
  };
}

function buildStandaloneGalleryHtml(data: GalleryData) {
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

  // Serve locally hosted uploaded videos with Range/seeking support
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', acceptRanges: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, t: Date.now(), ffmpegAvailable: FFMPEG_OK });
  });

  app.get('/api/info', (req, res) => {
    res.json({ ffmpegAvailable: FFMPEG_OK, appUrl: getRequestBaseUrl(req) });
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
      g.videos.forEach((v) => {
        if (!valid.has(v.category)) v.category = 'all';
      });
    }
    writeGallery(g);
    res.json(g);
  });

  app.post('/api/gallery/add', express.json({ limit: '512kb' }), (req, res) => {
    const body = req.body || {};
    if (!body.link || (!/^https?:\/\//.test(body.link) && !body.link.startsWith('/uploads/'))) {
      return res.status(400).json({ error: 'رابط غير صالح.' });
    }
    const g = readGallery();
    const valid = new Set(g.categories.map((c) => c.id));
    const video: GalleryVideo = {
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
    const v = g.videos.find((x) => x.id === body.id);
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
    g.videos = g.videos.filter((v) => v.id !== body.id);
    writeGallery(g);
    res.json({ ok: true });
  });

  app.post('/api/gallery/clear', (_req, res) => {
    const g = readGallery();
    g.videos = [];
    writeGallery(g);
    res.json({ ok: true });
  });

  app.post('/api/gallery/move', express.json({ limit: '64kb' }), (req, res) => {
    const body = req.body || {};
    const g = readGallery();
    const v = g.videos.find((x) => x.id === body.id);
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

  // Chunked upload receiver (bypasses Cloud Run 32MB request body limit)
  app.post(
    '/api/upload/chunk',
    express.raw({ type: '*/*', limit: '16mb' }),
    (req, res) => {
      try {
        const uploadId = String(req.query.uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const index = Number(req.query.index);
        if (!uploadId || !Number.isInteger(index) || index < 0) {
          return res.status(400).json({ error: 'بيانات الجزء غير صالحة.' });
        }
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const chunkFile = path.join(TMP_DIR, `chunk-${uploadId}-${index}`);
        fs.writeFileSync(chunkFile, buf);
        res.json({ ok: true, index, received: buf.length });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'تعذر حفظ جزء الملف.' });
      }
    },
  );

  // Assemble chunks -> optional FFmpeg compression -> Catbox (if requested with userhash) or direct server hosting
  app.post('/api/upload/complete', express.json({ limit: '64kb' }), async (req, res) => {
    const {
      uploadId,
      totalChunks,
      name = 'video.mp4',
      mime = 'video/mp4',
      compress = true,
      maxw = 1280,
      crf = 26,
      hostMode = 'auto',
      userhash = '',
    } = req.body || {};

    const cleanId = String(uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const count = Number(totalChunks);
    if (!cleanId || !Number.isInteger(count) || count <= 0 || count > 200) {
      return res.status(400).json({ error: 'بيانات التجميع غير صالحة.' });
    }

    const rawPath = path.join(TMP_DIR, `raw-${cleanId}${path.extname(String(name)) || '.mp4'}`);
    const outPath = path.join(TMP_DIR, `comp-${cleanId}.mp4`);

    try {
      const writeStream = fs.createWriteStream(rawPath);
      for (let i = 0; i < count; i++) {
        const chunkFile = path.join(TMP_DIR, `chunk-${cleanId}-${i}`);
        if (!fs.existsSync(chunkFile)) {
          writeStream.close();
          throw new Error(`الجزء رقم ${i + 1} مفقود، يرجى إعادة المحاولة.`);
        }
        const chunkData = fs.readFileSync(chunkFile);
        writeStream.write(chunkData);
        try { fs.unlinkSync(chunkFile); } catch {}
      }
      await new Promise<void>((resolve, reject) => {
        writeStream.end(() => resolve());
        writeStream.on('error', reject);
      });

      const originalSize = fs.statSync(rawPath).size;
      if (originalSize === 0) {
        throw new Error('الملف فارغ.');
      }

      let finalFilePath = rawPath;
      let finalSize = originalSize;

      if (compress && FFMPEG_OK) {
        const clampedMaxW = Math.min(1920, Math.max(320, Number(maxw) || 1280));
        const clampedCrf = Math.min(35, Math.max(16, Number(crf) || 26));
        await runFfmpeg(rawPath, outPath, clampedMaxW, clampedCrf);
        if (fs.existsSync(outPath)) {
          const compSize = fs.statSync(outPath).size;
          if (compSize > 0 && compSize < originalSize) {
            finalFilePath = outPath;
            finalSize = compSize;
          }
        }
      }

      const baseUrl = getRequestBaseUrl(req);
      let link = '';
      let hostedOn = 'server';

      if (hostMode === 'catbox' && String(userhash).trim()) {
        try {
          const buf = fs.readFileSync(finalFilePath);
          link = await uploadToCatbox(buf, String(name), String(mime), String(userhash).trim());
          hostedOn = 'catbox';
        } catch {
          const saved = saveLocalUpload(finalFilePath, String(name), baseUrl);
          link = saved.link;
          finalSize = saved.size;
          hostedOn = 'server-fallback';
        }
      } else {
        const saved = saveLocalUpload(finalFilePath, String(name), baseUrl);
        link = saved.link;
        finalSize = saved.size;
      }

      const entry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: String(name),
        size: finalSize,
        originalSize,
        link,
        host: hostedOn,
        date: new Date().toISOString(),
      };
      const history = readHistory();
      history.unshift({
        id: entry.id,
        name: entry.name,
        size: entry.size,
        link: entry.link,
        date: entry.date,
      });
      writeHistory(history);

      res.json(entry);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'فشلت معالجة الفيديو.' });
    } finally {
      try { fs.unlinkSync(rawPath); } catch {}
      try { fs.unlinkSync(outPath); } catch {}
      for (let i = 0; i < count; i++) {
        try { fs.unlinkSync(path.join(TMP_DIR, `chunk-${cleanId}-${i}`)); } catch {}
      }
    }
  });

  // Direct single-request fallback with automatic local hosting if Catbox blocks Cloud IP
  app.post(
    '/api/upload',
    express.raw({ type: '*/*', limit: '30mb' }),
    async (req, res) => {
      try {
        const name = decodeURIComponent(String(req.query.name || 'video.mp4'));
        const mime = String(req.query.type || 'application/octet-stream');
        const userhash = String(req.query.userhash || '').trim();
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (!buf.length) return res.status(400).json({ error: 'الملف فارغ.' });

        let link = '';
        if (userhash) {
          try {
            link = await uploadToCatbox(buf, name, mime, userhash);
          } catch {
            link = saveLocalUpload(buf, name, getRequestBaseUrl(req)).link;
          }
        } else {
          link = saveLocalUpload(buf, name, getRequestBaseUrl(req)).link;
        }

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
