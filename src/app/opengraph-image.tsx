import { ImageResponse } from "next/og";
import { SITE_URL } from "@/lib/seo";

export const alt = "AniBox — Ton journal d'animés et de mangas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SITE_HOST = (() => {
  try {
    return new URL(SITE_URL).host;
  } catch {
    return "anibox-xi.vercel.app";
  }
})();

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(135deg, #14181c 0%, #1c2228 65%, #11161b 100%)",
          color: "#e5edf4",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ width: 22, height: 22, borderRadius: 999, background: "#ff8000" }} />
            <div style={{ width: 22, height: 22, borderRadius: 999, background: "#00e054" }} />
            <div style={{ width: 22, height: 22, borderRadius: 999, background: "#40bcf4" }} />
          </div>
          <span style={{ fontSize: 32, fontWeight: 800, color: "#ffffff", letterSpacing: -0.5 }}>
            AniBox
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#ffffff",
              letterSpacing: -1.5,
            }}
          >
            Ton journal d&apos;animés et de mangas.
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.4, color: "#94a3b8" }}>
            Suis tes épisodes et tomes, note tes favoris, découvre des recommandations 100 % personnelles et partage ton profil.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "16px", fontSize: 20, fontWeight: 600 }}>
            <span style={{ color: "#00e054" }}>● Explorer &amp; Filtres</span>
            <span style={{ color: "#ff8000" }}>● Pour toi</span>
            <span style={{ color: "#40bcf4" }}>● Profils publics</span>
          </div>
          <span style={{ fontSize: 20, color: "#64748b" }}>{SITE_HOST}</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
