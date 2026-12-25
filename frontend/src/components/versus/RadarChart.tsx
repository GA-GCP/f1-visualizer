import { Box } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { m, useReducedMotion } from 'framer-motion';
import React, { useId, useMemo } from 'react';
import type { DriverProfile } from '@/api/referenceApi';
import { DUR, EASE } from '../../theme/motion';
import {
    BORDER_STRONG,
    BORDER_SUBTLE,
    FONT_FAMILY,
    FONT_SIZE,
    FONT_WEIGHT,
    PAPER_BG,
    TEXT_DISABLED,
    TEXT_SECONDARY,
    WASH,
} from '../../theme/tokens';
import {
    angleForAxis,
    computeRadarPoints,
    createRadialScale,
    uniformStats,
} from '../../utils/radarGeometry';

/** The axes the radar plots, as the label a reader would expect. */
const RADAR_ATTRIBUTES = [
    { key: 'speed', label: 'Speed', short: 'Speed' },
    { key: 'consistency', label: 'Consistency', short: 'Consistency' },
    { key: 'aggression', label: 'Aggression', short: 'Aggression' },
    { key: 'tireMgmt', label: 'Tyre management', short: 'Tyre mgmt' },
    { key: 'experience', label: 'Experience', short: 'Experience' },
] as const;

// Wider than tall: the side labels need the room, the top and bottom do not.
const WIDTH = 560;
const HEIGHT = 430;
const CX = WIDTH / 2;
const CY = 220;
const RADIUS = 165;
const RINGS = [20, 40, 60, 80, 100];

const rScale = createRadialScale(RADIUS);

function polygonPath(points: { x: number; y: number }[]): string {
    // Fixed precision and the same command structure every time, so framer
    // can interpolate one path into another when the pairing changes.
    return (
        points
            .slice(0, -1)
            .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
            .join(' ') + ' Z'
    );
}

const CENTRE_PATH = polygonPath(computeRadarPoints(uniformStats(0), rScale));

interface RadarChartProps {
    driverA: DriverProfile;
    driverB: DriverProfile;
    /** Series colours; default to the team colours. */
    colorA?: string;
    colorB?: string;
    /** Draw B dashed, for when its colour alone may not separate it from A. */
    dashedB?: boolean;
}

/**
 * Five-attribute comparison of two drivers.
 *
 * Declarative SVG rather than imperative d3. The d3 version drew its web with
 * a formula copied from a template that offsets the whole chart by the ring
 * radius; without that offset every ring was a rotated pentagon pushed into
 * the lower-right quadrant, so the grid did not meet the axes it was meant to
 * measure. It also cleared and redrew the SVG on every change, so switching a
 * driver could only cut, never morph.
 */
