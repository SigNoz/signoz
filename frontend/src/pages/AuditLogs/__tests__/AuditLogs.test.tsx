import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { useAuditLogsQuery } from '../hooks/useAuditLogsQuery';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { QueryKey } from 'react-query';
import { Warning } from 'types/api';

import AuditLogs from '..';

jest.mock('../hooks/useAuditLogsQuery');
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
jest.mock('../components/QueryBar', () => ({ QueryBar: (): null => null }));
jest.mock('../components/OrderBy', () => ({ OrderBy: (): null => null }));
jest.mock('../components/OptionsMenu', () => ({
	OptionsMenu: (): null => null,
}));
jest.mock('components/QueryCancelledPlaceholder', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="query-cancelled" />,
}));
jest.mock('components/WarningPopover/WarningPopover', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="query-warning" />,
}));
jest.mock('../components/QueryResults', () => ({
	QueryResults: (): JSX.Element => <div data-testid="results" />,
}));

const mockCancelQueries = jest.fn();

jest.mock('react-query', () => ({
	...jest.requireActual('react-query'),
	useQueryClient: (): { cancelQueries: jest.Mock } => ({
		cancelQueries: mockCancelQueries,
	}),
}));

const KEY = ['audit-key'];

function mockQuery(
	isFetching: boolean,
	warning?: Warning,
	queryKey: QueryKey = KEY,
): void {
	jest.mocked(useAuditLogsQuery).mockReturnValue({
		logs: [],
		isLoading: false,
		isFetching,
		isError: false,
		error: null,
		warning,
		queryKey,
		onEndReached: jest.fn(),
	});
}

beforeEach(() => {
	jest.clearAllMocks();
	server.use(setupAuthzAdmin());
});

describe('AuditLogs cancelling a query', () => {
	it('cancels the running request and shows the cancelled placeholder', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockQuery(true);
		render(<AuditLogs />);

		await user.click(
			await screen.findByTestId('audit-logs-run-query-btn-cancel'),
		);

		expect(mockCancelQueries).toHaveBeenCalledWith(KEY);
		expect(screen.getByTestId('query-cancelled')).toBeInTheDocument();
		expect(screen.queryByTestId('results')).not.toBeInTheDocument();
	});

	it('keeps the cancelled placeholder while the query key stays', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockQuery(true);
		const { rerender } = render(<AuditLogs />);
		await user.click(
			await screen.findByTestId('audit-logs-run-query-btn-cancel'),
		);

		mockQuery(false);
		rerender(<AuditLogs />);

		expect(screen.getByTestId('query-cancelled')).toBeInTheDocument();
	});

	it('shows the results again when the query key changes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockQuery(true);
		const { rerender } = render(<AuditLogs />);
		await user.click(
			await screen.findByTestId('audit-logs-run-query-btn-cancel'),
		);

		mockQuery(true, undefined, ['next-audit-key']);
		rerender(<AuditLogs />);

		expect(screen.getByTestId('results')).toBeInTheDocument();
	});
});

describe('AuditLogs query warning', () => {
	it('shows the warning the query returned', async () => {
		mockQuery(false, {
			code: 'W1',
			message: 'LIKE without a wildcard',
			url: '',
			warnings: [],
		});
		render(<AuditLogs />);

		await expect(
			screen.findByTestId('query-warning'),
		).resolves.toBeInTheDocument();
	});

	it('shows no warning when the query returned none', async () => {
		mockQuery(false);
		render(<AuditLogs />);

		await screen.findByTestId('results');
		expect(screen.queryByTestId('query-warning')).not.toBeInTheDocument();
	});
});
