/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import { initialQueriesMap } from 'constants/queryBuilder';
import { QueryParams } from 'constants/query';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import ROUTES from 'constants/routes';
import { FontSize, type LogViewMode } from 'container/OptionsMenu/types';
import { rest } from 'msw';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import type {
	BuilderQuery,
	QueryRangeRequestV5,
} from 'types/api/v5/queryRange';

import {
	choiceControl,
	countControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	savedViewLinkControl,
	savedViewLinkHandler,
	savedViewLinkRoute,
} from '@/storybook/msw/__story_mockdata__/savedViewLink';
import { dashboardsForUserResponse } from '@/storybook/msw/__story_mockdata__/dashboards';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';
import {
	RESPONSE_STATES,
	type ResponseState,
	respondWith,
} from '@/storybook/runtime/responseState';
import { buildUrl, emptyUrl } from 'lib/urlParams/url';

import { useAuditLogsOptionsStore } from '../store/useAuditLogsOptionsStore';
import {
	AUDIT_PAGE_SIZE,
	auditFieldKeysResponse,
	auditFieldValuesResponse,
	auditLogId,
	auditLogsResponse,
	auditQuickFiltersResponse,
	auditSavedViewsResponse,
	COLUMN_SETS,
	type ColumnSet,
	CUSTOM_AUDIT_COLUMNS,
	OUTCOME_MIXES,
	type OutcomeMix,
	PRINCIPAL_DEFAULT,
	PRINCIPAL_MAX,
	QUICK_FILTER_MAX,
	RELATIVE_TIME,
	SAVED_VIEW_MAX,
	timeRangeState,
} from './__story_mockdata__/auditLogs';

const EVENTS = 'Audit Logs · events';
const LIST = 'Audit Logs · list';
const FILTERS = 'Audit Logs · filters';

/** More than one page, so scrolling to the end asks for the next. */
const EVENT_MAX = 250;

/** Lines a raw or default row wraps to before it is clipped. */
const MAX_LINES_CAP = 10;

const LIST_FORMATS: readonly LogViewMode[] = ['table', 'list', 'raw'];

const FONT_SIZES = [FontSize.SMALL, FontSize.MEDIUM, FontSize.LARGE] as const;

/** The log a link points at, which is on the first page. */
const LINKED_LOG_INDEX = 2;

const EXPORT_DASHBOARDS = ['Security review', 'Access changes'];

const auditQuery: Query = {
	...initialQueriesMap.logs,
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: initialQueriesMap.logs.builder.queryData.map((queryData) => ({
			...queryData,
			source: 'audit',
		})),
	},
};

/**
 * A copied link carries the query with it. Without one the page writes its own
 * to the URL, and that write drops `activeLogId`.
 */
const auditRoute = (linkedLog: boolean): string => {
	const url = emptyUrl();
	url.query.set(QueryParams.relativeTime, RELATIVE_TIME);

	if (linkedLog) {
		url.query.set(
			QueryParams.activeLogId,
			JSON.stringify(auditLogId(LINKED_LOG_INDEX)),
		);
		applySerializedParams(serialize(auditQuery), url);
	}

	return buildUrl(ROUTES.AUDIT_LOGS, url);
};

