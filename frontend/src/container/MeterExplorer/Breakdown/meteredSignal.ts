import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { getMetricNameForQuery } from 'container/QueryBuilder/filters/utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

/** The signal whose records a panel meters; metric datapoints have none to open. */
export function meteredSignalOf(
	query: Query,
): TelemetrytypesSignalDTO.logs | TelemetrytypesSignalDTO.traces | null {
	const [queryData] = query.builder.queryData;
	const metric = (queryData && getMetricNameForQuery(queryData)) ?? '';
	if (metric.startsWith('signoz.meter.log.')) {
		return TelemetrytypesSignalDTO.logs;
	}
	if (metric.startsWith('signoz.meter.span.')) {
		return TelemetrytypesSignalDTO.traces;
	}
	return null;
}
