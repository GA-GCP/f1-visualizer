import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Box, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import React from 'react';
import { type ConnectionStatus, describeConnectionStatus } from '../../realtime/connectionStatus';

/** A feed that was up, or should be, and is not. */
const DROPPED: readonly ConnectionStatus[] = [
    'reconnecting',
    'auth-rejected',
    'circuit-open',
    'offline',
];

/** The dot's or the edge's colour, as a palette entry. */
function statusColour(status: ConnectionStatus): string {
    switch (status) {
        case 'connected':
            return 'success.main';
        case 'connecting':
        case 'reconnecting':
            return 'warning.main';
        case 'idle':
            return 'text.disabled';
        case 'auth-rejected':
        case 'circuit-open':
        case 'offline':
            return 'error.main';
    }
}

/**
 * The live feed's state: a dot and a word while all is well, and a bordered
 * warning once it drops. A working feed is what a reader expects, so it takes no
 * attention; it used to be a glowing green chip, the brightest thing on the page.
 *
 * `role="status"`, so a change is announced once, after "Live feed:", which a
 * sighted reader gets from the place it stands.
 */
const FeedStatus: React.FC<{ status: ConnectionStatus }> = ({ status }) => {
    const dropped = DROPPED.includes(status);
    const colour = statusColour(status);
    return (
        <Box
            role="status"
            aria-live="polite"
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                border: '1px solid',
                borderColor: dropped ? colour : 'transparent',
                borderRadius: 1,
                px: dropped ? 1.5 : 0,
                py: 0.5,
            }}
        >
            {dropped ? (
                <WarningAmberRoundedIcon
                    aria-hidden="true"
                    fontSize="small"
                    sx={{ color: colour }}
                />
            ) : (
                <Box
                    aria-hidden="true"
                    sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: colour }}
                />
            )}
            <Typography
                variant={dropped ? 'subtitle2' : 'body2'}
                component="span"
                color={dropped ? 'textPrimary' : 'textSecondary'}
            >
                <Box component="span" sx={visuallyHidden}>
                    Live feed:{' '}
                </Box>
                {describeConnectionStatus(status)}
            </Typography>
        </Box>
    );
};

export default FeedStatus;
