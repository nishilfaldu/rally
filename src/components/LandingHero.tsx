"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { TennisBallIcon } from "./TennisBallIcon";
import {
  computeHomography,
  courtToVideo,
  getCourtWireframeLines,
  projectEllipse,
} from "@/lib/homography";
import { PUZZLES } from "@/data/puzzles";

interface LandingHeroProps {
  onStart: () => void;
}

export function LandingHero({ onStart }: LandingHeroProps) {
  const previewPuzzle = PUZZLES[0];

  const { lines, optimalPoly, trapPoly, strikerUV, opponentUV, momUV } =
    useMemo(() => {
      const H = computeHomography(previewPuzzle.calibration);
      const wireframe = getCourtWireframeLines().map((seg) => ({
        ...seg,
        p1: courtToVideo(H, seg.from),
        p2: courtToVideo(H, seg.to),
      }));
      return {
        lines: wireframe,
        optimalPoly: projectEllipse(
          H,
          previewPuzzle.optimalZone.center,
          previewPuzzle.optimalZone.radiusX,
          previewPuzzle.optimalZone.radiusY,
          36
        ),
        trapPoly: projectEllipse(
          H,
          previewPuzzle.trapZone.center,
          previewPuzzle.trapZone.radiusX,
          previewPuzzle.trapZone.radiusY,
          36
        ),
        strikerUV: courtToVideo(H, previewPuzzle.strikerPos),
        opponentUV: courtToVideo(H, previewPuzzle.opponentPos),
        momUV: courtToVideo(H, previewPuzzle.opponentMomentumTo),
      };
    }, [previewPuzzle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onStart]);

  const polyToPoints = (pts: Array<{ u: number; v: number }>) =>
    pts.map((p) => `${(p.u * 1000).toFixed(1)},${(p.v * 562.5).toFixed(1)}`).join(" ");

  return (
    <main className="min-h-screen bg-[#F5F2EB] text-[#14221B] flex flex-col">
      {/* Minimal Brand Header */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4 border-b border-[#D8D2C3] flex items-center">
        <div className="flex items-center gap-2">
          <TennisBallIcon className="h-[18px] w-[18px]" />
          <span className="font-serif text-xl font-medium tracking-tight text-[#14221B]">
            rally
          </span>
        </div>
      </header>

      {/* Center Editorial Spread */}
      <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Typography Column */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-normal tracking-[-0.025em] leading-[1.04] text-[#14221B]">
              Where would a pro{" "}
              <span className="italic text-[#163D2B] whitespace-nowrap">hit it?</span>
            </h1>

            <p className="text-[15px] sm:text-base text-[#49554E] leading-relaxed max-w-md">
              Six real rallies, paused the moment the ball is struck. Pick your shot.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={onStart}
                className="group inline-flex items-center gap-2.5 rounded-md bg-[#163D2B] px-6 py-3.5 text-sm font-medium tracking-wide text-[#F7F5EF] transition hover:bg-[#1E5139] active:scale-[0.99] cursor-pointer"
              >
                Start Match
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          {/* Right Film Plate with Chalk Court Calibration */}
          <div className="lg:col-span-7">
            <div className="rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-2 shadow-[0_12px_36px_rgba(20,34,27,0.08)]">
              <div className="relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#141A17]">
                <img
                  src={previewPuzzle.posterSrc}
                  alt="Australian Open 2017 Federer vs Nadal broadcast freeze frame"
                  className="h-full w-full object-cover brightness-[0.94] contrast-[1.02]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101814]/45 via-transparent to-transparent" />

                <svg
                  viewBox="0 0 1000 562.5"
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

                  {/* Chalk-white ITF wireframe */}
                  {lines.map((l) => (
                    <g key={l.id}>
                      <line
                        x1={l.p1.u * 1000}
                        y1={l.p1.v * 562.5}
                        x2={l.p2.u * 1000}
                        y2={l.p2.v * 562.5}
                        stroke="#101814"
                        strokeOpacity={0.48}
                        strokeWidth={l.kind === "net" ? 3.4 : 2.8}
                      />
                      <line
                        x1={l.p1.u * 1000}
                        y1={l.p1.v * 562.5}
                        x2={l.p2.u * 1000}
                        y2={l.p2.v * 562.5}
                        stroke={l.kind === "net" ? "#E8E4C9" : "#FAF8F2"}
                        strokeOpacity={l.kind === "net" ? 0.92 : 0.78}
                        strokeWidth={l.kind === "net" ? 2.0 : 1.5}
                        strokeDasharray={l.kind === "net" ? "6 4" : undefined}
                      />
                    </g>
                  ))}

                  {/* Trap Zone (Terracotta) */}
                  <polygon
                    points={polyToPoints(trapPoly)}
                    fill="rgba(201, 74, 56, 0.24)"
                    stroke="#E05A47"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />

                  {/* Pro Zone (Tennis-Ball Felt) */}
                  <polygon
                    points={polyToPoints(optimalPoly)}
                    fill="rgba(220, 228, 72, 0.28)"
                    stroke="#E2E852"
                    strokeWidth="2.2"
                  />

                  {/* Opponent Momentum */}
                  <line
                    x1={opponentUV.u * 1000}
                    y1={opponentUV.v * 562.5}
                    x2={momUV.u * 1000}
                    y2={momUV.v * 562.5}
                    stroke="#E05A47"
                    strokeWidth="2.4"
                    markerEnd="url(#hero-arrow)"
                  />

                  {/* Striker Ring */}
                  <circle
                    cx={strikerUV.u * 1000}
                    cy={strikerUV.v * 562.5}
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
