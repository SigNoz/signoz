import type { GatewaytypesIngestionKeyDTO } from 'api/generated/services/sigNoz.schemas';
import dayjs from 'dayjs';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import MultiIngestionSettings from '../MultiIngestionSettings';

const GIB = 1073741824;
const EXPIRES_AT = '2030-01-01T00:00:00Z';
const KEYS_URL = '*/api/v2/gateway/ingestion_keys';

const KEY: GatewaytypesIngestionKeyDTO = {
	id: 'k1',
	name: 'Key One',
	value: 'secret',
	expires_at: EXPIRES_AT,
	tags: ['team-a'],
	limits: [
		{
			id: 'l1',
			signal: 'logs',
			config: { day: { size: 2 * GIB }, second: { size: GIB } },
		},
	],
};

const onRequest = jest.fn() as jest.MockedFunction<
	(path: string, body: unknown) => void
>;
const onList = jest.fn() as jest.MockedFunction<(page: string | null) => void>;

function mockGateway(total = 1): void {
	server.use(
		setupAuthzAdmin(),
		rest.get('*/api/v1/global/config*', (_req, res, ctx) =>
			res(ctx.json({ status: 'success', data: { ingestion_url: 'http://i' } })),
		),
		rest.get(KEYS_URL, (req, res, ctx) => {
			onList(req.url.searchParams.get('page'));
			return res(
				ctx.json({
					status: 'success',
					data: {
						keys: [KEY],
						_pagination: { page: 1, per_page: 10, pages: 1, total },
					},
				}),
			);
		}),
		...[rest.post, rest.patch, rest.put].map((method) =>
			method('*/api/v2/gateway/*', async (req, res, ctx) => {
				onRequest(`${req.method} ${req.url.pathname}`, await req.json());
				return res(ctx.json({ status: 'success', data: { id: 'x' } }));
			}),
		),
	);
}

async function renderPage(): Promise<ReturnType<typeof userEvent.setup>> {
	render(<MultiIngestionSettings />, undefined, {
		initialRoute: '/ingestion-settings',
	});
	await screen.findByText('Key One');
	return userEvent.setup(NO_DELAY_USER_EVENT);
}

async function clickWhenReady(
	user: ReturnType<typeof userEvent.setup>,
	testId: string,
): Promise<void> {
	const button = await screen.findByTestId(testId);
	await waitFor(() => expect(button).not.toHaveAttribute('aria-busy'));
	await user.click(button);
}

describe('MultiIngestionSettings payloads', () => {
	beforeEach(() => {
		onRequest.mockClear();
		onList.mockClear();
	});

	it('creates a limit with only the window that is on', async () => {
		mockGateway();
		const user = await renderPage();
		await user.click(screen.getByText('Key One'));
		await user.click(
			await screen.findByTestId('ingestion-limit-add-btn-metrics'),
		);
		await user.click(screen.getByTestId('ingestion-limit-day-switch'));
		const count = within(
			await screen.findByTestId('ingestion-limit-day-count'),
		).getByRole('textbox');
		await user.clear(count);
		await user.type(count, '2.5');
		await clickWhenReady(user, 'ingestion-limit-save-btn');

		await waitFor(() =>
			expect(onRequest).toHaveBeenCalledWith(
				'POST /api/v2/gateway/ingestion_limits',
				{ keyId: 'k1', signal: 'metrics', config: { day: { count: 2500000 } } },
			),
		);
	});

	it('updates a limit without the window that was turned off', async () => {
		mockGateway();
		const user = await renderPage();
		await user.click(screen.getByText('Key One'));
		await user.click(await screen.findByTestId('edit-limit-btn-logs'));
		await user.click(screen.getByTestId('ingestion-limit-second-switch'));
		await clickWhenReady(user, 'ingestion-limit-save-btn');

		await waitFor(() =>
			expect(onRequest).toHaveBeenCalledWith(
				'PATCH /api/v2/gateway/ingestion_limits/l1',
				{ config: { day: { size: 2 * GIB } } },
			),
		);
	});

	it('updates a key with its name, tags and the end of the expiry day', async () => {
		mockGateway();
		const user = await renderPage();
		await user.click(screen.getByTestId('ingestion-key-edit-btn-k1'));
		await clickWhenReady(user, 'ingestion-key-update-btn');

		await waitFor(() =>
			expect(onRequest).toHaveBeenCalledWith(
				'PATCH /api/v2/gateway/ingestion_keys/k1',
				{
					name: 'Key One',
					tags: ['team-a'],
					expires_at: dayjs(EXPIRES_AT).endOf('day').toISOString(),
				},
			),
		);
	});

	it('creates a key only once every field is valid', async () => {
		mockGateway();
		const user = await renderPage();
		await clickWhenReady(user, 'ingestion-key-add-btn');
		await user.click(await screen.findByTestId('create-new-key'));

		await expect(
			screen.findByTestId('ingestion-key-name-message'),
		).resolves.toHaveTextContent('Please enter Name');
		expect(
			screen.getByTestId('ingestion-key-expiration-field-message'),
		).toHaveTextContent('Please enter Expiration');
		expect(onRequest).not.toHaveBeenCalled();

		const tomorrow = dayjs().add(1, 'day');
		await user.type(screen.getByTestId('ingestion-key-name-field'), 'new-key');
		await user.click(screen.getByTestId('ingestion-key-expiration'));
		await user.click(
			await screen.findByTestId(
				`ingestion-key-expiration-calendar-button-${tomorrow.format('DD-MM-YYYY')}`,
			),
		);
		await user.click(screen.getByTestId('create-new-key'));

		await waitFor(() =>
			expect(onRequest).toHaveBeenCalledWith(
				'POST /api/v2/gateway/ingestion_keys',
				{
					name: 'new-key',
					tags: [],
					expires_at: tomorrow.endOf('day').toISOString(),
				},
			),
		);
	});

	it('requests the next page', async () => {
		mockGateway(25);
		const user = await renderPage();
		await user.click(screen.getByRole('button', { name: /next/i }));

		await waitFor(() => expect(onList).toHaveBeenLastCalledWith('2'));
	});
});
