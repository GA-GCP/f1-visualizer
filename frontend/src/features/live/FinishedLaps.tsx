import {
    Box,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import React, { memo, useMemo } from 'react';
import ColourMark from '../../components/ui/ColourMark';
import { COMPOUND_COLOURS, COMPOUND_FALLBACK, type TyreCompound } from '../../theme/tokens';
import { formatLapTime } from '../../utils/lapTime';
import type { LapDataRecord } from '../../types/telemetry';

/** As many as fit beside the circuit; the data vault has them all. */
const MAX_LAPS = 10;

/**
 * The panel with that many in it, in pixels. It is this tall from the start, or
 * every lap finished would push the page down by a line.
 */
const FULL_HEIGHT = 440;

interface FinishedLapsProps {
    laps: LapDataRecord[];
    driverId: number | null;
    /** The lap the driver is on; only those before it are finished. */
    currentLap: number | null;
}

/**
 * The selected driver's last laps, latest first. Shown where the screen is wide
 * enough to spare a column for it.
 */
const FinishedLaps: React.FC<FinishedLapsProps> = ({ laps, driverId, currentLap }) => {
    const finished = useMemo(
        () =>
            currentLap === null
                ? []
                : laps
                      .filter((lap) => lap.driverNumber === driverId && lap.lapNumber < currentLap)
                      .sort((a, b) => b.lapNumber - a.lapNumber)
                      .slice(0, MAX_LAPS),
        [laps, driverId, currentLap],
    );

    return (
        <Paper
            component="section"
            aria-labelledby="finished-laps-title"
            sx={{ p: 2, height: '100%', minHeight: FULL_HEIGHT }}
        >
            <Typography id="finished-laps-title" variant="h6" component="h2" sx={{ mb: 1 }}>
                Finished laps
            </Typography>
            {finished.length === 0 ? (
                <Typography color="textSecondary">No lap finished yet</Typography>
            ) : (
                <Table size="small" aria-labelledby="finished-laps-title">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ pl: 0 }}>Lap</TableCell>
                            <TableCell>Time</TableCell>
                            <TableCell sx={{ pr: 0 }}>Tyre</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {finished.map((lap) => (
                            <TableRow key={lap.lapNumber}>
                                <TableCell sx={{ pl: 0 }}>{lap.lapNumber || 'Formation'}</TableCell>
                                <TableCell>
                                    {lap.lapDuration
                                        ? formatLapTime(lap.lapDuration, true)
                                        : 'Not timed'}
                                </TableCell>
                                <TableCell sx={{ pr: 0 }}>
                                    {lap.compound ? (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <ColourMark
                                                colour={
                                                    COMPOUND_COLOURS[
                                                        lap.compound as TyreCompound
                                                    ] ?? COMPOUND_FALLBACK
                                                }
                                            />
                                            {lap.compound}
                                        </Box>
                                    ) : (
                                        'Unknown'
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </Paper>
    );
};

export default memo(FinishedLaps);
