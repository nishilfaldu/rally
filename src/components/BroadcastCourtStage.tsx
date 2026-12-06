"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import {
  Eye,
  EyeOff,
  FastForward,
  Play,
  RotateCcw,
  Rewind,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  COURT,
  clampToTargetHalf,
  computeHomography,
  containerPxToVideoUV,
  courtToVideo,
  formatCourtTelemetry,
  getContainedVideoRect,
  getCourtWireframeLines,
  invert3x3,
  isInsideTargetHalf,
  projectEllipse,
  projectPolygon,
  videoToCourt,
} from "@/lib/homography";
import type {
  CourtPoint,
  PointResult,
  TacticalPuzzle,
  VideoUV,
} from "@/types/puzzle";

export type StagePhase =
  | "playing_fast"
  | "slow_mo"
  | "frozen"
  | "reveal_frozen"
  | "reveal_playing"
  | "reveal_done";

interface BroadcastCourtStageProps {
  puzzle: TacticalPuzzle;
  phase: StagePhase;
  onPhaseChange: (phase: StagePhase) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  hoverCourt: CourtPoint | null;
  onHoverCourtChange: (pt: CourtPoint | null) => void;
  pickedCourt: CourtPoint | null;
  onPickCourt: (pt: CourtPoint) => void;
  result: PointResult | null;
  readElapsedSec: number;
  onResetReadTimer: () => void;
  replayTrigger: number;
  startInReveal?: boolean;
}

const SVG_W = 1000;
const SVG_H = 562.5;
const DECISION_WINDOW_SEC = 12.0;

function uvToSvgPoints(pts: VideoUV[]): string {
  return pts
    .map((p) => `${(p.u * SVG_W).toFixed(1)},${(p.v * SVG_H).toFixed(1)}`)
    .join(" ");
}

