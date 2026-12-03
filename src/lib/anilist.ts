import type {
  EntryStatus,
  MediaItem,
  MediaRelation,
  MediaType,
  RecommendationSeed,
  RecommendedMediaItem,
  UserEntry,
} from "./types";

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
  nextAiringEpisode?: { episode?: number | null; airingAt?: number | null } | null;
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
      [
        "PREQUEL",
        "SEQUEL",
        "SIDE_STORY",
        "SPIN_OFF",
        "ADAPTATION",
        "PARENT",
      ].includes(edge.relationType)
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
    nextAiringAt: raw.nextAiringEpisode?.airingAt ?? null,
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
    airingAt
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

interface AniListSeedRecommendationsMedia {
  id: number;
  title: {
    romaji: string;
    english: string | null;
  };
  recommendations?: {
    nodes?: Array<{
      rating?: number | null;
      mediaRecommendation?: (AniListRawMedia & { isAdult?: boolean | null }) | null;
    } | null> | null;
  } | null;
}

export async function getRecommendationsForSeeds(params: {
  seeds: RecommendationSeed[];
  excludeIds?: number[];
  type?: MediaType | "ALL";
  limit?: number;
}): Promise<RecommendedMediaItem[]> {
  const uniqueSeeds: RecommendationSeed[] = [];
  const seenSeedIds = new Set<number>();
  for (const seed of params.seeds) {
    if (!Number.isInteger(seed.id) || seed.id <= 0 || seenSeedIds.has(seed.id)) {
      continue;
    }
    seenSeedIds.add(seed.id);
    uniqueSeeds.push(seed);
    if (uniqueSeeds.length >= 8) break;
  }

  if (uniqueSeeds.length === 0) return [];

  const sortedIds = uniqueSeeds.map((s) => s.id).sort((a, b) => a - b);
  const seedById = new Map(uniqueSeeds.map((s) => [s.id, s]));

  const gql = `
    query GetRecommendationsForSeeds($ids: [Int]) {
      Page(page: 1, perPage: 8) {
        media(id_in: $ids, isAdult: false) {
          id
          title {
            romaji
            english
          }
          recommendations(sort: RATING_DESC, perPage: 15) {
            nodes {
              rating
              mediaRecommendation {
                isAdult
                ${MEDIA_FIELDS}
              }
            }
          }
        }
      }
    }
  `;

  const cacheKey = `recs:${sortedIds.join(",")}`;
  const data = await queryAniList<{
    Page?: {
      media?: AniListSeedRecommendationsMedia[];
    };
  }>(gql, { ids: sortedIds }, cacheKey);

  const excludeSet = new Set<number>([...(params.excludeIds ?? []), ...sortedIds]);
  const filterType = params.type && params.type !== "ALL" ? params.type : null;

  const candidates = new Map<
    number,
    {
      media: MediaItem;
      reasons: string[];
      baseScore: number;
      seedCount: number;
    }
  >();

  for (const seedMedia of data?.Page?.media ?? []) {
    const seed = seedById.get(seedMedia.id);
    if (!seed) continue;

    const seedLabel =
      seedMedia.title.english || seedMedia.title.romaji || "Sans titre";

    for (const node of seedMedia.recommendations?.nodes ?? []) {
      const rec = node?.mediaRecommendation;
      if (!rec || rec.isAdult) continue;
      if (excludeSet.has(rec.id)) continue;
      if (filterType && rec.type !== filterType) continue;

      const communityRating = node?.rating ?? 0;
      if (communityRating < 0) continue;

      // Logarithmic scaling keeps popular titles from drowning out strong multi-seed matches
      const contribution = Math.log1p(Math.max(1, communityRating)) * seed.weight;
      const existing = candidates.get(rec.id);

      if (existing) {
        existing.baseScore += contribution;
        if (!existing.reasons.includes(seedLabel)) {
          existing.reasons.push(seedLabel);
          existing.seedCount += 1;
        }
      } else {
        candidates.set(rec.id, {
          media: normalizeMedia(rec),
          reasons: [seedLabel],
          baseScore: contribution,
          seedCount: 1,
        });
      }
    }
  }

  const limit = params.limit ?? 20;
  return Array.from(candidates.values())
    .map((c) => {
      // Strong overlap bonus when multiple user favorites point to the same work
      const overlapBonus = c.seedCount > 1 ? c.seedCount * 15 : 0;
      const qualityBonus = c.media.averageScore ? c.media.averageScore / 25 : 0;
      return {
        media: c.media,
        reasons: c.reasons,
        matchScore: Math.round((c.baseScore + overlapBonus + qualityBonus) * 10) / 10,
      };
    })
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return (b.media.averageScore ?? 0) - (a.media.averageScore ?? 0);
    })
    .slice(0, limit);
}

export interface AiringScheduleInfo {
  episode: number;
  airingAt: number;
}

