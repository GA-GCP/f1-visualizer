import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useLocation as useRouterLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pauseSimulation, sendIngestionCommand } from '@/api/ingestionApi';
import {
    fetchDrivers,
    fetchSessionDrivers,
    fetchSessionLaps,
    fetchSessions,
} from '@/api/referenceApi';
import { useLocation } from '@/hooks/useLocation';
import { useTelemetry } from '@/hooks/useTelemetry';
import { resetConnectionStatus, setConnectionStatus } from '@/realtime/connectionStatus';
import { renderWithProviders } from '@/test/renderWithProviders';
import type { LapDataRecord, TelemetryPacket } from '@/types/telemetry';
import { useUser } from '../../context/UserContext';
import RaceSimulator from '../RaceSimulator';

// The canvas is CircuitTrace's own business; what the console puts in its place
// before a session starts is not.
vi.mock('../CircuitTrace', () => ({
    default: ({ idle, isSessionActive }: { idle: React.ReactNode; isSessionActive: boolean }) => (
        <div>{!isSessionActive && idle}</div>
    ),
}));

vi.mock('../../hooks/useTelemetry');
vi.mock('../../hooks/useLocation');
vi.mock('../../context/UserContext');
vi.mock('../../api/referenceApi');
vi.mock('../../api/ingestionApi');

const race = (sessionKey: number, year: number, meetingName: string) => ({
    sessionKey,
    sessionName: 'Race',
    meetingName,
    year,
    countryName: meetingName,
});
const BAHRAIN = race(9165, 2025, 'Bahrain Grand Prix');
const AUSTRALIA = race(8801, 2025, 'Australian Grand Prix');

const entry = (driverNumber: number, nameAcronym: string) => ({
    driverNumber,
    nameAcronym,
    broadcastName: `${nameAcronym} DRIVER`,
    teamName: 'Team',
    teamColour: '3671C6',
    countryCode: 'NED',
});
const VER = entry(1, 'VER');
const HAM = entry(44, 'HAM');
const NOR = entry(4, 'NOR');

/** Laps of 90 s from noon, each driver's own. */
const lap = (lapNumber: number, over: Partial<LapDataRecord> = {}): LapDataRecord => ({
    driverNumber: 1,
    lapNumber,
    lapDuration: 90,
    dateStart: new Date(Date.UTC(2025, 0, 1, 12, 0, lapNumber * 90)).toISOString(),
    isPitOutLap: false,
    compound: 'SOFT',
    ...over,
});

/** The moment halfway round a lap. */
const during = (lapNumber: number) =>
    new Date(Date.UTC(2025, 0, 1, 12, 0, lapNumber * 90 + 45)).toISOString();

let deliver: (packet: TelemetryPacket) => void;
const emit = (over: Partial<TelemetryPacket> = {}) =>
    act(() =>
        deliver({
            session_key: 9165,
            meeting_key: 1,
            date: during(1),
            driver_number: 1,
            speed: 280,
            rpm: 10_000,
            gear: 6,
            throttle: 80,
            brake: 0,
            drs: 0,
            ...over,
        }),
    );

const Address = () => <span data-testid="address">{useRouterLocation().search}</span>;
const address = () => screen.getByTestId('address').textContent;

const renderConsole = async (route = '/dashboard') => {
    renderWithProviders(
        <>
            <RaceSimulator />
            <Address />
        </>,
        { route },
    );
    await waitFor(() => expect(startButton()).toBeEnabled());
};

const startButton = () => screen.getByRole('button', { name: 'Start simulation' });
const button = (name: string) => screen.getByRole('button', { name });
const setup = () => screen.queryByRole('heading', { name: 'Choose a session' });
const timeline = () => screen.queryByRole('region', { name: 'Simulation timeline' });
const finishedLaps = () => screen.queryByRole('region', { name: 'Finished laps', hidden: true });

const click = async (element: HTMLElement) => {
    await act(async () => {
        fireEvent.click(element);
    });
};
const choose = async (label: string, option: RegExp) => {
    fireEvent.keyDown(screen.getByLabelText(label), { key: 'ArrowDown' });
    await click(screen.getByRole('option', { name: option }));
};
/** Starts the session offered, and waits for its laps to arrive. */
const start = async () => {
    await click(startButton());
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
};

