import { connection } from "next/server";
import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { getPublicSiteSettings } from "@/lib/site-settings";

function isSafeCtaUrl(url: string): boolean {
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
    return true;
  }
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function isExternalUrl(url: string): boolean {
  return url.startsWith("https://");
}

function BannerCta({ label, url }: { label: string; url: string }) {
  if (!isSafeCtaUrl(url)) return null;
  const classes =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#00e054] px-3.5 py-1 text-xs font-semibold text-[#0b1015] transition hover:bg-[#19f068]";

  if (isExternalUrl(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={classes}>
        {label}
        <ArrowRight className="h-3.5 w-3.5" />
      </a>
    );
  }

  return (
    <Link href={url} className={classes}>
      {label}
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

export async function SiteBanner() {
  await connection();
  const settings = await getPublicSiteSettings();

  if (
    !settings.banner_enabled ||
    (!settings.banner_text.trim() && !settings.banner_image_url)
  ) {
    return null;
  }

  const hasCta = Boolean(
    settings.banner_cta_label?.trim() && settings.banner_cta_url?.trim()
  );

  if (settings.banner_layout === "hero") {
    return (
      <div className="relative overflow-hidden border-b border-emerald-500/25 bg-[#141a20]">
        {settings.banner_image_url && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={settings.banner_image_url}
              alt={settings.site_name}
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0e1318]/95 via-[#0e1318]/75 to-[#0e1318]/85" />
          </>
        )}
        <div className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6 sm:py-8">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00e054]/15 text-[#00e054] ring-1 ring-[#00e054]/30">
              <Megaphone className="h-4 w-4" />
            </span>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#00e054]">
                Annonce
              </p>
              {settings.banner_text.trim() && (
                <p className="max-w-2xl text-base font-semibold leading-snug text-white sm:text-lg">
                  {settings.banner_text}
                </p>
              )}
            </div>
          </div>
          {hasCta && (
            <BannerCta
              label={settings.banner_cta_label!.trim()}
              url={settings.banner_cta_url!.trim()}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-emerald-500/25 bg-gradient-to-r from-emerald-500/15 via-[#1b2228] to-sky-500/15">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 py-2.5 text-sm text-slate-100">
        {settings.banner_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={settings.banner_image_url}
            alt={settings.site_name}
            className="h-7 w-7 rounded-md object-cover ring-1 ring-emerald-400/40"
          />
        ) : (
          <Megaphone className="h-4 w-4 shrink-0 text-[#00e054]" />
        )}
        {settings.banner_text.trim() && (
          <p className="font-medium text-slate-100">{settings.banner_text}</p>
        )}
        {hasCta && (
          <BannerCta
            label={settings.banner_cta_label!.trim()}
            url={settings.banner_cta_url!.trim()}
          />
        )}
      </div>
    </div>
  );
}
