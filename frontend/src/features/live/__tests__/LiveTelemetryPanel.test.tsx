import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import LiveTelemetryPanel from '../LiveTelemetryPanel';
import type { DriverProfile } from '../../../api/referenceApi';
import type { TelemetryPacket, LapDataRecord } from '../../../types/telemetry';

let emit: (packet: TelemetryPacket) => void = () => {};
let connected = true;
vi.mock('../../../hooks/useTelemetry', () => ({
    useTelemetry: (cb: (packet: TelemetryPacket) => void) => {
        emit = cb;
        return { isConnected: connected };
    },
}));

const driver = { id: 1, code: 'VER', teamColor: '#123456' } as DriverProfile;
const session = { key: 500, mode: 'SIMULATION' };

const packet = (over: Partial<TelemetryPacket> = {}): TelemetryPacket => ({
    session_key: 500,
    meeting_key: 1,
    date: '2024-05-01T12:01:30Z',
    driver_number: 1,
    speed: 300,
    rpm: 11000,
    gear: 7,
    throttle: 100,
    brake: 0,
    drs: 0,
    ...over,
});

const laps: LapDataRecord[] = [
    { driverNumber: 1, lapNumber: 1, dateStart: '2024-05-01T12:00:00Z', compound: 'SOFT' },
    { driverNumber: 1, lapNumber: 2, dateStart: '2024-05-01T12:01:00Z', compound: 'MEDIUM' },
];

/** Reads a metric by its <dt> label, so values are never confused with each other. */
const metric = (label: string) => screen.getByText(label).nextElementSibling?.textContent ?? '';

type PanelProps = React.ComponentProps<typeof LiveTelemetryPanel>;

const panel = (over: Partial<PanelProps> = {}) => (
    <LiveTelemetryPanel
        selectedDriver={driver}
        activeSession={session}
        sessionLaps={laps}
        resetKey={0}
        currentLap={null}
        onLapChange={vi.fn()}
        onFirstPacket={vi.fn()}
        {...over}
    />
);

const renderPanel = (over?: Partial<PanelProps>) => render(panel(over));

