import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Lightweight healthcheck & Supabase Free keepalive endpoint.
 * Invoked every 3 days by Vercel Schedules (vercel.json) to prevent 7-day DB pause.
 * Performs a minimal public read on site_settings — exposes no sensitive data.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.json(
      { ok: false, db: "not_configured", timestamp: new Date().toISOString() },
      { status: 503 }
    );
  }

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await supabase
      .from("site_settings")
      .select("id")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, db: "error", timestamp: new Date().toISOString() },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        db: "ok",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: "unreachable", timestamp: new Date().toISOString() },
      { status: 503 }
    );
  }
}
