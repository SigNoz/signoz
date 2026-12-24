import { TelemetryFieldKey } from 'api/v5/v5';
import ROUTES from 'constants/routes';
import { VirtuosoMockContext } from 'react-virtuoso';
import APIError from 'types/api/error';
import { TableLayoutProvider } from 'tests/TableLayoutProvider';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';
import { mockVirtualListLayout } from 'tests/virtualListLayout';

import { buildAuditLog } from '../../__tests__/auditLogFixture';
import { seedAuditFormatting } from '../../__tests__/auditFormatting';
import { QueryResults } from '../QueryResults';

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, jest.fn()],
}));

const column = (
	name: string,
	fieldContext: TelemetryFieldKey['fieldContext'],
): TelemetryFieldKey => ({
	name,
	signal: 'logs',
	fieldContext,
	fieldDataType: 'string',
});

const logs = [
	buildAuditLog({ id: 'log-1', body: 'first body' }),
	buildAuditLog({ id: 'log-2', body: 'second body' }),
	buildAuditLog({ id: 'log-3', body: 'third body' }),
];

mockVirtualListLayout({ viewportHeight: 800, itemHeight: 40 });

type Props = Partial<Parameters<typeof QueryResults>[0]>;

function renderResults(
	props: Props = {},
	initialRoute = ROUTES.AUDIT_LOGS,
): void {
	render(
		<VirtuosoMockContext.Provider value={{ viewportHeight: 800, itemHeight: 40 }}>
			<TableLayoutProvider viewportHeight={800} rowHeight={40}>
				<QueryResults
					logs={logs}
					isLoading={false}
					isFetching={false}
					isPreviousData={false}
					isError={false}
					error={null}
					onEndReached={jest.fn()}
					{...props}
				/>
			</TableLayoutProvider>
		</VirtuosoMockContext.Provider>,
		undefined,
		{ initialRoute },
	);
}

type User = ReturnType<typeof userEvent.setup>;

async function clickRow(user: User, rowId: string): Promise<void> {
	const row = screen.getByTestId(rowId);
	const isTableRow = rowId.startsWith('audit-logs-table-row');
	await user.click(
		isTableRow ? within(row).getByTestId('audit-logs-time-cell') : row,
	);
}

beforeEach(() => {
	localStorage.clear();
	seedAuditFormatting({ format: 'table', maxLines: 1 });
});

