import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';

import { VIEWS } from '../../constants';
import { useDomainAssistantPath } from '../useDomainAssistantPath';

const DOMAIN = 'api.stripe.com';
const ENDPOINT = '/v1/charges';
const TIME_RANGE = { startTime: 1795946400, endTime: 1795950000 };
const FILTER = "http_host = 'api.stripe.com' AND (service.name = 'checkout')";
const TIME = { mode: 'range', startMs: 1795946400000, endMs: 1795950000000 };

describe('useDomainAssistantPath', () => {
	it('sends the domain with the open tab, its time and the filter the tab ran with', () => {
		renderHook(() =>
			useDomainAssistantPath({
				domainName: DOMAIN,
				view: VIEWS.ALL_ENDPOINTS,
				timeRange: TIME_RANGE,
				filterExpression: FILTER,
				groupBy: ['service.name'],
			}),
		);

		expect(snapshot().activePaths).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: { kind: 'domain', resourceId: DOMAIN },
						state: {
							time: TIME,
							activeViewPath: ['all_endpoints'],
							dataViews: [
								{
									key: 'endpoint_list',
									shape: 'table',
									signal: 'traces',
									filter: { expression: FILTER },
									groupBy: [{ name: 'service.name' }],
								},
							],
						},
					},
				],
			},
		]);
	});

	it('puts the picked endpoint, with the open tab, below the domain', () => {
		renderHook(() =>
			useDomainAssistantPath({
				domainName: DOMAIN,
				endPointName: ENDPOINT,
				view: VIEWS.TOP_ERRORS,
				timeRange: TIME_RANGE,
				filterExpression: FILTER,
			}),
		);

		expect(snapshot().activePaths?.[0].nodes).toStrictEqual([
			{ target: { kind: 'domain', resourceId: DOMAIN } },
			{
				target: { kind: 'endpoint', resourceId: ENDPOINT },
				state: {
					time: TIME,
					activeViewPath: ['top_errors'],
					dataViews: [
						{
							key: 'top_error_list',
							shape: 'table',
							signal: 'traces',
							filter: { expression: FILTER },
						},
					],
				},
			},
		]);
	});
});
