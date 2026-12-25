import { screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sendIngestionCommand } from '@/api/ingestionApi';
import { deferred } from '@/test/deferred';
import { renderWithProviders } from '@/test/renderWithProviders';
import SessionControlPanel from '../selectors/SessionControlPanel';

vi.mock('../../api/ingestionApi', () => ({
    sendIngestionCommand: vi.fn(),
}));

describe('SessionControlPanel', () => {
    const mockOnStreamStarted = vi.fn();
    const mockSessions = [
        {
            sessionKey: 9165,
            sessionName: 'Race',
            meetingName: 'Singapore Grand Prix',
            year: 2023,
            countryName: 'Singapore',
        },
    ];

    const renderPanel = (over: Partial<React.ComponentProps<typeof SessionControlPanel>> = {}) =>
        renderWithProviders(
            <SessionControlPanel
                sessions={mockSessions}
                value={mockSessions[0]}
                onChange={vi.fn()}
                onStreamStarted={mockOnStreamStarted}
                {...over}
            />,
        );

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('offers the session picked, ready to start', () => {
        renderPanel();

        expect(screen.getByRole('heading', { name: 'Choose a session' })).toBeInTheDocument();
        expect(screen.getByLabelText('Session')).toHaveValue('Singapore Grand Prix, Race');
        expect(screen.getByRole('button', { name: 'Start simulation' })).toBeEnabled();
    });

    it('has nothing to start until a session is picked', () => {
        renderPanel({ sessions: [], value: null });

        expect(screen.getByRole('button', { name: 'Start simulation' })).toBeDisabled();
    });

    it('takes the focus only when asked to, on its heading', () => {
        const { unmount } = renderPanel();
        expect(document.body).toHaveFocus();
        unmount();

        renderPanel({ focusOnMount: true });
        expect(screen.getByRole('heading', { name: 'Choose a session' })).toHaveFocus();
    });

    it('successfully sends the ingestion command and triggers the callback', async () => {
        // Setup the mock to resolve successfully
        vi.mocked(sendIngestionCommand).mockResolvedValue('Simulation initiated');

        renderPanel();

        // Wait for Start button to be enabled (data loaded)
        const startButton = await screen.findByRole('button', { name: 'Start simulation' });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);

        // Assert 1: The API was called with the correct payload (using camelCase sessionKey)
        expect(sendIngestionCommand).toHaveBeenCalledWith({
            mode: 'SIMULATION',
            sessionKey: 9165,
        });

        // Assert 2: The UI shows the loading state temporarily
        expect(screen.getByRole('button', { name: 'Starting' })).toBeInTheDocument();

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
        renderPanel({ onError: mockOnError });

        const startButton = await screen.findByRole('button', { name: 'Start simulation' });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);

        await waitFor(() => {
            // Callback should NEVER be called if the API fails
            expect(mockOnStreamStarted).not.toHaveBeenCalled();
            // 3. Assert that our onError callback was triggered with the correct message
            expect(mockOnError).toHaveBeenCalledWith(
                expect.stringContaining('could not be started'),
            );
        });
    });

    it('clears the loading state when the command fails, and again when it succeeds', async () => {
        const failing = deferred<string>();
        vi.mocked(sendIngestionCommand)
            .mockReturnValueOnce(failing.promise)
            .mockResolvedValueOnce('started');
        renderPanel({ onError: vi.fn() });
        const startButton = await screen.findByRole('button', { name: 'Start simulation' });
        await waitFor(() => expect(startButton).toBeEnabled());

        fireEvent.click(startButton);
        expect(startButton).toHaveTextContent('Starting');
        expect(startButton).toBeDisabled();

        await act(async () => {
            failing.reject(new Error('Network Error'));
        });
        expect(startButton).toHaveTextContent('Start simulation');
        expect(startButton).toBeEnabled();

        await act(async () => {
            fireEvent.click(startButton);
        });
        expect(mockOnStreamStarted).toHaveBeenCalledTimes(1);
        expect(startButton).toHaveTextContent('Start simulation');
        expect(startButton).toBeEnabled();
    });
});
