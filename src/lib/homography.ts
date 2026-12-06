import type {
  CalibrationCorrespondence,
  CourtHalf,
  CourtPoint,
  VideoUV,
} from "@/types/puzzle";

/**
 * Official ITF Tennis Court dimensions in meters.
 * Coordinate system:
 *   Origin (0, 0) at center of the net on the court plane.
 *   x: left (-5.485) to right (+5.485); singles sidelines at ±4.115
 *   y: near baseline (-11.885) through net (0) to far baseline (+11.885)
 *      service lines at ±6.40
 */
export const COURT = {
  HALF_LENGTH: 11.885,
  SERVICE_LINE: 6.4,
  SINGLES_HALF_WIDTH: 4.115,
  DOUBLES_HALF_WIDTH: 5.485,
} as const;

/** 3x3 homography matrix stored in row-major order (length 9) */
export type Matrix3x3 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface ContainedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CourtLineSegment {
  id: string;
  from: CourtPoint;
  to: CourtPoint;
  kind: "baseline" | "singles" | "doubles" | "service" | "center" | "net";
}

/**
 * Solve linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting
    let maxRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }

    if (maxVal < 1e-12) {
      throw new Error("Singular or ill-conditioned homography matrix");
    }

    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      if (Math.abs(factor) < 1e-15) continue;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

function multiply3x3(A: Matrix3x3, B: Matrix3x3): Matrix3x3 {
  const out = new Array<number>(9).fill(0);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] =
        A[r * 3 + 0] * B[0 * 3 + c] +
        A[r * 3 + 1] * B[1 * 3 + c] +
        A[r * 3 + 2] * B[2 * 3 + c];
    }
  }
  return out as Matrix3x3;
}

function normalizePoints(pts: Array<{ x: number; y: number }>): {
  normalized: Array<{ x: number; y: number }>;
  T: Matrix3x3;
} {
  const n = pts.length;
  let meanX = 0;
  let meanY = 0;
  for (const p of pts) {
    meanX += p.x;
    meanY += p.y;
  }
  meanX /= n;
  meanY /= n;

  let meanDist = 0;
  for (const p of pts) {
    meanDist += Math.hypot(p.x - meanX, p.y - meanY);
  }
  meanDist /= n;
  const scale = meanDist > 1e-9 ? Math.SQRT2 / meanDist : 1;

  const T: Matrix3x3 = [
    scale,
    0,
    -scale * meanX,
    0,
    scale,
    -scale * meanY,
    0,
    0,
    1,
  ];

  const normalized = pts.map((p) => ({
    x: (p.x - meanX) * scale,
    y: (p.y - meanY) * scale,
  }));

  return { normalized, T };
}

/**
 * Compute 3x3 planar homography H mapping court meters (x, y) -> normalized video UV (u, v).
 * Uses Hartley-normalized Direct Linear Transform (DLT) with normal-equations least squares
 * so it is exact for 4 points and least-squares optimal for >4 points.
 */
export function computeHomography(
  correspondences: CalibrationCorrespondence[]
): Matrix3x3 {
  if (correspondences.length < 4) {
    throw new Error("At least 4 point correspondences are required");
  }

  const srcRaw = correspondences.map((c) => ({ x: c.court.x, y: c.court.y }));
  const dstRaw = correspondences.map((c) => ({ x: c.video.u, y: c.video.v }));

  const { normalized: src, T: Tsrc } = normalizePoints(srcRaw);
  const { normalized: dst, T: Tdst } = normalizePoints(dstRaw);

  // Build design matrix M (2N x 8) and rhs vector rhs (2N) with h33 = 1
  const rows: number[][] = [];
  const rhs: number[] = [];

  for (let i = 0; i < src.length; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];

    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    rhs.push(u);

    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    rhs.push(v);
  }

  // Normal equations (M^T * M) * h = M^T * rhs
  const AtA: number[][] = Array.from({ length: 8 }, () =>
    new Array<number>(8).fill(0)
  );
  const Atb: number[] = new Array<number>(8).fill(0);

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const val = rhs[r];
    for (let i = 0; i < 8; i++) {
      Atb[i] += row[i] * val;
      for (let j = 0; j < 8; j++) {
        AtA[i][j] += row[i] * row[j];
      }
    }
  }

  const h = solveLinearSystem(AtA, Atb);
  const Hnorm: Matrix3x3 = [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];

  const TdstInv = invert3x3(Tdst);
  const H = multiply3x3(TdstInv, multiply3x3(Hnorm, Tsrc));

  // Normalize so H[8] === 1 when non-zero
  if (Math.abs(H[8]) > 1e-12) {
    const inv = 1 / H[8];
    return H.map((v) => v * inv) as Matrix3x3;
  }
  return H;
}

