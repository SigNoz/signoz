import { QueryParams } from 'constants/query';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import LeftToolbarActions from 'container/QueryBuilder/components/ToolbarActions/LeftToolbarActions';
import { noop } from 'lodash-es';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';
import { QueryBuilderContextType } from 'types/common/queryBuilder';

import { useLogsExplorerView } from '../useLogsExplorerView';
import { ExplorerViews } from '../utils';

const view = (key: ExplorerViews): Record<string, unknown> => ({
	name: key,
	label: key,
	show: true,
	disabled: false,
	key,
});

const ITEMS = {
	list: view(ExplorerViews.LIST),
	timeseries: view(ExplorerViews.TIMESERIES),
	patterns: view(ExplorerViews.PATTERNS),
	patternsBody: view(ExplorerViews.PATTERNS_BODY),
};

function ViewSwitcher(): JSX.Element {
	const { selectedView, handleChangeSelectedView } = useLogsExplorerView();
	return (
		<LeftToolbarActions
			items={ITEMS}
			selectedView={selectedView}
			onChangeSelectedView={handleChangeSelectedView}
			showFilter
			handleFilterVisibilityChange={noop}
		/>
	);
}

const route = (panelType: string, patterns = false): string => {
	const params = new URLSearchParams({
		[QueryParams.panelTypes]: JSON.stringify(panelType),
	});
	if (patterns) {
		params.set(QueryParams.logsExplorerView, JSON.stringify('patterns'));
	}
	return `${ROUTES.LOGS_EXPLORER}?${params}`;
};

// The view param is a shallow nuqs write, which the router's location does not see.
const urlParam = (key: string): string | null =>
	getUnstableCurrentSearchParams().get(key);

const redirectWithQueryBuilderData = jest.fn() as jest.MockedFunction<
	QueryBuilderContextType['redirectWithQueryBuilderData']
>;

const renderAt = (initialRoute: string, panelType: PANEL_TYPES): void => {
	render(<ViewSwitcher />, undefined, {
		initialRoute,
		queryBuilderOverrides: {
			panelType,
			currentQuery: initialQueriesMap.logs,
			handleSetConfig: jest.fn(),
			redirectWithQueryBuilderData,
			updateAllQueriesOperators: (query: Query): Query => query,
			updateQueriesData: (query: Query): Query => query,
		} as Partial<QueryBuilderContextType>,
	});
};

describe('useLogsExplorerView', () => {
	it('opens on the patterns view from the URL', () => {
		renderAt(route('list', true), PANEL_TYPES.LIST);

		expect(screen.getByTestId('explorer-view-patterns')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
		expect(screen.getByTestId('explorer-view-list')).toHaveAttribute(
			'aria-pressed',
			'false',
		);
	});

	it('switches from list to patterns by setting only the view param', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderAt(route('list'), PANEL_TYPES.LIST);

		await user.click(screen.getByTestId('explorer-view-patterns'));

		await waitFor(() =>
			expect(urlParam(QueryParams.logsExplorerView)).toBe('"patterns"'),
		);
		expect(urlParam(QueryParams.panelTypes)).toBe('"list"');
		expect(redirectWithQueryBuilderData).not.toHaveBeenCalled();
		expect(screen.getByTestId('explorer-view-patterns')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
	});

	it('switches from patterns back to list by clearing the view param', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderAt(route('list', true), PANEL_TYPES.LIST);

		await user.click(screen.getByTestId('explorer-view-list'));

		await waitFor(() =>
			expect(urlParam(QueryParams.logsExplorerView)).toBeNull(),
		);
		expect(redirectWithQueryBuilderData).not.toHaveBeenCalled();
		expect(screen.getByTestId('explorer-view-list')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
	});

	it('switches from time series to patterns in one redirect to the list panel type', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderAt(route('graph'), PANEL_TYPES.TIME_SERIES);

		await user.click(screen.getByTestId('explorer-view-patterns'));

		expect(redirectWithQueryBuilderData).toHaveBeenCalledTimes(1);
		expect(redirectWithQueryBuilderData.mock.calls[0][1]).toStrictEqual({
			[QueryParams.logsExplorerView]: ExplorerViews.PATTERNS,
			[QueryParams.panelTypes]: PANEL_TYPES.LIST,
		});
	});

	it('switches from patterns to time series and clears the view param', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderAt(route('list', true), PANEL_TYPES.LIST);

		await user.click(screen.getByTestId('explorer-view-timeseries'));

		expect(redirectWithQueryBuilderData).toHaveBeenCalledTimes(1);
		expect(redirectWithQueryBuilderData.mock.calls[0][1]).toStrictEqual({
			[QueryParams.logsExplorerView]: null,
			[QueryParams.panelTypes]: PANEL_TYPES.TIME_SERIES,
		});
	});

	it('switches between the two patterns views by setting only the view param', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderAt(route('list', true), PANEL_TYPES.LIST);

		await user.click(screen.getByTestId('explorer-view-patterns-body'));

		await waitFor(() =>
			expect(urlParam(QueryParams.logsExplorerView)).toBe('"patterns-body"'),
		);
		expect(redirectWithQueryBuilderData).not.toHaveBeenCalled();
		expect(screen.getByTestId('explorer-view-patterns-body')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
	});
});
