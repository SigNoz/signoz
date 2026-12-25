import type { ReactNode } from 'react';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { QueryBuilderValueProvider } from 'providers/QueryBuilder';
import { QUERY_BUILDER_DEFAULTS } from 'providers/queryBuilderDefaults';
import { renderHook } from 'tests/test-utils';

import { QuickFiltersSource } from '../../types';
import useActiveQueryIndex from '../useActiveQueryIndex';

const LAST_USED_QUERY = 2;

function renderIndex(
	source: QuickFiltersSource,
	panelType: PANEL_TYPES,
): number {
	const { result } = renderHook(() => useActiveQueryIndex(source), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryBuilderValueProvider
				value={{
					...QUERY_BUILDER_DEFAULTS,
					lastUsedQuery: LAST_USED_QUERY,
					panelType,
				}}
			>
				{children}
			</QueryBuilderValueProvider>
		),
	});
	return result.current;
}

describe('useActiveQueryIndex', () => {
	describe('AI observability builds a single query in the row-level views', () => {
		it.each([PANEL_TYPES.LIST, PANEL_TYPES.TRACE])(
			'drives the first query in %s',
			(panelType) => {
				expect(renderIndex(QuickFiltersSource.AI_OBSERVABILITY, panelType)).toBe(0);
			},
		);

		it.each([PANEL_TYPES.TIME_SERIES, PANEL_TYPES.TABLE])(
			'follows the last used query in %s',
			(panelType) => {
				expect(renderIndex(QuickFiltersSource.AI_OBSERVABILITY, panelType)).toBe(
					LAST_USED_QUERY,
				);
			},
		);
	});

	describe('other sources are unchanged', () => {
		it('lets the traces explorer track the last used query in list view', () => {
			expect(
				renderIndex(QuickFiltersSource.TRACES_EXPLORER, PANEL_TYPES.LIST),
			).toBe(LAST_USED_QUERY);
		});

		it('pins single-query sources to the first query in list view', () => {
			expect(
				renderIndex(QuickFiltersSource.INFRA_MONITORING, PANEL_TYPES.LIST),
			).toBe(0);
		});

		it('tracks the last used query outside list view', () => {
			expect(
				renderIndex(QuickFiltersSource.LOGS_EXPLORER, PANEL_TYPES.TIME_SERIES),
			).toBe(LAST_USED_QUERY);
		});
	});
});
