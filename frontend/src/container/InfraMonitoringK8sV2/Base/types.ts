import { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import {
	InframonitoringtypesContainerStatusDTO,
	InframonitoringtypesNodeConditionDTO,
	InframonitoringtypesPodStatusDTO,
	Querybuildertypesv5QueryWarnDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import APIError from 'types/api/error';

import { EntityCountConfig } from './components/EntityCountsSection/EntityCountsSection';
import { InfraMonitoringEntity } from '../constants';
import { SelectedItemParams } from '../hooks';
import type { OrderBySchemaType } from '../schemas';

export type K8sDetailsCountConfig<T> = EntityCountConfig<T>;

export type K8sBaseFilters = {
	filter: {
		expression: string;
		filterByStatus?: 'active' | 'inactive' | '';
		filterByPodStatus?: InframonitoringtypesPodStatusDTO[];
		filterByNodeReadiness?: InframonitoringtypesNodeConditionDTO[];
		filterByContainerStatus?: InframonitoringtypesContainerStatusDTO[];
	};
	groupBy?: Array<{ name: string }>;
	offset?: number;
	limit?: number;
	start: number;
	end: number;
	orderBy?: {
		key: { name: string };
		direction: 'asc' | 'desc';
	};
};

export interface K8sBaseListResponse<T> {
	type?: 'list' | 'grouped_list';
	records?: T[];
	data?: T[];
	total: number;
	error?: APIError | null;
	rawData?: unknown;
	endTimeBeforeRetention?: boolean;
	warning?: Querybuildertypesv5QueryWarnDataDTO | null;
}

export type FetchK8sList<T> = (
	filters: K8sBaseFilters,
	signal?: AbortSignal,
) => Promise<K8sBaseListResponse<T>>;

export interface K8sListQueryData<T> extends Omit<
	K8sBaseListResponse<T>,
	'type' | 'records'
> {
	data: T[];
}

/** What a list asks for, apart from the time range. */
export interface K8sListRequest {
	entity: InfraMonitoringEntity;
	page: number;
	pageSize: number;
	expression: string;
	orderBy: OrderBySchemaType;
	groupBy: string[];
	status: string;
	podStatus: InframonitoringtypesPodStatusDTO[];
	nodeReadiness: InframonitoringtypesNodeConditionDTO[];
	containerStatus: InframonitoringtypesContainerStatusDTO[];
	extraQueryKeyParts: string[];
}

export interface UseK8sListQueryArgs<T> {
	request: K8sListRequest;
	fetchListData: FetchK8sList<T>;
}

export type UseK8sListQueryReturn<T> = UseQueryResult<K8sListQueryData<T>> & {
	queryKey: unknown[];
};

export interface K8sDetailsMetadataConfig<T> {
	label: string;
	getValue: (entity: T) => string | number;
	render?: (value: string | number, entity: T) => ReactNode;
}

export interface K8sDetailsFilters {
	filter: { expression: string };
	start: number;
	end: number;
}

export interface K8sDetailsWidgetInfo {
	title: string;
	yAxisUnit: string;
	docPath?: string;
	description?: string;
}

export type GetEntityQueryPayload<T> = (
	entity: T,
	start: number,
	end: number,
) => GetQueryResultsProps[];

export interface K8sDetailsTabsConfig {
	/** Declared by categories whose resources relate to others; see relations.ts */
	showOverview?: boolean;
	showMetrics?: boolean;
	showLogs?: boolean;
	showTraces?: boolean;
	showEvents?: boolean;
}

export interface K8sDetailsCustomTabRenderProps<T> {
	entity: T;
	/** Time range in seconds — see useEntityDetailsTime */
	timeRange: { startTime: number; endTime: number };
	selectedInterval: Time;
	handleTimeChange: (
		interval: Time | CustomTimeType,
		dateTimeRange?: [number, number],
	) => void;
}

export interface K8sDetailsCustomTab<T> {
	key: string;
	label: string;
	icon: ReactNode;
	render: (props: K8sDetailsCustomTabRenderProps<T>) => ReactNode;
}

export interface K8sBaseDetailsProps<T> {
	category: InfraMonitoringEntity;
	// Data fetching configuration
	getSelectedItemExpression: (params: SelectedItemParams) => string;
	fetchEntityData: (
		filters: K8sDetailsFilters,
		signal?: AbortSignal,
	) => Promise<{ data: T | null; error?: APIError | null }>;
	// Entity configuration
	getEntityName: (entity: T) => string;
	getInitialLogTracesExpression: (entity: T) => string;
	getInitialEventsExpression: (entity: T) => string;
	metadataConfig: K8sDetailsMetadataConfig<T>[];
	countsConfig?: K8sDetailsCountConfig<T>[];
	getCountsFilterExpression?: (entity: T) => string;
	entityWidgetInfo: K8sDetailsWidgetInfo[];
	getEntityQueryPayload: GetEntityQueryPayload<T>;
	queryKeyPrefix: string;
	/** When true, only metrics are shown and the Metrics/Logs/Traces/Events tab bar is hidden. */
	hideDetailViewTabs?: boolean;
	tabsConfig?: K8sDetailsTabsConfig;
	customTabs?: K8sDetailsCustomTab<T>[];
}

export interface K8sBaseDetailsContentProps<T> {
	entity: T;
	category: InfraMonitoringEntity;
	metadataConfig: K8sDetailsMetadataConfig<T>[];
	countsConfig?: K8sDetailsCountConfig<T>[];
	getCountsFilterExpression?: (entity: T) => string;
	selectedItem: string | null;
	handleClose: () => void;
	entityWidgetInfo: K8sDetailsWidgetInfo[];
	getEntityQueryPayload: GetEntityQueryPayload<T>;
	queryKeyPrefix: string;
	hideDetailViewTabs: boolean;
	tabsConfig?: K8sDetailsTabsConfig;
	customTabs?: K8sDetailsCustomTab<T>[];
	logsAndTracesInitialExpression: string;
	eventsInitialExpression: string;
	/** The drawer entity's own attributes, used to find and scope related resources */
	entityAttributes: Record<string, string>;
	/** Name of the drawer entity, for the back control of a resource opened from it */
	entityName: string;
}

// Aliases for backward compatibility
export type CustomTab<T> = K8sDetailsCustomTab<T>;
