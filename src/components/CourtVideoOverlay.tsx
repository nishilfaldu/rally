"use client";

import type { ContainedRect } from "@/lib/homography";
import {
  OVERLAY_SVG,
  uvToSvgPoints,
  type ProjectedCourtGeometry,
} from "@/lib/court-projection";
import type { PointResult, TacticalPuzzle, VideoUV } from "@/types/puzzle";

interface ProjectedPin {
  poly: VideoUV[];
  center: VideoUV;
}

interface CourtVideoOverlayProps {
  puzzle: TacticalPuzzle;
  geometry: ProjectedCourtGeometry;
  videoRect: ContainedRect;
  isFrozenPickable: boolean;
  isReveal: boolean;
  hoverPin: ProjectedPin | null;
  pickedPin: ProjectedPin | null;
  result: PointResult | null;
}

const W = OVERLAY_SVG.WIDTH;
const H = OVERLAY_SVG.HEIGHT;

/**
 * Renders the perspective-locked SVG court wireframe, target/trap ellipses,
 * hover reticle, user pin, and crisp CSS-pixel HTML callout labels directly
 * over the contained broadcast video rectangle.
 */
export function CourtVideoOverlay({
  puzzle,
  geometry,
  videoRect,
  isFrozenPickable,
  isReveal,
  hoverPin,
  pickedPin,
  result,
}: CourtVideoOverlayProps) {
  const rectStyle = {
    left: `${videoRect.left}px`,
    top: `${videoRect.top}px`,
    width: `${videoRect.width}px`,
    height: `${videoRect.height}px`,
  };

  const tookBait = isReveal && Boolean(result?.tookBait);

  return (
    <>
      {/* Perspective 2D Homography SVG Layer */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={rectStyle}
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

        {/* Active target-half highlight during freeze */}
        {isFrozenPickable && (
          <polygon
            points={uvToSvgPoints(geometry.activeHalfPoly)}
            fill="rgba(250, 248, 242, 0.16)"
            stroke="#FAF8F2"
            strokeOpacity={0.9}
            strokeWidth="2.4"
          />
        )}

        {/* Chalk-white ITF court wireframe with dark contrast backing */}
        {geometry.lines.map((l) => (
          <g key={l.id}>
            <line
              x1={l.p1.u * W}
              y1={l.p1.v * H}
              x2={l.p2.u * W}
              y2={l.p2.v * H}
              stroke="#101814"
              strokeOpacity={isReveal ? 0.5 : 0.62}
              strokeWidth={l.kind === "net" ? 3.8 : 3.2}
            />
            <line
              x1={l.p1.u * W}
              y1={l.p1.v * H}
              x2={l.p2.u * W}
              y2={l.p2.v * H}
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

        {/* Striker position ring */}
        <circle
          cx={geometry.strikerUV.u * W}
          cy={geometry.strikerUV.v * H}
          r="10.5"
          fill="rgba(226, 232, 82, 0.16)"
          stroke="#E2E852"
          strokeWidth="2.2"
        />

        {/* Post-lock-in Reveal Geometry */}
        {isReveal && (
          <g>
            {geometry.bisector && (
              <g>
                <polygon
                  points={`${geometry.strikerUV.u * W},${geometry.strikerUV.v * H} ${geometry.bisector.leftUV.u * W},${geometry.bisector.leftUV.v * H} ${geometry.bisector.rightUV.u * W},${geometry.bisector.rightUV.v * H}`}
                  fill="rgba(250, 248, 242, 0.13)"
                  stroke="rgba(250, 248, 242, 0.48)"
                  strokeWidth="1.2"
                />
                <line
                  x1={geometry.strikerUV.u * W}
                  y1={geometry.strikerUV.v * H}
                  x2={geometry.bisector.midUV.u * W}
                  y2={geometry.bisector.midUV.v * H}
                  stroke="#FAF8F2"
                  strokeOpacity={0.75}
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                />
              </g>
            )}

            {/* Trap zone */}
            <polygon
              points={uvToSvgPoints(geometry.trapPoly)}
              fill="rgba(224, 90, 71, 0.28)"
              stroke="#E05A47"
              strokeWidth="2.3"
              strokeDasharray="6 4"
            />

            {/* Pro target zone */}
            <polygon
              points={uvToSvgPoints(geometry.optimalPoly)}
              fill="rgba(226, 232, 82, 0.30)"
              stroke="#E2E852"
              strokeWidth="2.5"
            />

            {/* Pro shot trajectory & bounce pin */}
            <line
              x1={geometry.strikerUV.u * W}
              y1={geometry.strikerUV.v * H}
              x2={geometry.actualLandingUV.u * W}
              y2={geometry.actualLandingUV.v * H}
              stroke="#E2E852"
              strokeWidth="2"
              strokeDasharray="6 4"
              strokeOpacity="0.9"
            />
            <circle
              cx={geometry.actualLandingUV.u * W}
              cy={geometry.actualLandingUV.v * H}
              r="5.5"
              fill="#E2E852"
              stroke="#14221B"
              strokeWidth="1.8"
            />

            {/* Opponent position & momentum arrow */}
            <circle
              cx={geometry.opponentUV.u * W}
              cy={geometry.opponentUV.v * H}
              r="8"
              fill="rgba(224, 90, 71, 0.22)"
              stroke="#E05A47"
              strokeWidth="2"
            />
            <line
              x1={geometry.opponentUV.u * W}
              y1={geometry.opponentUV.v * H}
              x2={geometry.momEndUV.u * W}
              y2={geometry.momEndUV.v * H}
              stroke="#E05A47"
              strokeWidth="3.2"
              markerEnd={`url(#mom-arrow-${puzzle.id})`}
            />

            {/* Connector between user pick and pro zone center */}
            {pickedPin && (
              <line
                x1={pickedPin.center.u * W}
                y1={pickedPin.center.v * H}
                x2={geometry.optimalCenterUV.u * W}
                y2={geometry.optimalCenterUV.v * H}
                stroke="#FCFBF8"
                strokeWidth="1.6"
                strokeDasharray="3 3"
                strokeOpacity="0.92"
              />
            )}
          </g>
        )}

        {/* Live hover reticle */}
        {hoverPin && isFrozenPickable && (
          <g>
            <polygon
              points={uvToSvgPoints(hoverPin.poly)}
              fill="rgba(226, 232, 82, 0.22)"
              stroke="#E2E852"
              strokeWidth="1.9"
            />
            <line
              x1={hoverPin.center.u * W - 10}
              y1={hoverPin.center.v * H}
              x2={hoverPin.center.u * W + 10}
              y2={hoverPin.center.v * H}
              stroke="#E2E852"
              strokeWidth="1.5"
            />
            <line
              x1={hoverPin.center.u * W}
              y1={hoverPin.center.v * H - 10}
              x2={hoverPin.center.u * W}
              y2={hoverPin.center.v * H + 10}
              stroke="#E2E852"
              strokeWidth="1.5"
            />
          </g>
        )}

        {/* User's placed shot pin */}
        {pickedPin && (
          <g>
            <polygon
              points={uvToSvgPoints(pickedPin.poly)}
              fill={
                tookBait
                  ? "rgba(224, 90, 71, 0.26)"
                  : "rgba(252, 251, 248, 0.24)"
              }
              stroke={tookBait ? "#E05A47" : "#FCFBF8"}
              strokeWidth="2.2"
            />
            <circle
              cx={pickedPin.center.u * W}
              cy={pickedPin.center.v * H}
              r="5.5"
              fill={tookBait ? "#E05A47" : "#FCFBF8"}
              stroke="#14221B"
              strokeWidth="1.8"
            />
          </g>
        )}
      </svg>

      {/* Fixed CSS-pixel HTML callout badges (stay sharp on both desktop and mobile) */}
      <div
        style={rectStyle}
        className="pointer-events-none absolute z-15 overflow-hidden"
        aria-hidden="true"
      >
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

        {pickedPin && (
          <span
            style={{
              left: `${Math.max(14, Math.min(86, pickedPin.center.u * 100))}%`,
              top: `${Math.max(12, Math.min(88, pickedPin.center.v * 100))}%`,
              transform: "translate(-50%, 12px)",
            }}
            className={`absolute whitespace-nowrap rounded-[3px] border px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-semibold leading-none tracking-wider shadow-sm ${
              tookBait
                ? "border-[#E05A47] bg-[#14221B]/92 text-[#FCFBF8]"
                : "border-[#14221B]/25 bg-[#FCFBF8]/95 text-[#14221B]"
            }`}
          >
            YOU
          </span>
        )}
      </div>
    </>
  );
}