describe('LiveTelemetryPanel', () => {
    let now = 0;

    beforeEach(() => {
        now = 10_000;
        connected = true;
        vi.spyOn(performance, 'now').mockImplementation(() => now);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('prompts for a session before anything is running', () => {
        renderPanel({ activeSession: null });

        expect(screen.getByText(/start a session to see/i)).toBeInTheDocument();
    });

    it('names the driver it is waiting on', () => {
        renderPanel();

        expect(screen.getByText(/waiting for data from VER/i)).toBeInTheDocument();
    });

    it('renders the readout when a packet for the selected driver arrives', () => {
        renderPanel();

        act(() => emit(packet()));

        expect(screen.getByText('300')).toBeInTheDocument();
        expect(metric('RPM')).toBe('11000');
        expect(metric('Gear')).toBe('7');
    });

    it('keeps room for the readout before there is one, without showing it', () => {
        renderPanel();
        expect(screen.getByText('km/h')).not.toBeVisible();

        act(() => emit(packet()));

        expect(screen.getByText('km/h')).toBeVisible();
        expect(screen.queryByText(/waiting for data/i)).not.toBeInTheDocument();
    });

    it('wears the team colour only while a car is sending', () => {
        renderPanel();
        expect(screen.queryByTestId('team-edge')).not.toBeInTheDocument();

        act(() => emit(packet()));

        expect(screen.getByTestId('team-edge')).toBeInTheDocument();
    });

    it('ignores packets for other drivers and other sessions', () => {
        renderPanel();

        act(() => emit(packet({ driver_number: 44, speed: 111 })));
        act(() => emit(packet({ session_key: 999, speed: 222 })));

        expect(screen.queryByText('111')).not.toBeInTheDocument();
        expect(screen.queryByText('222')).not.toBeInTheDocument();
        expect(screen.getByText(/waiting for data/i)).toBeInTheDocument();
    });

    it('commits at about 10 Hz rather than on every frame', () => {
        renderPanel();

        act(() => emit(packet({ speed: 300 })));
        expect(screen.getByText('300')).toBeInTheDocument();

        // Same frame budget: a person cannot read this fast, and re-rendering
        // here used to reconcile the whole dashboard.
        now += 20;
        act(() => emit(packet({ speed: 301 })));
        expect(screen.queryByText('301')).not.toBeInTheDocument();
        expect(screen.getByText('300')).toBeInTheDocument();

        now += 120;
        act(() => emit(packet({ speed: 302 })));
        expect(screen.getByText('302')).toBeInTheDocument();
    });

    it('commits a gear change immediately, without waiting for the interval', () => {
        renderPanel();

        act(() => emit(packet({ gear: 7 })));
        now += 10;
        act(() => emit(packet({ gear: 6, speed: 280 })));

        expect(metric('Gear')).toBe('6');
        expect(screen.getByText('280')).toBeInTheDocument();
    });

    it('commits the brake going on immediately', () => {
        renderPanel();

        act(() => emit(packet({ brake: 0, throttle: 100 })));
        expect(metric('Brake')).toBe('0%');

        now += 10;
        act(() => emit(packet({ brake: 90, throttle: 0, speed: 250 })));

        expect(metric('Brake')).toBe('90%');
        expect(metric('Throttle')).toBe('0%');
    });

    it('reports the lap a packet belongs to, once per lap', () => {
        const onLapChange = vi.fn();
        const { rerender } = renderPanel({ onLapChange });

        act(() => emit(packet({ date: '2024-05-01T12:00:30Z' })));
        now += 200;
        act(() => emit(packet({ date: '2024-05-01T12:00:31Z' })));
        expect(onLapChange).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ lapNumber: 1, totalLaps: 2, compound: 'SOFT' }),
        );

        now += 200;
        act(() => emit(packet({ date: '2024-05-01T12:01:30Z' })));
        expect(onLapChange).toHaveBeenCalledTimes(2);
        expect(onLapChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ lapNumber: 2, prevCompound: 'SOFT' }),
        );

        // A seek within the lap: whoever holds it has let it go, so it is new again.
        rerender(panel({ onLapChange, resetKey: 1 }));
        now += 200;
        act(() => emit(packet({ date: '2024-05-01T12:01:40Z' })));
        expect(onLapChange).toHaveBeenCalledTimes(3);
    });

    it.each([
        ['with its tyre', 'MEDIUM', 'MEDIUM'],
        // In one chip: with a second for the new tyre, a pit stop's took three
        // rows on a phone and moved the numbers under them.
        ['with a change of tyre', 'SOFT', 'SOFT → MEDIUM'],
    ])('shows the lap it is given, %s', (_, prevCompound, label) => {
        renderPanel({
            currentLap: {
                lapNumber: 2,
                totalLaps: 57,
                isPitOutLap: false,
                compound: 'MEDIUM',
                prevCompound,
                isFormationLap: false,
            },
        });
        act(() => emit(packet()));

        expect(screen.getByText(/Lap 2/)).toHaveTextContent('Lap 2/57');
        expect(screen.getByText(/MEDIUM/)).toHaveTextContent(label);
    });

    it('clears the readout when another driver is selected', () => {
        const { rerender } = renderPanel();
        act(() => emit(packet({ speed: 300 })));

        const other = { id: 44, code: 'HAM', teamColor: '#654321' } as DriverProfile;
        rerender(panel({ selectedDriver: other }));

        // The speed was the other car's, and one that has retired sends no more.
        expect(screen.queryByText('300')).not.toBeInTheDocument();
        expect(screen.getByText(/waiting for data from HAM/i)).toBeInTheDocument();
    });

    it('announces the first packet once per reset, not once per packet', () => {
        const onFirstPacket = vi.fn();
        renderPanel({ onFirstPacket });

        act(() => emit(packet()));
        now += 200;
        act(() => emit(packet({ speed: 305 })));

        expect(onFirstPacket).toHaveBeenCalledTimes(1);
    });

    it('clears the readout when the reset key changes', () => {
        const { rerender } = renderPanel();

        act(() => emit(packet({ speed: 300 })));
        expect(screen.getByText('300')).toBeInTheDocument();

        rerender(panel({ resetKey: 1 }));

        expect(screen.queryByText('300')).not.toBeInTheDocument();
        expect(screen.getByText(/waiting for data/i)).toBeInTheDocument();
    });
});
