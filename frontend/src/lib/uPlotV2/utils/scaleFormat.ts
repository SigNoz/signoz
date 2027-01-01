import type { ScaleFormat } from '../config/types';

/** How a value on `scaleKey` reads. A listed scale without a unit stays unitless; one that isn't listed takes the fallback. */
export function resolveScaleFormat(
	scaleFormats: Record<string, ScaleFormat> | undefined,
	scaleKey: string | undefined,
	fallback: Pick<ScaleFormat, 'unit' | 'decimalPrecision'>,
): Pick<ScaleFormat, 'unit' | 'decimalPrecision'> {
	const format = scaleFormats?.[scaleKey ?? ''];
	if (!format) {
		return fallback;
	}
	return {
		unit: format.unit,
		decimalPrecision: format.decimalPrecision ?? fallback.decimalPrecision,
	};
}
