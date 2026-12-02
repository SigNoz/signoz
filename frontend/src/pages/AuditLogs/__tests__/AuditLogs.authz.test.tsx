import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen } from 'tests/test-utils';

import { useAuditLogsQuery } from '../hooks/useAuditLogsQuery';

import AuditLogs from '..';

jest.mock('../hooks/useAuditLogsQuery');
jest.mock('../components/QueryResults', () => ({
	QueryResults: (): JSX.Element => <div data-testid="results" />,
}));
jest.mock('../components/QueryBar', () => ({ QueryBar: (): null => null }));
jest.mock('../components/OrderBy', () => ({ OrderBy: (): null => null }));
jest.mock('../components/OptionsMenu', () => ({
	OptionsMenu: (): null => null,
}));
jest.mock('components/QuickFilters/hooks/useSignalFieldApis');
jest.mock(
	'components/QuickFilters/QuickFiltersLayout/QuickFiltersLayout',
	() => ({
		__esModule: true,
		default: ({ children }: { children: React.ReactNode }): JSX.Element => (
			<div>{children}</div>
		),
	}),
);
jest.mock('container/TopNav/DateTimeSelectionV2', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('components/DownloadOptionsMenu/DownloadOptionsMenu', () => ({
	__esModule: true,
	default: (): null => null,
}));

beforeEach(() => {
	jest.mocked(useAuditLogsQuery).mockReturnValue({
		logs: [],
		isLoading: false,
		isFetching: false,
		isError: false,
		error: null,
		warning: undefined,
		queryKey: ['audit-key'],
		onEndReached: jest.fn(),
	});
});

afterEach(() => {
	server.resetHandlers();
});

describe('AuditLogs - AuthZ', () => {
	it('renders the explorer when audit-logs read is granted', async () => {
		server.use(setupAuthzAdmin());

		render(<AuditLogs />);

		await expect(screen.findByTestId('results')).resolves.toBeInTheDocument();
	});

	it('hides the explorer when audit-logs read is denied', async () => {
		server.use(setupAuthzDenyAll());

		render(<AuditLogs />);

		await expect(
			screen.findByText(/Uh-oh! You are not authorized/),
		).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('results')).not.toBeInTheDocument();
	});
});