const RadarChart: React.FC<RadarChartProps> = ({
    driverA,
    driverB,
    colorA: colorAProp,
    colorB: colorBProp,
    dashedB = false,
}) => {
    // Defaulted here rather than in the parameter list: React Compiler cannot
    // compile a default that reads another prop, and skips the whole component.
    const colorA = colorAProp ?? driverA.teamColor;
    const colorB = colorBProp ?? driverB.teamColor;
    const titleId = useId();
    const reduceMotion = useReducedMotion();

    const series = useMemo(
        () =>
            [
                { driver: driverA, colour: colorA, dashed: false },
                { driver: driverB, colour: colorB, dashed: dashedB },
            ].map((s) => {
                const points = computeRadarPoints(s.driver.stats, rScale);
                return { ...s, points, path: polygonPath(points) };
            }),
        [driverA, driverB, colorA, colorB, dashedB],
    );

    const transition = reduceMotion ? { duration: 0 } : { duration: DUR.reveal, ease: EASE.out };

    return (
        <>
            <Box id={titleId} component="span" sx={visuallyHidden}>
                Attribute comparison: {driverA.name} against {driverB.name}
            </Box>
            <svg
                role="img"
                aria-labelledby={titleId}
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                style={{ width: '100%', height: 'auto', maxHeight: 460, overflow: 'visible' }}
            >
                <g transform={`translate(${CX},${CY})`} fontFamily={FONT_FAMILY}>
                    {/* Web: one pentagon per ring, on the same angles as the axes. */}
                    {RINGS.map((value) => (
                        <path
                            key={value}
                            data-testid="radar-ring"
                            d={polygonPath(computeRadarPoints(uniformStats(value), rScale))}
                            fill={value === 100 ? WASH : 'none'}
                            stroke={value === 100 ? BORDER_STRONG : BORDER_SUBTLE}
                            strokeWidth={1}
                        />
                    ))}

                    {/* Axes and their labels. */}
                    {RADAR_ATTRIBUTES.map(({ key, short }, i) => {
                        const angle = angleForAxis(i);
                        const cos = Math.cos(angle);
                        const sin = Math.sin(angle);
                        const labelR = RADIUS + 18;
                        return (
                            <g key={key}>
                                <line
                                    x1={0}
                                    y1={0}
                                    x2={rScale(100) * cos}
                                    y2={rScale(100) * sin}
                                    stroke={BORDER_SUBTLE}
                                    strokeWidth={1}
                                />
                                <text
                                    x={labelR * cos}
                                    y={labelR * sin}
                                    textAnchor={
                                        Math.abs(cos) < 0.1 ? 'middle' : cos > 0 ? 'start' : 'end'
                                    }
                                    dy={sin < -0.5 ? '-0.2em' : sin > 0.5 ? '0.9em' : '0.35em'}
                                    fill={TEXT_SECONDARY}
                                    fontSize={FONT_SIZE.sm}
                                    fontWeight={FONT_WEIGHT.label}
                                >
                                    {short}
                                </text>
                            </g>
                        );
                    })}

                    {/* Ring values along the top axis, so the web reads as a scale.
                        Not 100: the outer ring is self-evidently the maximum,
                        and top drivers' points sit right on that label. */}
                    {RINGS.slice(0, -1).map((value) => (
                        <text
                            key={value}
                            x={5}
                            y={-rScale(value)}
                            dy="0.9em"
                            fill={TEXT_DISABLED}
                            fontSize={FONT_SIZE.xs}
                        >
                            {value}
                        </text>
                    ))}

                    {series.map(({ driver, colour, dashed, path, points }, index) => (
                        <g key={index} data-testid="radar-series">
                            <m.path
                                initial={{ d: CENTRE_PATH }}
                                animate={{ d: path }}
                                transition={transition}
                                fill={colour}
                                fillOpacity={0.18}
                                stroke={colour}
                                strokeWidth={2.5}
                                strokeLinejoin="round"
                                strokeDasharray={dashed ? '7 5' : undefined}
                            />
                            {points.slice(0, -1).map((p, i) => (
                                <m.circle
                                    key={RADAR_ATTRIBUTES[i].key}
                                    initial={{ cx: 0, cy: 0 }}
                                    animate={{ cx: p.x, cy: p.y }}
                                    transition={transition}
                                    r={4}
                                    fill={colour}
                                    stroke={PAPER_BG}
                                    strokeWidth={1.5}
                                >
                                    <title>
                                        {`${driver.code} · ${RADAR_ATTRIBUTES[i].label}: ${driver.stats[RADAR_ATTRIBUTES[i].key]}`}
                                    </title>
                                </m.circle>
                            ))}
                        </g>
                    ))}
                </g>
            </svg>

            {/* The same five attributes as text — the data is already to hand. */}
            <Box component="dl" sx={visuallyHidden}>
                {RADAR_ATTRIBUTES.map(({ key, label }) => (
                    <React.Fragment key={key}>
                        <dt>{label}</dt>
                        <dd>
                            {driverA.name} {driverA.stats[key]}, {driverB.name} {driverB.stats[key]}
                        </dd>
                    </React.Fragment>
                ))}
            </Box>
        </>
    );
};

export default RadarChart;
