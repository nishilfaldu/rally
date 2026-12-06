import {
  COURT,
  computeHomography,
  courtToVideo,
  getCourtWireframeLines,
  invert3x3,
  projectEllipse,
  projectPolygon,
  type CourtLineSegment,
  type Matrix3x3,
} from "@/lib/homography";
import type { CourtPoint, TacticalPuzzle, VideoUV } from "@/types/puzzle";

/** Canonical 16:9 SVG coordinate space used for video overlays. */
export const OVERLAY_SVG = {
  WIDTH: 1000,
  HEIGHT: 562.5,
} as const;

export interface ProjectedLine extends CourtLineSegment {
  p1: VideoUV;
  p2: VideoUV;
}

export interface ProjectedCourtGeometry {
  H: Matrix3x3;
  Hinv: Matrix3x3;
  lines: ProjectedLine[];
  activeHalfPoly: VideoUV[];
  optimalPoly: VideoUV[];
  trapPoly: VideoUV[];
  strikerUV: VideoUV;
  opponentUV: VideoUV;
  momEndUV: VideoUV;
  optimalCenterUV: VideoUV;
  trapCenterUV: VideoUV;
  actualLandingUV: VideoUV;
  bisector: {
    leftUV: VideoUV;
    rightUV: VideoUV;
    midUV: VideoUV;
  } | null;
}

/** Convert normalized video UV points into an SVG polygon `points` attribute. */
export function uvToSvgPoints(pts: VideoUV[]): string {
  return pts
    .map(
      (p) =>
        `${(p.u * OVERLAY_SVG.WIDTH).toFixed(1)},${(p.v * OVERLAY_SVG.HEIGHT).toFixed(1)}`
    )
    .join(" ");
}

/**
 * Project a puzzle's ITF court lines, target zones, and player markers into
 * normalized broadcast video UV coordinates using its calibrated homography.
 */
export function buildProjectedCourt(
  puzzle: TacticalPuzzle,
  ellipseSegments = 44
): ProjectedCourtGeometry {
  const H = computeHomography(puzzle.calibration);
  const Hinv = invert3x3(H);

  const lines: ProjectedLine[] = getCourtWireframeLines().map((seg) => ({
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
    activeHalfPoly: projectPolygon(H, activeHalfCorners),
    optimalPoly: projectEllipse(
      H,
      puzzle.optimalZone.center,
      puzzle.optimalZone.radiusX,
      puzzle.optimalZone.radiusY,
      ellipseSegments,
      puzzle.optimalZone.rotationDeg ?? 0
    ),
    trapPoly: projectEllipse(
      H,
      puzzle.trapZone.center,
      puzzle.trapZone.radiusX,
      puzzle.trapZone.radiusY,
      ellipseSegments,
      puzzle.trapZone.rotationDeg ?? 0
    ),
    strikerUV: courtToVideo(H, puzzle.strikerPos),
    opponentUV: courtToVideo(H, puzzle.opponentPos),
    momEndUV: courtToVideo(H, puzzle.opponentMomentumTo),
    optimalCenterUV: courtToVideo(H, puzzle.optimalZone.center),
    trapCenterUV: courtToVideo(H, puzzle.trapZone.center),
    actualLandingUV: courtToVideo(H, puzzle.actualLanding),
    bisector,
  };
}
