export type MediaType = "ANIME" | "MANGA";

export type EntryStatus = "WATCHLIST" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";

export interface MediaRelation {
  id: number;
  relationType: "PREQUEL" | "SEQUEL" | "SIDE_STORY" | "SPIN_OFF" | string;
  type: MediaType;
  title: string;
  format: string | null;
  seasonYear: number | null;
  coverUrl: string | null;
}

export interface MediaItem {
  id: number;
  type: MediaType;
  titleRomaji: string;
  titleEnglish: string | null;
  titleDisplay: string;
  coverUrl: string | null;
  bannerUrl: string | null;
  accentColor: string | null;
  description: string | null;
  format: string | null;
  status: string | null;
  seasonYear: number | null;
  episodes: number | null;
  nextAiringEpisode?: number | null;
  nextAiringAt?: number | null; // Unix timestamp in seconds
  chapters: number | null;
  volumes: number | null;
  averageScore: number | null;
  genres: string[];
  relations?: MediaRelation[];
}

export interface UserEntry {
  anilistId: number;
  mediaType: MediaType;
  status: EntryStatus;
  progressEpisodes: number;
  progressChapters: number;
  progressVolumes: number;
  rating: number | null; // 0.5 to 5.0
  review: string;
  loggedAt: string; // ISO string
  updatedAt: string; // ISO string
  media: MediaItem;
}

export interface RecommendationSeed {
  id: number;
  title?: string;
  weight: number;
}

export interface RecommendedMediaItem {
  media: MediaItem;
  reasons: string[];
  matchScore: number;
}
