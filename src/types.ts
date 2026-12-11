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

export interface HistoryEntry {
  id: string;
  name: string;
  size: number;
  link: string;
  date: string;
}

export interface ServerInfo {
  ffmpegAvailable: boolean;
  isVercel?: boolean;
  appUrl: string;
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

export interface GalleryCodePayload {
  json: string;
  tsSnippet: string;
  updatedAt: string;
  count: number;
  lastChangeNote: string;
  autoSyncedToCode: boolean;
  changedFiles?: string[];
}

export interface GitHubSyncStatus {
  configured: boolean;
  repo: string;
  branch: string;
  hasUnpushedChanges: boolean;
  lastPushedVersion?: number;
  lastPushedAt?: string;
  lastCommitSha?: string;
  lastCommitUrl?: string;
}

export interface GitHubPushResult {
  ok: boolean;
  commitSha: string;
  commitUrl: string;
  repo: string;
  branch: string;
  count: number;
  updatedAt: string;
}


