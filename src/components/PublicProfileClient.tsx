"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Film,
  Globe,
  Heart,
  Loader2,
  Lock,
  MessageSquareQuote,
  Pencil,
  Sparkles,
  Star,
  Tv,
  X,
} from "lucide-react";
import type { PublicProfileData } from "@/lib/public-profile";
import type { EntryStatus, MediaType } from "@/lib/types";
import { StarRatingDisplay } from "@/components/StarRating";
import { ShareButton } from "@/components/ShareButton";

type CollectionTab = "ALL" | "COMPLETED" | "IN_PROGRESS" | "WATCHLIST" | "REVIEWS";
type TypeFilter = "ALL" | MediaType;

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

interface PublicProfileClientProps {
  profile: PublicProfileData;
  joinedLabel: string;
}

export function PublicProfileClient({
  profile,
  joinedLabel,
}: PublicProfileClientProps) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [isPublic, setIsPublic] = useState(profile.isPublic);

  const [activeTab, setActiveTab] = useState<CollectionTab>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");

  const [showEditModal, setShowEditModal] = useState(false);
  const [draftUsername, setDraftUsername] = useState(profile.username);
  const [draftBio, setDraftBio] = useState(profile.bio ?? "");
  const [draftPublic, setDraftPublic] = useState(profile.isPublic);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const maxBucketCount = useMemo(
    () =>
      Math.max(
        1,
        ...profile.stats.ratingDistribution.map((b) => b.count)
      ),
    [profile.stats.ratingDistribution]
  );

  const scopedEntries = useMemo(
    () =>
      profile.entries.filter(
        (entry) => typeFilter === "ALL" || entry.mediaType === typeFilter
      ),
    [profile.entries, typeFilter]
  );

  const tabCounts = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let watchlist = 0;
    let reviews = 0;
    for (const e of scopedEntries) {
      if (e.status === "COMPLETED") completed++;
      else if (e.status === "IN_PROGRESS") inProgress++;
      else if (e.status === "WATCHLIST") watchlist++;
      if (e.review && e.review.trim().length > 0) reviews++;
    }
    return {
      total: scopedEntries.length,
      completed,
      inProgress,
      watchlist,
      reviews,
    };
  }, [scopedEntries]);

  const filteredEntries = useMemo(() => {
    return scopedEntries.filter((entry) => {
      if (activeTab === "REVIEWS") {
        return Boolean(entry.review && entry.review.trim().length > 0);
      }
      if (activeTab !== "ALL" && entry.status !== activeTab) return false;
      return true;
    });
  }, [scopedEntries, activeTab]);

  useEffect(() => {
    if (!showEditModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        setShowEditModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showEditModal, saving]);

  const openEditModal = () => {
    setDraftUsername(username);
    setDraftBio(bio);
    setDraftPublic(isPublic);
    setSaveError(null);
    setShowEditModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: draftUsername.trim(),
          bio: draftBio.trim(),
          isPublic: draftPublic,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Impossible d'enregistrer le profil.");
        return;
      }

      const updated = data.profile as {
        username: string;
        bio: string | null;
        isPublic: boolean;
      };
      const previousUsername = username;
      setUsername(updated.username);
      setBio(updated.bio ?? "");
      setIsPublic(updated.isPublic);
      setShowEditModal(false);
      toast.success("Profil mis à jour !");

      if (updated.username.toLowerCase() !== previousUsername.toLowerCase()) {
        router.replace(`/u/${encodeURIComponent(updated.username)}`);
      } else {
        router.refresh();
      }
    } catch {
      setSaveError("Erreur réseau. Réessaie dans un instant.");
    } finally {
      setSaving(false);
    }
  };

  const initialLetter = username.charAt(0).toUpperCase() || "A";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#14181c] text-slate-100">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#14181c]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour sur AniBox
            </Link>

            <div className="flex items-center gap-2">
              {profile.isOwner && (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1c2228] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#00e054] hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#00e054]" />
                  Modifier le profil
                </button>
              )}
              {isPublic && (
                <ShareButton
                  label="Partager"
                  toastMessage="Lien du profil copié !"
                />
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8">
          {/* Cinematic Profile Hero */}
          <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#1c2228]">
            {profile.heroBannerUrl && (
              <div className="relative h-36 w-full overflow-hidden sm:h-44">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profile.heroBannerUrl}
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1c2228] via-[#1c2228]/60 to-transparent" />
              </div>
            )}

            <div
              className={`relative px-6 pb-6 ${
                profile.heroBannerUrl ? "-mt-12 pt-0" : "pt-6"
              }`}
            >
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                {/* Identity */}
                <div className="flex items-start gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#00e054]/40 bg-[#14181c] font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#00e054] shadow-lg">
                    {initialLetter}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-extrabold tracking-tight text-white">
                        @{username}
                      </h1>
                      {!isPublic && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          <Lock className="h-3 w-3" />
                          Profil privé
                        </span>
                      )}
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <Calendar className="h-3.5 w-3.5" />
                      Membre depuis {joinedLabel}
                    </p>
                    {bio ? (
                      <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-200">
                        {bio}
                      </p>
                    ) : profile.isOwner ? (
                      <button
                        type="button"
                        onClick={openEditModal}
                        className="mt-2 block text-xs font-medium text-[#00e054] hover:underline"
                      >
                        + Ajouter une courte bio à ton profil
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Key Stats Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  <div className="rounded-xl border border-slate-800 bg-[#14181c]/90 px-3.5 py-2.5 text-center">
                    <p className="font-mono text-lg font-bold text-[#00e054]">
                      {profile.stats.completed}
                    </p>
                    <p className="text-[11px] text-slate-400">Vus / Lus</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#14181c]/90 px-3.5 py-2.5 text-center">
                    <p className="font-mono text-lg font-bold text-[#ff8000]">
                      {profile.stats.inProgress}
                    </p>
                    <p className="text-[11px] text-slate-400">En cours</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#14181c]/90 px-3.5 py-2.5 text-center">
                    <p className="font-mono text-lg font-bold text-[#40bcf4]">
                      {profile.stats.watchlist}
                    </p>
                    <p className="text-[11px] text-slate-400">Watchlist</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#14181c]/90 px-3.5 py-2.5 text-center">
                    <p className="inline-flex items-center justify-center gap-1 font-mono text-lg font-bold text-slate-100">
                      <Tv className="h-3.5 w-3.5 text-slate-400" />
                      {profile.stats.episodesWatched}
                    </p>
                    <p className="text-[11px] text-slate-400">Épisodes</p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-slate-800 bg-[#14181c]/90 px-3.5 py-2.5 text-center sm:col-span-1">
                    <p className="inline-flex items-center justify-center gap-1 font-mono text-lg font-bold text-amber-300">
                      <Star className="h-4 w-4 fill-current" />
                      {profile.stats.averageRating ?? "—"}
                    </p>
                    <p className="text-[11px] text-slate-400">Moyenne</p>
                  </div>
                </div>
              </div>

              {/* Letterboxd-style Rating Distribution Bar */}
              {profile.stats.averageRating !== null && (
                <div className="mt-6 flex flex-col gap-3 border-t border-slate-800/80 pt-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">
                      Répartition des notes
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {profile.stats.reviewsCount > 0
                        ? `${profile.stats.reviewsCount} critique${profile.stats.reviewsCount > 1 ? "s" : ""} publiée${profile.stats.reviewsCount > 1 ? "s" : ""}`
                        : "Basé sur les œuvres notées"}
                      {profile.stats.volumesRead > 0
                        ? ` · ${profile.stats.volumesRead} tomes lus`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-end gap-2">
                    {profile.stats.ratingDistribution.map((bucket) => {
                      const heightPct =
                        bucket.count === 0
                          ? 8
                          : Math.max(18, Math.round((bucket.count / maxBucketCount) * 100));
                      return (
                        <div
                          key={bucket.star}
                          className="flex flex-col items-center gap-1"
                          title={`${bucket.star}★ : ${bucket.count} œuvre${bucket.count > 1 ? "s" : ""}`}
                        >
                          <div className="flex h-10 w-8 items-end overflow-hidden rounded bg-[#14181c] p-0.5">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-sm transition-all ${
                                bucket.count > 0
                                  ? "bg-[#00e054]/80"
                                  : "bg-slate-800"
                              }`}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-400">
                            {bucket.star}★
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Top 4 Favorites (Letterboxd Four Favorites) */}
          {profile.favorites.length > 0 && (
            <section className="mt-8">
              <div className="mb-4 flex items-center gap-2">
                <Heart className="h-4 w-4 text-[#00e054]" />
                <h2 className="text-base font-bold tracking-tight text-white">
                  Favoris
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {profile.favorites.map((fav) => (
                  <Link
                    key={fav.anilistId}
                    href={`/media/${fav.anilistId}`}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-[#00e054]/30 bg-[#1c2228] transition hover:-translate-y-0.5 hover:border-[#00e054]"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                      {fav.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={fav.coverUrl}
                          alt={fav.titleDisplay}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          Sans affiche
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-3 pb-2.5 pt-8">
                        <StarRatingDisplay value={fav.rating} />
                        <h3 className="mt-1 line-clamp-2 text-xs font-bold text-white">
                          {fav.titleDisplay}
                        </h3>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Filterable Collection & Reviews */}
          <section className="mt-10">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Status tabs — Fluid Functionalism spring pill */}
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#1c2228] p-1">
                {(
                  [
                    { id: "ALL", label: `Tous (${tabCounts.total})` },
                    { id: "COMPLETED", label: `Terminés (${tabCounts.completed})` },
                    { id: "IN_PROGRESS", label: `En cours (${tabCounts.inProgress})` },
                    { id: "WATCHLIST", label: `Watchlist (${tabCounts.watchlist})` },
                    { id: "REVIEWS", label: `Critiques (${tabCounts.reviews})` },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active ? "text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="profile-status-pill"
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
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Media type filter */}
              <div className="flex items-center gap-1 self-start rounded-xl border border-slate-800 bg-[#1c2228] p-1">
                {(
                  [
                    { value: "ALL", label: "Tous", icon: Sparkles },
                    { value: "ANIME", label: "Animés", icon: Film },
                    { value: "MANGA", label: "Mangas", icon: BookOpen },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = typeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTypeFilter(opt.value)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "text-[#14181c]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="profile-type-pill"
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
            </div>

            {filteredEntries.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center text-sm text-slate-300">
                {activeTab === "REVIEWS"
                  ? "Aucune critique écrite pour le moment."
                  : "Aucune œuvre enregistrée dans cette catégorie."}
              </div>
            ) : activeTab === "REVIEWS" ? (
              <div className="space-y-3">
                {filteredEntries.map((entry) => (
                  <Link
                    key={entry.anilistId}
                    href={`/media/${entry.anilistId}`}
                    className="flex gap-4 rounded-xl border border-slate-800 bg-[#1c2228] p-4 transition hover:border-[#00e054]/60"
                  >
                    {entry.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.coverUrl}
                        alt={entry.titleDisplay}
                        loading="lazy"
                        className="h-24 w-16 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">
                          {entry.titleDisplay}
                        </h3>
                        <StarRatingDisplay value={entry.rating} />
                      </div>
                      <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-slate-200">
                        <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-[#00e054]" />
                        <span>{entry.review}</span>
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {filteredEntries.map((entry) => (
                  <Link
                    key={entry.anilistId}
                    href={`/media/${entry.anilistId}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#1c2228] transition hover:-translate-y-0.5 hover:border-[#00e054]/60"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
                      {entry.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.coverUrl}
                          alt={entry.titleDisplay}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          Sans affiche
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2.5 pb-2 pt-6">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                          >
                            {STATUS_LABELS[entry.status]}
                          </span>
                          <StarRatingDisplay value={entry.rating} />
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-2.5">
                      <h3 className="line-clamp-2 text-xs font-semibold text-slate-100 group-hover:text-white">
                        {entry.titleDisplay}
                      </h3>
                      {entry.review?.trim() && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] italic text-slate-400">
                          « {entry.review.trim()} »
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </main>

        {/* Edit Profile Modal (Owner Only) */}
        {showEditModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
            onClick={() => !saving && setShowEditModal(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#1c2228] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2
                  id="edit-profile-title"
                  className="text-lg font-bold text-white"
                >
                  Modifier mon profil
                </h2>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowEditModal(false)}
                  aria-label="Fermer"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="profile-username"
                    className="mb-1.5 block text-xs font-semibold text-slate-200"
                  >
                    Pseudo public
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      @
                    </span>
                    <input
                      id="profile-username"
                      type="text"
                      required
                      minLength={3}
                      maxLength={30}
                      pattern="[a-zA-Z0-9_-]+"
                      value={draftUsername}
                      onChange={(e) => setDraftUsername(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#14181c] py-2 pl-7 pr-3 text-sm text-white focus:border-[#00e054] focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    3 à 30 caractères (lettres, chiffres, tirets et underscores).
                  </p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="profile-bio"
                      className="text-xs font-semibold text-slate-200"
                    >
                      Bio
                    </label>
                    <span className="font-mono text-[11px] text-slate-400">
                      {draftBio.length}/280
                    </span>
                  </div>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    maxLength={280}
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="Fan de shonen, seinen et de cinéma japonais..."
                    className="w-full resize-none rounded-xl border border-slate-700 bg-[#14181c] p-3 text-sm text-white placeholder-slate-400 focus:border-[#00e054] focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-[#14181c] p-3.5">
                  <input
                    type="checkbox"
                    checked={draftPublic}
                    onChange={(e) => setDraftPublic(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#00e054]"
                  />
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      {draftPublic ? (
                        <Globe className="h-3.5 w-3.5 text-[#00e054]" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      Profil public
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Si désactivé, toi seul peux consulter ta page /u/{draftUsername || username}.
                    </p>
                  </div>
                </label>

                {saveError && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {saveError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setShowEditModal(false)}
                    className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-4 py-2 text-xs font-bold text-[#14181c] transition hover:bg-[#19f06a] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Enregistrer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
