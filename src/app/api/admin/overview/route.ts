import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-admin";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { supabase } = auth.session;

  const [usersRes, entriesRes, mediaRes, unreadRes, totalMsgRes] =
    await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("user_entries").select("*", { count: "exact", head: true }),
      supabase.from("media_cache").select("*", { count: "exact", head: true }),
      supabase
        .from("contact_messages")
        .select("*", { count: "exact", head: true })
        .eq("status", "new"),
      supabase
        .from("contact_messages")
        .select("*", { count: "exact", head: true }),
    ]);

  return NextResponse.json({
    usersCount: usersRes.count ?? 0,
    entriesCount: entriesRes.count ?? 0,
    mediaCount: mediaRes.count ?? 0,
    unreadMessagesCount: unreadRes.count ?? 0,
    totalMessagesCount: totalMsgRes.count ?? 0,
    serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    resendConfigured: Boolean(
      process.env.RESEND_API_KEY && process.env.ADMIN_CONTACT_EMAIL
    ),
  });
}
