import type {
	Querybuildertypesv5BucketOptionsDTO,
	Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { upperFirst } from 'lodash-es';
import type { QuerySpecView } from 'pages/DashboardPage/DashboardContainer/queryV5/buildQueryRangeRequest';

/**
 * Bucket axis the request asked for; `undefined` leaves the choice to the server. A
 * heatmap draws one query, so the first envelope carrying `bucketOptions` is it —
 * every variant declares it at the same place, which the union cannot express.
 */
export function resolveRequestedBucketKind(
	request: Querybuildertypesv5QueryRangeRequestDTO | undefined,
): Querybuildertypesv5BucketOptionsDTO['kind'] | undefined {
	for (const envelope of request?.compositeQuery?.queries ?? []) {
		const spec = envelope.spec as
			| { bucketOptions?: Querybuildertypesv5BucketOptionsDTO }
			| undefined;
		if (spec?.bucketOptions) {
			return spec.bucketOptions.kind;
		}
	}
	return undefined;
}

/**
 * What the grid buckets, named for the tooltip: `<Signal> · <metric or field>`, off
 * the first enabled builder query. `undefined` for ClickHouse and PromQL, which name
 * neither.
 */
export function resolveBucketLabel(
	request: Querybuildertypesv5QueryRangeRequestDTO | undefined,
): string | undefined {
	for (const envelope of request?.compositeQuery?.queries ?? []) {
		const spec = envelope.spec as QuerySpecView | undefined;
		const [aggregation] = spec?.aggregations ?? [];
		const bucketed = aggregation?.metricName || aggregation?.expression;
		if (spec?.signal && !spec.disabled && bucketed) {
			return `${upperFirst(spec.signal)} · ${bucketed}`;
		}
	}
	return undefined;
}
