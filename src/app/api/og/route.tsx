import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

function clampInt(val: string | null, fallback: number, min = 0, max = 100): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const score = clampInt(searchParams.get("score"), 84);
  const tier = (searchParams.get("tier") || "5.0 College Grinder").slice(0, 36);
  const rawGrid = (searchParams.get("grid") || "GGYGRG")
    .toUpperCase()
    .replace(/[^GYR]/g, "")
    .slice(0, 6);
  const grid = rawGrid.padEnd(6, "Y").split("");

  const g = clampInt(searchParams.get("g"), 86);
  const w = clampInt(searchParams.get("w"), 82);
  const s = clampInt(searchParams.get("s"), 84);

  const cellStyle = (c: string) => {
    if (c === "G") return { bg: "#163D2B", text: "#F7F5EF", label: "TOUR" };
    if (c === "Y") return { bg: "#A17924", text: "#FCFBF8", label: "CLOSE" };
    return { bg: "#B8442F", text: "#FCFBF8", label: "BAIT" };
  };

  const pillars = [
    { label: "COURT GEOMETRY", value: g, color: "#265682" },
    { label: "WRONG-FOOTING", value: w, color: "#163D2B" },
    { label: "SHOT SELECTION", value: s, color: "#B8442F" },
  ];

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
          padding: "52px 60px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Subtle architectural court linework on right */}
        <svg
          width="440"
          height="440"
          viewBox="0 0 440 440"
          style={{
            position: "absolute",
            right: "36px",
            top: "92px",
            opacity: 0.12,
          }}
        >
          <polygon
            points="110,40 330,40 410,400 30,400"
            fill="none"
            stroke="#163D2B"
            strokeWidth="2.5"
          />
          <line x1="145" y1="40" x2="86" y2="400" stroke="#163D2B" strokeWidth="2" />
          <line x1="295" y1="40" x2="354" y2="400" stroke="#163D2B" strokeWidth="2" />
          <line x1="76" y1="210" x2="364" y2="210" stroke="#163D2B" strokeWidth="2.5" />
          <line x1="124" y1="120" x2="316" y2="120" stroke="#163D2B" strokeWidth="1.5" />
          <line x1="100" y1="305" x2="340" y2="305" stroke="#163D2B" strokeWidth="1.5" />
          <line x1="220" y1="120" x2="220" y2="305" stroke="#163D2B" strokeWidth="1.5" />
        </svg>

        {/* Top header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #D8D2C3",
            paddingBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <svg width="26" height="26" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="#D8DF36" stroke="#163D2B" strokeWidth="1.75" />
              <path d="M5.4 5.4C8.4 8.2 8.4 15.8 5.4 18.6" fill="none" stroke="#163D2B" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M18.6 5.4C15.6 8.2 15.6 15.8 18.6 18.6" fill="none" stroke="#163D2B" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: "#14221B",
              }}
            >
              rally
            </span>
          </div>
        </div>

        {/* Center score + 3-pillar card */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "48px",
          }}
        >
          {/* Left: Score + Tier + 6-Point Grid */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span
                style={{
                  fontSize: "142px",
                  fontWeight: 700,
                  lineHeight: 0.95,
                  letterSpacing: "-0.04em",
                  color: "#14221B",
                }}
              >
                {score}
              </span>
              <span
                style={{
                  fontSize: "38px",
                  fontWeight: 500,
                  color: "#7B857E",
                }}
              >
                / 100
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 18px",
                borderRadius: "6px",
                backgroundColor: "rgba(22, 61, 43, 0.08)",
                border: "1px solid rgba(22, 61, 43, 0.3)",
                alignSelf: "flex-start",
              }}
            >
              <span
                style={{
                  fontSize: "23px",
                  fontWeight: 700,
                  color: "#163D2B",
                }}
              >
                {tier}
              </span>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
              {grid.map((code, idx) => {
                const st = cellStyle(code);
                return (
                  <div
                    key={idx}
                    style={{
                      width: "66px",
                      height: "66px",
                      borderRadius: "6px",
                      backgroundColor: st.bg,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      color: st.text,
                    }}
                  >
                    <span style={{ fontSize: "13px", fontWeight: 700 }}>
                      0{idx + 1}
                    </span>
                    <span style={{ fontSize: "11px", fontWeight: 600 }}>
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: 3-pillar bars */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "26px",
              width: "430px",
              padding: "32px",
              borderRadius: "8px",
              backgroundColor: "#FCFBF8",
              border: "1px solid #D8D2C3",
            }}
          >
            {pillars.map((p) => (
              <div
                key={p.label}
                style={{ display: "flex", flexDirection: "column", gap: "10px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: "15px",
                      fontWeight: 600,
                      color: "#49554E",
                      letterSpacing: "0.08em",
                    }}
                  >
                    {p.label}
                  </span>
                  <span
                    style={{
                      fontSize: "22px",
                      fontWeight: 700,
                      color: "#14221B",
                    }}
                  >
                    {p.value}
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "10px",
                    borderRadius: "2px",
                    backgroundColor: "#E5E0D3",
                    overflow: "hidden",
                    display: "flex",
                  }}
                >
                  <div
                    style={{
                      width: `${p.value}%`,
                      height: "100%",
                      borderRadius: "2px",
                      backgroundColor: p.color,
                    }}
                  />
                </div>
              </div>
            ))}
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
          }}
        >
          <span style={{ fontSize: "20px", color: "#58645D" }}>
            Six real rallies, paused the moment the ball is struck.
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
