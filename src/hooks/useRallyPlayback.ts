import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getContainedVideoRect, type ContainedRect } from "@/lib/homography";
import type { TacticalPuzzle } from "@/types/puzzle";

export type StagePhase =
  | "playing_fast"
  | "slow_mo"
  | "frozen"
  | "reveal_frozen"
  | "reveal_playing"
  | "reveal_done";

interface UseRallyPlaybackArgs {
  puzzle: TacticalPuzzle;
  phase: StagePhase;
  onPhaseChange: (phase: StagePhase) => void;
  isMuted: boolean;
  onResetReadTimer: () => void;
  replayTrigger: number;
  startInReveal: boolean;
}

interface UseRallyPlaybackReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoRect: ContainedRect;
  autoplayBlocked: boolean;
  videoError: boolean;
  setVideoError: (err: boolean) => void;
  startBuildUp: () => void;
  skipToFreeze: () => void;
  replayBuildUp: () => void;
  replaySlowMoShot: () => void;
  replayFullClip: () => void;
  snapToFreezeFrame: () => void;
  handleVideoEnded: () => void;
}

const REVEAL_PAUSE_MS = 1450;
const SLOW_MO_REPLAY_RATE = 0.42;

/**
 * Manages the broadcast clip lifecycle:
 *   playing_fast (1.0x) → slow_mo (1.0x → 0.24x) → frozen (exact contact frame)
 *   → reveal_frozen (1.45s pause) → reveal_playing (0.65x → 1.0x) → reveal_done (snapped back to freeze frame)
 *
 * Also tracks the rendered `object-contain` video box via ResizeObserver so
 * perspective SVG overlays stay pixel-locked across window resizes.
 */
