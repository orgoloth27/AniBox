import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRecommendationsForSeeds } from "@/lib/anilist";

const MAX_GRAPHQL_INT = 2_147_483_647;

const bodySchema = z.object({
  seeds: z
    .array(
      z.object({
        id: z.number().int().positive().max(MAX_GRAPHQL_INT),
        weight: z.number().min(0.5).max(5),
      })
    )
    .min(1)
    .max(5),
  excludeIds: z
    .array(z.number().int().positive().max(MAX_GRAPHQL_INT))
    .max(500)
    .optional()
    .default([]),
  type: z.enum(["ALL", "ANIME", "MANGA"]).optional().default("ALL"),
});

export async function POST(request: NextRequest) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Corps de requête JSON invalide." },
        { status: 400 }
      );
    }

    const parsed = bodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres de recommandation invalides." },
        { status: 400 }
      );
    }

    const items = await getRecommendationsForSeeds({
      seeds: parsed.data.seeds,
      excludeIds: parsed.data.excludeIds,
      type: parsed.data.type,
      limit: 20,
    });

    return NextResponse.json({ items });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Erreur lors du calcul des recommandations.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
