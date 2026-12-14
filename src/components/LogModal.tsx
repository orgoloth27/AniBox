"use client";

import { useEffect, useRef, useState } from "react";
import { useModalA11y } from "@/hooks/useModalA11y";
import {
  Bookmark,
  Check,
  Clock,
  Minus,
  Plus,
  Trash2,
  X,
  XCircle,
  ArrowRight,
} from "lucide-react";
import type { EntryStatus, MediaItem, UserEntry } from "@/lib/types";
import { StarRatingInput } from "./StarRating";

interface LogModalProps {
  media: MediaItem;
  existingEntry: UserEntry | null;
  onClose: () => void;
  onSave: (entry: UserEntry) => void;
  onDelete: (anilistId: number) => void;
  onSelectRelated: (id: number) => void;
}

const STATUS_OPTIONS: Array<{
  value: EntryStatus;
  label: string;
  icon: typeof Check;
  activeClass: string;
}> = [
  {
    value: "WATCHLIST",
    label: "Watchlist",
    icon: Bookmark,
    activeClass: "border-[#40bcf4] bg-[#40bcf4]/15 text-[#40bcf4]",
  },
  {
    value: "IN_PROGRESS",
    label: "En cours",
    icon: Clock,
    activeClass: "border-[#ff8000] bg-[#ff8000]/15 text-[#ff8000]",
  },
  {
    value: "COMPLETED",
    label: "Terminé",
    icon: Check,
    activeClass: "border-[#00e054] bg-[#00e054]/15 text-[#00e054]",
  },
  {
    value: "DROPPED",
    label: "Abandonné",
    icon: XCircle,
    activeClass: "border-rose-500 bg-rose-500/15 text-rose-400",
  },
];

function getMaxReleasedEpisodes(m: MediaItem): number | null {
  if (m.type !== "ANIME") return null;
  if (m.status === "NOT_YET_RELEASED") return 0;
  if (m.nextAiringEpisode && m.nextAiringEpisode > 0) {
    return Math.max(0, m.nextAiringEpisode - 1);
  }
  return m.episodes ?? null;
}

function clampProgress(val: number, max: number | null): number {
  const safe = Number.isFinite(val) ? Math.floor(val) : 0;
  const nonNegative = Math.max(0, safe);
  return max !== null ? Math.min(max, nonNegative) : nonNegative;
}

