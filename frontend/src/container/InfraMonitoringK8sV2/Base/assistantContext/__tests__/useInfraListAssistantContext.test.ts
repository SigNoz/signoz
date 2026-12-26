import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';

import { InfraMonitoringEntity } from '../../../constants';
import { useInfraListAssistantContext } from '../useInfraListAssistantContext';

describe('useInfraListAssistantContext', () => {
	it('sends the filters, grouping, sort and page the list ran with', () => {
		renderHook(() =>
			useInfraListAssistantContext({
				entity: InfraMonitoringEntity.NODES,
				filterExpression: "k8s.cluster.name = 'prod'",
				statusFilter: '',
				podStatusFilter: ['failed', 'pending'],
				nodeReadinessFilter: ['not_ready'],
				containerStatusFilter: [],
				groupBy: ['k8s.cluster.name'],
				orderBy: { columnName: 'cpu', order: 'desc' },
				page: 2,
				pageSize: 20,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'node_list',
			shape: 'table',
			signal: 'metrics',
			filter: { expression: "k8s.cluster.name = 'prod'" },
			groupBy: [{ name: 'k8s.cluster.name' }],
			sort: [{ field: { name: 'cpu' }, direction: 'desc' }],
			pagination: { page: 2, pageSize: 20 },
			settings: [
				{ name: 'pod_status', value: ['failed', 'pending'] },
				{ name: 'node_readiness', value: ['not_ready'] },
			],
		});
	});

	it('sends only the list and its page while nothing is filtered, grouped or sorted', () => {
		renderHook(() =>
			useInfraListAssistantContext({
				entity: InfraMonitoringEntity.HOSTS,
				filterExpression: '',
				statusFilter: '',
				podStatusFilter: [],
				nodeReadinessFilter: [],
				containerStatusFilter: [],
				groupBy: [],
				orderBy: null,
				page: 1,
				pageSize: 10,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'host_list',
			shape: 'table',
			signal: 'metrics',
			pagination: { page: 1, pageSize: 10 },
		});
	});
});
