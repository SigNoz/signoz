import {
	KnownAssistantSurfaceDTO,
	type DataViewDTO,
} from '@signozhq/noz-client';
import {
	MetricsexplorertypesTreemapModeDTO,
	Querybuildertypesv5OrderDirectionDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useMetricsSummaryAssistantContext } from '../useMetricsSummaryAssistantContext';

function summaryViews(): DataViewDTO[] | null | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.metricsummary,
		activeViewPath: [],
	})?.state?.dataViews;
}

describe('useMetricsSummaryAssistantContext', () => {
	it('sends the table with its filter, sort and page, and the treemap with what sizes it', () => {
		renderHook(() =>
			useMetricsSummaryAssistantContext({
				filterExpression: "service.name = 'checkout'",
				orderBy: {
					key: { name: 'timeseries' },
					direction: Querybuildertypesv5OrderDirectionDTO.asc,
				},
				page: 2,
				pageSize: 25,
				treemapMode: MetricsexplorertypesTreemapModeDTO.timeseries,
			}),
		);

		const filter = { expression: "service.name = 'checkout'" };
		expect(summaryViews()).toStrictEqual([
			{
				key: 'metric_list',
				shape: 'table',
				signal: 'metrics',
				filter,
				sort: [{ field: { name: 'timeseries' }, direction: 'asc' }],
				pagination: { page: 2, pageSize: 25 },
			},
			{
				key: 'metric_proportion',
				shape: 'treemap',
				signal: 'metrics',
				filter,
				settings: [{ name: 'size_by', value: 'timeseries' }],
			},
		]);
	});

	it('leaves out a filter and a sort that are not set', () => {
		renderHook(() =>
			useMetricsSummaryAssistantContext({
				filterExpression: '',
				orderBy: {},
				page: 1,
				pageSize: 10,
				treemapMode: MetricsexplorertypesTreemapModeDTO.samples,
			}),
		);

		expect(summaryViews()?.[0]).toStrictEqual({
			key: 'metric_list',
			shape: 'table',
			signal: 'metrics',
			pagination: { page: 1, pageSize: 10 },
		});
	});
});
