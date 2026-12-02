import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/email";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

async function maybeSendWelcomeEmail(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
  user: { email?: string; user_metadata?: Record<string, unknown> } | null
) {
  if (!user?.email || user.user_metadata?.welcome_email_sent) return;
  try {
    const username =
      (typeof user.user_metadata?.username === "string" &&
        user.user_metadata.username.trim()) ||
      user.email.split("@")[0];
    const result = await sendWelcomeEmail({
      to: user.email,
      username,
    });
    if (result.sent) {
      await supabase.auth.updateUser({
        data: { welcome_email_sent: true },
      });
    }
  } catch (err) {
    console.error("[Auth callback] Failed to send welcome email:", err);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/?auth_error=callback_failed`);
  }

  // 1. Standard PKCE code flow
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await maybeSendWelcomeEmail(supabase, data.user);
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // 2. Email OTP / token_hash flow
  if (tokenHash && typeParam && VALID_OTP_TYPES.has(typeParam as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      type: typeParam as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      await maybeSendWelcomeEmail(supabase, data.user);
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // 3. Fallback: if the user already has an active session (e.g. email client prefetched the link),
  // redirect cleanly instead of showing a false "link expired" error.
  const {
    data: { user: existingUser },
  } = await supabase.auth.getUser();
  if (existingUser) {
    await maybeSendWelcomeEmail(supabase, existingUser);
    return NextResponse.redirect(`${origin}${safeNext}`);
  }

  return NextResponse.redirect(`${origin}/?auth_error=callback_failed`);
}
