/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { rest } from 'msw';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { USER_PREFERENCES } from 'constants/userPreferences';
import { useDurationHeatmapOptionsStore } from 'container/TracesExplorer/DurationHeatmap/useDurationHeatmapOptionsStore';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { ExplorerViews } from 'pages/LogsExplorer/utils';
import { spanPercentilesResponse } from 'pages/TraceDetailsV3/stories/__story_mockdata__/traceDetails';
import { FLAMEGRAPH_SPAN_LIMIT } from 'pages/TraceDetailsV3/TraceFlamegraph/constants';
import type { CreateFunnelPayload } from 'types/api/traceFunnels';
import type { QueryRangeRequestV5 } from 'types/api/v5/queryRange';
import { USER_ROLES } from 'types/roles';
import { explorerViewToPanelType } from 'utils/explorerUtils';

import { accessFor } from '@/storybook/access/access';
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
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';
import { fieldValuesResponse } from '@/storybook/msw/__story_mockdata__/fields';
import {
	queryRangeV5HeatmapResponse,
	queryRangeV5RawResponse,
	queryRangeV5ScalarResponse,
	queryRangeV5TimeSeriesResponse,
	timeSeriesPoints,
} from '@/storybook/msw/__story_mockdata__/queryRange';

import {
	DRAWER_URL_STATES,
	DURATION_HEATMAP_BUCKETS,
	DURATION_HEATMAP_STATES,
	type DurationHeatmapState,
	durationHeatmapSeries,
	traceOperatorQuery,
	twoQueriesQuery,
	ORDERS_CHILD_OPERATION,
	ORDERS_OPERATION,
	type DrawerUrlState,
	drawerUrlParams,
	exportDashboardsResponse,
	ORDERS_SPAN_ROWS,
	savedTraceViewsResponse,
	SPAN_LOGS_STATES,
	spanLogRows,
	spanLogScopeOf,
	type SpanLogsState,
	traceFieldKeysResponse,
	traceFieldValues,
	traceFlamegraphResponse,
	traceFunnelsResponse,
	traceQuickFiltersResponse,
	traceRootSpanRows,
	traceSpanRows,
	TRACE_SUMMARY_STATES,
	TRACE_WATERFALL_STATES,
	traceSummaryResponse,
	TRACES_EXPLORER_VIEWS,
	TRACES_TABS,
	TRACE_SIZES,
	type TraceSize,
	type TraceSummaryState,
	type TracesTab,
	type TraceWaterfallState,
	traceWaterfallResponse,
} from './__story_mockdata__/traces';

const VIEW = 'Traces · view';
const LIST = 'Traces · list';
const FILTERS = 'Traces · filters';
const SAVED = 'Traces · saved';

interface RouteValues {
	tab: TracesTab;
	view: ExplorerViews;
	drawerUrl: DrawerUrlState;
	durationHeatmap: DurationHeatmapState;
}

const tracesRoute = ({
	tab,
	view,
	drawerUrl,
	durationHeatmap,
}: RouteValues): string => {
	if (tab === 'funnels') {
		return ROUTES.TRACES_FUNNELS;
	}

	const params = new URLSearchParams({
		[QueryParams.panelTypes]: JSON.stringify(explorerViewToPanelType[view]),
		[QueryParams.selectedExplorerView]: view,
		...drawerUrlParams(drawerUrl),
	});
	const heatmapQuery =
		durationHeatmap === 'trace operator'
			? traceOperatorQuery()
			: durationHeatmap === 'two queries'
				? twoQueriesQuery()
				: null;
	if (heatmapQuery) {
		applySerializedParams(serialize(heatmapQuery), params);
	}

	return `${ROUTES.TRACES_EXPLORER}?${params.toString()}`;
};

interface RawQuerySpec {
	limit?: number;
	offset?: number;
	signal?: string;
	filter?: { expression?: string };
}

const rawSpecOf = (body: QueryRangeRequestV5): RawQuerySpec => {
	const spec = body.compositeQuery?.queries?.[0]?.spec ?? {};

	return spec as RawQuerySpec;
};

// The summary has no window of its own; its bounds wrap the span the list showed.
const listWindow = { start: 0, end: 0 };