export function LogModal({
  media,
  existingEntry,
  onClose,
  onSave,
  onDelete,
  onSelectRelated,
}: LogModalProps) {
  const [detailedMedia, setDetailedMedia] = useState<MediaItem>(media);
  const [loadingDetails, setLoadingDetails] = useState(true);

  const initialMaxEpisodes = getMaxReleasedEpisodes(media);
  const [status, setStatus] = useState<EntryStatus>(
    existingEntry?.status ??
      (media.status === "NOT_YET_RELEASED"
        ? "WATCHLIST"
        : media.status === "RELEASING"
          ? "IN_PROGRESS"
          : "COMPLETED")
  );
  const [progressEpisodes, setProgressEpisodes] = useState<number>(
    clampProgress(
      existingEntry?.progressEpisodes ??
        (media.type === "ANIME" && initialMaxEpisodes ? initialMaxEpisodes : 0),
      initialMaxEpisodes
    )
  );
  const [progressVolumes, setProgressVolumes] = useState<number>(
    existingEntry?.progressVolumes ?? 0
  );
  const [progressChapters, setProgressChapters] = useState<number>(
    existingEntry?.progressChapters ?? 0
  );
  const [rating, setRating] = useState<number | null>(
    existingEntry?.rating ?? null
  );
  const [review, setReview] = useState<string>(existingEntry?.review ?? "");
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalA11y(true, onClose, dialogRef);

  const maxEpisodes = getMaxReleasedEpisodes(detailedMedia);
  const maxVolumes =
    detailedMedia.status === "NOT_YET_RELEASED" ? 0 : detailedMedia.volumes;
  const maxChapters =
    detailedMedia.status === "NOT_YET_RELEASED" ? 0 : detailedMedia.chapters;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/media/${media.id}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data?.item) {
          const item = data.item as MediaItem;
          setDetailedMedia(item);
          const nextMaxEp = getMaxReleasedEpisodes(item);
          if (nextMaxEp !== null) {
            setProgressEpisodes((v) => clampProgress(v, nextMaxEp));
          }
          if (item.status === "NOT_YET_RELEASED") {
            setProgressVolumes(0);
            setProgressChapters(0);
          }
        }
      })
      .catch(() => {
        // Fallback to initial media object
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetails(false);
      });
    return () => {
      controller.abort();
    };
  }, [media.id]);

  const handleStatusChange = (next: EntryStatus) => {
    setStatus(next);
    if (next === "COMPLETED") {
      if (detailedMedia.type === "ANIME" && maxEpisodes !== null) {
        setProgressEpisodes(maxEpisodes);
      }
      if (detailedMedia.type === "MANGA") {
        if (maxVolumes !== null) setProgressVolumes(maxVolumes);
        if (maxChapters !== null) setProgressChapters(maxChapters);
      }
    }
    if (next === "WATCHLIST" && !existingEntry) {
      setProgressEpisodes(0);
      setProgressVolumes(0);
      setProgressChapters(0);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const now = new Date().toISOString();
    onSave({
      anilistId: detailedMedia.id,
      mediaType: detailedMedia.type,
      status,
      progressEpisodes: clampProgress(progressEpisodes, maxEpisodes),
      progressVolumes: clampProgress(progressVolumes, maxVolumes),
      progressChapters: clampProgress(progressChapters, maxChapters),
      rating,
      review: review.trim(),
      loggedAt: existingEntry?.loggedAt ?? now,
      updatedAt: now,
      media: detailedMedia,
    });
  };

  const seasonRelations = (detailedMedia.relations ?? []).filter((rel) =>
    ["PREQUEL", "SEQUEL"].includes(rel.relationType)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#1c2228] shadow-2xl focus:outline-none"
      >
        {/* Banner header */}
        <div className="relative h-28 w-full shrink-0 overflow-hidden bg-slate-900">
          {detailedMedia.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={detailedMedia.bannerUrl}
              alt=""
              className="h-full w-full object-cover opacity-50"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-r from-[#1c2228] via-[#24303c] to-[#1c2228]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1c2228] via-[#1c2228]/40 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute right-3 top-3 inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-full bg-black/50 p-2 text-slate-300 transition hover:bg-black/80 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="overflow-y-auto px-4 pb-4 sm:px-6">
          {/* Poster + Title */}
          <div className="-mt-14 mb-5 flex gap-3 sm:gap-4">
            {detailedMedia.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={detailedMedia.coverUrl}
                alt={detailedMedia.titleDisplay}
                className="relative z-10 h-36 w-24 shrink-0 rounded-lg border border-slate-700 object-cover shadow-lg"
              />
            ) : (
              <div className="relative z-10 flex h-36 w-24 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-xs text-slate-400">
                Pas d&apos;image
              </div>
            )}

            <div className="min-w-0 flex-1 pt-14">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#00e054]">
                  {detailedMedia.type === "ANIME" ? "Animé" : "Manga"}
                </span>
                {detailedMedia.format &&
                  detailedMedia.format !== detailedMedia.type && (
                    <span className="whitespace-nowrap text-xs text-slate-400">
                      {detailedMedia.format}
                    </span>
                  )}
                {detailedMedia.seasonYear && (
                  <span className="whitespace-nowrap text-xs text-slate-400">
                    {detailedMedia.seasonYear}
                  </span>
                )}
                {detailedMedia.averageScore && (
                  <span className="whitespace-nowrap rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                    AniList {detailedMedia.averageScore}%
                  </span>
                )}
              </div>
              <h2
                id="log-modal-title"
                className="mt-1 text-lg font-bold leading-snug text-white sm:text-xl"
              >
                {detailedMedia.titleDisplay}
              </h2>
              {detailedMedia.titleEnglish &&
                detailedMedia.titleRomaji !== detailedMedia.titleEnglish && (
                  <p className="text-xs text-slate-400">
                    {detailedMedia.titleRomaji}
                  </p>
                )}
            </div>
          </div>

          {/* Related Seasons (Prequel / Sequel) */}
          {seasonRelations.length > 0 && (
            <div className="mb-5 rounded-xl border border-slate-800 bg-[#14181c] p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Autres saisons / suites liées
              </p>
              <div className="flex flex-wrap gap-2">
                {seasonRelations.map((rel) => (
                  <button
                    key={`${rel.relationType}-${rel.id}`}
                    type="button"
                    onClick={() => onSelectRelated(rel.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1c2228] px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-[#00e054] hover:text-white"
                  >
                    <span className="text-[10px] font-semibold uppercase text-[#40bcf4]">
                      {rel.relationType === "PREQUEL" ? "Précédent" : "Suite"}
                    </span>
                    <span className="max-w-[180px] truncate">{rel.title}</span>
                    {rel.seasonYear && (
                      <span className="text-slate-500">({rel.seasonYear})</span>
                    )}
                    <ArrowRight className="h-3 w-3 text-slate-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {loadingDetails && (
            <p className="mb-4 text-xs text-slate-500">
              Chargement des saisons liées...
            </p>
          )}

          {/* Status buttons */}
          <div className="mb-5">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Statut
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STATUS_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleStatusChange(opt.value)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? opt.activeClass
                        : "border-slate-700 bg-[#14181c] text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick progress counters */}
          <div className="mb-5 rounded-xl border border-slate-800 bg-[#14181c] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Compteur rapide
              </span>
              {detailedMedia.type === "ANIME" && (
                <span className="text-xs text-slate-500">
                  {detailedMedia.status === "NOT_YET_RELEASED"
                    ? "Pas encore diffusé (0 ép. sorti)"
                    : detailedMedia.nextAiringEpisode
                      ? `Sortis : ${maxEpisodes} ép.${detailedMedia.episodes ? ` / ${detailedMedia.episodes}` : ""}`
                      : detailedMedia.episodes
                        ? `Total : ${detailedMedia.episodes} ép.`
                        : "En cours"}
                </span>
              )}
              {detailedMedia.type === "MANGA" && (
                <span className="text-xs text-slate-500">
                  {detailedMedia.status === "NOT_YET_RELEASED"
                    ? "Pas encore paru"
                    : (
                      <>
                        {detailedMedia.volumes ? `${detailedMedia.volumes} tomes` : "En cours"}
                        {detailedMedia.chapters ? ` • ${detailedMedia.chapters} chap.` : ""}
                      </>
                    )}
                </span>
              )}
            </div>

            {detailedMedia.type === "ANIME" ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <span className="shrink-0 whitespace-nowrap text-sm text-slate-300">
                  Épisodes vus
                </span>
                <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    aria-label="Retirer un épisode"
                    disabled={progressEpisodes <= 0}
                    onClick={() => setProgressEpisodes((v) => Math.max(0, v - 1))}
                    className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={maxEpisodes ?? 9999}
                    disabled={maxEpisodes === 0}
                    value={progressEpisodes}
                    onChange={(e) =>
                      setProgressEpisodes(
                        clampProgress(Number(e.target.value) || 0, maxEpisodes)
                      )
                    }
                    className="min-h-11 sm:min-h-8 w-16 rounded-md border border-slate-700 bg-[#1c2228] px-2 py-1 text-center text-base sm:text-sm font-semibold text-white focus:border-[#00e054] focus:outline-none disabled:opacity-50 sm:w-20"
                  />
                  <button
                    type="button"
                    aria-label="Ajouter un épisode"
                    disabled={maxEpisodes !== null && progressEpisodes >= maxEpisodes}
                    onClick={() =>
                      setProgressEpisodes((v) => clampProgress(v + 1, maxEpisodes))
                    }
                    className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-[#00e054] hover:text-[#00e054] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-slate-300">Tomes lus</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Retirer un tome"
                      disabled={progressVolumes <= 0}
                      onClick={() => setProgressVolumes((v) => Math.max(0, v - 1))}
                      className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={maxVolumes ?? 9999}
                      disabled={maxVolumes === 0}
                      value={progressVolumes}
                      onChange={(e) =>
                        setProgressVolumes(
                          clampProgress(Number(e.target.value) || 0, maxVolumes)
                        )
                      }
                      className="min-h-11 sm:min-h-8 w-16 rounded-md border border-slate-700 bg-[#1c2228] px-2 py-1 text-center text-base sm:text-sm font-semibold text-white focus:border-[#00e054] focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      aria-label="Ajouter un tome"
                      disabled={maxVolumes !== null && progressVolumes >= maxVolumes}
                      onClick={() =>
                        setProgressVolumes((v) => clampProgress(v + 1, maxVolumes))
                      }
                      className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-[#00e054] hover:text-[#00e054] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-slate-300">Chapitres</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Retirer un chapitre"
                      disabled={progressChapters <= 0}
                      onClick={() => setProgressChapters((v) => Math.max(0, v - 1))}
                      className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={maxChapters ?? 99999}
                      disabled={maxChapters === 0}
                      value={progressChapters}
                      onChange={(e) =>
                        setProgressChapters(
                          clampProgress(Number(e.target.value) || 0, maxChapters)
                        )
                      }
                      className="min-h-11 sm:min-h-8 w-16 rounded-md border border-slate-700 bg-[#1c2228] px-2 py-1 text-center text-base sm:text-sm font-semibold text-white focus:border-[#00e054] focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      aria-label="Ajouter un chapitre"
                      disabled={maxChapters !== null && progressChapters >= maxChapters}
                      onClick={() =>
                        setProgressChapters((v) => clampProgress(v + 1, maxChapters))
                      }
                      className="rounded-md border border-slate-700 bg-[#1c2228] p-1.5 text-slate-300 hover:border-[#00e054] hover:text-[#00e054]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Rating */}
          <div className="mb-5">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ta note
            </label>
            <StarRatingInput value={rating} onChange={setRating} />
          </div>

          {/* Review */}
          <div className="mb-5">
            <label
              htmlFor="anibox-review"
              className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Critique / Note perso (optionnel)
            </label>
            <textarea
              id="anibox-review"
              rows={3}
              maxLength={2000}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Un arc incroyable, fin de saison mémorable..."
              className="w-full rounded-xl border border-slate-700 bg-[#14181c] p-3 text-base sm:text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
            />
          </div>

          {/* Synopsis */}
          {detailedMedia.description && (
            <details className="mb-6 rounded-xl border border-slate-800 bg-[#14181c] p-3 text-xs text-slate-400">
              <summary className="cursor-pointer font-medium text-slate-300">
                Synopsis (AniList EN)
              </summary>
              <p className="mt-2 whitespace-pre-line leading-relaxed">
                {detailedMedia.description}
              </p>
            </details>
          )}

          </div>

          {/* Sticky Actions Footer */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-800 bg-[#1c2228] px-6 py-4">
            {existingEntry ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (submitting) return;
                  setSubmitting(true);
                  onDelete(detailedMedia.id);
                }}
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Retirer de ma liste
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-11 sm:min-h-9 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 sm:min-h-9 rounded-lg bg-[#00e054] px-5 py-2 text-xs font-bold text-[#14181c] transition hover:bg-[#19f06a] disabled:opacity-60"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
