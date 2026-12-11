import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn, execSync } from 'child_process';

export interface GalleryCategory {
  id: string;
  name: string;
}

export interface GalleryVideo {
  id: string;
  name: string;
  link: string;
  size: number;
  category: string;
  date: string;
}

export interface GalleryData {
  title: string;
  subtitle: string;
  whatsapp: string;
  accent: string;
  categories: GalleryCategory[];
  videos: GalleryVideo[];
}

export interface HistoryItem {
  id: string;
  name: string;
  size: number;
  link: string;
  date: string;
}

export interface GalleryMeta {
  version: number;
  updatedAt: string;
  count: number;
  lastChangeNote: string;
  autoSyncedToCode: boolean;
  changedFiles?: string[];
  lastPushedVersion?: number;
  lastPushedAt?: string;
  lastCommitSha?: string;
  lastCommitUrl?: string;
}

// <SEED_GALLERY_START>
const EMBEDDED_SEED_GALLERY: GalleryData = {
  title: 'موقع ديزاين أحمد',
  subtitle: 'معرض أعمالي — فيديوهات ومونتاج',
  whatsapp: '0021027633072',
  accent: '#f5b942',
  categories: [{ id: 'all', name: 'الكل' }],
  videos: [
    { id: 'mxjaaj6jb07v', name: 'dddccc.2.mp4', link: 'https://files.catbox.moe/gzbzb0.mp4', size: 1156240, category: 'all', date: '2026-12-11T17:52:52.123Z' },
    { id: 'mxjaan1odab6', name: 'dddccc.5.mp4', link: 'https://files.catbox.moe/rpc19o.mp4', size: 1266970, category: 'all', date: '2026-12-11T17:52:57.132Z' },
    { id: 'mxjaaq6ywkpi', name: 'dddccc.6.mp4', link: 'https://files.catbox.moe/xkwlne.mp4', size: 921220, category: 'all', date: '2026-12-11T17:53:01.210Z' },
    { id: 'mxjaaqcypovy', name: 'dddccc.1.mp4', link: 'https://files.catbox.moe/dc8q4a.mp4', size: 1550167, category: 'all', date: '2026-12-11T17:53:01.426Z' },
    { id: 'mxjaash04cy8', name: 'dddccc.7.mp4', link: 'https://files.catbox.moe/ntb41d.mp4', size: 742623, category: 'all', date: '2026-12-11T17:53:04.164Z' },
    { id: 'mxjaash2srho', name: 'dddccc.3.mp4', link: 'https://files.catbox.moe/i70h4c.mp4', size: 1246907, category: 'all', date: '2026-12-11T17:53:04.166Z' },
    { id: 'mxjakqsbg1sk', name: '8biupm.mp4', link: 'https://files.catbox.moe/8biupm.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.539Z' },
    { id: 'mxjakqsfraj3', name: '1npdq1.mp4', link: 'https://files.catbox.moe/1npdq1.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.543Z' },
    { id: 'mxjakqsi61wt', name: 'gw9oym.mp4', link: 'https://files.catbox.moe/gw9oym.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.546Z' },
    { id: 'mxjakqslcx6k', name: 'b770yn.mp4', link: 'https://files.catbox.moe/b770yn.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.549Z' },
    { id: 'mxjakqso6v23', name: 'e8jxf9.mp4', link: 'https://files.catbox.moe/e8jxf9.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.552Z' },
    { id: 'mxjakqsr63v3', name: 'm4vlu7.mp4', link: 'https://files.catbox.moe/m4vlu7.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.555Z' },
    { id: 'mxjakqsva67t', name: 'b3nrr8.mp4', link: 'https://files.catbox.moe/b3nrr8.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.559Z' },
    { id: 'mxjakqt10voj', name: 'tjrl03.mp4', link: 'https://files.catbox.moe/tjrl03.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.565Z' },
    { id: 'mxjakqt3bzy7', name: '9rsajp.mp4', link: 'https://files.catbox.moe/9rsajp.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.567Z' },
    { id: 'mxjakqt67oan', name: 's8hfo6.mp4', link: 'https://files.catbox.moe/s8hfo6.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.570Z' },
    { id: 'mxjakqt8g6w0', name: 'e4bo81.mp4', link: 'https://files.catbox.moe/e4bo81.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.572Z' },
    { id: 'mxjakqtbe55m', name: 'px813j.mp4', link: 'https://files.catbox.moe/px813j.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.575Z' },
    { id: 'mxjakqtd7h3s', name: '6v4giz.mp4', link: 'https://files.catbox.moe/6v4giz.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.577Z' },
    { id: 'mxjakqtfos6v', name: '59iw9v.mp4', link: 'https://files.catbox.moe/59iw9v.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.579Z' },
    { id: 'mxjakqtitceu', name: '2eli0l.mp4', link: 'https://files.catbox.moe/2eli0l.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.582Z' },
    { id: 'mxjakqtlxcpg', name: 'kt5xo6.mp4', link: 'https://files.catbox.moe/kt5xo6.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.585Z' },
    { id: 'mxjakqtn8ut4', name: '5f7v7c.mp4', link: 'https://files.catbox.moe/5f7v7c.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.587Z' },
    { id: 'mxjakqtp0dqe', name: '9qwsqs.mp4', link: 'https://files.catbox.moe/9qwsqs.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.590Z' },
    { id: 'mxjakqtsmrk2', name: 'ucnqqb.mp4', link: 'https://files.catbox.moe/ucnqqb.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.592Z' },
    { id: 'mxjakqtu0ut5', name: 'rvitvk.mp4', link: 'https://files.catbox.moe/rvitvk.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.594Z' },
    { id: 'mxjakqtws2mr', name: '0qbfdn.mp4', link: 'https://files.catbox.moe/0qbfdn.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.596Z' },
    { id: 'mxjakqtyeuhm', name: 'j91a8j.mp4', link: 'https://files.catbox.moe/j91a8j.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.598Z' },
    { id: 'mxjakqu1dv0z', name: '87kcfr.mp4', link: 'https://files.catbox.moe/87kcfr.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.601Z' },
    { id: 'mxjakqu3hshh', name: 'xh99z8.mp4', link: 'https://files.catbox.moe/xh99z8.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.603Z' },
    { id: 'mxjakqu5a65b', name: '4xj6ss.mp4', link: 'https://files.catbox.moe/4xj6ss.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.605Z' },
    { id: 'mxjakqu78k2o', name: 'ik1lw4.mp4', link: 'https://files.catbox.moe/ik1lw4.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.607Z' },
    { id: 'mxjakqu9ppsa', name: '1qve7i.mp4', link: 'https://files.catbox.moe/1qve7i.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.609Z' },
    { id: 'mxjakqubqj2o', name: 'v0xzpp.mp4', link: 'https://files.catbox.moe/v0xzpp.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.611Z' },
    { id: 'mxjakquewnbw', name: 'zkmhhx.mp4', link: 'https://files.catbox.moe/zkmhhx.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.614Z' },
    { id: 'mxjakqug5wqk', name: 'zatbfg.mp4', link: 'https://files.catbox.moe/zatbfg.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.616Z' },
    { id: 'mxjakquifmbs', name: '1pwm9w.mp4', link: 'https://files.catbox.moe/1pwm9w.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.618Z' },
    { id: 'mxjakquml9le', name: '9rfm9o.mp4', link: 'https://files.catbox.moe/9rfm9o.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.622Z' },
    { id: 'mxjakqupgh4f', name: 'spkvxn.mp4', link: 'https://files.catbox.moe/spkvxn.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.625Z' },
    { id: 'mxjakquse12b', name: 'xm6olf.mp4', link: 'https://files.catbox.moe/xm6olf.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.628Z' },
    { id: 'mxjakquv0yao', name: 'xvuubm.mp4', link: 'https://files.catbox.moe/xvuubm.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.631Z' },
    { id: 'mxjakqux9rsk', name: '14llzl.mp4', link: 'https://files.catbox.moe/14llzl.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.633Z' },
    { id: 'mxjakquzp8qr', name: '9v6o5m.mp4', link: 'https://files.catbox.moe/9v6o5m.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.635Z' },
    { id: 'mxjakqv2y2yw', name: '659did.mp4', link: 'https://files.catbox.moe/659did.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.638Z' },
    { id: 'mxjakqv6hi2l', name: 'cf7g2s.mp4', link: 'https://files.catbox.moe/cf7g2s.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.642Z' },
    { id: 'mxjakqv927mx', name: '0l9hvl.mp4', link: 'https://files.catbox.moe/0l9hvl.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.645Z' },
    { id: 'mxjakqvc13wu', name: 'mzgjme.mp4', link: 'https://files.catbox.moe/mzgjme.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.648Z' },
    { id: 'mxjakqvfnk1y', name: '1udk6v.mp4', link: 'https://files.catbox.moe/1udk6v.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.651Z' },
    { id: 'mxjakqvhxwd1', name: 'mpsaan.mp4', link: 'https://files.catbox.moe/mpsaan.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.653Z' },
    { id: 'mxjakqvkrtpz', name: '16kgqu.mp4', link: 'https://files.catbox.moe/16kgqu.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.656Z' },
    { id: 'mxjakqvmw072', name: 'g34i71.mp4', link: 'https://files.catbox.moe/g34i71.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.658Z' },
    { id: 'mxjakqvowywb', name: '5qn7yj.mp4', link: 'https://files.catbox.moe/5qn7yj.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.660Z' },
    { id: 'mxjakqvrta0s', name: 'zog4zi.mp4', link: 'https://files.catbox.moe/zog4zi.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.663Z' },
    { id: 'mxjakqvt2evj', name: '56v208.mp4', link: 'https://files.catbox.moe/56v208.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.665Z' },
    { id: 'mxjakqvyj616', name: 'lnzbe0.mp4', link: 'https://files.catbox.moe/lnzbe0.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.670Z' },
    { id: 'mxjakqw0g5lz', name: 'eoeibp.mp4', link: 'https://files.catbox.moe/eoeibp.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.672Z' },
    { id: 'mxjakqw3k602', name: 'l8knqs.mp4', link: 'https://files.catbox.moe/l8knqs.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.675Z' },
    { id: 'mxjakqw6jfd8', name: 'jd68xp.mp4', link: 'https://files.catbox.moe/jd68xp.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.678Z' },
    { id: 'mxjakqw833vg', name: 'srbs97.mp4', link: 'https://files.catbox.moe/srbs97.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.680Z' },
    { id: 'mxjakqwb4hf5', name: 'wgfccp.mp4', link: 'https://files.catbox.moe/wgfccp.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.683Z' },
    { id: 'mxjakqwe16f7', name: '6lp7o8.mp4', link: 'https://files.catbox.moe/6lp7o8.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.686Z' },
    { id: 'mxjakqwg3id2', name: 'za58tf.mp4', link: 'https://files.catbox.moe/za58tf.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.688Z' },
    { id: 'mxjakqwjemvf', name: 'p82fi5.mp4', link: 'https://files.catbox.moe/p82fi5.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.691Z' },
    { id: 'mxjakqwlt7p9', name: 'd467vc.mp4', link: 'https://files.catbox.moe/d467vc.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.693Z' },
    { id: 'mxjakqwpsxxz', name: '272ylm.mp4', link: 'https://files.catbox.moe/272ylm.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.697Z' },
    { id: 'mxjakqwrlch9', name: '5v48te.mp4', link: 'https://files.catbox.moe/5v48te.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.699Z' },
    { id: 'mxjakqwuqhq1', name: '9y6pp8.mp4', link: 'https://files.catbox.moe/9y6pp8.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.702Z' },
    { id: 'mxjakqwwukfu', name: 'we3lue.mp4', link: 'https://files.catbox.moe/we3lue.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.704Z' },
    { id: 'mxjakqwzp8ck', name: '3mh6l4.mp4', link: 'https://files.catbox.moe/3mh6l4.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.707Z' },
    { id: 'mxjakqx3k4w3', name: 'fdsu7x.mp4', link: 'https://files.catbox.moe/fdsu7x.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.711Z' },
    { id: 'mxjakqx50d0v', name: '7fhvvw.mp4', link: 'https://files.catbox.moe/7fhvvw.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.713Z' },
    { id: 'mxjakqx80385', name: 'rmra6i.mp4', link: 'https://files.catbox.moe/rmra6i.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.716Z' },
    { id: 'mxjakqxbge46', name: 't1ogem.mp4', link: 'https://files.catbox.moe/t1ogem.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.719Z' },
    { id: 'mxjakqxd5i7q', name: '4hryg1.mp4', link: 'https://files.catbox.moe/4hryg1.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.721Z' },
    { id: 'mxjakqxhq6l5', name: 's0l6l7.mp4', link: 'https://files.catbox.moe/s0l6l7.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.725Z' },
    { id: 'mxjakqxj5ny1', name: 'jk84k8.mp4', link: 'https://files.catbox.moe/jk84k8.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.727Z' },
    { id: 'mxjakqxlfw0r', name: 'p3wwel.mp4', link: 'https://files.catbox.moe/p3wwel.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.729Z' },
    { id: 'mxjakqxpyg2v', name: '5qzwf0.mp4', link: 'https://files.catbox.moe/5qzwf0.mp4', size: 0, category: 'all', date: '2026-12-11T18:00:48.733Z' },
    { id: 'mxjar47hswhv', name: 'dddccc.137.mp4', link: 'https://files.catbox.moe/lnzbe0.mp4', size: 196178, category: 'all', date: '2026-12-11T18:05:45.869Z' },
  ],
};
// <SEED_GALLERY_END>

