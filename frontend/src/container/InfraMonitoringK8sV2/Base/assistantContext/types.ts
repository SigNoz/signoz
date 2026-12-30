import type { DataViewDTO } from '@signozhq/noz-client';

import type { InfraMonitoringEntity } from '../../constants';
import type { EntityAttributes } from '../relations';
import type { OrderBySchemaType } from '../../schemas';
import type { ENTITY_EXPRESSION_PARSERS } from './constants';

export interface EntityTabDataView extends Pick<
	DataViewDTO,
	'key' | 'shape' | 'signal'
> {
	/** The URL param that holds the filter the user typed on the tab. */
	expressionKey: keyof typeof ENTITY_EXPRESSION_PARSERS;
}

export interface UseInfraEntityAssistantPathArgs {
	category: InfraMonitoringEntity;
	attributes: EntityAttributes;
	/** The open tab. */
	view: string;
	/** The filtered data the tab shows; undefined on a tab of fixed charts. */
	dataView: EntityTabDataView | undefined;
	/** The scope the tab locks, ahead of the filter the user typed. */
	initialExpression: string;
	/** False while another component adds the open tab's path. */
	isActive: boolean;
}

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
