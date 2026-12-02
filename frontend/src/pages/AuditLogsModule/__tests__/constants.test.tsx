import { render, screen } from 'tests/test-utils';

import { auditLogsExplorer } from '../constants';

describe('auditLogsExplorer tab', () => {
	it('is labelled Explorer', () => {
		render(<>{auditLogsExplorer.name}</>);

		expect(screen.getByTestId('audit-logs-explorer-tab')).toHaveTextContent(
			'Explorer',
		);
	});
});
