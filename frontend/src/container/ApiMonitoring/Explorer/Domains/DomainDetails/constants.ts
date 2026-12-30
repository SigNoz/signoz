import type { GroupByKey } from 'types/api/v5/queryRange';

export enum VIEWS {
	ALL_ENDPOINTS = 'all_endpoints',
	ENDPOINT_STATS = 'endpoint_stats',
	TOP_ERRORS = 'top_errors',
}

export const VIEW_TYPES = {
	ALL_ENDPOINTS: VIEWS.ALL_ENDPOINTS,
	ENDPOINT_STATS: VIEWS.ENDPOINT_STATS,
	TOP_ERRORS: VIEWS.TOP_ERRORS,
};

// Span attribute keys - these are the source of truth for all attribute keys
export const SPAN_ATTRIBUTES = {
	HTTP_URL: 'http_url',
	RESPONSE_STATUS_CODE: 'response_status_code',
	SERVER_NAME: 'http_host',
	SERVER_PORT: 'net.peer.port',
} as const;

/** The Noz backend's limit for a target's ID; a longer one cuts the whole page. */
export const MAX_ENDPOINT_ID_LENGTH = 256;

export const TOP_ERRORS_GROUP_BY: GroupByKey[] = [
	{
		name: SPAN_ATTRIBUTES.HTTP_URL,
		fieldDataType: 'string',
		fieldContext: 'attribute',
	},
	{
		name: SPAN_ATTRIBUTES.RESPONSE_STATUS_CODE,
		fieldDataType: 'string',
		fieldContext: 'span',
	},
	{
		name: 'status_message',
		fieldDataType: 'string',
		fieldContext: 'span',
	},
];
