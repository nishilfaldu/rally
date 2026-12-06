"use client";

import type React from "react";
import { COURT, clampToTargetHalf } from "@/lib/homography";
import type { CourtPoint, PointResult, TacticalPuzzle } from "@/types/puzzle";

interface MiniCourtRadarProps {
  puzzle: TacticalPuzzle;
  hoverCourt: CourtPoint | null;
  pickedCourt: CourtPoint | null;
  isReveal: boolean;
  result: PointResult | null;
  canPick: boolean;
  onPickFromRadar?: (pt: CourtPoint) => void;
}

const SURFACE_THEME = {
  hard: { outer: "#2B465F", inner: "#34628C", activeGlow: "rgba(250, 248, 242, 0.14)" },
  clay: { outer: "#7E3E29", inner: "#B15739", activeGlow: "rgba(250, 248, 242, 0.14)" },
  grass: { outer: "#274B32", inner: "#3D6E48", activeGlow: "rgba(250, 248, 242, 0.14)" },
} as const;

/** Court-plane bounds (meters) mapped onto the 256×384 SVG canvas. */
const X_SPAN = 8.4;
const Y_SPAN = 18.2;
const SVG_W = 256;
const SVG_H = 384;

const LENGTH_TICKS = [
  { y: COURT.HALF_LENGTH, label: "11.9" },
  { y: COURT.SERVICE_LINE, label: "6.4" },
  { y: 0, label: "0" },
  { y: -COURT.SERVICE_LINE, label: "6.4" },
  { y: -COURT.HALF_LENGTH, label: "11.9" },
] as const;

function toSvg(pt: CourtPoint): { x: number; y: number } {
  return {
    x: ((pt.x + X_SPAN) / (2 * X_SPAN)) * SVG_W,
    y: ((Y_SPAN - pt.y) / (2 * Y_SPAN)) * SVG_H,
  };
}

function scaleX(meters: number): number {
  return (meters / (2 * X_SPAN)) * SVG_W;
}

function scaleY(meters: number): number {
  return (meters / (2 * Y_SPAN)) * SVG_H;
}

function RadarPlayerMarker({
  position,
  name,
  fill,
  labelFill,
  labelOffsetY,
}: {
  position: { x: number; y: number };
  name: string;
  fill: string;
  labelFill: string;
  labelOffsetY: number;
}) {
  return (
    <g>
      <circle
        cx={position.x}
        cy={position.y}
        r="5"
        fill={fill}
        stroke="#14221B"
        strokeWidth="1.4"
      />
      <text
        x={Math.max(36, Math.min(SVG_W - 36, position.x))}
        y={Math.max(14, Math.min(SVG_H - 8, position.y + labelOffsetY))}
        textAnchor="middle"
        fill={labelFill}
        fontSize="8.5"
        fontFamily="var(--font-plus-jakarta), sans-serif"
        fontWeight="600"
        letterSpacing="0.06em"
      >
        {name.toUpperCase()}
      </text>
    </g>
  );
}

/**
 * Interactive top-down ITF court diagram showing players, target half,
 * user shot pin, and (on reveal) pro/trap zones + opponent momentum vector.
 */
