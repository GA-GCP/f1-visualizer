import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { type ConnectionStatus } from '../../realtime/connectionStatus';
import FeedStatus from '../ui/FeedStatus';

const warning = (container: HTMLElement) => container.querySelector('svg');

describe('FeedStatus', () => {
    it.each<[ConnectionStatus, string]>([
        ['idle', 'Not connected'],
        ['connecting', 'Connecting'],
        ['connected', 'Live'],
    ])('keeps to a dot and a word while the feed is %s', (status, word) => {
        const { container } = render(<FeedStatus status={status} />);
        expect(screen.getByRole('status')).toHaveTextContent(`Live feed: ${word}`);
        expect(warning(container)).not.toBeInTheDocument();
    });

    it.each<[ConnectionStatus, string]>([
        ['reconnecting', 'Reconnecting'],
        ['auth-rejected', 'Session expired'],
        ['circuit-open', 'Feed unavailable'],
        ['offline', 'Offline'],
    ])('warns once the feed is %s', (status, word) => {
        const { container } = render(<FeedStatus status={status} />);
        expect(screen.getByRole('status')).toHaveTextContent(`Live feed: ${word}`);
        expect(warning(container)).toBeInTheDocument();
    });

    it('has no accessibility violations', async () => {
        const { container } = render(<FeedStatus status="offline" />);
        expect(await axe(container)).toHaveNoViolations();
    });
});
