import { useAuth0 } from '@auth0/auth0-react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FOOTER_NOTE } from '../../components/ui/footerNote';
import { renderWithProviders } from '../../test/renderWithProviders';
import Landing from '../Landing';

// Mock @auth0/auth0-react
const mockLoginWithRedirect = vi.fn();
vi.mock('@auth0/auth0-react', () => ({
    useAuth0: vi.fn(),
}));

// Mock splash sub-components
vi.mock('../../components/splash/SplashBackground', () => ({
    default: () => <div data-testid="splash-background" />,
}));

describe('Landing', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (useAuth0 as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
            loginWithRedirect: mockLoginWithRedirect,
        });
    });

    it('renders the F1 VISUALIZER title letters', () => {
        renderWithProviders(<Landing />);

        // By heading role. getByText('F') collides with the first 'F' anywhere
        // on the page and says nothing about the title being a title.
        expect(
            screen.getByRole('heading', { level: 1, name: /f1 visualizer/i }),
        ).toBeInTheDocument();
        expect(screen.getByText('V')).toBeInTheDocument();
    });

    it('renders the tagline', () => {
        renderWithProviders(<Landing />);

        expect(screen.getByText('Follow Formula 1 sessions, lap by lap.')).toBeInTheDocument();
    });

    it('renders the sign-in button', () => {
        renderWithProviders(<Landing />);

        expect(screen.getByText('Sign in')).toBeInTheDocument();
    });

    it('carries a deep link through the login round trip', () => {
        // RequiredAuth puts the path the user actually asked for into the
        // navigation state when it bounces them here. Without passing it to
        // Auth0 as appState it is lost across the redirect, and someone who
        // followed a link to /historical lands on the dashboard instead.
        render(
            <MemoryRouter
                initialEntries={[
                    { pathname: '/', state: { returnTo: '/historical?session=9001' } },
                ]}
            >
                <Landing />
            </MemoryRouter>,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

        expect(mockLoginWithRedirect).toHaveBeenCalledWith({
            appState: { returnTo: '/historical?session=9001' },
        });
    });

    it('asks for no particular destination when there is no deep link', () => {
        renderWithProviders(<Landing />);

        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

        expect(mockLoginWithRedirect).toHaveBeenCalledWith(undefined);
    });

    it('calls loginWithRedirect when the sign-in button is clicked', () => {
        renderWithProviders(<Landing />);

        fireEvent.click(screen.getByText('Sign in'));

        expect(mockLoginWithRedirect).toHaveBeenCalledTimes(1);
    });

    it('renders the footer text', () => {
        renderWithProviders(<Landing />);

        expect(screen.getByText(FOOTER_NOTE)).toBeInTheDocument();
    });

    it('shows the console, described, with room kept for it before it loads', () => {
        renderWithProviders(<Landing />);

        const image = screen.getByRole('img', { name: /live console/i });
        const phone = image.closest('picture')?.querySelector('source');
        expect(image.getAttribute('src')).toMatch(/console\.webp$/);
        expect(phone?.getAttribute('srcset')).toMatch(/console-phone\.webp$/);
        for (const sized of [image, phone]) {
            expect(Number(sized?.getAttribute('width'))).toBeGreaterThan(0);
            expect(Number(sized?.getAttribute('height'))).toBeGreaterThan(0);
        }
    });

    it('puts the button ahead of the picture', () => {
        renderWithProviders(<Landing />);

        const button = screen.getByRole('button', { name: 'Sign in' });
        expect(
            button.compareDocumentPosition(screen.getByRole('img')) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('renders the splash background', () => {
        renderWithProviders(<Landing />);

        expect(screen.getByTestId('splash-background')).toBeInTheDocument();
    });
});