export const tracesMocks = defineStoryMocks({
	controls: {
		savedViewLink: savedViewLinkControl,
		tab: choiceControl<TracesTab>('Tab', {
			group: VIEW,
			description:
				'The two pathnames the module tabs between. Clicking another tab leaves the story, so switch it here.',
			options: TRACES_TABS,
			value: 'explorer',
		}),
		view: choiceControl<ExplorerViews>('Explorer view', {
			group: VIEW,
			description:
				'Which of the explorer views renders: spans, root spans, a chart or an aggregation table.',
			options: TRACES_EXPLORER_VIEWS,
			value: ExplorerViews.LIST,
		}),
		spans: countControl('Spans', {
			group: LIST,
			description:
				'Spans the endpoint has, one root span per trace in the Trace view. The list loads 100 more as it scrolls to the end; the Trace view pages 20 at a time.',
			value: 24,
			max: 250,
		}),
		errors: toggleControl('Failing spans', {
			group: LIST,
			description:
				'Answers 503 on the spans of the services that fail, which is what the status column and the error colouring read.',
			value: true,
		}),
		traceSummary: choiceControl<TraceSummaryState>('Trace summary', {
			group: LIST,
			description:
				'What the span drawer gets for the trace start and end. Not found falls back to span-only logs; loading holds the logs tab.',
			options: TRACE_SUMMARY_STATES,
			value: 'found',
		}),
		traceWaterfall: choiceControl<TraceWaterfallState>('Trace waterfall', {
			group: LIST,
			description:
				'What the span drawer gets when it loads its trace: for the Waterfall tab, and for a span in the url that the list does not show.',
			options: TRACE_WATERFALL_STATES,
			value: 'loaded',
		}),
		drawerUrl: choiceControl<DrawerUrlState>('Span in the url', {
			group: LIST,
			description:
				'Opens the span drawer from the url: on a list row, on a span of that trace the list does not show, on a span id the trace does not have (falls back to its root span), or on a trace that does not exist.',
			options: DRAWER_URL_STATES,
			value: 'none',
		}),
		traceSize: choiceControl<TraceSize>('Trace size', {
			group: LIST,
			description:
				"The span count the trace summary reports. Over the flame graph's limit the drawer offers only the waterfall.",
			options: TRACE_SIZES,
			value: 'small',
		}),
		missingSpans: toggleControl('Missing spans', {
			group: LIST,
			description:
				"Sets hasMissingSpans on the trace summary, which shows the missing spans banner above the span drawer's trace views.",
			value: false,
		}),
		spanLogs: choiceControl<SpanLogsState>('Span logs', {
			group: LIST,
			description:
				"What the span drawer's Logs tab gets. `span`: the span's logs with context either side; `trace only`: none for the span but some for the trace; `none`; `loading` and `error` hold or fail only the log queries.",
			options: SPAN_LOGS_STATES,
			value: 'span',
		}),
		durationHeatmap: choiceControl<DurationHeatmapState>('Duration heatmap', {
			group: LIST,
			description:
				'The span-duration heatmap above the list. Off leaves its switch off; empty answers with no spans in the window; trace operator opens the explorer on an `A => B` query and two queries on A and B both enabled, neither of which the heatmap draws.',
			options: DURATION_HEATMAP_STATES,
			value: 'loaded',
		}),
		warning: toggleControl('Query warning', {
			group: LIST,
			description: 'Attaches a warning to the response, next to the toolbar.',
			value: false,
		}),
		quickFilters: countControl('Quick filters', {
			group: FILTERS,
			description:
				'Filters the org has configured for traces. At 0 the panel shows its empty state.',
			value: 6,
			max: 8,
		}),
		savedViews: countControl('Saved views', {
			group: SAVED,
			description: 'Fills the saved views list beside the explorer.',
			value: 4,
			max: 8,
		}),
		funnels: countControl('Funnels', {
			group: SAVED,
			description: 'Fills the Funnels tab.',
			value: 3,
			max: 6,
		}),
	},
	handlers: (values, response) => [
		savedViewLinkHandler(values.savedViewLink, SavedviewtypesSourceDTO.traces),
		rest.get(
			'http://localhost/api/v2/quick_filters/:source',
			response.json(() => traceQuickFiltersResponse(values.quickFilters)),
		),

		rest.get(
			'http://localhost/api/v1/fields/keys',
			response.json((req) =>
				traceFieldKeysResponse(req.url.searchParams.get('searchText')),
			),
		),

		rest.get(
			'http://localhost/api/v1/fields/values',
			response.json((req) =>
				fieldValuesResponse(traceFieldValues(req.url.searchParams.get('name'))),
			),
		),

		rest.get(
			'http://localhost/api/v2/saved_views',
			response.json(() => savedTraceViewsResponse(values.savedViews)),
		),

		rest.get(
			'http://localhost/api/v1/trace-funnels/list',
			response.json(() => traceFunnelsResponse(values.funnels)),
		),

		// The backend wraps a taken name in a 400, which the dialog shows under the field.
		rest.post(
			'http://localhost/api/v1/trace-funnels/new',
			async (req, res, ctx) => {
				const { funnel_name: name } = (await req.json()) as CreateFunnelPayload;
				const taken = traceFunnelsResponse(values.funnels).data.some(
					({ funnel_name }) => funnel_name === name,
				);

				return taken
					? res(
							ctx.status(400),
							ctx.json({
								status: 'error',
								error: {
									code: 'invalid_input',
									message: `failed to create funnel: a funnel with name '${name}' already exists in this organization`,
								},
							}),
						)
					: res(
							ctx.status(200),
							ctx.json({
								status: 'success',
								data: { funnel_id: 'storybook-funnel-new' },
							}),
						);
			},
		),

		rest.get(
			'http://localhost/api/v2/users/me/dashboards',
			response.json(exportDashboardsResponse),
		),

		rest.post(
			'http://localhost/api/v1/span_percentile',
			response.json(spanPercentilesResponse),
		),

		// Answers on its own control rather than the Data one, so the drawer's
		// fallback and waiting states are reachable with the list loaded.
		rest.get(
			'http://localhost/api/v1/traces/:traceId/summary',
			(req, res, ctx) => {
				if (values.traceSummary === 'loading') {
					return res(ctx.delay('infinite'));
				}
				const summary =
					values.traceSummary === 'found'
						? traceSummaryResponse({
								traceId: String(req.params.traceId),
								count: values.spans,
								...listWindow,
								totalSpansCount:
									values.traceSize === 'small' ? undefined : FLAMEGRAPH_SPAN_LIMIT + 1,
								hasMissingSpans: values.missingSpans,
							})
						: null;

				return summary
					? res(ctx.status(200), ctx.json(summary))
					: res(ctx.status(404), ctx.json({ status: 'error' }));
			},
		),

		rest.post(
			'http://localhost/api/v4/traces/:traceId/waterfall',
			(req, res, ctx) => {
				if (values.traceWaterfall === 'loading') {
					return res(ctx.delay('infinite'));
				}
				if (values.traceWaterfall === 'error') {
					return res(ctx.status(500), ctx.json({ status: 'error' }));
				}
				const waterfall = traceWaterfallResponse({
					traceId: String(req.params.traceId),
					count: values.spans,
					errors: values.errors,
					...listWindow,
				});

				return waterfall
					? res(ctx.status(200), ctx.json(waterfall))
					: res(ctx.status(404), ctx.json({ status: 'error' }));
			},
		),

		rest.post(
			'http://localhost/api/v3/traces/:traceId/flamegraph',
			(req, res, ctx) => {
				const flamegraph = traceFlamegraphResponse({
					traceId: String(req.params.traceId),
					count: values.spans,
					errors: values.errors,
					...listWindow,
				});

				return flamegraph
					? res(ctx.status(200), ctx.json(flamegraph))
					: res(ctx.status(404), ctx.json({ status: 'error' }));
			},
		),

		// The drawer's percentile panel dereferences this preference without a guard.
		rest.get(
			'http://localhost/api/v1/user/preferences/:name',
			response.json((req) => ({
				status: 'success',
				data: {
					name: String(req.params.name),
					description: 'storybook',
					valueType: 'array',
					defaultValue: [],
					allowedValues: [],
					allowedScopes: ['user'],
					value:
						String(req.params.name) ===
						USER_PREFERENCES.SPAN_PERCENTILE_RESOURCE_ATTRIBUTES
							? ['service.name']
							: [],
				},
			})),
		),

		// The heatmap can hang or fail on its own control with the list loaded.
		// Its payload comes from the list's handler, so it follows the Data control.
		rest.post('http://localhost/api/v5/query_range', async (req, res, ctx) => {
			const body = await req.json<QueryRangeRequestV5>();
			if (body.requestType !== 'heatmap') {
				return undefined;
			}
			if (values.durationHeatmap === 'loading') {
				return res(ctx.delay('infinite'));
			}
			if (values.durationHeatmap === 'error') {
				return res(
					ctx.status(400),
					ctx.json({
						status: 'error',
						error: { code: 'invalid_input', message: 'storybook heatmap failure' },
					}),
				);
			}

			return undefined;
		}),

		// The drawer's log queries answer on their own control, so they can hang or
		// fail with the list loaded. Anything else falls through to the next handler.
		rest.post('http://localhost/api/v5/query_range', async (req, res, ctx) => {
			const body = (await req.json()) as QueryRangeRequestV5;
			const { signal, filter } = rawSpecOf(body);
			if (signal !== 'logs') {
				return undefined;
			}
			if (values.spanLogs === 'loading') {
				return res(ctx.delay('infinite'));
			}
			if (values.spanLogs === 'error') {
				return res(
					ctx.status(500),
					ctx.json({ status: 'error', error: 'storybook logs failure' }),
				);
			}

			const expression = filter?.expression ?? '';
			const scope = spanLogScopeOf(expression);
			const answers =
				values.spanLogs === 'span' ||
				(values.spanLogs === 'trace only' && scope === 'trace');

			return res(
				ctx.status(200),
				ctx.json(
					queryRangeV5RawResponse(
						answers
							? spanLogRows({
									scope,
									expression,
									startMicros: body.start,
									endMicros: body.end,
								})
							: [],
					),
				),
			);
		}),

		rest.post(
			'http://localhost/api/v5/query_range',
			response.json(async (req) => {
				const body = (await req.json()) as QueryRangeRequestV5;
				const { start, end, requestType } = body;
				const { limit = 10, offset = 0 } = rawSpecOf(body);

				const rows = {
					count: values.spans,
					offset,
					limit,
					start,
					end,
					errors: values.errors,
				};

				const warning = values.warning
					? {
							code: 'storybook_warning',
							message: 'Query scanned more rows than the limit allows.',
							url: '',
							warnings: [],
						}
					: undefined;

				if (requestType === 'raw' || requestType === 'trace') {
					listWindow.start = start;
					listWindow.end = end;

					return queryRangeV5RawResponse(
						requestType === 'trace' ? traceRootSpanRows(rows) : traceSpanRows(rows),
						{
							type: requestType,
							hasMore: offset + limit < values.spans,
							warning,
						},
					);
				}

				if (requestType === 'scalar') {
					return queryRangeV5ScalarResponse(values.spans, 'A', { warning });
				}

				if (requestType === 'heatmap') {
					return queryRangeV5HeatmapResponse({
						buckets: DURATION_HEATMAP_BUCKETS,
						series:
							values.durationHeatmap === 'empty' || values.spans === 0
								? []
								: durationHeatmapSeries({ start, end }),
					});
				}

				return queryRangeV5TimeSeriesResponse(
					[
						{
							queryName: 'A',
							series: [
								{
									labels: [],
									values: timeSeriesPoints({
										start,
										end,
										base: 420,
										amplitude: 120,
									}),
								},
							],
						},
					],
					{ warning },
				);
			}),
		),
	],
	config: (values) => ({
		route: savedViewLinkRoute(tracesRoute(values), values.savedViewLink),
	}),
	effect: ({ durationHeatmap }) => {
		useDurationHeatmapOptionsStore.setState({
			showDurationHeatmap: durationHeatmap !== 'off',
		});
	},
});

