import type { VIEWS } from './Explorer/Domains/DomainDetails/constants';

export interface APIMonitoringResponseColumn {
	name: string;
	signal: string;
	fieldContext: string;
	fieldDataType: string;
	queryName: string;
	aggregationIndex: number;
	meta: Record<string, any>;
	columnType: string;
}

export interface APIDomainsRowData {
	key: string;
	domainName: string;
	endpointCount: number | string;
	rate: number | string;
	errorRate: number | string;
	latency: number | string;
	lastUsed: string;
}

export interface UseDomainListAssistantContextArgs {
	/** As the list's request sends it; the endpoint adds its own scope to it. */
	filterExpression: string;
	isShowingIP: boolean;
}

export interface UseDomainAssistantPathArgs {
	domainName: string;
	/** Empty while the tab covers every endpoint of the domain. */
	endPointName?: string;
	view: VIEWS;
	/** In seconds. */
	timeRange: { startTime: number; endTime: number };
	/** The whole filter the open tab ran with, its domain and endpoint scope included. */
	filterExpression: string;
	groupBy?: string[];
}
