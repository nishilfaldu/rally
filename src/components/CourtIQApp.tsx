"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Flame,
  Target,
  Zap,
} from "lucide-react";
import { PUZZLES } from "@/data/puzzles";
import { INTENT_LABELS, PILLAR_LABELS, scorePoint } from "@/lib/scoring";
import { BroadcastCourtStage, type StagePhase } from "./BroadcastCourtStage";
import { EndScreen } from "./EndScreen";
import { LandingHero } from "./LandingHero";
import { MiniCourtRadar } from "./MiniCourtRadar";
import type { CourtPoint, PointResult, ShotIntent } from "@/types/puzzle";

type ScreenMode = "landing" | "playing" | "summary" | "review";

const SHOT_INTENTS: ShotIntent[] = ["drive", "drop_short", "heavy_high"];

const SURFACE_BADGE = {
  hard: "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]",
  clay: "border-orange-400/40 bg-orange-500/10 text-orange-300",
  grass: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300",
} as const;

export function CourtIQApp() {
  const [screen, setScreen] = useState<ScreenMode>("landing");
  const [pointIndex, setPointIndex] = useState(0);
  const [phase, setPhase] = useState<StagePhase>("playing_fast");
  const [isMuted, setIsMuted] = useState(true);
  const [hoverCourt, setHoverCourt] = useState<CourtPoint | null>(null);
  const [pickedCourt, setPickedCourt] = useState<CourtPoint | null>(null);
  const [pickedIntent, setPickedIntent] = useState<ShotIntent>("drive");
  const [results, setResults] = useState<PointResult[]>([]);
  const [readElapsedSec, setReadElapsedSec] = useState(0);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const puzzle = PUZZLES[pointIndex];

  const currentResult = useMemo(
    () => results.find((r) => r.puzzleId === puzzle.id) ?? null,
    [results, puzzle.id]
  );

  const runningScore = useMemo(() => {
    if (results.length === 0) return 0;
    return Math.round(
      results.reduce((sum, r) => sum + r.score, 0) / results.length
    );
  }, [results]);

  // Decision clock during frozen phase; always resets when leaving frozen for replay
  useEffect(() => {
    if (phase === "playing_fast" || phase === "slow_mo") {
      setReadElapsedSec(0);
      return;
    }
    if (phase !== "frozen") return;
    setReadElapsedSec(0);
    const startMs = performance.now();
    const id = window.setInterval(() => {
      setReadElapsedSec((performance.now() - startMs) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, puzzle.id, replayTrigger]);

  // Reset scroll offset on screen or point navigation so sticky header is always visible
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, pointIndex]);

  const startFreshMatch = useCallback(() => {
    setResults([]);
    setPointIndex(0);
    setPickedCourt(null);
    setHoverCourt(null);
    setPickedIntent("drive");
    setReadElapsedSec(0);
    setPhase("playing_fast");
    setReplayTrigger((n) => n + 1);
    setScreen("playing");
  }, []);

  const handleLockIn = useCallback(() => {
    if (phase !== "frozen" || !pickedCourt) return;
    const evaluated = scorePoint(puzzle, {
      puzzleId: puzzle.id,
      pickedCourt,
      pickedIntent,
      decisionTimeSec: Number(readElapsedSec.toFixed(2)),
    });
    setResults((prev) => {
      const filtered = prev.filter((r) => r.puzzleId !== puzzle.id);
      return [...filtered, evaluated];
    });
    setHoverCourt(null);
    setPhase("reveal_frozen");
  }, [phase, pickedCourt, pickedIntent, puzzle, readElapsedSec]);

  const handleNextPoint = useCallback(() => {
    if (screen === "review") {
      setScreen("summary");
      return;
    }
    if (pointIndex + 1 < PUZZLES.length) {
      setPointIndex((idx) => idx + 1);
      setPickedCourt(null);
      setHoverCourt(null);
      setPickedIntent("drive");
      setReadElapsedSec(0);
      setPhase("playing_fast");
      setReplayTrigger((n) => n + 1);
    } else {
      setScreen("summary");
    }
  }, [pointIndex, screen]);

  const handleInspectPoint = useCallback(
    (idx: number) => {
      const targetPuzzle = PUZZLES[idx];
      const saved = results.find((r) => r.puzzleId === targetPuzzle.id);
      setPointIndex(idx);
      setPickedCourt(saved?.decision.pickedCourt ?? null);
      setPickedIntent(saved?.decision.pickedIntent ?? targetPuzzle.optimalIntent);
      setHoverCourt(null);
      setPhase("reveal_done");
      setScreen("review");
    },
    [results]
  );

  // Keyboard shortcut: Enter confirms lock-in or advances to next point
  useEffect(() => {
    if (screen !== "playing" && screen !== "review") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "A") return;
      if (phase === "frozen" && pickedCourt) {
        e.preventDefault();
        handleLockIn();
      } else if (phase === "reveal_done" || phase === "reveal_playing") {
        e.preventDefault();
        handleNextPoint();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, phase, pickedCourt, handleLockIn, handleNextPoint]);

  if (screen === "landing") {
    return <LandingHero onStart={startFreshMatch} />;
  }

  if (screen === "summary") {
    return (
      <EndScreen
        puzzles={PUZZLES}
        results={results}
        onReplayMatch={startFreshMatch}
        onInspectPoint={handleInspectPoint}
      />
    );
  }

  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";
  const isFrozen = phase === "frozen";

  return (
    <main className="min-h-screen bg-telemetry-grid flex flex-col">
      {/* Top Broadcast Telemetry Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070B10]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() =>
                setScreen(screen === "review" ? "summary" : "landing")
              }
              className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-white hover:text-[#D4FF2A] transition cursor-pointer shrink-0"
            >
              {screen === "review" ? (
                <>
                  <ArrowLeft className="h-4 w-4 text-[#D4FF2A]" />
                  <span>Back to Score</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-[#D4FF2A] shadow-[0_0_10px_#D4FF2A]" />
                  <span>
                    Court<span className="text-[#D4FF2A]">IQ</span>
                  </span>
                </>
              )}
            </button>

            <span className="h-4 w-px bg-slate-800 shrink-0" />

            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-xs font-bold text-[#D4FF2A] tabular-nums shrink-0">
                0{puzzle.index} / 0{PUZZLES.length}
              </span>
              <span className="hidden md:inline text-xs font-medium text-slate-200 truncate">
                {puzzle.matchLabel} · {puzzle.tournament} {puzzle.year}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider shrink-0 ${SURFACE_BADGE[puzzle.surface]}`}
              >
                {puzzle.surface}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Compact segmented progress track */}
            <div className="hidden sm:flex items-center gap-1" aria-label="Match progress">
              {PUZZLES.map((p, i) => {
                const done = results.find((r) => r.puzzleId === p.id);
                const active = i === pointIndex;
                const color = done
                  ? done.verdict === "tour_read"
                    ? "bg-[#22C55E]"
                    : done.verdict === "close"
                      ? "bg-[#F59E0B]"
                      : "bg-[#FF4D5A]"
                  : active
                    ? "bg-[#D4FF2A]"
                    : "bg-slate-800";
                return (
                  <span
                    key={p.id}
                    className={`h-1.5 rounded-full transition-all ${
                      active ? "w-6" : "w-3.5"
                    } ${color}`}
                  />
                );
              })}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0D141E] px-2.5 py-1 font-mono text-xs tabular-nums">
              <span className="text-slate-400 mr-1.5">IQ</span>
              <span className="font-bold text-white">
                {results.length > 0 ? runningScore : "—"}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex-1 flex flex-col gap-2.5">
        {/* Compact Match Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
              {puzzle.title}
            </h1>
            <span className="rounded-md border border-slate-800 bg-[#0D141E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {puzzle.difficultyTag}
            </span>
            <span className="rounded-md border border-slate-800 bg-[#0D141E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
              {PILLAR_LABELS[puzzle.pillar]}
            </span>
          </div>
          <span className="md:hidden font-mono text-[11px] text-slate-400">
            {puzzle.matchLabel} · {puzzle.tournament} {puzzle.year}
          </span>
        </div>

        {/* Desktop 12-Col Grid: Broadcast Video (8 cols) + Tactical Console & 2D Radar (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left: Real Broadcast Video + Perspective Homography Overlay */}
          <div className="lg:col-span-8 flex flex-col gap-2.5">
            <BroadcastCourtStage
              puzzle={puzzle}
              phase={phase}
              onPhaseChange={setPhase}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((m) => !m)}
              hoverCourt={hoverCourt}
              onHoverCourtChange={setHoverCourt}
              pickedCourt={pickedCourt}
              onPickCourt={setPickedCourt}
              result={currentResult}
              readElapsedSec={readElapsedSec}
              onResetReadTimer={() => setReadElapsedSec(0)}
              replayTrigger={replayTrigger}
              startInReveal={screen === "review"}
            />

            {/* Decision Controls Bar (Frozen) OR Sharp 2-Sentence Reveal Card */}
            {isReveal && currentResult ? (
              <section className="rounded-xl border border-slate-800/90 bg-[#0D141E] p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-lg">
                {/* Score, Verdict & Primary Next CTA Header (single-row on desktop even with Instant Read badge!) */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentResult.tookBait ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF4D5A]/50 bg-[#FF4D5A]/15 px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#FF4D5A]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          You Took the Bait!
                        </span>
                      ) : currentResult.verdict === "tour_read" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#22C55E]/50 bg-[#22C55E]/15 px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#4ADE80]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Tour-Level Read
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                          <Target className="h-3.5 w-3.5" />
                          {currentResult.verdict === "close"
                            ? "Close Read"
                            : "Off Target"}
                        </span>
                      )}

                      {currentResult.speedReadBonus && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4FF2A]/40 bg-[#D4FF2A]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4FF2A]">
                          <Zap className="h-3 w-3" />
                          Instant Read
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {currentResult.distanceToOptimalMeters <= 0.6
                        ? "Dead center"
                        : `${currentResult.distanceToOptimalMeters.toFixed(1)}m off target`}
                      {" · "}
                      {currentResult.intentMatched ? (
                        <span className="text-[#4ADE80]">Intent matched</span>
                      ) : (
                        <span className="text-[#FBBF24]">
                          Pro chose{" "}
                          {INTENT_LABELS[puzzle.optimalIntent].shortLabel}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-baseline gap-1 font-mono tabular-nums">
                      <span
                        className={`text-xl sm:text-2xl font-extrabold ${
                          currentResult.score >= 82
                            ? "text-[#D4FF2A]"
                            : currentResult.score >= 50
                              ? "text-[#F59E0B]"
                              : "text-[#FF4D5A]"
                        }`}
                      >
                        +{currentResult.score}
                      </span>
                      <span className="text-xs text-slate-500">/ 100</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextPoint}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4FF2A] px-4 py-2 min-h-[40px] font-display text-xs sm:text-sm font-bold text-[#070B10] shadow-[0_0_20px_rgba(212,255,42,0.22)] hover:bg-[#e1ff66] active:scale-[0.98] transition cursor-pointer shrink-0"
                    >
                      {screen === "review"
                        ? "Return to Final Score"
                        : pointIndex + 1 < PUZZLES.length
                          ? `Next Point (0${pointIndex + 2}/0${PUZZLES.length})`
                          : "See Final Rating"}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Sharp 2-Sentence Breakdown */}
                <div className="flex flex-col gap-1.5">
                  <h2 className="font-display text-sm sm:text-base font-bold text-white">
                    {puzzle.breakdown.headline}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs leading-relaxed">
                    <div className="rounded-lg border border-[#FF4D5A]/25 bg-[#FF4D5A]/[0.06] px-3 py-2">
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4D5A] mb-0.5">
                        Why the obvious shot fails
                      </span>
                      <p className="text-slate-200">
                        {puzzle.breakdown.whyTrapFails}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#D4FF2A]/25 bg-[#D4FF2A]/[0.06] px-3 py-2">
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4FF2A] mb-0.5">
                        Why the tour shot wins
                      </span>
                      <p className="text-slate-200">
                        {puzzle.breakdown.whyProWins}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              /* Pre-reveal Decision Panel */
              <section className="rounded-xl border border-slate-800/90 bg-[#0D141E] p-3.5 sm:p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {puzzle.situationPrompt}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
                  {/* Compact 3-pill Shot Intent selector (>= 44px touch targets) */}
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Shot Intent
                    </span>
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="radiogroup"
                      aria-label="Shot intent"
                    >
                      {SHOT_INTENTS.map((intent) => {
                        const active = pickedIntent === intent;
                        return (
                          <button
                            key={intent}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setPickedIntent(intent)}
                            className={`min-h-[44px] rounded-lg border px-3.5 py-2.5 font-mono text-xs font-semibold transition cursor-pointer ${
                              active
                                ? "border-[#D4FF2A] bg-[#D4FF2A]/15 text-[#D4FF2A]"
                                : "border-slate-700/80 bg-[#070B10] text-slate-300 hover:border-slate-500 hover:text-white"
                            }`}
                          >
                            {INTENT_LABELS[intent].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Lock In Shot CTA */}
                  <button
                    type="button"
                    disabled={!isFrozen || !pickedCourt}
                    onClick={handleLockIn}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-sm font-bold transition shrink-0 ${
                      isFrozen && pickedCourt
                        ? "bg-[#D4FF2A] text-[#070B10] shadow-[0_0_24px_rgba(212,255,42,0.25)] hover:bg-[#e1ff66] active:scale-[0.98] cursor-pointer"
                        : "border border-slate-800 bg-slate-900/70 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {isFrozen ? (
                      pickedCourt ? (
                        <>
                          <Flame className="h-4 w-4" />
                          Lock In Shot
                        </>
                      ) : (
                        <>
                          <Crosshair className="h-4 w-4" />
                          Click Court First
                        </>
                      )
                    ) : (
                      <span>Watch Rally Build-Up…</span>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Right Sidebar: Synced 2D Top-Down Court Radar + Match Context */}
          <aside className="lg:col-span-4 flex flex-col gap-3">
            <MiniCourtRadar
              puzzle={puzzle}
              hoverCourt={hoverCourt}
              pickedCourt={pickedCourt}
              isReveal={isReveal}
              result={currentResult}
              canPick={isFrozen}
              onPickFromRadar={setPickedCourt}
            />

            {/* Compact Telemetry Notes Card */}
            <div className="rounded-xl border border-slate-800/90 bg-[#0D141E] p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                <span>Tactical Cue</span>
                <span className="text-slate-300">
                  {puzzle.strikerName} to hit
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isReveal
                  ? `Watch the replay with Hawk-Eye overlays on or off — notice how ${puzzle.opponentName}'s weight and court geometry leave only one high-IQ answer.`
                  : `Ignore the widest empty patch of court at first glance. Read ${puzzle.opponentName}'s footwork, depth, and recovery momentum before dropping your target pin.`}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
