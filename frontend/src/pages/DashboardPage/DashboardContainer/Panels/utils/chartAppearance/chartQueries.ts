import type {
	DashboardtypesPanelSpecDTO,
	DashboardtypesQueryDTO,
} from 'api/generated/services/sigNoz.schemas';
import { Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType } from 'api/generated/services/sigNoz.schemas';
import { isBuilderEnvelope } from 'lib/query/builderEnvelope';
import { PRIMARY_SCALE_KEY } from 'lib/uPlotV2/constants';
import { isEmpty, isNil, omit, pickBy, size } from 'lodash-es';

import { toQueryEnvelopes } from '../../../queryV5/buildQueryRangeRequest';
import { getAggregationColumnKey } from '../../../queryV5/prepareScalarTables';
import type {
	PanelAxesSlice,
	PanelChartAppearanceSlice,
	PanelVisualizationSlice,
	QueryAppearanceSlice,
} from '../../types/sections';
import { buildScaleKeyByColumnKey } from '../axes/resolveAxes';
import { resolveStackedScaleKeys } from '../axes/stackModes';
import { getPluginSlice, updatePluginSlice } from '../pluginSlice';

/** One entry a chart can style on its own: a query, or one aggregation of several. */
export interface ChartQuery {
	/** Key of `chartAppearance.queries`; matches `resolveSeriesColumnKey`. */
	columnKey: string;
	queryName: string;
	/** What the query draws, for a person to recognize it by. */
	name: string;
}

interface AggregationView {
	alias?: string;
	expression?: string;
	metricName?: string;
	spaceAggregation?: string;
}

// Narrow view over any envelope spec; each variant carries some of these.
interface ChartQuerySpecView {
	name?: string;
	disabled?: boolean;
	legend?: string;
	/** A formula's or trace operator's. */
	expression?: string;
	/** PromQL or ClickHouse SQL text. */
	query?: string;
	aggregations?: AggregationView[] | null;
}

function describeAggregation(
	aggregation: AggregationView | undefined,
): string | undefined {
	const { alias, expression, metricName, spaceAggregation } = aggregation ?? {};
	if (alias || expression) {
		return alias || expression;
	}
	return metricName && spaceAggregation
		? `${spaceAggregation}(${metricName})`
		: metricName;
}

/** The queries' chart entries, in query order; `resolveSeriesColumnKey` gives the same keys. */
export function listChartQueries(
	queries: DashboardtypesQueryDTO[],
	{ includeDisabled = false }: { includeDisabled?: boolean } = {},
): ChartQuery[] {
	const byColumnKey = new Map<string, ChartQuery>();
	toQueryEnvelopes(queries).forEach((envelope) => {
		const spec = envelope.spec as ChartQuerySpecView | undefined;
		if (!spec?.name || (spec.disabled && !includeDisabled)) {
			return;
		}
		const queryName = spec.name;
		// A templated legend names each series, not the query.
		const legend = spec.legend?.includes('{{') ? undefined : spec.legend;
		const aggregations = isBuilderEnvelope(envelope)
			? (spec.aggregations ?? [])
			: [];
		if (aggregations.length > 1) {
			aggregations.forEach((aggregation, index) => {
				const columnKey = getAggregationColumnKey(queryName, aggregations, index);
				byColumnKey.set(columnKey, {
					columnKey,
					queryName,
					name: describeAggregation(aggregation) || `Query ${queryName}`,
				});
			});
			return;
		}
		const isClickHouse =
			envelope.type ===
			Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType.clickhouse_sql;
		byColumnKey.set(queryName, {
			columnKey: queryName,
			queryName,
			name:
				legend ||
				describeAggregation(aggregations[0]) ||
				spec.expression ||
				(!isClickHouse && spec.query) ||
				`Query ${queryName}`,
		});
	});
	return [...byColumnKey.values()];
}

/** Column keys of the series that stack on their axis. */
export function listStackedColumnKeys(
	spec: DashboardtypesPanelSpecDTO,
	columnKeys: string[],
): Set<string> {
	const axes = getPluginSlice<Required<PanelAxesSlice>>(spec, 'axes');
	const stackedScaleKeys = resolveStackedScaleKeys(
		getPluginSlice<PanelVisualizationSlice>(spec, 'visualization')?.stack,
		axes,
	);
	const scaleKeyByColumnKey = buildScaleKeyByColumnKey(axes);
	return new Set(
		columnKeys.filter((key) =>
			stackedScaleKeys.has(scaleKeyByColumnKey.get(key) ?? PRIMARY_SCALE_KEY),
		),
	);
}

/** `appearance` with its overrides replaced; none leaves no trace, as on a panel that never had any. */
function withQueries(
	appearance: PanelChartAppearanceSlice,
	queries: Record<string, QueryAppearanceSlice>,
): PanelChartAppearanceSlice {
	const rest = omit(appearance, 'queries');
	return isEmpty(queries) ? rest : { ...rest, queries };
}

/** Whether an override sets anything. */
export function hasOverride(
	override: QueryAppearanceSlice | undefined,
): boolean {
	return Object.values(override ?? {}).some((value) => !isNil(value));
}

/**
 * Replaces one query's override. An emptied one is removed, unless the bare query name has
 * an entry, which would then apply again.
 */
export function setQueryOverride(
	appearance: PanelChartAppearanceSlice,
	{ columnKey, queryName }: Pick<ChartQuery, 'columnKey' | 'queryName'>,
	override: QueryAppearanceSlice,
): PanelChartAppearanceSlice {
	const { queries } = appearance;
	const hidesQueryEntry = columnKey !== queryName && !!queries?.[queryName];
	const others = omit(queries, columnKey);
	return withQueries(
		appearance,
		hasOverride(override) || hidesQueryEntry
			? { ...others, [columnKey]: override }
			: others,
	);
}

/**
 * Drops the overrides of queries the panel no longer has, so a new query that reuses a
 * name starts plain. A disabled query still exists, so its override stays.
 */
export function pruneQueryAppearance(
	spec: DashboardtypesPanelSpecDTO,
): DashboardtypesPanelSpecDTO {
	const appearance = getPluginSlice<PanelChartAppearanceSlice>(
		spec,
		'chartAppearance',
	);
	if (!appearance?.queries) {
		return spec;
	}
	// The bare query name covers aggregations without an entry of their own.
	const knownKeys = new Set(
		listChartQueries(spec.queries ?? [], { includeDisabled: true }).flatMap(
			({ columnKey, queryName }) => [columnKey, queryName],
		),
	);
	const queries = pickBy(appearance.queries, (_, key) => knownKeys.has(key));
	if (size(queries) === size(appearance.queries)) {
		return spec;
	}
	return updatePluginSlice(
		spec,
		'chartAppearance',
		withQueries(appearance, queries),
	);
}
