"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { LayoutGroup, motion, MotionConfig } from "motion/react";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Calendar,
  Clock,
  Compass,
  Download,
  Film,
  ListChecks,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EntryStatus,
  MediaItem,
  MediaType,
  RecommendationSeed,
  RecommendedMediaItem,
  UserEntry,
} from "@/lib/types";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { AniListImportModal } from "./AniListImportModal";
import { AuthModal } from "./AuthModal";
import { LogModal } from "./LogModal";
import { StarRatingDisplay } from "./StarRating";

function formatAiringCountdown(airingAt: number, nowSec: number): string | null {
  const diff = airingAt - nowSec;
  if (diff <= 0) return null;
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  if (days >= 1) return `${days}j ${hours}h`;
  if (hours >= 1) return `${hours}h ${minutes}m`;
  return "< 1h";
}

type MainTab = "explore" | "foryou" | "list" | "diary" | "members";

interface MemberCardSummary {
  username: string;
  bio: string | null;
  joinedAt: string;
  totalEntries: number;
  completedCount: number;
  reviewsCount: number;
  previewCovers: string[];
}
type MediaFilter = "ALL" | MediaType;
type StatusFilter = "ALL" | EntryStatus;

const EXPLORE_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

const EXPLORE_YEARS = Array.from({ length: 42 }, (_, i) => 2026 - i);

const EXPLORE_STATUSES = [
  { value: "ALL", label: "Tous les statuts" },
  { value: "RELEASING", label: "En cours" },
  { value: "FINISHED", label: "Terminé" },
  { value: "NOT_YET_RELEASED", label: "À venir" },
  { value: "HIATUS", label: "En pause" },
] as const;

const EXPLORE_FORMATS = [
  { value: "ALL", label: "Tous les formats", scope: "ALL" },
  { value: "TV", label: "Série TV", scope: "ANIME" },
  { value: "MOVIE", label: "Film", scope: "ANIME" },
  { value: "OVA", label: "OVA", scope: "ANIME" },
  { value: "ONA", label: "ONA", scope: "ANIME" },
  { value: "SPECIAL", label: "Spécial", scope: "ANIME" },
  { value: "MANGA", label: "Manga", scope: "MANGA" },
  { value: "NOVEL", label: "Light Novel", scope: "MANGA" },
  { value: "ONE_SHOT", label: "One-shot", scope: "MANGA" },
] as const;

const EXPLORE_SORTS = [
  { value: "", label: "Tri par défaut" },
  { value: "TRENDING_DESC", label: "Tendances" },
  { value: "POPULARITY_DESC", label: "Plus populaires" },
  { value: "SCORE_DESC", label: "Mieux notés" },
  { value: "START_DATE_DESC", label: "Plus récents" },
] as const;

const STORAGE_KEY = "anibox_entries_v1";

const STATUS_LABELS: Record<EntryStatus, string> = {
  WATCHLIST: "Watchlist",
  IN_PROGRESS: "En cours",
  COMPLETED: "Terminé",
  DROPPED: "Abandonné",
};

const STATUS_BADGE_CLASS: Record<EntryStatus, string> = {
  WATCHLIST: "bg-[#40bcf4]/20 text-[#40bcf4] border-[#40bcf4]/40",
  IN_PROGRESS: "bg-[#ff8000]/20 text-[#ff8000] border-[#ff8000]/40",
  COMPLETED: "bg-[#00e054]/20 text-[#00e054] border-[#00e054]/40",
  DROPPED: "bg-rose-500/20 text-rose-400 border-rose-500/40",
};

function formatProgress(entry: UserEntry): string | null {
  if (entry.mediaType === "ANIME") {
    if (entry.progressEpisodes <= 0) return null;
    const total = entry.media.episodes ? `/${entry.media.episodes}` : "";
    return `Ép. ${entry.progressEpisodes}${total}`;
  }
  const parts: string[] = [];
  if (entry.progressVolumes > 0) parts.push(`T.${entry.progressVolumes}`);
  if (entry.progressChapters > 0) parts.push(`Ch.${entry.progressChapters}`);
  return parts.length ? parts.join(" · ") : null;
}

function formatRecommendationReason(reasons: string[]): string {
  if (reasons.length === 0) return "Recommandé pour toi";
  if (reasons.length === 1) return `Parce que tu as aimé ${reasons[0]}`;
  if (reasons.length === 2) {
    return `Parce que tu as aimé ${reasons[0]} et ${reasons[1]}`;
  }
  const extra = reasons.length - 2;
  return `Parce que tu as aimé ${reasons[0]}, ${reasons[1]} et ${extra} autre${extra > 1 ? "s" : ""}`;
}

function buildEntryPayload(entry: UserEntry) {
  return {
    anilistId: entry.anilistId,
    mediaType: entry.mediaType,
    status: entry.status,
    progressEpisodes: entry.progressEpisodes,
    progressChapters: entry.progressChapters,
    progressVolumes: entry.progressVolumes,
    rating: entry.rating,
    review: entry.review,
    media: {
      titleRomaji: entry.media.titleRomaji,
      titleEnglish: entry.media.titleEnglish,
      coverUrl: entry.media.coverUrl,
      bannerUrl: entry.media.bannerUrl,
      format: entry.media.format,
      seasonYear: entry.media.seasonYear,
      episodes: entry.media.episodes,
      chapters: entry.media.chapters,
      volumes: entry.media.volumes,
      averageScore: entry.media.averageScore,
    },
  };
}

