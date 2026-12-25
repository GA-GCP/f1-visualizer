import { screen, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchDrivers, fetchDriverStats } from '@/api/referenceApi';
import { renderWithProviders } from '@/test/renderWithProviders';
import VersusMode from '../../pages/VersusMode';

// Mock the reference API
vi.mock('../../api/referenceApi', () => ({
    fetchDrivers: vi.fn(),
    fetchDriverStats: vi.fn(),
    fetchSessions: vi.fn(),
    fetchSessionLaps: vi.fn(),
    fetchSessionDrivers: vi.fn(),
}));

/** The page stores its selection in the URL, so it needs router context. */
const renderAt = (route: string) => renderWithProviders(<VersusMode />, { route });

describe('VersusMode Page', () => {
    const mockDrivers = [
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
        {
            id: 16,
            code: 'LEC',
            name: 'Charles Leclerc',
            team: 'Ferrari',
            teamColor: '#E80020',
            stats: {
                speed: 96,
                consistency: 88,
                aggression: 90,
                tireMgmt: 85,
                experience: 80,
                wins: 5,
                podiums: 30,
                totalPoints: 1200,
                bestChampionshipFinish: 2,
                totalRaces: 130,
                teamsDrivenFor: ['Ferrari', 'Sauber'],
            },
        },
        {
            id: 44,
            code: 'HAM',
            name: 'Lewis Hamilton',
            team: 'Ferrari',
            teamColor: '#E80020',
            stats: {
                speed: 95,
                consistency: 94,
                aggression: 88,
                tireMgmt: 96,
                experience: 99,
                wins: 105,
                podiums: 202,
                totalPoints: 4800,
                bestChampionshipFinish: 1,
                totalRaces: 350,
                teamsDrivenFor: ['McLaren', 'Mercedes', 'Ferrari'],
            },
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(fetchDrivers).mockResolvedValue(mockDrivers);

        // FIX: Dynamically return the correct stats based on the driver ID requested
        vi.mocked(fetchDriverStats).mockImplementation(async (id: number) => {
            const driver = mockDrivers.find((d) => d.id === id);
            return driver ? driver.stats : mockDrivers[0].stats;
        });
    });

    it('shows loading state initially, then renders comparison engine when data arrives', async () => {
        renderAt('/');

        expect(screen.getByRole('status')).toHaveTextContent('Loading the comparison');
        expect(screen.queryByRole('heading', { name: 'Driver attributes' })).toBeNull();

        expect(
            await screen.findByRole('heading', { name: 'Driver attributes' }),
        ).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();

        // Verify stat bars rendered (by checking for driver wins)
        // Since the mock is now dynamic, there will only be exactly one "54" and one "5"
        expect(screen.getByText('54')).toBeInTheDocument(); // VER wins
        expect(screen.getByText('5')).toBeInTheDocument(); // LEC wins
    });

    it('draws a bar for a total, and none for a rank', async () => {
        // P1 against P2 is not a third of anything.
        renderAt('/');
        await screen.findByRole('heading', { name: 'Career statistics' });

        const rowOf = (label: string) =>
            screen
                .getAllByTestId('comparison-row')
                .find((row) => row.textContent.startsWith(label))!;
        expect(within(rowOf('Race wins')).getByTestId('share-bar')).toBeInTheDocument();

        const finish = rowOf('Best championship finish');
        expect(finish).toHaveTextContent('Best championship finishVER P1LEC P2');
        expect(within(finish).queryByTestId('share-bar')).toBeNull();
    });

    it('shows a dash for a driver who never finished a championship', async () => {
        vi.mocked(fetchDriverStats).mockImplementation(async (id: number) => ({
            ...mockDrivers[0].stats,
            bestChampionshipFinish: id === 1 ? 0 : 3,
        }));
        renderAt('/');
        expect(await screen.findByText('P3')).toBeInTheDocument();
        expect(screen.getByText('—')).toBeInTheDocument();
    });

    it('honours a pairing chosen in the URL', async () => {
        // Navigating away unmounts the page, so the comparison has to survive in
        // the URL — which also makes it shareable and back/forward-restorable.
        // Default pairing is the first two drivers; the URL names a different one.
        renderAt('/?a=44&b=16');

        await waitFor(() => {
            expect(fetchDriverStats).toHaveBeenCalledWith(44, expect.any(AbortSignal));
        });
        expect(fetchDriverStats).toHaveBeenCalledWith(16, expect.any(AbortSignal));
        expect(fetchDriverStats).not.toHaveBeenCalledWith(1, expect.anything());
    });

    it('offers a retry when the driver roster cannot be loaded', async () => {
        // The loader rendered whenever either driver was missing, so a failure
        // left the page on an infinite skeleton.
        vi.mocked(fetchDrivers).mockRejectedValue(new Error('service unavailable'));

        renderAt('/');

        expect(await screen.findByText(/driver data unavailable/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    });

    it('asks for a driver when one is cleared, with both fields still there', async () => {
        // An empty parameter is a cleared slot. The placeholder came back for it
        // and stayed, taking the field that would have filled it again.
        renderAt('/?a=&b=16');

        expect(await screen.findByText('Choose two drivers')).toBeInTheDocument();
        expect(screen.getByLabelText('Driver A')).toHaveValue('');
        expect(screen.getByLabelText('Driver B')).toHaveValue('LEC Charles Leclerc');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});