export function BroadcastCourtStage({
  puzzle,
  phase,
  onPhaseChange,
  isMuted,
  onToggleMute,
  hoverCourt,
  onHoverCourtChange,
  pickedCourt,
  onPickCourt,
  result,
  readElapsedSec,
  onResetReadTimer,
  replayTrigger,
  startInReveal = false,
}: BroadcastCourtStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const phaseRef = useRef<StagePhase>(phase);
  phaseRef.current = phase;

  const [containerSize, setContainerSize] = useState({ width: 960, height: 540 });
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [showHud, setShowHud] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [wrongHalfHint, setWrongHalfHint] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [isSlowMoReplay, setIsSlowMoReplay] = useState(false);

  // Precompute DLT homography & static projected geometry for this puzzle
  const geometry = useMemo(() => {
    const H = computeHomography(puzzle.calibration);
    const Hinv = invert3x3(H);

    const lines = getCourtWireframeLines().map((seg) => ({
      ...seg,
      p1: courtToVideo(H, seg.from),
      p2: courtToVideo(H, seg.to),
    }));

    const SW = COURT.SINGLES_HALF_WIDTH;
    const L = COURT.HALF_LENGTH;
    const activeHalfCorners: CourtPoint[] =
      puzzle.targetHalf === "far"
        ? [
            { x: -SW, y: 0 },
            { x: SW, y: 0 },
            { x: SW, y: L },
            { x: -SW, y: L },
          ]
        : [
            { x: -SW, y: -L },
            { x: SW, y: -L },
            { x: SW, y: 0 },
            { x: -SW, y: 0 },
          ];

    const activeHalfPoly = projectPolygon(H, activeHalfCorners);
    const optimalPoly = projectEllipse(
      H,
      puzzle.optimalZone.center,
      puzzle.optimalZone.radiusX,
      puzzle.optimalZone.radiusY,
      44,
      puzzle.optimalZone.rotationDeg ?? 0
    );
    const trapPoly = projectEllipse(
      H,
      puzzle.trapZone.center,
      puzzle.trapZone.radiusX,
      puzzle.trapZone.radiusY,
      44,
      puzzle.trapZone.rotationDeg ?? 0
    );

    const strikerUV = courtToVideo(H, puzzle.strikerPos);
    const opponentUV = courtToVideo(H, puzzle.opponentPos);
    const momEndUV = courtToVideo(H, puzzle.opponentMomentumTo);
    const optimalCenterUV = courtToVideo(H, puzzle.optimalZone.center);
    const trapCenterUV = courtToVideo(H, puzzle.trapZone.center);
    const actualLandingUV = courtToVideo(H, puzzle.actualLanding);

    const bisector = puzzle.bisectorGeometry
      ? {
          leftUV: courtToVideo(H, puzzle.bisectorGeometry.leftThreat),
          rightUV: courtToVideo(H, puzzle.bisectorGeometry.rightThreat),
          midUV: courtToVideo(H, puzzle.bisectorGeometry.bisectorPoint),
        }
      : null;

    return {
      H,
      Hinv,
      lines,
      activeHalfPoly,
      optimalPoly,
      trapPoly,
      strikerUV,
      opponentUV,
      momEndUV,
      optimalCenterUV,
      trapCenterUV,
      actualLandingUV,
      bisector,
    };
  }, [puzzle]);

  // Measure container for exact object-contain video rectangle
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const videoRect = useMemo(
    () =>
      getContainedVideoRect(
        containerSize.width,
        containerSize.height,
        puzzle.videoAspectRatio
      ),
    [containerSize.width, containerSize.height, puzzle.videoAspectRatio]
  );

  // Sync mute state
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const startPlaybackFrom = useCallback(
    (timeSec: number, rate: number, nextPhase: StagePhase) => {
      const v = videoRef.current;
      if (!v) return;
      setAutoplayBlocked(false);
      setVideoError(false);
      try {
        v.currentTime = timeSec;
        v.playbackRate = rate;
      } catch {
        // Ignore if metadata not yet loaded; onLoadedMetadata handles it
      }
      setPlaybackSpeed(rate);
      onPhaseChange(nextPhase);
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          setAutoplayBlocked(true);
        });
      }
    },
    [onPhaseChange]
  );

  // Start / reset clip when puzzle changes or replay is triggered
  useEffect(() => {
    setShowHud(true);
    setWrongHalfHint(false);
    setIsSlowMoReplay(false);
    const v = videoRef.current;
    if (!v) return;

    if (startInReveal) {
      v.pause();
      const applyFreeze = () => {
        try {
          v.currentTime = puzzle.freezeTimeSec;
        } catch {
          // ignore
        }
        setPlaybackSpeed(0);
      };
      if (v.readyState >= 1) {
        applyFreeze();
      } else {
        v.addEventListener("loadedmetadata", applyFreeze, { once: true });
      }
      onPhaseChange("reveal_done");
      return;
    }

    const begin = () => {
      startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
    };

    if (v.readyState >= 2) {
      begin();
    } else {
      const onReady = () => begin();
      v.addEventListener("canplay", onReady, { once: true });
      v.load();
      return () => v.removeEventListener("canplay", onReady);
    }
  }, [puzzle.id, puzzle.clipStartSec, puzzle.freezeTimeSec, replayTrigger, startInReveal, startPlaybackFrom, onPhaseChange]);

  // Smooth requestAnimationFrame playback rate ramp & exact contact freeze
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const v = videoRef.current;
      const curPhase = phaseRef.current;

      if (v && !v.paused && !v.ended) {
        const t = v.currentTime;

        if (curPhase === "playing_fast" || curPhase === "slow_mo") {
          if (t >= puzzle.freezeTimeSec - 0.015) {
            v.pause();
            v.currentTime = puzzle.freezeTimeSec;
            v.playbackRate = 1.0;
            setPlaybackSpeed(0);
            onPhaseChange("frozen");
            return;
          }

          if (t >= puzzle.slowMoStartSec) {
            if (curPhase !== "slow_mo") {
              onPhaseChange("slow_mo");
            }
            const span = Math.max(0.25, puzzle.freezeTimeSec - puzzle.slowMoStartSec);
            const progress = Math.max(0, Math.min(1, (t - puzzle.slowMoStartSec) / span));
            // Smooth cubic ease-out from 1.0x down to 0.24x
            const eased = 1 - Math.pow(1 - progress, 2.2);
            const rate = Number((1.0 - eased * 0.76).toFixed(2));
            if (Math.abs(v.playbackRate - rate) > 0.015) {
              v.playbackRate = rate;
              setPlaybackSpeed(rate);
            }
          } else {
            if (Math.abs(v.playbackRate - 1.0) > 0.02) {
              v.playbackRate = 1.0;
              setPlaybackSpeed(1.0);
            }
          }
        } else if (curPhase === "reveal_playing") {
          if (t >= puzzle.clipEndSec - 0.04) {
            v.pause();
            // Return cleanly to the calibrated contact frame so the Hawk-Eye HUD locks with zero camera-pan drift
            try {
              v.currentTime = puzzle.freezeTimeSec;
            } catch {
              // ignore
            }
            v.playbackRate = 1.0;
            setPlaybackSpeed(0);
            onPhaseChange("reveal_done");
            return;
          }
          if (!isSlowMoReplay) {
            // Ramp smoothly from 0.65x back to 1.0x right after contact
            const after = Math.max(0, t - puzzle.freezeTimeSec);
            const rate = Math.min(1.0, Number((0.65 + after * 0.35).toFixed(2)));
            if (Math.abs(v.playbackRate - rate) > 0.02) {
              v.playbackRate = rate;
              setPlaybackSpeed(rate);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    if (
      phase === "playing_fast" ||
      phase === "slow_mo" ||
      phase === "reveal_playing"
    ) {
      rafId = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(rafId);
  }, [phase, puzzle, isSlowMoReplay, onPhaseChange]);

  // Automatic 1.45s beat on reveal_frozen before unfreezing the real shot!
  useEffect(() => {
    if (phase !== "reveal_frozen") return;
    const v = videoRef.current;
    if (v) {
      v.pause();
      try {
        v.currentTime = puzzle.freezeTimeSec;
      } catch {
        // ignore
      }
      setPlaybackSpeed(0);
    }

    const timer = window.setTimeout(() => {
      setIsSlowMoReplay(false);
      startPlaybackFrom(puzzle.freezeTimeSec, 0.65, "reveal_playing");
    }, 1450);

    return () => window.clearTimeout(timer);
  }, [phase, puzzle.freezeTimeSec, startPlaybackFrom]);

  const handleSkipToFreeze = () => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    v.currentTime = puzzle.freezeTimeSec;
    v.playbackRate = 1.0;
    setPlaybackSpeed(0);
    setAutoplayBlocked(false);
    onPhaseChange("frozen");
  };

  const handleReplayBuildUp = () => {
    setIsSlowMoReplay(false);
    onResetReadTimer();
    startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
  };

  const handleReplaySlowMoShot = () => {
    setIsSlowMoReplay(true);
    const startSec = Math.max(puzzle.clipStartSec, puzzle.freezeTimeSec - 0.55);
    startPlaybackFrom(startSec, 0.42, "reveal_playing");
  };

  const handleReplayFullReveal = () => {
    setIsSlowMoReplay(false);
    startPlaybackFrom(puzzle.clipStartSec, 1.0, "reveal_playing");
  };

  // Pointer-to-court projection
  const getCourtFromPointer = (
    e: React.MouseEvent<HTMLDivElement>
  ): { raw: CourtPoint; clamped: CourtPoint; valid: boolean } | null => {
    const el = containerRef.current;
    if (!el) return null;
    const bounds = el.getBoundingClientRect();
    const uv = containerPxToVideoUV(
      e.clientX - bounds.left,
      e.clientY - bounds.top,
      videoRect
    );
    if (!uv) return null;
    const raw = videoToCourt(geometry.Hinv, uv);
    const valid = isInsideTargetHalf(raw, puzzle.targetHalf, 1.4);
    const clamped = clampToTargetHalf(raw, puzzle.targetHalf);
    return { raw, clamped, valid };
  };

  const isFrozenPickable = phase === "frozen";
  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";
  // Only render the static contact-calibrated HUD when paused at the exact calibrated freeze frame
  // so post-contact broadcast camera pans never cause wireframe drift during live shot playback.
  const isHudVisible =
    isFrozenPickable ||
    ((phase === "reveal_frozen" || phase === "reveal_done") && showHud);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFrozenPickable) return;
    const hit = getCourtFromPointer(e);
    if (!hit || !hit.valid) {
      onHoverCourtChange(null);
      return;
    }
    onHoverCourtChange(hit.clamped);
  };

  const handlePointerLeave = () => {
    if (isFrozenPickable) {
      onHoverCourtChange(null);
    }
  };

  const handleCourtClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFrozenPickable) return;
    const hit = getCourtFromPointer(e);
    if (!hit) return;
    if (!hit.valid) {
      setWrongHalfHint(true);
      window.setTimeout(() => setWrongHalfHint(false), 1800);
      return;
    }
    setWrongHalfHint(false);
    onPickCourt(hit.clamped);
  };

  // Dynamic projected hover & pick polygons
  const hoverEllipse = useMemo(() => {
    if (!hoverCourt || !isFrozenPickable) return null;
    return {
      poly: projectEllipse(geometry.H, hoverCourt, 0.85, 0.85, 28),
      center: courtToVideo(geometry.H, hoverCourt),
    };
  }, [geometry.H, hoverCourt, isFrozenPickable]);

  const pickedProjection = useMemo(() => {
    if (!pickedCourt) return null;
    return {
      poly: projectEllipse(geometry.H, pickedCourt, 0.72, 0.72, 28),
      center: courtToVideo(geometry.H, pickedCourt),
    };
  }, [geometry.H, pickedCourt]);

  const remainingSec = Math.max(0, DECISION_WINDOW_SEC - readElapsedSec);
  const timerPct = Math.max(0, Math.min(100, (remainingSec / DECISION_WINDOW_SEC) * 100));
  const isOvertime = remainingSec <= 0;

  const speedBadge =
    phase === "playing_fast"
      ? { text: "1.00× LIVE", cls: "border-slate-700 bg-[#070B10]/85 text-slate-200" }
      : phase === "slow_mo"
        ? {
            text: `${playbackSpeed.toFixed(2)}× SLOW-MO`,
            cls: "border-[#38BDF8]/50 bg-[#070B10]/90 text-[#38BDF8]",
          }
        : phase === "frozen"
          ? {
              text: "FREEZE · CONTACT",
              cls: "border-[#D4FF2A]/60 bg-[#D4FF2A]/15 text-[#D4FF2A]",
            }
          : phase === "reveal_frozen"
            ? {
                text: "HAWK-EYE REVEAL",
                cls: "border-[#D4FF2A]/60 bg-[#070B10]/90 text-[#D4FF2A]",
              }
            : phase === "reveal_playing"
              ? {
                  text: isSlowMoReplay
                    ? "0.42× SLOW-MO REPLAY"
                    : `${playbackSpeed.toFixed(2)}× UNFREEZE`,
                  cls: "border-[#22C55E]/50 bg-[#070B10]/90 text-[#22C55E]",
                }
              : {
                  text: "POINT COMPLETE",
                  cls: "border-slate-700 bg-[#070B10]/85 text-slate-300",
                };

  const activeTelemetryPt = hoverCourt ?? pickedCourt;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Main Broadcast 16:9 Stage */}
      <div
        ref={containerRef}
        onMouseMove={handlePointerMove}
        onMouseLeave={handlePointerLeave}
        onClick={handleCourtClick}
        className={`relative w-full aspect-video overflow-hidden rounded-xl border border-slate-800/90 bg-black shadow-[0_18px_60px_rgba(0,0,0,0.6)] select-none ${
          isFrozenPickable ? "cursor-crosshair" : "cursor-default"
        }`}
      >
        {/* Real Pro Broadcast Video */}
        <video
          ref={videoRef}
          src={puzzle.videoSrc}
          poster={puzzle.posterSrc}
          muted={isMuted}
          playsInline
          preload="auto"
          onError={() => setVideoError(true)}
          onEnded={() => {
            if (phaseRef.current === "reveal_playing") {
              const v = videoRef.current;
              if (v) {
                v.pause();
                try {
                  v.currentTime = puzzle.freezeTimeSec;
                } catch {
                  // ignore
                }
                v.playbackRate = 1.0;
              }
              setPlaybackSpeed(0);
              onPhaseChange("reveal_done");
            }
          }}
          className="h-full w-full object-contain bg-black"
        />

        {/* Video Error Fallback */}
        {videoError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070B10]/90 p-6 text-center">
            <p className="font-mono text-sm text-[#FF4D5A]">
              Unable to load broadcast clip ({puzzle.videoSrc}).
            </p>
            <button
              type="button"
              onClick={handleReplayBuildUp}
              className="mt-3 rounded-lg bg-[#D4FF2A] px-4 py-2 font-mono text-xs font-bold text-[#070B10] cursor-pointer"
            >
              Retry Clip
            </button>
          </div>
        )}

        {/* Autoplay-blocked tap prompt */}
        {autoplayBlocked && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
              }}
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#D4FF2A] px-5 py-3 font-display text-sm font-bold text-[#070B10] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Play Rally Clip
            </button>
          </div>
        )}

        {/* Perspective-Locked 2D Homography SVG HUD Layer */}
        {isHudVisible && (
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            style={{
              left: `${videoRect.left}px`,
              top: `${videoRect.top}px`,
              width: `${videoRect.width}px`,
              height: `${videoRect.height}px`,
            }}
            className="pointer-events-none absolute z-10"
            aria-hidden="true"
          >
            <defs>
              <marker
                id={`mom-arrow-${puzzle.id}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF6B4A" />
              </marker>
            </defs>

            {/* Target-half highlight during freeze (vivid contrast across hard, clay, and grass) */}
            {isFrozenPickable && (
              <polygon
                points={uvToSvgPoints(geometry.activeHalfPoly)}
                fill="rgba(56, 189, 248, 0.22)"
                stroke="#38BDF8"
                strokeOpacity={0.92}
                strokeWidth="2.6"
              />
            )}

            {/* Perspective ITF Court Wireframe (dark contrast backing + crisp cyan/optic-yellow lines) */}
            {geometry.lines.map((l) => (
              <g key={l.id}>
                <line
                  x1={l.p1.u * SVG_W}
                  y1={l.p1.v * SVG_H}
                  x2={l.p2.u * SVG_W}
                  y2={l.p2.v * SVG_H}
                  stroke="#070B10"
                  strokeOpacity={isReveal ? 0.58 : 0.72}
                  strokeWidth={l.kind === "net" ? 4.4 : 3.8}
                />
                <line
                  x1={l.p1.u * SVG_W}
                  y1={l.p1.v * SVG_H}
                  x2={l.p2.u * SVG_W}
                  y2={l.p2.v * SVG_H}
                  stroke={l.kind === "net" ? "#D4FF2A" : "#38BDF8"}
                  strokeOpacity={
                    isReveal
                      ? l.kind === "net"
                        ? 0.8
                        : 0.72
                      : l.kind === "net"
                        ? 0.94
                        : 0.9
                  }
                  strokeWidth={l.kind === "net" ? 2.5 : 2.1}
                  strokeDasharray={l.kind === "net" ? "7 4" : undefined}
                />
              </g>
            ))}

            {/* Striker ring */}
            <circle
              cx={geometry.strikerUV.u * SVG_W}
              cy={geometry.strikerUV.v * SVG_H}
              r="11"
              fill="rgba(212, 255, 42, 0.18)"
              stroke="#D4FF2A"
              strokeWidth="2.4"
            />

            {/* REVEAL OVERLAYS */}
            {isReveal && (
              <g>
                {/* Angle Bisector / Open-Court Cone */}
                {geometry.bisector && (
                  <g>
                    <polygon
                      points={`${geometry.strikerUV.u * SVG_W},${geometry.strikerUV.v * SVG_H} ${geometry.bisector.leftUV.u * SVG_W},${geometry.bisector.leftUV.v * SVG_H} ${geometry.bisector.rightUV.u * SVG_W},${geometry.bisector.rightUV.v * SVG_H}`}
                      fill="rgba(56, 189, 248, 0.14)"
                      stroke="rgba(56, 189, 248, 0.55)"
                      strokeWidth="1.4"
                    />
                    <line
                      x1={geometry.strikerUV.u * SVG_W}
                      y1={geometry.strikerUV.v * SVG_H}
                      x2={geometry.bisector.midUV.u * SVG_W}
                      y2={geometry.bisector.midUV.v * SVG_H}
                      stroke="#38BDF8"
                      strokeWidth="1.6"
                      strokeDasharray="5 4"
                    />
                  </g>
                )}

                {/* Trap Zone (Crimson perspective ellipse) */}
                <polygon
                  points={uvToSvgPoints(geometry.trapPoly)}
                  fill="rgba(255, 77, 90, 0.28)"
                  stroke="#FF4D5A"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />

                {/* Optimal Pro Zone (Optic Yellow perspective ellipse) */}
                <polygon
                  points={uvToSvgPoints(geometry.optimalPoly)}
                  fill="rgba(212, 255, 42, 0.30)"
                  stroke="#D4FF2A"
                  strokeWidth="2.8"
                />

                {/* Shot Trajectory from Striker to Actual Landing */}
                <line
                  x1={geometry.strikerUV.u * SVG_W}
                  y1={geometry.strikerUV.v * SVG_H}
                  x2={geometry.actualLandingUV.u * SVG_W}
                  y2={geometry.actualLandingUV.v * SVG_H}
                  stroke="#D4FF2A"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  strokeOpacity="0.88"
                />

                {/* Actual ball landing pin */}
                <circle
                  cx={geometry.actualLandingUV.u * SVG_W}
                  cy={geometry.actualLandingUV.v * SVG_H}
                  r="6"
                  fill="#22C55E"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                {/* Opponent position + Momentum Vector */}
                <circle
                  cx={geometry.opponentUV.u * SVG_W}
                  cy={geometry.opponentUV.v * SVG_H}
                  r="8.5"
                  fill="rgba(255, 107, 74, 0.24)"
                  stroke="#FF6B4A"
                  strokeWidth="2.2"
                />
                <line
                  x1={geometry.opponentUV.u * SVG_W}
                  y1={geometry.opponentUV.v * SVG_H}
                  x2={geometry.momEndUV.u * SVG_W}
                  y2={geometry.momEndUV.v * SVG_H}
                  stroke="#FF6B4A"
                  strokeWidth="3.4"
                  markerEnd={`url(#mom-arrow-${puzzle.id})`}
                />

                {/* Error distance connector between user pick and optimal center */}
                {pickedProjection && (
                  <line
                    x1={pickedProjection.center.u * SVG_W}
                    y1={pickedProjection.center.v * SVG_H}
                    x2={geometry.optimalCenterUV.u * SVG_W}
                    y2={geometry.optimalCenterUV.v * SVG_H}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                    strokeOpacity="0.9"
                  />
                )}
              </g>
            )}

            {/* Live Perspective Hover Reticle */}
            {hoverEllipse && isFrozenPickable && (
              <g>
                <polygon
                  points={uvToSvgPoints(hoverEllipse.poly)}
                  fill="rgba(212, 255, 42, 0.2)"
                  stroke="#D4FF2A"
                  strokeWidth="2"
                />
                <line
                  x1={hoverEllipse.center.u * SVG_W - 11}
                  y1={hoverEllipse.center.v * SVG_H}
                  x2={hoverEllipse.center.u * SVG_W + 11}
                  y2={hoverEllipse.center.v * SVG_H}
                  stroke="#D4FF2A"
                  strokeWidth="1.6"
                />
                <line
                  x1={hoverEllipse.center.u * SVG_W}
                  y1={hoverEllipse.center.v * SVG_H - 11}
                  x2={hoverEllipse.center.u * SVG_W}
                  y2={hoverEllipse.center.v * SVG_H + 11}
                  stroke="#D4FF2A"
                  strokeWidth="1.6"
                />
              </g>
            )}

            {/* User's Dropped Pin */}
            {pickedProjection && (
              <g>
                <polygon
                  points={uvToSvgPoints(pickedProjection.poly)}
                  fill={
                    isReveal && result?.tookBait
                      ? "rgba(255, 77, 90, 0.25)"
                      : "rgba(56, 189, 248, 0.28)"
                  }
                  stroke={isReveal && result?.tookBait ? "#FF4D5A" : "#38BDF8"}
                  strokeWidth="2.4"
                />
                <circle
                  cx={pickedProjection.center.u * SVG_W}
                  cy={pickedProjection.center.v * SVG_H}
                  r="6"
                  fill={isReveal && result?.tookBait ? "#FF4D5A" : "#38BDF8"}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
        )}

        {/* Crisp HTML Callout Labels (fixed legible CSS px on both desktop and mobile!) */}
        {isHudVisible && (
          <div
            style={{
              left: `${videoRect.left}px`,
              top: `${videoRect.top}px`,
              width: `${videoRect.width}px`,
              height: `${videoRect.height}px`,
            }}
            className="pointer-events-none absolute z-15 overflow-hidden"
            aria-hidden="true"
          >
            {/* Striker Name Tag */}
            <span
              style={{
                left: `${Math.max(12, Math.min(88, geometry.strikerUV.u * 100))}%`,
                top: `${Math.max(10, Math.min(90, geometry.strikerUV.v * 100))}%`,
                transform:
                  puzzle.targetHalf === "far"
                    ? "translate(-50%, 8px)"
                    : "translate(-50%, calc(-100% - 8px))",
              }}
              className="absolute whitespace-nowrap rounded border border-[#D4FF2A]/55 bg-[#070B10]/90 px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-bold leading-none tracking-wider text-[#D4FF2A] shadow-md"
            >
              {puzzle.strikerName.toUpperCase()}
            </span>

            {/* Reveal Zone Labels */}
            {isReveal && (
              <>
                <span
                  style={{
                    left: `${Math.max(14, Math.min(86, geometry.trapCenterUV.u * 100))}%`,
                    top: `${Math.max(12, Math.min(88, geometry.trapCenterUV.v * 100))}%`,
                    transform: "translate(-50%, calc(-100% - 8px))",
                  }}
                  className="absolute whitespace-nowrap rounded bg-[#FF4D5A] px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-extrabold leading-none tracking-wider text-[#070B10] shadow-md"
                >
                  {result?.tookBait ? "TOOK THE BAIT" : "TRAP ZONE"}
                </span>

                <span
                  style={{
                    left: `${Math.max(14, Math.min(86, geometry.optimalCenterUV.u * 100))}%`,
                    top: `${Math.max(12, Math.min(88, geometry.optimalCenterUV.v * 100))}%`,
                    transform: "translate(-50%, calc(-100% - 8px))",
                  }}
                  className="absolute whitespace-nowrap rounded bg-[#D4FF2A] px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-extrabold leading-none tracking-wider text-[#070B10] shadow-md"
                >
                  PRO TARGET
                </span>
              </>
            )}

            {/* User Pick Label */}
            {pickedProjection && (
              <span
                style={{
                  left: `${Math.max(14, Math.min(86, pickedProjection.center.u * 100))}%`,
                  top: `${Math.max(12, Math.min(88, pickedProjection.center.v * 100))}%`,
                  transform: "translate(-50%, 8px)",
                }}
                className={`absolute whitespace-nowrap rounded border px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-bold leading-none tracking-wider text-white bg-[#070B10]/92 shadow-md ${
                  isReveal && result?.tookBait
                    ? "border-[#FF4D5A]"
                    : "border-[#38BDF8]"
                }`}
              >
                YOUR PICK
              </span>
            )}
          </div>
        )}

        {/* Top-Left Broadcast Speed & Phase Telemetry Pill */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] backdrop-blur-md tabular-nums ${speedBadge.cls}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                phase === "frozen" || phase === "reveal_frozen"
                  ? "bg-[#D4FF2A]"
                  : "bg-current animate-pulse"
              }`}
            />
            {speedBadge.text}
          </span>

          {isFrozenPickable && activeTelemetryPt && (
            <span className="hidden sm:inline-flex items-center rounded-md border border-slate-700/80 bg-[#070B10]/85 px-2.5 py-1 font-mono text-[10px] tracking-wider text-slate-200 backdrop-blur-md tabular-nums">
              {formatCourtTelemetry(activeTelemetryPt, puzzle.targetHalf)}
            </span>
          )}
        </div>

        {/* Top-Right Quick Controls (Audio + Skip/Replay) */}
        <div
          className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {(phase === "playing_fast" || phase === "slow_mo") && (
            <button
              type="button"
              onClick={handleSkipToFreeze}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700/90 bg-[#070B10]/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] backdrop-blur-md transition cursor-pointer"
            >
              <FastForward className="h-3 w-3" />
              Skip to Freeze
            </button>
          )}

          {isFrozenPickable && (
            <button
              type="button"
              onClick={handleReplayBuildUp}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700/90 bg-[#070B10]/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-200 hover:border-[#38BDF8]/60 hover:text-[#38BDF8] backdrop-blur-md transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Replay Build-Up
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Unmute broadcast audio" : "Mute broadcast audio"}
            className="inline-flex items-center justify-center rounded-md border border-slate-700/90 bg-[#070B10]/85 p-1.5 text-slate-200 hover:border-slate-500 hover:text-white backdrop-blur-md transition cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#D4FF2A]" />
            )}
          </button>
        </div>

        {/* Wrong-half gentle click hint */}
        {wrongHalfHint && (
          <div className="pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center">
            <span className="rounded-lg border border-[#38BDF8]/60 bg-[#070B10]/92 px-3 py-1.5 font-mono text-xs text-[#38BDF8] shadow-lg">
              Click inside the highlighted{" "}
              {puzzle.targetHalf === "far" ? "far" : "near"} half of the court
            </span>
          </div>
        )}

        {/* Bottom-Center Subtle Freeze Callout */}
        {isFrozenPickable && !pickedCourt && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
            <span className="rounded-full border border-[#D4FF2A]/45 bg-[#070B10]/88 px-3.5 py-1 font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#D4FF2A] backdrop-blur-md shadow-lg">
              Click directly on the{" "}
              {puzzle.targetHalf === "far" ? "far" : "near"} court to target your shot
            </span>
          </div>
        )}
      </div>

      {/* Tension Timer Strip (Freeze Phase) OR Reveal Playback Controls */}
      {isFrozenPickable && (
        <div className="rounded-lg border border-slate-800/90 bg-[#0D141E] px-3 py-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
            <span className="text-slate-400">
              PRO WINDOW:{" "}
              <strong className="text-slate-200">
                {puzzle.proWindowSec.toFixed(2)}s
              </strong>
            </span>
            <span
              className={
                isOvertime
                  ? "text-[#F59E0B] font-semibold"
                  : remainingSec <= 3.5
                    ? "text-[#FF4D5A] font-semibold"
                    : "text-[#D4FF2A] font-semibold"
              }
            >
              {isOvertime
                ? "OVERTIME — LOCK YOUR CALL"
                : `TIME LEFT: ${remainingSec.toFixed(1)}s`}
            </span>
          </div>
          {activeTelemetryPt && (
            <div className="sm:hidden font-mono text-[11px] text-[#38BDF8] tabular-nums">
              PIN: {formatCourtTelemetry(activeTelemetryPt, puzzle.targetHalf)}
            </div>
          )}
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                isOvertime
                  ? "bg-[#F59E0B]"
                  : remainingSec <= 3.5
                    ? "bg-[#FF4D5A]"
                    : "bg-[#D4FF2A]"
              }`}
              style={{ width: `${isOvertime ? 100 : timerPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Reveal Playback Toolbar */}
      {isReveal && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#0D141E] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReplaySlowMoShot}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-200 hover:border-[#D4FF2A]/60 hover:text-[#D4FF2A] transition cursor-pointer"
            >
              <Rewind className="h-3.5 w-3.5" />
              Replay Shot (Slow-Mo)
            </button>
            <button
              type="button"
              onClick={handleReplayFullReveal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Full Rally
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (phase === "reveal_playing") {
                const v = videoRef.current;
                if (v) {
                  v.pause();
                  try {
                    v.currentTime = puzzle.freezeTimeSec;
                  } catch {
                    // ignore
                  }
                  v.playbackRate = 1.0;
                }
                setPlaybackSpeed(0);
                setShowHud(true);
                onPhaseChange("reveal_done");
              } else {
                setShowHud((s) => !s);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-200 hover:border-[#38BDF8]/60 hover:text-[#38BDF8] transition cursor-pointer"
          >
            {phase === "reveal_playing" ? (
              <>
                <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
                Freeze &amp; Show HUD
              </>
            ) : showHud ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Hide HUD Overlay
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Show HUD Overlay
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
