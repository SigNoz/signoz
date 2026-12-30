import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { back, getCurrentLocation } from 'lib/router/navigation';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import { UpdateTimeInterval } from 'store/actions';
import { unmockSafeNavigate } from 'tests/router-mocks';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useDurationHeatmapSelection } from '../useDurationHeatmapSelection';

jest.mock('store/actions', () => ({
	...jest.requireActual('store/actions'),
	UpdateTimeInterval: jest.fn(() => ({ type: 'UPDATE_TIME_INTERVAL' })),
}));

const WINDOW = { minTimeScale: 600, maxTimeScale: 1190 };

/** Two one-minute columns from 660 s, durations in `(1000, 4000]` ns. */
const SELECTION: HeatmapBoxSelection = {
	startTime: 660_000,
	endTime: 780_000,
	lowerBound: 1000,
	upperBound: 4000,
};
const TIME_ONLY = { ...SELECTION, lowerBound: null, upperBound: null };

const searchParam = (param: string): string | null =>
	new URLSearchParams(getCurrentLocation().search).get(param);

async function renderSelection(expression = ''): Promise<{
	select: (selection: HeatmapBoxSelection) => void;
	/** Types a filter without running it. */
	type: (expression: string) => void;
	filter: () => string | undefined;
}> {
	const { builder } = initialQueriesMap.traces;
	const query = {
		...initialQueriesMap.traces,
		builder: {
			...builder,
			queryData: [{ ...builder.queryData[0], filter: { expression } }],
		},
	};
	const search = new URLSearchParams({
		[QueryParams.relativeTime]: '30m',
	});
	applySerializedParams(serialize(query), search);
	const { result } = renderHook(
		() => ({
			queryBuilder: useQueryBuilder(),
			selection: useDurationHeatmapSelection(WINDOW),
		}),
		{
			wrapper: ({ children }) => (
				<AllTheProviders initialRoute={`${ROUTES.TRACES_EXPLORER}?${search}`}>
					{children}
				</AllTheProviders>
			),
		},
	);
	await waitFor(() =>
		expect(result.current.queryBuilder.stagedQuery).not.toBeNull(),
	);

	return {
		select: (selection) =>
			act(() => result.current.selection.onBoxSelect(selection)),
		type: (typed) =>
			act(() => {
				const { currentQuery, handleSetQueryData } = result.current.queryBuilder;
				handleSetQueryData(0, {
					...currentQuery.builder.queryData[0],
					filter: { expression: typed },
				});
			}),
		filter: () =>
			result.current.queryBuilder.currentQuery.builder.queryData[0].filter
				?.expression,
	};
}

describe('useDurationHeatmapSelection', () => {
	beforeAll(() => {
		unmockSafeNavigate();
	});

	afterEach(() => {
		jest.mocked(UpdateTimeInterval).mockClear();
	});

	it('sets the time range and a duration filter, which one Back undoes', async () => {
		const { select, filter } = await renderSelection("name = 'x'");
		const before = getCurrentLocation().search;

		select(SELECTION);

		await waitFor(() =>
			expect(filter()).toBe(
				"(name = 'x') duration_nano > 1000 AND duration_nano <= 4000",
			),
		);
		expect(searchParam(QueryParams.startTime)).toBe(String(660_000 * 1e6));
		expect(searchParam(QueryParams.endTime)).toBe(String(780_000 * 1e6));
		expect(searchParam(QueryParams.relativeTime)).toBeNull();
		expect(jest.mocked(UpdateTimeInterval)).toHaveBeenCalledWith(
			'custom',
			[660_000, 780_000],
		);

		act(() => back());

		await waitFor(() => expect(getCurrentLocation().search).toBe(before));
		await waitFor(() => expect(filter()).toBe("name = 'x'"));
	});

	it.each(['code NOT BETWEEN 200 AND 299', "name NOT REGEXP 'x'"])(
		'leaves %p as it was written',
		async (expression) => {
			const { select, filter } = await renderSelection(expression);

			select(SELECTION);

			await waitFor(() =>
				expect(filter()).toBe(
					`(${expression}) duration_nano > 1000 AND duration_nano <= 4000`,
				),
			);
		},
	);

	it('changes only the time for a full-height drag, keeping filter text not run yet', async () => {
		const { select, type, filter } = await renderSelection();
		const query = searchParam(COMPOSITE_QUERY_KEY);
		type("name = 'draft'");

		select(TIME_ONLY);

		await waitFor(() =>
			expect(searchParam(QueryParams.startTime)).toBe(String(660_000 * 1e6)),
		);
		expect(searchParam(QueryParams.relativeTime)).toBeNull();
		expect(searchParam(COMPOSITE_QUERY_KEY)).toBe(query);
		expect(filter()).toBe("name = 'draft'");
	});

	it('keeps the time range within the window the grid was drawn for', async () => {
		const { select } = await renderSelection();

		select({ ...SELECTION, startTime: 540_000, endTime: 1_200_000 });

		expect(jest.mocked(UpdateTimeInterval)).toHaveBeenCalledWith(
			'custom',
			[600_000, 1_190_000],
		);
	});
});
