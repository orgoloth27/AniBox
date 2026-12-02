import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AdminSession {
  userId: string;
  email: string | null;
  username: string | null;
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
}

export type AdminCheckResult =
  | { ok: true; session: AdminSession }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Verifies the current request belongs to an authenticated user with role = 'admin' in public.profiles.
 * Always use this at the top of /admin Server Components and /api/admin/* route handlers.
 */
export async function requireAdmin(): Promise<AdminCheckResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase non configuré." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, status: 401, error: "Authentification requise." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, username, email")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Accès réservé aux administrateurs.",
    };
  }

  return {
    ok: true,
    session: {
      userId: user.id,
      email: profile.email ?? user.email ?? null,
      username: profile.username ?? null,
      supabase,
    },
  };
}
