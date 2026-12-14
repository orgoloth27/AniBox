import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#14181c",
          color: "#00e054",
          fontSize: 80,
          fontWeight: 800,
          borderRadius: 36,
          border: "6px solid #00e054",
        }}
      >
        AB
      </div>
    ),
    { ...size }
  );
}
