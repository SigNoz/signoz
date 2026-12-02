import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { AuditOutcome, AuditPrincipalType } from '../../types';
import { buildAuditLog } from '../../__tests__/auditLogFixture';
import { DetailsDrawer } from '../DetailsDrawer';

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, jest.fn()],
}));

const first = buildAuditLog({ id: 'log-1' });
const second = buildAuditLog({
	id: 'log-2',
	body: 'second body',
	event_name: 'signoz.audit.update',
});
const third = buildAuditLog({ id: 'log-3' });
const logs = [first, second, third];

const handleSetActiveLog = jest.fn();
const handleCloseLogDetail = jest.fn();
const onScrollToLog = jest.fn();

function renderDrawer(activeLog: typeof first | null): void {
	render(
		<>
			<button type="button" data-testid="outside">
				outside
			</button>
			<DetailsDrawer
				logs={logs}
				activeLog={activeLog}
				handleSetActiveLog={handleSetActiveLog}
				handleCloseLogDetail={handleCloseLogDetail}
				onScrollToLog={onScrollToLog}
			/>
		</>,
	);
}

beforeEach(() => {
	jest.clearAllMocks();
});

describe('DetailsDrawer', () => {
	it('stays closed without an active log', () => {
		renderDrawer(null);

		expect(
			screen.queryByTestId('audit-log-detail-drawer'),
		).not.toBeInTheDocument();
	});

	it('shows the summary of the active log', async () => {
		renderDrawer(first);

		await expect(
			screen.findByTestId('audit-log-detail-drawer'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('audit-log-detail-body')).toHaveTextContent(
			'alice@acme.com (user-001) created dashboard (dash-001)',
		);
		expect(screen.getByTestId('audit-log-detail-principal')).toHaveTextContent(
			'alice@acme.com',
		);
		expect(screen.getByTestId('audit-log-detail-event')).toHaveTextContent(
			'create',
		);
		expect(screen.getByTestId('audit-log-detail-resource')).toHaveTextContent(
			'dashboard',
		);
		expect(screen.getByTestId('audit-log-detail-resource-id')).toHaveTextContent(
			'dash-001-abcdef-123456',
		);
		expect(screen.getByTestId('audit-log-detail-outcome')).toHaveTextContent(
			AuditOutcome.SUCCESS,
		);
	});

	it('shows the failure outcome', async () => {
		renderDrawer(
			buildAuditLog({
				attributes: {
					...first.attributes,
					'signoz.audit.outcome': AuditOutcome.FAILURE,
				},
			}),
		);

		await expect(
			screen.findByTestId('audit-log-detail-outcome'),
		).resolves.toHaveTextContent(AuditOutcome.FAILURE);
	});

	it('marks a service account principal with a bot badge', async () => {
		renderDrawer(
			buildAuditLog({
				attributes: {
					...first.attributes,
					'signoz.principal.type': AuditPrincipalType.SERVICE_ACCOUNT,
				},
			}),
		);

		await expect(
			screen.findByTestId('audit-log-detail-principal'),
		).resolves.toHaveTextContent('BOT');
	});

	it('does not mark a user principal as a bot', async () => {
		renderDrawer(first);

		await expect(
			screen.findByTestId('audit-log-detail-principal'),
		).resolves.not.toHaveTextContent('BOT');
	});

	it('shows the navigation hint', async () => {
		renderDrawer(first);

		await expect(
			screen.findByTestId('audit-log-detail-navigation-hint'),
		).resolves.toBeInTheDocument();
	});

	it('disables previous on the first log', async () => {
		renderDrawer(first);

		await expect(
			screen.findByTestId('log-details-header-prev'),
		).resolves.toHaveAttribute('aria-disabled', 'true');
		expect(screen.getByTestId('log-details-header-next')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('disables next on the last log', async () => {
		renderDrawer(third);

		await expect(
			screen.findByTestId('log-details-header-next'),
		).resolves.toHaveAttribute('aria-disabled', 'true');
		expect(screen.getByTestId('log-details-header-prev')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('moves to the next log and scrolls to it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer(first);

		await user.click(await screen.findByTestId('log-details-header-next'));

		expect(handleSetActiveLog).toHaveBeenCalledWith(second);
		expect(onScrollToLog).toHaveBeenCalledWith('log-2');
	});

	it('moves to the previous log and scrolls to it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer(second);

		await user.click(await screen.findByTestId('log-details-header-prev'));

		expect(handleSetActiveLog).toHaveBeenCalledWith(first);
		expect(onScrollToLog).toHaveBeenCalledWith('log-1');
	});

	it('moves to the next log on the down arrow', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer(first);
		await screen.findByTestId('audit-log-detail-drawer');

		await user.keyboard('{ArrowDown}');

		expect(handleSetActiveLog).toHaveBeenCalledWith(second);
	});

	it('moves to the previous log on the up arrow', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer(second);
		await screen.findByTestId('audit-log-detail-drawer');

		await user.keyboard('{ArrowUp}');

		expect(handleSetActiveLog).toHaveBeenCalledWith(first);
	});

	it('leaves the arrow keys alone while closed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onKeyDown = jest.fn();
		document.addEventListener('keydown', onKeyDown);
		renderDrawer(null);

		await user.keyboard('{ArrowDown}');

		document.removeEventListener('keydown', onKeyDown);
		expect(onKeyDown.mock.calls[0][0].defaultPrevented).toBe(false);
		expect(handleSetActiveLog).not.toHaveBeenCalled();
	});

	it('closes on a click outside the drawer', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer(first);
		await screen.findByTestId('audit-log-detail-drawer');

		await user.click(screen.getByTestId('outside'));

		expect(handleCloseLogDetail).toHaveBeenCalledTimes(1);
	});

	it('offers a copy link button for the active log', async () => {
		renderDrawer(first);

		await expect(
			screen.findByTestId('audit-log-detail-copy-link'),
		).resolves.toBeInTheDocument();
	});
});
