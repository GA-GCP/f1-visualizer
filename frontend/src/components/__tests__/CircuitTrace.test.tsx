import { render, screen, act, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { DriverProfile } from '@/api/referenceApi';
import type { LocationPacket } from '@/types/telemetry';
import CircuitTrace from '../CircuitTrace';

// No d3 mock needed: projection is affine constants from utils/circuitProjection.

// Mock the overlay to isolate CircuitTrace logic
vi.mock('../CircuitTraceLoadingOverlay', () => ({
    default: ({
        year,
        meetingName,
        driverCode,
    }: {
        year: number;
        meetingName: string;
        driverCode: string;
    }) => (
        <div data-testid="loading-overlay">
            {year} {meetingName} {driverCode}
        </div>
    ),
}));

/** Helper: creates a mutable ref pre-loaded with packets */
function makeQueueRef(packets: LocationPacket[] = []): React.RefObject<LocationPacket[]> {
    return { current: [...packets] };
}

/** Default props shared across all tests */
const defaultOverlayProps = {
    isSessionActive: true,
    isInitializing: false,
    sessionMeta: null,
    driverCode: null,
};

/**
 * Lets real frames run, then returns.
 *
 * Most waiting in this file is `waitFor` on the observable outcome, which
 * retries and so cannot flake on a slow runner. These three cases cannot be:
 * they assert that *no further* painting happened, and there is no outcome to
 * wait for when the expected result is that nothing occurs. A fixed window is
 * the right tool there, and naming it stops the next reader converting it to a
 * `waitFor` that would pass vacuously.
 */
const letFramesRun = (ms: number) =>
    act(async () => {
        await new Promise((r) => setTimeout(r, ms));
    });

describe('CircuitTrace', () => {
    let mockCtx: Record<string, ReturnType<typeof vi.fn> | number | string>;

    const mockDriver: DriverProfile = {
        id: 1,
        code: 'VER',
        name: 'Max Verstappen',
        team: 'Red Bull Racing',
        teamColor: '#3671C6',
        stats: {
            speed: 99,
            consistency: 95,
            aggression: 98,
            tireMgmt: 92,
            experience: 85,
            wins: 54,
            podiums: 98,
            totalPoints: 2586,
            bestChampionshipFinish: 1,
            totalRaces: 185,
            teamsDrivenFor: ['Red Bull Racing'],
        },
    };

    const SESSION_KEY = 9165;

    const mockLocation: LocationPacket = {
        session_key: SESSION_KEY,
        meeting_key: 1,
        date: '2024-01-01',
        driver_number: 1,
        x: 100,
        y: 200,
        z: 0,
    };

    /** Enough of a lap for the camera to frame: an oval, all the way round. */
    const lap = (driverNumber = 1, points = 40): LocationPacket[] =>
        Array.from({ length: points }, (_, i) => {
            const t = (i / points) * Math.PI * 2;
            return {
                ...mockLocation,
                driver_number: driverNumber,
                x: 1000 * Math.cos(t),
                y: 600 * Math.sin(t),
            };
        });

    beforeEach(() => {
        vi.clearAllMocks();

        mockCtx = {
            beginPath: vi.fn(),
            moveTo: vi.fn(),
            lineTo: vi.fn(),
            stroke: vi.fn(),
            arc: vi.fn(),
            fill: vi.fn(),
            clearRect: vi.fn(),
            // The canvas is sized in device pixels and drawn in CSS pixels, and
            // completed segments are cached on an offscreen layer that is
            // blitted each frame.
            setTransform: vi.fn(),
            drawImage: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            fillText: vi.fn(),
            strokeStyle: '',
            fillStyle: '',
            lineWidth: 1,
            lineJoin: 'miter',
            lineCap: 'butt',
            shadowBlur: 0,
            shadowColor: '',
            font: '',
            textBaseline: '',
        };

        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            mockCtx as unknown as CanvasRenderingContext2D,
        );

        // Mock requestAnimationFrame to run one frame synchronously then stop
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
            return setTimeout(() => cb(0), 16) as unknown as number;
        });

        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            clearTimeout(id);
        });
    });

    it('clears canvas on each render frame', async () => {
        const queueRef = makeQueueRef([mockLocation]);
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                {...defaultOverlayProps}
            />,
        );

        await waitFor(() => {
            expect(mockCtx.clearRect).toHaveBeenCalled();
        });
    });

    it('draws selected driver trace using their team color', async () => {
        const queueRef = makeQueueRef(lap());

        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                {...defaultOverlayProps}
            />,
        );

        await waitFor(() => {
            expect(mockCtx.beginPath).toHaveBeenCalled();
            expect(mockCtx.moveTo).toHaveBeenCalled();
            expect(mockCtx.lineTo).toHaveBeenCalled();
            expect(mockCtx.stroke).toHaveBeenCalled();
        });
    });

    it('draws ghost traces for non-selected drivers', async () => {
        const queueRef = makeQueueRef([...lap(), ...lap(44)]);

        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                {...defaultOverlayProps}
            />,
        );

        await waitFor(() => {
            expect(mockCtx.beginPath).toHaveBeenCalled();
            expect(mockCtx.stroke).toHaveBeenCalled();
        });
    });

    it('says when no driver is selected', () => {
        const queueRef = makeQueueRef();
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={null}
                sessionKey={null}
                resetKey={0}
                {...defaultOverlayProps}
            />,
        );

        expect(screen.getByText('No driver selected')).toBeInTheDocument();
    });

    it('handles empty queue gracefully', async () => {
        const queueRef = makeQueueRef();
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                {...defaultOverlayProps}
            />,
        );

        expect(screen.getByText('Circuit trace')).toBeInTheDocument();
        expect(screen.getByText('Waiting for positions from VER')).toBeInTheDocument();

        await waitFor(() => {
            expect(mockCtx.clearRect).toHaveBeenCalled();
        });
    });

    it('holds what it is given until a session starts, and names no driver', () => {
        const queueRef = makeQueueRef();
        const trace = (over: Partial<React.ComponentProps<typeof CircuitTrace>>) => (
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={null}
                resetKey={0}
                isSessionActive={false}
                isInitializing={false}
                sessionMeta={null}
                driverCode="VER"
                idle={<button>Start</button>}
                {...over}
            />
        );
        const { rerender } = render(trace({}));
        const caption = document.getElementById('circuit-trace-caption');

        expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
        expect(caption).toHaveTextContent('The cars are drawn here once a session starts');
        // The canvas is described by the caption, and its own text says no more.
        expect(screen.getByRole('img')).not.toHaveTextContent('VER');

        rerender(
            trace({
                isSessionActive: true,
                isInitializing: true,
                sessionKey: SESSION_KEY,
                sessionMeta: { year: 2024, meetingName: 'Bahrain Grand Prix' },
            }),
        );
        expect(caption).toHaveTextContent('Waiting for positions from VER');
        // The same element throughout: aria-describedby points to it.
        expect(document.getElementById('circuit-trace-caption')).toBe(caption);
    });

    it('renders loading overlay when session is initializing', () => {
        const queueRef = makeQueueRef();
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                isSessionActive={true}
                isInitializing={true}
                sessionMeta={{ year: 2024, meetingName: 'Bahrain Grand Prix' }}
                driverCode="VER"
            />,
        );

        expect(screen.getByTestId('loading-overlay')).toBeInTheDocument();
        expect(screen.getByText(/2024 Bahrain Grand Prix VER/)).toBeInTheDocument();
    });

    it('renders no overlay when session is active and loaded', async () => {
        const queueRef = makeQueueRef(lap());
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                isSessionActive={true}
                isInitializing={false}
                sessionMeta={{ year: 2024, meetingName: 'Bahrain Grand Prix' }}
                driverCode="VER"
            />,
        );

        await waitFor(() => {
            expect(screen.queryByTestId('loading-overlay')).not.toBeInTheDocument();
        });
    });

    it('names the driver it follows once the circuit is framed', async () => {
        const queueRef = makeQueueRef(lap());
        render(
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={0}
                isSessionActive={true}
                isInitializing={false}
                sessionMeta={{ year: 2024, meetingName: 'Bahrain Grand Prix' }}
                driverCode="VER"
            />,
        );

        expect(await screen.findByText('Following VER')).toBeInTheDocument();
    });

    describe('camera', () => {
        const meta = { year: 2024, meetingName: 'Bahrain Grand Prix' };
        const trace = (queueRef: React.RefObject<LocationPacket[]>, resetKey = 0) => (
            <CircuitTrace
                locationQueueRef={queueRef}
                selectedDriver={mockDriver}
                sessionKey={SESSION_KEY}
                resetKey={resetKey}
                isSessionActive={true}
                isInitializing={false}
                sessionMeta={meta}
                driverCode="VER"
            />
        );
        const paints = () => (mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length;

        it('keeps the loading overlay, and draws nothing, until the circuit has a shape', async () => {
            // The first points are a straight line, whatever the circuit: drawn,
            // they were a corner-to-corner diagonal that rescaled as more came.
            const straight = Array.from({ length: 60 }, (_, i) => ({
                ...mockLocation,
                x: i * 10,
                y: i * 0.5,
            }));
            const queueRef = makeQueueRef(straight);
            render(trace(queueRef));

            await letFramesRun(60);
            expect(queueRef.current).toHaveLength(0);
            expect(screen.getByTestId('loading-overlay')).toBeInTheDocument();
            expect(mockCtx.stroke).not.toHaveBeenCalled();
            expect(mockCtx.arc).not.toHaveBeenCalled();

            // The track turns.
            queueRef.current.push({ ...mockLocation, x: 600, y: 300 });
            await waitFor(() => {
                expect(screen.queryByTestId('loading-overlay')).not.toBeInTheDocument();
            });
            expect(mockCtx.stroke).toHaveBeenCalled();
        });

        it('frames on another car when the selected one is parked', async () => {
            // A retired driver never moves, so waiting for theirs alone would
            // hold the overlay over a race in progress.
            const parked = Array.from({ length: 40 }, () => mockLocation);
            render(trace(makeQueueRef([...parked, ...lap(44)])));

            await waitFor(() => {
                expect(screen.queryByTestId('loading-overlay')).not.toBeInTheDocument();
            });
            expect(mockCtx.stroke).toHaveBeenCalled();
        });

        it('holds its frame through a seek, which is on the same circuit', async () => {
            const queueRef = makeQueueRef(lap());
            const { rerender } = render(trace(queueRef));
            await waitFor(() => expect(mockCtx.stroke).toHaveBeenCalled());

            rerender(trace(queueRef, 1));
            await letFramesRun(60);
            (mockCtx.stroke as ReturnType<typeof vi.fn>).mockClear();
            queueRef.current.push(...lap().slice(0, 2));

            await waitFor(() => expect(mockCtx.stroke).toHaveBeenCalled());
            expect(screen.queryByTestId('loading-overlay')).not.toBeInTheDocument();
        });

        it('eases to a wider circuit over several frames, then stops painting', async () => {
            const queueRef = makeQueueRef(lap());
            render(trace(queueRef));
            await waitFor(() => expect(mockCtx.stroke).toHaveBeenCalled());
            await letFramesRun(60);

            const before = paints();
            queueRef.current.push({ ...mockLocation, x: 3000, y: 0 });
            await waitFor(() => expect(paints()).toBeGreaterThan(before + 3));

            await letFramesRun(1200);
            const settled = paints();
            await letFramesRun(100);
            expect(paints()).toBe(settled);
        });
    });

    describe('render-loop economy', () => {
        it('skips frames with no new packets instead of redrawing the world', async () => {
            // The loop used to clearRect and re-stroke every point of every
            // driver 60 times a second whether or not anything had changed.
            const queueRef = makeQueueRef([mockLocation]);
            render(
                <CircuitTrace
                    locationQueueRef={queueRef}
                    selectedDriver={mockDriver}
                    sessionKey={SESSION_KEY}
                    resetKey={0}
                    {...defaultOverlayProps}
                />,
            );

            await letFramesRun(50);
            const paintsAfterData = (mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls
                .length;
            expect(paintsAfterData).toBeGreaterThan(0);

            // Several more frames, queue empty.
            await waitFor(() => {
                expect((mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
                    paintsAfterData,
                );
            });
        });

        it('repaints once new packets arrive', async () => {
            const queueRef = makeQueueRef([mockLocation]);
            render(
                <CircuitTrace
                    locationQueueRef={queueRef}
                    selectedDriver={mockDriver}
                    sessionKey={SESSION_KEY}
                    resetKey={0}
                    {...defaultOverlayProps}
                />,
            );

            await letFramesRun(50);
            const before = (mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length;

            queueRef.current.push({ ...mockLocation, x: 300, y: 400 });
            await waitFor(() => {
                expect(
                    (mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length,
                ).toBeGreaterThan(before);
            });
        });

        it('runs no animation loop while no session is active', async () => {
            const queueRef = makeQueueRef([mockLocation]);
            render(
                <CircuitTrace
                    locationQueueRef={queueRef}
                    selectedDriver={mockDriver}
                    sessionKey={SESSION_KEY}
                    resetKey={0}
                    {...defaultOverlayProps}
                    isSessionActive={false}
                />,
            );

            await letFramesRun(100);

            // One clear to blank the canvas, and nothing drawn thereafter.
            expect(mockCtx.stroke).not.toHaveBeenCalled();
            expect((mockCtx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);
        });
    });

    describe('devicePixelRatio', () => {
        it('sizes the backing store in device pixels and draws in CSS pixels', async () => {
            // Without this the backing store matched the CSS width, so on a 2x
            // display every canvas pixel was stretched over four device pixels.
            vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
            vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
                width: 400,
                height: 250,
                top: 0,
                left: 0,
                right: 400,
                bottom: 250,
                x: 0,
                y: 0,
                toJSON: () => ({}),
            });

            const queueRef = makeQueueRef();
            const { container } = render(
                <CircuitTrace
                    locationQueueRef={queueRef}
                    selectedDriver={mockDriver}
                    sessionKey={SESSION_KEY}
                    resetKey={0}
                    {...defaultOverlayProps}
                />,
            );

            await waitFor(() => {
                const canvas = container.querySelector('canvas')!;
                expect(canvas.width).toBe(800); // 400 CSS px x dpr 2
                expect(canvas.height).toBe(500); // 400 / 1.6 = 250, x 2
                expect(canvas.style.width).toBe('400px');
                expect(mockCtx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
            });
        });
    });
});
