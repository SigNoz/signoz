import { useGetResolvedPublicDashboard } from 'hooks/dashboard/useGetResolvedPublicDashboard';
import { rest, server } from 'mocks-server/server';
import { dashboardResponse } from 'pages/DashboardPage/stories/__story_mockdata__/dashboard';
import { emptyPanelResponse } from 'pages/DashboardPage/stories/__story_mockdata__/panelData';
import {
	selectAssistantRoot,
	usePageContextStore,
} from 'container/AIAssistant/pageContext/store/usePageContextStore';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import PublicDashboardView from '../PublicDashboardView';

const PUBLIC_ID = 'pub-1';
const NOW = new Date('2026-01-01T12:00:00Z').getTime();

jest.mock('hooks/useIntersectionObserver', () => ({
	useIntersectionObserver: (): boolean => true,
}));
jest.mock('container/TopNav/DateTimeSelectionV2', () => ({
	__esModule: true,
	default: ({
		onTimeChange,
	}: {
		onTimeChange: (interval: string, range?: [number, number]) => void;
	}): JSX.Element => (
		<div data-testid="datetime-selection">
			<button
				type="button"
				data-testid="pick-1h"
				onClick={(): void => onTimeChange('1h')}
			>
				last hour
			</button>
			<button
				type="button"
				data-testid="pick-custom"
				onClick={(): void => onTimeChange('custom', [5, 9])}
			>
				custom
			</button>
		</div>
	),
}));

function Host(): JSX.Element | null {
	const { data } = useGetResolvedPublicDashboard(PUBLIC_ID);
	return data?.schema === 'v2' ? (
		<PublicDashboardView publicDashboardId={PUBLIC_ID} data={data.data} />
	) : null;
}

interface Published {
	panels?: number;
	timeRangeEnabled?: boolean;
	defaultTimeRange?: string;
}

function publish({
	panels = 3,
	timeRangeEnabled = true,
	defaultTimeRange = '30m',
}: Published = {}): void {
	const { id: _id, ...dashboard } = dashboardResponse({
		panels,
		sectioned: panels > 0,
		variables: ['query', 'dynamic'],
		locked: true,
	}).data;
	server.use(
		rest.get('*/api/v2/public/dashboards/:id', (_req, res, ctx) =>
			res(
				ctx.json({
					status: 'success',
					data: {
						dashboard,
						publicDashboard: { timeRangeEnabled, defaultTimeRange, publicPath: '' },
					},
				}),
			),
		),
		rest.get(
			'*/api/v2/public/dashboards/:id/panels/:key/query_range',
			(_req, res, ctx) => res(ctx.json(emptyPanelResponse())),
		),
	);
}

describe('PublicDashboardView', () => {
	let requests: URL[] = [];
	const track = (req: { url: URL }): void => {
		requests.push(req.url);
	};
	const panelRequests = (): URL[] =>
		requests.filter((url) => url.pathname.endsWith('/query_range'));
	const lastWindow = (): number[] => {
		const params = panelRequests().at(-1)?.searchParams;
		return [Number(params?.get('startTime')), Number(params?.get('endTime'))];
	};

	beforeEach(() => {
		requests = [];
		localStorage.clear();
		jest.spyOn(Date, 'now').mockReturnValue(NOW);
		server.events.on('request:start', track);
	});

	afterEach(() => {
		server.events.removeAllListeners();
		jest.restoreAllMocks();
	});

	it('asks only the public endpoints for a dashboard with variables', async () => {
		publish();
		render(<Host />, undefined, {
			initialRoute: `/public/dashboard/${PUBLIC_ID}?expandedWidgetId=request-rate`,
		});

		await expect(screen.findAllByTestId(/^panel-/)).resolves.not.toHaveLength(0);
		await waitFor(() => expect(panelRequests()).toHaveLength(3));

		const isPublic = ({ pathname }: URL): boolean =>
			pathname.startsWith(`/api/v2/public/dashboards/${PUBLIC_ID}`);
		expect(requests.filter((url) => !isPublic(url)).map(String)).toStrictEqual(
			[],
		);
		expect(
			screen.queryByTestId('dashboard-variables-bar'),
		).not.toBeInTheDocument();
		// The assistant would look the public id up as a dashboard's own.
		expect(selectAssistantRoot(usePageContextStore.getState())).toBeNull();
	});

	it('keeps the panel view closed when its url is typed by hand', async () => {
		publish();
		render(<Host />, undefined, {
			initialRoute: `/public/dashboard/${PUBLIC_ID}?expandedWidgetId=request-rate`,
		});

		await screen.findAllByTestId(/^panel-/);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('hides the time controls when the publisher pinned the range', async () => {
		publish({ timeRangeEnabled: false });
		render(<Host />);

		await screen.findAllByTestId(/^panel-/);
		expect(screen.queryByTestId('datetime-selection')).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('public-dashboard-refresh'),
		).not.toBeInTheDocument();
	});

	it.each([true, false])(
		'offers to extend an empty panel only when the visitor may change the time: %s',
		async (timeRangeEnabled) => {
			publish({ panels: 1, timeRangeEnabled });
			render(<Host />);

			const { textContent } = await screen.findByTestId('panel-no-data');
			expect(textContent?.includes('Extend time range')).toBe(timeRangeEnabled);
			expect(textContent?.includes('Try widening the range')).toBe(
				timeRangeEnabled,
			);
			expect(
				screen.getByTestId(
					timeRangeEnabled
						? 'panel-no-data-secondary-action'
						: 'panel-no-data-action',
				),
			).toHaveTextContent('Retry');
		},
	);

	it('queries the range the visitor picks', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		publish({ panels: 1 });
		render(<Host />);

		await waitFor(() => expect(panelRequests()).toHaveLength(1));
		const [start, end] = lastWindow();
		expect(end - start).toBe(30 * 60 * 1000);

		await user.click(screen.getByTestId('pick-1h'));
		await waitFor(() => {
			const [from, to] = lastWindow();
			expect(to - from).toBe(60 * 60 * 1000);
		});

		await user.click(screen.getByTestId('pick-custom'));
		await waitFor(() => expect(lastWindow()).toStrictEqual([5, 9]));
	});

	it('falls back to the default range when the published one is not a picker range', async () => {
		publish({ panels: 1, defaultTimeRange: '1h30m' });
		render(<Host />);

		await waitFor(() => expect(panelRequests()).toHaveLength(1));
		const [start, end] = lastWindow();
		expect(end - start).toBe(30 * 60 * 1000);
	});

	it('does not tell a visitor to set up an empty dashboard', async () => {
		publish({ panels: 0 });
		render(<Host />);

		const empty = await screen.findByTestId('dashboard-empty-state');
		expect(empty).toHaveTextContent('This dashboard is empty');
		expect(empty).not.toHaveTextContent('Welcome to your new dashboard');
	});
});
