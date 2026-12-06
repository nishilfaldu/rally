"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { PUZZLES } from "@/data/puzzles";
import {
  OVERLAY_SVG,
  buildProjectedCourt,
  uvToSvgPoints,
} from "@/lib/court-projection";
import { TennisBallIcon } from "./TennisBallIcon";

interface LandingHeroProps {
  onStart: () => void;
}

const W = OVERLAY_SVG.WIDTH;
const H = OVERLAY_SVG.HEIGHT;

export function LandingHero({ onStart }: LandingHeroProps) {
  const previewPuzzle = PUZZLES[0];
  const geometry = useMemo(
    () => buildProjectedCourt(previewPuzzle, 36),
    [previewPuzzle]
  );

  // Allow Enter / Space to start the match immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "A") return;
      e.preventDefault();
      onStart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onStart]);

  return (
    <main className="min-h-screen bg-[#F5F2EB] text-[#14221B] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4 border-b border-[#D8D2C3] flex items-center">
        <div className="flex items-center gap-2">
          <TennisBallIcon className="h-[18px] w-[18px]" />
          <span className="text-xl font-semibold tracking-[-0.03em] text-[#14221B]">
            rally
          </span>
        </div>
      </header>

      <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Headline + Primary CTA */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-[-0.035em] leading-[1.06] text-[#14221B]">
              Where would a pro{" "}
              <span className="text-[#163D2B] whitespace-nowrap">hit it?</span>
            </h1>

            <div className="pt-1">
              <button
                type="button"
                onClick={onStart}
                className="group inline-flex items-center gap-2.5 rounded-md bg-[#163D2B] px-6 py-3.5 text-sm font-semibold tracking-[-0.01em] text-[#F7F5EF] transition hover:bg-[#1E5139] active:scale-[0.99] cursor-pointer"
              >
                Start Match
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          {/* Preview Freeze Frame with Projected Court Geometry */}
          <div className="lg:col-span-7">
            <div className="rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-2 shadow-[0_12px_36px_rgba(20,34,27,0.08)]">
              <div className="relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#141A17]">
                <img
                  src={previewPuzzle.posterSrc}
                  alt="Australian Open 2017 Nadal vs Federer broadcast freeze frame"
                  width={1280}
                  height={720}
                  fetchPriority="high"
                  decoding="sync"
                  className="h-full w-full object-cover brightness-[0.94] contrast-[1.02]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101814]/45 via-transparent to-transparent" />

                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="hero-arrow"
                      viewBox="0 0 10 10"
                      refX="7"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#E05A47" />
                    </marker>
                  </defs>

                  {geometry.lines.map((l) => (
                    <g key={l.id}>
                      <line
                        x1={l.p1.u * W}
                        y1={l.p1.v * H}
                        x2={l.p2.u * W}
                        y2={l.p2.v * H}
                        stroke="#101814"
                        strokeOpacity={0.48}
                        strokeWidth={l.kind === "net" ? 3.4 : 2.8}
                      />
                      <line
                        x1={l.p1.u * W}
                        y1={l.p1.v * H}
                        x2={l.p2.u * W}
                        y2={l.p2.v * H}
                        stroke={l.kind === "net" ? "#E8E4C9" : "#FAF8F2"}
                        strokeOpacity={l.kind === "net" ? 0.92 : 0.78}
                        strokeWidth={l.kind === "net" ? 2.0 : 1.5}
                        strokeDasharray={l.kind === "net" ? "6 4" : undefined}
                      />
                    </g>
                  ))}

                  <polygon
                    points={uvToSvgPoints(geometry.trapPoly)}
                    fill="rgba(201, 74, 56, 0.24)"
                    stroke="#E05A47"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <polygon
                    points={uvToSvgPoints(geometry.optimalPoly)}
                    fill="rgba(220, 228, 72, 0.28)"
                    stroke="#E2E852"
                    strokeWidth="2.2"
                  />
                  <line
                    x1={geometry.opponentUV.u * W}
                    y1={geometry.opponentUV.v * H}
                    x2={geometry.momEndUV.u * W}
                    y2={geometry.momEndUV.v * H}
                    stroke="#E05A47"
                    strokeWidth="2.4"
                    markerEnd="url(#hero-arrow)"
                  />
                  <circle
                    cx={geometry.strikerUV.u * W}
                    cy={geometry.strikerUV.v * H}
                    r="10"
                    fill="none"
                    stroke="#E2E852"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
