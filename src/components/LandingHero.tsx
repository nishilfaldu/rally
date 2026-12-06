"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight, Play } from "lucide-react";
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
    <main className="min-h-screen bg-telemetry-grid flex flex-col">
      {/* Minimal Brand Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-2 flex items-center">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D4FF2A] shadow-[0_0_12px_#D4FF2A]" />
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Court<span className="text-[#D4FF2A]">IQ</span>
          </span>
        </div>
      </header>

      {/* Center Hero */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-[-0.03em] leading-[1.03] text-white">
              Read the court like a{" "}
              <span className="text-[#D4FF2A]">tour pro.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              6 pro rallies. Freeze at contact.{" "}
              <span className="text-white font-medium">
                The obvious shot is a trap.
              </span>
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={onStart}
                className="group inline-flex items-center gap-2.5 rounded-xl bg-[#D4FF2A] px-6 py-3.5 font-display text-base font-bold text-[#070B10] shadow-[0_0_28px_rgba(212,255,42,0.28)] transition hover:bg-[#e1ff66] active:scale-[0.98] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Match
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          {/* Right Live Perspective Preview */}
          <div className="lg:col-span-7">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800/90 bg-black shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
              <img
                src={previewPuzzle.posterSrc}
                alt="Australian Open 2017 Federer vs Nadal broadcast freeze frame"
                className="h-full w-full object-cover brightness-[0.88] contrast-[1.04]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B10]/55 via-transparent to-[#070B10]/20" />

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
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF6B4A" />
                  </marker>
                </defs>

                {lines.map((l) => (
                  <g key={l.id}>
                    <line
                      x1={l.p1.u * 1000}
                      y1={l.p1.v * 562.5}
                      x2={l.p2.u * 1000}
                      y2={l.p2.v * 562.5}
                      stroke="#070B10"
                      strokeOpacity={0.72}
                      strokeWidth={l.kind === "net" ? 4.2 : 3.6}
                    />
                    <line
                      x1={l.p1.u * 1000}
                      y1={l.p1.v * 562.5}
                      x2={l.p2.u * 1000}
                      y2={l.p2.v * 562.5}
                      stroke={l.kind === "net" ? "#D4FF2A" : "#38BDF8"}
                      strokeOpacity={l.kind === "net" ? 0.92 : 0.88}
                      strokeWidth={l.kind === "net" ? 2.4 : 2.0}
                      strokeDasharray={l.kind === "net" ? "6 4" : undefined}
                    />
                  </g>
                ))}

                <polygon
                  points={polyToPoints(trapPoly)}
                  fill="rgba(255, 77, 90, 0.22)"
                  stroke="#FF4D5A"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />

                <polygon
                  points={polyToPoints(optimalPoly)}
                  fill="rgba(212, 255, 42, 0.24)"
                  stroke="#D4FF2A"
                  strokeWidth="2.2"
                />

                <line
                  x1={opponentUV.u * 1000}
                  y1={opponentUV.v * 562.5}
                  x2={momUV.u * 1000}
                  y2={momUV.v * 562.5}
                  stroke="#FF6B4A"
                  strokeWidth="2.5"
                  markerEnd="url(#hero-arrow)"
                />

                <circle
                  cx={strikerUV.u * 1000}
                  cy={strikerUV.v * 562.5}
                  r="11"
                  fill="none"
                  stroke="#D4FF2A"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
