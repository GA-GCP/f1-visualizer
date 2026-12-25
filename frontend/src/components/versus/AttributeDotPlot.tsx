import { Box } from '@mui/material';
import { m } from 'framer-motion';
import React from 'react';
import {
    BORDER_STRONG,
    CHART_GUIDE,
    FONT_SIZE,
    PAPER_BG,
    TEXT_SECONDARY,
} from '../../theme/tokens';
import { type Contender, PLOT_HEIGHT, PLOT_INSET, rowsSx } from './comparisonLayout';
import ComparisonRow, { DriverValue } from './ComparisonRow';
import { useReveal } from './useReveal';

const ATTRIBUTES = [
    { key: 'speed', label: 'Speed' },
    { key: 'consistency', label: 'Consistency' },
    { key: 'aggression', label: 'Aggression' },
    { key: 'tireMgmt', label: 'Tyre management' },
    { key: 'experience', label: 'Experience' },
] as const;

const TICKS = [0, 25, 50, 75, 100];

/** The axis stops at 100, whatever a score says. */
const onAxis = (score: number) => Math.min(Math.max(score, 0), 100);

/** The middle of the line a mark sits on. */
const centred = { position: 'absolute', top: '50%', left: 0 } as const;

/** Every row's marks lie across the whole axis and are shifted along it. */
const acrossAxis = { position: 'absolute', inset: 0 } as const;

const MARK = 14;

const markSx = {
    ...centred,
    width: MARK,
    height: MARK,
    m: `${-MARK / 2}px`,
    borderRadius: '50%',
    boxShadow: `0 0 0 2px ${PAPER_BG}`,
} as const;

interface AttributeDotPlotProps {
    a: Contender;
    b: Contender;
}

/**
 * Two drivers' scores on five attributes, a line to each: the gap between the
 * two marks is the difference, on one axis they all share.
 *
 * Laid out in HTML rather than drawn in an SVG that is scaled to its panel, so
 * its text keeps its size. The marks move by `transform` alone: a percentage of
 * an element as wide as the axis is a place on that axis.
 */
const AttributeDotPlot: React.FC<AttributeDotPlotProps> = ({ a, b }) => {
    const reveal = useReveal();
    return (
        <>
            <Box sx={rowsSx}>
                {ATTRIBUTES.map(({ key, label }) => {
                    const scoreA = onAxis(a.driver.stats[key]);
                    const scoreB = onAxis(b.driver.stats[key]);
                    return (
                        <ComparisonRow
                            key={key}
                            label={label}
                            a={<DriverValue contender={a}>{a.driver.stats[key]}</DriverValue>}
                            b={
                                <DriverValue contender={b} second>
                                    {b.driver.stats[key]}
                                </DriverValue>
                            }
                        >
                            <Box
                                aria-hidden="true"
                                data-testid="score-line"
                                sx={{
                                    height: PLOT_HEIGHT,
                                    px: PLOT_INSET,
                                    // What is shifted along the axis reaches past its end.
                                    overflow: 'hidden',
                                }}
                            >
                                <Box sx={{ position: 'relative', height: '100%' }}>
                                    <Box
                                        sx={{
                                            ...centred,
                                            width: '100%',
                                            height: '1px',
                                            bgcolor: BORDER_STRONG,
                                        }}
                                    />
                                    {TICKS.map((tick) => (
                                        <Box
                                            key={tick}
                                            sx={{
                                                ...centred,
                                                left: `${tick}%`,
                                                width: '1px',
                                                height: 8,
                                                mt: '-4px',
                                                bgcolor: BORDER_STRONG,
                                            }}
                                        />
                                    ))}
                                    <m.div
                                        initial={{ x: '0%', scaleX: 0 }}
                                        animate={{
                                            x: `${Math.min(scoreA, scoreB)}%`,
                                            scaleX: Math.abs(scoreA - scoreB) / 100,
                                        }}
                                        transition={reveal}
                                        style={{
                                            ...centred,
                                            width: '100%',
                                            height: 3,
                                            marginTop: -1,
                                            originX: 0,
                                            backgroundColor: CHART_GUIDE,
                                        }}
                                    />
                                    {/* Clears the line from inside the ring, and lies
                                        under the dot, which shows there when the
                                        scores are equal. */}
                                    <m.div
                                        initial={{ x: '0%' }}
                                        animate={{ x: `${scoreB}%` }}
                                        transition={reveal}
                                        style={acrossAxis}
                                    >
                                        <Box sx={{ ...markSx, bgcolor: PAPER_BG }} />
                                    </m.div>
                                    <m.div
                                        data-testid="dot-a"
                                        initial={{ x: '0%' }}
                                        animate={{ x: `${scoreA}%` }}
                                        transition={reveal}
                                        style={acrossAxis}
                                    >
                                        <Box sx={{ ...markSx, bgcolor: a.colour }} />
                                    </m.div>
                                    <m.div
                                        data-testid="dot-b"
                                        initial={{ x: '0%' }}
                                        animate={{ x: `${scoreB}%` }}
                                        transition={reveal}
                                        style={acrossAxis}
                                    >
                                        <Box
                                            sx={{
                                                ...markSx,
                                                border: '3px solid',
                                                borderColor: b.colour,
                                            }}
                                        />
                                    </m.div>
                                </Box>
                            </Box>
                        </ComparisonRow>
                    );
                })}
            </Box>
            <ScoreAxis />
        </>
    );
};

/** The scale under the last row, which every row shares. */
const ScoreAxis: React.FC = () => (
    <Box aria-hidden="true" data-testid="score-axis" sx={{ px: PLOT_INSET }}>
        <Box sx={{ position: 'relative', height: 18, fontSize: FONT_SIZE.xs }}>
            {TICKS.map((tick) => (
                <Box
                    key={tick}
                    component="span"
                    sx={{
                        position: 'absolute',
                        left: `${tick}%`,
                        transform: 'translateX(-50%)',
                        color: TEXT_SECONDARY,
                    }}
                >
                    {tick}
                </Box>
            ))}
        </Box>
    </Box>
);

export default AttributeDotPlot;
