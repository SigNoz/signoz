import { isNil, omit, omitBy } from 'lodash-es';

/** Stacked fills meet only when every series in the stack shares these. */
export const STACK_WIDE_FIELDS = ['lineInterpolation', 'spanGaps'] as const;

type QueryOverrides<Query> = { queries?: Record<string, Query> };

interface QueryIdentity {
	queryName: string;
	/** The key overrides and axes name a series by; see `resolveSeriesColumnKey`. */
	columnKey: string;
}

interface ResolveSeriesAppearanceArgs<Panel, Query> extends QueryIdentity {
	/** The panel's `chartAppearance`. */
	appearance: Panel & QueryOverrides<Query>;
	isStacked?: boolean;
}

/** The aggregation's own entry, else the one its whole query has. */
export function getQueryOverride<Query>(
	{ queries }: QueryOverrides<Query>,
	{ columnKey, queryName }: QueryIdentity,
): Query | undefined {
	return queries?.[columnKey] ?? queries?.[queryName];
}

/** The query's set fields over the panel's; a nullish field inherits. */
export function resolveSeriesAppearance<
	Panel extends object,
	Query extends object,
>({
	appearance,
	isStacked = false,
	...identity
}: ResolveSeriesAppearanceArgs<Panel, Query>): Panel & Partial<Query> {
	const setFields = omitBy<Query>(getQueryOverride(appearance, identity), isNil);
	return {
		...appearance,
		...(isStacked ? omit(setFields, STACK_WIDE_FIELDS) : setFields),
	};
}
