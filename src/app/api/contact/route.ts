import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendContactNotificationEmail } from "@/lib/email";

const contactPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Indique ton nom (min. 2 caractères).")
    .max(120, "Nom trop long."),
  email: z.string().trim().email("Adresse email invalide.").max(254),
  subject: z.string().trim().max(160).optional().default(""),
  message: z
    .string()
    .trim()
    .min(10, "Ton message doit contenir au moins 10 caractères.")
    .max(4000, "Message trop long (max. 4000 caractères)."),
  website: z.string().optional().default(""), // Honeypot anti-spam
});

function getHashedClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const rawIp = forwarded?.split(",")[0]?.trim() || realIp?.trim();
  if (!rawIp) return null;

  const salt = process.env.NEXT_PUBLIC_SUPABASE_URL || "anibox-contact-salt";
  return createHash("sha256").update(`${salt}:${rawIp}`).digest("hex");
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Requête JSON invalide." },
      { status: 400 }
    );
  }

  const parsed = contactPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Formulaire invalide." },
      { status: 400 }
    );
  }

  // Honeypot triggered -> silent success to fool bots without storing or emailing
  if (parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true, emailSent: false });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Service de contact temporairement indisponible." },
      { status: 503 }
    );
  }

  const ipHash = getHashedClientIp(request);

  // Serverless-safe rate limit backed by Supabase (max 3 messages / 10 min)
  const { data: allowed, error: rlError } = await supabase.rpc(
    "check_contact_rate_limit",
    {
      p_ip_hash: ipHash,
      p_email: parsed.data.email,
    }
  );

  if (rlError) {
    console.error("[contact] rate limit check error:", rlError.message);
    return NextResponse.json(
      { error: "Service de contact temporairement indisponible." },
      { status: 503 }
    );
  }
  if (allowed === false) {
    return NextResponse.json(
      {
        error:
          "Trop de messages envoyés récemment. Merci de réessayer dans 10 minutes.",
      },
      { status: 429 }
    );
  }

  const { error: insertError } = await supabase
    .from("contact_messages")
    .insert({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      ip_hash: ipHash,
      status: "new",
    });

  if (insertError) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer ton message. Réessaie plus tard." },
      { status: 500 }
    );
  }

  let emailSent = false;
  try {
    const emailResult = await sendContactNotificationEmail({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    emailSent = emailResult.sent;
  } catch (err) {
    console.error("[contact] Resend notification failed:", err);
  }

  return NextResponse.json({ ok: true, emailSent }, { status: 201 });
}
