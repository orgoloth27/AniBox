import { Resend } from "resend";
import { z } from "zod";

const welcomeEmailSchema = z.object({
  to: z.string().email(),
  username: z.string().min(1).max(80),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function sendWelcomeEmail(input: { to: string; username: string }) {
  const parsed = welcomeEmailSchema.parse(input);
  const safeUsername = escapeHtml(parsed.username);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || "AniBox <onboarding@resend.dev>";

  if (!apiKey) {
    console.info(
      `[Resend dev fallback] Welcome email skipped (no RESEND_API_KEY) for ${parsed.to}`
    );
    return { sent: false, reason: "missing_api_key" as const };
  }

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: [parsed.to],
    subject: "Bienvenue sur AniBox !",
    html: `
      <div style="font-family: sans-serif; background: #14181c; color: #f1f5f9; padding: 32px; border-radius: 12px;">
        <h1 style="color: #00e054; margin-top: 0;">Bienvenue sur AniBox, ${safeUsername} !</h1>
        <p style="color: #cbd5e1; line-height: 1.6;">
          Ton journal d'animés et de mangas est prêt. Ajoute tes saisons vues, suis tes tomes en cours et construis ta watchlist en quelques secondes.
        </p>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Erreur Resend : ${error.message}`);
  }

  return { sent: true, id: data?.id ?? null };
}
