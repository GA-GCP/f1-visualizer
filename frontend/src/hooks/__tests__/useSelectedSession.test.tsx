import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSessions } from '@/api/referenceApi';
import { renderWithProviders } from '@/test/renderWithProviders';
import { useSelectedSession } from '../useSelectedSession';

vi.mock('../../api/referenceApi');

const race = (sessionKey: number, year: number, meetingName: string) => ({
    sessionKey,
    sessionName: 'Race',
    meetingName,
    year,
    countryName: meetingName,
});
const BAHRAIN = race(9001, 2025, 'Bahrain Grand Prix');
const ITALY = race(8701, 2024, 'Italian Grand Prix');

const Probe = () => {
    const { selected, select } = useSelectedSession();
    return (
        <>
            <p>{selected ? selected.meetingName : 'None'}</p>
            <button onClick={() => select(ITALY)}>Pick Italy</button>
            <output>{useLocation().search}</output>
        </>
    );
};

describe('useSelectedSession', () => {
    beforeEach(() => {
        vi.mocked(fetchSessions).mockResolvedValue([BAHRAIN, ITALY]);
    });

    it('takes the first session when the address names none', async () => {
        renderWithProviders(<Probe />);
        expect(screen.getByText('None')).toBeInTheDocument();

        expect(await screen.findByText('Bahrain Grand Prix')).toBeInTheDocument();
    });

    it('takes the session the address names', async () => {
        renderWithProviders(<Probe />, { route: '/?session=8701' });

        expect(await screen.findByText('Italian Grand Prix')).toBeInTheDocument();
    });

    it('falls back to the first when the address names one that is not offered', async () => {
        renderWithProviders(<Probe />, { route: '/?session=1' });

        expect(await screen.findByText('Bahrain Grand Prix')).toBeInTheDocument();
    });

    it('writes the choice to the address and keeps what else is there', async () => {
        renderWithProviders(<Probe />, { route: '/?driver=44' });
        await screen.findByText('Bahrain Grand Prix');

        fireEvent.click(screen.getByRole('button', { name: 'Pick Italy' }));

        expect(screen.getByText('Italian Grand Prix')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('?driver=44&session=8701');
    });
});
