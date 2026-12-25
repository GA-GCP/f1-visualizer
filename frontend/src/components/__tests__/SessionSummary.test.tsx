import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import SessionSummary from '../selectors/SessionSummary';

const renderSummary = async (over: Partial<React.ComponentProps<typeof SessionSummary>> = {}) => {
    renderWithProviders(
        <SessionSummary
            name="2025 Bahrain Grand Prix"
            isChanging={false}
            onChange={vi.fn()}
            onCancel={vi.fn()}
            {...over}
        />,
    );
    // The focus the Change button takes starts its ripple, one tick later.
    await act(async () => {});
};

describe('SessionSummary', () => {
    it('names the session, and takes the focus the Start button held', async () => {
        await renderSummary();

        expect(screen.getByText('2025 Bahrain Grand Prix')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Change session' })).toHaveFocus();
    });

    it('says whether the picker it opens is open', async () => {
        const onChange = vi.fn();
        await renderSummary({ isChanging: true, onChange });
        const change = screen.getByRole('button', { name: 'Change session' });

        expect(change).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(change);
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('cancels the simulation', async () => {
        const onCancel = vi.fn();
        await renderSummary({ onCancel });

        fireEvent.click(screen.getByRole('button', { name: 'Cancel simulation' }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });
});
