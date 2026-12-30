import { InfraMonitoringEntity } from '../../constants';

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
