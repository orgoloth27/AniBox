import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchMedia } from "@/lib/anilist";

const querySchema = z.object({
  q: z.string().max(120).optional().default(""),
  type: z.enum(["ALL", "ANIME", "MANGA"]).optional().default("ALL"),
  page: z.coerce.number().int().min(1).max(20).optional().default(1),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const parsed = querySchema.safeParse({
      q: searchParams.get("q") || undefined,
      type: searchParams.get("type") || undefined,
      page: searchParams.get("page") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres de recherche invalides." },
        { status: 400 }
      );
    }

    const items = await searchMedia({
      query: parsed.data.q,
      type: parsed.data.type,
      page: parsed.data.page,
      perPage: 20,
    });

    return NextResponse.json({ items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la recherche AniList.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
