import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'; // <-- 'act' imported here
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { playSimulation, pauseSimulation, seekSimulation } from '@/api/ingestionApi';
import { deferred } from '@/test/deferred';
import MediaController from '../MediaController';

// Mock the API calls (mockResolvedValue ensures the await inside the component finishes)
vi.mock('../../api/ingestionApi', () => ({
    playSimulation: vi.fn().mockResolvedValue(undefined),
    pauseSimulation: vi.fn().mockResolvedValue(undefined),
    seekSimulation: vi.fn().mockResolvedValue(undefined),
}));

describe('MediaController', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders successfully and defaults to playing state', () => {
        render(<MediaController />);

        expect(screen.getByText('Simulation timeline')).toBeInTheDocument();

        // The accessible name is the contract. The MUI icon's data-testid is an
        // implementation detail MUI does not guarantee, and the assertion below
        // already covers what a user can perceive.
        expect(screen.getByRole('button', { name: /pause simulation/i })).toBeInTheDocument();
    });

    it('shows the selected driver’s lap, and reads it with the position', () => {
        const lap = {
            lapNumber: 12,
            totalLaps: 57,
            isPitOutLap: false,
            compound: 'SOFT',
            prevCompound: 'SOFT',
            isFormationLap: false,
        };
        const { rerender } = render(<MediaController driverCode="VER" currentLap={lap} />);

        expect(screen.getByRole('region', { name: 'Simulation timeline' })).toHaveTextContent(
            'VER, lap 12 of 57',
        );
        expect(screen.getByRole('slider')).toHaveAttribute(
            'aria-valuetext',
            '0%, VER, lap 12 of 57',
        );

        rerender(
            <MediaController
                driverCode="VER"
                currentLap={{ ...lap, lapNumber: 0, isFormationLap: true }}
            />,
        );
        expect(screen.getByText('VER, formation lap')).toBeInTheDocument();

        // Between a seek and the next packet the lap is not known.
        rerender(<MediaController driverCode="VER" currentLap={null} />);
        expect(screen.getByText('VER, no lap yet')).toBeInTheDocument();
        expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '0%');
    });

    it('toggles play/pause and calls the respective API endpoints', async () => {
        render(<MediaController />);
        const toggleBtn = screen.getByRole('button', { name: /pause simulation/i });

        // 1. Wrap the async interaction in act()
        await act(async () => {
            fireEvent.click(toggleBtn);
        });

        expect(pauseSimulation).toHaveBeenCalledTimes(1);
        expect(playSimulation).not.toHaveBeenCalled();

        // 2. WAIT for React to process the async state update!
        // The Pause icon should switch to the Play icon.
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /play simulation/i })).toBeInTheDocument();
        });

        // 3. Wrap the second async interaction in act()
        await act(async () => {
            fireEvent.click(toggleBtn);
        });

        expect(playSimulation).toHaveBeenCalledTimes(1);
        expect(pauseSimulation).toHaveBeenCalledTimes(1);
    });

    it('calls onSeek before seekSimulation to clear stale trace data', async () => {
        const callOrder: string[] = [];
        const onSeek = vi.fn(() => {
            callOrder.push('onSeek');
        });
        vi.mocked(seekSimulation).mockImplementation(async () => {
            callOrder.push('seekSimulation');
        });

        render(<MediaController onSeek={onSeek} />);

        const slider = screen.getByRole('slider');

        // Simulate a committed seek (mouseup after dragging the slider)
        await act(async () => {
            fireEvent.change(slider, { target: { value: 30 } });
            fireEvent.mouseUp(slider);
        });

        // Wait for async handlers to finish
        await waitFor(() => {
            expect(seekSimulation).toHaveBeenCalled();
        });

        expect(onSeek).toHaveBeenCalled();
        expect(callOrder.indexOf('onSeek')).toBeLessThan(callOrder.indexOf('seekSimulation'));
    });

    it('clears the busy state when a request fails, and again when one succeeds', async () => {
        const failing = deferred();
        vi.mocked(pauseSimulation).mockReturnValueOnce(failing.promise);
        render(<MediaController />);
        const toggleBtn = screen.getByRole('button', { name: /pause simulation/i });

        fireEvent.click(toggleBtn);
        expect(toggleBtn).toHaveAttribute('aria-busy', 'true');

        await act(async () => {
            failing.reject(new Error('Network Error'));
        });
        expect(toggleBtn).toHaveAttribute('aria-busy', 'false');
        // The pause never reached the server, so the control still offers it.
        expect(toggleBtn).toHaveAccessibleName(/pause simulation/i);

        // The re-entry guard has let go, so the next press is sent.
        await act(async () => {
            fireEvent.click(toggleBtn);
        });
        expect(pauseSimulation).toHaveBeenCalledTimes(2);
        expect(toggleBtn).toHaveAttribute('aria-busy', 'false');
        expect(toggleBtn).toHaveAccessibleName(/play simulation/i);
    });
});
