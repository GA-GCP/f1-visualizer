import StopIcon from '@mui/icons-material/Stop';
import { Box, Button, Typography } from '@mui/material';
import React, { useEffect, useRef } from 'react';

interface SessionSummaryProps {
    /** The session that is running, such as "2025 Bahrain Grand Prix". */
    name: string;
    /** Whether the picker that Change opens is open. */
    isChanging: boolean;
    onChange: () => void;
    onCancel: () => void;
}

/**
 * The rest of a button's label, where the header has room for it. The button's
 * accessible name has it at every width.
 */
const WhereWide: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' }, whiteSpace: 'pre' }}>
        {children}
    </Box>
);

/** The setup, folded to one line while a session runs. */
const SessionSummary: React.FC<SessionSummaryProps> = ({
    name,
    isChanging,
    onChange,
    onCancel,
}) => {
    // Start is gone by the time this shows, and the focus with it; without this
    // a keyboard user would be back at the top of the page.
    const changeRef = useRef<HTMLButtonElement>(null);
    useEffect(() => changeRef.current?.focus(), []);

    return (
        // One line: a long name wraps within it before a button drops below.
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" component="p" sx={{ mr: 0.5, minWidth: 0 }}>
                {name}
            </Typography>
            <Button
                ref={changeRef}
                variant="outlined"
                color="secondary"
                aria-label="Change session"
                aria-expanded={isChanging}
                onClick={onChange}
                sx={{ flexShrink: 0 }}
            >
                Change
                <WhereWide> session</WhereWide>
            </Button>
            <Button
                variant="outlined"
                color="error"
                aria-label="Cancel simulation"
                startIcon={<StopIcon />}
                onClick={onCancel}
                sx={{ flexShrink: 0 }}
            >
                Cancel
                <WhereWide> simulation</WhereWide>
            </Button>
        </Box>
    );
};

export default SessionSummary;
