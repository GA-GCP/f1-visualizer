import { Box, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import React from 'react';
import {
    APP_BG,
    FONT_SIZE,
    FONT_WEIGHT,
    TEXT_PRIMARY,
    type TyreCompound,
} from '../../theme/tokens';
import { compoundColour, type Stint } from '../../utils/tyres';
import { STINT_BAR, STINT_ROW, stintHeaderSx } from '../lapChartLayout';
import AxisText from './AxisText';
import ChartKey from './ChartKey';
import type { ScaleLinear } from 'd3';

const NAMES: Record<TyreCompound, string> = {
    SOFT: 'Soft',
    MEDIUM: 'Medium',
    HARD: 'Hard',
    INTERMEDIATE: 'Intermediate',
    WET: 'Wet',
};
const COMPOUNDS = Object.keys(NAMES) as TyreCompound[];

/** The narrowest stint its letter fits in. */
const LETTER_ROOM = 14;

const nameOf = (compound: TyreCompound | null) => (compound ? NAMES[compound] : 'Not recorded');

const inWords = ({ compound, firstLap, lastLap }: Stint) =>
    `${nameOf(compound).toLowerCase()}, ` +
    (firstLap === lastLap ? `lap ${firstLap}` : `laps ${firstLap} to ${lastLap}`);

interface StintStripProps {
    rows: readonly { driverNumber: number; label: string; stints: readonly Stint[] }[];
    /** The lap chart's own axis, so a stint starts under the lap it started on. */
    x: ScaleLinear<number, number>;
    left: number;
    width: number;
    /** The lap being read, in pixels from the left of the chart. */
    cursorX: number | null;
    isDimmed: (driverNumber: number) => boolean;
    onPointer: (event: React.PointerEvent<SVGSVGElement>) => void;
    onPointerLeave: (event: React.PointerEvent<SVGSVGElement>) => void;
}

/**
 * The tyres each driver was on, lap by lap, under the lap times. It is why most
 * slow laps are slow: a stint that ends under one is a stop.
 */
const StintStrip: React.FC<StintStripProps> = ({
    rows,
    x,
    left,
    width,
    cursorX,
    isDimmed,
    onPointer,
    onPointerLeave,
}) => {
    const used = new Set(rows.flatMap((row) => row.stints.map((stint) => stint.compound)));
    const height = rows.length * STINT_ROW;
    const [from, to] = x.range();
    // Half a lap either side of its first and last, and never off the axis.
    const edge = (lap: number) => left + Math.min(Math.max(x(lap), from), to);

    return (
        <>
            <Box sx={stintHeaderSx}>
                <Typography variant="body2" color="textSecondary" component="h3">
                    Tyres
                </Typography>
                <ChartKey
                    label="Tyres"
                    entries={[...COMPOUNDS, null]
                        .filter((compound) => used.has(compound))
                        .map((compound) => ({
                            colour: compoundColour(compound),
                            label: nameOf(compound),
                        }))}
                />
            </Box>
            <svg
                aria-hidden="true"
                width={width}
                height={height}
                style={{ display: 'block', touchAction: 'pan-y' }}
                onPointerMove={onPointer}
                onPointerDown={onPointer}
                onPointerLeave={onPointerLeave}
            >
                {rows.map(({ driverNumber, label, stints }, row) => (
                    <g
                        key={driverNumber}
                        transform={`translate(0,${row * STINT_ROW})`}
                        opacity={isDimmed(driverNumber) ? 0.15 : 1}
                    >
                        <AxisText x={left - 8} y={STINT_BAR / 2} dy="0.35em" textAnchor="end">
                            {label}
                        </AxisText>
                        {stints.map((stint) => {
                            const start = edge(stint.firstLap - 0.5);
                            // Two pixels short, so stints on one compound stay apart.
                            const length = edge(stint.lastLap + 0.5) - start - 2;
                            if (length <= 0) return null;
                            return (
                                <g key={stint.firstLap} data-testid="stint">
                                    <rect
                                        x={start + 1}
                                        width={length}
                                        height={STINT_BAR}
                                        rx={2}
                                        fill={compoundColour(stint.compound)}
                                    />
                                    {stint.compound && length >= LETTER_ROOM && (
                                        <text
                                            x={start + 1 + length / 2}
                                            y={STINT_BAR / 2}
                                            dy="0.35em"
                                            textAnchor="middle"
                                            fontSize={FONT_SIZE.xs}
                                            fontWeight={FONT_WEIGHT.strong}
                                            fill={stint.compound === 'SOFT' ? TEXT_PRIMARY : APP_BG}
                                        >
                                            {stint.compound[0]}
                                        </text>
                                    )}
                                </g>
                            );
                        })}
                    </g>
                ))}
                {cursorX !== null && (
                    // Dark, to show on every tyre's colour, a white one included;
                    // dashed, so as not to pass for the end of a stint.
                    <line
                        x1={cursorX}
                        x2={cursorX}
                        y2={height}
                        stroke={APP_BG}
                        strokeDasharray="3 3"
                        pointerEvents="none"
                    />
                )}
            </svg>
            <Box component="ul" aria-label="Tyre stints" sx={visuallyHidden}>
                {rows.map(({ driverNumber, label, stints }) => (
                    <li key={driverNumber}>{`${label}: ${stints.map(inWords).join('; ')}`}</li>
                ))}
            </Box>
        </>
    );
};

export default StintStrip;
