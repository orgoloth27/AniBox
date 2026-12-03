export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://anibox-xi.vercel.app";

/**
 * Safely serializes a Schema.org JSON-LD object for inline `<script type="application/ld+json">`.
 * Escapes `<` so untrusted strings can never break out of the script tag.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
