import { describe, expect, it } from "vitest";
import {
  COURT,
  clampToTargetHalf,
  computeHomography,
  containerPxToVideoUV,
  courtDistanceMeters,
  courtToVideo,
  getContainedVideoRect,
  invert3x3,
  isInsideTargetHalf,
  projectEllipse,
  videoToCourt,
} from "./homography";
import type { CalibrationCorrespondence } from "@/types/puzzle";

// Realistic broadcast perspective camera correspondences (trapezoid court projection)
const SAMPLE_CALIBRATION: CalibrationCorrespondence[] = [
  {
    label: "far-left-singles",
    court: { x: -COURT.SINGLES_HALF_WIDTH, y: COURT.HALF_LENGTH },
    video: { u: 0.31, v: 0.28 },
  },
  {
    label: "far-right-singles",
    court: { x: COURT.SINGLES_HALF_WIDTH, y: COURT.HALF_LENGTH },
    video: { u: 0.69, v: 0.28 },
  },
  {
    label: "near-right-singles",
    court: { x: COURT.SINGLES_HALF_WIDTH, y: -COURT.HALF_LENGTH },
    video: { u: 0.84, v: 0.86 },
  },
  {
    label: "near-left-singles",
    court: { x: -COURT.SINGLES_HALF_WIDTH, y: -COURT.HALF_LENGTH },
    video: { u: 0.16, v: 0.86 },
  },
];

describe("homography DLT engine", () => {
  it("achieves < 0.001m round-trip error across the entire court", () => {
    const H = computeHomography(SAMPLE_CALIBRATION);
    const Hinv = invert3x3(H);

    const testPoints = [
      { x: 0, y: 0 },
      { x: -4.115, y: 11.885 },
      { x: 4.115, y: -11.885 },
      { x: 0, y: 6.4 },
      { x: -2.8, y: 8.7 },
      { x: 3.1, y: 2.1 },
      { x: -5.485, y: -6.4 },
    ];

    for (const pt of testPoints) {
      const uv = courtToVideo(H, pt);
      const back = videoToCourt(Hinv, uv);
      const err = courtDistanceMeters(pt, back);
      expect(err).toBeLessThan(0.001);
    }
  });

  it("reprojects calibration corners with < 1e-6 UV error", () => {
    const H = computeHomography(SAMPLE_CALIBRATION);
    for (const corr of SAMPLE_CALIBRATION) {
      const projected = courtToVideo(H, corr.court);
      expect(Math.hypot(projected.u - corr.video.u, projected.v - corr.video.v)).toBeLessThan(1e-6);
    }
  });

  it("handles overdetermined (>4 point) least-squares calibration cleanly", () => {
    const H4 = computeHomography(SAMPLE_CALIBRATION);
    const serviceT = courtToVideo(H4, { x: 0, y: COURT.SERVICE_LINE });
    const netCenter = courtToVideo(H4, { x: 0, y: 0 });

    const sixPoints: CalibrationCorrespondence[] = [
      ...SAMPLE_CALIBRATION,
      { court: { x: 0, y: COURT.SERVICE_LINE }, video: serviceT },
      { court: { x: 0, y: 0 }, video: netCenter },
    ];

    const H6 = computeHomography(sixPoints);
    const H6inv = invert3x3(H6);
    const roundTrip = videoToCourt(H6inv, courtToVideo(H6, { x: 2.5, y: 9.2 }));
    expect(courtDistanceMeters({ x: 2.5, y: 9.2 }, roundTrip)).toBeLessThan(0.001);
  });

  it("projects perspective ellipses with foreshortening near far baseline", () => {
    const H = computeHomography(SAMPLE_CALIBRATION);
    const farPoly = projectEllipse(H, { x: 0, y: 9.5 }, 1.2, 1.2, 24);
    const nearPoly = projectEllipse(H, { x: 0, y: -9.5 }, 1.2, 1.2, 24);

    expect(farPoly).toHaveLength(24);
    const farWidth =
      Math.max(...farPoly.map((p) => p.u)) - Math.min(...farPoly.map((p) => p.u));
    const nearWidth =
      Math.max(...nearPoly.map((p) => p.u)) - Math.min(...nearPoly.map((p) => p.u));
    // Perspective foreshortening: same 1.2m radius appears much smaller near the far baseline
    expect(farWidth).toBeLessThan(nearWidth * 0.65);
  });

  it("computes object-contain rects and rejects letterbox clicks", () => {
    // 16:9 video inside a wider 2000x900 container -> pillarboxed
    const pillar = getContainedVideoRect(2000, 900, 16 / 9);
    expect(pillar.height).toBeCloseTo(900);
    expect(pillar.width).toBeCloseTo(1600);
    expect(pillar.left).toBeCloseTo(200);
    expect(containerPxToVideoUV(100, 450, pillar)).toBeNull();
    expect(containerPxToVideoUV(1000, 450, pillar)).toEqual({ u: 0.5, v: 0.5 });

    // 16:9 video inside a tall 800x900 container -> letterboxed
    const letter = getContainedVideoRect(800, 900, 16 / 9);
    expect(letter.width).toBeCloseTo(800);
    expect(letter.height).toBeCloseTo(450);
    expect(letter.top).toBeCloseTo(225);
    expect(containerPxToVideoUV(400, 50, letter)).toBeNull();
    expect(containerPxToVideoUV(400, 450, letter)).toEqual({ u: 0.5, v: 0.5 });
  });

  it("clamps and validates court halves accurately", () => {
    expect(isInsideTargetHalf({ x: 3.5, y: 10.0 }, "far")).toBe(true);
    expect(isInsideTargetHalf({ x: 3.5, y: -4.0 }, "far")).toBe(false);
    expect(isInsideTargetHalf({ x: 0, y: -8.0 }, "near")).toBe(true);

    const clampedFar = clampToTargetHalf({ x: 7.5, y: 15.0 }, "far");
    expect(clampedFar).toEqual({ x: COURT.SINGLES_HALF_WIDTH, y: COURT.HALF_LENGTH });

    const clampedNear = clampToTargetHalf({ x: -8.0, y: 2.0 }, "near");
    expect(clampedNear).toEqual({ x: -COURT.SINGLES_HALF_WIDTH, y: -0.4 });
  });
});
