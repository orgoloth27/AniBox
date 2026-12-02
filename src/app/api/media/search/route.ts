import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchMedia } from "@/lib/anilist";

const ALLOWED_FORMATS = [
  "ALL",
  "TV",
  "MOVIE",
  "OVA",
  "ONA",
  "SPECIAL",
  "MANGA",
  "NOVEL",
  "ONE_SHOT",
] as const;

const ALLOWED_STATUSES = [
  "ALL",
  "RELEASING",
  "FINISHED",
  "NOT_YET_RELEASED",
  "HIATUS",
] as const;

const ALLOWED_SORTS = [
  "TRENDING_DESC",
  "POPULARITY_DESC",
  "SCORE_DESC",
  "START_DATE_DESC",
] as const;

const querySchema = z.object({
  q: z.string().max(120).optional().default(""),
  type: z.enum(["ALL", "ANIME", "MANGA"]).optional().default("ALL"),
  format: z.enum(ALLOWED_FORMATS).optional().default("ALL"),
  status: z.enum(ALLOWED_STATUSES).optional().default("ALL"),
  genre: z.string().max(40).optional().default("ALL"),
  year: z.coerce.number().int().min(1950).max(2035).optional(),
  sort: z.enum(ALLOWED_SORTS).optional(),
  page: z.coerce.number().int().min(1).max(50).optional().default(1),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawYear = searchParams.get("year");
    const parsed = querySchema.safeParse({
      q: searchParams.get("q") || undefined,
      type: searchParams.get("type") || undefined,
      format: searchParams.get("format") || undefined,
      status: searchParams.get("status") || undefined,
      genre: searchParams.get("genre") || undefined,
      year: rawYear && rawYear !== "ALL" ? rawYear : undefined,
      sort: searchParams.get("sort") || undefined,
      page: searchParams.get("page") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres de recherche invalides." },
        { status: 400 }
      );
    }

    const result = await searchMedia({
      query: parsed.data.q,
      type: parsed.data.type,
      format: parsed.data.format,
      status: parsed.data.status,
      genre: parsed.data.genre,
      year: parsed.data.year,
      sort: parsed.data.sort,
      page: parsed.data.page,
      perPage: 20,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la recherche AniList.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
