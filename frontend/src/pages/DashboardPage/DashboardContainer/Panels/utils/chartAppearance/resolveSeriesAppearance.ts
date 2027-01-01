import { isNil, omit, omitBy } from 'lodash-es';

/** Stacked fills meet only when every series in the stack shares these. */
const STACK_WIDE_FIELDS = ['lineInterpolation', 'spanGaps'] as const;

interface ResolveSeriesAppearanceArgs<Panel, Query> {
	/** The panel's `chartAppearance`. */
	appearance: Panel & { queries?: Record<string, Query> | null };
	queryName: string;
	/** The key overrides and axes name a series by; see `resolveSeriesColumnKey`. */
	columnKey: string;
	isStacked?: boolean;
}

/** The query's set fields over the panel's; a nullish field inherits. */
export function resolveSeriesAppearance<
	Panel extends object,
	Query extends object,
>({
	appearance,
	queryName,
	columnKey,
	isStacked = false,
}: ResolveSeriesAppearanceArgs<Panel, Query>): Panel & Partial<Query> {
	const { queries } = appearance;
	const override = queries?.[columnKey] ?? queries?.[queryName];
	const setFields = omitBy<Query>(override, isNil);
	return {
		...appearance,
		...(isStacked ? omit(setFields, STACK_WIDE_FIELDS) : setFields),
	};
}
