import type { AlertRuleTimelineTableResponse } from 'types/api/alerts/def';

export const TIMELINE_TABLE_PAGE_SIZE = 20;

export const TIMELINE_TIME_FIELD =
	'unixMilli' satisfies keyof AlertRuleTimelineTableResponse;
