/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import type { Warning } from 'types/api';
import type { MetricRangePayloadV5, RawRow } from 'types/api/v5/queryRange';

import {
	queryRangeV5EmptyResponse,
	queryRangeV5RawResponse,
	queryRangeV5ScalarResponse,
	queryRangeV5ScalarTableResponse,
	queryRangeV5TimeSeriesResponse,
	timeSeriesPoints,
} from '@/storybook/msw/__story_mockdata__/queryRange';

const SERVICES = [
	'checkout',
	'payments',
	'inventory',
	'notifications',
] as const;

const ROUTES = [
	'POST /v1/checkout',
	'GET /v1/cart',
	'POST /v1/payment/authorize',
	'GET /v1/inventory/:sku',
	'POST /v1/notifications/send',
] as const;

const STATUS_CODES = ['500', '502', '503'] as const;

const LOG_LEVELS = ['INFO', 'WARN', 'ERROR'] as const;

const pick = <T>(values: readonly T[], index: number): T =>
	values[index % values.length];

/** A query answered with data, but some series dropped along the way. */
export const partialDataWarning = (metric?: string): Warning => ({
	code: 'partial_data',
	message: `Some series${metric ? ' for '.concat(metric) : ''} were dropped: the metric changed temporality partway through the selected window.`,
	url: 'https://signoz.io/docs/metrics-management/types-and-aggregation/',
	warnings: [
		{
			message:
				'Narrow the window to a period with one temporality, or re-record the metric as a delta.',
		},
	],
});

export interface PanelWindow {
	start: number;
	end: number;
}

/** One line per service, each with its own phase so the chart reads as a stack. */
const seriesByLabel = (
	{ start, end }: PanelWindow,
	label: string,
	values: readonly string[],
	base: number,
	amplitude: number,
): MetricRangePayloadV5 =>
	queryRangeV5TimeSeriesResponse([
		{
			queryName: 'A',
			series: values.map((value, index) => ({
				labels: [{ key: { name: label }, value }],
				values: timeSeriesPoints({
					start,
					end,
					base: base - index * (base / (values.length + 2)),
					amplitude,
					seed: index * 3,
				}),
			})),
		},
	]);

/** One line per query, each a little higher than the last. */
const singleSeries = (
	{ start, end }: PanelWindow,
	queryNames: string[],
): MetricRangePayloadV5 =>
	queryRangeV5TimeSeriesResponse(
		queryNames.map((queryName, index) => ({
			queryName,
			series: [
				{
					labels: [],
					values: timeSeriesPoints({
						start,
						end,
						base: 2.4 * (index + 1),
						amplitude: 0.9,
						seed: index * 3,
					}),
				},
			],
		})),
	);

const logRows = ({ start, end }: PanelWindow, count: number): RawRow[] =>
	Array.from({ length: count }, (_unused, index) => {
		const severity = pick(LOG_LEVELS, index);
		const service = pick(SERVICES, index);

		return {
			timestamp: new Date(
				end - ((end - start) / Math.max(count, 1)) * index,
			).toISOString(),
			data: {
				id: `storybook-log-${index + 1}`,
				body: `${severity} ${service} completed ${pick(ROUTES, index)} in ${
					8 + index * 3
				}ms`,
				severity_text: severity,
				resources_string: { 'service.name': service },
			},
		};
	});

/**
 * Which answer a panel's request gets. Every panel names its query `A`, so the
 * request itself is what tells them apart: the request type, the group-by it
 * asks for, and the metric it aggregates.
 */
export interface PanelRequest {
	requestType: string;
	groupBy?: string;
	metricName?: string;
	window: PanelWindow;
	/** The queries asked for; only an ungrouped time series answers all of them. */
	queryNames?: string[];
}

const LOG_ROW_COUNT = 25;

export const panelResponse = ({
	requestType,
	groupBy,
	metricName,
	window,
	queryNames = ['A'],
}: PanelRequest): MetricRangePayloadV5 => {
	if (requestType === 'raw' || requestType === 'trace') {
		return queryRangeV5RawResponse(logRows(window, LOG_ROW_COUNT));
	}

	if (requestType === 'scalar') {
		if (groupBy === 'http.route') {
			return queryRangeV5ScalarTableResponse({
				groupBy: ['http.route'],
				aggregations: ['A'],
				rows: ROUTES.map((route, index) => [route, 4200 - index * 630]),
			});
		}

		if (groupBy) {
			return queryRangeV5ScalarTableResponse({
				groupBy: [groupBy],
				aggregations: ['A'],
				rows: SERVICES.map((service, index) => [service, 3800 - index * 720]),
			});
		}

		return queryRangeV5ScalarResponse(
			metricName === 'signoz_apdex' ? 0.94 : 812.6,
		);
	}

	if (groupBy === 'http.status_code') {
		return seriesByLabel(window, groupBy, STATUS_CODES, 18, 6);
	}

	if (groupBy) {
		return seriesByLabel(window, groupBy, SERVICES, 240, 55);
	}

	return singleSeries(window, queryNames);
};

/** What a panel shows when the query runs but matches nothing. */
export const emptyPanelResponse = (): MetricRangePayloadV5 =>
	queryRangeV5EmptyResponse();

/** Values the `service` query variable offers. */
export const serviceVariableValues = (count: number): string[] =>
	Array.from({ length: count }, (_unused, index) =>
		index < SERVICES.length
			? SERVICES[index]
			: `${pick(SERVICES, index)}-${Math.floor(index / SERVICES.length) + 1}`,
	);

/** Values the dynamic `namespace` variable resolves from the fields endpoint. */
export const NAMESPACE_VALUES = [
	'checkout-prod',
	'payments-prod',
	'platform-prod',
] as const;

/**
 * The attributes the dynamic variable editor offers a variable to read, with
 * the values each one resolves to.
 */
const ATTRIBUTE_VALUES: Record<string, readonly string[]> = {
	'k8s.namespace.name': NAMESPACE_VALUES,
	'k8s.cluster.name': ['prod-us-east-1', 'prod-eu-west-1'],
	'service.name': SERVICES,
	'deployment.environment': ['production', 'staging', 'development'],
	'host.name': ['ip-10-0-1-12', 'ip-10-0-1-37', 'ip-10-0-2-4'],
};

export const VARIABLE_ATTRIBUTES = Object.keys(ATTRIBUTE_VALUES);

export const attributeValues = (name: string | null): readonly string[] =>
	ATTRIBUTE_VALUES[name ?? ''] ?? NAMESPACE_VALUES;
