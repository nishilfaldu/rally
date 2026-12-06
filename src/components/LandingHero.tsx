"use client";

import { useEffect, useMemo } from "react";
import { ArrowRight, Crosshair, Eye, Play, ShieldAlert } from "lucide-react";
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
    <main className="min-h-screen bg-telemetry-grid flex flex-col justify-between">
      {/* Top Broadcast Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D4FF2A] shadow-[0_0_12px_#D4FF2A]" />
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Court<span className="text-[#D4FF2A]">IQ</span>
          </span>
          <span className="hidden sm:inline-block ml-2 rounded border border-slate-700/80 bg-slate-900/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
            Hawk-Eye Tactical Telemetry
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-[#0D141E] px-2.5 py-1 text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
            Hard · Clay · Grass
          </span>
        </div>
      </header>

      {/* Center Hero */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#D4FF2A]/30 bg-[#D4FF2A]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4FF2A]">
              <ShieldAlert className="h-3.5 w-3.5" />
              Deliberately Difficult · ~3 Min
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-[-0.03em] leading-[1.03] text-white">
              Read the court like a{" "}
              <span className="text-[#D4FF2A]">tour pro.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-lg">
              6 real pro rallies. Freeze at contact.{" "}
              <span className="text-white font-medium">
                The obvious shot is a trap.
              </span>
            </p>

            {/* CTA Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStart}
                className="group inline-flex items-center gap-2.5 rounded-xl bg-[#D4FF2A] px-6 py-3.5 font-display text-base font-bold text-[#070B10] shadow-[0_0_28px_rgba(212,255,42,0.28)] transition hover:bg-[#e1ff66] active:scale-[0.98] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Match
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-xs text-slate-500">
                Press{" "}
                <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300">
                  Enter
                </kbd>
              </span>
            </div>

            {/* 3-Step Micro Protocol */}
            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-800/80">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#38BDF8]">
                  01 · Pace
                </span>
                <span className="text-xs text-slate-300 leading-snug">
                  Watch real tour speed ramp into slow-mo
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#D4FF2A]">
                  02 · Target
                </span>
                <span className="text-xs text-slate-300 leading-snug">
                  Click directly on the broadcast court
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#22C55E]">
                  03 · Reveal
                </span>
                <span className="text-xs text-slate-300 leading-snug">
                  Unfreeze &amp; inspect the geometry
                </span>
              </div>
            </div>
          </div>

          {/* Right Live Perspective Homography Preview Frame */}
          <div className="lg:col-span-7">
            <div className="relative rounded-2xl border border-slate-800/90 bg-[#0B111A] p-2 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
              {/* Broadcast Header Strip inside frame */}
              <div className="flex items-center justify-between px-2.5 pb-2 pt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D5A] animate-pulse" />
                  PREVIEW · 2D HOMOGRAPHY CALIBRATED
                </span>
                <span className="text-slate-300">
                  AO 2017 · FEDERER vs. NADAL
                </span>
              </div>

              {/* 16:9 Real Broadcast Freeze Frame + Live Perspective SVG */}
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                <img
                  src={previewPuzzle.posterSrc}
                  alt="Australian Open 2017 Federer vs Nadal broadcast freeze frame with Hawk-Eye court calibration"
                  className="h-full w-full object-cover brightness-[0.88] contrast-[1.04]"
                />
                {/* Subtle broadcast vignette */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B10]/70 via-transparent to-[#070B10]/30" />

                {/* Calibrated Perspective SVG Overlay */}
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

                  {/* Projected ITF court lines (high-contrast under-stroke + glowing cyan wireframe) */}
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

                  {/* Trap Zone (Crimson) */}
                  <polygon
                    points={polyToPoints(trapPoly)}
                    fill="rgba(255, 77, 90, 0.22)"
                    stroke="#FF4D5A"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />

                  {/* Optimal Zone (Optic Yellow) */}
                  <polygon
                    points={polyToPoints(optimalPoly)}
                    fill="rgba(212, 255, 42, 0.24)"
                    stroke="#D4FF2A"
                    strokeWidth="2.2"
                  />

                  {/* Opponent Momentum Arrow */}
                  <line
                    x1={opponentUV.u * 1000}
                    y1={opponentUV.v * 562.5}
                    x2={momUV.u * 1000}
                    y2={momUV.v * 562.5}
                    stroke="#FF6B4A"
                    strokeWidth="2.5"
                    markerEnd="url(#hero-arrow)"
                  />

                  {/* Striker ring */}
                  <circle
                    cx={strikerUV.u * 1000}
                    cy={strikerUV.v * 562.5}
                    r="11"
                    fill="none"
                    stroke="#D4FF2A"
                    strokeWidth="2"
                  />
                </svg>

                {/* Crisp floating telemetry tags */}
                <div className="pointer-events-none absolute left-3 bottom-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D4FF2A]/40 bg-[#070B10]/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D4FF2A] backdrop-blur-sm">
                    <Crosshair className="h-3 w-3" />
                    Click-to-Target Court Plane
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FF4D5A]/40 bg-[#070B10]/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF4D5A] backdrop-blur-sm">
                    <Eye className="h-3 w-3" />
                    Trap Detection Active
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle footer metadata */}
      <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 pb-5 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono">
        <span>ITF 23.77m × 10.97m · 8-DOF DLT Homography Engine</span>
        <span>6 Points · Geometry · Wrong-Footing · Shot Selection</span>
      </footer>
    </main>
  );
}
