import "server-only";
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

const contactEmailSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(254),
  subject: z.string().max(160).optional().default(""),
  message: z.string().min(1).max(4000),
});

export async function sendContactNotificationEmail(input: {
  name: string;
  email: string;
  subject?: string;
  message: string;
}) {
  const parsed = contactEmailSchema.parse(input);
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_CONTACT_EMAIL;
  const from = process.env.RESEND_FROM_EMAIL || "AniBox <onboarding@resend.dev>";

  if (!apiKey || !to) {
    const logFn =
      process.env.NODE_ENV === "production" ? console.warn : console.info;
    logFn(
      `[Resend fallback] Contact notification skipped (RESEND_API_KEY or ADMIN_CONTACT_EMAIL missing) from ${parsed.email}`
    );
    return { sent: false, reason: "missing_config" as const };
  }

  const safeName = escapeHtml(parsed.name);
  const safeEmail = escapeHtml(parsed.email);
  const safeSubject = escapeHtml(parsed.subject || "Nouveau message de contact");
  const safeMessage = escapeHtml(parsed.message).replace(/\n/g, "<br />");

  const cleanSubject = (parsed.subject || `Message de ${parsed.name}`).replace(
    /[\r\n]+/g,
    " "
  );

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: [to],
    replyTo: parsed.email,
    subject: `[Contact] ${cleanSubject}`,
    html: `
      <div style="font-family: sans-serif; background: #14181c; color: #f1f5f9; padding: 28px; border-radius: 12px;">
        <h2 style="color: #00e054; margin-top: 0;">Nouveau message reçu</h2>
        <p style="color: #cbd5e1; margin: 4px 0;"><strong>De :</strong> ${safeName} (${safeEmail})</p>
        <p style="color: #cbd5e1; margin: 4px 0;"><strong>Sujet :</strong> ${safeSubject}</p>
        <hr style="border: 0; border-top: 1px solid #334155; margin: 18px 0;" />
        <p style="color: #e2e8f0; line-height: 1.6; white-space: pre-wrap;">${safeMessage}</p>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Erreur Resend : ${error.message}`);
  }

  return { sent: true, id: data?.id ?? null };
}
