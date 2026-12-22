export type ContentType = 'MOVIE' | 'SERIES';
export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type MaturityRating = 'G' | 'PG' | 'PG_13' | 'R' | 'NC_17';
export type VideoAssetStatus =
  | 'UPLOADING'
  | 'PROCESSING'
  | 'READY'
  | 'FAILED';

export interface AdminUser {
  id: string;
  email: string;
  role: string;
}

export interface ContentItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  type: ContentType;
  status: ContentStatus;
  releaseYear: number;
  durationSeconds?: number | null;
  maturityRating: MaturityRating;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SeasonItem {
  id: string;
  seasonNumber: number;
  title?: string | null;
  episodes?: EpisodeItem[];
}

export interface EpisodeItem {
  id: string;
  episodeNumber: number;
  title: string;
  description?: string | null;
  durationSeconds?: number | null;
}

export interface UploadSessionResponse {
  sessionId: string;
  videoAssetId: string;
  uploadUrl: string;
  storageKey: string;
}

export interface VideoStatusResponse {
  id: string;
  status: VideoAssetStatus;
  hlsMasterUrl?: string | null;
  errorMessage?: string | null;
}
