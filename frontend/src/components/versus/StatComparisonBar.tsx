import { Box, Typography } from '@mui/material';
import { m, useReducedMotion } from 'framer-motion';
import React from 'react';
import type { DriverProfile } from '@/api/referenceApi';
import { DUR, EASE } from '../../theme/motion';
import { BORDER_SUBTLE } from '../../theme/tokens';
import ColourMark from '../ui/ColourMark';
import { shareOfA } from './statShare';

type NumericStatMetric =
    'wins' | 'podiums' | 'totalPoints' | 'totalRaces' | 'bestChampionshipFinish';

interface StatComparisonBarProps {
    label: string;
    driverA: DriverProfile;
    driverB: DriverProfile;
    metric: NumericStatMetric;
    /** When true, a lower value is better (e.g. championship finish position). */
    invert?: boolean;
    /** Series colours; default to the team colours. */
    colorA?: string;
    colorB?: string;
}

/** A value and the mark that says whose it is. */
const valueSx = { display: 'flex', alignItems: 'center', gap: 1 } as const;

const NUMBER = new Intl.NumberFormat('en-GB');

const StatComparisonBar: React.FC<StatComparisonBarProps> = ({
    label,
    driverA,
    driverB,
    metric,
    invert = false,
    colorA: colorAProp,
    colorB: colorBProp,
}) => {
    // Defaulted here rather than in the parameter list: React Compiler cannot
    // compile a default that reads another prop, and skips the whole component.
    const colorA = colorAProp ?? driverA.teamColor;
    const colorB = colorBProp ?? driverB.teamColor;
    const valA = driverA.stats[metric];
    const valB = driverB.stats[metric];
    const percentageA = shareOfA(valA, valB, invert);
    const percentageB = 100 - percentageA;
    const reduceMotion = useReducedMotion();
    const reveal = reduceMotion ? { duration: DUR.none } : { duration: DUR.reveal, ease: EASE.out };

    // Championship finish shows as "P1", "P3"; 0 means never classified.
    const formatVal = (v: number) => {
        if (metric === 'bestChampionshipFinish') return v === 0 ? '—' : `P${v}`;
        return NUMBER.format(v);
    };

    return (
        <Box sx={{ mb: 3 }}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1,
                }}
            >
                <Typography variant="h6" component="span" sx={valueSx}>
                    <ColourMark colour={colorA} />
                    {formatVal(valA)}
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
                    {label}
                </Typography>
                <Typography variant="h6" component="span" sx={valueSx}>
                    {formatVal(valB)}
                    <ColourMark colour={colorB} />
                </Typography>
            </Box>

            {/* The two halves are absolutely positioned at their final widths and
                revealed with `scaleX`, which is WAAPI-accelerated. Animating
                `width` instead drove ten simultaneous layout tweens from JS — and
                because the bars were flex siblings, each write invalidated the
                other's geometry too. Inside a 10 px `overflow: hidden` track the
                result is visually identical. `key` re-runs the reveal when the
                pairing changes. */}
            <Box
                sx={{
                    position: 'relative',
                    height: 10,
                    borderRadius: 1,
                    overflow: 'hidden',
                    bgcolor: BORDER_SUBTLE,
                }}
            >
                <m.div
                    key={`${driverA.id}-${driverB.id}-a`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reveal}
                    style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: 0,
                        width: `${percentageA}%`,
                        transformOrigin: 'left',
                        backgroundColor: colorA,
                    }}
                />
                <m.div
                    key={`${driverA.id}-${driverB.id}-b`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reveal}
                    style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${percentageA}%`,
                        width: `${percentageB}%`,
                        transformOrigin: 'right',
                        backgroundColor: colorB,
                    }}
                />
            </Box>
        </Box>
    );
};

export default StatComparisonBar;