describe('QueryResults', () => {
	describe('states', () => {
		it('shows the loading placeholder while the first page loads', () => {
			renderResults({ logs: [], isLoading: true });

			expect(screen.getByAltText('wait-icon')).toBeInTheDocument();
			expect(screen.queryByTestId('audit-logs-results')).not.toBeInTheDocument();
		});

		it('shows the empty state when there are no logs', () => {
			renderResults({ logs: [] });

			expect(screen.getByTestId('audit-logs-empty')).toHaveTextContent(
				'No audit logs found for this query.',
			);
		});

		it('shows the error', () => {
			const error = new APIError({
				httpStatusCode: 400,
				error: {
					code: '400',
					message: 'invalid filter expression',
					url: '',
					errors: [],
				},
			});

			renderResults({ logs: [], isError: true, error });

			expect(screen.getByTestId('audit-logs-error')).toHaveTextContent(
				'invalid filter expression',
			);
			expect(screen.queryByTestId('audit-logs-empty')).not.toBeInTheDocument();
		});

		it('keeps showing the loaded logs while the next page loads', () => {
			renderResults({ isFetching: true });

			expect(screen.getByTestId('audit-logs-results')).toHaveAttribute(
				'aria-busy',
				'false',
			);
		});

		it('marks the previous rows busy while a changed query loads', () => {
			renderResults({ isFetching: true, isPreviousData: true });

			expect(screen.getByTestId('audit-logs-results')).toHaveAttribute(
				'aria-busy',
				'true',
			);
		});
	});

	describe('formats', () => {
		it('renders a table row per log in the Column format', () => {
			renderResults();

			expect(screen.getByTestId('audit-logs-table-row-log-1')).toBeInTheDocument();
			expect(screen.getByTestId('audit-logs-table-row-log-3')).toBeInTheDocument();
			expect(screen.queryByTestId('logs-raw-row-log-1')).not.toBeInTheDocument();
		});

		it('renders a raw row per log in the Raw format', () => {
			seedAuditFormatting({ format: 'raw' });

			renderResults();

			expect(screen.getByTestId('logs-raw-row-log-1')).toBeInTheDocument();
			expect(screen.getByTestId('logs-raw-row-log-3')).toBeInTheDocument();
			expect(screen.queryByTestId('audit-logs-table')).not.toBeInTheDocument();
		});

		it('shows the loading footer while the next page loads', () => {
			seedAuditFormatting({ format: 'raw' });

			renderResults({ isFetching: true });

			expect(screen.getByTestId('logs-loading-footer')).toBeInTheDocument();
		});

		it('hides the loading footer when nothing is loading', () => {
			seedAuditFormatting({ format: 'raw' });

			renderResults();

			expect(screen.queryByTestId('logs-loading-footer')).not.toBeInTheDocument();
		});

		it('renders a list row per log in the Default format', () => {
			seedAuditFormatting({ format: 'list' });

			renderResults();

			expect(screen.getByTestId('logs-list-row-log-1')).toBeInTheDocument();
			expect(screen.getByTestId('logs-list-row-log-3')).toBeInTheDocument();
			expect(screen.queryByTestId('audit-logs-table')).not.toBeInTheDocument();
		});

		it('shows the selected resource fields in the Raw line', () => {
			seedAuditFormatting({
				format: 'raw',
				selectColumns: [
					column('signoz.resource.kind', 'resource'),
					column('signoz.resource.id', 'resource'),
				],
			});

			renderResults();

			expect(screen.getByTestId('logs-raw-row-log-1')).toHaveTextContent(
				'dashboard | dash-001-abcdef-123456',
			);
		});

		it('shows the selected principal email in the Default format', () => {
			seedAuditFormatting({
				format: 'list',
				selectColumns: [column('signoz.principal.email', 'attribute')],
			});

			renderResults();

			expect(screen.getByTestId('logs-list-row-log-1')).toHaveTextContent(
				'alice@acme.com',
			);
		});
	});

	describe('selection', () => {
		it.each([
			['table', 'audit-logs-table-row-log-2'],
			['raw', 'logs-raw-row-log-2'],
			['list', 'logs-list-row-log-2'],
		] as const)(
			'opens the details drawer on a %s row click',
			async (format, rowId) => {
				const user = userEvent.setup(NO_DELAY_USER_EVENT);
				seedAuditFormatting({ format: format });
				renderResults();

				await clickRow(user, rowId);

				await expect(
					screen.findByTestId('audit-log-detail-drawer'),
				).resolves.toBeInTheDocument();
				expect(screen.getByTestId('audit-log-detail-body')).toHaveTextContent(
					'second body',
				);
			},
		);

		it.each([
			['table', 'audit-logs-table-row-log-2'],
			['raw', 'logs-raw-row-log-2'],
			['list', 'logs-list-row-log-2'],
		] as const)(
			'closes the drawer when the open %s row is clicked again',
			async (format, rowId) => {
				const user = userEvent.setup(NO_DELAY_USER_EVENT);
				seedAuditFormatting({ format: format });
				renderResults();
				await clickRow(user, rowId);
				await screen.findByTestId('audit-log-detail-drawer');

				await clickRow(user, rowId);

				expect(
					screen.queryByTestId('audit-log-detail-drawer'),
				).not.toBeInTheDocument();
			},
		);

		it('keeps the drawer open when another row is clicked', async () => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderResults();
			await clickRow(user, 'audit-logs-table-row-log-1');
			await screen.findByTestId('audit-log-detail-drawer');

			await clickRow(user, 'audit-logs-table-row-log-2');

			expect(screen.getByTestId('audit-log-detail-body')).toHaveTextContent(
				'second body',
			);
		});
	});
});
