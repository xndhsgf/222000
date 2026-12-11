const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

const PORT = 4599;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const HISTORY = path.join(ROOT, 'history.json');
const GALLERY = path.join(ROOT, 'gallery.json');
const CLOUDFLARED = path.join(ROOT, 'cloudflared.exe');
const MAX_BYTES = 200 * 1024 * 1024;

const LOCAL_TOKEN = crypto.randomBytes(24).toString('hex');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8'
};

const DEFAULT_GALLERY = {
  title: 'موقع ديزاين أحمد',
  subtitle: 'معرض أعمالي — فيديوهات ومونتاج',
  whatsapp: '',
  accent: '#22d3a7',
  categories: [
    { id: 'all', name: 'الكل' }
  ],
  videos: []
};

// ---------- helpers ----------
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}
function readHistory() { return readJSON(HISTORY, []); }
function writeHistory(list) { writeJSON(HISTORY, list.slice(0, 500)); }
function readGallery() {
  const g = readJSON(GALLERY, null) || JSON.parse(JSON.stringify(DEFAULT_GALLERY));
  if (!Array.isArray(g.categories) || !g.categories.length) g.categories = [{ id: 'all', name: 'الكل' }];
  if (!Array.isArray(g.videos)) g.videos = [];
  return g;
}
function writeGallery(g) { writeJSON(GALLERY, g); }

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function logLine(msg) {
  try {
    fs.appendFileSync(path.join(ROOT, 'server.log'), `${new Date().toISOString()} ${msg}\n`);
  } catch {}
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('حجم البيانات أكبر من المسموح.'), { code: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function uploadToCatbox(buf, filename, mime, userhash) {
  const fd = new FormData();
  fd.append('reqtype', 'fileupload');
  if (userhash) fd.append('userhash', userhash);
  fd.append('fileToUpload', new Blob([buf], { type: mime || 'application/octet-stream' }), filename);

  const r = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: fd,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
  });

  const text = (await r.text()).trim();
  if (!r.ok || !/^https?:\/\//.test(text)) {
    if (/not signed in|invalid userhash|userhash/i.test(text)) {
      throw new Error('كود الحساب (userhash) غلط أو منتهي. امسحه من "إعدادات الرفع" أو الصق كود جديد — أو سيب الخانة فاضية.');
    }
    throw new Error(text || ('فشل الرفع، كود ' + r.status));
  }
  return text;
}

// ---------- compression (ffmpeg) ----------
const TMP = path.join(ROOT, 'tmp');
try { fs.mkdirSync(TMP, { recursive: true }); } catch {}

function runFfmpeg(input, output, maxw, crf) {
  return new Promise((resolve, reject) => {
    const args = [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', input,
      '-vf', `scale='min(iw,${maxw})':-2`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf),
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k',
      '-movflags', '+faststart',
      output
    ];
    const p = spawn('ffmpeg', args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('error', (e) => reject(new Error('ffmpeg مش متاح: ' + e.message)));
    p.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error('الضغط فشل: ' + (err.slice(-300) || ('كود ' + code))));
    });
  });
}

// ---------- tunnel (cloudflared quick tunnel) ----------
let tunnelChild = null;
let tunnelUrl = null;
let tunnelError = '';
let tunnelStarting = false;
let tunnelWanted = false;
let tunnelRetry = 0;
let tunnelRetryTimer = null;

async function ensureCloudflared() {
  if (fs.existsSync(CLOUDFLARED)) return;
  const url = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('تعذر تحميل cloudflared (كود ' + r.status + ')');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 5 * 1024 * 1024) throw new Error('ملف cloudflared غير مكتمل');
  fs.writeFileSync(CLOUDFLARED, buf);
}

function scheduleTunnelRetry() {
  if (!tunnelWanted || tunnelRetryTimer) return;
  const delay = Math.min(60000, 4000 * Math.max(1, tunnelRetry));
  tunnelRetry++;
  tunnelRetryTimer = setTimeout(() => {
    tunnelRetryTimer = null;
    if (!tunnelWanted) return;
    startTunnel().then((u) => logLine('TUNNEL RETRY OK ' + u)).catch((e) => logLine('TUNNEL RETRY FAIL ' + e.message));
  }, delay);
}

