import { EQueryType } from 'types/common/dashboard';
import {
	Querybuildertypesv5RequestTypeDTO,
	type TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';

import type { QueryBuilderFieldsConfig } from 'components/QueryBuilderV2/queryBuilderFields.types';
import { mergeQueryBuilderFieldsConfig } from 'components/QueryBuilderV2/queryBuilderFields.utils';

export type { QueryBuilderFieldsConfig };

/** Narrowing applied over a kind's `queryBuilderFields` while the builder points at that signal. */
export type QueryBuilderFieldsBySignal = Partial<
	Record<TelemetrytypesSignalDTO, QueryBuilderFieldsConfig>
>;

/** A kind's builder narrowing with its `signal` overrides on top. */
export function getQueryBuilderFields(
	{
		queryBuilderFields,
		queryBuilderFieldsBySignal,
	}: {
		queryBuilderFields: QueryBuilderFieldsConfig;
		queryBuilderFieldsBySignal?: QueryBuilderFieldsBySignal;
	},
	signal?: TelemetrytypesSignalDTO,
): QueryBuilderFieldsConfig | undefined {
	return mergeQueryBuilderFieldsConfig(
		queryBuilderFields,
		signal ? queryBuilderFieldsBySignal?.[signal] : undefined,
	);
}

/**
 * How a kind's query-range request is shaped. Declared per-kind in
 * `kinds/<Kind>/definition.ts` and read through the capabilities guard, so no V2 code
 * has to translate a panel kind into the legacy `PANEL_TYPES` enum to answer these.
 */
export interface PanelQueryCapabilities {
	/** V5 request type the panel's data comes back as. */
	requestType: Querybuildertypesv5RequestTypeDTO;
	/** Server transposes the scalar result into UI table rows (`formatOptions.formatTableResultForUI`). */
	formatTableResultForUI: boolean;
	/**
	 * Widen the step interval to cap how many points a range comes back as — kinds that
	 * draw one mark per point (a bar, a column of cells) rather than a line through it,
	 * where a raw-resolution series is both unreadable and more than the canvas can carry.
	 */
	bucketedStepInterval: boolean;
	/**
	 * Append a deterministic tiebreaker to the query's `order` so offset paging over raw
	 * rows can't repeat or skip a row when the sort key has duplicates.
	 */
	orderTiebreaker: boolean;
	/**
	 * Rows page server-side via `offset`/`limit`. AND-ed at the call site with "the query
	 * carries no explicit limit" — an explicit limit means the user asked for a fixed set.
	 */
	serverPaginated: boolean;
	/**
	 * `limit` for a lone builder query that sets none. Skipped with several queries,
	 * where per-query limits can keep different groups and break the join.
	 */
	defaultRowLimit?: number;
}

/** Raw rows rather than an aggregated result — the single source for "is this raw?". */
export function isRawRequest(capabilities: PanelQueryCapabilities): boolean {
	return capabilities.requestType === Querybuildertypesv5RequestTypeDTO.raw;
}

export enum QueryTypeKind {
	SIGNAL = 'signal',
	SIGNAL_LESS = 'signal-less',
}

export type QueryTypeCapability =
	| { kind: QueryTypeKind.SIGNAL; signals: TelemetrytypesSignalDTO[] }
	| { kind: QueryTypeKind.SIGNAL_LESS };

export type SupportedQueryTypesKindMap = Partial<
	Record<EQueryType, QueryTypeCapability>
>;

/** Signals `queryType` accepts; empty for a signal-less or undeclared query type. */
export function getQueryTypeSignals(
	queryTypes: SupportedQueryTypesKindMap | undefined,
	queryType: EQueryType,
): TelemetrytypesSignalDTO[] {
	const capability = queryTypes?.[queryType];
	return capability?.kind === QueryTypeKind.SIGNAL ? capability.signals : [];
}
