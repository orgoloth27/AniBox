import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMediaById } from "@/lib/anilist";

const idSchema = z.coerce.number().int().positive();

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);

    if (!parsed.success) {
      return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    }

    const item = await getMediaById(parsed.data);
    if (!item) {
      return NextResponse.json({ error: "Œuvre introuvable." }, { status: 404 });
    }

    return NextResponse.json({ item });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors du chargement de la fiche.";
    const status = message.includes("Limite de requêtes") ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
