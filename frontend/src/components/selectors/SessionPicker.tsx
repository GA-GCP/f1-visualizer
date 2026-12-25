import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import React, { useMemo } from 'react';
import type { RaceSession } from '@/api/referenceApi';

interface SessionPickerProps {
    /** Every session on offer, in the order to list them. */
    sessions: RaceSession[];
    value: RaceSession | null;
    onChange: (session: RaceSession) => void;
    loading?: boolean;
    size?: 'small' | 'medium';
}

/**
 * Season, then session. The season is read from the session picked rather than
 * held beside it, so the two fields cannot disagree; choosing another season
 * picks its first session.
 */
const SessionPicker: React.FC<SessionPickerProps> = ({
    sessions,
    value,
    onChange,
    loading = false,
    size = 'medium',
}) => {
    const seasons = useMemo(() => [...new Set(sessions.map((s) => s.year))], [sessions]);
    const ofSeason = useMemo(
        () => sessions.filter((s) => s.year === value?.year),
        [sessions, value?.year],
    );
    const isEmpty = sessions.length === 0;

    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '120px minmax(0, 1fr)' },
                gap: 2,
                width: '100%',
            }}
        >
            <Autocomplete
                size={size}
                options={seasons}
                loading={loading}
                getOptionLabel={String}
                value={value?.year ?? null}
                onChange={(_, season) => {
                    const first = sessions.find((s) => s.year === season);
                    if (first) onChange(first);
                }}
                disabled={isEmpty}
                disableClearable={!isEmpty}
                renderInput={(params) => <TextField {...params} label="Season" />}
            />
            <Autocomplete
                size={size}
                options={ofSeason}
                loading={loading}
                getOptionLabel={(option) => `${option.meetingName}, ${option.sessionName}`}
                isOptionEqualToValue={(option, other) => option.sessionKey === other.sessionKey}
                value={value}
                onChange={(_, session) => {
                    if (session) onChange(session);
                }}
                disabled={isEmpty}
                // Clearing it chose the first session again, and the button took
                // the width the session's name needs.
                disableClearable={!isEmpty}
                renderOption={(props, option) => (
                    <Box component="li" {...props} key={option.sessionKey}>
                        <Box>
                            <Typography variant="body1">{option.meetingName}</Typography>
                            <Typography variant="caption" color="textSecondary">
                                {option.sessionName}
                            </Typography>
                        </Box>
                    </Box>
                )}
                renderInput={(params) => <TextField {...params} label="Session" />}
            />
        </Box>
    );
};

export default SessionPicker;
