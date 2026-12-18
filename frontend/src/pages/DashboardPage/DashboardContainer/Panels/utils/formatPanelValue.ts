import type { PrecisionOption } from 'lib/visualization/format/precision';
import { getYAxisFormattedValue } from 'lib/visualization/format/yAxisConfig';

import { groupThousands } from './groupThousands';

/**
 * Formats a scalar for display in a V2 panel, honoring decimal precision and
 * grouping the integer part into thousands. The single seam through which panels
 * touch `getYAxisFormattedValue`. Unitless values format through the `'none'`
 * unit, which still respects precision — so precision isn't silently dropped
 * when no unit is set.
 */
export function formatPanelValue(
	value: number,
	unit?: string,
	precision?: PrecisionOption,
): string {
	return groupThousands(
		getYAxisFormattedValue(String(value), unit || 'none', precision),
	);
}
