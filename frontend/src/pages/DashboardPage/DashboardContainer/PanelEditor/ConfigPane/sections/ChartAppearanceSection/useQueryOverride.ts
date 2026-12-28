import { useCallback } from 'react';
import type {
	PanelChartAppearanceSlice,
	QueryAppearanceSlice,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import {
	hasOverride,
	setQueryOverride,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';
import {
	getQueryOverride,
	resolveSeriesAppearance,
	STACK_WIDE_FIELDS,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { isNil, omit } from 'lodash-es';

import {
	type AppearanceField,
	type AppearanceFieldStatus,
	type ChartQueryView,
	FieldSource,
} from './types';

interface UseQueryOverrideArgs {
	appearance: PanelChartAppearanceSlice;
	query: ChartQueryView;
	onChange: (next: PanelChartAppearanceSlice) => void;
}

interface UseQueryOverrideReturn {
	/** What the query is drawn with. */
	effective: PanelChartAppearanceSlice;
	isCustomized: boolean;
	getFieldStatus: (...fields: AppearanceField[]) => AppearanceFieldStatus;
	setFields: (fields: Partial<PanelChartAppearanceSlice>) => void;
	resetAll: () => void;
}

const isStackWide = (field: AppearanceField): boolean =>
	STACK_WIDE_FIELDS.some((stackWide) => stackWide === field);

/** Reads and writes one query's overrides over the panel's `chartAppearance`. */
export function useQueryOverride({
	appearance,
	query,
	onChange,
}: UseQueryOverrideArgs): UseQueryOverrideReturn {
	const override = getQueryOverride(appearance, query);

	const write = useCallback(
		(next: QueryAppearanceSlice): void =>
			onChange(setQueryOverride(appearance, query, next)),
		[appearance, query, onChange],
	);

	const getFieldStatus = useCallback(
		(...fields: AppearanceField[]): AppearanceFieldStatus => {
			const isLocked = query.isStacked && fields.every(isStackWide);
			const changed =
				!isLocked && fields.some((field) => !isNil(override?.[field]));
			return {
				changed,
				onReset: (): void => write(omit(override, fields)),
				source: isLocked
					? FieldSource.STACK
					: changed
						? FieldSource.QUERY
						: FieldSource.PANEL,
			};
		},
		[override, query.isStacked, write],
	);

	return {
		effective: resolveSeriesAppearance({ appearance, ...query }),
		isCustomized: hasOverride(override),
		getFieldStatus,
		setFields: useCallback(
			(fields) => write({ ...override, ...fields }),
			[override, write],
		),
		resetAll: useCallback(() => write({}), [write]),
	};
}
