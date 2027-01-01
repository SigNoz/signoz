import {
	INFRA_MONITORING_ATTR_KEYS,
	InfraMonitoringEntity,
} from '../../../constants';
import { toEntityPath } from '../toEntityPath';

const STATE = { activeViewPath: ['metrics'] };
const POD_UID = '63edbad0-398e-48e5-baba-f7ded7c73f1b';
const CONTAINER_ATTRIBUTES = {
	[INFRA_MONITORING_ATTR_KEYS.K8S_CONTAINER_NAME]: 'api',
	[INFRA_MONITORING_ATTR_KEYS.K8S_POD_UID]: POD_UID,
	[INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME]: 'api-7f9c',
	[INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME]: 'shop',
	[INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME]: 'prod',
};

describe('toEntityPath', () => {
	it('puts the parents above the record, and names a pod by both its uid and name', () => {
		expect(
			toEntityPath(InfraMonitoringEntity.CONTAINERS, CONTAINER_ATTRIBUTES, STATE),
		).toStrictEqual([
			{ target: { kind: 'cluster', resourceId: 'prod' } },
			{ target: { kind: 'namespace', resourceId: 'shop' } },
			{ target: { kind: 'pod', resourceId: POD_UID, resourceName: 'api-7f9c' } },
			{ target: { kind: 'container', resourceId: 'api' }, state: STATE },
		]);
	});

	it('leaves out a parent the record has no attribute for', () => {
		expect(
			toEntityPath(
				InfraMonitoringEntity.NODES,
				{ [INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME]: 'node-1' },
				STATE,
			),
		).toStrictEqual([
			{ target: { kind: 'node', resourceId: 'node-1' }, state: STATE },
		]);
	});

	it('returns no path for a record without an id, rather than its parents alone', () => {
		expect(
			toEntityPath(
				InfraMonitoringEntity.PODS,
				{
					[INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME]: 'api-7f9c',
					[INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME]: 'shop',
				},
				STATE,
			),
		).toBeNull();
	});
});