export const auditLogsMocks = defineStoryMocks({
	controls: {
		savedViewLink: savedViewLinkControl,
		events: countControl('Audit events', {
			group: EVENTS,
			description:
				'Events in the time range. More than a page of them makes the list ask for the next one when it scrolls to the end.',
			value: 30,
			max: EVENT_MAX,
		}),
		outcomes: choiceControl<OutcomeMix>('Outcomes', {
			group: EVENTS,
			description:
				'Every third event fails in the mixed set, which tints its row red; all successes or all failures otherwise.',
			options: OUTCOME_MIXES,
			value: 'mixed',
		}),
		principals: countControl('Principals', {
			group: EVENTS,
			description:
				'Who the events are by, and the values the email filters list. Past ten, a column filter shows its first ten and a Show More.',
			value: PRINCIPAL_DEFAULT,
			max: PRINCIPAL_MAX,
		}),
		linkedLog: toggleControl('Linked log', {
			group: EVENTS,
			description:
				'The page opened from a "copy link to log" link: the list loads up to that log and highlights it.',
			value: false,
		}),
		warning: toggleControl('Query warning', {
			group: EVENTS,
			description:
				'The query returns a warning, such as a LIKE without a wildcard, and the toolbar shows it.',
			value: false,
		}),
		format: choiceControl<LogViewMode>('Line format', {
			group: LIST,
			description: 'Columns, one entry per log, or the raw line.',
			options: LIST_FORMATS,
			value: 'table',
		}),
		maxLines: countControl('Max lines', {
			group: LIST,
			description: 'Lines a body wraps to before it is clipped.',
			value: 1,
			max: MAX_LINES_CAP,
		}),
		fontSize: choiceControl<FontSize>('Font size', {
			group: LIST,
			options: FONT_SIZES,
			value: FontSize.SMALL,
		}),
		columns: choiceControl<ColumnSet>('Columns', {
			group: LIST,
			description:
				'The default columns, or a saved custom set with fields the defaults leave out.',
			options: COLUMN_SETS,
			value: 'default',
		}),
		filtersPanel: toggleControl('Filters panel', {
			group: FILTERS,
			description: 'The quick filters panel down the left of the page.',
			value: true,
		}),
		quickFilters: countControl('Quick filters', {
			group: FILTERS,
			description: 'Filters the org configured for audit logs.',
			value: QUICK_FILTER_MAX,
			max: QUICK_FILTER_MAX,
		}),
		filterValues: choiceControl<ResponseState>('Filter values', {
			group: FILTERS,
			description:
				'How `/fields/values` answers once a key and an operator are typed in the filter, apart from the page-wide Data control.',
			options: RESPONSE_STATES,
			value: 'loaded',
		}),
		savedViews: countControl('Saved views', {
			group: FILTERS,
			description: 'The views the saved views panel above the filters lists.',
			value: 2,
			max: SAVED_VIEW_MAX,
		}),
	},
	handlers: (values, response) => [
		savedViewLinkHandler(values.savedViewLink, SavedviewtypesSourceDTO.audit),
		rest.post(
			'http://localhost/api/v5/query_range',
			response.json(async (req) => {
				const body = (await req.json()) as QueryRangeRequestV5;
				const spec = body.compositeQuery?.queries?.[0]?.spec as
					| BuilderQuery
					| undefined;

				return auditLogsResponse(values.events, values.outcomes, {
					warning: values.warning,
					endMilli: body.end,
					offset: spec?.offset ?? 0,
					limit: spec?.limit ?? AUDIT_PAGE_SIZE,
					filterExpression: spec?.filter?.expression,
					principals: values.principals,
				});
			}),
		),

		rest.get(
			'http://localhost/api/v2/quick_filters/:source',
			response.json(() => auditQuickFiltersResponse(values.quickFilters)),
		),

		rest.get(
			'http://localhost/api/v1/fields/keys',
			response.json((req) =>
				auditFieldKeysResponse(req.url.searchParams.get('searchText') ?? ''),
			),
		),

		rest.get(
			'http://localhost/api/v1/fields/values',
			respondWith(values.filterValues, (req) =>
				auditFieldValuesResponse(
					req.url.searchParams.get('name') ?? '',
					req.url.searchParams.get('searchText') ?? '',
					values.principals,
				),
			),
		),

		rest.get(
			'http://localhost/api/v2/saved_views',
			response.json(() => auditSavedViewsResponse(values.savedViews)),
		),

		rest.get(
			'http://localhost/api/v2/users/me/dashboards',
			response.json(() => dashboardsForUserResponse(EXPORT_DASHBOARDS)),
		),
	],
	config: ({ linkedLog, savedViewLink }) => ({
		route: savedViewLinkRoute(auditRoute(linkedLog), savedViewLink),
		reduxState: timeRangeState(),
	}),
	effect: ({ format, maxLines, fontSize, columns, filtersPanel }) => {
		useAuditLogsOptionsStore.setState({ showQuickFilters: filtersPanel });
		setLocalStorageKey(
			LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
			JSON.stringify({
				format: format === 'raw' || format === 'list' ? format : 'table',
				maxLines,
				fontSize,
				...(columns === 'custom' && { selectColumns: CUSTOM_AUDIT_COLUMNS }),
			}),
		);
	},
});

export type AuditLogsArgs = PageStoryArgs<typeof auditLogsMocks>;
