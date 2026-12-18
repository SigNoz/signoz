export const DRILLDOWN_HINT = 'Click for more actions';

/** The hints of a grouped item (Pie's Other, Distribution's Other) whose
 *  members are picked once the tooltip is pinned. */
export function groupedHint(
	isPinned: boolean,
	canDrilldown: boolean,
): string | undefined {
	if (isPinned) {
		return canDrilldown ? 'Click a series to drilldown' : undefined;
	}
	return canDrilldown
		? 'Click to pin, then pick a series'
		: 'Click to pin the tooltip';
}
