import type {
	Querybuildertypesv5PatternsDataDTO,
	Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { ENVIRONMENT } from 'constants/env';
import ROUTES from 'constants/routes';
import { initialQueriesMap } from 'constants/queryBuilder';
import { ChangeViewFunctionType } from 'hooks/useHandleExplorerTabChange';
import { server } from 'mocks-server/server';
import { ExplorerViews } from 'pages/LogsExplorer/utils';
import { rest } from 'msw';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { QueryBuilderContextType } from 'types/common/queryBuilder';

import { safeNavigateMock } from '__tests__/safeNavigateMock';

import LogsPatternsView from '../LogsPatternsView';

const QUERY_RANGE_URL = `${ENVIRONMENT.baseURL}/api/v5/query_range`;
const FILTER = "service.name = 'api'";

const stagedQuery: Query = {
	...initialQueriesMap.logs,
	id: 'staged-1',
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: [
			{
				...initialQueriesMap.logs.builder.queryData[0],
				filter: { expression: FILTER },
			},
		],
	},
};

const patternsData = (
	overrides: Partial<Querybuildertypesv5PatternsDataDTO> = {},
): Querybuildertypesv5PatternsDataDTO => ({
	queryName: 'A',
	sampleRate: 1,
	total: 1500,
	patterns: [
		{
			id: '11',
			pattern: 'GET <*> 200',
			count: 1234,
			percent: 82.27,
			trend: [],
		},
		{ id: '22', pattern: '', count: 266, percent: 17.73, trend: null },
	],
	...overrides,
});

function mockPatterns(
	data: Querybuildertypesv5PatternsDataDTO,
	requests: Querybuildertypesv5QueryRangeRequestDTO[] = [],
	warning?: object,
): void {
	server.use(
		rest.post(QUERY_RANGE_URL, async (req, res, ctx) => {
			requests.push(await req.json());
			return res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: { type: 'pattern', data: { results: [data] }, warning },
				}),
			);
		}),
	);
}

const updateQueriesData: QueryBuilderContextType['updateQueriesData'] = (
	query,
	type,
	updateCallback,
) => ({
	...query,
	builder: { ...query.builder, [type]: query.builder[type].map(updateCallback) },
});

const handleChangeSelectedView =
	jest.fn() as jest.MockedFunction<ChangeViewFunctionType>;
const setWarning = jest.fn();

const renderView = (): void => {
	render(
		<LogsPatternsView
			queryKeyRef={{ current: null }}
			handleChangeSelectedView={handleChangeSelectedView}
			setIsLoadingQueries={jest.fn()}
			setWarning={setWarning}
		/>,
		undefined,
		{
			queryBuilderOverrides: {
				stagedQuery,
				updateQueriesData,
			} as Partial<QueryBuilderContextType>,
		},
	);
};

describe('LogsPatternsView', () => {
	it('requests the patterns of the staged filter', async () => {
		const requests: Querybuildertypesv5QueryRangeRequestDTO[] = [];
		mockPatterns(patternsData(), requests);

		renderView();

		await screen.findByTestId('logs-patterns-table');
		expect(requests).toHaveLength(1);
		const [request] = requests;
		expect(request.requestType).toBe('pattern');
		expect(request.compositeQuery?.queries).toStrictEqual([
			{
				type: 'builder_query',
				spec: {
					name: 'A',
					signal: 'logs',
					limit: 100,
					stepInterval: Math.ceil(
						((request.end ?? 0) - (request.start ?? 0)) / 1000 / 60,
					),
					filter: { expression: FILTER },
				},
			},
		]);
	});

	it('shows each pattern with its count and share', async () => {
		mockPatterns(patternsData());

		renderView();

		await expect(
			screen.findByTestId('pattern-template-11'),
		).resolves.toHaveTextContent('GET <*> 200');
		expect(screen.getByTestId('pattern-count-11')).toHaveTextContent('1,234');
		expect(screen.getByTestId('pattern-share-11')).toHaveTextContent('82.3%');
		expect(screen.getByTestId('pattern-trend-11')).toBeInTheDocument();
	});

	it('labels a pattern without a template as unknown', async () => {
		mockPatterns(patternsData());

		renderView();

		await expect(
			screen.findByTestId('pattern-template-22'),
		).resolves.toHaveTextContent('Unknown pattern');
	});

	it('shows the logs of a pattern in the list view, filtered on its template', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockPatterns(patternsData());

		renderView();

		await user.click(await screen.findByTestId('pattern-show-logs-11'));

		expect(handleChangeSelectedView).toHaveBeenCalledTimes(1);
		const [view, queryData] = handleChangeSelectedView.mock.calls[0];
		expect(view).toBe(ExplorerViews.LIST);
		expect(queryData?.query.builder.queryData[0].filter).toStrictEqual({
			expression: "service.name = 'api' AND pattern('GET <*> 200')",
		});
	});

	it('shows the warnings of the patterns response', async () => {
		const warning = {
			message: 'Encountered warnings',
			warnings: [{ message: 'ignored: body' }],
		};
		mockPatterns(patternsData(), [], warning);

		renderView();

		await waitFor(() => expect(setWarning).toHaveBeenLastCalledWith(warning));
	});

	it('opens log pipelines to drop the logs of a pattern', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockPatterns(patternsData());

		renderView();

		await user.click(await screen.findByTestId('pattern-drop-logs-11'));

		expect(safeNavigateMock).toHaveBeenCalledWith(ROUTES.LOGS_PIPELINES);
	});

	it('offers no logs for a pattern without a template', async () => {
		mockPatterns(patternsData());

		renderView();

		await screen.findByTestId('pattern-template-22');
		expect(screen.queryByTestId('pattern-show-logs-22')).not.toBeInTheDocument();
	});

	it('notes that counts are estimated when the logs were sampled', async () => {
		mockPatterns(patternsData({ sampleRate: 1200 }));

		renderView();

		await expect(
			screen.findByTestId('logs-patterns-sample-note'),
		).resolves.toHaveTextContent(
			'Counts are estimated from a 1-in-1,200 sample of the matching logs.',
		);
	});

	it('has no sample note when every log was read', async () => {
		mockPatterns(patternsData());

		renderView();

		await screen.findByTestId('logs-patterns-table');
		expect(
			screen.queryByTestId('logs-patterns-sample-note'),
		).not.toBeInTheDocument();
	});

	it('shows the empty search state when no pattern matches the filter', async () => {
		mockPatterns(patternsData({ patterns: [], total: 0 }));

		renderView();

		await expect(
			screen.findByTestId('logs-patterns-empty'),
		).resolves.toHaveTextContent('This query had no results.');
	});

	it('shows the error from the server', async () => {
		server.use(
			rest.post(QUERY_RANGE_URL, (_req, res, ctx) =>
				res(
					ctx.status(400),
					ctx.json({
						status: 'error',
						error: {
							code: 'invalid_input',
							message: 'pattern requests take one logs builder query',
						},
					}),
				),
			),
		);

		renderView();

		await expect(
			screen.findByTestId('logs-patterns-error'),
		).resolves.toHaveTextContent('pattern requests take one logs builder query');
	});
});
