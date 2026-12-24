import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

/** The metric a cost meter panel plots. */
function meterMetricOf(query: Query): string {
	const [aggregation] = query.builder.queryData[0]?.aggregations ?? [];
	return aggregation && 'metricName' in aggregation
		? aggregation.metricName
		: '';
}

/** The signal whose records a panel meters; metric datapoints have none to open. */
export function meteredSignalOf(
	query: Query,
): TelemetrytypesSignalDTO.logs | TelemetrytypesSignalDTO.traces | null {
	const metric = meterMetricOf(query);
	if (metric.startsWith('signoz.meter.log.')) {
		return TelemetrytypesSignalDTO.logs;
	}
	if (metric.startsWith('signoz.meter.span.')) {
		return TelemetrytypesSignalDTO.traces;
	}
	return null;
}
