import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { invalidateProfileCaches } from "@/lib/public-profile";

const updateProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Le pseudo doit contenir au moins 3 caractères.")
    .max(30, "Le pseudo ne peut pas dépasser 30 caractères.")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Le pseudo ne peut contenir que des lettres, chiffres, tirets et underscores."
    ),
  bio: z
    .string()
    .trim()
    .max(280, "La bio ne peut pas dépasser 280 caractères.")
    .optional()
    .default(""),
  isPublic: z.boolean(),
});

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase n'est pas configuré." },
        { status: 503 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentification requise." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Corps de requête JSON invalide." },
        { status: 400 }
      );
    }

    const parsed = updateProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        { error: firstIssue || "Données de profil invalides." },
        { status: 400 }
      );
    }

    const cleanBio = parsed.data.bio.length > 0 ? parsed.data.bio : null;

    const { data, error } = await supabase
      .from("profiles")
      .update({
        username: parsed.data.username,
        bio: cleanBio,
        is_public: parsed.data.isPublic,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .select("username, bio, is_public")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ce pseudo est déjà utilisé par un autre membre." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Impossible de mettre à jour le profil." },
        { status: 500 }
      );
    }

    invalidateProfileCaches();

    return NextResponse.json({
      profile: {
        username: data.username,
        bio: data.bio ?? null,
        isPublic: Boolean(data.is_public),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Erreur serveur lors de la mise à jour du profil." },
      { status: 500 }
    );
  }
}
