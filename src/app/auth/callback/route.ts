import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/email";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const user = data.user;
        if (user?.email && !user.user_metadata?.welcome_email_sent) {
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
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/?auth_error=callback_failed`);
}
