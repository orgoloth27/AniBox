import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { listPublicProfiles } from "@/lib/public-profile";
import { MembersDirectoryClient } from "@/components/MembersDirectoryClient";

export const metadata: Metadata = {
  title: "Membres",
  description:
    "Découvre les profils publics de la communauté AniBox, leurs listes d'animés et mangas, notes et critiques.",
};

async function MembersContent() {
  await connection();
  const initialProfiles = await listPublicProfiles();
  return <MembersDirectoryClient initialProfiles={initialProfiles} />;
}

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#14181c] text-sm text-slate-400">
          Chargement des membres...
        </div>
      }
    >
      <MembersContent />
    </Suspense>
  );
}
