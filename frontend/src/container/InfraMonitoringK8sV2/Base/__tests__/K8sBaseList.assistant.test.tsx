import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { render, waitFor } from 'tests/test-utils';

import {
	INFRA_MONITORING_K8S_PARAMS_KEYS,
	InfraMonitoringEntity,
} from '../../constants';
import { K8sBaseList, type K8sEntityData } from '../K8sBaseList';

jest.mock('container/TopNav/DateTimeSelectionV2/index.tsx', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="mock-datetime" />,
}));

describe('K8sBaseList — assistant context', () => {
	it('adds the open list with the status filter and grouping from the url', async () => {
		render(
			<NuqsTestingAdapter
				searchParams={{
					[INFRA_MONITORING_K8S_PARAMS_KEYS.POD_STATUS_FILTER]: 'failed',
					[INFRA_MONITORING_K8S_PARAMS_KEYS.GROUP_BY]: JSON.stringify([
						'k8s.namespace.name',
					]),
				}}
			>
				<K8sBaseList<K8sEntityData & { id: string }>
					entity={InfraMonitoringEntity.PODS}
					tableColumns={[]}
					fetchListData={jest.fn().mockResolvedValue({ data: [], total: 0 })}
					getRowKey={({ id }): string => id}
					getItemKey={({ id }): string => id}
					detailsQueryKeyPrefix="pod"
				/>
			</NuqsTestingAdapter>,
		);

		await waitFor(() =>
			expect(firstDataView()).toMatchObject({
				key: 'pod_list',
				groupBy: [{ name: 'k8s.namespace.name' }],
				settings: [{ name: 'pod_status', value: ['failed'] }],
			}),
		);
	});
});