beforeEach(() => {
    vi.clearAllMocks();
    resetConnectionStatus();
    vi.mocked(useUser).mockReturnValue({
        userProfile: null,
        isLoading: false,
        updatePreferences: vi.fn(),
        error: null,
    });
    vi.mocked(useTelemetry).mockImplementation((callback) => {
        deliver = callback;
        return { isConnected: true };
    });
    vi.mocked(useLocation).mockReturnValue({ isConnected: true });
    vi.mocked(fetchDrivers).mockResolvedValue([]);
    vi.mocked(fetchSessions).mockResolvedValue([BAHRAIN, AUSTRALIA]);
    vi.mocked(fetchSessionDrivers).mockImplementation((sessionKey) =>
        Promise.resolve({
            sessionKey,
            year: 2025,
            drivers: sessionKey === BAHRAIN.sessionKey ? [VER, HAM] : [NOR, HAM],
        }),
    );
    vi.mocked(fetchSessionLaps).mockResolvedValue([lap(0), lap(1), lap(2)]);
    vi.mocked(sendIngestionCommand).mockResolvedValue('started');
    vi.mocked(pauseSimulation).mockResolvedValue();
});

describe('the live feed', () => {
    it('says the feed is reconnecting, not that it is simply lost', async () => {
        // The banner used to claim a reconnect was under way regardless of what
        // the client was actually doing, and appeared for 'idle' too.
        setConnectionStatus('reconnecting');
        await renderConsole();
        await start();

        // By role: the status beside the title says 'Reconnecting' too.
        expect(await screen.findByRole('alert')).toHaveTextContent(/reconnecting/i);
    });

    it('offers a retry once the breaker has opened', async () => {
        setConnectionStatus('circuit-open');
        await renderConsole();
        await start();

        expect(
            await screen.findByText(/feed is unavailable after repeated failures/i),
        ).toBeInTheDocument();
        expect(button('Retry')).toBeInTheDocument();
    });

    it('shows no failure banner while the feed is merely connecting', async () => {
        // Both chips used to show a red OFF for the first seconds of every load,
        // before any attempt had had the chance to fail.
        setConnectionStatus('connecting');
        await renderConsole();
        await start();

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

describe('the console’s setup', () => {
    it('is all there is until a session starts', async () => {
        await renderConsole();

        expect(setup()).toBeInTheDocument();
        expect(timeline()).not.toBeInTheDocument();
        expect(finishedLaps()).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Change session' })).not.toBeInTheDocument();
    });

    it('opens on the session in the address', async () => {
        await renderConsole('/dashboard?session=8801');

        expect(screen.getByLabelText('Session')).toHaveValue('Australian Grand Prix, Race');
    });

    it('folds to one line that names the session once it runs', async () => {
        await renderConsole();
        await start();

        await waitFor(() => expect(setup()).not.toBeInTheDocument());
        expect(screen.getByText('2025 Bahrain Grand Prix')).toBeInTheDocument();
        expect(button('Change session')).toHaveAttribute('aria-expanded', 'false');
        // The session that runs is the one a link or the data vault opens.
        expect(address()).toBe('?session=9165');
    });

    it('comes back to the session that runs when a change is given up', async () => {
        await renderConsole();
        await start();

        await click(button('Change session'));
        expect(button('Change session')).toHaveAttribute('aria-expanded', 'true');
        await choose('Session', /australian/i);
        expect(address()).toBe('?session=8801');
        expect(screen.getByText('2025 Bahrain Grand Prix')).toBeInTheDocument();

        await click(button('Change session'));

        expect(address()).toBe('?session=9165');
        await waitFor(() => expect(setup()).not.toBeInTheDocument());
        expect(timeline()).toBeInTheDocument();
    });

    it('starts another session in place of the one that runs', async () => {
        await renderConsole();
        await start();
        emit();
        await click(button('Pause simulation'));

        await click(button('Change session'));
        await choose('Session', /australian/i);
        await start();

        expect(sendIngestionCommand).toHaveBeenLastCalledWith({
            mode: 'SIMULATION',
            sessionKey: 8801,
        });
        expect(fetchSessionLaps).toHaveBeenLastCalledWith(8801, expect.any(AbortSignal));
        expect(screen.getByText('2025 Australian Grand Prix')).toBeInTheDocument();
        await waitFor(() => expect(setup()).not.toBeInTheDocument());
        // A new replay plays, whatever the last one was doing.
        expect(button('Pause simulation')).toBeInTheDocument();
        expect(screen.queryByText('280')).not.toBeInTheDocument();
    });

    it('keeps the running session on screen when another cannot be started', async () => {
        await renderConsole();
        await start();
        await click(button('Change session'));
        await choose('Session', /australian/i);
        vi.mocked(sendIngestionCommand).mockRejectedValueOnce(new Error('Network Error'));
        await click(startButton());

        expect(await screen.findByRole('alert')).toHaveTextContent(/could not be started/i);
        expect(screen.getByText('2025 Bahrain Grand Prix')).toBeInTheDocument();
        expect(timeline()).toBeInTheDocument();
    });

    it('returns when the simulation is cancelled, and takes the focus', async () => {
        await renderConsole();
        expect(setup()).not.toHaveFocus();
        await start();

        await click(button('Cancel simulation'));

        expect(pauseSimulation).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(setup()).toHaveFocus());
        await waitFor(() => expect(timeline()).not.toBeInTheDocument());
        expect(finishedLaps()).not.toBeInTheDocument();
    });
});

describe('the driver followed', () => {
    it('stays the same from one session to the next, if they race in both', async () => {
        await renderConsole();
        await waitFor(() => expect(screen.getByLabelText('Driver')).toHaveValue('VER VER DRIVER'));

        await choose('Driver', /HAM/);
        await choose('Session', /australian/i);

        await waitFor(() =>
            expect(fetchSessionDrivers).toHaveBeenLastCalledWith(8801, expect.any(AbortSignal)),
        );
        await waitFor(() => expect(screen.getByLabelText('Driver')).toHaveValue('HAM HAM DRIVER'));
    });

    it('is the first on the roster when the one chosen is not in it', async () => {
        await renderConsole();
        await waitFor(() => expect(screen.getByLabelText('Driver')).toHaveValue('VER VER DRIVER'));

        await choose('Session', /australian/i);

        await waitFor(() => expect(screen.getByLabelText('Driver')).toHaveValue('NOR NOR DRIVER'));
    });
});

describe('the lap', () => {
    it('is the same in the telemetry, on the timeline and in the finished laps', async () => {
        await renderConsole();
        await start();
        emit({ date: during(2) });

        expect(screen.getByText(/^Lap 2/)).toHaveTextContent('Lap 2/2');
        expect(timeline()).toHaveTextContent('VER, lap 2 of 2');
        const rows = within(finishedLaps()!).getAllByRole('row', { hidden: true });
        // The header, lap 1 and the formation lap.
        expect(rows).toHaveLength(3);
        expect(rows[1]).toHaveTextContent('1:30.000');
    });

    it('is named when it is the formation lap', async () => {
        await renderConsole();
        await start();
        emit({ date: during(0) });

        expect(screen.getByText('Formation lap')).toBeInTheDocument();
        expect(timeline()).toHaveTextContent('VER, formation lap');
    });

    it('comes with the pit exit and the change of tyre', async () => {
        vi.mocked(fetchSessionLaps).mockResolvedValue([
            lap(1),
            lap(2, { isPitOutLap: true, compound: 'HARD' }),
        ]);
        await renderConsole();
        await start();
        emit({ date: during(2) });

        expect(screen.getByText('Pit out')).toBeInTheDocument();
        expect(screen.getByText('SOFT → HARD')).toBeInTheDocument();
    });

    it('goes with the readout on a seek, until the next packet', async () => {
        await renderConsole();
        await start();
        emit({ date: during(2) });
        expect(screen.getByText('280')).toBeInTheDocument();

        await act(async () => {
            fireEvent.change(screen.getByRole('slider'), { target: { value: 40 } });
        });

        expect(screen.queryByText('280')).not.toBeInTheDocument();
        expect(screen.queryByText(/^Lap 2/)).not.toBeInTheDocument();
        expect(timeline()).toHaveTextContent('VER, no lap yet');
        expect(within(finishedLaps()!).queryByRole('table', { hidden: true })).toBeNull();
    });

    it('is not one driver’s under another’s name', async () => {
        await renderConsole();
        await start();
        emit({ date: during(2) });

        await choose('Driver', /HAM/);

        expect(timeline()).toHaveTextContent('HAM, no lap yet');
    });
});
