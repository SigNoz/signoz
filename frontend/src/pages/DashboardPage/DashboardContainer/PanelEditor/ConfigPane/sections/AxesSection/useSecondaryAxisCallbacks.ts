import { useCallback } from 'react';
import type {
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesSecondaryAxisDTO,
} from 'api/generated/services/sigNoz.schemas';

import type {
	UseSecondaryAxisCallbacksArgs,
	UseSecondaryAxisCallbacksReturn,
} from './types';

/** One writer per field of a secondary axis. */
export function useSecondaryAxisCallbacks({
	axis,
	panelAppearance,
	panelDecimals,
	onChange,
}: UseSecondaryAxisCallbacksArgs): UseSecondaryAxisCallbacksReturn {
	const update = useCallback(
		(fields: Partial<DashboardtypesSecondaryAxisDTO>): void =>
			onChange({ ...axis, ...fields }),
		[axis, onChange],
	);

	// An override equal to the panel's own value is no override: the field inherits again.
	const setAppearance = useCallback(
		(
			field: 'lineStyle' | 'lineInterpolation',
			next: DashboardtypesLineStyleDTO | DashboardtypesLineInterpolationDTO,
		): void => {
			const rest = { ...axis.chartAppearance };
			delete rest[field];
			const chartAppearance =
				next === panelAppearance?.[field] ? rest : { ...rest, [field]: next };
			update({
				chartAppearance:
					Object.keys(chartAppearance).length > 0 ? chartAppearance : undefined,
			});
		},
		[axis.chartAppearance, panelAppearance, update],
	);

	return {
		setSeries: useCallback((series) => update({ series }), [update]),
		setStack: useCallback((stack) => update({ stack }), [update]),
		setUnit: useCallback((unit) => update({ unit }), [update]),
		setDecimals: useCallback(
			(decimals) =>
				update({
					decimalPrecision: decimals === panelDecimals ? undefined : decimals,
				}),
			[update, panelDecimals],
		),
		setLabel: useCallback(
			(event) => update({ label: event.target.value || undefined }),
			[update],
		),
		setSide: useCallback((side) => update({ side }), [update]),
		setRange: update,
		setScale: useCallback(
			(scale) => update({ isLogScale: scale === 'log' }),
			[update],
		),
		setLineStyle: useCallback(
			(lineStyle) => setAppearance('lineStyle', lineStyle),
			[setAppearance],
		),
		setLineInterpolation: useCallback(
			(lineInterpolation) => setAppearance('lineInterpolation', lineInterpolation),
			[setAppearance],
		),
	};
}
