/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import setLocalStorage from 'api/browser/localstorage/set';
import { FeatureKeys } from 'constants/features';
import { LOCALSTORAGE } from 'constants/localStorage';
import { QueryParams } from 'constants/query';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { FontSize, type LogViewMode } from 'container/OptionsMenu/types';
import { rest } from 'msw';
import { defaultFeatureFlags } from 'tests/fixtures/appContextMock';
import type { Warning } from 'types/api';
import type {
	BuilderQuery,
	QueryRangeRequestV5,
} from 'types/api/v5/queryRange';

import {
	choiceControl,
	countControl,
	multiChoiceControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	savedViewLinkControl,
	savedViewLinkHandler,
	savedViewLinkRoute,
} from '@/storybook/msw/__story_mockdata__/savedViewLink';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';
import {
	RESPONSE_STATES,
	type ResponseState,
	respondWith,
} from '@/storybook/runtime/responseState';
import { buildUrl, emptyUrl } from 'lib/urlParams/url';

import {
	logsSavedViewsResponse,
	SAVED_VIEW_MAX,
} from './__story_mockdata__/savedViews';
import {
	dashboardsResponse,
	INFRA_RESOURCES,
	type InfraResource,
	infraMetricsResponse,
	logCountResponse,
	logFieldKeysResponse,
	logFieldValuesResponse,
	logHistogramResponse,
	logsListOptions,
	logTimeseriesResponse,
	LOG_SEVERITIES,
	type LogSeverity,
	logRowsResponse,
	QUICK_FILTER_MAX,
	logsQuickFiltersResponse,
	RECENT_FILTER_MAX,
	recentFiltersStorage,
	RELATIVE_TIME,
	timeRangeState,
	URL_FILTERS,
	type UrlFilter,
	urlFilterQuery,
} from './__story_mockdata__/logs';

const EXPLORER = 'Logs · explorer';
const LIST = 'Logs · list';
const FILTERS = 'Logs · filters';

const EXPLORER_VIEWS = ['list', 'timeseries', 'table'] as const;

type ExplorerView = (typeof EXPLORER_VIEWS)[number];

const VIEW_PANEL_TYPES: Record<ExplorerView, PANEL_TYPES> = {
	list: PANEL_TYPES.LIST,
	timeseries: PANEL_TYPES.TIME_SERIES,
	table: PANEL_TYPES.TABLE,
};

const LIST_FORMATS: readonly LogViewMode[] = ['table', 'list', 'raw'];

const FONT_SIZES = [FontSize.SMALL, FontSize.MEDIUM, FontSize.LARGE] as const;

/**
 * The list requests a page at a time, so a longer response is not a body the
 * backend can send.
 */
const PAGE_SIZE = 100;

/** Lines a raw-format row wraps to before it is clipped. */
const MAX_LINES_CAP = 10;

const QUERY_WARNING: Warning = {
	code: 'index_not_used',
	message: 'The query did not use an index and read the whole time range.',
	url: 'https://signoz.io/docs/userguide/logs/',
	warnings: [
		{ message: 'body ILIKE cannot use the bloom filter on `body`.' },
		{ message: 'severity_text is not indexed in this workspace.' },
	],
};

const explorerRoute = (view: ExplorerView, urlFilter: UrlFilter): string => {
	const url = emptyUrl();
	url.query.set(QueryParams.panelTypes, JSON.stringify(VIEW_PANEL_TYPES[view]));
	url.query.set(QueryParams.relativeTime, RELATIVE_TIME);

	const query = urlFilterQuery(urlFilter);
	if (query) {
		applySerializedParams(serialize(query), url);
	}

	return buildUrl(ROUTES.LOGS_EXPLORER, url);
};

