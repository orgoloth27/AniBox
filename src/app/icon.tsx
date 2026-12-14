import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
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
          fontSize: 16,
          fontWeight: 800,
          borderRadius: 8,
          border: "2px solid #00e054",
        }}
      >
        AB
      </div>
    ),
    { ...size }
  );
}
