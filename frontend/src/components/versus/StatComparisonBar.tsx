import { Box } from '@mui/material';
import { m } from 'framer-motion';
import React from 'react';
import { BORDER_SUBTLE, PAPER_BG } from '../../theme/tokens';
import { BAR_HEIGHT, type Contender } from './comparisonLayout';
import ComparisonRow, { DriverValue } from './ComparisonRow';
import { shareOfA } from './statShare';
import { useReveal } from './useReveal';

interface StatComparisonBarProps {
    label: string;
    a: Contender;
    b: Contender;
    /** Totals only. A share of two ranks means nothing. */
    metric: 'wins' | 'podiums' | 'totalPoints' | 'totalRaces';
}

const NUMBER = new Intl.NumberFormat('en-GB');

/** Two career totals, and each driver's share of them. */
const StatComparisonBar: React.FC<StatComparisonBarProps> = ({ label, a, b, metric }) => {
    const valA = a.driver.stats[metric];
    const valB = b.driver.stats[metric];
    const share = shareOfA(valA, valB);
    const reveal = useReveal();
    const pairing = `${a.driver.id}-${b.driver.id}`;

    return (
        <ComparisonRow
            large
            label={label}
            a={<DriverValue contender={a}>{NUMBER.format(valA)}</DriverValue>}
            b={
                <DriverValue contender={b} second>
                    {NUMBER.format(valB)}
                </DriverValue>
            }
        >
            {/* The two halves are absolutely positioned at their final widths and
                revealed with `scaleX`, which is WAAPI-accelerated. Animating
                `width` instead drove ten simultaneous layout tweens from JS — and
                because the bars were flex siblings, each write invalidated the
                other's geometry too. Inside an `overflow: hidden` track the
                result is visually identical. `key` re-runs the reveal when the
                pairing changes. */}
            <Box
                data-testid="share-bar"
                aria-hidden="true"
                sx={{
                    position: 'relative',
                    height: BAR_HEIGHT,
                    borderRadius: 1,
                    overflow: 'hidden',
                    bgcolor: BORDER_SUBTLE,
                }}
            >
                <m.div
                    key={`${pairing}-a`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reveal}
                    style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: 0,
                        width: `${share}%`,
                        transformOrigin: 'left',
                        backgroundColor: a.colour,
                    }}
                />
                <m.div
                    key={`${pairing}-b`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reveal}
                    style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${share}%`,
                        right: 0,
                        transformOrigin: 'right',
                        backgroundColor: b.colour,
                        // Sets the halves apart where their colours are close.
                        boxShadow: valA > 0 && valB > 0 ? `inset 2px 0 0 ${PAPER_BG}` : undefined,
                    }}
                />
            </Box>
        </ComparisonRow>
    );
};

export default StatComparisonBar;
