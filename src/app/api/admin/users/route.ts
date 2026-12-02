import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-admin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const userPatchSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "admin"]),
});

const uuidSchema = z.string().uuid();

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.session.supabase
    .from("profiles")
    .select("id, email, username, role, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    users: data ?? [],
    currentUserId: auth.session.userId,
    canDeleteUsers: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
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

  const parsed = userPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  // Anti-self-lockout guard
  if (parsed.data.id === auth.session.userId && parsed.data.role !== "admin") {
    return NextResponse.json(
      { error: "Tu ne peux pas te retirer toi-même le rôle administrateur." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.session.supabase
    .from("profiles")
    .update({
      role: parsed.data.role,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .select("id, email, username, role, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  if (id === auth.session.userId) {
    return NextResponse.json(
      { error: "Tu ne peux pas supprimer ton propre compte administrateur." },
      { status: 400 }
    );
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Suppression indisponible : configure SUPABASE_SERVICE_ROLE_KEY côté serveur.",
      },
      { status: 503 }
    );
  }

  const { error } = await adminClient.auth.admin.deleteUser(id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
