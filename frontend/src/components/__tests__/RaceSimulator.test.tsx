import { screen, act, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchDrivers, fetchSessionLaps } from '@/api/referenceApi';
import { useLocation } from '@/hooks/useLocation';
import { useTelemetry } from '@/hooks/useTelemetry';
import { setConnectionStatus, resetConnectionStatus } from '@/realtime/connectionStatus';
import { renderWithProviders } from '@/test/renderWithProviders';
import type { TelemetryPacket } from '@/types/telemetry';
import { useUser } from '../../context/UserContext';
import RaceSimulator from '../RaceSimulator';

const mockRaceSession = {
    sessionKey: 9165,
    sessionName: 'Race',
    meetingName: 'Bahrain Grand Prix',
    year: 2024,
    countryName: 'Bahrain',
};

// Mock child components to isolate the container logic
vi.mock('../CircuitTrace', () => ({ default: () => <div data-testid="circuit-trace" /> }));
vi.mock('../selectors/SessionControlPanel', () => ({
    default: ({
        onStreamStarted,
    }: {
        onStreamStarted: (key: number, mode: string, session: typeof mockRaceSession) => void;
    }) => (
        <button onClick={() => onStreamStarted(9165, 'SIMULATION', mockRaceSession)}>
            Start Mock Stream
        </button>
    ),
}));
// Expose onSeek so tests can trigger it to simulate a seek
let capturedOnSeek: (() => void) | undefined;
vi.mock('../MediaController', () => ({
    default: ({ onSeek }: { onSeek?: () => void }) => {
        capturedOnSeek = onSeek;
        return <div data-testid="media-controller" />;
    },
}));

// Mock hooks
vi.mock('../../hooks/useTelemetry');
vi.mock('../../hooks/useLocation');
vi.mock('../../context/UserContext');
vi.mock('../../api/referenceApi');

