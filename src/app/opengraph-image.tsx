import { ImageResponse } from "next/og";

export const alt = "rally — Where would a pro hit it?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F5F2EB",
          color: "#14221B",
          padding: "56px 64px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #D8D2C3",
            paddingBottom: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <svg width="32" height="32" viewBox="0 0 24 24">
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
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M18.6 5.4C15.6 8.2 15.6 15.8 18.6 18.6"
                fill="none"
                stroke="#163D2B"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 700,
                letterSpacing: "-0.03em",
                color: "#14221B",
              }}
            >
              rally
            </span>
          </div>

          <span
            style={{
              fontSize: "18px",
              fontWeight: 500,
              color: "#58645D",
              letterSpacing: "0.02em",
            }}
          >
            rallyplay.vercel.app
          </span>
        </div>

        {/* Center spread: Headline left, Perspective court schematic right */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "48px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "24px",
              maxWidth: "560px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: "74px",
                fontWeight: 700,
                lineHeight: 1.04,
                letterSpacing: "-0.035em",
                color: "#14221B",
              }}
            >
              <span>Where would a</span>
              <div style={{ display: "flex", gap: "18px" }}>
                <span>pro</span>
                <span style={{ color: "#163D2B" }}>hit it?</span>
              </div>
            </div>

            <span
              style={{
                fontSize: "24px",
                color: "#49554E",
                lineHeight: 1.4,
              }}
            >
              Real pro rallies, paused right before contact. Pick your spot on
              the court.
            </span>
          </div>

          {/* Crisp DecoTurf perspective court card */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "450px",
              height: "320px",
              borderRadius: "10px",
              backgroundColor: "#FCFBF8",
              border: "1px solid #C9C2B2",
              padding: "12px",
              boxShadow: "0 16px 40px rgba(20, 34, 27, 0.08)",
            }}
          >
            <svg width="426" height="296" viewBox="0 0 426 296">
              <rect width="426" height="296" rx="5" fill="#2B465F" />
              {/* Court fill */}
              <polygon
                points="94,38 332,38 394,258 32,258"
                fill="#34628C"
                stroke="#FAF8F2"
                strokeWidth="2"
              />
              {/* Singles sidelines */}
              <line
                x1="126"
                y1="38"
                x2="78"
                y2="258"
                stroke="#FAF8F2"
                strokeWidth="2"
              />
              <line
                x1="300"
                y1="38"
                x2="348"
                y2="258"
                stroke="#FAF8F2"
                strokeWidth="2"
              />
              {/* Net */}
              <line
                x1="56"
                y1="142"
                x2="370"
                y2="142"
                stroke="#E8E4C9"
                strokeWidth="2.4"
                strokeDasharray="6 4"
              />
              {/* Service lines & center */}
              <line
                x1="112"
                y1="88"
                x2="314"
                y2="88"
                stroke="#FAF8F2"
                strokeWidth="1.6"
              />
              <line
                x1="92"
                y1="196"
                x2="334"
                y2="196"
                stroke="#FAF8F2"
                strokeWidth="1.6"
              />
              <line
                x1="213"
                y1="88"
                x2="213"
                y2="196"
                stroke="#FAF8F2"
                strokeWidth="1.6"
              />
              {/* Trap zone */}
              <ellipse
                cx="278"
                cy="66"
                rx="34"
                ry="14"
                fill="rgba(224, 90, 71, 0.32)"
                stroke="#E05A47"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
              {/* Pro zone */}
              <ellipse
                cx="150"
                cy="74"
                rx="32"
                ry="13"
                fill="rgba(226, 232, 82, 0.34)"
                stroke="#E2E852"
                strokeWidth="2.4"
              />
              {/* Shot trajectory */}
              <line
                x1="316"
                y1="244"
                x2="150"
                y2="74"
                stroke="#E2E852"
                strokeWidth="2.2"
                strokeDasharray="6 4"
              />
              <circle
                cx="150"
                cy="74"
                r="5.5"
                fill="#E2E852"
                stroke="#14221B"
                strokeWidth="2"
              />
              <circle
                cx="316"
                cy="244"
                r="8"
                fill="rgba(226, 232, 82, 0.2)"
                stroke="#E2E852"
                strokeWidth="2.2"
              />
            </svg>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #D8D2C3",
            paddingTop: "18px",
            fontSize: "17px",
            color: "#58645D",
          }}
        >
          <span>Interactive Tennis Tactical Quiz</span>
          <span>ATP &amp; WTA Broadcast Film</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
