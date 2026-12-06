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
      ? { text: "1.0×", cls: "border-[#FCFBF8]/20 bg-[#14221B]/80 text-[#F5F2EB]" }
      : phase === "slow_mo"
        ? {
            text: `${playbackSpeed.toFixed(2)}×`,
            cls: "border-[#E2E852]/50 bg-[#14221B]/85 text-[#E2E852]",
          }
        : phase === "frozen"
          ? {
              text: "FREEZE",
              cls: "border-[#FCFBF8]/35 bg-[#163D2B]/90 text-[#F7F5EF]",
            }
          : phase === "reveal_playing"
            ? {
                text: isSlowMoReplay ? "0.42×" : `${playbackSpeed.toFixed(2)}×`,
                cls: "border-[#FCFBF8]/25 bg-[#14221B]/85 text-[#F5F2EB]",
              }
            : null;

  const activeTelemetryPt = hoverCourt ?? pickedCourt;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Main Broadcast 16:9 Film Plate */}
      <div className="rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-1.5 shadow-[0_10px_30px_rgba(20,34,27,0.07)]">
        <div
          ref={containerRef}
          onMouseMove={handlePointerMove}
          onMouseLeave={handlePointerLeave}
          onClick={handleCourtClick}
          className={`relative w-full aspect-video overflow-hidden rounded-[3px] bg-[#111714] select-none ${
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
            className="h-full w-full object-contain bg-[#111714]"
          />

          {/* Video Error Fallback */}
          {videoError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#14221B]/92 p-6 text-center">
              <p className="font-mono text-sm text-[#F27A66]">
                Unable to load clip ({puzzle.videoSrc}).
              </p>
              <button
                type="button"
                onClick={handleReplayBuildUp}
                className="mt-3 rounded-md bg-[#F5F2EB] px-4 py-2 font-mono text-xs font-semibold text-[#14221B] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Autoplay-blocked tap prompt */}
          {autoplayBlocked && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#14221B]/55 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
                }}
                className="inline-flex items-center gap-2 rounded-md bg-[#F5F2EB] px-5 py-2.5 text-sm font-semibold text-[#14221B] shadow-md cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Play Clip
              </button>
            </div>
          )}

          {/* Perspective-Locked 2D Homography Chalk SVG HUD Layer */}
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
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#E05A47" />
                </marker>
              </defs>

              {/* Target-half subtle chalk highlight during freeze */}
              {isFrozenPickable && (
                <polygon
                  points={uvToSvgPoints(geometry.activeHalfPoly)}
                  fill="rgba(250, 248, 242, 0.16)"
                  stroke="#FAF8F2"
                  strokeOpacity={0.9}
                  strokeWidth="2.4"
                />
              )}

              {/* Perspective ITF Court Wireframe (chalk-white over dark shadow backing) */}
              {geometry.lines.map((l) => (
                <g key={l.id}>
                  <line
                    x1={l.p1.u * SVG_W}
                    y1={l.p1.v * SVG_H}
                    x2={l.p2.u * SVG_W}
                    y2={l.p2.v * SVG_H}
                    stroke="#101814"
                    strokeOpacity={isReveal ? 0.5 : 0.62}
                    strokeWidth={l.kind === "net" ? 3.8 : 3.2}
                  />
                  <line
                    x1={l.p1.u * SVG_W}
                    y1={l.p1.v * SVG_H}
                    x2={l.p2.u * SVG_W}
                    y2={l.p2.v * SVG_H}
                    stroke={l.kind === "net" ? "#E8E4C9" : "#FAF8F2"}
                    strokeOpacity={
                      isReveal
                        ? l.kind === "net"
                          ? 0.8
                          : 0.7
                        : l.kind === "net"
                          ? 0.94
                          : 0.88
                    }
                    strokeWidth={l.kind === "net" ? 2.2 : 1.75}
                    strokeDasharray={l.kind === "net" ? "6 4" : undefined}
                  />
                </g>
              ))}

              {/* Striker ring */}
              <circle
                cx={geometry.strikerUV.u * SVG_W}
                cy={geometry.strikerUV.v * SVG_H}
                r="10.5"
                fill="rgba(226, 232, 82, 0.16)"
                stroke="#E2E852"
                strokeWidth="2.2"
              />

              {/* REVEAL OVERLAYS */}
              {isReveal && (
                <g>
                  {/* Angle Bisector / Open-Court Cone */}
                  {geometry.bisector && (
                    <g>
                      <polygon
                        points={`${geometry.strikerUV.u * SVG_W},${geometry.strikerUV.v * SVG_H} ${geometry.bisector.leftUV.u * SVG_W},${geometry.bisector.leftUV.v * SVG_H} ${geometry.bisector.rightUV.u * SVG_W},${geometry.bisector.rightUV.v * SVG_H}`}
                        fill="rgba(250, 248, 242, 0.13)"
                        stroke="rgba(250, 248, 242, 0.48)"
                        strokeWidth="1.2"
                      />
                      <line
                        x1={geometry.strikerUV.u * SVG_W}
                        y1={geometry.strikerUV.v * SVG_H}
                        x2={geometry.bisector.midUV.u * SVG_W}
                        y2={geometry.bisector.midUV.v * SVG_H}
                        stroke="#FAF8F2"
                        strokeOpacity={0.75}
                        strokeWidth="1.4"
                        strokeDasharray="5 4"
                      />
                    </g>
                  )}

                  {/* Trap Zone (Terracotta perspective ellipse) */}
                  <polygon
                    points={uvToSvgPoints(geometry.trapPoly)}
                    fill="rgba(224, 90, 71, 0.28)"
                    stroke="#E05A47"
                    strokeWidth="2.3"
                    strokeDasharray="6 4"
                  />

                  {/* Optimal Pro Zone (Tennis-ball felt perspective ellipse) */}
                  <polygon
                    points={uvToSvgPoints(geometry.optimalPoly)}
                    fill="rgba(226, 232, 82, 0.30)"
                    stroke="#E2E852"
                    strokeWidth="2.5"
                  />

                  {/* Shot Trajectory from Striker to Actual Landing */}
                  <line
                    x1={geometry.strikerUV.u * SVG_W}
                    y1={geometry.strikerUV.v * SVG_H}
                    x2={geometry.actualLandingUV.u * SVG_W}
                    y2={geometry.actualLandingUV.v * SVG_H}
                    stroke="#E2E852"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    strokeOpacity="0.9"
                  />

                  {/* Actual ball landing pin */}
                  <circle
                    cx={geometry.actualLandingUV.u * SVG_W}
                    cy={geometry.actualLandingUV.v * SVG_H}
                    r="5.5"
                    fill="#E2E852"
                    stroke="#14221B"
                    strokeWidth="1.8"
                  />

                  {/* Opponent position + Momentum Vector */}
                  <circle
                    cx={geometry.opponentUV.u * SVG_W}
                    cy={geometry.opponentUV.v * SVG_H}
                    r="8"
                    fill="rgba(224, 90, 71, 0.22)"
                    stroke="#E05A47"
                    strokeWidth="2"
                  />
                  <line
                    x1={geometry.opponentUV.u * SVG_W}
                    y1={geometry.opponentUV.v * SVG_H}
                    x2={geometry.momEndUV.u * SVG_W}
                    y2={geometry.momEndUV.v * SVG_H}
                    stroke="#E05A47"
                    strokeWidth="3.2"
                    markerEnd={`url(#mom-arrow-${puzzle.id})`}
                  />

                  {/* Error distance connector between user pick and optimal center */}
                  {pickedProjection && (
                    <line
                      x1={pickedProjection.center.u * SVG_W}
                      y1={pickedProjection.center.v * SVG_H}
                      x2={geometry.optimalCenterUV.u * SVG_W}
                      y2={geometry.optimalCenterUV.v * SVG_H}
                      stroke="#FCFBF8"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                      strokeOpacity="0.92"
                    />
                  )}
                </g>
              )}

              {/* Live Perspective Hover Reticle */}
              {hoverEllipse && isFrozenPickable && (
                <g>
                  <polygon
                    points={uvToSvgPoints(hoverEllipse.poly)}
                    fill="rgba(226, 232, 82, 0.22)"
                    stroke="#E2E852"
                    strokeWidth="1.9"
                  />
                  <line
                    x1={hoverEllipse.center.u * SVG_W - 10}
                    y1={hoverEllipse.center.v * SVG_H}
                    x2={hoverEllipse.center.u * SVG_W + 10}
                    y2={hoverEllipse.center.v * SVG_H}
                    stroke="#E2E852"
                    strokeWidth="1.5"
                  />
                  <line
                    x1={hoverEllipse.center.u * SVG_W}
                    y1={hoverEllipse.center.v * SVG_H - 10}
                    x2={hoverEllipse.center.u * SVG_W}
                    y2={hoverEllipse.center.v * SVG_H + 10}
                    stroke="#E2E852"
                    strokeWidth="1.5"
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
                        ? "rgba(224, 90, 71, 0.26)"
                        : "rgba(252, 251, 248, 0.24)"
                    }
                    stroke={isReveal && result?.tookBait ? "#E05A47" : "#FCFBF8"}
                    strokeWidth="2.2"
                  />
                  <circle
                    cx={pickedProjection.center.u * SVG_W}
                    cy={pickedProjection.center.v * SVG_H}
                    r="5.5"
                    fill={isReveal && result?.tookBait ? "#E05A47" : "#FCFBF8"}
                    stroke="#14221B"
                    strokeWidth="1.8"
                  />
                </g>
              )}
            </svg>
          )}

          {/* Crisp HTML Callout Labels (fixed legible CSS px on both desktop and mobile) */}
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
              {/* Striker Name Tag (only while frozen) */}
              {isFrozenPickable && (
                <span
                  style={{
                    left: `${Math.max(12, Math.min(88, geometry.strikerUV.u * 100))}%`,
                    top: `${Math.max(10, Math.min(90, geometry.strikerUV.v * 100))}%`,
                    transform:
                      puzzle.targetHalf === "far"
                        ? "translate(-50%, 8px)"
                        : "translate(-50%, calc(-100% - 8px))",
                  }}
                  className="absolute whitespace-nowrap rounded-[3px] border border-[#E2E852]/60 bg-[#14221B]/90 px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-semibold leading-none tracking-wider text-[#F5F2EB] shadow-sm"
                >
                  {puzzle.strikerName.toUpperCase()}
                </span>
              )}

              {/* Reveal Zone Labels */}
              {isReveal && (
                <>
                  <span
                    style={{
                      left: `${Math.max(14, Math.min(86, geometry.trapCenterUV.u * 100))}%`,
                      top: `${Math.max(12, Math.min(88, geometry.trapCenterUV.v * 100))}%`,
                      transform: "translate(-50%, calc(-100% - 12px))",
                    }}
                    className="absolute whitespace-nowrap rounded-[3px] bg-[#B8442F] px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-bold leading-none tracking-wider text-[#FCFBF8] shadow-sm"
                  >
                    {result?.tookBait ? "BAIT" : "TRAP"}
                  </span>

                  <span
                    style={{
                      left: `${Math.max(14, Math.min(86, geometry.optimalCenterUV.u * 100))}%`,
                      top: `${Math.max(12, Math.min(88, geometry.optimalCenterUV.v * 100))}%`,
                      transform: "translate(-50%, calc(-100% - 12px))",
                    }}
                    className="absolute whitespace-nowrap rounded-[3px] bg-[#E2E852] px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-bold leading-none tracking-wider text-[#14221B] shadow-sm"
                  >
                    PRO
                  </span>
                </>
              )}

              {/* User Pick Label */}
              {pickedProjection && (
                <span
                  style={{
                    left: `${Math.max(14, Math.min(86, pickedProjection.center.u * 100))}%`,
                    top: `${Math.max(12, Math.min(88, pickedProjection.center.v * 100))}%`,
                    transform: "translate(-50%, 12px)",
                  }}
                  className={`absolute whitespace-nowrap rounded-[3px] border px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-semibold leading-none tracking-wider shadow-sm ${
                    isReveal && result?.tookBait
                      ? "border-[#E05A47] bg-[#14221B]/92 text-[#FCFBF8]"
                      : "border-[#14221B]/25 bg-[#FCFBF8]/95 text-[#14221B]"
                  }`}
                >
                  YOU
                </span>
              )}
            </div>
          )}

          {/* Top-Left Speed Pill */}
          {(speedBadge || (isFrozenPickable && activeTelemetryPt)) && (
            <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex flex-wrap items-center gap-1.5">
              {speedBadge && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-1 font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] backdrop-blur-sm tabular-nums ${speedBadge.cls}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      phase === "frozen"
                        ? "bg-[#E2E852]"
                        : "bg-current animate-pulse"
                    }`}
                  />
                  {speedBadge.text}
                </span>
              )}

              {isFrozenPickable && activeTelemetryPt && (
                <span className="hidden sm:inline-flex items-center rounded-[4px] border border-[#FCFBF8]/20 bg-[#14221B]/82 px-2 py-1 font-mono text-[10px] tracking-wider text-[#F5F2EB] backdrop-blur-sm tabular-nums">
                  {formatCourtTelemetry(activeTelemetryPt, puzzle.targetHalf)}
                </span>
              )}
            </div>
          )}

          {/* Top-Right Quick Controls */}
          <div
            className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {(phase === "playing_fast" || phase === "slow_mo") && (
              <button
                type="button"
                onClick={handleSkipToFreeze}
                className="inline-flex items-center gap-1 rounded-[4px] border border-[#FCFBF8]/20 bg-[#14221B]/82 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F5F2EB] hover:bg-[#163D2B] backdrop-blur-sm transition cursor-pointer"
              >
                <FastForward className="h-3 w-3" />
                Skip
              </button>
            )}

            {isFrozenPickable && (
              <button
                type="button"
                onClick={handleReplayBuildUp}
                className="inline-flex items-center gap-1 rounded-[4px] border border-[#FCFBF8]/20 bg-[#14221B]/82 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F5F2EB] hover:bg-[#163D2B] backdrop-blur-sm transition cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Replay
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute broadcast audio" : "Mute broadcast audio"}
              className="inline-flex items-center justify-center rounded-[4px] border border-[#FCFBF8]/20 bg-[#14221B]/82 p-1.5 text-[#F5F2EB] hover:bg-[#163D2B] backdrop-blur-sm transition cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5 opacity-70" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E2E852]" />
              )}
            </button>
          </div>

          {/* Wrong-half click hint */}
          {wrongHalfHint && (
            <div className="pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center">
              <span className="rounded-[4px] border border-[#FCFBF8]/25 bg-[#14221B]/92 px-3 py-1.5 font-mono text-xs text-[#F5F2EB] shadow-md">
                Click the highlighted {puzzle.targetHalf} court
              </span>
            </div>
          )}

          {/* Freeze prompt (disappears once user places a pin) */}
          {isFrozenPickable && !pickedCourt && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
              <span className="rounded-[4px] border border-[#FCFBF8]/25 bg-[#14221B]/88 px-3 py-1 font-mono text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-[#F5F2EB] backdrop-blur-sm shadow-sm">
                Click the court to place your shot
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Slim Countdown Strip */}
      {isFrozenPickable && (
        <div className="flex flex-col gap-1 px-0.5">
          <div className="flex items-center gap-3">
            <div className="h-1 flex-1 overflow-hidden rounded-[1px] bg-[#DDD7C9]">
              <div
                className={`h-full transition-all duration-100 ${
                  isOvertime
                    ? "bg-[#A17924]"
                    : remainingSec <= 3.5
                      ? "bg-[#B8442F]"
                      : "bg-[#163D2B]"
                }`}
                style={{ width: `${isOvertime ? 100 : timerPct}%` }}
              />
            </div>
            <span
              className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                isOvertime
                  ? "text-[#8C661A]"
                  : remainingSec <= 3.5
                    ? "text-[#B8442F]"
                    : "text-[#163D2B]"
              }`}
            >
              {isOvertime ? "Overtime" : `${remainingSec.toFixed(1)}s`}
            </span>
          </div>
          {activeTelemetryPt && (
            <div className="sm:hidden font-mono text-[10px] text-[#265682] tabular-nums">
              {formatCourtTelemetry(activeTelemetryPt, puzzle.targetHalf)}
            </div>
          )}
        </div>
      )}

      {/* Reveal Playback Toolbar */}
      {isReveal && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReplaySlowMoShot}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-[#D8D2C3] bg-[#FCFBF8] px-3 py-2 sm:py-1.5 font-mono text-[11px] font-medium text-[#14221B] hover:border-[#163D2B] hover:text-[#163D2B] transition cursor-pointer"
            >
              <Rewind className="h-3.5 w-3.5" />
              Slow-Mo
            </button>
            <button
              type="button"
              onClick={handleReplayFullReveal}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-[#D8D2C3] bg-[#FCFBF8] px-3 py-2 sm:py-1.5 font-mono text-[11px] font-medium text-[#49554E] hover:border-[#14221B] hover:text-[#14221B] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Full Clip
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
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-[#D8D2C3] bg-[#FCFBF8] px-3 py-2 sm:py-1.5 font-mono text-[11px] font-medium text-[#14221B] hover:border-[#265682] hover:text-[#265682] transition cursor-pointer"
          >
            {phase === "reveal_playing" || !showHud ? (
              <>
                <Eye className="h-3.5 w-3.5 text-[#265682]" />
                Show HUD
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Hide HUD
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
