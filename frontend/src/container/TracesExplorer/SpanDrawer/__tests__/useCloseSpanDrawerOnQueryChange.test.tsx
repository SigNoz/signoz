import { ReactNode } from 'react';
import { initialQueriesMap } from 'constants/queryBuilder';
import { ExplorerViews } from 'pages/LogsExplorer/utils';
import { AllTheProviders, renderHook } from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { useCloseSpanDrawerOnQueryChange } from '../useCloseSpanDrawerOnQueryChange';
import { useSpanDrawerParams } from '../useSpanDrawerParams';

type HarnessProps = { view: ExplorerViews; queryId: string | null };

const stagedQueryOf = (queryId: string | null): Query | null =>
	queryId ? { ...initialQueriesMap.traces, id: queryId } : null;

const renderDrawer = (initialProps: HarnessProps) => {
	let queryId = initialProps.queryId;
	const utils = renderHook(
		({ view }: HarnessProps) => {
			useCloseSpanDrawerOnQueryChange(view);
			return useSpanDrawerParams()[0];
		},
		{
			initialProps,
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders
						initialRoute="/?traceId=trace-1&spanId=span-a"
						queryBuilderOverrides={{ stagedQuery: stagedQueryOf(queryId) }}
					>
						{children}
					</AllTheProviders>
				);
			},
		},
	);
	return {
		...utils,
		rerender: (props: HarnessProps): void => {
			queryId = props.queryId;
			utils.rerender(props);
		},
	};
};

const OPEN = { traceId: 'trace-1', spanId: 'span-a' };
const CLOSED = { traceId: null, spanId: null };

describe('useCloseSpanDrawerOnQueryChange', () => {
	it('closes the drawer on a new query', () => {
		const { result, rerender } = renderDrawer({
			view: ExplorerViews.LIST,
			queryId: 'query-1',
		});

		rerender({ view: ExplorerViews.LIST, queryId: 'query-2' });

		expect(result.current).toStrictEqual(CLOSED);
	});

	it('closes the drawer on another view, where the list is not mounted', () => {
		const { result, rerender } = renderDrawer({
			view: ExplorerViews.LIST,
			queryId: 'query-1',
		});

		rerender({ view: ExplorerViews.TIMESERIES, queryId: 'query-1' });

		expect(result.current).toStrictEqual(CLOSED);
	});

	it('keeps a linked drawer open while the staged query resets and loads', () => {
		const { result, rerender } = renderDrawer({
			view: ExplorerViews.LIST,
			queryId: 'previous-page-query',
		});

		rerender({ view: ExplorerViews.LIST, queryId: null });
		rerender({ view: ExplorerViews.LIST, queryId: 'query-1' });

		expect(result.current).toStrictEqual(OPEN);
	});
});