export const logsMocks = defineStoryMocks({
	controls: {
		savedViewLink: savedViewLinkControl,
		view: choiceControl<ExplorerView>('Explorer view', {
			group: EXPLORER,
			description:
				'Which panel the explorer renders: the log list, the timeseries chart or the aggregated table.',
			options: EXPLORER_VIEWS,
			value: 'list',
		}),
		logs: countControl('Log lines', {
			group: EXPLORER,
			value: 30,
			max: PAGE_SIZE,
		}),
		severities: multiChoiceControl<LogSeverity>('Severities', {
			group: EXPLORER,
			description:
				'Severities the logs carry, cycled through the list and stacked in the frequency chart. None selected reads as nothing matching the query.',
			options: LOG_SEVERITIES,
			value: LOG_SEVERITIES,
		}),
		frequencyChart: toggleControl('Frequency chart', {
			group: EXPLORER,
			description: 'The counts-per-severity chart above the log list.',
			value: true,
		}),
		warning: toggleControl('Query warning', {
			group: EXPLORER,
			description:
				'A warning on the response, which the toolbar offers next to the run button.',
			value: false,
		}),
		format: choiceControl<LogViewMode>('Line format', {
			group: LIST,
			description:
				'Columns, one line per log, or the raw line. Only the raw format reads the line limit.',
			options: LIST_FORMATS,
			value: 'table',
		}),
		maxLines: countControl('Max lines', {
			group: LIST,
			value: 1,
			max: MAX_LINES_CAP,
		}),
		fontSize: choiceControl<FontSize>('Font size', {
			group: LIST,
			options: FONT_SIZES,
			value: FontSize.SMALL,
		}),
		jsonBody: toggleControl('JSON body', {
			group: LIST,
			description:
				'`use_json_body`: the service logs JSON and the backend hands the body over parsed, so the body is a tree and its keys are queryable as `body.x`.',
			value: false,
		}),
		infraResource: choiceControl<InfraResource>('Infra resource', {
			group: LIST,
			description:
				"The k8s resource each log carries, which picks the charts on the log detail's Metrics tab.",
			options: INFRA_RESOURCES,
			value: 'pod',
		}),
		bodyColumns: toggleControl('Body field columns', {
			group: LIST,
			description:
				'Keys of the JSON body (`order`, `order.coupons`, `http.status_code`) selected as columns beside body and timestamp. Only shows something with the JSON body on.',
			value: false,
		}),
		filtersPanel: toggleControl('Filters panel', {
			group: FILTERS,
			description: 'The quick filters panel down the left of the explorer.',
			value: true,
		}),
		quickFilters: countControl('Quick filters', {
			group: FILTERS,
			description:
				'Filters the org configured for logs. Without any, the left panel offers to add some.',
			value: QUICK_FILTER_MAX,
			max: QUICK_FILTER_MAX,
		}),
		urlFilter: choiceControl<UrlFilter>('Linked filter', {
			group: FILTERS,
			description:
				"A filter the explorer opened on from a link: a saved view's `service.name`, or a span's `trace_id`. With no log matching, the list says the search found nothing instead of offering to send logs.",
			options: URL_FILTERS,
			value: 'none',
		}),
		filterValues: choiceControl<ResponseState>('Filter values', {
			group: FILTERS,
			description:
				'How `/fields/values` answers once a key and an operator are typed in the filter, apart from the page-wide Data control.',
			options: RESPONSE_STATES,
			value: 'loaded',
		}),
		recentFilters: countControl('Recent filters', {
			group: FILTERS,
			description:
				'Filters run before in this browser, which the filter offers above its key suggestions.',
			value: 0,
			max: RECENT_FILTER_MAX,
		}),
		savedViews: countControl('Saved views', {
			group: FILTERS,
			description: 'The views the saved views panel beside the explorer lists.',
			value: 4,
			max: SAVED_VIEW_MAX,
		}),
	},
	handlers: (values, response) => {
		const warning = values.warning ? QUERY_WARNING : undefined;

		return [
			savedViewLinkHandler(values.savedViewLink, SavedviewtypesSourceDTO.logs),
			rest.post(
				'http://localhost/api/v5/query_range',
				response.json(async (req) => {
					const body = (await req.json()) as QueryRangeRequestV5;
					const timeWindow = { start: body.start, end: body.end };
					// Each log takes a severity: no log or no severity means nothing matches.
					const matching = values.logs === 0 ? [] : values.severities;
					const spec = body.compositeQuery?.queries?.[0]?.spec as
						| BuilderQuery
						| undefined;

					if (spec?.signal === 'metrics') {
						return infraMetricsResponse(body);
					}

					if (body.requestType === 'time_series') {
						// The frequency chart asks for counts grouped by severity; the
						// timeseries view asks the same aggregation without a group by.
						const bySeverity = (spec?.groupBy ?? []).some(
							(key) => key.name === 'severity_text',
						);

						return bySeverity
							? logHistogramResponse(matching, timeWindow, { warning })
							: logTimeseriesResponse(timeWindow, {
									warning,
									empty: matching.length === 0,
								});
					}

					if (body.requestType === 'scalar') {
						return logCountResponse(matching);
					}

					return logRowsResponse(values.logs, values.severities, body.end, {
						jsonBody: values.jsonBody,
						infraResource: values.infraResource,
						warning,
					});
				}),
			),

			rest.get(
				'http://localhost/api/v2/quick_filters/:source',
				response.json(() => logsQuickFiltersResponse(values.quickFilters)),
			),

			rest.get(
				'http://localhost/api/v1/fields/keys',
				response.json((req) =>
					logFieldKeysResponse(req.url.searchParams.get('searchText') ?? '', {
						jsonBody: values.jsonBody,
					}),
				),
			),

			rest.get(
				'http://localhost/api/v1/fields/values',
				respondWith(values.filterValues, (req) =>
					logFieldValuesResponse(
						req.url.searchParams.get('name') ?? '',
						req.url.searchParams.get('searchText') ?? '',
					),
				),
			),

			rest.get(
				'http://localhost/api/v2/saved_views',
				response.json(() => logsSavedViewsResponse(values.savedViews)),
			),

			rest.get(
				'http://localhost/api/v2/users/me/dashboards',
				response.json(dashboardsResponse),
			),
		];
	},
	config: ({ view, urlFilter, jsonBody, savedViewLink }) => ({
		route: savedViewLinkRoute(explorerRoute(view, urlFilter), savedViewLink),
		reduxState: timeRangeState(),
		appContext: jsonBody
			? {
					featureFlags: [
						...defaultFeatureFlags,
						{
							name: FeatureKeys.USE_JSON_BODY,
							active: true,
							usage: 0,
							usage_limit: -1,
							route: '',
						},
					],
				}
			: {},
	}),
	effect: ({
		frequencyChart,
		filtersPanel,
		format,
		maxLines,
		fontSize,
		bodyColumns,
		recentFilters,
	}) => {
		setLocalStorage(LOCALSTORAGE.SHOW_FREQUENCY_CHART, String(frequencyChart));
		setLocalStorage(...recentFiltersStorage(recentFilters));
		setLocalStorage(LOCALSTORAGE.SHOW_LOGS_QUICK_FILTERS, String(filtersPanel));

		// The preferences loader reads localStorage ahead of the URL, so this is
		// what the options menu opens on.
		setLocalStorage(
			LOCALSTORAGE.LOGS_LIST_OPTIONS,
			JSON.stringify(logsListOptions({ format, maxLines, fontSize, bodyColumns })),
		);
	},
});

export type LogsArgs = PageStoryArgs<typeof logsMocks>;
