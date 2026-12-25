import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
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
    default: () => <div data-testid="mock-settings-modal">Settings Modal</div>,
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
});
