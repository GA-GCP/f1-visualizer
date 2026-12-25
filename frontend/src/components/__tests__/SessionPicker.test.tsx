import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import SessionPicker from '../selectors/SessionPicker';

const race = (sessionKey: number, year: number, meetingName: string) => ({
    sessionKey,
    sessionName: 'Race',
    meetingName,
    year,
    countryName: meetingName,
});
const BAHRAIN = race(9001, 2025, 'Bahrain Grand Prix');
const AUSTRALIA = race(8801, 2025, 'Australian Grand Prix');
const ITALY = race(8701, 2024, 'Italian Grand Prix');
const BELGIUM = race(8601, 2024, 'Belgian Grand Prix');
const SESSIONS = [BAHRAIN, AUSTRALIA, ITALY, BELGIUM];

// By role: an open list has its field's label too.
const field = (name: string) => screen.getByRole('combobox', { name });
const open = (name: string) => fireEvent.keyDown(field(name), { key: 'ArrowDown' });
const options = () => screen.getAllByRole('option').map((option) => option.textContent);

describe('SessionPicker', () => {
    it('shows the season and the name of the session it is given', () => {
        renderWithProviders(<SessionPicker sessions={SESSIONS} value={ITALY} onChange={vi.fn()} />);

        expect(screen.getByLabelText('Season')).toHaveValue('2024');
        expect(screen.getByLabelText('Session')).toHaveValue('Italian Grand Prix, Race');
    });

    it('offers each season once, and only the sessions of the one shown', () => {
        renderWithProviders(
            <SessionPicker sessions={SESSIONS} value={BAHRAIN} onChange={vi.fn()} />,
        );

        open('Season');
        expect(options()).toEqual(['2025', '2024']);
        fireEvent.keyDown(field('Season'), { key: 'Escape' });

        open('Session');
        expect(options()).toEqual(['Bahrain Grand PrixRace', 'Australian Grand PrixRace']);
    });

    it('moves to the first session of a season just chosen', () => {
        const onChange = vi.fn();
        renderWithProviders(
            <SessionPicker sessions={SESSIONS} value={AUSTRALIA} onChange={onChange} />,
        );

        open('Season');
        fireEvent.click(screen.getByRole('option', { name: '2024' }));

        expect(onChange).toHaveBeenCalledExactlyOnceWith(ITALY);
    });

    it('hands over the session chosen', () => {
        const onChange = vi.fn();
        renderWithProviders(
            <SessionPicker sessions={SESSIONS} value={BAHRAIN} onChange={onChange} />,
        );

        open('Session');
        fireEvent.click(screen.getByRole('option', { name: /australian/i }));

        expect(onChange).toHaveBeenCalledExactlyOnceWith(AUSTRALIA);
    });

    it('is disabled while there is nothing to choose from', () => {
        renderWithProviders(<SessionPicker sessions={[]} value={null} onChange={vi.fn()} />);

        expect(screen.getByLabelText('Season')).toBeDisabled();
        expect(screen.getByLabelText('Session')).toBeDisabled();
    });
});