const EMBEDDED_SEED_HISTORY: HistoryItem[] = [
  {
    id: 'mxjar47c6yxv',
    name: 'dddccc.137.mp4',
    size: 196178,
    link: 'https://files.catbox.moe/lnzbe0.mp4',
    date: '2026-12-11T18:05:45.864Z',
  },
];

function isDirWritable(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.probe-${process.pid}`);
    fs.writeFileSync(probe, '1');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function hasFfmpeg(): boolean {
  try {
    execSync('which ffmpeg', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const rootDir = process.cwd();
const isVercel = Boolean(process.env.VERCEL);
const repoDataDir = path.join(rootDir, 'data');
const writableBase = isVercel || !isDirWritable(repoDataDir) ? '/tmp/video-gallery-app' : repoDataDir;

const uploadsDir = path.join(writableBase, 'uploads');
const tmpDir = isVercel ? '/tmp/video-gallery-tmp' : path.join(rootDir, 'tmp');
const galleryFile = path.join(writableBase, 'gallery.json');
const historyFile = path.join(writableBase, 'history.json');
const metaFile = path.join(writableBase, 'meta.json');
const apiSeedFile = path.join(rootDir, 'api', '[...all].ts');
const SEED_START_MARKER = '// <SEED_' + 'GALLERY_START>';
const SEED_END_MARKER = '// <SEED_' + 'GALLERY_END>';

fs.mkdirSync(writableBase, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

if (!fs.existsSync(galleryFile)) {
  const seedFromDisk = [
    path.join(repoDataDir, 'gallery.json'),
    path.join(rootDir, 'public/assets/aistudio/gallery_779d3e35.json'),
  ].find((p) => fs.existsSync(p));
  if (seedFromDisk) {
    fs.copyFileSync(seedFromDisk, galleryFile);
  } else {
    fs.writeFileSync(galleryFile, JSON.stringify(EMBEDDED_SEED_GALLERY, null, 2), 'utf8');
  }
}

if (!fs.existsSync(historyFile)) {
  const seedFromDisk = [
    path.join(repoDataDir, 'history.json'),
    path.join(rootDir, 'public/assets/aistudio/history_7aae1c25.json'),
  ].find((p) => fs.existsSync(p));
  if (seedFromDisk) {
    fs.copyFileSync(seedFromDisk, historyFile);
  } else {
    fs.writeFileSync(historyFile, JSON.stringify(EMBEDDED_SEED_HISTORY, null, 2), 'utf8');
  }
}

const ffmpegOk = !isVercel && hasFfmpeg();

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
  const g = readJSON<GalleryData>(galleryFile, structuredClone(EMBEDDED_SEED_GALLERY));
  if (!Array.isArray(g.categories) || !g.categories.length) {
    g.categories = [{ id: 'all', name: 'الكل' }];
  }
  if (!Array.isArray(g.videos)) {
    g.videos = [];
  }
  return g;
}

function buildApiTsWithSeed(content: string, g: GalleryData): string | null {
  const startIdx = content.indexOf(SEED_START_MARKER);
  const endIdx = content.indexOf(SEED_END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;
  const replacement = `${SEED_START_MARKER}\nconst EMBEDDED_SEED_GALLERY: GalleryData = ${JSON.stringify(g, null, 2)};\n${SEED_END_MARKER}`;
  return content.slice(0, startIdx) + replacement + content.slice(endIdx + SEED_END_MARKER.length);
}

function syncSeedCodeFile(g: GalleryData): boolean {
  if (isVercel) return false;
  try {
    if (!fs.existsSync(apiSeedFile)) return false;
    const content = fs.readFileSync(apiSeedFile, 'utf8');
    const updated = buildApiTsWithSeed(content, g);
    if (!updated) return false;
    if (updated !== content) {
      fs.writeFileSync(apiSeedFile, updated, 'utf8');
    }
    return true;
  } catch {
    return false;
  }
}

function readMeta(): GalleryMeta {
  const g = readGallery();
  const fallback: GalleryMeta = {
    version: 1,
    updatedAt: new Date().toISOString(),
    count: g.videos.length,
    lastChangeNote: 'النسخة الحالية من المعرض',
    autoSyncedToCode: !isVercel,
    changedFiles: !isVercel ? ['data/gallery.json', 'api/[...all].ts'] : ['data/gallery.json'],
  };
  const saved = readJSON<GalleryMeta>(metaFile, fallback);
  return {
    version: Number(saved.version) || 1,
    updatedAt: saved.updatedAt || fallback.updatedAt,
    count: g.videos.length,
    lastChangeNote: saved.lastChangeNote || fallback.lastChangeNote,
    autoSyncedToCode: typeof saved.autoSyncedToCode === 'boolean' ? saved.autoSyncedToCode : !isVercel,
    changedFiles: Array.isArray(saved.changedFiles) ? saved.changedFiles : fallback.changedFiles,
    lastPushedVersion: saved.lastPushedVersion,
    lastPushedAt: saved.lastPushedAt,
    lastCommitSha: saved.lastCommitSha,
    lastCommitUrl: saved.lastCommitUrl,
  };
}

function writeGallery(g: GalleryData, changeNote = 'تم تحديث بيانات المعرض'): GalleryMeta {
  writeJSON(galleryFile, g);
  const autoSyncedToCode = syncSeedCodeFile(g);
  const prev = readJSON<Partial<GalleryMeta>>(metaFile, {});
  const meta: GalleryMeta = {
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    count: Array.isArray(g.videos) ? g.videos.length : 0,
    lastChangeNote: changeNote,
    autoSyncedToCode,
    changedFiles: autoSyncedToCode ? ['data/gallery.json', 'api/[...all].ts'] : ['data/gallery.json'],
    lastPushedVersion: prev.lastPushedVersion,
    lastPushedAt: prev.lastPushedAt,
    lastCommitSha: prev.lastCommitSha,
    lastCommitUrl: prev.lastCommitUrl,
  };
  try {
    writeJSON(metaFile, meta);
  } catch {}
  return meta;
}

function getGitHubConfig() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoRaw = (process.env.GITHUB_REPO || 'xndhsgf/222000').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim() || 'main';
  const validRepo = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repoRaw) ? repoRaw : 'xndhsgf/222000';
  return { token, repo: validRepo, branch };
}

async function ghApi<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ahmed-design-gallery',
      ...(init.headers || {}),
    },
  });
  const text = await r.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {}
  if (!r.ok) {
    const ghMsg =
      parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : text.slice(0, 180);
    throw new Error(`GitHub (${r.status}): ${ghMsg || 'تعذر الاتصال بـ GitHub'}`);
  }
  return parsed as T;
}

let githubPushInFlight = false;

async function pushGalleryToGitHub() {
  const { token, repo, branch } = getGitHubConfig();
  if (!token) {
    const err = new Error('لم يتم ضبط مفتاح GITHUB_TOKEN في إعدادات الأسرار (Secrets) أو متغيرات البيئة.');
    (err as Error & { needsSetup?: boolean }).needsSetup = true;
    throw err;
  }
  if (githubPushInFlight) {
    throw new Error('يوجد رفع قيد التنفيذ حاليًا إلى GitHub، انتظر لحظة.');
  }
  githubPushInFlight = true;
  try {
    const g = readGallery();
    const meta = readMeta();
    const apiBase = `https://api.github.com/repos/${repo}`;

    const ref = await ghApi<{ object: { sha: string } }>(
      `${apiBase}/git/ref/heads/${encodeURIComponent(branch)}`,
      token,
    );
    const headSha = ref.object.sha;

    const headCommit = await ghApi<{ tree: { sha: string } }>(
      `${apiBase}/git/commits/${headSha}`,
      token,
    );
    const baseTreeSha = headCommit.tree.sha;

    const galleryJsonText = JSON.stringify(g, null, 2) + '\n';
    let apiTsText: string | null = null;
    if (!isVercel && fs.existsSync(apiSeedFile)) {
      syncSeedCodeFile(g);
      apiTsText = fs.readFileSync(apiSeedFile, 'utf8');
    } else {
      const rawRes = await fetch(
        `${apiBase}/contents/api/${encodeURIComponent('[...all].ts')}?ref=${encodeURIComponent(branch)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.raw+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'ahmed-design-gallery',
          },
        },
      );
      if (rawRes.ok) {
        const remoteApiText = await rawRes.text();
        apiTsText = buildApiTsWithSeed(remoteApiText, g);
      }
    }

    const blobJobs: Array<Promise<{ path: string; sha: string }>> = [
      ghApi<{ sha: string }>(`${apiBase}/git/blobs`, token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: galleryJsonText, encoding: 'utf-8' }),
      }).then((b) => ({ path: 'data/gallery.json', sha: b.sha })),
    ];

    if (apiTsText) {
      blobJobs.push(
        ghApi<{ sha: string }>(`${apiBase}/git/blobs`, token, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: apiTsText, encoding: 'utf-8' }),
        }).then((b) => ({ path: 'api/[...all].ts', sha: b.sha })),
      );
    }

    const blobs = await Promise.all(blobJobs);

    const newTree = await ghApi<{ sha: string }>(`${apiBase}/git/trees`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: blobs.map((b) => ({
          path: b.path,
          mode: '100644',
          type: 'blob',
          sha: b.sha,
        })),
      }),
    });

    const commitMsg = `تحديث المعرض (${g.videos.length} فيديو): ${meta.lastChangeNote}`;
    const newCommit = await ghApi<{ sha: string }>(`${apiBase}/git/commits`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMsg,
        tree: newTree.sha,
        parents: [headSha],
      }),
    });

    await ghApi(`${apiBase}/git/refs/heads/${encodeURIComponent(branch)}`, token, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha: newCommit.sha }),
    });

    const pushedAt = new Date().toISOString();
    const commitUrl = `https://github.com/${repo}/commit/${newCommit.sha}`;
    const updatedMeta: GalleryMeta = {
      ...meta,
      lastPushedVersion: meta.version,
      lastPushedAt: pushedAt,
      lastCommitSha: newCommit.sha,
      lastCommitUrl: commitUrl,
    };
    try {
      writeJSON(metaFile, updatedMeta);
    } catch {}

    return {
      ok: true,
      commitSha: newCommit.sha,
      commitUrl,
      repo,
      branch,
      count: g.videos.length,
      updatedAt: pushedAt,
    };
  } finally {
    githubPushInFlight = false;
  }
}

function readHistory(): HistoryItem[] {
  return readJSON<HistoryItem[]>(historyFile, structuredClone(EMBEDDED_SEED_HISTORY));
}

function writeHistory(list: HistoryItem[]) {
  writeJSON(historyFile, list.slice(0, 500));
}

function getRequestBaseUrl(req: express.Request): string {
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host;
  if (host) {
    const proto =
      (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
      (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  return 'http://localhost:3000';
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

async function uploadToPomf(buf: Buffer, filename: string, mime: string): Promise<string> {
  const fd = new FormData();
  const safeName = /\.[a-z0-9]+$/i.test(filename) ? filename : `${filename}.mp4`;
  fd.append('files[]', new Blob([new Uint8Array(buf)], { type: mime || 'video/mp4' }), safeName);

  const r = await fetch('https://pomf2.lain.la/upload.php', {
    method: 'POST',
    body: fd,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  const json = (await r.json().catch(() => null)) as {
    success?: boolean;
    files?: Array<{ url?: string }>;
    description?: string;
  } | null;
  const url = json?.files?.[0]?.url;
  if (!r.ok || !json?.success || !url) {
    throw new Error(json?.description || `تعذر الرفع على pomf2 (${r.status})`);
  }
  return url;
}

async function uploadToQuax(buf: Buffer, filename: string, mime: string): Promise<string> {
  const fd = new FormData();
  const safeName = /\.[a-z0-9]+$/i.test(filename) ? filename : `${filename}.mp4`;
  fd.append('files[]', new Blob([new Uint8Array(buf)], { type: mime || 'video/mp4' }), safeName);

  const r = await fetch('https://qu.ax/upload.php', {
    method: 'POST',
    body: fd,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  const json = (await r.json().catch(() => null)) as {
    success?: boolean;
    files?: Array<{ url?: string }>;
  } | null;
  const url = json?.files?.[0]?.url;
  if (!r.ok || !json?.success || !url) {
    throw new Error(`تعذر الرفع على qu.ax (${r.status})`);
  }
  return url;
}

async function uploadToBestHost(
  filePathOrBuffer: string | Buffer,
  filename: string,
  mime: string,
  hostMode: string,
  userhash: string,
  baseUrl: string,
): Promise<{ link: string; size: number; host: string }> {
  const buf = Buffer.isBuffer(filePathOrBuffer) ? filePathOrBuffer : fs.readFileSync(filePathOrBuffer);
  const errors: string[] = [];

  if (hostMode === 'catbox' && userhash.trim()) {
    try {
      const link = await uploadToCatbox(buf, filename, mime, userhash.trim());
      return { link, size: buf.length, host: 'catbox' };
    } catch (e) {
      errors.push(e instanceof Error ? e.message : 'catbox');
    }
  }

  try {
    const link = await uploadToCatbox(buf, filename, mime, userhash.trim());
    return { link, size: buf.length, host: 'catbox' };
  } catch (e) {
    errors.push(e instanceof Error ? e.message : 'catbox');
  }

  try {
    const link = await uploadToPomf(buf, filename, mime);
    return { link, size: buf.length, host: 'pomf2' };
  } catch (e) {
    errors.push(e instanceof Error ? e.message : 'pomf2');
  }

  try {
    const link = await uploadToQuax(buf, filename, mime);
    return { link, size: buf.length, host: 'quax' };
  } catch (e) {
    errors.push(e instanceof Error ? e.message : 'quax');
  }

  if (!isVercel) {
    const saved = saveLocalUpload(buf, filename, baseUrl);
    return { link: saved.link, size: saved.size, host: 'server' };
  }

  throw new Error(`تعذر رفع الفيديو على روابط الاستضافة الخارجية (${errors.join(' / ')})`);
}

function saveLocalUpload(filePathOrBuffer: string | Buffer, originalName: string, baseUrl: string) {
  const ext = path.extname(originalName).toLowerCase() || '.mp4';
  const safeExt = /\.(mp4|mov|webm|mkv|m4v)$/.test(ext) ? ext : '.mp4';
  const storedName = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}${safeExt}`;
  const destPath = path.join(uploadsDir, storedName);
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

const app = express();

app.use(['/uploads', '/api/uploads'], express.static(uploadsDir, { maxAge: '7d', acceptRanges: true }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, t: Date.now(), ffmpegAvailable: ffmpegOk, isVercel });
});

app.get('/api/info', (req, res) => {
  res.json({ ffmpegAvailable: ffmpegOk, isVercel, appUrl: getRequestBaseUrl(req) });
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
  const meta = writeGallery(g, 'تم تحديث إعدادات وتصنيفات المعرض');
  res.setHeader('X-Gallery-Version', String(meta.version));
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
  const meta = writeGallery(g, `تمت إضافة فيديو: ${video.name}`);
  res.setHeader('X-Gallery-Version', String(meta.version));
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
  const meta = writeGallery(g, `تم تعديل بيانات الفيديو: ${v.name}`);
  res.setHeader('X-Gallery-Version', String(meta.version));
  res.json(v);
});

app.post('/api/gallery/remove', express.json({ limit: '64kb' }), (req, res) => {
  const body = req.body || {};
  const g = readGallery();
  const removed = g.videos.find((v) => v.id === body.id);
  g.videos = g.videos.filter((v) => v.id !== body.id);
  const meta = writeGallery(g, removed ? `تم حذف فيديو: ${removed.name}` : 'تم حذف فيديو من المعرض');
  res.json({ ok: true, meta });
});

app.post('/api/gallery/clear', (_req, res) => {
  const g = readGallery();
  g.videos = [];
  const meta = writeGallery(g, 'تم مسح جميع الفيديوهات من المعرض');
  res.json({ ok: true, meta });
});

app.post('/api/gallery/move', express.json({ limit: '64kb' }), (req, res) => {
  const body = req.body || {};
  const g = readGallery();
  const v = g.videos.find((x) => x.id === body.id);
  if (v && g.categories.some((c) => c.id === body.category)) {
    v.category = body.category;
  }
  const meta = writeGallery(g, v ? `تم تغيير تصنيف: ${v.name}` : 'تم تحديث تصنيف فيديو');
  res.json({ ok: true, meta });
});

app.get('/api/gallery/meta', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(readMeta());
});

app.get('/api/gallery/code', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const g = readGallery();
  const meta = readMeta();
  const json = JSON.stringify(g, null, 2);
  const tsSnippet = `${SEED_START_MARKER}\nconst EMBEDDED_SEED_GALLERY: GalleryData = ${json};\n${SEED_END_MARKER}`;
  res.json({
    json,
    tsSnippet,
    updatedAt: meta.updatedAt,
    count: g.videos.length,
    lastChangeNote: meta.lastChangeNote,
    autoSyncedToCode: meta.autoSyncedToCode,
    changedFiles: meta.changedFiles,
  });
});

app.get('/api/github/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { token, repo, branch } = getGitHubConfig();
  const meta = readMeta();
  res.json({
    configured: Boolean(token),
    repo,
    branch,
    hasUnpushedChanges: Boolean(meta.version > 1 && meta.lastPushedVersion !== meta.version),
    lastPushedVersion: meta.lastPushedVersion,
    lastPushedAt: meta.lastPushedAt,
    lastCommitSha: meta.lastCommitSha,
    lastCommitUrl: meta.lastCommitUrl,
  });
});

app.post('/api/github/push', async (_req, res) => {
  try {
    const result = await pushGalleryToGitHub();
    res.json(result);
  } catch (err) {
    const needsSetup = Boolean((err as Error & { needsSetup?: boolean }).needsSetup);
    res.status(needsSetup ? 400 : 500).json({
      error: err instanceof Error ? err.message : 'تعذر رفع التحديث إلى GitHub.',
      needsSetup,
    });
  }
});

app.get('/api/gallery/export-json', (_req, res) => {
  const g = readGallery();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="gallery.json"');
  res.setHeader('Cache-Control', 'no-store');
  res.send(JSON.stringify(g, null, 2));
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

app.post('/api/upload/chunk', express.raw({ type: '*/*', limit: '16mb' }), (req, res) => {
  try {
    const uploadId = String(req.query.uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const index = Number(req.query.index);
    if (!uploadId || !Number.isInteger(index) || index < 0) {
      return res.status(400).json({ error: 'بيانات الجزء غير صالحة.' });
    }
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const chunkFile = path.join(tmpDir, `chunk-${uploadId}-${index}`);
    fs.writeFileSync(chunkFile, buf);
    res.json({ ok: true, index, received: buf.length });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'تعذر حفظ جزء الملف.' });
  }
});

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

  const rawPath = path.join(tmpDir, `raw-${cleanId}${path.extname(String(name)) || '.mp4'}`);
  const outPath = path.join(tmpDir, `comp-${cleanId}.mp4`);

  try {
    const writeStream = fs.createWriteStream(rawPath);
    for (let i = 0; i < count; i++) {
      const chunkFile = path.join(tmpDir, `chunk-${cleanId}-${i}`);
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

    if (compress && ffmpegOk) {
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
    const uploaded = await uploadToBestHost(
      finalFilePath,
      String(name),
      String(mime),
      String(hostMode),
      String(userhash),
      baseUrl,
    );

    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(name),
      size: uploaded.size,
      originalSize,
      link: uploaded.link,
      host: uploaded.host,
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
      try { fs.unlinkSync(path.join(tmpDir, `chunk-${cleanId}-${i}`)); } catch {}
    }
  }
});

app.post('/api/upload', express.raw({ type: '*/*', limit: '30mb' }), async (req, res) => {
  try {
    const name = decodeURIComponent(String(req.query.name || 'video.mp4'));
    const mime = String(req.query.type || 'application/octet-stream');
    const userhash = String(req.query.userhash || '').trim();
    const hostMode = String(req.query.hostMode || 'auto').trim();

    let buf: Buffer;
    if (Buffer.isBuffer(req.body)) {
      buf = req.body;
    } else if (req.body instanceof Uint8Array) {
      buf = Buffer.from(req.body);
    } else if (typeof req.body === 'string') {
      buf = Buffer.from(req.body, 'binary');
    } else {
      buf = Buffer.alloc(0);
    }

    if (!buf.length) return res.status(400).json({ error: 'الملف فارغ أو لم يصل بشكل صحيح.' });

    const uploaded = await uploadToBestHost(
      buf,
      name,
      mime,
      hostMode,
      userhash,
      getRequestBaseUrl(req),
    );

    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      size: uploaded.size,
      link: uploaded.link,
      host: uploaded.host,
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
    const msg = err instanceof Error ? err.message : 'فشل الرفع.';
    res.status(500).json({ error: msg });
  }
});

export default app;
