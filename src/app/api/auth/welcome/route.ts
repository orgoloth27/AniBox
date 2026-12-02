import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/email";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { sent: false, reason: "supabase_not_configured" },
      { status: 200 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  if (user.user_metadata?.welcome_email_sent) {
    return NextResponse.json({ sent: false, reason: "already_sent" });
  }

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

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur d'envoi d'email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