export function useRallyPlayback({
  puzzle,
  phase,
  onPhaseChange,
  isMuted,
  onResetReadTimer,
  replayTrigger,
  startInReveal,
}: UseRallyPlaybackArgs): UseRallyPlaybackReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const phaseRef = useRef<StagePhase>(phase);
  phaseRef.current = phase;

  const [containerSize, setContainerSize] = useState({ width: 960, height: 540 });
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [isSlowMoReplay, setIsSlowMoReplay] = useState(false);

  // Track exact rendered video rectangle inside the 16:9 container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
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

  // Keep muted property synchronized with the DOM video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const seekSafely = useCallback((timeSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.currentTime = timeSec;
    } catch {
      // Metadata not yet loaded; handled by canplay/loadedmetadata listeners
    }
  }, []);

  const startPlaybackFrom = useCallback(
    (timeSec: number, rate: number, nextPhase: StagePhase) => {
      const v = videoRef.current;
      if (!v) return;
      setAutoplayBlocked(false);
      setVideoError(false);
      seekSafely(timeSec);
      try {
        v.playbackRate = rate;
      } catch {
        // Ignore if playbackRate is rejected before metadata loads
      }
      onPhaseChange(nextPhase);
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => setAutoplayBlocked(true));
      }
    },
    [onPhaseChange, seekSafely]
  );

  const snapToFreezeFrame = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    seekSafely(puzzle.freezeTimeSec);
    v.playbackRate = 1.0;
  }, [puzzle.freezeTimeSec, seekSafely]);

  // Reset and start clip whenever puzzle changes or replay is triggered
  useEffect(() => {
    setIsSlowMoReplay(false);
    const v = videoRef.current;
    if (!v) return;

    if (startInReveal) {
      v.pause();
      const applyFreeze = () => seekSafely(puzzle.freezeTimeSec);
      if (v.readyState >= 1) {
        applyFreeze();
      } else {
        v.addEventListener("loadedmetadata", applyFreeze, { once: true });
      }
      onPhaseChange("reveal_done");
      return;
    }

    const begin = () => startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
    if (v.readyState >= 2) {
      begin();
    } else {
      v.addEventListener("canplay", begin, { once: true });
      v.load();
      return () => v.removeEventListener("canplay", begin);
    }
  }, [
    puzzle.id,
    puzzle.clipStartSec,
    puzzle.freezeTimeSec,
    replayTrigger,
    startInReveal,
    startPlaybackFrom,
    onPhaseChange,
    seekSafely,
  ]);

  // Frame-accurate slow-mo ramp and freeze/reveal endpoint detection
  useEffect(() => {
    if (
      phase !== "playing_fast" &&
      phase !== "slow_mo" &&
      phase !== "reveal_playing"
    ) {
      return;
    }

    let rafId = 0;

    const tick = () => {
      const v = videoRef.current;
      const curPhase = phaseRef.current;

      if (v && !v.paused && !v.ended) {
        const t = v.currentTime;

        if (curPhase === "playing_fast" || curPhase === "slow_mo") {
          if (t >= puzzle.freezeTimeSec - 0.015) {
            snapToFreezeFrame();
            onPhaseChange("frozen");
            return;
          }

          if (t >= puzzle.slowMoStartSec) {
            if (curPhase !== "slow_mo") onPhaseChange("slow_mo");
            const span = Math.max(0.25, puzzle.freezeTimeSec - puzzle.slowMoStartSec);
            const progress = Math.max(0, Math.min(1, (t - puzzle.slowMoStartSec) / span));
            const eased = 1 - Math.pow(1 - progress, 2.2);
            const rate = Number((1.0 - eased * 0.76).toFixed(2));
            if (Math.abs(v.playbackRate - rate) > 0.015) {
              v.playbackRate = rate;
            }
          } else if (Math.abs(v.playbackRate - 1.0) > 0.02) {
            v.playbackRate = 1.0;
          }
        } else if (curPhase === "reveal_playing") {
          if (t >= puzzle.clipEndSec - 0.04) {
            // Return to calibrated freeze frame so static HUD overlays stay drift-free
            snapToFreezeFrame();
            onPhaseChange("reveal_done");
            return;
          }
          if (!isSlowMoReplay) {
            const after = Math.max(0, t - puzzle.freezeTimeSec);
            const rate = Math.min(1.0, Number((0.65 + after * 0.35).toFixed(2)));
            if (Math.abs(v.playbackRate - rate) > 0.02) {
              v.playbackRate = rate;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, puzzle, isSlowMoReplay, onPhaseChange, snapToFreezeFrame]);

  // Brief beat on reveal_frozen before unfreezing the pro's real shot
  useEffect(() => {
    if (phase !== "reveal_frozen") return;
    snapToFreezeFrame();
    const timer = window.setTimeout(() => {
      setIsSlowMoReplay(false);
      startPlaybackFrom(puzzle.freezeTimeSec, 0.65, "reveal_playing");
    }, REVEAL_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, puzzle.freezeTimeSec, snapToFreezeFrame, startPlaybackFrom]);

  const startBuildUp = useCallback(() => {
    startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
  }, [puzzle.clipStartSec, startPlaybackFrom]);

  const skipToFreeze = useCallback(() => {
    snapToFreezeFrame();
    setAutoplayBlocked(false);
    onPhaseChange("frozen");
  }, [snapToFreezeFrame, onPhaseChange]);

  const replayBuildUp = useCallback(() => {
    setIsSlowMoReplay(false);
    onResetReadTimer();
    startPlaybackFrom(puzzle.clipStartSec, 1.0, "playing_fast");
  }, [puzzle.clipStartSec, onResetReadTimer, startPlaybackFrom]);

  const replaySlowMoShot = useCallback(() => {
    setIsSlowMoReplay(true);
    const startSec = Math.max(puzzle.clipStartSec, puzzle.freezeTimeSec - 0.55);
    startPlaybackFrom(startSec, SLOW_MO_REPLAY_RATE, "reveal_playing");
  }, [puzzle.clipStartSec, puzzle.freezeTimeSec, startPlaybackFrom]);

  const replayFullClip = useCallback(() => {
    setIsSlowMoReplay(false);
    startPlaybackFrom(puzzle.clipStartSec, 1.0, "reveal_playing");
  }, [puzzle.clipStartSec, startPlaybackFrom]);

  const handleVideoEnded = useCallback(() => {
    if (phaseRef.current === "reveal_playing") {
      snapToFreezeFrame();
      onPhaseChange("reveal_done");
    }
  }, [snapToFreezeFrame, onPhaseChange]);

  return {
    containerRef,
    videoRef,
    videoRect,
    autoplayBlocked,
    videoError,
    setVideoError,
    startBuildUp,
    skipToFreeze,
    replayBuildUp,
    replaySlowMoShot,
    replayFullClip,
    snapToFreezeFrame,
    handleVideoEnded,
  };
}
