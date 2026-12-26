import type { DashboardtypesAxisThresholdDTO } from 'api/generated/services/sigNoz.schemas';
import type { Threshold } from 'lib/uPlotV2/hooks/types';

type LabelThresholdFields = Pick<
	DashboardtypesAxisThresholdDTO,
	'value' | 'unit' | 'color' | 'label'
>;

/** Perses-shape thresholds → the draw-hook shape uPlotV2 consumes. */
export function mapThresholds(
	thresholds: LabelThresholdFields[] | null | undefined,
): Threshold[] {
	if (!thresholds || thresholds.length === 0) {
		return [];
	}
	return thresholds.map((t) => ({
		thresholdValue: t.value,
		thresholdColor: t.color,
		thresholdUnit: t.unit,
		thresholdLabel: t.label,
	}));
}
