import { useAuth0 } from '@auth0/auth0-react';
import LogoutIcon from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';
import SpeedIcon from '@mui/icons-material/Speed';
import {
    Box,
    AppBar,
    GlobalStyles,
    Toolbar,
    Typography,
    Container,
    IconButton,
    Tooltip,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import React, { Suspense, useRef, useState, ViewTransition } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { queryClient } from '../../api/queryClient';
import { routeTransitionStyles } from '../../theme/routeTransition';
import { FONT_WEIGHT, LETTER_SPACING, WORDMARK_GRADIENT } from '../../theme/tokens';
import ErrorBoundary from '../ErrorBoundary';
import { FOOTER_NOTE } from '../ui/footerNote';
import RouteFallback from '../ui/RouteFallback';
import AccountMenu from './AccountMenu';
import { NavLinks, TabBar } from './PrimaryNav';
import { SCREENS } from './screens';
import { TAB_BAR_HEIGHT, TAB_BAR_INSET } from './tabBar';
import { useRouteScroll } from './useRouteScroll';
import UserSettingsModal from './UserSettingsModal';
import type { Interpolation, Theme } from '@mui/material';

/** Keeps what the tabs cover out of the way of everything held to the bottom. */
const tabBarStyles = (theme: Theme): Interpolation<Theme> => ({
    html: {
        [theme.breakpoints.down('md')]: { '--f1v-tab-bar': `${TAB_BAR_HEIGHT}px` },
        // Focus moving down the page stops above the tabs, and above the
        // console's timeline where there is one, not under them.
        scrollPaddingBottom: `calc(${TAB_BAR_INSET} + var(--f1v-dock, 0px))`,
    },
});

/**
 * The address of a screen that shows a session, with the one last chosen, so
 * the choice made on one is there on the other. A screen with none of its own
 * leaves it as it was.
 */
function useSessionLink(): (path: string) => string {
    const { pathname, search } = useLocation();
    const [lastSearch, setLastSearch] = useState('');

    const session = new URLSearchParams(search).get('session');
    const current = session ? `?${new URLSearchParams({ session }).toString()}` : '';
    const showsSession = SCREENS.some((screen) => screen.path === pathname && screen.hasSession);
    if (showsSession && current !== lastSearch) setLastSearch(current);

    return (path) => {
        const { hasSession } = SCREENS.find((screen) => screen.path === path) ?? {};
        if (!hasSession) return path;
        return path + (showsSession ? current : lastSearch);
    };
}

const barButton = {
    ml: 2,
    color: 'text.secondary',
    '&:hover': { color: 'text.primary' },
} as const;

const LayoutMain: React.FC = () => {
    const location = useLocation();
    const linkTo = useSessionLink();
    // Three labelled links, the wordmark and two buttons do not fit below this.
    const isNarrow = useMediaQuery(useTheme().breakpoints.down('md'));
    const { logout } = useAuth0();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    // A new page starts at the top, Back returns to where the user was, and
    // focus moves to the content landmark (see useRouteScroll).
    const mainRef = useRef<HTMLElement>(null);
    useRouteScroll(mainRef);

    const handleLogout = () => {
        // Drop every cached response first: signing in as someone else on the
        // same machine must not read the previous user's data.
        queryClient.clear();
        // logout() returns a promise and then navigates the document away;
        // there is nothing to await and nowhere for a rejection to surface.
        void logout({ logoutParams: { returnTo: window.location.origin } });
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
            <GlobalStyles styles={routeTransitionStyles} />
            <GlobalStyles styles={tabBarStyles} />

            {/* Keyboard users otherwise tab through the whole nav on every page.
                Visually hidden until focused. */}
            <Box
                component="a"
                href="#main"
                sx={{
                    position: 'absolute',
                    left: -9999,
                    top: 8,
                    zIndex: 2000,
                    px: 2,
                    py: 1,
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    borderRadius: 1,
                    '&:focus': { left: 8 },
                }}
            >
                Skip to content
            </Box>

            {/* 1. The "Broadcast Ticker" (Header) */}
            {/* Named so a page change leaves it in place, above the page
                snapshots, rather than fading it with the page. */}
            <AppBar
                position="sticky"
                sx={({ breakpoints }) => ({
                    viewTransitionName: 'app-bar',
                    // On a phone held sideways only the tabs stay on screen.
                    [breakpoints.down('md')]: {
                        '@media (max-height: 500px)': { position: 'static' },
                    },
                })}
            >
                <Container maxWidth="xl">
                    <Toolbar disableGutters sx={{ height: { xs: 56, md: 64 } }}>
                        <SpeedIcon sx={{ mr: 1, color: 'primary.main', width: 32, height: 32 }} />
                        {/* The name whole, at every width: "F1" by itself is
                            Formula One Licensing's mark, not this project's name
                            (see the disclaimer at the end of the README), and is
                            never displayed on its own. */}
                        <Typography
                            variant="h5"
                            component="div"
                            sx={{
                                flexGrow: 1,
                                fontWeight: FONT_WEIGHT.strong,
                                fontStyle: 'italic',
                                letterSpacing: LETTER_SPACING.tight,
                                whiteSpace: 'nowrap',
                                background: WORDMARK_GRADIENT,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            F1 VISUALIZER
                        </Typography>

                        {isNarrow ? (
                            <AccountMenu
                                onOpenPreferences={() => setIsSettingsOpen(true)}
                                onLogOut={handleLogout}
                            />
                        ) : (
                            <>
                                <NavLinks linkTo={linkTo} />
                                <Tooltip title="User preferences">
                                    <IconButton
                                        onClick={() => setIsSettingsOpen(true)}
                                        aria-label="User preferences"
                                        sx={barButton}
                                    >
                                        <SettingsIcon />
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title="Log out">
                                    <IconButton
                                        onClick={handleLogout}
                                        aria-label="Log out"
                                        sx={barButton}
                                    >
                                        <LogoutIcon />
                                    </IconButton>
                                </Tooltip>
                            </>
                        )}
                    </Toolbar>
                </Container>
            </AppBar>

            <UserSettingsModal open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

            {/* 2. Content Area */}
            <Container
                component="main"
                id="main"
                ref={mainRef}
                // Programmatically focusable, but not a tab stop of its own.
                tabIndex={-1}
                maxWidth="xl"
                sx={{ flexGrow: 1, py: 4, position: 'relative', zIndex: 1, outline: 'none' }}
            >
                {/* The Suspense boundary sits outside the keyed page, so it is
                    already showing content when a navigation arrives. A page
                    chunk that is still loading then holds the outgoing page on
                    screen — React keeps revealed content during a transition —
                    instead of swapping it for the spinner and cutting to the
                    page once it lands. Only the first page of a visit, which
                    has nothing to hold, shows the fallback.

                    The page itself is keyed on the path: a new path exits one
                    <ViewTransition> and enters another, which is what the route
                    animation in theme/routeTransition.ts runs on. A change of
                    search params alone keeps the key, and `default="none"`
                    keeps that from animating — choosing a session or a driver
                    is not a page change.

                    The error boundary is keyed too, so a page crash loses the
                    page and not the whole shell, and navigating away clears it. */}
                <Suspense fallback={<RouteFallback />}>
                    <ViewTransition
                        key={location.pathname}
                        enter="route-enter"
                        exit="route-exit"
                        default="none"
                    >
                        <div>
                            <ErrorBoundary key={location.pathname}>
                                <Outlet />
                            </ErrorBoundary>
                        </div>
                    </ViewTransition>
                </Suspense>
            </Container>

            {/* 3. Footer */}
            <Box component="footer" sx={{ py: 3, textAlign: 'center' }}>
                <Typography variant="caption" color="textDisabled">
                    {FOOTER_NOTE}
                </Typography>
            </Box>

            {isNarrow && <TabBar linkTo={linkTo} />}
        </Box>
    );
};

export default LayoutMain;
