import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { renderHook } from 'tests/test-utils';

import { MetricsApplicationTab } from '../types';
import { useServiceAssistantContext } from '../useServiceAssistantContext';

const PRODUCTION: IResourceAttribute[] = [
	{
		id: '1',
		tagKey: 'resource_deployment.environment',
		operator: 'IN',
		tagValue: ['production'],
	},
];

function serviceViews(): DataViewDTO[] | null | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.servicedetail,
		activeViewPath: [],
	})?.state?.dataViews;
}

describe('useServiceAssistantContext', () => {
	it.each([
		[MetricsApplicationTab.OVER_METRICS, 'service_overview'],
		[MetricsApplicationTab.DB_CALL_METRICS, 'service_db_calls'],
		[MetricsApplicationTab.EXTERNAL_METRICS, 'service_external_calls'],
	])('sends the filter on %s, and drops it once cleared', (activeTab, key) => {
		const { rerender } = renderHook(
			({ resourceFilters }) =>
				useServiceAssistantContext({
					serviceName: 'checkout',
					activeTab,
					resourceFilters,
				}),
			{ initialProps: { resourceFilters: PRODUCTION } },
		);

		expect(serviceViews()).toStrictEqual([
			{
				key,
				shape: 'timeseries',
				filter: { expression: "deployment.environment in ['production']" },
			},
		]);

		rerender({ resourceFilters: [] });

		expect(serviceViews()).toStrictEqual([{ key, shape: 'timeseries' }]);
	});
});
