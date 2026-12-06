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

  const cellColor = (c: string) => {
    if (c === "G") return { bg: "#22C55E", border: "#4ADE80", label: "TOUR" };
    if (c === "Y") return { bg: "#EAB308", border: "#FDE047", label: "CLOSE" };
    return { bg: "#FF4D5A", border: "#FB7185", label: "BAIT" };
  };

  const pillars = [
    { label: "COURT GEOMETRY", value: g, color: "#38BDF8" },
    { label: "WRONG-FOOTING", value: w, color: "#D4FF2A" },
    { label: "SHOT SELECTION", value: s, color: "#22C55E" },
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
          backgroundColor: "#070B10",
          backgroundImage:
            "radial-gradient(circle at 82% 20%, rgba(30, 116, 184, 0.34), transparent 52%), radial-gradient(circle at 18% 85%, rgba(212, 255, 42, 0.12), transparent 45%)",
          color: "#F8FAFC",
          padding: "52px 60px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Subtle decorative perspective court lines on right side */}
        <svg
          width="460"
          height="460"
          viewBox="0 0 460 460"
          style={{
            position: "absolute",
            right: "36px",
            top: "84px",
            opacity: 0.18,
          }}
        >
          <polygon
            points="115,45 345,45 430,415 30,415"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
          />
          <line x1="150" y1="45" x2="88" y2="415" stroke="#38BDF8" strokeWidth="2" />
          <line x1="310" y1="45" x2="372" y2="415" stroke="#38BDF8" strokeWidth="2" />
          <line x1="78" y1="215" x2="382" y2="215" stroke="#D4FF2A" strokeWidth="2.5" />
          <line x1="128" y1="125" x2="332" y2="125" stroke="#38BDF8" strokeWidth="1.5" />
          <line x1="104" y1="315" x2="356" y2="315" stroke="#38BDF8" strokeWidth="1.5" />
          <line x1="230" y1="125" x2="230" y2="315" stroke="#38BDF8" strokeWidth="1.5" />
          <ellipse cx="170" cy="95" rx="34" ry="15" fill="rgba(212,255,42,0.35)" stroke="#D4FF2A" strokeWidth="2.5" />
        </svg>

        {/* Top broadcast header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "999px",
                backgroundColor: "#D4FF2A",
              }}
            />
            <span
              style={{
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
              }}
            >
              CourtIQ
            </span>
            <span
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "#94A3B8",
                letterSpacing: "0.14em",
                marginLeft: "10px",
              }}
            >
              PRO TENNIS TACTICAL TELEMETRY
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(212, 255, 42, 0.35)",
              backgroundColor: "rgba(212, 255, 42, 0.1)",
              color: "#D4FF2A",
              fontSize: "16px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            6 REAL PRO RALLIES
          </div>
        </div>

        {/* Center main score & telemetry */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "48px",
            marginTop: "10px",
          }}
        >
          {/* Left: Big Score + Tier */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span
                style={{
                  fontSize: "146px",
                  fontWeight: 800,
                  lineHeight: 0.95,
                  letterSpacing: "-0.05em",
                  color: "#D4FF2A",
                }}
              >
                {score}
              </span>
              <span
                style={{
                  fontSize: "40px",
                  fontWeight: 600,
                  color: "#64748B",
                }}
              >
                / 100
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "10px 20px",
                borderRadius: "12px",
                backgroundColor: "rgba(15, 22, 32, 0.92)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                alignSelf: "flex-start",
              }}
            >
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#F8FAFC",
                }}
              >
                {tier}
              </span>
            </div>

            {/* 6-point Wordle grid */}
            <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
              {grid.map((code, idx) => {
                const st = cellColor(code);
                return (
                  <div
                    key={idx}
                    style={{
                      width: "66px",
                      height: "66px",
                      borderRadius: "12px",
                      backgroundColor: st.bg,
                      border: `2px solid ${st.border}`,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#070B10",
                    }}
                  >
                    <span style={{ fontSize: "13px", fontWeight: 800 }}>
                      0{idx + 1}
                    </span>
                    <span style={{ fontSize: "11px", fontWeight: 700 }}>
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: 3-pillar stat card */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "24px",
              width: "430px",
              padding: "32px",
              borderRadius: "20px",
              backgroundColor: "rgba(13, 20, 30, 0.92)",
              border: "1px solid rgba(148, 163, 184, 0.2)",
            }}
          >
            <div
              style={{
                fontSize: "15px",
                fontWeight: 700,
                color: "#94A3B8",
                letterSpacing: "0.14em",
              }}
            >
              TACTICAL SKILL BREAKDOWN
            </div>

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
                      fontSize: "16px",
                      fontWeight: 700,
                      color: "#E2E8F0",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {p.label}
                  </span>
                  <span
                    style={{
                      fontSize: "22px",
                      fontWeight: 800,
                      color: p.color,
                    }}
                  >
                    {p.value}
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "12px",
                    borderRadius: "999px",
                    backgroundColor: "rgba(148, 163, 184, 0.16)",
                    overflow: "hidden",
                    display: "flex",
                  }}
                >
                  <div
                    style={{
                      width: `${p.value}%`,
                      height: "100%",
                      borderRadius: "999px",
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
            borderTop: "1px solid rgba(148, 163, 184, 0.16)",
            paddingTop: "20px",
          }}
        >
          <span style={{ fontSize: "20px", color: "#94A3B8" }}>
            Freeze at contact. The obvious shot is a trap.
          </span>
          <span
            style={{
              fontSize: "18px",
              fontWeight: 700,
              color: "#E2E8F0",
              letterSpacing: "0.08em",
            }}
          >
            HARD · CLAY · GRASS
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
