import { DataShapeDTO, KnownDataSignalDTO } from '@signozhq/noz-client';
import { parseAsString } from 'nuqs';

import { InfraMonitoringEntity, VIEWS } from '../../constants';
import { K8S_ENTITY_EVENTS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityEvents/hooks';
import { K8S_ENTITY_LOGS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityLogs/hooks';
import { K8S_ENTITY_TRACES_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityTraces/hooks';
import type { EntityTabDataView } from './types';

/** What the assistant calls one record of a category; a list's view key is `<kind>_list`. */
export const ENTITY_KINDS: Record<InfraMonitoringEntity, string> = {
	[InfraMonitoringEntity.HOSTS]: 'host',
	[InfraMonitoringEntity.CLUSTERS]: 'cluster',
	[InfraMonitoringEntity.NAMESPACES]: 'namespace',
	[InfraMonitoringEntity.NODES]: 'node',
	[InfraMonitoringEntity.PODS]: 'pod',
	[InfraMonitoringEntity.CONTAINERS]: 'container',
	[InfraMonitoringEntity.DEPLOYMENTS]: 'deployment',
	[InfraMonitoringEntity.STATEFULSETS]: 'statefulset',
	[InfraMonitoringEntity.DAEMONSETS]: 'daemonset',
	[InfraMonitoringEntity.JOBS]: 'job',
	[InfraMonitoringEntity.VOLUMES]: 'volume',
};

const NAMESPACED = [
	InfraMonitoringEntity.CLUSTERS,
	InfraMonitoringEntity.NAMESPACES,
];

/** The records a name is unique within, outermost first. */
export const ENTITY_PARENTS: Record<
	InfraMonitoringEntity,
	InfraMonitoringEntity[]
> = {
	[InfraMonitoringEntity.HOSTS]: [],
	[InfraMonitoringEntity.CLUSTERS]: [],
	[InfraMonitoringEntity.NAMESPACES]: [InfraMonitoringEntity.CLUSTERS],
	[InfraMonitoringEntity.NODES]: [InfraMonitoringEntity.CLUSTERS],
	[InfraMonitoringEntity.PODS]: NAMESPACED,
	[InfraMonitoringEntity.CONTAINERS]: [
		...NAMESPACED,
		InfraMonitoringEntity.PODS,
	],
	[InfraMonitoringEntity.DEPLOYMENTS]: NAMESPACED,
	[InfraMonitoringEntity.STATEFULSETS]: NAMESPACED,
	[InfraMonitoringEntity.DAEMONSETS]: NAMESPACED,
	[InfraMonitoringEntity.JOBS]: NAMESPACED,
	[InfraMonitoringEntity.VOLUMES]: NAMESPACED,
};

/** The URL params that hold the filter typed on each drawer tab. */
export const ENTITY_EXPRESSION_PARSERS = {
	[K8S_ENTITY_LOGS_EXPRESSION_KEY]: parseAsString,
	[K8S_ENTITY_TRACES_EXPRESSION_KEY]: parseAsString,
	[K8S_ENTITY_EVENTS_EXPRESSION_KEY]: parseAsString,
};

/** The drawer tabs that run a filtered query; the others show fixed charts. */
export const ENTITY_TAB_DATA_VIEWS = new Map<string, EntityTabDataView>([
	[
		VIEWS.LOGS,
		{
			key: 'entity_logs',
			shape: DataShapeDTO.list,
			signal: KnownDataSignalDTO.logs,
			expressionKey: K8S_ENTITY_LOGS_EXPRESSION_KEY,
		},
	],
	[
		VIEWS.TRACES,
		{
			key: 'entity_traces',
			shape: DataShapeDTO.table,
			signal: KnownDataSignalDTO.traces,
			expressionKey: K8S_ENTITY_TRACES_EXPRESSION_KEY,
		},
	],
	[
		VIEWS.EVENTS,
		{
			key: 'entity_events',
			shape: DataShapeDTO.table,
			signal: KnownDataSignalDTO.logs,
			expressionKey: K8S_ENTITY_EVENTS_EXPRESSION_KEY,
		},
	],
]);