/**
 * Exact closed-form inverse of a 3x3 matrix.
 */
export function invert3x3(m: Matrix3x3): Matrix3x3 {
  const [a, b, c, d, e, f, g, h, i] = m;

  const c00 = e * i - f * h;
  const c01 = -(d * i - f * g);
  const c02 = d * h - e * g;

  const c10 = -(b * i - c * h);
  const c11 = a * i - c * g;
  const c12 = -(a * h - b * g);

  const c20 = b * f - c * e;
  const c21 = -(a * f - c * d);
  const c22 = a * e - b * d;

  const det = a * c00 + b * c01 + c * c02;
  if (Math.abs(det) < 1e-12) {
    throw new Error("Matrix is not invertible");
  }

  const invDet = 1 / det;
  return [
    c00 * invDet,
    c10 * invDet,
    c20 * invDet,
    c01 * invDet,
    c11 * invDet,
    c21 * invDet,
    c02 * invDet,
    c12 * invDet,
    c22 * invDet,
  ];
}

/**
 * Project a court coordinate (meters) to normalized video frame UV ([0, 1]).
 */
export function courtToVideo(H: Matrix3x3, pt: CourtPoint): VideoUV {
  const w = H[6] * pt.x + H[7] * pt.y + H[8];
  if (Math.abs(w) < 1e-9) {
    return { u: 0.5, v: 0.5 };
  }
  return {
    u: (H[0] * pt.x + H[1] * pt.y + H[2]) / w,
    v: (H[3] * pt.x + H[4] * pt.y + H[5]) / w,
  };
}

/**
 * Unproject normalized video frame UV ([0, 1]) to court plane meters (x, y).
 */
export function videoToCourt(Hinv: Matrix3x3, uv: VideoUV): CourtPoint {
  const w = Hinv[6] * uv.u + Hinv[7] * uv.v + Hinv[8];
  if (Math.abs(w) < 1e-9) {
    return { x: 0, y: 0 };
  }
  return {
    x: (Hinv[0] * uv.u + Hinv[1] * uv.v + Hinv[2]) / w,
    y: (Hinv[3] * uv.u + Hinv[4] * uv.v + Hinv[5]) / w,
  };
}

/**
 * Project a polygon defined in court meters to video UV coordinates.
 */
export function projectPolygon(H: Matrix3x3, points: CourtPoint[]): VideoUV[] {
  return points.map((pt) => courtToVideo(H, pt));
}

/**
 * Project a court-plane ellipse (e.g., target zone or cursor reticle) into a perspective-warped
 * polygon in normalized video UV coordinates.
 */
export function projectEllipse(
  H: Matrix3x3,
  center: CourtPoint,
  radiusX: number,
  radiusY: number,
  segments = 36,
  rotationDeg = 0
): VideoUV[] {
  const rad = (rotationDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const out: VideoUV[] = [];

  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lx = Math.cos(theta) * radiusX;
    const ly = Math.sin(theta) * radiusY;
    const x = center.x + lx * cosR - ly * sinR;
    const y = center.y + lx * sinR + ly * cosR;
    out.push(courtToVideo(H, { x, y }));
  }

  return out;
}

/**
 * Euclidean distance between two points on the court plane in meters.
 */