export function MiniCourtRadar({
  puzzle,
  hoverCourt,
  pickedCourt,
  isReveal,
  result,
  canPick,
  onPickFromRadar,
}: MiniCourtRadarProps) {
  const theme = SURFACE_THEME[puzzle.surface];
  const { HALF_LENGTH: L, SERVICE_LINE: S, SINGLES_HALF_WIDTH: SW, DOUBLES_HALF_WIDTH: DW } = COURT;

  const tlDoubles = toSvg({ x: -DW, y: L });
  const brDoubles = toSvg({ x: DW, y: -L });
  const tlSingles = toSvg({ x: -SW, y: L });
  const brSingles = toSvg({ x: SW, y: -L });
  const netLeft = toSvg({ x: -DW - 0.6, y: 0 });
  const netRight = toSvg({ x: DW + 0.6, y: 0 });
  const farSvcL = toSvg({ x: -SW, y: S });
  const farSvcR = toSvg({ x: SW, y: S });
  const nearSvcL = toSvg({ x: -SW, y: -S });
  const nearSvcR = toSvg({ x: SW, y: -S });
  const centerTop = toSvg({ x: 0, y: S });
  const centerBot = toSvg({ x: 0, y: -S });

  const activeBoxTop = toSvg(
    puzzle.targetHalf === "far" ? { x: -SW, y: L } : { x: -SW, y: 0 }
  );
  const activeBoxBot = toSvg(
    puzzle.targetHalf === "far" ? { x: SW, y: 0 } : { x: SW, y: -L }
  );

  const striker = toSvg(puzzle.strikerPos);
  const opponent = toSvg(puzzle.opponentPos);
  const opponentMom = toSvg(puzzle.opponentMomentumTo);
  const optCenter = toSvg(puzzle.optimalZone.center);
  const trapCenter = toSvg(puzzle.trapZone.center);
  const actualPt = toSvg(puzzle.actualLanding);
  const hoverPt = hoverCourt ? toSvg(hoverCourt) : null;
  const pickPt = pickedCourt ? toSvg(pickedCourt) : null;

  const tookBait = isReveal && Boolean(result?.tookBait);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!canPick || !onPickFromRadar) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const courtPt: CourtPoint = {
      x: nx * (2 * X_SPAN) - X_SPAN,
      y: Y_SPAN - ny * (2 * Y_SPAN),
    };
    onPickFromRadar(clampToTargetHalf(courtPt, puzzle.targetHalf));
  };

  return (
    <div className="w-full max-w-[320px] lg:max-w-none mx-auto rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-1.5 shadow-[0_10px_30px_rgba(20,34,27,0.06)]">
      <div className="relative flex items-center justify-center">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          onClick={handleSvgClick}
          className={`w-full h-auto rounded-[3px] select-none ${
            canPick ? "cursor-crosshair" : "cursor-default"
          }`}
          role="img"
          aria-label="Top-down regulation tennis court charting diagram"
        >
          <defs>
            <marker
              id="radar-mom-arrow"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#F27A66" />
            </marker>
          </defs>

          {/* Court surround & surface */}
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={theme.outer} />
          <rect
            x={tlDoubles.x}
            y={tlDoubles.y}
            width={brDoubles.x - tlDoubles.x}
            height={brDoubles.y - tlDoubles.y}
            fill={theme.inner}
          />

          {/* Active target-half highlight */}
          {canPick && (
            <rect
              x={activeBoxTop.x}
              y={activeBoxTop.y}
              width={activeBoxBot.x - activeBoxTop.x}
              height={activeBoxBot.y - activeBoxTop.y}
              fill={theme.activeGlow}
            />
          )}

          {/* Regulation ITF chalk lines */}
          <rect
            x={tlDoubles.x}
            y={tlDoubles.y}
            width={brDoubles.x - tlDoubles.x}
            height={brDoubles.y - tlDoubles.y}
            fill="none"
            stroke="rgba(252,251,248,0.62)"
            strokeWidth="1.15"
          />
          <rect
            x={tlSingles.x}
            y={tlSingles.y}
            width={brSingles.x - tlSingles.x}
            height={brSingles.y - tlSingles.y}
            fill="none"
            stroke="rgba(252,251,248,0.92)"
            strokeWidth="1.35"
          />
          <line x1={farSvcL.x} y1={farSvcL.y} x2={farSvcR.x} y2={farSvcR.y} stroke="rgba(252,251,248,0.84)" strokeWidth="1.15" />
          <line x1={nearSvcL.x} y1={nearSvcL.y} x2={nearSvcR.x} y2={nearSvcR.y} stroke="rgba(252,251,248,0.84)" strokeWidth="1.15" />
          <line x1={centerTop.x} y1={centerTop.y} x2={centerBot.x} y2={centerBot.y} stroke="rgba(252,251,248,0.84)" strokeWidth="1.15" />
          <line x1={centerTop.x} y1={tlDoubles.y} x2={centerTop.x} y2={tlDoubles.y + 4} stroke="rgba(252,251,248,0.9)" strokeWidth="1.2" />
          <line x1={centerTop.x} y1={brDoubles.y - 4} x2={centerTop.x} y2={brDoubles.y} stroke="rgba(252,251,248,0.9)" strokeWidth="1.2" />
          <line x1={netLeft.x} y1={netLeft.y} x2={netRight.x} y2={netRight.y} stroke="#F5F2EB" strokeWidth="1.8" strokeDasharray="3 2.5" />

          {/* Court-length distance ticks (meters from net) */}
          {LENGTH_TICKS.map((tick, i) => {
            const pt = toSvg({ x: DW + 0.35, y: tick.y });
            return (
              <text
                key={i}
                x={pt.x + 3}
                y={pt.y + 3.5}
                fill="rgba(252,251,248,0.78)"
                fontSize="10.5"
                fontFamily="var(--font-ibm-plex-mono), monospace"
                fontWeight="500"
              >
                {tick.label}
              </text>
            );
          })}

          {/* Reveal zones, trajectory & opponent momentum */}
          {isReveal && (
            <g>
              {puzzle.bisectorGeometry && (() => {
                const lt = toSvg(puzzle.bisectorGeometry.leftThreat);
                const rt = toSvg(puzzle.bisectorGeometry.rightThreat);
                const bp = toSvg(puzzle.bisectorGeometry.bisectorPoint);
                return (
                  <g>
                    <polygon
                      points={`${striker.x},${striker.y} ${lt.x},${lt.y} ${rt.x},${rt.y}`}
                      fill="rgba(252, 251, 248, 0.12)"
                      stroke="rgba(252, 251, 248, 0.35)"
                      strokeWidth="0.9"
                    />
                    <line
                      x1={striker.x}
                      y1={striker.y}
                      x2={bp.x}
                      y2={bp.y}
                      stroke="rgba(252, 251, 248, 0.55)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })()}

              <line
                x1={striker.x}
                y1={striker.y}
                x2={actualPt.x}
                y2={actualPt.y}
                stroke="#E2E852"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.9"
              />
              <ellipse
                cx={trapCenter.x}
                cy={trapCenter.y}
                rx={scaleX(puzzle.trapZone.radiusX)}
                ry={scaleY(puzzle.trapZone.radiusY)}
                fill="rgba(224, 90, 71, 0.30)"
                stroke="#F27A66"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <ellipse
                cx={optCenter.x}
                cy={optCenter.y}
                rx={scaleX(puzzle.optimalZone.radiusX)}
                ry={scaleY(puzzle.optimalZone.radiusY)}
                fill="rgba(226, 232, 82, 0.32)"
                stroke="#E2E852"
                strokeWidth="1.6"
              />
              <circle
                cx={actualPt.x}
                cy={actualPt.y}
                r="3.4"
                fill="#E2E852"
                stroke="#14221B"
                strokeWidth="1.2"
              />
              <line
                x1={opponent.x}
                y1={opponent.y}
                x2={opponentMom.x}
                y2={opponentMom.y}
                stroke="#F27A66"
                strokeWidth="2"
                markerEnd="url(#radar-mom-arrow)"
              />
              {pickPt && (
                <line
                  x1={pickPt.x}
                  y1={pickPt.y}
                  x2={optCenter.x}
                  y2={optCenter.y}
                  stroke="#FCFBF8"
                  strokeWidth="1.1"
                  strokeDasharray="2 2"
                  opacity="0.85"
                />
              )}
            </g>
          )}

          {/* Live hover reticle */}
          {hoverPt && canPick && (
            <g opacity="0.9">
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r="7.5"
                fill="rgba(226, 232, 82, 0.22)"
                stroke="#E2E852"
                strokeWidth="1.2"
              />
              <circle cx={hoverPt.x} cy={hoverPt.y} r="2" fill="#E2E852" />
            </g>
          )}

          {/* User shot pin */}
          {pickPt && (
            <g>
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="6"
                fill={tookBait ? "rgba(224, 90, 71, 0.35)" : "rgba(252, 251, 248, 0.28)"}
                stroke={tookBait ? "#F27A66" : "#FCFBF8"}
                strokeWidth="1.7"
              />
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="2.4"
                fill={tookBait ? "#F27A66" : "#FCFBF8"}
              />
            </g>
          )}

          <RadarPlayerMarker
            position={striker}
            name={puzzle.strikerName}
            fill="#E2E852"
            labelFill="#F5F2EB"
            labelOffsetY={puzzle.targetHalf === "far" ? 15 : -10}
          />
          <RadarPlayerMarker
            position={opponent}
            name={puzzle.opponentName}
            fill="#E05A47"
            labelFill="#FADCD6"
            labelOffsetY={puzzle.targetHalf === "far" ? -10 : 15}
          />
        </svg>
      </div>
    </div>
  );
}