export type TracesArgs = PageStoryArgs<typeof tracesMocks>;

/** The span drawer opens from a row of the spans list, so no other view has one. */
export const listsOrdersSpan = (args: TracesArgs): boolean =>
	args.tab === 'explorer' &&
	args.view === ExplorerViews.LIST &&
	args.dataState === 'loaded' &&
	args.spans >= ORDERS_SPAN_ROWS;

/**
 * What the drawer shows for the span in the url: its operation, `loading`, `error` or `not found`.
 * Null when the url opens none.
 */
export const drawerUrlSpanOf = (args: TracesArgs): string | null => {
	if (
		args.drawerUrl === 'none' ||
		args.tab !== 'explorer' ||
		args.view !== ExplorerViews.LIST ||
		args.dataState !== 'loaded'
	) {
		return null;
	}
	if (args.drawerUrl === 'list row' && listsOrdersSpan(args)) {
		return ORDERS_OPERATION;
	}
	// Without a summary the trace views 404 too, so only a list row can show the span.
	if (args.traceSummary === 'not found') {
		return 'not found';
	}
	if (args.traceWaterfall !== 'loaded') {
		return args.traceWaterfall;
	}
	const waterfall = traceWaterfallResponse({
		traceId: drawerUrlParams(args.drawerUrl).traceId,
		count: args.spans,
		errors: args.errors,
		...listWindow,
	});
	if (!waterfall) {
		return 'not found';
	}
	return args.drawerUrl === 'outside the list'
		? ORDERS_CHILD_OPERATION
		: ORDERS_OPERATION;
};

/** What the drawer's Logs tab settles on, from the two controls that decide it. */
export type DrawerLogs =
	| 'waiting'
	| 'error'
	| 'logs'
	| 'trace-only'
	| 'none'
	| 'span-empty';

export const drawerLogsOf = ({
	spanLogs,
	traceSummary,
}: Pick<TracesArgs, 'spanLogs' | 'traceSummary'>): DrawerLogs => {
	if (traceSummary === 'loading' || spanLogs === 'loading') {
		return 'waiting';
	}

	if (spanLogs === 'error') {
		return 'error';
	}

	if (spanLogs === 'span') {
		return 'logs';
	}

	// Without the trace bounds the drawer never checks the trace's own logs.
	if (traceSummary === 'not found') {
		return 'span-empty';
	}

	return spanLogs === 'trace only' ? 'trace-only' : 'none';
};

/** `hasEditPermission`, which every funnel action gates on. */
export const canEditFunnels = (args: TracesArgs): boolean => {
	const { legacyRole } = accessFor(args.access, args.permissions, args.revoked);

	return legacyRole === USER_ROLES.ADMIN || legacyRole === USER_ROLES.EDITOR;
};
