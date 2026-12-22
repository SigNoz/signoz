import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { renderHook } from 'tests/test-utils';

import { useServicesListAssistantContext } from '../useServicesListAssistantContext';

const PROD_NOT_KUBE: IResourceAttribute[] = [
	{
		id: '1',
		tagKey: 'resource_deployment.environment',
		operator: 'IN',
		tagValue: ['prod', 'staging'],
	},
	{
		id: '2',
		tagKey: 'resource_k8s.namespace.name',
		operator: 'Not IN',
		tagValue: ['kube-system'],
	},
];

function servicesView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.servicelist,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

describe('useServicesListAssistantContext', () => {
	it('sends the resource filter as an expression', () => {
		renderHook(() => useServicesListAssistantContext(PROD_NOT_KUBE));

		expect(servicesView()).toStrictEqual({
			key: 'service_list',
			shape: 'table',
			filter: {
				expression:
					"deployment.environment in ['prod', 'staging'] AND k8s.namespace.name NOT IN ['kube-system']",
			},
		});
	});

	it('sends the table alone while no resource filter applies', () => {
		renderHook(() => useServicesListAssistantContext([]));

		expect(servicesView()).toStrictEqual({
			key: 'service_list',
			shape: 'table',
		});
	});
});