export function courtDistanceMeters(a: CourtPoint, b: CourtPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Check whether a court point lies inside the singles playable boundary of a given half.
 */
export function isInsideTargetHalf(
  pt: CourtPoint,
  half: CourtHalf,
  marginMeters = 0.35
): boolean {
  const inX = Math.abs(pt.x) <= COURT.SINGLES_HALF_WIDTH + marginMeters;
  if (!inX) return false;
  if (half === "far") {
    return pt.y >= 0.25 && pt.y <= COURT.HALF_LENGTH + marginMeters;
  }
  return pt.y <= -0.25 && pt.y >= -(COURT.HALF_LENGTH + marginMeters);
}

/**
 * Clamp a court point to the playable singles boundaries of a target half
 * (with small allowance so near-line clicks feel natural).
 */
export function clampToTargetHalf(
  pt: CourtPoint,
  half: CourtHalf
): CourtPoint {
  const x = Math.max(
    -COURT.SINGLES_HALF_WIDTH,
    Math.min(COURT.SINGLES_HALF_WIDTH, pt.x)
  );
  if (half === "far") {
    const y = Math.max(0.4, Math.min(COURT.HALF_LENGTH, pt.y));
    return { x, y };
  }
  const y = Math.min(-0.4, Math.max(-COURT.HALF_LENGTH, pt.y));
  return { x, y };
}

/**
 * Compute the exact rendered pixel rectangle of a video inside an `object-contain` container.
 */
export function getContainedVideoRect(
  containerWidth: number,
  containerHeight: number,
  videoAspectRatio: number
): ContainedRect {
  if (containerWidth <= 0 || containerHeight <= 0 || videoAspectRatio <= 0) {
    return { left: 0, top: 0, width: containerWidth, height: containerHeight };
  }

  const containerAspect = containerWidth / containerHeight;
  if (containerAspect > videoAspectRatio) {
    // Pillarboxed (bars left/right)
    const height = containerHeight;
    const width = height * videoAspectRatio;
    return {
      left: (containerWidth - width) / 2,
      top: 0,
      width,
      height,
    };
  }

  // Letterboxed (bars top/bottom)
  const width = containerWidth;
  const height = width / videoAspectRatio;
  return {
    left: 0,
    top: (containerHeight - height) / 2,
    width,
    height,
  };
}

/**
 * Convert pointer offset (px relative to container) to video frame UV, accounting for object-contain.
 */
export function containerPxToVideoUV(
  offsetX: number,
  offsetY: number,
  rect: ContainedRect
): VideoUV | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const u = (offsetX - rect.left) / rect.width;
  const v = (offsetY - rect.top) / rect.height;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return { u, v };
}

/**
 * Generate full ITF court wireframe line segments in court meters.
 */
export function getCourtWireframeLines(): CourtLineSegment[] {
  const L = COURT.HALF_LENGTH;
  const S = COURT.SERVICE_LINE;
  const SW = COURT.SINGLES_HALF_WIDTH;
  const DW = COURT.DOUBLES_HALF_WIDTH;

  return [
    // Baselines
    { id: "far-baseline", from: { x: -DW, y: L }, to: { x: DW, y: L }, kind: "baseline" },
    { id: "near-baseline", from: { x: -DW, y: -L }, to: { x: DW, y: -L }, kind: "baseline" },
    // Doubles sidelines
    { id: "left-doubles", from: { x: -DW, y: -L }, to: { x: -DW, y: L }, kind: "doubles" },
    { id: "right-doubles", from: { x: DW, y: -L }, to: { x: DW, y: L }, kind: "doubles" },
    // Singles sidelines
    { id: "left-singles", from: { x: -SW, y: -L }, to: { x: -SW, y: L }, kind: "singles" },
    { id: "right-singles", from: { x: SW, y: -L }, to: { x: SW, y: L }, kind: "singles" },
    // Service lines
    { id: "far-service", from: { x: -SW, y: S }, to: { x: SW, y: S }, kind: "service" },
    { id: "near-service", from: { x: -SW, y: -S }, to: { x: SW, y: -S }, kind: "service" },
    // Center service line
    { id: "center-service", from: { x: 0, y: -S }, to: { x: 0, y: S }, kind: "center" },
    // Net line
    { id: "net", from: { x: -DW, y: 0 }, to: { x: DW, y: 0 }, kind: "net" },
  ];
}

/**
 * Human-readable telemetry string describing a point on the opponent's half of the court.
 */
export function formatCourtTelemetry(pt: CourtPoint, targetHalf: CourtHalf): string {
  const baselineDist =
    targetHalf === "far"
      ? COURT.HALF_LENGTH - pt.y
      : COURT.HALF_LENGTH + pt.y;
  const sidelineDist = COURT.SINGLES_HALF_WIDTH - Math.abs(pt.x);
  const wing = pt.x < -0.45 ? "AD" : pt.x > 0.45 ? "DEUCE" : "CENTER";

  const depthLabel =
    baselineDist <= 0.35
      ? "ON BASELINE"
      : `${Math.max(0, baselineDist).toFixed(1)}m INSIDE BL`;
  const sideLabel =
    sidelineDist <= 0.35
      ? "PAINTING LINE"
      : `${Math.max(0, sidelineDist).toFixed(1)}m FROM SL`;

  return `${wing} · ${depthLabel} · ${sideLabel}`;
}