export async function getAiringScheduleForIds(
  ids: number[]
): Promise<Record<number, AiringScheduleInfo>> {
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  ).slice(0, 30);

  if (uniqueIds.length === 0) return {};

  const sortedKey = [...uniqueIds].sort((a, b) => a - b).join(",");
  const cacheKey = `airing:${sortedKey}`;

  const gql = `
    query AiringSchedule($ids: [Int]) {
      Page(page: 1, perPage: 30) {
        media(id_in: $ids, type: ANIME, isAdult: false) {
          id
          nextAiringEpisode {
            episode
            airingAt
          }
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page: {
      media: Array<{
        id: number;
        nextAiringEpisode?: {
          episode?: number | null;
          airingAt?: number | null;
        } | null;
      }>;
    };
  }>(gql, { ids: uniqueIds }, cacheKey);

  const schedule: Record<number, AiringScheduleInfo> = {};
  for (const m of data?.Page?.media ?? []) {
    const ep = m.nextAiringEpisode?.episode;
    const at = m.nextAiringEpisode?.airingAt;
    if (typeof ep === "number" && typeof at === "number" && at > 0) {
      schedule[m.id] = { episode: ep, airingAt: at };
    }
  }
  return schedule;
}

interface AniListUserListRawEntry {
  status: string;
  score: number;
  progress: number;
  progressVolumes?: number | null;
  notes?: string | null;
  updatedAt?: number | null;
  media: (AniListRawMedia & { isAdult?: boolean | null }) | null;
}

function mapAniListStatus(status: string): EntryStatus {
  switch (status) {
    case "COMPLETED":
      return "COMPLETED";
    case "CURRENT":
    case "REPEATING":
    case "PAUSED":
      return "IN_PROGRESS";
    case "DROPPED":
      return "DROPPED";
    case "PLANNING":
    default:
      return "WATCHLIST";
  }
}

function mapAniListScoreToRating(score100: number): number | null {
  if (!Number.isFinite(score100) || score100 <= 0) return null;
  const clamped = Math.min(100, Math.max(0, score100));
  const halfStar = Math.round((clamped / 20) * 2) / 2;
  return Math.min(5, Math.max(0.5, halfStar));
}

export interface AniListImportCollection {
  username: string;
  animeCount: number;
  mangaCount: number;
  truncated: boolean;
  entries: UserEntry[];
}

export async function fetchAniListUserCollection(
  username: string
): Promise<AniListImportCollection> {
  const cleanUsername = username.trim();
  const cacheKey = `import:anilist:${cleanUsername.toLowerCase()}`;

  const gql = `
    query UserImportCollection($userName: String!) {
      anime: MediaListCollection(userName: $userName, type: ANIME) {
        lists {
          entries {
            status
            score(format: POINT_100)
            progress
            notes
            updatedAt
            media {
              isAdult
              ${MEDIA_FIELDS}
            }
          }
        }
      }
      manga: MediaListCollection(userName: $userName, type: MANGA) {
        lists {
          entries {
            status
            score(format: POINT_100)
            progress
            progressVolumes
            notes
            updatedAt
            media {
              isAdult
              ${MEDIA_FIELDS}
            }
          }
        }
      }
    }
  `;

  let data: {
    anime?: { lists?: Array<{ entries?: AniListUserListRawEntry[] }> } | null;
    manga?: { lists?: Array<{ entries?: AniListUserListRawEntry[] }> } | null;
  } | null = null;

  try {
    data = await queryAniList<{
      anime?: { lists?: Array<{ entries?: AniListUserListRawEntry[] }> } | null;
      manga?: { lists?: Array<{ entries?: AniListUserListRawEntry[] }> } | null;
    } | null>(gql, { userName: cleanUsername }, cacheKey);
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("private") || msg.includes("not found") || msg.includes("user not found")) {
      throw new Error(
        `Profil AniList « ${cleanUsername} » introuvable ou privé.`
      );
    }
    throw err;
  }

  if (!data || (!data.anime && !data.manga)) {
    throw new Error(
      `Profil AniList « ${cleanUsername} » introuvable ou privé.`
    );
  }

  const deduped = new Map<number, UserEntry>();
  const nowIso = new Date().toISOString();

  const collectLists = (
    lists: Array<{ entries?: AniListUserListRawEntry[] }> | undefined,
    fallbackType: MediaType
  ) => {
    for (const list of lists ?? []) {
      for (const raw of list.entries ?? []) {
        if (!raw.media || raw.media.isAdult) continue;
        const media = normalizeMedia(raw.media);
        const mediaType = media.type || fallbackType;
        const updatedIso =
          raw.updatedAt && raw.updatedAt > 0
            ? new Date(raw.updatedAt * 1000).toISOString()
            : nowIso;
        const progress = Math.max(0, Math.floor(raw.progress || 0));
        const progressVolumes = Math.max(
          0,
          Math.floor(raw.progressVolumes || 0)
        );

        deduped.set(media.id, {
          anilistId: media.id,
          mediaType,
          status: mapAniListStatus(raw.status),
          progressEpisodes: mediaType === "ANIME" ? progress : 0,
          progressChapters: mediaType === "MANGA" ? progress : 0,
          progressVolumes: mediaType === "MANGA" ? progressVolumes : 0,
          rating: mapAniListScoreToRating(raw.score),
          review: raw.notes ? raw.notes.trim().slice(0, 2000) : "",
          loggedAt: updatedIso,
          updatedAt: updatedIso,
          media,
        });
      }
    }
  };

  collectLists(data.anime?.lists, "ANIME");
  collectLists(data.manga?.lists, "MANGA");

  const allEntries = Array.from(deduped.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const MAX_IMPORT = 300;
  const truncated = allEntries.length > MAX_IMPORT;
  const entries = allEntries.slice(0, MAX_IMPORT);

  let animeCount = 0;
  let mangaCount = 0;
  for (const e of entries) {
    if (e.mediaType === "ANIME") animeCount += 1;
    else mangaCount += 1;
  }

  return {
    username: cleanUsername,
    animeCount,
    mangaCount,
    truncated,
    entries,
  };
}