function saveClientLink(base) {
  const text = [
    'رابط موقع المعرض (ابعته للعميل):',
    base + '/g',
    '',
    'الرابط شغال طول ما أداة الروابط مفتوحة على الجهاز.',
    'لو الرابط مش فاتح: شغّل start.cmd من فولدر video-link-tool.',
    'آخر تحديث: ' + new Date().toLocaleString('ar-EG')
  ].join('\n');
  try { fs.writeFileSync(path.join(ROOT, 'client-link.txt'), text, 'utf8'); } catch {}
  try {
    const desktop = path.join(process.env.USERPROFILE || ROOT, 'Desktop');
    fs.writeFileSync(path.join(desktop, 'رابط موقع المعرض.txt'), text, 'utf8');
  } catch {}
}

function startTunnel() {
  tunnelWanted = true;
  if (tunnelUrl) return Promise.resolve(tunnelUrl);
  if (tunnelStarting) return Promise.reject(new Error('جاري التشغيل بالفعل…'));

  tunnelStarting = true;
  tunnelError = '';

  return ensureCloudflared().then(() => new Promise((resolve, reject) => {
    tunnelChild = spawn(CLOUDFLARED, [
      'tunnel', '--url', `http://127.0.0.1:${PORT}`,
      '--no-autoupdate', '--protocol', 'http2'
    ], { windowsHide: true });

    let settled = false;
    let lastLine = '';
    let stopping = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        tunnelStarting = false;
        tunnelError = 'الرابط أخد وقت طويل، جرب تاني.';
        try { tunnelChild && tunnelChild.kill(); } catch {}
        reject(new Error(tunnelError));
      }
    }, 90000);

    const onData = (chunk) => {
      const text = chunk.toString();
      lastLine = (lastLine + text).slice(-400);
      const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        tunnelStarting = false;
        tunnelUrl = m[0];
        tunnelRetry = 0;
        logLine('TUNNEL UP ' + tunnelUrl);
        saveClientLink(tunnelUrl);
        resolve(tunnelUrl);
      }
    };

    tunnelChild.stdout.on('data', onData);
    tunnelChild.stderr.on('data', onData);

    tunnelChild.on('exit', (code) => {
      logLine('TUNNEL EXIT code=' + code + ' wanted=' + tunnelWanted + ' :: ' + lastLine.replace(/\s+/g, ' ').slice(-200));
      const wasUrl = tunnelUrl;
      tunnelUrl = null;
      tunnelChild = null;
      tunnelStarting = false;
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        tunnelError = 'توقف الرابط. جرب تشغيله تاني.';
        reject(new Error(tunnelError));
      }
      if (wasUrl) tunnelError = 'الرابط اتقطع — جاري إعادة التشغيل تلقائيًا…';
      if (tunnelWanted) scheduleTunnelRetry();
    });
  })).catch((err) => {
    tunnelStarting = false;
    throw err;
  });
}

function stopTunnel() {
  tunnelWanted = false;
  tunnelRetry = 0;
  if (tunnelRetryTimer) {
    clearTimeout(tunnelRetryTimer);
    tunnelRetryTimer = null;
  }
  if (tunnelChild) {
    try { tunnelChild.kill(); } catch {}
  }
  tunnelChild = null;
  tunnelUrl = null;
}

// ---------- gallery page render ----------
function galleryHTML(data) {
  let html = fs.readFileSync(path.join(PUBLIC, 'gallery.html'), 'utf8');
  const inject = `<script>window.__GALLERY_DATA__=${JSON.stringify(data).replace(/</g, '\\u003c')};</script>`;
  return html.replace('<!--GALLERY_DATA-->', inject);
}

