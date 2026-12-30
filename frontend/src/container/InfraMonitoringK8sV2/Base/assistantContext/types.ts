import type { InfraMonitoringEntity } from '../../constants';
import type { OrderBySchemaType } from '../../schemas';

export interface UseInfraListAssistantContextArgs {
	entity: InfraMonitoringEntity;
	filterExpression: string;
	/** Hosts only: `active`, `inactive`, or empty for all. */
	statusFilter: string;
	podStatusFilter: string[];
	nodeReadinessFilter: string[];
	containerStatusFilter: string[];
	groupBy: string[];
	orderBy: OrderBySchemaType;
	page: number;
	pageSize: number;
}