export function AniBoxApp({
  bannerSlot,
  initialCatalog,
}: {
  bannerSlot?: ReactNode;
  initialCatalog?: {
    items: MediaItem[];
    hasNextPage: boolean;
    page: number;
  };
} = {}) {
  const [activeTab, setActiveTab] = useState<MainTab>("explore");
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [exploreStatus, setExploreStatus] = useState("ALL");
  const [exploreFormat, setExploreFormat] = useState("ALL");
  const [exploreGenre, setExploreGenre] = useState("ALL");
  const [exploreYear, setExploreYear] = useState("ALL");
  const [exploreSort, setExploreSort] = useState("");

  const [results, setResults] = useState<MediaItem[]>(
    () => initialCatalog?.items ?? []
  );
  const [page, setPage] = useState(initialCatalog?.page ?? 1);
  const [hasNextPage, setHasNextPage] = useState(
    Boolean(initialCatalog?.hasNextPage)
  );
  const [loading, setLoading] = useState(!initialCatalog);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);
  const exploreSignatureRef = useRef<string>(
    initialCatalog ? "type=ALL&page=1" : ""
  );

  const [members, setMembers] = useState<MemberCardSummary[]>([]);
  const [membersQuery, setMembersQuery] = useState("");
  const [debouncedMembersQuery, setDebouncedMembersQuery] = useState("");
  const [membersLoading, setMembersLoading] = useState(false);
  const membersLoadedQueryRef = useRef<string | null>(null);
  const membersPrefetchingRef = useRef(false);

  const prefetchMembers = useCallback(() => {
    if (membersLoadedQueryRef.current !== null || membersPrefetchingRef.current) {
      return;
    }
    membersPrefetchingRef.current = true;
    fetch("/api/profiles")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.profiles) && membersLoadedQueryRef.current === null) {
          setMembers(data.profiles as MemberCardSummary[]);
          membersLoadedQueryRef.current = "";
        }
      })
      .catch(() => {
        // Ignore prefetch errors
      })
      .finally(() => {
        membersPrefetchingRef.current = false;
      });
  }, []);

  const [entries, setEntries] = useState<Record<number, UserEntry>>({});
  const [hydrated, setHydrated] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  const [recommendations, setRecommendations] = useState<RecommendedMediaItem[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);
  const [recsRefreshNonce, setRecsRefreshNonce] = useState(0);
  const recsSignatureRef = useRef<string>("");
  const recsLastFetchedCountRef = useRef<number>(0);
  const entriesRef = useRef<Record<number, UserEntry>>({});

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  const [showImportModal, setShowImportModal] = useState(false);
  const [airingSchedule, setAiringSchedule] = useState<
    Record<number, { episode: number; airingAt: number }>
  >({});
  const [nowSec, setNowSec] = useState<number>(0);
  const airingSignatureRef = useRef<string>("");

  // Client clock tick for airing countdowns (avoids SSR hydration mismatch)
  useEffect(() => {
    const updateClock = () => setNowSec(Math.floor(Date.now() / 1000));
    const initTimer = setTimeout(updateClock, 0);
    const interval = setInterval(updateClock, 60_000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  // Fetch upcoming episode countdowns for tracked anime when viewing "Ma Liste"
  useEffect(() => {
    if (activeTab !== "list") return;
    const trackedAnimeIds = Object.values(entries)
      .filter(
        (e) =>
          e.mediaType === "ANIME" &&
          (e.status === "IN_PROGRESS" || e.status === "WATCHLIST")
      )
      .sort((a, b) => {
        if (a.status !== b.status) {
          return a.status === "IN_PROGRESS" ? -1 : 1;
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 30)
      .map((e) => e.anilistId);

    if (trackedAnimeIds.length === 0) return;
    const signature = [...trackedAnimeIds].sort((a, b) => a - b).join(",");
    if (airingSignatureRef.current === signature) return;

    const controller = new AbortController();
    fetch("/api/media/airing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: trackedAnimeIds }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data?.schedule) {
          setAiringSchedule(
            data.schedule as Record<number, { episode: number; airingAt: number }>
          );
          airingSignatureRef.current = signature;
        }
      })
      .catch(() => {
        // Ignore abort/network errors
      });

    return () => controller.abort();
  }, [activeTab, entries]);

  const upcomingEpisodes = useMemo(() => {
    if (nowSec === 0) return [];
    const items: Array<{
      entry: UserEntry;
      episode: number;
      airingAt: number;
      countdown: string;
    }> = [];
    for (const entry of Object.values(entries)) {
      if (
        entry.mediaType !== "ANIME" ||
        (entry.status !== "IN_PROGRESS" && entry.status !== "WATCHLIST")
      ) {
        continue;
      }
      const live = airingSchedule[entry.anilistId];
      const ep = live?.episode ?? entry.media.nextAiringEpisode ?? null;
      const at = live?.airingAt ?? entry.media.nextAiringAt ?? null;
      if (!ep || !at) continue;
      const countdown = formatAiringCountdown(at, nowSec);
      if (!countdown) continue;
      items.push({ entry, episode: ep, airingAt: at, countdown });
    }
    return items.sort((a, b) => a.airingAt - b.airingAt);
  }, [entries, airingSchedule, nowSec]);

  const existingEntryIds = useMemo(
    () => new Set(Object.keys(entries).map(Number)),
    [entries]
  );

  const handleAniListImported = useCallback(
    (importedEntries: UserEntry[], overwrite: boolean) => {
      if (importedEntries.length === 0) return;
      const current = entriesRef.current;
      const appliedCount = overwrite
        ? importedEntries.length
        : importedEntries.filter((item) => !current[item.anilistId]).length;

      setEntries((prev) => {
        const next = { ...prev };
        for (const item of importedEntries) {
          if (overwrite || !next[item.anilistId]) {
            next[item.anilistId] = item;
          }
        }
        return next;
      });
      if (appliedCount > 0) {
        toast.success(
          `${appliedCount} œuvre${appliedCount > 1 ? "s" : ""} importée${appliedCount > 1 ? "s" : ""} depuis AniList !`
        );
      }
    },
    []
  );

  const supabaseReady = isSupabaseConfigured();
  const [authUser, setAuthUser] = useState<{
    id: string;
    email: string;
    username: string | null;
    role: string;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(!supabaseReady);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);

  // Read ?auth_error from Supabase callback redirect and clean up URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errCode = params.get("auth_error");
    if (!errCode) return;

    params.delete("auth_error");
    const nextSearch = params.toString();
    const nextUrl = nextSearch
      ? `${window.location.pathname}?${nextSearch}`
      : window.location.pathname;
    window.history.replaceState({}, "", nextUrl);

    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setAuthError(
        errCode === "callback_failed"
          ? "Le lien de confirmation est invalide ou a expiré. Essaie de te reconnecter."
          : "Erreur lors de l'authentification. Réessaie."
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const loadCloudEntries = useCallback(async (targetUserId: string) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const res = await fetch("/api/entries");
      if (!res.ok || syncedUserIdRef.current !== targetUserId) return;
      const data = await res.json();
      if (
        data.mode !== "supabase" ||
        !Array.isArray(data.entries) ||
        syncedUserIdRef.current !== targetUserId
      ) {
        return;
      }

      const cloudMap: Record<number, UserEntry> = {};
      for (const entry of data.entries as UserEntry[]) {
        cloudMap[entry.anilistId] = entry;
      }

      // Merge any guest localStorage entries that are not yet in the cloud account
      let guestEntries: UserEntry[] = [];
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<number, UserEntry>;
          guestEntries = Object.values(parsed).filter(
            (e) => e && typeof e.anilistId === "number" && !cloudMap[e.anilistId]
          );
        }
      } catch {
        // Ignore corrupt localStorage
      }

      if (guestEntries.length > 0) {
        const results = await Promise.allSettled(
          guestEntries.map(async (guestEntry) => {
            const postRes = await fetch("/api/entries", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(buildEntryPayload(guestEntry)),
            });
            if (!postRes.ok) throw new Error("Sync failed");
            const payload = await postRes.json();
            return (payload.entry as UserEntry) ?? guestEntry;
          })
        );

        if (syncedUserIdRef.current !== targetUserId) return;

        let imported = 0;
        const failedMap: Record<number, UserEntry> = {};
        results.forEach((r, idx) => {
          if (r.status === "fulfilled") {
            cloudMap[r.value.anilistId] = r.value;
            imported += 1;
          } else {
            const failedEntry = guestEntries[idx];
            if (failedEntry) {
              failedMap[failedEntry.anilistId] = failedEntry;
            }
          }
        });

        const failedCount = Object.keys(failedMap).length;
        try {
          if (failedCount === 0) {
            window.localStorage.removeItem(STORAGE_KEY);
          } else {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(failedMap));
          }
        } catch {
          // Ignore storage errors
        }

        if (failedCount > 0) {
          setSyncNotice(
            `${imported > 0 ? `${imported} entrée(s) importée(s), mais ` : ""}${failedCount} entrée(s) locale(s) n'ont pas pu être synchronisées.`
          );
        } else if (imported > 0) {
          setSyncNotice(
            `${imported} entrée${imported > 1 ? "s" : ""} locale${imported > 1 ? "s" : ""} importée${imported > 1 ? "s" : ""} dans ton compte.`
          );
        }
      } else {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }

      if (syncedUserIdRef.current !== targetUserId) return;
      setEntries(cloudMap);
    } catch {
      // Keep current entries if network fails
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  // Watch Supabase Auth session if configured
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const loadProfileForUser = async (user: {
      id: string;
      email?: string;
      user_metadata?: { username?: string };
    }) => {
      const fallbackUsername =
        user.user_metadata?.username || user.email?.split("@")[0] || null;
      setAuthUser((prev) =>
        prev?.id === user.id
          ? prev
          : {
              id: user.id,
              email: user.email ?? "",
              username: fallbackUsername,
              role: "user",
            }
      );

      const { data: profile } = await supabase
        .from("profiles")
        .select("username, role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        const nextUsername = profile.username || fallbackUsername;
        const nextRole = profile.role || "user";
        setAuthUser((prev) =>
          prev?.id === user.id &&
          prev.username === nextUsername &&
          prev.role === nextRole
            ? prev
            : {
                id: user.id,
                email: user.email ?? "",
                username: nextUsername,
                role: nextRole,
              }
        );
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        if (syncedUserIdRef.current !== data.user.id) {
          syncedUserIdRef.current = data.user.id;
          void loadProfileForUser(data.user);
          void loadCloudEntries(data.user.id);
        }
      }
      setAuthChecked(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        if (syncedUserIdRef.current !== session.user.id) {
          syncedUserIdRef.current = session.user.id;
          void loadProfileForUser(session.user);
          void loadCloudEntries(session.user.id);
        }
      } else {
        const wasSignedIn = syncedUserIdRef.current !== null;
        syncedUserIdRef.current = null;
        setAuthUser(null);
        if (wasSignedIn) {
          setEntries({});
          setSyncNotice(null);
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
        }
      }
      setAuthChecked(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadCloudEntries]);

  const syncEntryToCloud = useCallback(
    async (entry: UserEntry) => {
      if (!authUser) return;
      try {
        const res = await fetch("/api/entries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildEntryPayload(entry)),
        });
        if (!res.ok) {
          setSyncNotice("Synchronisation cloud en attente (erreur réseau).");
        } else {
          setSyncNotice(null);
        }
      } catch {
        setSyncNotice("Synchronisation cloud impossible momentanément.");
      }
    },
    [authUser]
  );

  const deleteEntryFromCloud = useCallback(
    async (anilistId: number) => {
      if (!authUser) return;
      try {
        await fetch(`/api/entries?anilistId=${anilistId}`, { method: "DELETE" });
      } catch {
        setSyncNotice("Suppression cloud impossible momentanément.");
      }
    },
    [authUser]
  );

  const handleSignOut = async () => {
    syncedUserIdRef.current = null;
    setAuthUser(null);
    setEntries({});
    setSyncNotice(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  // Load saved entries from localStorage on mount (guest mode)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<number, UserEntry>;
          setEntries((prev) => (Object.keys(prev).length > 0 ? prev : parsed));
        }
      } catch {
        // Ignore corrupt local storage
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist entries to localStorage ONLY in guest mode (unauthenticated)
  useEffect(() => {
    if (!hydrated || !authChecked || authUser) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore quota errors
    }
  }, [entries, hydrated, authChecked, authUser]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  // Debounce members search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedMembersQuery(membersQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [membersQuery]);

  // Load public community members when opening the "Membres" tab
  useEffect(() => {
    if (activeTab !== "members") return;
    if (membersLoadedQueryRef.current === debouncedMembersQuery) return;

    const controller = new AbortController();
    async function loadMembers() {
      setMembersLoading(true);
      try {
        const url = debouncedMembersQuery
          ? `/api/profiles?q=${encodeURIComponent(debouncedMembersQuery)}`
          : "/api/profiles";
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted && Array.isArray(data.profiles)) {
          setMembers(data.profiles as MemberCardSummary[]);
          membersLoadedQueryRef.current = debouncedMembersQuery;
        }
      } catch {
        // Ignore abort/network errors
      } finally {
        if (!controller.signal.aborted) {
          setMembersLoading(false);
        }
      }
    }
    void loadMembers();
    return () => controller.abort();
  }, [activeTab, debouncedMembersQuery]);

  const buildSearchParams = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams({
        type: mediaFilter,
        page: String(targetPage),
      });
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (exploreStatus !== "ALL") params.set("status", exploreStatus);
      if (exploreFormat !== "ALL") params.set("format", exploreFormat);
      if (exploreGenre !== "ALL") params.set("genre", exploreGenre);
      if (exploreYear !== "ALL") params.set("year", exploreYear);
      if (exploreSort) params.set("sort", exploreSort);
      return params;
    },
    [
      mediaFilter,
      debouncedQuery,
      exploreStatus,
      exploreFormat,
      exploreGenre,
      exploreYear,
      exploreSort,
    ]
  );

  // Fetch page 1 of AniList search/trending via our cached server route
  useEffect(() => {
    if (activeTab !== "explore") return;
    const params = buildSearchParams(1);
    const signature = params.toString();
    if (exploreSignatureRef.current === signature) return;

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      setPage(1);
      setHasNextPage(false);
      try {
        const res = await fetch(`/api/media/search?${signature}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Erreur lors du chargement.");
        }
        if (!controller.signal.aborted) {
          setResults(data.items ?? []);
          setHasNextPage(Boolean(data.hasNextPage));
          exploreSignatureRef.current = signature;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Impossible de joindre AniList."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      controller.abort();
    };
  }, [activeTab, buildSearchParams]);

  const loadMoreResults = useCallback(async () => {
    if (loadingMoreRef.current || loading || !hasNextPage) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const nextPage = page + 1;

    try {
      const params = buildSearchParams(nextPage);
      const res = await fetch(`/api/media/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur lors du chargement.");
      }
      const nextItems = (data.items ?? []) as MediaItem[];
      setResults((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const unique = nextItems.filter((m) => !seen.has(m.id));
        return [...prev, ...unique];
      });
      setPage(nextPage);
      setHasNextPage(Boolean(data.hasNextPage));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de charger la suite."
      );
      setHasNextPage(false);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [buildSearchParams, hasNextPage, loading, page]);

  // Infinite scroll trigger using IntersectionObserver
  useEffect(() => {
    if (activeTab !== "explore" || !hasNextPage || loading) return;
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMoreResults();
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeTab, hasNextPage, loading, loadMoreResults]);

  const maybeTopUpRecommendations = (addedId: number) => {
    if (activeTab !== "foryou") return;
    if (recsLastFetchedCountRef.current < 10) return;
    const remaining = recommendations.filter(
      (rec) => rec.media.id !== addedId && !entries[rec.media.id]
    ).length;
    if (remaining < 10) {
      setRecsRefreshNonce((n) => n + 1);
    }
  };

  const handleSaveEntry = (entry: UserEntry) => {
    const nextEntries = { ...entries, [entry.anilistId]: entry };
    entriesRef.current = nextEntries;
    setEntries(nextEntries);
    void syncEntryToCloud(entry);
    setSelectedMedia(null);
    maybeTopUpRecommendations(entry.anilistId);
  };

  const handleDeleteEntry = (anilistId: number) => {
    setEntries((prev) => {
      const next = { ...prev };
      delete next[anilistId];
      entriesRef.current = next;
      return next;
    });
    void deleteEntryFromCloud(anilistId);
    setSelectedMedia(null);
  };

  const handleQuickWatchlist = (item: MediaItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const existing = entries[item.id];
    const now = new Date().toISOString();
    if (existing?.status === "WATCHLIST") {
      handleDeleteEntry(item.id);
      return;
    }
    const nextEntry: UserEntry = {
      anilistId: item.id,
      mediaType: item.type,
      status: "WATCHLIST",
      progressEpisodes: existing?.progressEpisodes ?? 0,
      progressChapters: existing?.progressChapters ?? 0,
      progressVolumes: existing?.progressVolumes ?? 0,
      rating: existing?.rating ?? null,
      review: existing?.review ?? "",
      loggedAt: existing?.loggedAt ?? now,
      updatedAt: now,
      media: item,
    };
    const nextEntries = { ...entries, [item.id]: nextEntry };
    entriesRef.current = nextEntries;
    setEntries(nextEntries);
    void syncEntryToCloud(nextEntry);
    maybeTopUpRecommendations(item.id);
  };

  const handleQuickIncrement = (entry: UserEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    const now = new Date().toISOString();
    if (entry.mediaType === "ANIME") {
      const nextEp = entry.media.episodes
        ? Math.min(entry.media.episodes, entry.progressEpisodes + 1)
        : entry.progressEpisodes + 1;
      const isDone = Boolean(entry.media.episodes && nextEp >= entry.media.episodes);
      const nextEntry: UserEntry = {
        ...entry,
        progressEpisodes: nextEp,
        status: isDone ? "COMPLETED" : "IN_PROGRESS",
        updatedAt: now,
      };
      setEntries((prev) => ({ ...prev, [entry.anilistId]: nextEntry }));
      void syncEntryToCloud(nextEntry);
    } else {
      const nextEntry: UserEntry = {
        ...entry,
        progressVolumes: entry.progressVolumes + 1,
        status: "IN_PROGRESS",
        updatedAt: now,
      };
      setEntries((prev) => ({ ...prev, [entry.anilistId]: nextEntry }));
      void syncEntryToCloud(nextEntry);
    }
  };

  const handleSelectRelated = async (id: number) => {
    try {
      const res = await fetch(`/api/media/${id}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.item) setSelectedMedia(data.item);
    } catch {
      // Ignore network errors
    }
  };

  const allEntries = useMemo(
    () =>
      Object.values(entries).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [entries]
  );

  // Pick up to 8 personal favorites to power the "Pour toi" tab
  const recommendationSeeds = useMemo<
    Array<RecommendationSeed & { title: string }>
  >(() => {
    const statusPriority: Record<EntryStatus, number> = {
      COMPLETED: 3,
      IN_PROGRESS: 2,
      WATCHLIST: 1,
      DROPPED: 0,
    };

    const eligible = allEntries.filter(
      (entry) =>
        entry.status !== "DROPPED" &&
        (entry.rating === null || entry.rating >= 3.5)
    );

    const pool =
      mediaFilter !== "ALL"
        ? eligible.filter((entry) => entry.mediaType === mediaFilter)
        : eligible;

    return [...pool]
      .sort((a, b) => {
        const ratingA = a.rating ?? -1;
        const ratingB = b.rating ?? -1;
        if (ratingB !== ratingA) return ratingB - ratingA;
        const prioDiff = statusPriority[b.status] - statusPriority[a.status];
        if (prioDiff !== 0) return prioDiff;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 8)
      .map((entry) => ({
        id: entry.anilistId,
        title: entry.media.titleDisplay,
        weight:
          entry.rating ??
          (entry.status === "COMPLETED"
            ? 4
            : entry.status === "IN_PROGRESS"
              ? 3.5
              : 3),
      }));
  }, [allEntries, mediaFilter]);

  // Immediately hide any recommendation that the user has just added to their list
  const visibleRecommendations = useMemo(
    () => recommendations.filter((rec) => !entries[rec.media.id]),
    [recommendations, entries]
  );

  // Fetch personalized recommendations when opening the "Pour toi" tab
  useEffect(() => {
    if (activeTab !== "foryou" || !hydrated) return;

    if (recommendationSeeds.length === 0) {
      recsSignatureRef.current = "";
      let active = true;
      Promise.resolve().then(() => {
        if (!active) return;
        setRecsLoading(false);
        setRecsError(null);
      });
      return () => {
        active = false;
      };
    }

    const signature = JSON.stringify({
      seeds: recommendationSeeds.map((s) => [s.id, s.weight]),
      type: mediaFilter,
      nonce: recsRefreshNonce,
    });

    if (recsSignatureRef.current === signature) {
      let active = true;
      Promise.resolve().then(() => {
        if (!active) return;
        setRecsLoading(false);
        setRecsError(null);
      });
      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    const excludeIds = Object.keys(entriesRef.current)
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0)
      .slice(0, 500);

    async function loadRecommendations() {
      setRecsLoading(true);
      setRecsError(null);
      try {
        const res = await fetch("/api/media/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seeds: recommendationSeeds.map(({ id, weight }) => ({ id, weight })),
            excludeIds,
            type: mediaFilter,
          }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Erreur lors du calcul des recommandations."
          );
        }
        if (!controller.signal.aborted) {
          const nextItems = Array.isArray(data.items)
            ? (data.items as RecommendedMediaItem[])
            : [];
          setRecommendations(nextItems);
          recsLastFetchedCountRef.current = nextItems.length;
          recsSignatureRef.current = signature;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setRecsError(
          err instanceof Error
            ? err.message
            : "Impossible de charger tes recommandations."
        );
      } finally {
        if (!controller.signal.aborted) {
          setRecsLoading(false);
        }
      }
    }

    void loadRecommendations();
    return () => {
      controller.abort();
    };
  }, [activeTab, hydrated, recommendationSeeds, mediaFilter, recsRefreshNonce]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (mediaFilter !== "ALL" && entry.mediaType !== mediaFilter) return false;
      if (statusFilter !== "ALL" && entry.status !== statusFilter) return false;
      return true;
    });
  }, [allEntries, mediaFilter, statusFilter]);

  const listCounts = useMemo(() => {
    let completed = 0;
    let watchlist = 0;
    let inProgress = 0;
    let dropped = 0;
    let total = 0;
    for (const e of allEntries) {
      if (mediaFilter !== "ALL" && e.mediaType !== mediaFilter) continue;
      total++;
      if (e.status === "COMPLETED") completed++;
      else if (e.status === "WATCHLIST") watchlist++;
      else if (e.status === "IN_PROGRESS") inProgress++;
      else if (e.status === "DROPPED") dropped++;
    }
    return { completed, watchlist, inProgress, dropped, total };
  }, [allEntries, mediaFilter]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen flex-col">
      {/* Sticky Letterboxd-style Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#14181c]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4 py-2.5 lg:flex-nowrap lg:py-3">
          {/* Brand */}
          <div className="order-1 flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab("explore");
                setQuery("");
              }}
              className="flex items-center gap-2 text-left"
            >
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-full bg-[#ff8000]" />
                <span className="h-3 w-3 rounded-full bg-[#00e054]" />
                <span className="h-3 w-3 rounded-full bg-[#40bcf4]" />
              </span>
              <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-tight text-white">
                AniBox
              </span>
            </button>
          </div>

          {/* Auth controls — row 1 right on mobile/tablet, right column on desktop */}
          <div className="order-2 flex min-h-[32px] shrink-0 items-center justify-end gap-1.5 sm:gap-2 lg:order-3">
            {!authChecked ? (
              <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-800/70 sm:w-28" />
            ) : authUser ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {authUser.username && (
                  <Link
                    href={`/u/${encodeURIComponent(authUser.username)}`}
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#1c2228] px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white sm:px-2.5"
                    title="Voir mon profil public"
                  >
                    <User className="h-3.5 w-3.5 shrink-0 text-[#00e054]" />
                    <span className="max-w-[84px] truncate sm:max-w-[120px]">
                      @{authUser.username}
                    </span>
                  </Link>
                )}
                {authUser.role === "admin" && (
                  <Link
                    href="/admin"
                    aria-label="Administration"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1.5 text-xs font-semibold text-[#00e054] transition hover:bg-emerald-500/20 sm:px-2.5"
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Déconnexion"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1c2228] px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/60 hover:text-white sm:px-3"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden md:inline">Déconnexion</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#00e054]/50 bg-[#00e054]/10 px-3 py-1.5 text-xs font-semibold text-[#00e054] transition hover:bg-[#00e054] hover:text-[#14181c]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                {supabaseReady ? "Connexion" : "Activer Cloud"}
              </button>
            )}
          </div>

          {/* Navigation tabs — Fluid Functionalism spring indicator (horizontal scroll on mobile, 1 row) */}
          <LayoutGroup id="anibox-main-nav">
            <nav
              aria-label="Navigation principale"
              className="no-scrollbar order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-[#1c2228] p-1 sm:justify-center lg:order-2 lg:w-auto lg:justify-start lg:overflow-visible"
            >
              {(
                [
                  { id: "explore", label: "Explorer", icon: Compass },
                  { id: "foryou", label: "Pour toi", icon: Sparkles },
                  { id: "list", label: "Ma Liste", icon: ListChecks },
                  { id: "diary", label: "Journal", icon: Calendar },
                  { id: "members", label: "Membres", icon: Users },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    onMouseEnter={tab.id === "members" ? prefetchMembers : undefined}
                    onFocus={tab.id === "members" ? prefetchMembers : undefined}
                    className={`relative inline-flex min-h-11 sm:min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 ${
                      isActive ? "text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="anibox-nav-pill"
                        initial={false}
                        style={{ borderRadius: 8 }}
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 38,
                          mass: 0.7,
                        }}
                        className="absolute inset-0 bg-[#2c3440]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${tab.id === "foryou" ? "text-[#00e054]" : ""}`}
                      />
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </LayoutGroup>
        </div>
      </header>

      {/* Announcement Banner rendered below sticky header so header stays locked at y=0 */}
      {bannerSlot}

      {/* Main content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {authError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              aria-label="Fermer l'alerte"
              className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {syncNotice && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              aria-label="Fermer la notification"
              className="rounded p-0.5 text-amber-300 hover:bg-amber-500/20 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {/* Search & Type Filter Bar */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {activeTab === "explore" ? (
            <div className="relative flex-1 max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un animé ou un manga (ex. One Piece, Bleach, Berserk)..."
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-[#1c2228] py-2.5 pl-10 pr-4 text-base sm:text-sm text-white placeholder-slate-400 transition focus:border-[#00e054] focus:outline-none"
              />
            </div>
          ) : activeTab === "members" ? (
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Membres AniBox
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                Explore les profils publics, consulte leurs notes et critiques, et ajoute leurs pépites directement à ta liste.
              </p>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {activeTab === "foryou"
                  ? "Recommandations pour toi"
                  : activeTab === "list"
                    ? "Ma Collection"
                    : "Journal de visionnage & lecture"}
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                {activeTab === "foryou"
                  ? "Sélection 100 % personnelle calculée uniquement à partir de tes favoris et de ce que tu as vu ou lu."
                  : activeTab === "list"
                    ? "Clique sur une œuvre pour ajuster ta note, ton statut ou ton compteur."
                    : "Historique chronologique de tes ajouts et critiques."}
              </p>
            </div>
          )}

          {/* Right control: @pseudo search on Members tab, Media Type Filter on other tabs */}
          {activeTab === "members" ? (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                maxLength={60}
                value={membersQuery}
                onChange={(e) => setMembersQuery(e.target.value)}
                placeholder="Rechercher un @pseudo..."
                aria-label="Rechercher un membre par pseudo"
                className="min-h-11 w-full rounded-xl border border-slate-700 bg-[#1c2228] py-2 pl-10 pr-4 text-base sm:text-sm text-white placeholder-slate-400 transition focus:border-[#00e054] focus:outline-none"
              />
            </div>
          ) : (
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#1c2228] p-1 self-start">
            {(
              [
                { value: "ALL", label: "Tous", icon: Sparkles },
                { value: "ANIME", label: "Animés", icon: Film },
                { value: "MANGA", label: "Mangas", icon: BookOpen },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = mediaFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setMediaFilter(opt.value);
                    setExploreFormat("ALL");
                  }}
                  className={`relative inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "text-[#14181c]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="anibox-media-filter-pill"
                      initial={false}
                      style={{ borderRadius: 8 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 38,
                        mass: 0.7,
                      }}
                      className="absolute inset-0 bg-[#00e054]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* EXPLORE TAB */}
        {activeTab === "explore" && (
          <section>
            {/* Advanced Filters Bar */}
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrer par statut de diffusion"
                value={exploreStatus}
                onChange={(e) => setExploreStatus(e.target.value)}
                className="min-h-11 sm:min-h-8 rounded-lg border border-slate-700/80 bg-[#1c2228] px-3 py-1.5 text-base sm:text-xs text-slate-200 focus:border-[#00e054] focus:outline-none"
              >
                {EXPLORE_STATUSES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par format"
                value={exploreFormat}
                onChange={(e) => setExploreFormat(e.target.value)}
                className="min-h-11 sm:min-h-8 rounded-lg border border-slate-700/80 bg-[#1c2228] px-3 py-1.5 text-base sm:text-xs text-slate-200 focus:border-[#00e054] focus:outline-none"
              >
                {EXPLORE_FORMATS.filter(
                  (f) =>
                    f.scope === "ALL" ||
                    mediaFilter === "ALL" ||
                    f.scope === mediaFilter
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par genre"
                value={exploreGenre}
                onChange={(e) => setExploreGenre(e.target.value)}
                className="min-h-11 sm:min-h-8 rounded-lg border border-slate-700/80 bg-[#1c2228] px-3 py-1.5 text-base sm:text-xs text-slate-200 focus:border-[#00e054] focus:outline-none"
              >
                <option value="ALL">Tous les genres</option>
                {EXPLORE_GENRES.map((genre) => (
                  <option key={genre} value={genre}>
                    {genre}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par année"
                value={exploreYear}
                onChange={(e) => setExploreYear(e.target.value)}
                className="min-h-11 sm:min-h-8 rounded-lg border border-slate-700/80 bg-[#1c2228] px-3 py-1.5 text-base sm:text-xs text-slate-200 focus:border-[#00e054] focus:outline-none"
              >
                <option value="ALL">Toutes les années</option>
                {EXPLORE_YEARS.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>

              <select
                aria-label="Trier les résultats"
                value={exploreSort}
                onChange={(e) => setExploreSort(e.target.value)}
                className="min-h-11 sm:min-h-8 rounded-lg border border-slate-700/80 bg-[#1c2228] px-3 py-1.5 text-base sm:text-xs text-slate-200 focus:border-[#00e054] focus:outline-none"
              >
                {EXPLORE_SORTS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {(exploreStatus !== "ALL" ||
                exploreFormat !== "ALL" ||
                exploreGenre !== "ALL" ||
                exploreYear !== "ALL" ||
                exploreSort !== "") && (
                <button
                  type="button"
                  onClick={() => {
                    setExploreStatus("ALL");
                    setExploreFormat("ALL");
                    setExploreGenre("ALL");
                    setExploreYear("ALL");
                    setExploreSort("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-500 hover:text-white"
                >
                  <X className="h-3 w-3" />
                  Réinitialiser
                </button>
              )}
            </div>

            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-base font-bold tracking-tight text-slate-100">
                {debouncedQuery
                  ? `Résultats pour « ${debouncedQuery} »`
                  : exploreStatus !== "ALL" ||
                      exploreFormat !== "ALL" ||
                      exploreGenre !== "ALL" ||
                      exploreYear !== "ALL" ||
                      exploreSort !== ""
                    ? `Catalogue filtré (${results.length}${hasNextPage ? "+" : ""})`
                    : "Tendances du moment"}
              </h1>
            </div>

            {error && (
              <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-24 text-slate-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#00e054]" />
                Chargement du catalogue...
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                <p className="text-sm font-medium text-slate-300">
                  Aucun résultat trouvé pour « {debouncedQuery} ».
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Essaie le titre japonais/romaji ou anglais (ex. Shingeki no Kyojin, Berserk).
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {results.map((item) => {
                  const entry = entries[item.id];
                  const progressText = entry ? formatProgress(entry) : null;

                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedMedia(item)}
                      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] transition hover:-translate-y-0.5 hover:border-[#00e054]/70 hover:shadow-xl"
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                        {item.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.coverUrl}
                            alt={item.titleDisplay}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-slate-400">
                            Sans affiche
                          </div>
                        )}

                        {/* Top-left type badge */}
                        <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-200 backdrop-blur-xs">
                          {item.type === "ANIME" ? "Animé" : "Manga"}
                        </span>

                        {/* Quick Watchlist toggle button */}
                        <button
                          type="button"
                          aria-label={
                            entry?.status === "WATCHLIST"
                              ? "Retirer de la watchlist"
                              : "Ajouter à la watchlist"
                          }
                          onClick={(e) => handleQuickWatchlist(item, e)}
                          className={`absolute right-2 top-2 rounded-full p-1.5 backdrop-blur-xs transition ${
                            entry?.status === "WATCHLIST"
                              ? "bg-[#40bcf4] text-[#14181c]"
                              : "bg-black/65 text-slate-200 opacity-90 hover:bg-[#40bcf4] hover:text-[#14181c]"
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5 fill-current" />
                        </button>

                        {/* Existing entry overlay badge */}
                        {entry && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2.5 pb-2 pt-6">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                              >
                                {STATUS_LABELS[entry.status]}
                              </span>
                              <StarRatingDisplay value={entry.rating} />
                            </div>
                            {progressText && (
                              <p className="mt-1 text-[11px] font-medium text-slate-300">
                                {progressText}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-2.5">
                        <h2 className="line-clamp-2 text-xs font-semibold text-slate-100 group-hover:text-white">
                          {item.titleDisplay}
                        </h2>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <p className="truncate">
                            {item.seasonYear ?? "—"}
                            {item.type === "ANIME" && item.episodes
                              ? ` • ${item.episodes} ép.`
                              : ""}
                            {item.type === "MANGA" && item.volumes
                              ? ` • ${item.volumes} tomes`
                              : ""}
                          </p>
                          <Link
                            href={`/media/${item.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-slate-400 transition hover:text-[#00e054]"
                            title={`Voir la fiche de ${item.titleDisplay}`}
                          >
                            Fiche
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Infinite scroll sentinel & fallback button */}
            {!loading && results.length > 0 && (
              <div
                ref={loadMoreRef}
                className="mt-8 flex flex-col items-center justify-center py-4"
              >
                {loadingMore ? (
                  <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-[#00e054]" />
                    Chargement de la suite...
                  </div>
                ) : hasNextPage ? (
                  <button
                    type="button"
                    onClick={() => void loadMoreResults()}
                    className="rounded-lg border border-slate-700 bg-[#1c2228] px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-[#00e054] hover:text-white"
                  >
                    Charger plus de résultats
                  </button>
                ) : (
                  <p className="text-xs text-slate-400">
                    Fin des résultats ({results.length} œuvres affichées)
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {/* FOR YOU TAB */}
        {activeTab === "foryou" && (
          <section>
            {recommendationSeeds.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#00e054]" />
                <p className="text-sm font-semibold text-white">
                  {mediaFilter === "ANIME"
                    ? "Aucun animé favori pour le moment"
                    : mediaFilter === "MANGA"
                      ? "Aucun manga favori pour le moment"
                      : "Tes recommandations personnelles arrivent bientôt"}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
                  {mediaFilter !== "ALL"
                    ? `Ajoute ou note au moins 1 ${mediaFilter === "ANIME" ? "animé" : "manga"} (3,5★ et plus, ou en cours / terminé) — ou passe le filtre sur « Tous ».`
                    : "Ajoute ou note au moins 1 ou 2 animés / mangas que tu aimes (3,5★ et plus, ou en cours / terminés) pour générer une sélection taillée sur mesure."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {mediaFilter !== "ALL" && (
                    <button
                      type="button"
                      onClick={() => setMediaFilter("ALL")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#00e054] hover:text-white"
                    >
                      Voir toutes les recommandations
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("explore")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-4 py-2 text-xs font-bold text-[#14181c] transition hover:bg-[#19f06a]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Explorer le catalogue
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#1c2228] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-slate-400">
                      Basé sur tes favoris :
                    </span>
                    {recommendationSeeds.map((seed) => (
                      <span
                        key={seed.id}
                        className="rounded-full border border-[#00e054]/30 bg-[#00e054]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#00e054]"
                      >
                        {seed.title}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={recsLoading}
                    onClick={() => setRecsRefreshNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#00e054] hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${recsLoading ? "animate-spin text-[#00e054]" : ""}`}
                    />
                    Actualiser
                  </button>
                </div>

                {recsError && (
                  <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
                    {recsError}
                  </div>
                )}

                {recsLoading ? (
                  <div className="flex items-center justify-center py-24 text-slate-400">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#00e054]" />
                    Calcul de tes recommandations personnalisées...
                  </div>
                ) : visibleRecommendations.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                    <p className="text-sm font-medium text-slate-300">
                      Aucune nouvelle recommandation trouvée pour ce filtre.
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Clique sur « Actualiser » pour charger d&apos;autres suggestions, ou passe le filtre sur « Tous ».
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {visibleRecommendations.map((rec) => {
                      const item = rec.media;
                      const entry = entries[item.id];
                      const progressText = entry ? formatProgress(entry) : null;

                      return (
                        <article
                          key={item.id}
                          onClick={() => setSelectedMedia(item)}
                          className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] transition hover:-translate-y-0.5 hover:border-[#00e054]/70 hover:shadow-xl"
                        >
                          <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                            {item.coverUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.coverUrl}
                                alt={item.titleDisplay}
                                loading="lazy"
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                                Sans affiche
                              </div>
                            )}

                            {/* Top-left type badge */}
                            <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-200 backdrop-blur-xs">
                              {item.type === "ANIME" ? "Animé" : "Manga"}
                            </span>

                            {/* Multi-seed match badge */}
                            {rec.reasons.length >= 2 && (
                              <span className="absolute left-2 top-8 rounded bg-[#00e054]/90 px-1.5 py-0.5 text-[11px] font-bold text-[#14181c] shadow">
                                {rec.reasons.length}× match
                              </span>
                            )}

                            {/* Quick Watchlist toggle button */}
                            <button
                              type="button"
                              aria-label={
                                entry?.status === "WATCHLIST"
                                  ? "Retirer de la watchlist"
                                  : "Ajouter à la watchlist"
                              }
                              onClick={(e) => handleQuickWatchlist(item, e)}
                              className={`absolute right-2 top-2 rounded-full p-1.5 backdrop-blur-xs transition ${
                                entry?.status === "WATCHLIST"
                                  ? "bg-[#40bcf4] text-[#14181c]"
                                  : "bg-black/65 text-slate-200 opacity-90 hover:bg-[#40bcf4] hover:text-[#14181c]"
                              }`}
                            >
                              <Bookmark className="h-3.5 w-3.5 fill-current" />
                            </button>

                            {/* Existing entry overlay badge */}
                            {entry && (
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2.5 pb-2 pt-6">
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                                  >
                                    {STATUS_LABELS[entry.status]}
                                  </span>
                                  <StarRatingDisplay value={entry.rating} />
                                </div>
                                {progressText && (
                                  <p className="mt-1 text-[11px] font-medium text-slate-300">
                                    {progressText}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-2.5">
                            <div>
                              <h3 className="line-clamp-2 text-xs font-semibold text-slate-100 group-hover:text-white">
                                {item.titleDisplay}
                              </h3>
                              <p
                                className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#00e054]/90"
                                title={formatRecommendationReason(rec.reasons)}
                              >
                                {formatRecommendationReason(rec.reasons)}
                              </p>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                              <p className="truncate">
                                {item.seasonYear ?? "—"}
                                {item.type === "ANIME" && item.episodes
                                  ? ` • ${item.episodes} ép.`
                                  : ""}
                                {item.type === "MANGA" && item.volumes
                                  ? ` • ${item.volumes} tomes`
                                  : ""}
                              </p>
                              <Link
                                href={`/media/${item.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-slate-400 transition hover:text-[#00e054]"
                                title={`Voir la fiche de ${item.titleDisplay}`}
                              >
                                Fiche
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* MY LIST TAB */}
        {activeTab === "list" && (
          <section>
            {/* Status filter pills + AniList Import trigger */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: "ALL", label: `Tous (${listCounts.total})` },
                    { value: "WATCHLIST", label: `Watchlist (${listCounts.watchlist})` },
                    { value: "IN_PROGRESS", label: `En cours (${listCounts.inProgress})` },
                    { value: "COMPLETED", label: `Terminés (${listCounts.completed})` },
                    { value: "DROPPED", label: `Abandonnés (${listCounts.dropped})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => setStatusFilter(pill.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      statusFilter === pill.value
                        ? "border-[#00e054] bg-[#00e054]/15 text-[#00e054]"
                        : "border-slate-700 bg-[#1c2228] text-slate-400 hover:text-white"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#1c2228] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#00e054] hover:text-[#00e054]"
              >
                <Download className="h-3.5 w-3.5 text-[#00e054]" />
                Importer AniList
              </button>
            </div>

            {/* Upcoming episodes countdown strip (Simkl-inspired) */}
            {mediaFilter !== "MANGA" && upcomingEpisodes.length > 0 && (
              <div className="mb-5 rounded-2xl border border-slate-800 bg-[#1c2228]/80 p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-[#40bcf4]" />
                    Prochains épisodes ({upcomingEpisodes.length})
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Tes animés en cours &amp; watchlist
                  </span>
                </div>
                <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                  {upcomingEpisodes.map(({ entry, episode, countdown }) => (
                    <button
                      key={entry.anilistId}
                      type="button"
                      onClick={() => setSelectedMedia(entry.media)}
                      className="group flex w-56 shrink-0 items-center gap-2.5 rounded-xl border border-slate-800 bg-[#14181c] p-2 text-left transition hover:border-[#40bcf4]/60"
                    >
                      {entry.media.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.media.coverUrl}
                          alt={entry.media.titleDisplay}
                          className="h-12 w-9 shrink-0 rounded object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white group-hover:text-[#40bcf4]">
                          {entry.media.titleDisplay}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1 rounded bg-[#40bcf4]/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#40bcf4]">
                          Ép. {episode} · {countdown}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredEntries.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                <p className="text-sm font-medium text-slate-300">
                  Ta liste est encore vide pour ce filtre.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab("explore")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-4 py-2 text-xs font-bold text-[#14181c] hover:bg-[#19f06a]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Explorer le catalogue
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14181c] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#00e054] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5 text-[#00e054]" />
                    Importer depuis AniList
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEntries.map((entry) => {
                  const progressText = formatProgress(entry);
                  const liveAiring = airingSchedule[entry.anilistId];
                  const nextEp =
                    liveAiring?.episode ?? entry.media.nextAiringEpisode ?? null;
                  const nextAt =
                    liveAiring?.airingAt ?? entry.media.nextAiringAt ?? null;
                  const airingCountdown =
                    entry.mediaType === "ANIME" &&
                    (entry.status === "IN_PROGRESS" ||
                      entry.status === "WATCHLIST") &&
                    nextEp &&
                    nextAt &&
                    nowSec > 0
                      ? formatAiringCountdown(nextAt, nowSec)
                      : null;
                  return (
                    <div
                      key={entry.anilistId}
                      onClick={() => setSelectedMedia(entry.media)}
                      className="flex min-w-0 cursor-pointer gap-3 overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] p-3 transition hover:border-[#00e054]/60"
                    >
                      {entry.media.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.media.coverUrl}
                          alt={entry.media.titleDisplay}
                          className="h-24 w-16 shrink-0 rounded-md object-cover"
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                            >
                              {STATUS_LABELS[entry.status]}
                            </span>
                            <StarRatingDisplay value={entry.rating} />
                          </div>
                          <h3 className="mt-1.5 truncate text-sm font-bold text-white">
                            {entry.media.titleDisplay}
                          </h3>
                          {airingCountdown && nextEp && (
                            <p className="mt-1 inline-flex items-center gap-1 rounded bg-[#40bcf4]/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#40bcf4]">
                              <Clock className="h-3 w-3 shrink-0" />
                              Ép. {nextEp} · {airingCountdown}
                            </p>
                          )}
                          {entry.review && (
                            <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                              « {entry.review} »
                            </p>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs text-slate-400">
                            {progressText ??
                              (entry.mediaType === "ANIME" ? "Animé" : "Manga")}
                          </span>
                          {entry.status !== "COMPLETED" &&
                            entry.status !== "DROPPED" && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickIncrement(entry, e)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#14181c] px-2 py-1 text-[11px] font-semibold text-[#00e054] transition hover:border-[#00e054]"
                            >
                              <Plus className="h-3 w-3" />
                              {entry.mediaType === "ANIME" ? "+1 ép." : "+1 tome"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* DIARY TAB */}
        {activeTab === "diary" && (
          <section>
            {allEntries.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                <p className="text-sm font-medium text-slate-300">
                  Ton journal est vide. Logue ton premier animé ou manga !
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {allEntries
                  .filter(
                    (e) => mediaFilter === "ALL" || e.mediaType === mediaFilter
                  )
                  .map((entry) => {
                    const date = new Date(entry.updatedAt).toLocaleDateString(
                      "fr-FR",
                      { day: "2-digit", month: "short", year: "numeric" }
                    );
                    const progressText = formatProgress(entry);
                    return (
                      <div
                        key={entry.anilistId}
                        onClick={() => setSelectedMedia(entry.media)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-800 bg-[#1c2228] p-2.5 transition hover:border-slate-600 sm:gap-4 sm:p-3"
                      >
                        <div className="w-14 shrink-0 text-center text-[11px] font-medium text-slate-400 sm:w-20 sm:text-xs">
                          {date}
                        </div>
                        {entry.media.coverUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={entry.media.coverUrl}
                            alt={entry.media.titleDisplay}
                            className="h-16 w-11 shrink-0 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-sm font-bold text-white">
                              {entry.media.titleDisplay}
                            </h3>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                            >
                              {STATUS_LABELS[entry.status]}
                            </span>
                            {progressText && (
                              <span className="text-xs text-slate-400">
                                {progressText}
                              </span>
                            )}
                          </div>
                          {entry.review && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                              {entry.review}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0">
                          <StarRatingDisplay value={entry.rating} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        )}

        {/* MEMBERS TAB */}
        {activeTab === "members" && (
          <section>
            {membersLoading ? (
              <div className="flex items-center justify-center py-24 text-slate-300">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#00e054]" />
                Chargement des membres...
              </div>
            ) : members.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
                <p className="text-sm font-medium text-slate-200">
                  {debouncedMembersQuery
                    ? `Aucun profil public trouvé pour « ${debouncedMembersQuery} ».`
                    : "Aucun profil public disponible pour le moment."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((member) => {
                  const initial = member.username.charAt(0).toUpperCase() || "A";
                  return (
                    <Link
                      key={member.username}
                      href={`/u/${encodeURIComponent(member.username)}`}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#1c2228] p-5 transition hover:-translate-y-0.5 hover:border-[#00e054]/60"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00e054]/35 bg-[#14181c] font-[family-name:var(--font-display)] text-lg font-extrabold text-[#00e054]">
                              {initial}
                            </div>
                            <div className="min-w-0">
                              <h2 className="truncate text-base font-bold text-white group-hover:text-[#00e054]">
                                @{member.username}
                              </h2>
                              <p className="font-mono text-xs text-slate-400">
                                {member.totalEntries} œuvre
                                {member.totalEntries > 1 ? "s" : ""} ·{" "}
                                {member.completedCount} vu
                                {member.completedCount > 1 ? "s" : ""}
                                {member.reviewsCount > 0
                                  ? ` · ${member.reviewsCount} critique${member.reviewsCount > 1 ? "s" : ""}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-[#00e054]" />
                        </div>

                        {member.bio && (
                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-300">
                            {member.bio}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 grid grid-cols-4 gap-2">
                        {[0, 1, 2, 3].map((slot) => {
                          const cover = member.previewCovers[slot];
                          return cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={slot}
                              src={cover}
                              alt=""
                              aria-hidden="true"
                              loading="lazy"
                              className="aspect-[2/3] w-full rounded-md bg-slate-900 object-cover"
                            />
                          ) : (
                            <div
                              key={slot}
                              className="aspect-[2/3] w-full rounded-md border border-slate-800/80 bg-[#14181c]/70"
                            />
                          );
                        })}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Log / Detail Modal */}
      {selectedMedia && (
        <LogModal
          key={selectedMedia.id}
          media={selectedMedia}
          existingEntry={entries[selectedMedia.id] ?? null}
          onClose={() => setSelectedMedia(null)}
          onSave={handleSaveEntry}
          onDelete={handleDeleteEntry}
          onSelectRelated={handleSelectRelated}
        />
      )}

      {/* Auth / Supabase Modal */}
      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthSuccess={() => setAuthError(null)}
        />
      )}

      {/* AniList 1-Click Import Modal */}
      {showImportModal && (
        <AniListImportModal
          existingIds={existingEntryIds}
          isAuthenticated={Boolean(authUser)}
          onClose={() => setShowImportModal(false)}
          onImported={handleAniListImported}
        />
      )}
    </div>
    </MotionConfig>
  );
}
