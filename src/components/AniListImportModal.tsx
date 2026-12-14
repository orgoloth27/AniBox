"use client";

import { useCallback, useRef, useState } from "react";
import { useModalA11y } from "@/hooks/useModalA11y";
import {
  BookOpen,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Search,
  X,
} from "lucide-react";
import type { UserEntry } from "@/lib/types";

interface AniListImportModalProps {
  existingIds: Set<number>;
  isAuthenticated: boolean;
  onClose: () => void;
  onImported: (entries: UserEntry[], overwrite: boolean) => void;
}

interface PreviewData {
  username: string;
  animeCount: number;
  mangaCount: number;
  total: number;
  truncated: boolean;
  entries: UserEntry[];
}

export function AniListImportModal({
  existingIds,
  isAuthenticated,
  onClose,
  onImported,
}: AniListImportModalProps) {
  const [username, setUsername] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleSafeClose = useCallback(() => {
    if (!importing) onClose();
  }, [importing, onClose]);

  useModalA11y(true, handleSafeClose, dialogRef);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim().replace(/^@/, "");
    if (!trimmed) return;
    setError(null);
    setPreview(null);
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/import/anilist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmed, preview: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible d'analyser ce profil AniList.");
        return;
      }
      setPreview(data as PreviewData);
    } catch {
      setError("Erreur réseau lors de la connexion à AniList.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    setError(null);
    setImporting(true);
    try {
      const res = await fetch("/api/import/anilist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: preview.username,
          preview: false,
          overwriteExisting,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors de l'import.");
        return;
      }
      onImported((data.entries ?? []) as UserEntry[], overwriteExisting);
      onClose();
    } catch {
      setError("Erreur réseau lors de l'import.");
    } finally {
      setImporting(false);
    }
  };

  const newEntriesCount = preview
    ? preview.entries.filter((e) => !existingIds.has(e.anilistId)).length
    : 0;
  const alreadyPresentCount = preview ? preview.total - newEntriesCount : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anilist-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !importing) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-[#1c2228] p-5 shadow-2xl focus:outline-none sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="anilist-import-title"
              className="flex items-center gap-2 text-lg font-bold text-white"
            >
              <Download className="h-4 w-4 shrink-0 text-[#00e054]" />
              Importer depuis AniList
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Récupère ta liste publique d&apos;animés, mangas, notes et progressions en 1 clic.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            aria-label="Fermer"
            className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-3">
          <div>
            <label
              htmlFor="anilist-username-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Pseudo AniList public
            </label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="anilist-username-input"
                  type="text"
                  required
                  maxLength={40}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex. Josh"
                  disabled={loadingPreview || importing}
                  className="min-h-11 sm:min-h-9 w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-base sm:text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={loadingPreview || importing || !username.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#242c34] px-3 py-2 text-xs font-semibold text-white transition hover:border-[#00e054] hover:text-[#00e054] disabled:opacity-50"
              >
                {loadingPreview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Analyser"
                )}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {preview && (
          <div className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-[#14181c] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-xs font-semibold text-white">
                @{preview.username}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#00e054]/10 px-2 py-0.5 text-[11px] font-semibold text-[#00e054]">
                <CheckCircle2 className="h-3 w-3" />
                {preview.total} œuvre{preview.total > 1 ? "s" : ""}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#1c2228] px-3 py-2">
                <Film className="h-4 w-4 shrink-0 text-[#40bcf4]" />
                <div>
                  <p className="font-mono text-sm font-bold text-white">
                    {preview.animeCount}
                  </p>
                  <p className="text-[11px] text-slate-400">Animés</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#1c2228] px-3 py-2">
                <BookOpen className="h-4 w-4 shrink-0 text-[#ff8000]" />
                <div>
                  <p className="font-mono text-sm font-bold text-white">
                    {preview.mangaCount}
                  </p>
                  <p className="text-[11px] text-slate-400">Mangas</p>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300">
              <strong className="text-white">{newEntriesCount}</strong> nouvelle
              {newEntriesCount > 1 ? "s" : ""} œuvre
              {newEntriesCount > 1 ? "s" : ""} à ajouter
              {alreadyPresentCount > 0 && (
                <>
                  {" "}
                  ·{" "}
                  <span className="text-slate-400">
                    {alreadyPresentCount} déjà dans ta liste
                  </span>
                </>
              )}
              .
            </p>

            {preview.truncated && (
              <p className="text-[11px] text-amber-300">
                Limite de 300 œuvres par import (les plus récentes ont été sélectionnées).
              </p>
            )}

            {alreadyPresentCount > 0 && (
              <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="mt-0.5 rounded border-slate-600 bg-[#1c2228] accent-[#00e054]"
                />
                <span>
                  Mettre à jour aussi les {alreadyPresentCount} œuvre
                  {alreadyPresentCount > 1 ? "s" : ""} déjà présentes (statut, progression et note)
                </span>
              </label>
            )}

            {!isAuthenticated && (
              <p className="text-[11px] text-slate-400">
                Mode local : l&apos;import sera sauvegardé dans ce navigateur (connecte-toi pour synchroniser dans le cloud).
              </p>
            )}

            <button
              type="button"
              onClick={handleImport}
              disabled={
                importing || (!overwriteExisting && newEntriesCount === 0)
              }
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00e054] py-2.5 text-xs font-bold text-[#14181c] transition hover:bg-[#19f06a] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Import en cours...
                </>
              ) : !overwriteExisting && newEntriesCount === 0 ? (
                "Tout est déjà dans ta liste"
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Importer{" "}
                  {overwriteExisting ? preview.total : newEntriesCount} œuvre
                  {(overwriteExisting ? preview.total : newEntriesCount) > 1
                    ? "s"
                    : ""}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
