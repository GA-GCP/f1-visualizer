import { BottomNavigation, BottomNavigationAction, Box, Button } from '@mui/material';
import React from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { BORDER_SUBTLE, BRAND_RED, FONT_SIZE, FONT_WEIGHT, WASH_HOVER } from '../../theme/tokens';
import { SCREENS } from './screens';
import { TAB_BAR_HEIGHT } from './tabBar';

interface PrimaryNavProps {
    /** The address of a screen, with the session it opens on. */
    linkTo: (path: string) => string;
}

/**
 * The red rule on the current screen's link.
 *
 * One element carries the name at a time, so the browser slides it from the old
 * link to the new one as part of the page's view transition.
 */
const CurrentMark: React.FC<{ edge: 'top' | 'bottom' }> = ({ edge }) => (
    <Box
        component="span"
        aria-hidden="true"
        sx={{
            position: 'absolute',
            [edge]: 0,
            left: 0,
            right: 0,
            height: 2,
            bgcolor: BRAND_RED,
            viewTransitionName: 'nav-indicator',
        }}
    />
);

/** The links in the app bar, from `md` up. */
export const NavLinks: React.FC<PrimaryNavProps> = ({ linkTo }) => {
    const { pathname } = useLocation();
    return (
        <Box component="nav" aria-label="Primary" sx={{ display: 'flex' }}>
            {SCREENS.map(({ path, label, icon }) => {
                const isCurrent = path === pathname;
                return (
                    <Button
                        key={path}
                        component={RouterLink}
                        to={linkTo(path)}
                        // MUI's Button does not set this from RouterLink, so the
                        // current page was indicated by colour alone.
                        aria-current={isCurrent ? 'page' : undefined}
                        startIcon={icon}
                        sx={{
                            mx: 1,
                            color: isCurrent ? 'text.primary' : 'text.secondary',
                            position: 'relative',
                            borderRadius: 0,
                            whiteSpace: 'nowrap',
                            '&:hover': { bgcolor: WASH_HOVER, color: 'text.primary' },
                        }}
                    >
                        {label}
                        {isCurrent && <CurrentMark edge="bottom" />}
                    </Button>
                );
            })}
        </Box>
    );
};

/**
 * The same links below `md`, as labelled tabs along the bottom of the screen,
 * where a thumb reaches them. Last on the page and stuck to the bottom of the
 * screen, so the end of the page comes to rest above them.
 */
export const TabBar: React.FC<PrimaryNavProps> = ({ linkTo }) => {
    const { pathname } = useLocation();
    return (
        <BottomNavigation
            component="nav"
            aria-label="Primary"
            showLabels
            value={pathname}
            sx={{
                position: 'sticky',
                bottom: 0,
                zIndex: 'appBar',
                // The rule above them is part of the height, not on top of it.
                boxSizing: 'border-box',
                height: TAB_BAR_HEIGHT,
                borderTop: `1px solid ${BORDER_SUBTLE}`,
                // Named, as the app bar is, so a page change leaves it in place.
                viewTransitionName: 'tab-bar',
            }}
        >
            {SCREENS.map(({ path, label, icon }) => {
                const isCurrent = path === pathname;
                return (
                    <BottomNavigationAction
                        key={path}
                        component={RouterLink}
                        to={linkTo(path)}
                        value={path}
                        label={
                            <>
                                {label}
                                {isCurrent && <CurrentMark edge="top" />}
                            </>
                        }
                        icon={icon}
                        aria-current={isCurrent ? 'page' : undefined}
                        sx={{
                            position: 'relative',
                            maxWidth: 'none',
                            '&.Mui-selected': { color: 'text.primary' },
                            // One size, current or not: MUI's grows the label.
                            '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected':
                                {
                                    fontSize: FONT_SIZE.xs,
                                    fontWeight: FONT_WEIGHT.label,
                                    whiteSpace: 'nowrap',
                                },
                        }}
                    />
                );
            })}
        </BottomNavigation>
    );
};
