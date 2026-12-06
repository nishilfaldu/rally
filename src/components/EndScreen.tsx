"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
} from "lucide-react";
import {
  buildOgImagePath,
  buildShareText,
  summarizeMatch,
} from "@/lib/scoring";
import type { PointResult, TacticalPuzzle } from "@/types/puzzle";

interface EndScreenProps {
  puzzles: TacticalPuzzle[];
  results: PointResult[];
  onReplayMatch: () => void;
  onInspectPoint: (index: number) => void;
}

export function EndScreen({
  puzzles,
  results,
  onReplayMatch,
  onInspectPoint,
}: EndScreenProps) {
  const summary = useMemo(() => summarizeMatch(results), [results]);
  const [displayScore, setDisplayScore] = useState(0);
  const [copied, setCopied] = useState(false);

  // Smooth score count-up animation
  useEffect(() => {
    let rafId = 0;
    const target = summary.overallScore;
    const duration = 700;
    const start = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(eased * target));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [summary.overallScore]);

  const ogPath = useMemo(() => buildOgImagePath(summary), [summary]);

  const getSiteUrl = () => {
    if (typeof window === "undefined") return "https://courtiq.app";
    return window.location.origin;
  };

  const handleCopyResult = async () => {
    const text = buildShareText(summary, getSiteUrl());
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShareX = () => {
    const text = buildShareText(summary, getSiteUrl());
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const pillarColor = (pillar: string) => {
    if (pillar === "geometry") return "bg-[#38BDF8]";
    if (pillar === "wrong_foot") return "bg-[#D4FF2A]";
    return "bg-[#22C55E]";
  };

  return (
    <main className="min-h-screen bg-telemetry-grid px-4 sm:px-6 py-6 sm:py-10">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        {/* Top Broadcast Strip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D4FF2A] shadow-[0_0_12px_#D4FF2A]" />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Court<span className="text-[#D4FF2A]">IQ</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
              · Match Telemetry Report
            </span>
          </div>

          <button
            type="button"
            onClick={onReplayMatch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-[#0D141E] px-3 py-1.5 font-mono text-xs font-semibold text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play Again
          </button>
        </div>

        {/* Main Score Card */}
        <section className="rounded-2xl border border-slate-800/90 bg-[#0D141E]/95 p-5 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Left Score + Tier */}
            <div className="md:col-span-6 flex flex-col gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-400">
                FINAL COURTIQ RATING
              </span>

              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-7xl sm:text-8xl font-bold tracking-[-0.04em] text-[#D4FF2A] tabular-nums leading-none">
                  {displayScore}
                </span>
                <span className="font-mono text-2xl text-slate-500">/ 100</span>
              </div>

              <div className="inline-flex items-center gap-2 self-start rounded-xl border border-[#D4FF2A]/35 bg-[#D4FF2A]/10 px-3.5 py-1.5">
                <Sparkles className="h-4 w-4 text-[#D4FF2A]" />
                <span className="font-display text-base sm:text-lg font-bold text-white">
                  {summary.tier.rating} {summary.tier.title}
                </span>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed max-w-md">
                {summary.tier.tagline}
              </p>

              {/* Micro summary badges */}
              <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px]">
                <span className="rounded-md border border-[#22C55E]/35 bg-[#22C55E]/10 px-2.5 py-1 text-[#4ADE80]">
                  {summary.tourReadCount}/6 Tour Reads
                </span>
                <span className="rounded-md border border-[#FF4D5A]/35 bg-[#FF4D5A]/10 px-2.5 py-1 text-[#FB7185]">
                  {summary.baitCount} Trap{summary.baitCount === 1 ? "" : "s"} Triggered
                </span>
              </div>
            </div>

            {/* Right 3-Pillar Telemetry Bars */}
            <div className="md:col-span-6 rounded-xl border border-slate-800 bg-[#070B10]/85 p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                <span>3-Pillar Tactical Profile</span>
                <span>0 – 100</span>
              </div>

              {summary.pillars.map((p) => (
                <div key={p.pillar} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-200 font-semibold">
                      {p.label}
                    </span>
                    <span className="text-white font-bold tabular-nums">
                      {p.score}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${pillarColor(p.pillar)}`}
                      style={{ width: `${p.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 6-Point Wordle Grid (Click any point to replay its reveal!) */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-slate-400">
                Point-by-Point Grid · Click any point to replay reveal
              </span>
              <span className="font-mono text-base tracking-widest" aria-label="Emoji score grid">
                {summary.emojiGrid}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {results.map((r, idx) => {
                const puzzle = puzzles[idx];
                const tone =
                  r.verdict === "tour_read"
                    ? "border-[#22C55E]/45 bg-[#22C55E]/12 hover:border-[#22C55E]"
                    : r.verdict === "close"
                      ? "border-[#F59E0B]/45 bg-[#F59E0B]/12 hover:border-[#F59E0B]"
                      : "border-[#FF4D5A]/45 bg-[#FF4D5A]/12 hover:border-[#FF4D5A]";
                const badgeText =
                  r.verdict === "tour_read"
                    ? "TOUR READ"
                    : r.verdict === "close"
                      ? "CLOSE"
                      : r.tookBait
                        ? "BAITED"
                        : "MISSED";

                return (
                  <button
                    key={r.puzzleId}
                    type="button"
                    onClick={() => onInspectPoint(idx)}
                    className={`group rounded-xl border p-3 text-left transition flex flex-col gap-1.5 cursor-pointer ${tone}`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-slate-300 font-bold">0{idx + 1}</span>
                      <span className="text-sm">{r.emoji}</span>
                    </div>
                    <div className="font-mono text-xl font-bold text-white tabular-nums leading-none">
                      {r.score}
                    </div>
                    <div className="text-[11px] font-medium text-slate-200 truncate">
                      {puzzle?.matchLabel}
                    </div>
                    <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400 pt-0.5">
                      <span>{badgeText}</span>
                      <Play className="h-2.5 w-2.5 opacity-60 group-hover:opacity-100 group-hover:text-white transition" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Share & Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleShareX}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4FF2A] px-5 py-2.5 font-display text-sm font-bold text-[#070B10] shadow-[0_0_24px_rgba(212,255,42,0.2)] hover:bg-[#e1ff66] transition cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                Share Score on X
              </button>

              <button
                type="button"
                onClick={handleCopyResult}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 font-mono text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                    Copied Result!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Result
                  </>
                )}
              </button>
            </div>

            <a
              href={ogPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#38BDF8] hover:text-sky-300 transition"
            >
              Open Share Card PNG
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* Live Dynamic Share Card Preview Strip */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0B111A] p-3.5 flex flex-col sm:flex-row items-center gap-4">
          <a
            href={ogPath}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-52 shrink-0 overflow-hidden rounded-lg border border-slate-800 hover:border-[#D4FF2A]/50 transition"
          >
            <img
              src={ogPath}
              alt="Dynamic CourtIQ score share card"
              className="w-full h-auto block"
            />
          </a>
          <div className="flex flex-col gap-1 text-center sm:text-left">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#38BDF8]">
              Live Dynamic Score Card (/api/og)
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your score, rating tier, 6-point emoji grid, and 3-pillar tactical breakdown rendered dynamically for social sharing.
            </p>
          </div>
        </section>

        {/* Tasteful Creator Banner — Nishil Faldu */}
        <section className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0D141E] via-[#0B111A] to-[#090E15] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Built by{" "}
              <strong className="font-display font-bold text-white">
                Nishil Faldu
              </strong>{" "}
              — Founding &amp; Full-Stack Engineer.{" "}
              <span className="text-slate-400">
                When I watch tennis, the game slows down into this.
              </span>
            </p>
            <p className="font-mono text-xs text-[#D4FF2A]/90">
              Hiring founding or full-stack engineers? Let&apos;s talk.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="https://nishilfaldu.site"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#070B10] px-3 py-2 font-mono text-xs text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] transition"
            >
              <Globe className="h-3.5 w-3.5" />
              Website
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
            <a
              href="https://github.com/nishilfaldu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#070B10] px-3 py-2 font-mono text-xs text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] transition"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
            <a
              href="https://linkedin.com/in/nishilfaldu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#070B10] px-3 py-2 font-mono text-xs text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] transition"
            >
              <Linkedin className="h-3.5 w-3.5" />
              LinkedIn
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
