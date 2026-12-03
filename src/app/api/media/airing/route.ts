import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAiringScheduleForIds } from "@/lib/anilist";

const airingRequestSchema = z.object({
  ids: z
    .array(z.number().int().positive().max(2147483647))
    .min(1)
    .max(30),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 }
    );
  }

  const parsed = airingRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Paramètres invalides." },
      { status: 400 }
    );
  }

  try {
    const schedule = await getAiringScheduleForIds(parsed.data.ids);
    return NextResponse.json(
      { schedule },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Impossible de récupérer le planning AniList.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
