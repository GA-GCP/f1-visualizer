import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import LogoutIcon from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';
import { IconButton, ListItemIcon, Menu, MenuItem } from '@mui/material';
import React, { useState } from 'react';

interface AccountMenuProps {
    onOpenPreferences: () => void;
    onLogOut: () => void;
}

/** The app bar's two account controls as one menu, where there is no room for both. */
const AccountMenu: React.FC<AccountMenuProps> = ({ onOpenPreferences, onLogOut }) => {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);

    // Closed in the same update as the choice, so the menu hands the focus back
    // to its button before a dialog takes it, and the dialog returns it there.
    const choose = (action: () => void) => () => {
        setAnchor(null);
        action();
    };

    return (
        <>
            <IconButton
                id="account-button"
                aria-label="Account"
                aria-haspopup="menu"
                aria-expanded={anchor !== null}
                aria-controls={anchor ? 'account-menu' : undefined}
                onClick={(event) => setAnchor(event.currentTarget)}
                sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
            >
                <AccountCircleIcon />
            </IconButton>
            <Menu
                id="account-menu"
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ list: { 'aria-labelledby': 'account-button' } }}
            >
                <MenuItem onClick={choose(onOpenPreferences)}>
                    <ListItemIcon>
                        <SettingsIcon />
                    </ListItemIcon>
                    User preferences
                </MenuItem>
                <MenuItem onClick={choose(onLogOut)}>
                    <ListItemIcon>
                        <LogoutIcon />
                    </ListItemIcon>
                    Log out
                </MenuItem>
            </Menu>
        </>
    );
};

export default AccountMenu;