// ---------- request handler ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const isPublicRequest = !!req.headers['cf-connecting-ip'];
  const tokenOk = req.headers['x-local-token'] === LOCAL_TOKEN;

  const guard = () => {
    if (isPublicRequest && !tokenOk) {
      send(res, 403, JSON.stringify({ error: 'غير مسموح من الرابط العام.' }));
      return false;
    }
    return true;
  };

  try {
    // ---- pages ----
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      if (!guard()) return;
      let html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
      html = html.replace('<!--LOCAL_TOKEN-->', `<script>window.__LOCAL_TOKEN='${LOCAL_TOKEN}';</script>`);
      return send(res, 200, html, MIME['.html']);
    }

    if (req.method === 'GET' && (pathname === '/g' || pathname === '/gallery' || pathname === '/g/' || pathname === '/gallery/')) {
      return send(res, 200, galleryHTML(readGallery()), MIME['.html']);
    }

    if (req.method === 'GET' && pathname.startsWith('/static/')) {
      const name = path.basename(pathname);
      const file = path.join(PUBLIC, name);
      if (!fs.existsSync(file)) return send(res, 404, 'Not found', 'text/plain');
      return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
    }

    // ---- history ----
    if (req.method === 'GET' && pathname === '/api/history') {
      if (!guard()) return;
      return send(res, 200, JSON.stringify(readHistory()));
    }
    if (req.method === 'POST' && pathname === '/api/history/clear') {
      if (!guard()) return;
      writeHistory([]);
      return send(res, 200, JSON.stringify({ ok: true }));
    }

    // ---- upload ----
    if (req.method === 'POST' && pathname === '/api/upload') {
      if (!guard()) return;
      const name = decodeURIComponent(url.searchParams.get('name') || 'video.mp4');
      const mime = url.searchParams.get('type') || 'application/octet-stream';
      const userhash = (url.searchParams.get('userhash') || '').trim();
      const buf = await readBody(req, MAX_BYTES);
      if (!buf.length) return send(res, 400, JSON.stringify({ error: 'ملف فاضي.' }));

      const t0 = Date.now();
      const link = await uploadToCatbox(buf, name, mime, userhash);
      logLine(`UPLOAD ${name} ${buf.length} bytes ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${link}`);

      const entry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name, size: buf.length, link,
        date: new Date().toISOString()
      };
      const history = readHistory();
      history.unshift(entry);
      writeHistory(history);

      return send(res, 200, JSON.stringify(entry));
    }

    // ---- compress ----
    if (req.method === 'POST' && pathname === '/api/compress') {
      if (!guard()) return;
      const maxw = Math.min(1920, Math.max(320, parseInt(url.searchParams.get('maxw'), 10) || 1280));
      const crf = Math.min(35, Math.max(16, parseInt(url.searchParams.get('crf'), 10) || 26));
      const name = decodeURIComponent(url.searchParams.get('name') || 'video.mp4');
      const buf = await readBody(req, MAX_BYTES);
      if (!buf.length) return send(res, 400, JSON.stringify({ error: 'ملف فاضي.' }));

      const id = crypto.randomBytes(6).toString('hex');
      const inFile = path.join(TMP, id + '-in' + (path.extname(name) || '.mp4'));
      const outFile = path.join(TMP, id + '-out.mp4');
      fs.writeFileSync(inFile, buf);
      const t0 = Date.now();
      try {
        await runFfmpeg(inFile, outFile, maxw, crf);
        const out = fs.readFileSync(outFile);
        const useOut = out.length > 0 && out.length < buf.length;
        const data = useOut ? out : buf;
        logLine(`COMPRESS ${name} ${buf.length} -> ${data.length} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
        res.writeHead(200, {
          'Content-Type': 'video/mp4',
          'Content-Length': data.length,
          'X-Original-Size': String(buf.length),
          'X-New-Size': String(data.length),
          'Cache-Control': 'no-store'
        });
        res.end(data);
      } finally {
        try { fs.unlinkSync(inFile); } catch {}
        try { fs.unlinkSync(outFile); } catch {}
      }
      return;
    }

    // ---- gallery API ----
    if (pathname === '/api/gallery' && req.method === 'GET') {
      return send(res, 200, JSON.stringify(readGallery()));
    }

    if (pathname === '/api/gallery' && req.method === 'POST') {
      if (!guard()) return;
      const patch = JSON.parse((await readBody(req, 512 * 1024)).toString('utf8') || '{}');
      const g = readGallery();
      if (typeof patch.title === 'string') g.title = patch.title.slice(0, 120);
      if (typeof patch.subtitle === 'string') g.subtitle = patch.subtitle.slice(0, 240);
      if (typeof patch.whatsapp === 'string') g.whatsapp = patch.whatsapp.replace(/[^\d+]/g, '').slice(0, 20);
      if (typeof patch.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.accent)) g.accent = patch.accent;
      if (Array.isArray(patch.categories)) {
        g.categories = patch.categories
          .filter((c) => c && typeof c.name === 'string' && c.name.trim())
          .map((c, i) => ({ id: c.id && String(c.id) !== 'all' ? String(c.id) : ('c' + i + Date.now().toString(36)), name: c.name.trim().slice(0, 60) }));
        g.categories.unshift({ id: 'all', name: 'الكل' });
        const valid = new Set(g.categories.map((c) => c.id));
        g.videos.forEach((v) => { if (!valid.has(v.category)) v.category = 'all'; });
      }
      writeGallery(g);
      return send(res, 200, JSON.stringify(g));
    }

    if (pathname === '/api/gallery/add' && req.method === 'POST') {
      if (!guard()) return;
      const body = JSON.parse((await readBody(req, 512 * 1024)).toString('utf8') || '{}');
      if (!body.link || !/^https?:\/\//.test(body.link)) return send(res, 400, JSON.stringify({ error: 'رابط غير صالح.' }));
      const g = readGallery();
      const valid = new Set(g.categories.map((c) => c.id));
      const video = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: String(body.name || 'فيديو').slice(0, 160),
        link: String(body.link),
        size: Number(body.size) || 0,
        category: valid.has(body.category) ? body.category : 'all',
        date: new Date().toISOString()
      };
      g.videos.push(video);
      writeGallery(g);
      return send(res, 200, JSON.stringify(video));
    }

    if (pathname === '/api/gallery/remove' && req.method === 'POST') {
      if (!guard()) return;
      const body = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
      const g = readGallery();
      g.videos = g.videos.filter((v) => v.id !== body.id);
      writeGallery(g);
      return send(res, 200, JSON.stringify({ ok: true }));
    }

    if (pathname === '/api/gallery/move' && req.method === 'POST') {
      if (!guard()) return;
      const body = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
      const g = readGallery();
      const v = g.videos.find((x) => x.id === body.id);
      if (v && g.categories.some((c) => c.id === body.category)) v.category = body.category;
      writeGallery(g);
      return send(res, 200, JSON.stringify({ ok: true }));
    }

    if (pathname === '/api/gallery/export' && req.method === 'GET') {
      if (!guard()) return;
      const html = galleryHTML(readGallery()).replace('https://localhost', '');
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment; filename="gallery.html"',
        'Cache-Control': 'no-store'
      });
      return res.end(html);
    }

    // ---- tunnel ----
    if (pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, JSON.stringify({ ok: true, t: Date.now() }));
    }
    if (pathname === '/api/tunnel' && req.method === 'GET') {
      if (!guard()) return;
      return send(res, 200, JSON.stringify({ url: tunnelUrl, running: !!tunnelChild, error: tunnelError }));
    }
    if (pathname === '/api/tunnel/start' && req.method === 'POST') {
      if (!guard()) return;
      try {
        const u = await startTunnel();
        return send(res, 200, JSON.stringify({ url: u }));
      } catch (e) {
        return send(res, 500, JSON.stringify({ error: e.message }));
      }
    }
    if (pathname === '/api/tunnel/stop' && req.method === 'POST') {
      if (!guard()) return;
      stopTunnel();
      return send(res, 200, JSON.stringify({ ok: true }));
    }

    send(res, 404, JSON.stringify({ error: 'غير موجود' }));
  } catch (err) {
    logLine(`ERROR ${req.method} ${url.pathname} :: ${err && err.message}`);
    const code = err.code && Number.isInteger(err.code) ? err.code : 500;
    send(res, code, JSON.stringify({ error: err.message || 'حصل خطأ غير متوقع.' }));
  }
});

server.timeout = 0;
server.requestTimeout = 0;

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  ✅ الأداة شغالة على:  http://localhost:' + PORT);
  console.log('  🖼  صفحة المعرض:      http://localhost:' + PORT + '/g');
  console.log('  سيب الشاشة دي مفتوحة أثناء الاستخدام.');
  console.log('  للإغلاق: اقفل الشاشة دي أو اضغط Ctrl + C');
  console.log('');

  startTunnel()
    .then((u) => {
      console.log('  🌐 رابط العميل:       ' + u + '/g');
      logLine('AUTO TUNNEL ' + u);
    })
    .catch((e) => {
      console.log('  ⚠️  تعذر تشغيل الرابط العام تلقائيًا: ' + e.message);
      logLine('AUTO TUNNEL FAIL ' + e.message);
    });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log('  ⚠️  البورت ' + PORT + ' مستخدم بالفعل. الأداة غالبًا مفتوحة بالفعل:');
    console.log('  http://localhost:' + PORT);
    setTimeout(() => process.exit(0), 4000);
  } else {
    console.error(err);
  }
});

process.on('exit', stopTunnel);
process.on('SIGINT', () => { stopTunnel(); process.exit(0); });
