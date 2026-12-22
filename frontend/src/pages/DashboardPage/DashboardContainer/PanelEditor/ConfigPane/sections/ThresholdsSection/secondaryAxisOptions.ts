import type { SectionEditorContext } from '../../sectionContext';
import { secondaryAxisName } from '../AxesSection/secondaryAxes';
import type { ThresholdAxisOption } from './rows/shared/ThresholdAxisSelect';

/** The primary axis first, then each secondary axis named by its unit. */
export function secondaryAxisOptions(
	yAxisUnit: string | undefined,
	secondaryAxes: SectionEditorContext['secondaryAxes'],
): ThresholdAxisOption[] {
	const named = (name: string, unit: string | undefined): string =>
		unit ? `${name} · ${unit}` : name;
	return [
		{ value: '', label: named('Primary', yAxisUnit), unit: yAxisUnit },
		...(secondaryAxes ?? []).map((axis, index) => ({
			value: axis.id,
			label: named(secondaryAxisName(axis, index), axis.unit),
			unit: axis.unit || undefined,
		})),
	];
}
