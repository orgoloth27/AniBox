import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listPublicProfiles } from "@/lib/public-profile";

const querySchema = z.object({
  q: z.string().trim().max(60).optional().default(""),
});

export async function GET(request: NextRequest) {
  try {
    const parsed = querySchema.safeParse({
      q: request.nextUrl.searchParams.get("q") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètre de recherche invalide." },
        { status: 400 }
      );
    }

    const profiles = await listPublicProfiles(parsed.data.q);
    return NextResponse.json(
      { profiles },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Impossible de charger les profils publics." },
      { status: 500 }
    );
  }
}
