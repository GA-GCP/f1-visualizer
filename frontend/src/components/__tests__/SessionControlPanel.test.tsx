import { screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sendIngestionCommand } from '@/api/ingestionApi';
import { fetchYears, fetchSessionsByYear, fetchSessionDrivers } from '@/api/referenceApi';
import { deferred } from '@/test/deferred';
import { renderWithProviders } from '@/test/renderWithProviders';
import SessionControlPanel from '../selectors/SessionControlPanel';

// 1. Mock BOTH API modules
vi.mock('../../api/ingestionApi', () => ({
    sendIngestionCommand: vi.fn(),
}));

vi.mock('../../api/referenceApi', () => ({
    fetchYears: vi.fn(),
    fetchSessionsByYear: vi.fn(),
    fetchSessionDrivers: vi.fn(),
    fetchDrivers: vi.fn(),
    fetchSessions: vi.fn(),
    fetchSessionLaps: vi.fn(),
    fetchDriverStats: vi.fn(),
}));

describe('SessionControlPanel', () => {
    const mockOnStreamStarted = vi.fn();

    // Mock data
    const mockYears = [2023];
    const mockSessions = [
        {
            sessionKey: 9165,
            sessionName: 'Race',
            meetingName: 'Singapore Grand Prix',
            year: 2023,
            countryName: 'Singapore',
        },
    ];
    const mockRoster = {
        sessionKey: 9165,
        year: 2023,
        drivers: [
            {
                driverNumber: 1,
                broadcastName: 'M VERSTAPPEN',
                nameAcronym: 'VER',
                teamName: 'Red Bull Racing',
                teamColour: '3671C6',
                countryCode: 'NED',
            },
        ],
    };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(fetchYears).mockResolvedValue(mockYears);
        vi.mocked(fetchSessionsByYear).mockResolvedValue(mockSessions);
        vi.mocked(fetchSessionDrivers).mockResolvedValue(mockRoster);
    });

    it('renders the control panel with simulation mode', async () => {
        renderWithProviders(<SessionControlPanel onStreamStarted={mockOnStreamStarted} />);

        expect(screen.getByText('RACE INITIALIZATION')).toBeInTheDocument();

        // Wait for the cascading fetch to populate both dropdowns
        await waitFor(() => {
            expect(screen.getByLabelText(/Select Grand Prix/i)).toHaveValue(
                'Singapore Grand Prix - Race',
            );
        });

        expect(screen.getByRole('button', { name: /START SIMULATION/i })).toBeInTheDocument();
    });

    it('clears the session list and selection when the year changes', async () => {
        vi.mocked(fetchYears).mockResolvedValue([2023, 2022]);
        vi.mocked(fetchSessionsByYear).mockImplementation((year: number) =>
            year === 2023
                ? Promise.resolve(mockSessions)
                : // Never resolves, so 2022 stays in the loading state.
                  new Promise<typeof mockSessions>(() => {}),
        );

        renderWithProviders(<SessionControlPanel onStreamStarted={mockOnStreamStarted} />);

        const grandPrix = screen.getByLabelText(/Select Grand Prix/i);
        await waitFor(() => expect(grandPrix).toHaveValue('Singapore Grand Prix - Race'));

        // Switch the season to 2022.
        const season = screen.getByLabelText(/Select Season/i);
        fireEvent.keyDown(season, { key: 'ArrowDown' });
        fireEvent.click(await screen.findByText('2022'));

        // The 2023 sessions and the auto-selected race must not linger.
        await waitFor(() => expect(grandPrix).toHaveValue(''));
    });

    it('successfully sends the ingestion command and triggers the callback', async () => {
        // Setup the mock to resolve successfully
        vi.mocked(sendIngestionCommand).mockResolvedValue('Simulation initiated');

        renderWithProviders(<SessionControlPanel onStreamStarted={mockOnStreamStarted} />);

        // Wait for Start button to be enabled (data loaded)
        const startButton = await screen.findByRole('button', { name: /START SIMULATION/i });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);

        // Assert 1: The API was called with the correct payload (using camelCase sessionKey)
        expect(sendIngestionCommand).toHaveBeenCalledWith({
            mode: 'SIMULATION',
            sessionKey: 9165,
        });

        // Assert 2: The UI shows the loading state temporarily
        expect(screen.getByRole('button', { name: /INITIALIZING\.\.\./i })).toBeInTheDocument();

        // Assert 3: Wait for the async operation to finish and verify the parent callback was fired
        await waitFor(() => {
            expect(mockOnStreamStarted).toHaveBeenCalledWith(9165, 'SIMULATION', mockSessions[0]);
        });
    });

    it('handles API failures gracefully without triggering the callback', async () => {
        // Setup the mock to reject/fail
        vi.mocked(sendIngestionCommand).mockRejectedValue(new Error('Network Error'));

        // 1. Create a mock for the new onError prop instead of window.alert
        const mockOnError = vi.fn();

        // 2. Pass the mock into the component
        renderWithProviders(
            <SessionControlPanel onStreamStarted={mockOnStreamStarted} onError={mockOnError} />,
        );

        const startButton = await screen.findByRole('button', { name: /START SIMULATION/i });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);

        await waitFor(() => {
            // Callback should NEVER be called if the API fails
            expect(mockOnStreamStarted).not.toHaveBeenCalled();
            // 3. Assert that our onError callback was triggered with the correct message
            expect(mockOnError).toHaveBeenCalledWith(expect.stringContaining('SIMULATION FAILED'));
        });
    });

    it('clears the loading state when the command fails, and again when it succeeds', async () => {
        const failing = deferred<string>();
        vi.mocked(sendIngestionCommand)
            .mockReturnValueOnce(failing.promise)
            .mockResolvedValueOnce('started');
        renderWithProviders(
            <SessionControlPanel onStreamStarted={mockOnStreamStarted} onError={vi.fn()} />,
        );
        const startButton = await screen.findByRole('button', { name: /START SIMULATION/i });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);
        expect(startButton).toHaveTextContent('INITIALIZING...');
        expect(startButton).toBeDisabled();

        await act(async () => {
            failing.reject(new Error('Network Error'));
        });
        expect(startButton).toHaveTextContent('START SIMULATION');
        expect(startButton).toBeEnabled();

        await act(async () => {
            fireEvent.click(startButton);
        });
        expect(mockOnStreamStarted).toHaveBeenCalledTimes(1);
        expect(startButton).toHaveTextContent('START SIMULATION');
        expect(startButton).toBeEnabled();
    });
});
