import { render, screen } from 'tests/test-utils';

import { EmailCell } from '../EmailCell';

describe('EmailCell', () => {
	it('shows the email', () => {
		render(<EmailCell email="alice@acme.com" isBot={false} />);

		expect(screen.getByTestId('audit-logs-email')).toHaveTextContent(
			'alice@acme.com',
		);
	});

	it('shows a bot badge for a service account', () => {
		render(<EmailCell email="sa@acme.com" isBot />);

		expect(screen.getByTestId('audit-logs-bot-badge')).toHaveTextContent('BOT');
	});

	it('shows no badge for a user', () => {
		render(<EmailCell email="alice@acme.com" isBot={false} />);

		expect(screen.queryByTestId('audit-logs-bot-badge')).not.toBeInTheDocument();
	});
});
