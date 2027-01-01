import { toast } from '@signozhq/ui/toast';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import type { AnyThreshold } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { getPluginSlice } from 'pages/DashboardPage/DashboardContainer/Panels/utils/pluginSlice';

const thresholdCount = (spec: DashboardtypesPanelSpecDTO): number =>
	getPluginSlice<AnyThreshold[]>(spec, 'thresholds')?.length ?? 0;

/** Removing an axis can drop its thresholds, which show in another section. */
export function notifyDroppedThresholds(
	previous: DashboardtypesPanelSpecDTO,
	next: DashboardtypesPanelSpecDTO,
): void {
	const count = thresholdCount(previous) - thresholdCount(next);
	if (count <= 0) {
		return;
	}
	toast.info(
		count === 1
			? "1 threshold removed: its unit doesn't fit the primary axis"
			: `${count} thresholds removed: their units don't fit the primary axis`,
		{ position: 'top-center' },
	);
}
