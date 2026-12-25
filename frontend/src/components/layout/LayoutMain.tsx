import { useAuth0 } from '@auth0/auth0-react';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import LogoutIcon from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';
import SpeedIcon from '@mui/icons-material/Speed';
import StorageIcon from '@mui/icons-material/Storage';
import {
    Box,
    AppBar,
    GlobalStyles,
    Toolbar,
    Typography,
    Container,
    Button,
    IconButton,
    Tooltip,
} from '@mui/material';
import React, { Suspense, useRef, useState, ViewTransition } from 'react';
import { Link as RouterLink, Outlet, useLocation } from 'react-router-dom';
import { queryClient } from '../../api/queryClient';
import { routeTransitionStyles } from '../../theme/routeTransition';
import {
    BRAND_RED,
    FONT_WEIGHT,
    LETTER_SPACING,
    WASH_HOVER,
    WORDMARK_GRADIENT,
} from '../../theme/tokens';
import ErrorBoundary from '../ErrorBoundary';
import { FOOTER_NOTE } from '../ui/footerNote';
import RouteFallback from '../ui/RouteFallback';
import { useRouteScroll } from './useRouteScroll';
import UserSettingsModal from './UserSettingsModal';
import type { Breakpoint, SxProps, Theme } from '@mui/material';

/**
 * Visually hidden below `from`, in flow at and above it.
 *
 * One element, hidden visually rather than removed, so the text is in the DOM
 * and read by assistive technology at every width — rendering it twice, once
 * per breakpoint, would have put two copies in the accessibility tree. Nowrap
 * throughout: a 1px box must not reflow its text into a stack of lines, and
 * nothing this wraps — a nav label, the wordmark — may wrap once shown.
 */
const visuallyHiddenBelow = (from: Breakpoint): SxProps<Theme> => ({
    position: { xs: 'absolute', [from]: 'static' },
    width: { xs: '1px', [from]: 'auto' },
    height: { xs: '1px', [from]: 'auto' },
    overflow: { xs: 'hidden', [from]: 'visible' },
    clipPath: { xs: 'inset(50%)', [from]: 'none' },
    whiteSpace: 'nowrap',
});

/** The screens that show the session in `?session=` (see useSelectedSession). */
const SESSION_SCREENS = ['/dashboard', '/historical'];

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
    const showsSession = SESSION_SCREENS.includes(pathname);
    if (showsSession && current !== lastSearch) setLastSearch(current);

    return (path) => path + (showsSession ? current : lastSearch);
}

const LayoutMain: React.FC = () => {
    const location = useLocation();
    const sessionLink = useSessionLink();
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
            <AppBar position="sticky" sx={{ viewTransitionName: 'app-bar' }}>
                <Container maxWidth="xl">
                    <Toolbar disableGutters sx={{ height: 64 }}>
                        <SpeedIcon sx={{ mr: 1, color: 'primary.main', width: 32, height: 32 }} />
                        {/* Below sm the brand is the icon alone. The bar also
                            holds three 44px nav targets and two icon buttons,
                            which leaves the wordmark 126px on a 412px phone and
                            34px at the 320px reflow width; the name is 137px at
                            h5, xs is one rule for every phone, and at 320px no
                            legible size fits. So the name is shown whole or not
                            at all: "F1" by itself is Formula One Licensing's
                            mark, not this project's name — see the disclaimer at
                            the end of the README — and is never displayed on its
                            own. Hidden rather than removed, so the banner still
                            reads "F1 VISUALIZER" to assistive technology; the div
                            stays in flow as the spacer between brand and nav. */}
                        <Typography
                            variant="h5"
                            component="div"
                            sx={{
                                flexGrow: 1,
                                fontWeight: FONT_WEIGHT.strong,
                                fontStyle: 'italic',
                                letterSpacing: LETTER_SPACING.tight,
                                background: WORDMARK_GRADIENT,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            <Box component="span" sx={visuallyHiddenBelow('sm')}>
                                F1 VISUALIZER
                            </Box>
                        </Typography>

                        {/* The links lived in generic elements, so there was no
                            navigation landmark to jump to and no indication of
                            which one was current. */}
                        <Box component="nav" aria-label="Primary" sx={{ display: 'flex' }}>
                            <NavButton
                                to={sessionLink('/dashboard')}
                                label="Live console"
                                icon={<SpeedIcon />}
                                currentPath={location.pathname}
                            />
                            <NavButton
                                to={sessionLink('/historical')}
                                label="Data vault"
                                icon={<StorageIcon />}
                                currentPath={location.pathname}
                            />
                            <NavButton
                                to="/versus"
                                label="Head-to-head"
                                icon={<CompareArrowsIcon />}
                                currentPath={location.pathname}
                            />
                        </Box>

                        <Tooltip title="User preferences">
                            <IconButton
                                onClick={() => setIsSettingsOpen(true)}
                                aria-label="User preferences"
                                sx={{
                                    ml: { xs: 0, sm: 2 },
                                    color: 'text.secondary',
                                    '&:hover': { color: 'text.primary' },
                                }}
                            >
                                <SettingsIcon />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Log out">
                            <IconButton
                                onClick={handleLogout}
                                aria-label="Log out"
                                sx={{
                                    ml: { xs: 0, sm: 2 },
                                    color: 'text.secondary',
                                    '&:hover': { color: 'text.primary' },
                                }}
                            >
                                <LogoutIcon />
                            </IconButton>
                        </Tooltip>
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
        </Box>
    );
};

// Helper component for consistent nav buttons
const NavButton = ({
    to,
    label,
    icon,
    currentPath,
}: {
    to: string;
    label: string;
    icon: React.ReactNode;
    currentPath: string;
}) => {
    const isActive = currentPath === to.split('?')[0];
    return (
        <Button
            component={RouterLink}
            to={to}
            // MUI's Button does not set this from RouterLink, so the current
            // page was indicated by colour alone.
            aria-current={isActive ? 'page' : undefined}
            startIcon={icon}
            sx={{
                // No gaps at all below sm: with the two icon buttons also flush,
                // the bar fits the 320px reflow width with 44px targets intact.
                mx: { xs: 0, sm: 0.25, md: 1 },
                minWidth: { xs: 44, md: 64 },
                '& .MuiButton-startIcon': { mr: { xs: 0, md: 1 }, ml: 0 },
                color: isActive ? 'white' : 'text.secondary',
                position: 'relative',
                borderRadius: 0,
                '&:hover': {
                    bgcolor: WASH_HOVER,
                    color: 'white',
                },
            }}
        >
            {/* Icon-only below md: three labelled buttons plus the brand and two
                icon buttons overflowed a 375px bar. Hidden, not removed, so the
                button keeps the same accessible name at every width. */}
            <Box component="span" sx={visuallyHiddenBelow('md')}>
                {label}
            </Box>
            {/* One element carries the name at a time, so the browser slides
                it from the old link to the new one as part of the page's view
                transition — no layout projection needed. */}
            {isActive && (
                <Box
                    component="span"
                    aria-hidden="true"
                    sx={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: 2,
                        bgcolor: BRAND_RED,
                        viewTransitionName: 'nav-indicator',
                    }}
                />
            )}
        </Button>
    );
};

export default LayoutMain;
