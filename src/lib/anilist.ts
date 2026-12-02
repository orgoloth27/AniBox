import type { MediaItem, MediaRelation, MediaType } from "./types";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes in-memory cache to protect AniList rate limits

interface CacheRecord<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheRecord<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  if (memoryCache.size > 200) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

interface AniListRawMedia {
  id: number;
  type: MediaType;
  title: {
    romaji: string;
    english: string | null;
  };
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
    color?: string | null;
  } | null;
  bannerImage?: string | null;
  description?: string | null;
  format?: string | null;
  status?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null } | null;
  episodes?: number | null;
  nextAiringEpisode?: { episode?: number | null } | null;
  chapters?: number | null;
  volumes?: number | null;
  averageScore?: number | null;
  genres?: string[] | null;
  relations?: {
    edges?: Array<{
      relationType: string;
      node: {
        id: number;
        type: MediaType;
        title: { romaji: string; english: string | null };
        format?: string | null;
        seasonYear?: number | null;
        startDate?: { year?: number | null } | null;
        coverImage?: { large?: string | null } | null;
      };
    }>;
  } | null;
}

function stripHtml(input: string | null | undefined): string | null {
  if (!input) return null;
  return input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function normalizeMedia(raw: AniListRawMedia): MediaItem {
  const titleRomaji = raw.title?.romaji ?? "Sans titre";
  const titleEnglish = raw.title?.english ?? null;
  const relations: MediaRelation[] | undefined = raw.relations?.edges
    ?.filter((edge) =>
      ["PREQUEL", "SEQUEL", "SIDE_STORY", "SPIN_OFF"].includes(edge.relationType)
    )
    .map((edge) => ({
      id: edge.node.id,
      relationType: edge.relationType,
      type: edge.node.type,
      title: edge.node.title.english || edge.node.title.romaji,
      format: edge.node.format ?? null,
      seasonYear: edge.node.seasonYear ?? edge.node.startDate?.year ?? null,
      coverUrl: edge.node.coverImage?.large ?? null,
    }));

  return {
    id: raw.id,
    type: raw.type,
    titleRomaji,
    titleEnglish,
    titleDisplay: titleEnglish || titleRomaji,
    coverUrl: raw.coverImage?.extraLarge || raw.coverImage?.large || null,
    bannerUrl: raw.bannerImage ?? null,
    accentColor: raw.coverImage?.color ?? null,
    description: stripHtml(raw.description),
    format: raw.format ?? null,
    status: raw.status ?? null,
    seasonYear: raw.seasonYear ?? raw.startDate?.year ?? null,
    episodes: raw.episodes ?? null,
    nextAiringEpisode: raw.nextAiringEpisode?.episode ?? null,
    chapters: raw.chapters ?? null,
    volumes: raw.volumes ?? null,
    averageScore: raw.averageScore ?? null,
    genres: raw.genres ?? [],
    relations,
  };
}

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown>,
  cacheKey: string
): Promise<T> {
  const cached = getCached<T>(cacheKey);
  if (cached) return cached;

  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (response.status === 429) {
    throw new Error(
      "Limite de requêtes AniList atteinte momentanément. Réessaie dans quelques secondes."
    );
  }

  if (response.status === 404) {
    return null as T;
  }

  if (!response.ok) {
    throw new Error(`Erreur API AniList (${response.status})`);
  }

  const json = (await response.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }

  if (!json.data) {
    throw new Error("Réponse vide de l'API AniList");
  }

  setCached(cacheKey, json.data);
  return json.data;
}

const MEDIA_FIELDS = `
  id
  type
  title {
    romaji
    english
  }
  coverImage {
    extraLarge
    large
    color
  }
  bannerImage
  description(asHtml: false)
  format
  status
  seasonYear
  startDate {
    year
  }
  episodes
  nextAiringEpisode {
    episode
  }
  chapters
  volumes
  averageScore
  genres
`;

export interface SearchMediaResult {
  items: MediaItem[];
  hasNextPage: boolean;
  page: number;
}

export async function searchMedia(params: {
  query?: string;
  type?: MediaType | "ALL";
  format?: string;
  status?: string;
  genre?: string;
  year?: number;
  sort?: "TRENDING_DESC" | "POPULARITY_DESC" | "SCORE_DESC" | "START_DATE_DESC";
  page?: number;
  perPage?: number;
}): Promise<SearchMediaResult> {
  const q = params.query?.trim() ?? "";
  const type = params.type && params.type !== "ALL" ? params.type : undefined;
  const format = params.format && params.format !== "ALL" ? params.format : undefined;
  const status = params.status && params.status !== "ALL" ? params.status : undefined;
  const genre = params.genre && params.genre !== "ALL" ? params.genre : undefined;
  const year = params.year && Number.isInteger(params.year) ? params.year : undefined;
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;

  const sortOrder = params.sort
    ? [params.sort]
    : q
      ? ["SEARCH_MATCH", "POPULARITY_DESC"]
      : ["TRENDING_DESC", "POPULARITY_DESC"];

  const gql = `
    query SearchMedia(
      $search: String
      $type: MediaType
      $format: MediaFormat
      $status: MediaStatus
      $genre: String
      $startDateGreater: FuzzyDateInt
      $startDateLesser: FuzzyDateInt
      $page: Int
      $perPage: Int
      $sort: [MediaSort]
    ) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          hasNextPage
          currentPage
        }
        media(
          search: $search
          type: $type
          format: $format
          status: $status
          genre: $genre
          startDate_greater: $startDateGreater
          startDate_lesser: $startDateLesser
          sort: $sort
          isAdult: false
        ) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    page,
    perPage,
    sort: sortOrder,
  };
  if (q) variables.search = q;
  if (type) variables.type = type;
  if (format) variables.format = format;
  if (status) variables.status = status;
  if (genre) variables.genre = genre;
  if (year) {
    variables.startDateGreater = year * 10000;
    variables.startDateLesser = (year + 1) * 10000;
  }

  const cacheKey = `search:${q.toLowerCase()}:${type ?? "ALL"}:${format ?? "ALL"}:${status ?? "ALL"}:${genre ?? "ALL"}:${year ?? "ALL"}:${sortOrder.join(",")}:${page}:${perPage}`;
  const data = await queryAniList<{
    Page: {
      pageInfo?: { hasNextPage?: boolean; currentPage?: number };
      media: AniListRawMedia[];
    };
  }>(gql, variables, cacheKey);

  return {
    items: (data.Page?.media ?? []).map(normalizeMedia),
    hasNextPage: Boolean(data.Page?.pageInfo?.hasNextPage),
    page: data.Page?.pageInfo?.currentPage ?? page,
  };
}

export async function getMediaById(id: number): Promise<MediaItem | null> {
  const gql = `
    query GetMediaById($id: Int) {
      Media(id: $id, isAdult: false) {
        ${MEDIA_FIELDS}
        relations {
          edges {
            relationType
            node {
              id
              type
              title {
                romaji
                english
              }
              format
              seasonYear
              startDate {
                year
              }
              coverImage {
                large
              }
            }
          }
        }
      }
    }
  `;

  const cacheKey = `media:${id}`;
  const data = await queryAniList<{ Media: AniListRawMedia | null } | null>(
    gql,
    { id },
    cacheKey
  );

  return data?.Media ? normalizeMedia(data.Media) : null;
}
