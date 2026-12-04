import {
	MetrictypesSpaceAggregationDTO,
	MetrictypesTimeAggregationDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	type Querybuildertypesv5QueryRangeRequestDTO,
	Querybuildertypesv5ReduceToDTO,
	Querybuildertypesv5RequestTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { MessagingQueueHealthCheckService } from 'pages/MessagingQueues/MessagingQueuesUtils';
import { toFiniteNumber } from 'utils/numericUtils';

export interface OnboardingCheck {
	attribute: string;
	passed: boolean;
	errorMessage?: string;
}

interface SpanCheck {
	attribute: string;
	condition: string;
	errorMessage: string;
}

const SPAN_CHECKS_QUERY = 'A';
const KAFKA_SPANS_QUERY = 'B';

const TELEMETRY_INGESTION = 'telemetry ingestion';
const NO_DATA_MESSAGE = 'No data available in the given time range';

const getPresenceCheck = (attribute: string): SpanCheck => ({
	attribute,
	condition: `${attribute} EXISTS`,
	errorMessage: `${attribute} attribute is not present in your spans`,
});

const DESTINATION_CHECKS = [
	getPresenceCheck('messaging.destination.name'),
	getPresenceCheck('messaging.destination.partition.id'),
];

const PRODUCER_CHECKS: SpanCheck[] = [
	{
		attribute: 'kind',
		condition: "kind_string = 'Producer'",
		errorMessage: 'check if your producer spans has kind=4 as attribute',
	},
	...DESTINATION_CHECKS,
];

const CONSUMER_CHECKS: SpanCheck[] = [
	{
		attribute: 'kind',
		condition: "kind_string = 'Consumer'",
		errorMessage: 'check if your consumer spans has kind=5 as attribute',
	},
	...DESTINATION_CHECKS,
	getPresenceCheck('messaging.kafka.consumer.group'),
	getPresenceCheck('messaging.message.body.size'),
	getPresenceCheck('messaging.client_id'),
	getPresenceCheck('service.instance.id'),
];

/**
 * Every span carries `service.name`, so this check passes with any span, as the
 * old count did. `countIf(service.name EXISTS)` fails on the materialized column.
 */
const SERVICE_NAME_CHECK: Omit<SpanCheck, 'condition'> = {
	attribute: 'service_name',
	errorMessage: 'service_name attribute is not present in your spans',
};

/**
 * `countIf(messaging.system = 'kafka')` fails on the materialized column,
 * so this check counts with a filter in its own query.
 */
const KAFKA_SPANS_CHECK: Omit<SpanCheck, 'condition'> = {
	attribute: 'messaging.system',
	errorMessage:
		'messaging.system attribute is not present or not equal to kafka in your spans',
};

const KAFKA_METRIC_CHECKS = [
	{
		queryName: 'A',
		metricName: 'kafka.consumer.fetch_latency_avg',
		errorMessage:
			'Metric kafka_consumer_fetch_latency_avg is not present in the given time range.',
	},
	{
		queryName: 'B',
		metricName: 'kafka.consumer_group.lag',
		errorMessage:
			'Metric kafka_consumer_group_lag is not present in the given time range.',
	},
];

const getSpanChecks = (
	service: MessagingQueueHealthCheckService,
): SpanCheck[] =>
	service === MessagingQueueHealthCheckService.Producers
		? PRODUCER_CHECKS
		: CONSUMER_CHECKS;

const getSpanQueries = (
	service: MessagingQueueHealthCheckService,
): Querybuildertypesv5QueryEnvelopeDTO[] => [
	{
		type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
		spec: {
			name: SPAN_CHECKS_QUERY,
			signal: TraceSignal.traces,
			aggregations: [
				{ expression: 'count()' },
				...getSpanChecks(service).map(({ condition }) => ({
					expression: `countIf(${condition})`,
				})),
			],
		},
	},
	{
		type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
		spec: {
			name: KAFKA_SPANS_QUERY,
			signal: TraceSignal.traces,
			filter: { expression: "messaging.system = 'kafka'" },
			aggregations: [{ expression: 'count()' }],
		},
	},
];

const getMetricQueries = (): Querybuildertypesv5QueryEnvelopeDTO[] =>
	KAFKA_METRIC_CHECKS.map(({ queryName, metricName }) => ({
		type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
		spec: {
			name: queryName,
			signal: MetricSignal.metrics,
			aggregations: [
				{
					metricName,
					timeAggregation: MetrictypesTimeAggregationDTO.count,
					spaceAggregation: MetrictypesSpaceAggregationDTO.sum,
					reduceTo: Querybuildertypesv5ReduceToDTO.sum,
				},
			],
		},
	}));

export const getOnboardingStatusRequest = (
	service: MessagingQueueHealthCheckService,
	startMs: number,
	endMs: number,
): Querybuildertypesv5QueryRangeRequestDTO => ({
	schemaVersion: 'v1',
	start: Math.floor(startMs),
	end: Math.floor(endMs),
	requestType: Querybuildertypesv5RequestTypeDTO.scalar,
	compositeQuery: {
		queries:
			service === MessagingQueueHealthCheckService.Kafka
				? getMetricQueries()
				: getSpanQueries(service),
	},
});

const getCounts = (
	results: Querybuildertypesv5ScalarDataDTO[],
	queryName: string,
): number[] => {
	const result = results.find((item) => item.queryName === queryName);
	const row = result?.data?.[0] ?? [];
	return (result?.columns ?? []).map((_, index) => toFiniteNumber(row[index]));
};

const toCheck = (
	attribute: string,
	count: number,
	errorMessage: string,
): OnboardingCheck =>
	count > 0
		? { attribute, passed: true }
		: { attribute, passed: false, errorMessage };

const NO_DATA_CHECK: OnboardingCheck = {
	attribute: TELEMETRY_INGESTION,
	passed: false,
	errorMessage: NO_DATA_MESSAGE,
};

const getSpanOnboardingChecks = (
	service: MessagingQueueHealthCheckService,
	results: Querybuildertypesv5ScalarDataDTO[],
): OnboardingCheck[] => {
	const [total = 0, ...checkCounts] = getCounts(results, SPAN_CHECKS_QUERY);
	if (!total) {
		return [NO_DATA_CHECK];
	}
	const [kafkaSpans = 0] = getCounts(results, KAFKA_SPANS_QUERY);

	return [
		{ attribute: TELEMETRY_INGESTION, passed: true },
		toCheck(
			KAFKA_SPANS_CHECK.attribute,
			kafkaSpans,
			KAFKA_SPANS_CHECK.errorMessage,
		),
		...(service === MessagingQueueHealthCheckService.Consumers
			? [
					toCheck(
						SERVICE_NAME_CHECK.attribute,
						total,
						SERVICE_NAME_CHECK.errorMessage,
					),
				]
			: []),
		...getSpanChecks(service).map(({ attribute, errorMessage }, index) =>
			toCheck(attribute, checkCounts[index] ?? 0, errorMessage),
		),
	].sort((a, b) => (a.attribute < b.attribute ? -1 : 1));
};

const getKafkaOnboardingChecks = (
	results: Querybuildertypesv5ScalarDataDTO[],
): OnboardingCheck[] => {
	const checks = KAFKA_METRIC_CHECKS.map(
		({ queryName, metricName, errorMessage }) =>
			toCheck(metricName, getCounts(results, queryName)[0] ?? 0, errorMessage),
	);
	return checks.some((check) => check.passed)
		? checks
		: [NO_DATA_CHECK, ...checks];
};

export const getOnboardingChecks = (
	service: MessagingQueueHealthCheckService,
	results: Querybuildertypesv5ScalarDataDTO[],
): OnboardingCheck[] =>
	service === MessagingQueueHealthCheckService.Kafka
		? getKafkaOnboardingChecks(results)
		: getSpanOnboardingChecks(service, results);