describe('RaceSimulator', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        resetConnectionStatus();
        vi.mocked(useUser).mockReturnValue({
            userProfile: null,
            isLoading: false,
            updatePreferences: vi.fn(),
            error: null,
        });
        vi.mocked(fetchDrivers).mockResolvedValue([]);
        vi.mocked(fetchSessionLaps).mockResolvedValue([]);
    });

    it('says the feed is reconnecting, not that it is simply lost', async () => {
        // The banner used to claim a reconnect was under way regardless of what
        // the client was actually doing, and appeared for 'idle' too.
        setConnectionStatus('reconnecting');

        renderWithProviders(<RaceSimulator />);
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });

        // By role: 'Reconnecting' appears in the status beside the title too, so the text
        // query matched two elements once the update was flushed inside act.
        // It passed before only because that status had not re-rendered yet — the
        // assertion was not checking the banner at all.
        expect(await screen.findByRole('alert')).toHaveTextContent(/reconnecting/i);
    });

    it('offers a retry once the breaker has opened', async () => {
        setConnectionStatus('circuit-open');

        renderWithProviders(<RaceSimulator />);
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });

        expect(
            await screen.findByText(/feed is unavailable after repeated failures/i),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    });

    it('shows no failure banner while the feed is merely connecting', async () => {
        // Both chips used to show a red OFF for the first seconds of every load,
        // before any attempt had had the chance to fail.
        setConnectionStatus('connecting');

        renderWithProviders(<RaceSimulator />);
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });

        await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });

    it('renders the brake value when telemetry is active', async () => {
        const mockTelemetry: TelemetryPacket = {
            session_key: 9165,
            meeting_key: 1,
            date: '2024-01-01',
            driver_number: 1,
            speed: 310,
            rpm: 11500,
            gear: 7,
            throttle: 100,
            brake: 0,
            drs: 1,
        };

        // Capture the latest telemetry callback on each render
        let telemetryCallback: ((data: TelemetryPacket) => void) | undefined;
        vi.mocked(useTelemetry).mockImplementation((cb) => {
            telemetryCallback = cb;
            return { isConnected: true };
        });
        vi.mocked(useLocation).mockReturnValue({ isConnected: true });
        vi.mocked(fetchDrivers).mockResolvedValue([
            {
                id: 1,
                code: 'VER',
                name: 'Max Verstappen',
                team: 'Red Bull',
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
            },
        ]);

        renderWithProviders(<RaceSimulator />);

        // Wait for drivers to load so selectedDriver is populated in the closure
        await waitFor(() => {
            expect(fetchDrivers).toHaveBeenCalled();
        });
        // Allow the async fetchDrivers resolution + re-render to complete
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        // Start stream (sets activeSession)
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });

        // Now trigger telemetry callback — the latest callback has the correct closures
        act(() => {
            telemetryCallback?.(mockTelemetry);
        });

        // Assert brake value (DRS removed for v1.0)
        expect(await screen.findByText('0%')).toBeInTheDocument();
    });

    it('displays lap counter when lap data is available', async () => {
        vi.mocked(fetchSessionLaps).mockResolvedValue([
            {
                driverNumber: 1,
                lapNumber: 0,
                dateStart: '2024-01-01T00:00:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
            {
                driverNumber: 1,
                lapNumber: 1,
                dateStart: '2024-01-01T00:02:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
            {
                driverNumber: 1,
                lapNumber: 2,
                dateStart: '2024-01-01T00:03:30Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
        ]);

        let telemetryCallback: ((data: TelemetryPacket) => void) | undefined;
        vi.mocked(useTelemetry).mockImplementation((cb) => {
            telemetryCallback = cb;
            return { isConnected: true };
        });
        vi.mocked(useLocation).mockReturnValue({ isConnected: true });
        vi.mocked(fetchDrivers).mockResolvedValue([
            {
                id: 1,
                code: 'VER',
                name: 'Max Verstappen',
                team: 'Red Bull',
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
            },
        ]);

        renderWithProviders(<RaceSimulator />);

        await waitFor(() => {
            expect(fetchDrivers).toHaveBeenCalled();
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });

        // Allow fetchSessionLaps to resolve
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        // Trigger telemetry at a time during lap 1
        act(() => {
            telemetryCallback?.({
                session_key: 9165,
                meeting_key: 1,
                date: '2024-01-01T00:02:30.000Z',
                driver_number: 1,
                speed: 300,
                rpm: 11000,
                gear: 7,
                throttle: 100,
                brake: 0,
                drs: 0,
            });
        });

        expect(await screen.findByText(/Lap 1/)).toBeInTheDocument();
    });

    it('shows the formation lap badge when lap number is 0', async () => {
        vi.mocked(fetchSessionLaps).mockResolvedValue([
            {
                driverNumber: 1,
                lapNumber: 0,
                dateStart: '2024-01-01T00:00:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
            {
                driverNumber: 1,
                lapNumber: 1,
                dateStart: '2024-01-01T00:02:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
        ]);

        let telemetryCallback: ((data: TelemetryPacket) => void) | undefined;
        vi.mocked(useTelemetry).mockImplementation((cb) => {
            telemetryCallback = cb;
            return { isConnected: true };
        });
        vi.mocked(useLocation).mockReturnValue({ isConnected: true });
        vi.mocked(fetchDrivers).mockResolvedValue([
            {
                id: 1,
                code: 'VER',
                name: 'Max Verstappen',
                team: 'Red Bull',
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
            },
        ]);

        renderWithProviders(<RaceSimulator />);

        await waitFor(() => {
            expect(fetchDrivers).toHaveBeenCalled();
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        act(() => {
            telemetryCallback?.({
                session_key: 9165,
                meeting_key: 1,
                date: '2024-01-01T00:01:00.000Z',
                driver_number: 1,
                speed: 200,
                rpm: 9000,
                gear: 5,
                throttle: 60,
                brake: 0,
                drs: 0,
            });
        });

        expect(await screen.findByText('Formation lap')).toBeInTheDocument();
    });

    it('clears telemetry and lap state on seek to prevent stale data', async () => {
        vi.mocked(fetchSessionLaps).mockResolvedValue([
            {
                driverNumber: 1,
                lapNumber: 1,
                dateStart: '2024-01-01T00:02:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
            {
                driverNumber: 1,
                lapNumber: 2,
                dateStart: '2024-01-01T00:03:30Z',
                isPitOutLap: false,
                compound: 'MEDIUM',
            },
        ]);

        let telemetryCallback: ((data: TelemetryPacket) => void) | undefined;
        vi.mocked(useTelemetry).mockImplementation((cb) => {
            telemetryCallback = cb;
            return { isConnected: true };
        });
        vi.mocked(useLocation).mockReturnValue({ isConnected: true });
        vi.mocked(fetchDrivers).mockResolvedValue([
            {
                id: 1,
                code: 'VER',
                name: 'Max Verstappen',
                team: 'Red Bull',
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
            },
        ]);

        renderWithProviders(<RaceSimulator />);

        await waitFor(() => {
            expect(fetchDrivers).toHaveBeenCalled();
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        // Send telemetry to populate lap and tire data
        act(() => {
            telemetryCallback?.({
                session_key: 9165,
                meeting_key: 1,
                date: '2024-01-01T00:03:45.000Z',
                driver_number: 1,
                speed: 280,
                rpm: 10000,
                gear: 6,
                throttle: 80,
                brake: 0,
                drs: 0,
            });
        });

        // Verify lap and speed are visible before seek
        expect(await screen.findByText(/Lap 2/)).toBeInTheDocument();
        expect(await screen.findByText(/280/)).toBeInTheDocument();

        // Simulate a seek — should clear telemetry and lap state
        act(() => {
            capturedOnSeek?.();
        });

        // After seek, telemetry section should show "waiting" message
        await waitFor(() => {
            expect(screen.queryByText(/Lap 2/)).not.toBeInTheDocument();
            expect(screen.queryByText(/280/)).not.toBeInTheDocument();
        });
    });

    it('shows the pit out badge and compound change chip', async () => {
        vi.mocked(fetchSessionLaps).mockResolvedValue([
            {
                driverNumber: 1,
                lapNumber: 1,
                dateStart: '2024-01-01T00:02:00Z',
                isPitOutLap: false,
                compound: 'SOFT',
            },
            {
                driverNumber: 1,
                lapNumber: 2,
                dateStart: '2024-01-01T00:03:30Z',
                isPitOutLap: true,
                compound: 'HARD',
            },
        ]);

        let telemetryCallback: ((data: TelemetryPacket) => void) | undefined;
        vi.mocked(useTelemetry).mockImplementation((cb) => {
            telemetryCallback = cb;
            return { isConnected: true };
        });
        vi.mocked(useLocation).mockReturnValue({ isConnected: true });
        vi.mocked(fetchDrivers).mockResolvedValue([
            {
                id: 1,
                code: 'VER',
                name: 'Max Verstappen',
                team: 'Red Bull',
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
            },
        ]);

        renderWithProviders(<RaceSimulator />);

        await waitFor(() => {
            expect(fetchDrivers).toHaveBeenCalled();
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });
        await act(async () => {
            fireEvent.click(screen.getByText('Start Mock Stream'));
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        act(() => {
            telemetryCallback?.({
                session_key: 9165,
                meeting_key: 1,
                date: '2024-01-01T00:03:45.000Z',
                driver_number: 1,
                speed: 280,
                rpm: 10000,
                gear: 6,
                throttle: 80,
                brake: 0,
                drs: 0,
            });
        });

        expect(await screen.findByText('Pit out')).toBeInTheDocument();
        expect(await screen.findByText(/SOFT.*HARD/)).toBeInTheDocument();
    });
});
