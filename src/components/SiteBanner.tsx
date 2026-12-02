import { connection } from "next/server";
import { Megaphone } from "lucide-react";
import { getPublicSiteSettings } from "@/lib/site-settings";

export async function SiteBanner() {
  await connection();
  const settings = await getPublicSiteSettings();

  if (
    !settings.banner_enabled ||
    (!settings.banner_text.trim() && !settings.banner_image_url)
  ) {
    return null;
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
      </div>
    </div>
  );
}
