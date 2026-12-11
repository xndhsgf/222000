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
