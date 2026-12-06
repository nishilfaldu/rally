import { describe, expect, it } from "vitest";
import { PUZZLES } from "./puzzles";
import {
  computeHomography,
  courtDistanceMeters,
  courtToVideo,
  invert3x3,
  isInsideTargetHalf,
  videoToCourt,
} from "@/lib/homography";
import { scorePoint } from "@/lib/scoring";

describe("calibrated pro tennis puzzles", () => {
  it("contains 6 puzzles covering all 3 tactical pillars and 3 surfaces", () => {
    expect(PUZZLES).toHaveLength(6);

    const pillars = new Set(PUZZLES.map((p) => p.pillar));
    expect(pillars).toEqual(new Set(["geometry", "wrong_foot", "shot_selection"]));

    const surfaces = new Set(PUZZLES.map((p) => p.surface));
    expect(surfaces).toEqual(new Set(["hard", "clay", "grass"]));
  });

  it("has valid homography (< 0.01m round-trip error), timestamps, and trap/optimal separation for all 6 puzzles", () => {
    for (const p of PUZZLES) {
      expect(p.clipStartSec).toBeGreaterThanOrEqual(0);
      expect(p.slowMoStartSec).toBeGreaterThan(p.clipStartSec);
      expect(p.freezeTimeSec).toBeGreaterThan(p.slowMoStartSec);
      expect(p.clipEndSec).toBeGreaterThan(p.freezeTimeSec);

      const H = computeHomography(p.calibration);
      const Hinv = invert3x3(H);

      for (const sample of [
        p.optimalZone.center,
        p.trapZone.center,
        p.actualLanding,
        { x: 0, y: 0 },
      ]) {
        const back = videoToCourt(Hinv, courtToVideo(H, sample));
        expect(courtDistanceMeters(sample, back)).toBeLessThan(0.01);
      }

      expect(isInsideTargetHalf(p.optimalZone.center, p.targetHalf)).toBe(true);
      expect(isInsideTargetHalf(p.trapZone.center, p.targetHalf)).toBe(true);

      const best = scorePoint(p, {
        puzzleId: p.id,
        pickedCourt: p.optimalZone.center,
        pickedIntent: p.optimalIntent,
        decisionTimeSec: 3.5,
      });
      expect(best.score).toBe(100);
      expect(best.verdict).toBe("tour_read");
      expect(best.tookBait).toBe(false);

      const trap = scorePoint(p, {
        puzzleId: p.id,
        pickedCourt: p.trapZone.center,
        pickedIntent: "drive",
        decisionTimeSec: 4.0,
      });
      expect(trap.tookBait).toBe(true);
      expect(trap.verdict).toBe("took_bait");
    }
  });
});
