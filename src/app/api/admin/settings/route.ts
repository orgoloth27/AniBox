import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-admin";

const settingsPatchSchema = z.object({
  site_name: z.string().trim().min(1, "Nom requis").max(80),
  banner_enabled: z.boolean(),
  banner_text: z.string().trim().max(280),
  banner_image_url: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const u = new URL(val);
          return u.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "URL d'image HTTPS invalide." }
    ),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.session.supabase
    .from("site_settings")
    .select("id, site_name, banner_enabled, banner_text, banner_image_url, updated_at")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    settings: data ?? {
      id: 1,
      site_name: "AniBox",
      banner_enabled: false,
      banner_text: "",
      banner_image_url: null,
      updated_at: null,
    },
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.session.supabase
    .from("site_settings")
    .upsert(
      {
        id: 1,
        site_name: parsed.data.site_name,
        banner_enabled: parsed.data.banner_enabled,
        banner_text: parsed.data.banner_text,
        banner_image_url: parsed.data.banner_image_url || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("id, site_name, banner_enabled, banner_text, banner_image_url, updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  revalidatePath("/");
  return NextResponse.json({ settings: data });
}
