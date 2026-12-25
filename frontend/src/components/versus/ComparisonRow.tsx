import { Box, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import React from 'react';
import { FONT_SIZE, FONT_WEIGHT } from '../../theme/tokens';
import ColourMark from '../ui/ColourMark';
import type { Contender } from './comparisonLayout';

interface DriverValueProps {
    contender: Contender;
    /** Driver B's: marked with a ring, on the outer edge of the right-hand side. */
    second?: boolean;
    children: React.ReactNode;
}

/** One driver's value, with their mark beside it and, for a screen reader, their name. */
export const DriverValue: React.FC<DriverValueProps> = ({
    contender,
    second = false,
    children,
}) => (
    <>
        <Box component="span" sx={visuallyHidden}>
            {contender.driver.code}{' '}
        </Box>
        <Box
            component="span"
            sx={{
                display: 'flex',
                flexDirection: second ? 'row-reverse' : 'row',
                alignItems: 'center',
                gap: 1,
            }}
        >
            <ColourMark colour={contender.colour} ring={second} />
            {children}
        </Box>
    </>
);

interface ComparisonRowProps {
    label: React.ReactNode;
    a: React.ReactNode;
    b: React.ReactNode;
    /** Set at the size of a headline: the value is what the row is about. */
    large?: boolean;
    /** What draws the two values, where drawing them says something. */
    children?: React.ReactNode;
}

/**
 * One thing two drivers are compared on: driver A's value on the left, driver
 * B's on the right. The label comes first in the document, so it is read before
 * the values it names.
 */
const ComparisonRow: React.FC<ComparisonRowProps> = ({ label, a, b, large = false, children }) => {
    const valueSx = {
        gridRow: 1,
        fontSize: large ? FONT_SIZE.xl : FONT_SIZE.lg,
        fontWeight: large ? FONT_WEIGHT.strong : FONT_WEIGHT.label,
        lineHeight: 1.2,
        fontVariantNumeric: 'tabular-nums',
    } as const;
    return (
        <Box
            data-testid="comparison-row"
            sx={{
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
                columnGap: 1,
            }}
        >
            <Typography
                variant="body2"
                component="div"
                color="textSecondary"
                sx={{ gridRow: 1, gridColumn: 2, textAlign: 'center' }}
            >
                {label}
            </Typography>
            <Typography component="div" sx={{ ...valueSx, gridColumn: 1 }}>
                {a}
            </Typography>
            <Typography component="div" sx={{ ...valueSx, gridColumn: 3, justifySelf: 'end' }}>
                {b}
            </Typography>
            {children && <Box sx={{ gridColumn: '1 / -1', mt: 0.75 }}>{children}</Box>}
        </Box>
    );
};

export default ComparisonRow;
