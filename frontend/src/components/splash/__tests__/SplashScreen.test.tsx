import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { forgetSplash, isSplashSeen } from '../splashPreference';
import SplashScreen from '../SplashScreen';

// Mock sub-components to isolate SplashScreen logic
vi.mock('../SplashBackground', () => ({
    default: () => <div data-testid="splash-background" />,
}));

vi.mock('../SplashCircuit', () => ({
    default: () => <div data-testid="splash-circuit" />,
}));

const sequence = vi.fn<(onComplete: () => void, options: unknown) => void>();
vi.mock('../useSplashSequence', () => ({
    useSplashSequence: (onComplete: () => void, options: unknown) => sequence(onComplete, options),
}));

describe('SplashScreen', () => {
    beforeEach(() => {
        forgetSplash();
        sequence.mockClear();
    });

    it('renders the F1 VISUALIZER title letters', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0.5} />);

        // The letters are rendered individually, but the container is what
        // carries the accessible name. Single-character queries collide with
        // the first matching character anywhere on the page.
        expect(screen.getByRole('status', { name: /loading f1 visualizer/i })).toBeInTheDocument();
    });

    it('renders SplashBackground sub-component', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0.5} />);

        expect(screen.getByTestId('splash-background')).toBeInTheDocument();
    });

    it('renders the circuit', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0.5} />);

        expect(screen.getByTestId('splash-circuit')).toBeInTheDocument();
    });

    it('has role="status" for accessibility', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0.5} />);

        expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('passes readiness through to the sequence, so it can end when the app is ready', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0.75} />);

        expect(sequence).toHaveBeenLastCalledWith(
            expect.any(Function),
            expect.objectContaining({ readiness: 0.75 }),
        );
    });

    it('offers a skip control that ends the sequence', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={0} />);
        expect(sequence).toHaveBeenLastCalledWith(
            expect.any(Function),
            expect.objectContaining({ skipped: false }),
        );

        fireEvent.click(screen.getByRole('button', { name: /skip intro/i }));

        expect(sequence).toHaveBeenLastCalledWith(
            expect.any(Function),
            expect.objectContaining({ skipped: true }),
        );
    });

    it('is remembered as seen once it ends, and not before', () => {
        const onComplete = vi.fn();
        render(<SplashScreen onComplete={onComplete} readiness={1} />);
        expect(isSplashSeen()).toBe(false);

        const [end] = sequence.mock.lastCall ?? [];
        end?.();

        // The next sign-in on this device goes straight to the app.
        expect(isSplashSeen()).toBe(true);
        expect(onComplete).toHaveBeenCalled();
    });

    it('surfaces prefetch failures instead of swallowing them', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={1} failures={['drivers']} />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/could not preload drivers/i);
    });

    it('shows no failure notice when startup is healthy', () => {
        render(<SplashScreen onComplete={vi.fn()} readiness={1} />);

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
