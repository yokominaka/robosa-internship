import React, { useMemo } from 'react';
import {
  BREADBOARD_SPECS,
  columnX,
  getBreadboardLocalHoles,
  type BreadboardType,
} from '../breadboardLayout';

export interface BreadboardSvgProps {
  type: BreadboardType;
}

const TOP_LETTERS = ['a', 'b', 'c', 'd', 'e'];
const BOTTOM_LETTERS = ['f', 'g', 'h', 'i', 'j'];

export const BreadboardSvg: React.FC<BreadboardSvgProps> = React.memo(({ type }) => {
  const spec = BREADBOARD_SPECS[type];
  const holes = useMemo(() => getBreadboardLocalHoles(type), [type]);

  const { width, height, rows, columns, rails } = spec;
  const railStartX = columnX(1) - 5;
  const railEndX = columnX(columns) + 5;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: 'block', userSelect: 'none' }}
    >
      {/* Molded Off-White ABS Breadboard Body */}
      <rect
        x={0.75}
        y={0.75}
        width={width - 1.5}
        height={height - 1.5}
        rx={6}
        fill="#ECECE4"
        stroke="#B6B6AA"
        strokeWidth={1.5}
      />

      {/* Subtle Inner Bevel */}
      <rect
        x={3}
        y={3}
        width={width - 6}
        height={height - 6}
        rx={4}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.6}
        strokeWidth={1}
      />

      {/* Center DIP Channel Trough */}
      <rect
        x={6}
        y={rows.channelY - 5.2}
        width={width - 12}
        height={10.4}
        rx={2.5}
        fill="#DDDCD3"
        stroke="#C4C3B8"
        strokeWidth={0.9}
      />

      {/* Top & Bottom Power Rail Stripes & Polarity Marks */}
      {rails &&
        rows.railY.tp !== undefined &&
        rows.railY.tn !== undefined &&
        rows.railY.bn !== undefined &&
        rows.railY.bp !== undefined && (
          <g>
            {/* Top Red (+) and Blue (-) Stripes */}
            <line
              x1={railStartX}
              y1={rows.railY.tp - 5.2}
              x2={railEndX}
              y2={rows.railY.tp - 5.2}
              stroke="#E11D48"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            <line
              x1={railStartX}
              y1={rows.railY.tn + 5.2}
              x2={railEndX}
              y2={rows.railY.tn + 5.2}
              stroke="#2563EB"
              strokeWidth={1.6}
              strokeLinecap="round"
            />

            {/* Bottom Blue (-) and Red (+) Stripes */}
            <line
              x1={railStartX}
              y1={rows.railY.bn - 5.2}
              x2={railEndX}
              y2={rows.railY.bn - 5.2}
              stroke="#2563EB"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            <line
              x1={railStartX}
              y1={rows.railY.bp + 5.2}
              x2={railEndX}
              y2={rows.railY.bp + 5.2}
              stroke="#E11D48"
              strokeWidth={1.6}
              strokeLinecap="round"
            />

            {/* Rail Divider Grooves */}
            <line
              x1={6}
              y1={(rows.railY.tn + rows.topRowsY[0]) / 2}
              x2={width - 6}
              y2={(rows.railY.tn + rows.topRowsY[0]) / 2}
              stroke="#D0CFC5"
              strokeWidth={1}
            />
            <line
              x1={6}
              y1={(rows.bottomRowsY[4] + rows.railY.bn) / 2}
              x2={width - 6}
              y2={(rows.bottomRowsY[4] + rows.railY.bn) / 2}
              stroke="#D0CFC5"
              strokeWidth={1}
            />

            {/* Polarity Signs on Left & Right Edges */}
            <text
              x={6.5}
              y={rows.railY.tp + 3}
              fontSize="8.5"
              fontWeight="800"
              fill="#DC2626"
              fontFamily="monospace"
            >
              +
            </text>
            <text
              x={6.8}
              y={rows.railY.tn + 3}
              fontSize="9"
              fontWeight="800"
              fill="#2563EB"
              fontFamily="monospace"
            >
              -
            </text>
            <text
              x={6.8}
              y={rows.railY.bn + 3}
              fontSize="9"
              fontWeight="800"
              fill="#2563EB"
              fontFamily="monospace"
            >
              -
            </text>
            <text
              x={6.5}
              y={rows.railY.bp + 3}
              fontSize="8.5"
              fontWeight="800"
              fill="#DC2626"
              fontFamily="monospace"
            >
              +
            </text>
          </g>
        )}

      {/* Row Letters (a-e, f-j) */}
      <g
        fontSize="6.5"
        fontWeight="700"
        fill="#6B7280"
        fontFamily="monospace"
        textAnchor="middle"
      >
        {TOP_LETTERS.map((letter, idx) => (
          <text key={`tl-${letter}`} x={7.5} y={rows.topRowsY[idx] + 2.3}>
            {letter}
          </text>
        ))}
        {BOTTOM_LETTERS.map((letter, idx) => (
          <text key={`bl-${letter}`} x={7.5} y={rows.bottomRowsY[idx] + 2.3}>
            {letter}
          </text>
        ))}
      </g>

      {/* Column Numbers (1, 5, 10, 15, ...) */}
      <g
        fontSize="6.2"
        fontWeight="700"
        fill="#6B7280"
        fontFamily="monospace"
        textAnchor="middle"
      >
        {Array.from({ length: columns }, (_, i) => i + 1)
          .filter((c) => c === 1 || c % 5 === 0)
          .map((c) => (
            <React.Fragment key={`col-${c}`}>
              <text x={columnX(c)} y={rows.topRowsY[0] - 5.4}>
                {c}
              </text>
              <text x={columnX(c)} y={rows.bottomRowsY[4] + 10}>
                {c}
              </text>
            </React.Fragment>
          ))}
      </g>

      {/* All Tie-Point Socket Holes */}
      <g>
        {holes.map((hole) => (
          <g key={hole.holeId}>
            <rect
              x={hole.x - 2.4}
              y={hole.y - 2.4}
              width={4.8}
              height={4.8}
              rx={0.9}
              fill="#2B2E2C"
              stroke="#B4B3A8"
              strokeWidth={0.55}
            />
            <rect
              x={hole.x - 1.15}
              y={hole.y - 1.15}
              width={2.3}
              height={2.3}
              rx={0.4}
              fill="#525653"
            />
          </g>
        ))}
      </g>
    </svg>
  );
});

BreadboardSvg.displayName = 'BreadboardSvg';
