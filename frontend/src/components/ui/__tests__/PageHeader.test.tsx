import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PageHeader from '../PageHeader';

describe('PageHeader', () => {
    it('renders one h1, a subtitle that is not a heading, and the document title', () => {
        render(
            <PageHeader
                documentTitle="Data Vault"
                title="DATA VAULT"
                subtitle="Historical Analysis Engine"
                icon={<svg data-testid="icon" />}
            />,
        );

        expect(screen.getByRole('heading', { level: 1, name: 'DATA VAULT' })).toBeInTheDocument();
        expect(screen.getAllByRole('heading')).toHaveLength(1);
        expect(screen.getByText('Historical Analysis Engine').tagName).toBe('P');
        expect(document.title).toBe('Data Vault · F1 Visualizer');
    });

    it('hides the decorative icon from assistive technology', () => {
        render(<PageHeader documentTitle="X" title="X" icon={<svg data-testid="icon" />} />);

        expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true');
    });

    it('renders actions when given', () => {
        render(
            <PageHeader documentTitle="X" title="X" actions={<button type="button">Go</button>} />,
        );

        expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
    });
});
