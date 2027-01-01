import { useCallback } from 'react';
import type { QueryAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import {
	hasOverride,
	setQueryOverride,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';
import { STACK_WIDE_FIELDS } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/constants';
import {
	getQueryOverride,
	resolveSeriesAppearance,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { isNil, omit } from 'lodash-es';

import {
	type AppearanceField,
	type AppearanceFieldStatus,
	FieldSource,
	type UseQueryOverrideArgs,
	type UseQueryOverrideReturn,
} from './types';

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
