"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Loader2, Search, Users } from "lucide-react";
import type { PublicProfileSummary } from "@/lib/public-profile";

interface MembersDirectoryClientProps {
  initialProfiles: PublicProfileSummary[];
}

export function MembersDirectoryClient({
  initialProfiles,
}: MembersDirectoryClientProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchResults, setSearchResults] =
    useState<PublicProfileSummary[]>(initialProfiles);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!debouncedQuery) return;

    const controller = new AbortController();
    async function search() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/profiles?q=${encodeURIComponent(debouncedQuery)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted && Array.isArray(data.profiles)) {
          setSearchResults(data.profiles as PublicProfileSummary[]);
        }
      } catch {
        // Ignore abort/network errors
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void search();
    return () => controller.abort();
  }, [debouncedQuery]);

  const profiles = debouncedQuery ? searchResults : initialProfiles;
  const isSearching = Boolean(debouncedQuery && loading);

  return (
    <div className="min-h-screen bg-[#14181c] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#14181c]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour sur AniBox
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00e054]">
            <Users className="h-3.5 w-3.5" />
            Communauté
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Membres AniBox
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Explore les profils publics, consulte leurs notes et critiques, et ajoute leurs pépites directement à ta liste.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              maxLength={60}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un @pseudo..."
              aria-label="Rechercher un membre par pseudo"
              className="min-h-11 w-full rounded-xl border border-slate-700 bg-[#1c2228] py-2.5 pl-10 pr-4 text-base sm:text-sm text-white placeholder-slate-400 transition focus:border-[#00e054] focus:outline-none"
            />
          </div>
        </div>

        {isSearching ? (
          <div className="flex items-center justify-center py-24 text-slate-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#00e054]" />
            Recherche des membres...
          </div>
        ) : profiles.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#1c2228] p-12 text-center">
            <p className="text-sm font-medium text-slate-200">
              {debouncedQuery
                ? `Aucun profil public trouvé pour « ${debouncedQuery} ».`
                : "Aucun profil public disponible pour le moment."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((member) => {
              const initial = member.username.charAt(0).toUpperCase() || "A";
              return (
                <Link
                  key={member.username}
                  href={`/u/${encodeURIComponent(member.username)}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#1c2228] p-5 transition hover:-translate-y-0.5 hover:border-[#00e054]/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00e054]/35 bg-[#14181c] font-[family-name:var(--font-display)] text-lg font-extrabold text-[#00e054]">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-bold text-white group-hover:text-[#00e054]">
                            @{member.username}
                          </h2>
                          <p className="font-mono text-xs text-slate-400">
                            {member.totalEntries} œuvre{member.totalEntries > 1 ? "s" : ""} ·{" "}
                            {member.completedCount} vu{member.completedCount > 1 ? "s" : ""}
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

                  {/* 4-poster preview strip (or explicit empty state when 0 entries) */}
                  {member.previewCovers.length > 0 ? (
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
                            className="aspect-[2/3] w-full rounded-md object-cover bg-slate-900"
                          />
                        ) : (
                          <div
                            key={slot}
                            className="aspect-[2/3] w-full rounded-md border border-slate-800/80 bg-[#14181c]/70"
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-4 flex min-h-20 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#14181c]/50 px-3 py-4 text-center text-xs text-slate-400">
                      Aucun titre enregistré pour le moment
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
