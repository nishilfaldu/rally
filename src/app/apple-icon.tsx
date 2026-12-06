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
          backgroundColor: "#F5F2EB",
        }}
      >
        <svg width="124" height="124" viewBox="0 0 24 24">
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="#D8DF36"
            stroke="#163D2B"
            strokeWidth="1.75"
          />
          <path
            d="M5.4 5.4C8.4 8.2 8.4 15.8 5.4 18.6"
            fill="none"
            stroke="#163D2B"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M18.6 5.4C15.6 8.2 15.6 15.8 18.6 18.6"
            fill="none"
            stroke="#163D2B"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
