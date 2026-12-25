import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    Typography,
    CircularProgress,
    Alert,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { queries } from '../../api/queries';
import { useUser } from '../../context/UserContext';
import { createLogger } from '../../lib/logger';
import { BORDER_SUBTLE } from '../../theme/tokens';
import DriverSelector from '../selectors/DriverSelector';
import type { DriverProfile } from '../../api/referenceApi';

const log = createLogger('settings');

interface UserSettingsModalProps {
    open: boolean;
    onClose: () => void;
}

const UserSettingsModal: React.FC<UserSettingsModalProps> = ({ open, onClose }) => {
    const theme = useTheme();
    const isSmallScreen = useMediaQuery(theme.breakpoints.down('sm'));
    const { userProfile, updatePreferences } = useUser();
    /** Only what the user picked in this dialog; the default is derived below. */
    const [chosenDriver, setChosenDriver] = useState<DriverProfile | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Cached across opens now: reopening the dialog no longer refetches, and the
    // spinner only appears the first time.
    const driversQuery = useQuery({ ...queries.drivers(), enabled: open });
    const drivers = driversQuery.data ?? null;
    const isLoading = open && driversQuery.isPending;

    // Derived rather than seeded by an effect: the saved favourite is the
    // default until the user picks something else in this dialog.
    const savedFavourite = userProfile?.preferences?.favoriteDriver;
    const selectedDriver = chosenDriver ?? drivers?.find((d) => d.code === savedFavourite) ?? null;

    const handleSave = async () => {
        setIsSaving(true);
        setErrorMsg(null);
        try {
            await updatePreferences({
                ...userProfile?.preferences,
                favoriteDriver: selectedDriver?.code || undefined,
            });
            onClose();
        } catch (e) {
            log.error('Failed to save preferences', e);
            setErrorMsg('Failed to save preferences. Please try again.');
        }
        // Not in a `finally`, which React Compiler cannot compile. The catch
        // handles every failure, so this runs either way.
        setIsSaving(false);
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            // Edge to edge below `sm`, where a centred panel would leave too
            // little width for a driver's name.
            fullScreen={isSmallScreen}
            fullWidth
            maxWidth="xs"
        >
            <DialogTitle sx={{ borderBottom: `1px solid ${BORDER_SUBTLE}`, pb: 2 }}>
                User preferences
            </DialogTitle>
            <DialogContent sx={{ pt: 3 }}>
                {errorMsg && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {errorMsg}
                    </Alert>
                )}
                {isLoading ? (
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            py: 6,
                        }}
                    >
                        <CircularProgress size={40} />
                    </Box>
                ) : (
                    <Box sx={{ mt: 2 }}>
                        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                            The live console opens on this driver.
                        </Typography>
                        <DriverSelector
                            label="Default driver"
                            options={drivers ?? []}
                            value={selectedDriver}
                            onChange={setChosenDriver}
                        />
                    </Box>
                )}
            </DialogContent>
            <DialogActions sx={{ borderTop: `1px solid ${BORDER_SUBTLE}` }}>
                <Button onClick={onClose} color="inherit">
                    Cancel
                </Button>
                <Button
                    onClick={() => void handleSave()}
                    variant="contained"
                    color="primary"
                    disabled={isSaving || isLoading}
                >
                    {isSaving ? 'Saving' : 'Save preferences'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default UserSettingsModal;
