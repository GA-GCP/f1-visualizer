import { useAuth0 } from '@auth0/auth0-react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { queryClient } from '../../api/queryClient';
import LayoutMain from '../layout/LayoutMain';
import { FOOTER_NOTE } from '../ui/footerNote';

// Mock useAuth0
vi.mock('@auth0/auth0-react', () => ({
    useAuth0: vi.fn().mockReturnValue({
        logout: vi.fn(),
        isAuthenticated: true,
    }),
}));

// Mock UserSettingsModal to avoid its internal dependencies
vi.mock('../layout/UserSettingsModal', () => ({
    default: ({ open }: { open: boolean }) => (
        <div data-testid="mock-settings-modal" data-open={open} />
    ),
}));

describe('LayoutMain', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders navigation buttons (Live console, Data vault, Head-to-head)', () => {
        render(
            <MemoryRouter initialEntries={['/']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        expect(screen.getByText('Live console')).toBeInTheDocument();
        expect(screen.getByText('Data vault')).toBeInTheDocument();
        expect(screen.getByText('Head-to-head')).toBeInTheDocument();
    });

    it('highlights active route', () => {
        render(
            <MemoryRouter initialEntries={['/historical']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        // The active NavButton gets color: 'white' and a red bottom border
        // The Data vault link points to /historical
        const dataVaultButton = screen.getByText('Data vault').closest('a');
        expect(dataVaultButton).toHaveAttribute('href', '/historical');

        // The Live console link points to /dashboard
        const liveConsoleButton = screen.getByText('Live console').closest('a');
        expect(liveConsoleButton).toHaveAttribute('href', '/dashboard');
    });

    it('carries the chosen session on the links to the two screens that share it', () => {
        render(
            <MemoryRouter initialEntries={['/historical?session=8701']}>
                <LayoutMain />
            </MemoryRouter>,
        );
        const link = (name: string) => screen.getByRole('link', { name });

        expect(link('Live console')).toHaveAttribute('href', '/dashboard?session=8701');
        expect(link('Data vault')).toHaveAttribute('href', '/historical?session=8701');
        expect(link('Data vault')).toHaveAttribute('aria-current', 'page');
        expect(link('Head-to-head')).toHaveAttribute('href', '/versus');

        // A screen with no session of its own does not lose the choice.
        fireEvent.click(link('Head-to-head'));

        expect(link('Head-to-head')).toHaveAttribute('aria-current', 'page');
        expect(link('Live console')).toHaveAttribute('href', '/dashboard?session=8701');
        expect(link('Data vault')).toHaveAttribute('href', '/historical?session=8701');
    });

    it('renders footer text', () => {
        render(
            <MemoryRouter initialEntries={['/']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        expect(screen.getByText(FOOTER_NOTE)).toBeInTheDocument();
    });

    it('renders the app title', () => {
        render(
            <MemoryRouter initialEntries={['/']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        // One text node: the name is clipped away below the sm breakpoint as a
        // whole, never split so that one half of it can show on its own.
        expect(screen.getByText('F1 VISUALIZER')).toBeInTheDocument();
    });

    it('never renders the bare mark as the brand', () => {
        // "F1" on its own is Formula One Licensing's trade mark, not this
        // project's name (see the disclaimer at the end of the README). The
        // app bar once split the wordmark so "VISUALIZER" could be clipped away
        // on phones, which left "F1" as the bar's own text at every width below
        // sm. getByText matches an element's own text nodes, so this is exactly
        // the markup that regression produced.
        render(
            <MemoryRouter initialEntries={['/']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        expect(screen.queryByText(/^F1$/)).not.toBeInTheDocument();
    });

    it('renders the mocked UserSettingsModal', () => {
        render(
            <MemoryRouter initialEntries={['/']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        expect(screen.getByTestId('mock-settings-modal')).toBeInTheDocument();
    });

    it('has the account controls in the bar where there is room', () => {
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <LayoutMain />
            </MemoryRouter>,
        );

        const banner = within(screen.getByRole('banner'));
        expect(banner.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
        expect(banner.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Account' })).not.toBeInTheDocument();
    });

    describe('on a narrow screen', () => {
        beforeEach(() => {
            // Every max-width query matches, as on a phone.
            vi.spyOn(window, 'matchMedia').mockImplementation(
                (query) =>
                    ({
                        matches: query.includes('max-width'),
                        media: query,
                        addEventListener: vi.fn(),
                        removeEventListener: vi.fn(),
                    }) as unknown as MediaQueryList,
            );
        });

        const renderAt = (address: string) =>
            render(
                <MemoryRouter initialEntries={[address]}>
                    <LayoutMain />
                </MemoryRouter>,
            );

        it('has one navigation landmark, after the page and out of the bar', () => {
            renderAt('/historical?session=8701');

            const nav = screen.getByRole('navigation', { name: 'Primary' });
            expect(screen.getByRole('banner')).not.toContainElement(nav);
            expect(
                screen.getByRole('main').compareDocumentPosition(nav) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();

            const links = within(nav).getAllByRole('link');
            expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
                ['Live console', '/dashboard?session=8701'],
                ['Data vault', '/historical?session=8701'],
                ['Head-to-head', '/versus'],
            ]);
            expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
                null,
                'page',
                null,
            ]);
        });

        it('opens the preferences from the account menu, which closes', async () => {
            renderAt('/dashboard');
            expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
            const button = screen.getByRole('button', { name: 'Account' });
            expect(button).toHaveAttribute('aria-expanded', 'false');

            fireEvent.click(button);
            expect(button).toHaveAttribute('aria-expanded', 'true');
            fireEvent.click(screen.getByRole('menuitem', { name: 'User preferences' }));

            expect(screen.getByTestId('mock-settings-modal')).toHaveAttribute('data-open', 'true');
            await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
        });

        it('logs out from the account menu, with nothing left in the cache', () => {
            const logout = vi.fn();
            vi.mocked(useAuth0).mockReturnValue({ logout } as unknown as ReturnType<
                typeof useAuth0
            >);
            queryClient.setQueryData(['someone'], 'theirs');
            renderAt('/dashboard');

            fireEvent.click(screen.getByRole('button', { name: 'Account' }));
            fireEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

            expect(logout).toHaveBeenCalledWith({
                logoutParams: { returnTo: window.location.origin },
            });
            expect(queryClient.getQueryData(['someone'])).toBeUndefined();
        });
    });
});
